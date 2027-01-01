# pyright: reportAttributeAccessIssue=false

import asyncio
from contextlib import asynccontextmanager
from unittest.mock import AsyncMock, patch

import pytest

from api.server import APIServer


@asynccontextmanager
async def _noop_async_context(*args: object, **kwargs: object):
    yield None


def test_api_server_start_creates_forked_children() -> None:
    with patch("api.server.run_forked_processes") as run_forked_processes:
        APIServer().start(
            per_port_logging=True,
            api_num_processes=2,
            enable_periodic_jobs=True,
        )

    process_specs = run_forked_processes.call_args.args[0]
    assert [spec.name for spec in process_specs] == [
        "rainwave-api-0",
        "rainwave-api-1",
    ]
    assert process_specs[0].kwargs == {
        "task_id": 0,
        "per_port_logging": True,
        "enable_periodic_jobs": True,
    }
    assert process_specs[1].kwargs == {
        "task_id": 1,
        "per_port_logging": True,
        "enable_periodic_jobs": True,
    }


def test_api_server_only_starts_when_every_station_is_playing() -> None:
    cached_sids = {1, 3}

    async def get_from_cache(sid: int) -> object:
        return {"sched_current": {}} if sid in cached_sids else None

    with (
        patch("api.server.db_connect", side_effect=_noop_async_context),
        patch("api.server.cache_connect", side_effect=_noop_async_context),
        patch("api.server.update_playlist_object_counts", new=AsyncMock()),
        patch("api.server.update_all_artists_cache", new=AsyncMock()),
        patch("api.server.update_all_groups_cache", new=AsyncMock()),
        patch("api.server.get_station_timeline_from_cache", new=get_from_cache),
        patch("api.server.log.critical") as log_critical,
    ):
        with pytest.raises(RuntimeError, match=r"station\(s\) 2, 4"):
            asyncio.run(APIServer().warmup([1, 2, 3, 4]))
        log_critical.assert_called_once()

        cached_sids.update({2, 4})
        asyncio.run(APIServer().warmup([1, 2, 3, 4]))
        log_critical.assert_called_once()
