import asyncio
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from time import time as timestamp

from common.cache import cache
from common.cache.station_cache import cache_get_station, cache_set_station
from common.db import connection as db_connection
from common.db.connection import db_connect
from common.db.cursor import get_cursor, get_tx_cursor
from common.playlist.cooldown_config import cooldown_config, prepare_cooldown_algorithm
from common.playlist.object_counts import update_playlist_object_counts
from common.requests import request_sequencing
from common.schedule.advance_timeline import (
    advance_timeline,
    format_song_for_liquidsoap,
    process_timeline_advance,
)
from common.schedule.create_schedule_entry import create_schedule_entry
from common.schedule.election.election import Election
from common.schedule.power_hours.power_hour import PowerHour
from common.schedule.power_hours.power_hour_song import PowerHourSong
from common.schedule.schedule_entry_types import ScheduleEntryType
from common.schedule.timeline import load_timeline
from common.schedule.timelines import timeline_on_stations
from common.schedule.timeline_types import TimelineOnStation
from tests.seed_data import TUNED_IN_LOCKED_TO_OTHER_STATION_USER_ID

SOURCE_SID = 1
TEST_SID = 2


@asynccontextmanager
async def fresh_connections() -> AsyncGenerator[None]:
    if db_connection.db_pool is not None:
        await db_connection.db_pool.close()
        db_connection.db_pool = None
    if cache.client is not None:
        await cache.client.close()
        cache.client = None

    async with db_connect(auto_retry=False), cache.cache_connect():
        yield
        # Every advance brings listeners closer to being unlocked from the station.
        async with get_cursor() as cursor:
            await cursor.update(
                "UPDATE r4_listeners SET listener_lock = TRUE, listener_lock_sid = %s, listener_lock_counter = 5 WHERE user_id = %s",
                (TEST_SID, TUNED_IN_LOCKED_TO_OTHER_STATION_USER_ID),
            )


async def _reset_station_two_from_station_one() -> None:
    timeline_on_stations.pop(TEST_SID, None)
    async with get_cursor() as cursor:
        await cursor.update(
            """
            DELETE FROM r4_election_entries
            WHERE elec_id IN (SELECT elec_id FROM r4_elections WHERE sid = %s)
            """,
            (TEST_SID,),
        )
        for table in (
            "r4_elections",
            "r4_schedule",
            "r4_song_history",
            "r4_song_sid",
            "r4_album_sid",
            "r4_group_sid",
        ):
            await cursor.update(f"DELETE FROM {table} WHERE sid = %s", (TEST_SID,))

        await cursor.update(
            """
            INSERT INTO r4_group_sid (group_id, sid, group_display)
            SELECT group_id, %s, group_display
            FROM r4_group_sid
            WHERE sid = %s
            """,
            (TEST_SID, SOURCE_SID),
        )
        await cursor.update(
            """
            INSERT INTO r4_album_sid (
                album_id,
                sid,
                album_song_count,
                album_newest_song_time,
                album_art_url
            )
            SELECT
                album_id,
                %s,
                album_song_count,
                album_newest_song_time,
                album_art_url
            FROM r4_album_sid
            WHERE sid = %s
            """,
            (TEST_SID, SOURCE_SID),
        )
        await cursor.update(
            """
            INSERT INTO r4_song_sid (
                song_id,
                sid
            )
            SELECT
                song_id,
                %s
            FROM r4_song_sid
            WHERE sid = %s
            """,
            (TEST_SID, SOURCE_SID),
        )


async def _prepare_station_two_for_advance() -> None:
    await _reset_station_two_from_station_one()

    cooldown_config.pop(TEST_SID, None)
    request_sequencing.elections_since_last_request.pop(TEST_SID, None)
    request_sequencing.number_of_elections_to_fulfill_requests.pop(TEST_SID, None)

    await cache_set_station(
        TEST_SID, request_sequencing.ELECTIONS_SINCE_LAST_REQUEST_CACHE_KEY, 0
    )
    await cache_set_station(
        TEST_SID,
        request_sequencing.NUMBER_OF_ELECTIONS_TO_FULFILL_REQUESTS_CACHE_KEY,
        0,
    )

    await update_playlist_object_counts()

    async with get_cursor() as cursor:
        await prepare_cooldown_algorithm(cursor, TEST_SID)
        await load_timeline(cursor, TEST_SID)


async def _advance_timeline_for_test(sid: int) -> str:
    async with get_tx_cursor() as cursor:
        next_song = await advance_timeline(cursor, sid)
    return format_song_for_liquidsoap(next_song)


async def _process_timeline_advance_for_test(sid: int) -> None:
    async with get_tx_cursor() as cursor:
        await process_timeline_advance(cursor, sid)


async def _verify_advance_timeline_progression() -> None:
    async with fresh_connections():
        await _prepare_station_two_for_advance()

        result = await _advance_timeline_for_test(TEST_SID)

        timeline = timeline_on_stations[TEST_SID]
        assert isinstance(timeline, TimelineOnStation)
        assert timeline.current is not None
        assert not timeline.history

        first_entry_id = getattr(timeline.current, "id")
        first_song = timeline.current.get_song_on_station_to_play()
        assert (
            result
            == f'annotate:crossfade="1",replay_gain="{first_song.data["song_replay_gain"]}":{first_song.filename}'
        )

        await _process_timeline_advance_for_test(TEST_SID)

        bootstrapped_timeline = await cache_get_station(TEST_SID, "timeline")
        assert isinstance(bootstrapped_timeline, TimelineOnStation)
        assert bootstrapped_timeline.current is not None
        assert getattr(bootstrapped_timeline.current, "id") == first_entry_id
        assert not bootstrapped_timeline.history
        assert len(bootstrapped_timeline.upnext) >= 1

        second_result = await _advance_timeline_for_test(TEST_SID)
        advanced_timeline = timeline_on_stations[TEST_SID]
        assert advanced_timeline.current is not None
        second_entry_id = getattr(advanced_timeline.current, "id")
        second_song = advanced_timeline.current.get_song_on_station_to_play()
        assert second_entry_id != first_entry_id
        assert (
            second_result
            == f'annotate:crossfade="1",replay_gain="{second_song.data["song_replay_gain"]}":{second_song.filename}'
        )
        assert (
            advanced_timeline.history[0].get_song_on_station_to_play().id
            == first_song.id
        )

        await _process_timeline_advance_for_test(TEST_SID)

        progressed_timeline = await cache_get_station(TEST_SID, "timeline")
        assert isinstance(progressed_timeline, TimelineOnStation)
        assert progressed_timeline.current is not None
        assert (
            progressed_timeline.history[0].get_song_on_station_to_play().id
            == first_song.id
        )
        assert getattr(progressed_timeline.current, "id") == second_entry_id
        assert (
            progressed_timeline.current.get_song_on_station_to_play().id
            == second_song.id
        )
        assert len(progressed_timeline.upnext) >= 1

        async with get_cursor() as cursor:
            history_ids = await cursor.fetch_list(
                """
                SELECT song_id
                FROM r4_song_history
                WHERE sid = %s
                ORDER BY songhist_id DESC
                LIMIT 1
                """,
                (TEST_SID,),
                row_type=int,
            )
        assert history_ids == [first_song.id]


async def _verify_phase_one_recovery_from_database() -> None:
    async with fresh_connections():
        await _prepare_station_two_for_advance()

        await _advance_timeline_for_test(TEST_SID)
        first_timeline = timeline_on_stations[TEST_SID]
        assert first_timeline.current is not None
        first_entry_id = getattr(first_timeline.current, "id")
        first_song_id = first_timeline.current.get_song_on_station_to_play().id

        timeline_on_stations.pop(TEST_SID, None)

        await _advance_timeline_for_test(TEST_SID)
        recovered_timeline = timeline_on_stations[TEST_SID]
        assert recovered_timeline.current is not None
        assert getattr(recovered_timeline.current, "id") != first_entry_id
        assert recovered_timeline.history
        assert getattr(recovered_timeline.history[0], "id") == first_entry_id

        await _process_timeline_advance_for_test(TEST_SID)

        async with get_cursor() as cursor:
            history_ids = await cursor.fetch_list(
                """
                SELECT song_id
                FROM r4_song_history
                WHERE sid = %s
                ORDER BY songhist_id DESC
                LIMIT 1
                """,
                (TEST_SID,),
                row_type=int,
            )
        assert history_ids == [first_song_id]


async def _advance_and_process() -> TimelineOnStation:
    await _advance_timeline_for_test(TEST_SID)
    await _process_timeline_advance_for_test(TEST_SID)
    return timeline_on_stations[TEST_SID]


async def _schedule_hour_that_is_due(
    sched_type: ScheduleEntryType, song_count: int = 0
) -> None:
    async with get_cursor() as cursor:
        now = int(timestamp())
        row = await create_schedule_entry(
            cursor,
            {
                "sched_start": now - 30,
                "sched_end": now + 3600,
                "sched_type": sched_type,
                "sched_name": "Due Hour",
                "sched_url": None,
                "sid": TEST_SID,
                "sched_timed": True,
                "sched_creator_user_id": None,
                "sched_is_auto_ph": False,
            },
        )
        if song_count:
            power_hour = PowerHour("OneUpProducer", row)
            for song_id in await cursor.fetch_list(
                "SELECT song_id FROM r4_song_sid WHERE sid = %s ORDER BY song_id LIMIT %s",
                (TEST_SID, song_count),
                row_type=int,
            ):
                await power_hour.add_song_id(cursor, song_id)
            # add_song_id shortens the hour to the length of its songs
            await cursor.update(
                "UPDATE r4_schedule SET sched_end = %s WHERE sched_id = %s",
                (now + 3600, row["sched_id"]),
            )


async def _verify_running_station_picks_up_pvp_hour() -> None:
    async with fresh_connections():
        await _prepare_station_two_for_advance()
        timeline = await _advance_and_process()
        assert [entry.sched_name for entry in timeline.upnext] == [None, None]

        await _schedule_hour_that_is_due("PVPElectionProducer")
        timeline = await _advance_and_process()
        assert [entry.sched_name for entry in timeline.upnext] == [None, "Due Hour"]
        timeline = await _advance_and_process()
        assert [entry.sched_name for entry in timeline.upnext] == ["Due Hour"] * 2
        for entry in timeline.upnext:
            assert isinstance(entry, Election)
            assert entry.data["elec_type"] == "PVPElection"
            assert len(entry.entries) == 2

        # Every election plays once.
        played_ids: list[int] = []
        for _ in range(4):
            upnext_ids = [getattr(entry, "id") for entry in timeline.upnext]
            assert len(set(upnext_ids)) == 2
            timeline = await _advance_and_process()
            assert isinstance(timeline.current, Election)
            assert timeline.current.data["elec_type"] == "PVPElection"
            played_ids.append(timeline.current.id)
        assert played_ids == sorted(set(played_ids))

        # Also after a restart.
        upnext_ids = [getattr(entry, "id") for entry in timeline.upnext]
        timeline_on_stations.pop(TEST_SID, None)
        async with get_cursor() as cursor:
            reloaded = await load_timeline(cursor, TEST_SID)
        assert isinstance(reloaded.current, Election)
        assert reloaded.current.id == played_ids[-1]
        assert [getattr(entry, "id") for entry in reloaded.upnext] == upnext_ids


async def _verify_running_station_picks_up_power_hour_and_survives_restart() -> None:
    async with fresh_connections():
        await _prepare_station_two_for_advance()
        await _advance_and_process()

        await _schedule_hour_that_is_due("OneUpProducer", song_count=4)
        await _advance_and_process()
        timeline = await _advance_and_process()
        first, second = timeline.upnext
        assert isinstance(first, PowerHourSong) and isinstance(second, PowerHourSong)
        assert first.data["one_up_order"] == 0
        assert second.data["one_up_order"] == 1

        await _advance_and_process()
        timeline = await _advance_and_process()
        assert isinstance(timeline.current, PowerHourSong)
        assert timeline.current.id == second.id
        upnext_ids = [getattr(entry, "id") for entry in timeline.upnext]

        # Restarting must neither repeat the song that is playing nor go back to an older one.
        timeline_on_stations.pop(TEST_SID, None)
        async with get_cursor() as cursor:
            reloaded = await load_timeline(cursor, TEST_SID)
        assert isinstance(reloaded.current, PowerHourSong)
        assert reloaded.current.id == second.id
        assert [getattr(entry, "id") for entry in reloaded.upnext] == upnext_ids


def test_running_station_picks_up_pvp_hour() -> None:
    asyncio.run(_verify_running_station_picks_up_pvp_hour())


def test_running_station_picks_up_power_hour_and_survives_restart() -> None:
    asyncio.run(_verify_running_station_picks_up_power_hour_and_survives_restart())


def test_advance_timeline_progression() -> None:
    asyncio.run(_verify_advance_timeline_progression())


def test_advance_timeline_recovers_from_phase_one_only_state() -> None:
    asyncio.run(_verify_phase_one_recovery_from_database())
