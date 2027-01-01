import asyncio
from typing import TypedDict

from tornado.testing import gen_test  # pyright: ignore[reportUnknownVariableType]

from tests.db import get_test_cursor
from tests.http_requests.base import RequestClassesTestCase


class AnonymousListenerTestRow(TypedDict):
    listener_icecast_id: int
    listener_ip: str
    listener_key: str
    listener_voted_entry: int | None


class TestListenerDetect(RequestClassesTestCase):
    # These addresses are reserved for documentation.
    ip_a = "192.0.2.1"
    ip_b = "192.0.2.2"

    async def _tune_in(self, client: int, ip: str, listen_key: str = "") -> None:
        response = await self.post_form(
            "/api4/listener_add/1",
            {
                "client": client,
                "mount": f"/station.mp3?{f'1:{listen_key}' if listen_key else ''}&{ip}",
                "ip": "127.0.0.1",
                "agent": "VLC",
            },
            raise_error=False,
        )
        assert response.headers.get("icecast-auth-user") == "1"

    async def _listeners(self) -> list[AnonymousListenerTestRow]:
        async with get_test_cursor() as cursor:
            return await cursor.fetch_all(
                """
                SELECT listener_icecast_id, listener_ip, listener_key, listener_voted_entry
                FROM r4_listeners
                WHERE listener_ip LIKE '192.0.2.%' AND user_id = 1
                ORDER BY listener_ip
                """,
                row_type=AnonymousListenerTestRow,
            )

    async def _delete_listeners(self) -> None:
        async with get_test_cursor() as cursor:
            await cursor.update(
                "DELETE FROM r4_listeners WHERE listener_ip LIKE '192.0.2.%' AND user_id = 1"
            )

    @gen_test
    async def test_one_anonymous_listener_for_each_ip(self) -> None:
        await self._delete_listeners()
        await self._tune_in(101, self.ip_a, "aaaaaaaaaa")
        await self._tune_in(102, self.ip_b, "bbbbbbbbbb")
        assert [row["listener_key"] for row in await self._listeners()] == [
            "aaaaaaaaaa",
            "bbbbbbbbbb",
        ]

        # Players without a listen key are allowed to listen, and don't affect others.
        await self._tune_in(103, self.ip_a)
        await self._tune_in(104, "192.0.2.3")
        assert [row["listener_icecast_id"] for row in await self._listeners()] == [
            101,
            102,
        ]

        # Someone else at the same address takes over the record.
        await self._tune_in(105, self.ip_a, "cccccccccc")
        assert [row["listener_key"] for row in await self._listeners()] == [
            "cccccccccc",
            "bbbbbbbbbb",
        ]

        # Moving to the address of someone who voted does not give another vote.
        async with get_test_cursor() as cursor:
            await cursor.update(
                "UPDATE r4_listeners SET listener_voted_entry = 5 WHERE listener_ip = %s",
                (self.ip_a,),
            )
        await self._tune_in(106, self.ip_a, "bbbbbbbbbb")
        assert await self._listeners() == [
            {
                "listener_icecast_id": 106,
                "listener_ip": self.ip_a,
                "listener_key": "bbbbbbbbbb",
                "listener_voted_entry": 5,
            }
        ]
        await self._delete_listeners()

    @gen_test
    async def test_anonymous_listener_tuning_in_many_times_at_once(self) -> None:
        for _ in range(5):
            await self._delete_listeners()
            await asyncio.gather(
                *(self._tune_in(200 + i, self.ip_a, f"{i % 3}" * 10) for i in range(8))
            )
            assert len(await self._listeners()) == 1
        await self._delete_listeners()

    @gen_test
    async def test_listener_add_anonymous_no_listen_key(self) -> None:
        response = await self.post_form(
            "/api4/listener_add/1",
            {
                "client": 1,
                "mount": "/station.mp3",
                "ip": "127.0.0.1",
                "agent": "VLC",
            },
            raise_error=False,
        )
        assert response.code == 200
        assert response.headers.get("icecast-auth-user") == "1"

    @gen_test
    async def test_listener_add_and_remove_with_listen_key(self) -> None:
        response = await self.post_form(
            "/api4/listener_add/1",
            {
                "client": 2,
                "mount": f"/station.mp3?1:aaaaaaaaaa&{self.ip_a}",
                "ip": "127.0.0.1",
                "agent": "VLC",
            },
            raise_error=False,
        )
        assert response.code == 200
        assert response.headers.get("icecast-auth-user") == "1"

        response = await self.post_form(
            "/api4/listener_remove",
            {"client": 2},
            raise_error=False,
        )
        assert response.code == 200
        assert response.headers.get("icecast-auth-user") == "1"
