import json
from typing import Any
from urllib.parse import urlencode

from tornado.testing import gen_test  # pyright: ignore[reportUnknownVariableType]

from common.locale.locale import translations
from tests.db import get_test_cursor
from tests.http_requests.base import AuthData, FormValue, RequestClassesTestCase
from tests.seed_data import (
    ANONYMOUS_API_KEY,
    ANONYMOUS_USER_ID,
    SITE_ADMIN_API_KEY,
    SITE_ADMIN_USER_ID,
    TUNED_IN_LOGGED_IN_API_KEY,
    TUNED_IN_LOGGED_IN_USER_ID,
    TUNED_OUT_DONOR_API_KEY,
    TUNED_OUT_DONOR_USER_ID,
    TUNED_OUT_LOGGED_IN_API_KEY,
    TUNED_OUT_LOGGED_IN_USER_ID,
)


class TestInfo(RequestClassesTestCase):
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
    async def test_info_all_returns_station_info(self) -> None:
        response = await self.post_form("/api4/info_all", self._auth_data())
        payload = self.payload(response)
        assert "all_stations_info" in payload
        assert payload["all_stations_info"]["1"]["title"]

    @gen_test
    async def test_info_all_returns_station_info_anonymous(self) -> None:
        response = await self.post_form("/api4/info_all", self._anon_auth_data())
        payload = self.payload(response)
        assert "all_stations_info" in payload
        assert payload["all_stations_info"]["1"]["title"]

    @gen_test
    async def test_info_includes_what_is_playing_on_all_stations(self) -> None:
        payload = self.payload(await self.post_form("/api4/info", self._auth_data()))
        station = payload["all_stations_info"]["1"]
        current = payload["sched_current"]
        assert station["title"] == current["songs"][0]["title"]
        assert station["event_type"] == current["type"]

    @gen_test
    async def test_voting_allowed_only_for_tuned_in_listeners(self) -> None:
        async def voting_allowed(user_id: int, key: str) -> tuple[bool, list[bool]]:
            payload = self.payload(
                await self.post_form(
                    "/api4/info", self._auth_data(user_id=user_id, key=key)
                )
            )
            for entry in payload["sched_history"]:
                assert entry["voting_allowed"] is False
            return payload["sched_current"]["voting_allowed"], [
                entry["voting_allowed"] for entry in payload["sched_next"]
            ]

        tuned_in = (TUNED_IN_LOGGED_IN_USER_ID, TUNED_IN_LOGGED_IN_API_KEY)
        donor = (TUNED_OUT_DONOR_USER_ID, TUNED_OUT_DONOR_API_KEY)
        anonymous = (ANONYMOUS_USER_ID, ANONYMOUS_API_KEY)
        tuned_out = (TUNED_OUT_LOGGED_IN_USER_ID, TUNED_OUT_LOGGED_IN_API_KEY)

        assert await voting_allowed(*tuned_in) == (False, [True, False])
        assert await voting_allowed(*anonymous) == (False, [True, False])
        assert await voting_allowed(*tuned_out) == (False, [False, False])
        assert await voting_allowed(*donor) == (False, [False, False])

        # Listeners with perks can vote on everything that is coming up
        async with get_test_cursor() as cursor:
            await cursor.update(
                "INSERT INTO r4_listeners (sid, user_id, listener_icecast_id) VALUES (1, %s, 77)",
                (TUNED_OUT_DONOR_USER_ID,),
            )
        try:
            assert await voting_allowed(*donor) == (False, [True, True])
        finally:
            async with get_test_cursor() as cursor:
                await cursor.update(
                    "DELETE FROM r4_listeners WHERE user_id = %s",
                    (TUNED_OUT_DONOR_USER_ID,),
                )

    @gen_test
    async def test_timeline_songs_have_album_artists_and_groups(self) -> None:
        for auth_data in (self._auth_data(), self._anon_auth_data()):
            payload = self.payload(await self.post_form("/api4/info", auth_data))
            timeline = [
                payload["sched_current"],
                *payload["sched_next"],
                *payload["sched_history"],
            ]
            for song in [song for entry in timeline for song in entry["songs"]]:
                assert len(song["albums"]) == 1
                assert song["artists"]
                assert song["groups"]

    @gen_test
    async def test_info_includes_request_line(self) -> None:
        payload = self.payload(await self.post_form("/api4/info", self._auth_data()))
        assert "request_line" in payload
        assert "album_diff" in payload
        assert "all_albums" not in payload

    @gen_test
    async def test_info_adds_requested_lists(self) -> None:
        payload = self.payload(
            await self.post_form(
                "/api4/info",
                self._auth_data(
                    all_albums="true",
                    all_artists="true",
                    all_groups="true",
                    current_listeners="true",
                ),
            )
        )
        for key in ("all_albums", "all_artists", "all_groups", "current_listeners"):
            assert payload[key]
        assert "album_diff" not in payload

    @gen_test
    async def test_timeline_songs_have_artist_parseable(self) -> None:
        payload = self.payload(await self.post_form("/api4/info", self._auth_data()))
        song = payload["sched_current"]["songs"][0]
        assert [artist["name"] for artist in json.loads(song["artist_parseable"])] == [
            artist["name"] for artist in song["artists"]
        ]

    @gen_test
    async def test_read_only_requests_allow_get(self) -> None:
        for path in (
            "info",
            "info_all",
            "stations",
            "all_songs",
            "top_100",
            "all_faves",
            "playback_history",
            "station_song_count",
        ):
            query = urlencode(self._auth_data())
            get = self.payload(await self.get_path(f"/api4/{path}?{query}"))
            post = self.payload(
                await self.post_form(f"/api4/{path}", self._auth_data())
            )
            get.pop("api_info")
            post.pop("api_info")
            assert get == post

        response = await self.get_path(
            f"/api4/request_line?{urlencode(self._auth_data())}", raise_error=False
        )
        assert response.code == 405

    @gen_test
    async def test_wrong_key_is_forbidden(self) -> None:
        for user_id in (SITE_ADMIN_USER_ID, ANONYMOUS_USER_ID):
            response = await self.post_form(
                "/api4/info",
                self._auth_data(user_id=user_id, key="wrongkey12"),
                raise_error=False,
            )
            assert response.code == 403
            assert self.payload(response)["error"]["tl_key"] == "auth_failed"

    @gen_test
    async def test_unknown_song_and_album_are_bad_requests(self) -> None:
        for path, tl_key in (
            ("song", "song_does_not_exist"),
            ("album", "album_does_not_exist"),
        ):
            response = await self.post_form(
                f"/api4/{path}", self._auth_data(id=99999999), raise_error=False
            )
            assert response.code == 400
            assert self.payload(response)["error"]["tl_key"] == tl_key

    @gen_test
    async def test_errors_are_in_the_language_of_the_user(self) -> None:
        for headers, code in (
            ({"Accept-Language": "de-DE"}, "de-DE"),
            ({"Accept-Language": "de"}, "de-DE"),
            ({"Accept-Language": "xx,fi;q=0.5,de;q=0.9"}, "de-DE"),
            ({"Accept-Language": "xx"}, "en-CA"),
            # The website's language setting, including how it used to be saved
            ({"Accept-Language": "fi", "Cookie": "rw_lang=de-DE"}, "de-DE"),
            ({"Accept-Language": "fi", "Cookie": "rw_lang=de_DE"}, "de-DE"),
            ({"Accept-Language": "fi", "Cookie": "rw_lang=xx"}, "fi-FI"),
        ):
            response = await self.post_form(
                "/api4/song",
                self._auth_data(id=99999999),
                raise_error=False,
                headers=headers,
            )
            assert self.payload(response)["error"]["text"] == translations[
                code
            ].translate("song_does_not_exist")

            stations = self.payload(
                await self.post_form("/api4/stations", {}, headers=headers)
            )["stations"]
            assert stations[0]["description"] == translations[code].translate(
                "station_description_id_1"
            )

    @gen_test
    async def test_stations_returns_list(self) -> None:
        response = await self.post_form("/api4/stations", self._auth_data())
        payload = self.payload(response)
        stations: list[Any] = payload["stations"]
        assert isinstance(stations, list)
        assert len(stations) >= 1
        station_one = next(station for station in stations if station["id"] == 1)
        assert {"id", "name", "description", "stream", "relays", "key"}.issubset(
            station_one.keys()
        )
