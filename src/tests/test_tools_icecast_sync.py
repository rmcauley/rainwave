import asyncio
from unittest.mock import patch

from common import config
from tests.db import get_test_cursor
from tools import icecast_sync

LISTCLIENTS = b"""<?xml version="1.0"?>
<icestats>
    <source mount="/station.mp3">
        <Listeners>2</Listeners>
        <listener id="1"><IP>127.0.0.1</IP></listener>
        <listener id="2"><IP>127.0.0.1</IP></listener>
    </source>
</icestats>"""


def test_stores_listener_count_per_station() -> None:
    requested_urls: list[str] = []

    async def fake_request(
        self: icecast_sync.IcecastSyncCall, client: object, url: str
    ) -> None:
        requested_urls.append(url)
        if url.endswith(".mp3"):
            self.response = LISTCLIENTS

    async def count_rows() -> list[int]:
        async with get_test_cursor() as cursor:
            return [
                await cursor.fetch_guaranteed(
                    "SELECT COALESCE(SUM(lc_guests), 0)::INT FROM r4_listener_counts WHERE sid = %s",
                    (sid,),
                    default=0,
                    var_type=int,
                )
                for sid in (1, 2)
            ]

    before = asyncio.run(count_rows())
    with (
        patch.object(icecast_sync.IcecastSyncCall, "request", fake_request),
        patch.object(icecast_sync, "get_cursor", get_test_cursor),
    ):
        asyncio.run(icecast_sync.sync_listener_counts())
    after = asyncio.run(count_rows())

    # The sample relay in the default config only carries station 1
    assert [after[0] - before[0], after[1] - before[1]] == [2, 0]
    filename = config.stations[1]["stream_filename"]
    assert requested_urls == [
        f"http://127.0.0.1/admin/listclients?mount=/{filename}.mp3",
        f"http://127.0.0.1/admin/listclients?mount=/{filename}.ogg",
    ]
