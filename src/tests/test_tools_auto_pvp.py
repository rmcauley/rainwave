from __future__ import annotations

import asyncio
from datetime import datetime
from typing import TypedDict

import pytest

from common.schedule.create_schedule_entry import create_schedule_entry
from tests.db import get_test_cursor
from tools.auto_pvp import (
    PVP_START_HOUR,
    get_auto_pvp_schedule_entry,
    is_station_busy,
    station_for_day_of_week_america,
    station_for_day_of_week_europe,
)
from common.schedule.next_start import AMERICA, EUROPE, get_next_start


class AutoPvpScheduleRow(TypedDict):
    sched_end: int | None
    sched_is_auto_ph: bool | None
    sched_name: str | None
    sched_start: int | None
    sched_type: str
    sid: int


async def _delete_schedule_by_start(sched_start: int) -> None:
    async with get_test_cursor() as cursor:
        await cursor.update(
            "DELETE FROM r4_schedule WHERE sched_start = %s", (sched_start,)
        )


def test_get_auto_pvp_schedule_entry_covers_normal_special_and_skip_paths() -> None:
    monday = datetime(2026, 4, 6, 10, 0, 0, tzinfo=AMERICA)
    monday_entry = get_auto_pvp_schedule_entry(monday, station_for_day_of_week_america)
    assert monday_entry is not None
    assert monday_entry["sid"] == 4
    assert monday_entry["sched_name"] == "PvP Hour"
    assert monday_entry["sched_start"] == int(monday.timestamp())
    assert monday_entry["sched_end"] == int(monday.timestamp()) + 3600
    assert monday_entry["sched_type"] == "PVPElectionProducer"
    assert monday_entry["sched_is_auto_ph"] is False

    sunday = datetime(2026, 4, 12, 10, 0, 0, tzinfo=AMERICA)
    chill_entry = get_auto_pvp_schedule_entry(sunday, station_for_day_of_week_america)
    assert chill_entry is not None
    assert chill_entry["sid"] == 6
    assert chill_entry["sched_name"] == "Chill-Off Hour"

    assert get_auto_pvp_schedule_entry(monday, (0, 0, 0, 0, 0, 0, 0)) is None


def test_auto_pvp_schedule_entries_insert_with_expected_shape() -> None:
    async def _run() -> None:
        pacific_start = datetime(2030, 4, 8, 10, 0, 0, tzinfo=AMERICA)
        europe_start = datetime(2030, 4, 8, 10, 0, 0, tzinfo=EUROPE)

        pacific_entry = get_auto_pvp_schedule_entry(
            pacific_start, station_for_day_of_week_america
        )
        europe_entry = get_auto_pvp_schedule_entry(
            europe_start, station_for_day_of_week_europe
        )
        assert pacific_entry is not None
        assert europe_entry is not None

        try:
            await _delete_schedule_by_start(pacific_entry["sched_start"] or 0)
            await _delete_schedule_by_start(europe_entry["sched_start"] or 0)

            async with get_test_cursor() as cursor:
                await create_schedule_entry(cursor, pacific_entry)
                await create_schedule_entry(cursor, europe_entry)

                inserted_rows = await cursor.fetch_all(
                    """
                    SELECT sched_start, sched_end, sched_name, sched_type, sid, sched_is_auto_ph
                    FROM r4_schedule
                    WHERE sched_start IN (%s, %s)
                    ORDER BY sched_start
                    """,
                    (pacific_entry["sched_start"], europe_entry["sched_start"]),
                    row_type=AutoPvpScheduleRow,
                )

                assert len(inserted_rows) == 2
                assert inserted_rows[0] == {
                    "sched_start": europe_entry["sched_start"],
                    "sched_end": europe_entry["sched_end"],
                    "sched_name": europe_entry["sched_name"],
                    "sched_type": "PVPElectionProducer",
                    "sid": europe_entry["sid"],
                    "sched_is_auto_ph": False,
                }
                assert inserted_rows[1] == {
                    "sched_start": pacific_entry["sched_start"],
                    "sched_end": pacific_entry["sched_end"],
                    "sched_name": pacific_entry["sched_name"],
                    "sched_type": "PVPElectionProducer",
                    "sid": pacific_entry["sid"],
                    "sched_is_auto_ph": False,
                }
        finally:
            await _delete_schedule_by_start(int(pacific_start.timestamp()))
            await _delete_schedule_by_start(int(europe_start.timestamp()))

    asyncio.run(_run())


@pytest.mark.parametrize(
    ("cron_runs_at", "america", "europe"),
    [
        # Winter: it is still Sunday in America when this runs on Monday morning
        ("2027-01-04T07:10Z", "2027-01-04T10:00-08:00", "2027-01-04T10:00+01:00"),
        ("2027-07-05T07:10Z", "2027-07-05T10:00-07:00", "2027-07-05T10:00+02:00"),
        # The clocks change in America, and then in Europe
        ("2027-03-14T07:10Z", "2027-03-14T10:00-07:00", "2027-03-14T10:00+01:00"),
        ("2027-11-07T07:10Z", "2027-11-07T10:00-08:00", "2027-11-07T10:00+01:00"),
        ("2027-03-28T07:10Z", "2027-03-28T10:00-07:00", "2027-03-28T10:00+02:00"),
        ("2027-10-31T07:10Z", "2027-10-31T10:00-07:00", "2027-10-31T10:00+01:00"),
    ],
)
def test_pvp_is_always_later_today_at_10am_local_time(
    cron_runs_at: str, america: str, europe: str
) -> None:
    now = datetime.fromisoformat(cron_runs_at)
    for tz, expected in ((AMERICA, america), (EUROPE, europe)):
        start = get_next_start(now, PVP_START_HOUR, tz)
        assert start == datetime.fromisoformat(expected)
        assert (start.hour, start.date().isoformat()) == (10, expected[:10])


def test_next_start_is_tomorrow_when_it_already_started() -> None:
    start = datetime(2027, 1, 4, 10, tzinfo=AMERICA)
    assert get_next_start(start, 10, AMERICA) == datetime(
        2027, 1, 5, 10, tzinfo=AMERICA
    )


@pytest.mark.parametrize(
    ("staff_start", "staff_end", "same_station", "used", "expected"),
    [
        ("10:00", "11:00", True, False, True),
        # Starts before or ends after the PVP
        ("09:00", "10:30", True, False, True),
        ("10:30", "12:00", True, False, True),
        # Right before and right after are fine
        ("09:00", "10:00", True, False, False),
        ("11:00", "12:00", True, False, False),
        ("10:00", "11:00", False, False, False),
        ("10:00", "11:00", True, True, False),
    ],
)
def test_auto_pvp_is_skipped_when_staff_scheduled_something(
    staff_start: str, staff_end: str, same_station: bool, used: bool, expected: bool
) -> None:
    def _epoch(time: str) -> int:
        start = datetime.fromisoformat(f"2030-04-08T{time}").replace(tzinfo=AMERICA)
        return int(start.timestamp())

    async def _run() -> None:
        entry = get_auto_pvp_schedule_entry(
            datetime(2030, 4, 8, PVP_START_HOUR, tzinfo=AMERICA),
            station_for_day_of_week_america,
        )
        assert entry is not None
        try:
            async with get_test_cursor() as cursor:
                await cursor.update(
                    """
                    INSERT INTO r4_schedule
                        (sched_type, sid, sched_start, sched_end, sched_used)
                    VALUES ('OneUpProducer', %s, %s, %s, %s)
                    """,
                    (
                        entry["sid"] if same_station else entry["sid"] + 1,
                        _epoch(staff_start),
                        _epoch(staff_end),
                        used,
                    ),
                )
                assert await is_station_busy(cursor, entry) is expected
        finally:
            await _delete_schedule_by_start(_epoch(staff_start))

    asyncio.run(_run())
