from __future__ import annotations

import asyncio
import math
from datetime import datetime
from typing import TypedDict

import pytest

from tests.db import get_test_cursor
from tests.helpers import clone_songs_to_sid
from tools.auto_ph import (
    TARGET_LENGTH,
    get_europe_start,
    get_next_free_start,
    make_auto_power_hours,
)

TEMP_AUTO_PH_SID = 91


class AutoPhScheduleRow(TypedDict):
    sched_id: int
    sched_name: str | None
    sched_start: int | None
    sid: int


class AutoPhSongRow(TypedDict):
    song_id: int
    song_length: int


class SongNewPlayedRow(TypedDict):
    song_id: int
    song_new_played: bool


async def _clear_temp_auto_ph_state(sid: int) -> None:
    async with get_test_cursor() as cursor:
        await cursor.update("DELETE FROM r4_one_ups WHERE one_up_sid = %s", (sid,))
        await cursor.update("DELETE FROM r4_schedule WHERE sid = %s", (sid,))
        await cursor.update("DELETE FROM r4_song_sid WHERE sid = %s", (sid,))
        await cursor.update("DELETE FROM r4_album_sid WHERE sid = %s", (sid,))


@pytest.mark.parametrize(
    ("cron_runs_at", "busy", "america", "europe"),
    [
        # Winter: it is still Sunday in America when this runs on Monday morning
        (
            "2027-01-04T07:10Z",
            [],
            "2027-01-04T11:00-08:00",
            "2027-01-05T11:00+01:00",
        ),
        (
            "2027-07-05T07:10Z",
            [],
            "2027-07-05T11:00-07:00",
            "2027-07-06T11:00+02:00",
        ),
        # The PvP Hour just before does not get in the way, another Power Hour does
        (
            "2027-01-04T07:10Z",
            [("2027-01-04T10:00-08:00", 1)],
            "2027-01-04T11:00-08:00",
            "2027-01-05T11:00+01:00",
        ),
        (
            "2027-01-04T07:10Z",
            [("2027-01-04T10:30-08:00", 1)],
            "2027-01-05T11:00-08:00",
            "2027-01-06T11:00+01:00",
        ),
        # The reprisal needs to be free too
        (
            "2027-01-04T07:10Z",
            [("2027-01-05T12:00+01:00", 1)],
            "2027-01-05T11:00-08:00",
            "2027-01-06T11:00+01:00",
        ),
        # Thursday is taken, so this goes over the weekend, when America changes its
        # clocks.  Europe changes two weeks later.
        (
            "2027-03-11T07:10Z",
            [("2027-03-11T11:00-08:00", 2)],
            "2027-03-15T11:00-07:00",
            "2027-03-16T11:00+01:00",
        ),
        (
            "2027-03-25T07:10Z",
            [("2027-03-25T11:00-07:00", 2)],
            "2027-03-29T11:00-07:00",
            "2027-03-30T11:00+02:00",
        ),
    ],
)
def test_auto_ph_plays_at_11am_on_the_next_free_day(
    cron_runs_at: str, busy: list[tuple[str, int]], america: str, europe: str
) -> None:
    async def _run() -> None:
        await _clear_temp_auto_ph_state(TEMP_AUTO_PH_SID)
        try:
            async with get_test_cursor() as cursor:
                for busy_start, hours in busy:
                    busy_epoch = int(datetime.fromisoformat(busy_start).timestamp())
                    await cursor.update(
                        """
                        INSERT INTO r4_schedule (sched_type, sid, sched_start, sched_end)
                        VALUES ('OneUpProducer', %s, %s, %s)
                        """,
                        (TEMP_AUTO_PH_SID, busy_epoch, busy_epoch + hours * 3600),
                    )
                start = await get_next_free_start(
                    cursor, TEMP_AUTO_PH_SID, datetime.fromisoformat(cron_runs_at)
                )
                assert start == datetime.fromisoformat(america)
                assert get_europe_start(start) == datetime.fromisoformat(europe)
        finally:
            await _clear_temp_auto_ph_state(TEMP_AUTO_PH_SID)

    asyncio.run(_run())


@pytest.mark.parametrize(
    ("other_station_is_auto_ph", "expected"),
    [
        # All has new music on Wednesday, so Chill has to wait until Thursday
        (True, "2027-01-07T11:00-08:00"),
        # Anything else on another station does not matter
        (False, "2027-01-06T11:00-08:00"),
    ],
)
def test_auto_ph_is_only_on_one_station_per_day(
    other_station_is_auto_ph: bool, expected: str
) -> None:
    other_sid = TEMP_AUTO_PH_SID + 1

    async def _run() -> None:
        await _clear_temp_auto_ph_state(other_sid)
        try:
            async with get_test_cursor() as cursor:
                now = datetime.fromisoformat("2027-01-06T07:10Z")
                other_start = await get_next_free_start(cursor, other_sid, now)
                assert other_start == datetime.fromisoformat("2027-01-06T11:00-08:00")
                for start in (other_start, get_europe_start(other_start)):
                    await cursor.update(
                        """
                        INSERT INTO r4_schedule
                            (sched_type, sid, sched_start, sched_end, sched_is_auto_ph)
                        VALUES ('OneUpProducer', %s, %s, %s, %s)
                        """,
                        (
                            other_sid,
                            int(start.timestamp()),
                            int(start.timestamp()) + 3600,
                            other_station_is_auto_ph,
                        ),
                    )
                assert await get_next_free_start(
                    cursor, TEMP_AUTO_PH_SID, now
                ) == datetime.fromisoformat(expected)
        finally:
            await _clear_temp_auto_ph_state(other_sid)

    asyncio.run(_run())


def test_make_auto_power_hours_creates_entries_on_requested_station() -> None:
    async def _run() -> None:
        await _clear_temp_auto_ph_state(TEMP_AUTO_PH_SID)

        selected_songs: list[AutoPhSongRow] = []
        original_new_played: dict[int, bool] = {}
        try:
            async with get_test_cursor() as cursor:
                candidate_songs = await cursor.fetch_all(
                    """
                    SELECT r4_songs.song_id, r4_songs.song_length
                    FROM r4_song_sid
                    JOIN r4_songs USING (song_id)
                    WHERE r4_song_sid.sid = 1
                        AND r4_song_sid.song_exists = TRUE
                        AND r4_songs.song_verified = TRUE
                    ORDER BY r4_songs.song_length DESC, r4_songs.song_id
                    LIMIT 64
                    """,
                    row_type=AutoPhSongRow,
                )
                assert candidate_songs

                total_seconds = 0
                for row in candidate_songs:
                    selected_songs.append(row)
                    total_seconds += row["song_length"]
                    if total_seconds > TARGET_LENGTH:
                        break

                assert total_seconds > TARGET_LENGTH
                expected_parts = int(math.ceil(total_seconds / TARGET_LENGTH))
                assert expected_parts >= 2

                song_ids = [row["song_id"] for row in selected_songs]
                await clone_songs_to_sid(cursor, TEMP_AUTO_PH_SID, song_ids)

                original_rows = await cursor.fetch_all(
                    """
                    SELECT song_id, song_new_played
                    FROM r4_songs
                    WHERE song_id = ANY(%s)
                    ORDER BY song_id
                    """,
                    (song_ids,),
                    row_type=SongNewPlayedRow,
                )
                original_new_played = {
                    row["song_id"]: row["song_new_played"] for row in original_rows
                }
                for song_id in song_ids:
                    await cursor.update(
                        "UPDATE r4_songs SET song_new_played = FALSE WHERE song_id = %s",
                        (song_id,),
                    )

                await make_auto_power_hours(
                    cursor,
                    TEMP_AUTO_PH_SID,
                    list(selected_songs),
                    total_seconds,
                    # Wednesday, so that the second part is on Thursday
                    datetime.fromisoformat("2027-01-06T07:10Z"),
                )

                schedule_rows = await cursor.fetch_all(
                    """
                    SELECT sched_id, sched_name, sched_start, sid
                    FROM r4_schedule
                    WHERE sid = %s
                    ORDER BY sched_start, sched_id
                    """,
                    (TEMP_AUTO_PH_SID,),
                    row_type=AutoPhScheduleRow,
                )
                assert len(schedule_rows) == expected_parts * 2
                assert all(row["sid"] == TEMP_AUTO_PH_SID for row in schedule_rows)

                north_america_rows = [
                    row
                    for row in schedule_rows
                    if row["sched_name"] and "Reprisal" not in row["sched_name"]
                ]
                reprisal_rows = [
                    row
                    for row in schedule_rows
                    if row["sched_name"] and "Reprisal" in row["sched_name"]
                ]
                assert len(north_america_rows) == expected_parts
                assert len(reprisal_rows) == expected_parts
                assert (
                    len({row["sched_start"] for row in north_america_rows})
                    == expected_parts
                )
                for north_america_row, reprisal_row in zip(
                    north_america_rows, reprisal_rows, strict=True
                ):
                    assert north_america_row["sched_start"] is not None
                    assert reprisal_row["sched_start"] is not None
                    assert north_america_row["sched_name"] is not None
                    assert north_america_row["sched_name"].startswith(
                        "Jan 06 New Music"
                    )
                    # 11:00 in America to 11:00 the day after in Europe
                    assert reprisal_row["sched_start"] == north_america_row[
                        "sched_start"
                    ] + (15 * 3600)

                one_up_sids = await cursor.fetch_list(
                    """
                    SELECT DISTINCT one_up_sid
                    FROM r4_one_ups
                    JOIN r4_schedule USING (sched_id)
                    WHERE r4_schedule.sid = %s
                    ORDER BY one_up_sid
                    """,
                    (TEMP_AUTO_PH_SID,),
                    row_type=int,
                )
                assert one_up_sids == [TEMP_AUTO_PH_SID]
        finally:
            if original_new_played:
                async with get_test_cursor() as cursor:
                    for song_id, song_new_played in original_new_played.items():
                        await cursor.update(
                            "UPDATE r4_songs SET song_new_played = %s WHERE song_id = %s",
                            (song_new_played, song_id),
                        )
            await _clear_temp_auto_ph_state(TEMP_AUTO_PH_SID)

    asyncio.run(_run())
