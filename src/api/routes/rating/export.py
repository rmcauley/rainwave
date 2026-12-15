from contextlib import AbstractAsyncContextManager
from typing import AsyncIterator, Callable, TypedDict

import fastsimdjson
from api.exceptions import APIException
from api.handler_classes.html_registered_user_handler import HtmlRegisteredUserHandler
from api.handle_url import handle_api_html_url

from common.db.cursor import RainwaveCursor, get_cursor

PAGE_SIZE = 2000


class RatingsExportItem(TypedDict):
    rating_user: float | None
    song_id: int
    song_title: str
    album_name: str
    song_fave: bool


def _page_to_json(rows: list[RatingsExportItem]) -> str:
    return ",".join(
        fastsimdjson.dumpb(
            {
                "rating_user": row["rating_user"],
                "song_id": row["song_id"],
                "song_title": row["song_title"],
                "album_name": row["album_name"],
                "song_fave": row["song_fave"],
            }
        ).decode()
        for row in rows
    )


async def iter_ratings_export(
    user_id: int,
    page_size: int = PAGE_SIZE,
    cursor_factory: Callable[
        [], AbstractAsyncContextManager[RainwaveCursor]
    ] = get_cursor,
) -> AsyncIterator[str]:
    """
    Yields the export as JSON text chunks, one chunk per page of rows.

    Uses keyset pagination and borrows a DB connection only while fetching a
    page, so a slow client never holds a connection open.
    """
    yield '{"ratings_export":['
    last_id = 0
    first_page = True
    while True:
        async with cursor_factory() as cursor:
            rows = await cursor.fetch_all(
                """
                SELECT
                    r4_song_ratings.song_id AS song_id,
                    song_title,
                    album_name,
                    song_rating_user AS rating_user,
                    song_fave
                FROM r4_song_ratings
                    JOIN r4_songs USING (song_id)
                    JOIN r4_albums USING (album_id)
                WHERE
                    r4_song_ratings.user_id = %s
                    AND (
                        r4_song_ratings.song_rating_user IS NOT NULL
                        OR song_fave = TRUE
                    )
                    AND r4_songs.song_verified = TRUE
                    AND r4_song_ratings.song_id > %s
                ORDER BY r4_song_ratings.song_id
                LIMIT %s
                """,
                (user_id, last_id, page_size),
                row_type=RatingsExportItem,
            )
        if not rows:
            break
        yield ("" if first_page else ",") + _page_to_json(rows)
        first_page = False
        last_id = rows[-1]["song_id"]
        if len(rows) < page_size:
            break
    yield "]}"


@handle_api_html_url("ratings_export")
class RatingsExportHandler(HtmlRegisteredUserHandler):
    description = (
        "Downloads all rated or favourited songs for a user, streamed as JSON."
    )
    login_required = True
    tunein_required = False
    unlocked_listener_only = False
    pretty_print_html = False

    async def get(self) -> None:
        if self.websocket_handling:
            raise APIException("404")

        self.set_header(
            "Content-Disposition", 'attachment; filename="rainwave_export.json"'
        )
        self.set_header("Content-Type", "application/json")

        # flush() awaits the client's socket, which provides backpressure.
        async for chunk in iter_ratings_export(self.user.id):
            self.write(chunk)
            await self.flush()
