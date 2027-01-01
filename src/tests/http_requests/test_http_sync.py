import asyncio
from typing import Any, Callable
from unittest.mock import AsyncMock, Mock, patch

from tornado.httpclient import HTTPResponse
from tornado.testing import gen_test  # pyright: ignore[reportUnknownVariableType]

from api.helpers.sync_waiters import SyncWaiter
from api.routes.sync import SyncRequest
from common.zeromq import zeromq
from tests.http_requests.base import AuthData, FormValue, RequestClassesTestCase
from tests.seed_data import (
    ANONYMOUS_API_KEY,
    ANONYMOUS_USER_ID,
    SITE_ADMIN_API_KEY,
    SITE_ADMIN_USER_ID,
)

# There is no backend running for this station during tests.
OFFLINE_SID = 2


class TestSync(RequestClassesTestCase):
    def _auth_data(self, **extra: FormValue) -> AuthData:
        data: AuthData = {
            "user_id": SITE_ADMIN_USER_ID,
            "key": SITE_ADMIN_API_KEY,
            "sid": 1,
        }
        data.update(extra)
        return data

    async def _sync_until_message(
        self, auth_data: AuthData, message: dict[str, Any]
    ) -> dict[str, Any]:
        """
        Makes a sync request that is expected to wait, then repeats the ZeroMQ message
        until there is a response, as the first messages can be sent too early.
        """
        request = asyncio.ensure_future(
            self.post_form("/api4/sync", auth_data, request_timeout=10)
        )
        await asyncio.sleep(0.3)
        assert not request.done()
        while not request.done():
            zeromq.publish(message)
            await asyncio.wait([request], timeout=0.2)
        response: HTTPResponse = request.result()
        assert response.code == 200
        return self.payload(response)

    def _assert_everything(self, payload: dict[str, Any]) -> None:
        for key in (
            "user",
            "request_line",
            "sched_current",
            "sched_next",
            "sched_history",
            "all_stations_info",
            "api_info",
        ):
            assert key in payload
        assert "sync_result" not in payload
        assert "live_voting" not in payload

    @gen_test
    async def test_resync_responds_immediately(self) -> None:
        payload = self.payload(
            await self.post_form("/api4/sync", self._auth_data(resync="true"))
        )
        self._assert_everything(payload)
        assert payload["user"]["id"] == SITE_ADMIN_USER_ID

    @gen_test
    async def test_different_known_event_id_responds_immediately(self) -> None:
        payload = self.payload(
            await self.post_form("/api4/sync", self._auth_data(known_event_id=99999999))
        )
        self._assert_everything(payload)

    @gen_test(timeout=20)
    async def test_waits_for_song_change(self) -> None:
        info = self.payload(await self.post_form("/api4/info", self._auth_data()))
        for extra in (
            {"known_event_id": info["sched_current"]["id"]},
            # The stream widget sends 0 when it does not know the event
            {"known_event_id": 0},
            {"resync": "false"},
        ):
            payload = await self._sync_until_message(
                self._auth_data(**extra), {"action": "update_all", "sid": 1}
            )
            self._assert_everything(payload)

    @gen_test(timeout=20)
    async def test_only_sends_user_when_user_changes(self) -> None:
        payload = await self._sync_until_message(
            self._auth_data(), {"action": "update_user", "user_id": SITE_ADMIN_USER_ID}
        )
        assert payload.keys() == {"user", "api_info"}
        assert payload["user"]["id"] == SITE_ADMIN_USER_ID

        anonymous = self._auth_data(user_id=ANONYMOUS_USER_ID, key=ANONYMOUS_API_KEY)
        info = self.payload(await self.post_form("/api4/info", anonymous))
        payload = await self._sync_until_message(
            anonymous,
            {
                "action": "update_listen_key",
                "listen_key": info["user"]["listen_key"],
            },
        )
        assert payload.keys() == {"user", "api_info"}

    @gen_test(timeout=20)
    async def test_offline_station(self) -> None:
        # Clients look for station_offline in an HTTP 200 response
        response = await self.post_form(
            "/api4/sync", self._auth_data(sid=OFFLINE_SID, resync="true")
        )
        assert response.code == 200
        payload = self.payload(response)
        assert payload["sync_result"]["tl_key"] == "station_offline"
        assert "error" not in payload

        # offline_ack waits until something happens
        payload = await self._sync_until_message(
            self._auth_data(sid=OFFLINE_SID, offline_ack="true"),
            {"action": "update_all", "sid": OFFLINE_SID},
        )
        assert payload["sync_result"]["tl_key"] == "station_offline"

    @gen_test
    async def test_requires_valid_user(self) -> None:
        for data, tl_key in (
            ({"sid": 1}, "auth_required"),
            (self._auth_data(key="wrongkey12"), "auth_failed"),
        ):
            response = await self.post_form("/api4/sync", data, raise_error=False)
            assert response.code == 403
            payload = self.payload(response)
            assert payload["sync_result"]["tl_key"] == tl_key
            assert payload["sync_result"]["code"] == 403

    @gen_test
    async def test_whitespace_is_sent_while_waiting(self) -> None:
        handler: Any = SyncRequest.__new__(SyncRequest)
        waiter = SyncWaiter(SITE_ADMIN_USER_ID, None)
        write = Mock()
        with (
            patch.object(handler, "write", write, create=True),
            patch.object(handler, "flush", AsyncMock(), create=True),
            patch("api.routes.sync.KEEP_ALIVE_SECONDS", 0.01),
        ):
            asyncio.get_running_loop().call_later(0.1, _wake_for_song_change(waiter))
            await handler._wait_for_change(waiter)
        assert write.call_count >= 2
        write.assert_called_with(" ")


def _wake_for_song_change(waiter: SyncWaiter) -> Callable[[], None]:
    def wake() -> None:
        waiter.song_changed = True
        waiter.wake.set()

    return wake
