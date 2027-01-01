import asyncio
from contextlib import asynccontextmanager
from typing import AsyncGenerator
from unittest.mock import AsyncMock, Mock, patch

import pytest

from backend import fill_missing_timeline_cache as module
from backend.fill_missing_timeline_cache import fill_missing_timeline_cache
from common.db.cursor import RainwaveCursor
from common.schedule.timelines import timeline_on_stations
from tests.db import get_test_cursor

TEST_SID = 97


@asynccontextmanager
async def _get_test_tx_cursor() -> AsyncGenerator[RainwaveCursor]:
    async with get_test_cursor() as cursor:
        await cursor.update("BEGIN")
        try:
            yield cursor
        except BaseException:
            await cursor.update("ROLLBACK")
            raise
        await cursor.update("COMMIT")


def test_only_fills_when_missing() -> None:
    cached: dict[int, object] = {}
    timeline = Mock()

    async def update_cache(
        cursor: RainwaveCursor, sid: int, timeline: object, albums: list[object]
    ) -> None:
        cached[sid] = timeline

    async def get_from_cache(sid: int) -> object:
        return cached.get(sid)

    get_timeline = AsyncMock(return_value=timeline)
    with (
        patch.object(module, "get_tx_cursor", _get_test_tx_cursor),
        patch.object(
            module,
            "get_station_timeline_from_cache",
            get_from_cache,
        ),
        patch.object(module, "get_timeline", get_timeline),
        patch.object(module, "update_timeline_api_cache", update_cache),
    ):
        asyncio.run(fill_missing_timeline_cache(TEST_SID))
        assert cached == {TEST_SID: timeline}
        asyncio.run(fill_missing_timeline_cache(TEST_SID))
    get_timeline.assert_awaited_once()


def test_failure_forgets_the_timeline_and_raises() -> None:
    async def get_timeline(cursor: RainwaveCursor, sid: int) -> object:
        timeline_on_stations[sid] = Mock()
        return timeline_on_stations[sid]

    with (
        patch.object(module, "get_tx_cursor", _get_test_tx_cursor),
        patch.object(
            module, "get_station_timeline_from_cache", AsyncMock(return_value=None)
        ),
        patch.object(module, "get_timeline", get_timeline),
        patch.object(
            module,
            "update_timeline_api_cache",
            AsyncMock(side_effect=ValueError("no current entry")),
        ),
        pytest.raises(ValueError, match="no current entry"),
    ):
        asyncio.run(fill_missing_timeline_cache(TEST_SID))
    assert TEST_SID not in timeline_on_stations
