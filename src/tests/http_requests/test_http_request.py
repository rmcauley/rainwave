from tornado.testing import gen_test  # pyright: ignore[reportUnknownVariableType]

from tests.http_requests.base import AuthData, FormValue, RequestClassesTestCase
from tests.seed_data import (
    ANONYMOUS_API_KEY,
    ANONYMOUS_USER_ID,
    SITE_ADMIN_API_KEY,
    SITE_ADMIN_USER_ID,
)


class TestRequest(RequestClassesTestCase):
    def _auth_data(self, **extra: FormValue) -> AuthData:
        data: AuthData = {
            "user_id": SITE_ADMIN_USER_ID,
            "key": SITE_ADMIN_API_KEY,
            "sid": 1,
        }
        data.update(extra)
        return data

    def _anon_auth_data(self, **extra: FormValue) -> AuthData:
        return self._auth_data(
            user_id=ANONYMOUS_USER_ID, key=ANONYMOUS_API_KEY, **extra
        )

    @gen_test
    async def test_delete_request_fails_when_missing(self) -> None:
        response = await self.post_form(
            "/api4/delete_request",
            self._auth_data(song_id=5),
            raise_error=False,
        )
        payload = self.payload(response)
        assert response.code == 200
        assert payload["error"]["tl_key"] == "song_not_requested"

        response = await self.post_form(
            "/api4/delete_request",
            self._anon_auth_data(song_id=5),
            raise_error=False,
        )
        assert response.code == 403
        payload = self.payload(response)
        assert payload["error"]["tl_key"] == "login_required"

    @gen_test
    async def test_request_song(self) -> None:
        song_id = 50
        await self.post_form("/api4/clear_requests", self._auth_data())
        response = await self.post_form(
            "/api4/request", self._auth_data(song_id=song_id)
        )
        payload = self.payload(response)
        assert payload["request_result"]["success"] is True

        song = self.payload(
            await self.post_form("/api4/song", self._auth_data(id=song_id))
        )["song"]
        requests = self.payload(await self.post_form("/api4/info", self._auth_data()))[
            "requests"
        ]
        assert [request["id"] for request in requests] == [song_id]
        assert requests[0]["artists"] == [
            {"id": artist["id"], "name": artist["name"]} for artist in song["artists"]
        ]
        # The album must carry its own ratings, not the song's.
        for field in ("id", "name", "rating", "fave"):
            assert requests[0]["albums"][0][field] == song["albums"][0][field]
        await self.post_form("/api4/clear_requests", self._auth_data())

    @gen_test
    async def test_request_favorited_fails(self) -> None:
        response = await self.post_form(
            "/api4/request_favorited_songs",
            self._auth_data(),
            raise_error=False,
        )
        assert response.code == 200
        payload = self.payload(response)
        assert payload["error"]["tl_key"] == "request_favorited_failed"

        response = await self.post_form(
            "/api4/request_favorited_songs",
            self._anon_auth_data(),
            raise_error=False,
        )
        assert response.code == 403
        payload = self.payload(response)
        assert payload["error"]["tl_key"] == "login_required"

    @gen_test
    async def test_clear_requests(self) -> None:
        response = await self.post_form("/api4/clear_requests", self._auth_data())
        payload = self.payload(response)
        assert "requests" in payload

        response = await self.post_form(
            "/api4/clear_requests",
            self._anon_auth_data(),
            raise_error=False,
        )
        assert response.code == 403
        payload = self.payload(response)
        assert payload["error"]["tl_key"] == "login_required"

    @gen_test
    async def test_clear_requests_on_cooldown(self) -> None:
        response = await self.post_form(
            "/api4/clear_requests_on_cooldown",
            self._auth_data(),
        )
        payload = self.payload(response)
        assert "requests" in payload

        response = await self.post_form(
            "/api4/clear_requests_on_cooldown",
            self._anon_auth_data(),
            raise_error=False,
        )
        assert response.code == 403
        payload = self.payload(response)
        assert payload["error"]["tl_key"] == "login_required"

    @gen_test
    async def test_pause_unpause_request_queue(self) -> None:
        response = await self.post_form("/api4/pause_request_queue", self._auth_data())
        payload = self.payload(response)
        assert "user" in payload

        response = await self.post_form(
            "/api4/unpause_request_queue",
            self._auth_data(),
        )
        payload = self.payload(response)
        assert "user" in payload

        response = await self.post_form(
            "/api4/pause_request_queue",
            self._anon_auth_data(),
            raise_error=False,
        )
        assert response.code == 403
        payload = self.payload(response)
        assert payload["error"]["tl_key"] == "login_required"

        response = await self.post_form(
            "/api4/unpause_request_queue",
            self._anon_auth_data(),
            raise_error=False,
        )
        assert response.code == 403
        payload = self.payload(response)
        assert payload["error"]["tl_key"] == "login_required"

    @gen_test
    async def test_request_line(self) -> None:
        response = await self.post_form("/api4/request_line", self._auth_data())
        payload = self.payload(response)
        assert payload["request_line"] is None or isinstance(
            payload["request_line"], list
        )
