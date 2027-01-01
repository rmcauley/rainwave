from typing import Any

from tornado.testing import gen_test  # pyright: ignore[reportUnknownVariableType]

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
    async def test_stations_returns_list(self) -> None:
        response = await self.post_form("/api4/stations", self._auth_data())
        payload = self.payload(response)
        stations: list[Any] = payload["stations"]
        assert isinstance(stations, list)
        assert len(stations) >= 1
        station_one = next(station for station in stations if station["id"] == 1)
        assert {"id", "name", "description", "stream", "relays"}.issubset(
            station_one.keys()
        )
