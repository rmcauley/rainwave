import json
import uuid
from typing import Any

from tornado.testing import gen_test  # pyright: ignore[reportUnknownVariableType]

from api.routes.rating.export import iter_ratings_export
from common.db.build_insert import build_insert
from tests.db import get_test_cursor
from tests.http_requests.base import RequestClassesTestCase
from tests.seed_data import SITE_ADMIN_USER_ID, TUNED_IN_LOGGED_IN_USER_ID

EXPORT_USER_ID = TUNED_IN_LOGGED_IN_USER_ID
NO_RATINGS_USER_ID = 999_999


class TestRatingsExport(RequestClassesTestCase):
    async def _session_cookie(self, user_id: int) -> str:
        session_id = str(uuid.uuid4())
        async with get_test_cursor() as cursor:
            await cursor.update(
                build_insert(
                    "r4_sessions", {"session_id": session_id, "user_id": user_id}
                ),
                {"session_id": session_id, "user_id": user_id},
            )
        return f"r4_session_id={session_id}"

    async def _seed(self) -> list[int]:
        """Rated 4.0, fave-only (NULL rating), and rated+fave songs for the user."""
        async with get_test_cursor() as cursor:
            song_ids = await cursor.fetch_list(
                "SELECT song_id FROM r4_songs WHERE song_verified = TRUE ORDER BY song_id LIMIT 3",
                None,
                row_type=int,
            )
            assert len(song_ids) == 3
            await self._clear(song_ids)
            for song_id, rating, fave in zip(
                song_ids, (4.0, None, 2.5), (False, True, True)
            ):
                await cursor.update(
                    "INSERT INTO r4_song_ratings (song_id, user_id, song_rating_user, song_fave) VALUES (%s, %s, %s, %s)",
                    (song_id, EXPORT_USER_ID, rating, fave),
                )
        return song_ids

    async def _clear(self, song_ids: list[int]) -> None:
        async with get_test_cursor() as cursor:
            await cursor.update(
                "DELETE FROM r4_song_ratings WHERE user_id = %s AND song_id = ANY(%s)",
                (EXPORT_USER_ID, song_ids),
            )

    @gen_test
    async def test_export_anonymous_is_rejected(self) -> None:
        response = await self.get_path(
            "/pages/ratings_export", follow_redirects=False, raise_error=False
        )
        assert response.code == 403

    @gen_test
    async def test_export_headers_and_valid_json(self) -> None:
        cookie = await self._session_cookie(SITE_ADMIN_USER_ID)
        response = await self.get_path(
            "/pages/ratings_export", headers={"Cookie": cookie}
        )
        assert response.code == 200
        assert response.headers["Content-Type"].startswith("application/json")
        assert (
            response.headers["Content-Disposition"]
            == 'attachment; filename="rainwave_export.json"'
        )
        assert isinstance(json.loads(response.body)["ratings_export"], list)

    @gen_test
    async def test_export_contents(self) -> None:
        song_ids = await self._seed()
        try:
            cookie = await self._session_cookie(EXPORT_USER_ID)
            response = await self.get_path(
                "/pages/ratings_export", headers={"Cookie": cookie}
            )
            items: list[Any] = json.loads(response.body)["ratings_export"]
        finally:
            await self._clear(song_ids)
        by_id = {i["song_id"]: i for i in items}
        assert set(song_ids) <= set(by_id)
        assert by_id[song_ids[0]]["rating_user"] == 4.0
        assert by_id[song_ids[0]]["song_fave"] is False
        assert by_id[song_ids[1]]["rating_user"] is None
        assert by_id[song_ids[1]]["song_fave"] is True
        assert by_id[song_ids[2]]["rating_user"] == 2.5
        assert set(by_id[song_ids[0]]) == {
            "rating_user",
            "song_id",
            "song_title",
            "album_name",
            "song_fave",
        }

    @gen_test
    async def test_export_pages_join_into_valid_json(self) -> None:
        song_ids = await self._seed()
        try:
            for page_size in (1, 2, 3, 4):
                chunks = [
                    c
                    async for c in iter_ratings_export(
                        EXPORT_USER_ID, page_size, get_test_cursor
                    )
                ]
                items = json.loads("".join(chunks))["ratings_export"]
                assert [
                    i["song_id"] for i in items if i["song_id"] in song_ids
                ] == sorted(song_ids)
            # One chunk each for open, close, and every page.
            chunks = [
                c async for c in iter_ratings_export(EXPORT_USER_ID, 1, get_test_cursor)
            ]
            assert len(chunks) >= 5
        finally:
            await self._clear(song_ids)

    @gen_test
    async def test_export_empty(self) -> None:
        chunks = [
            c async for c in iter_ratings_export(NO_RATINGS_USER_ID, 2, get_test_cursor)
        ]
        assert json.loads("".join(chunks)) == {"ratings_export": []}
