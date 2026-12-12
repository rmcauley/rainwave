from typing import List

import fastsimdjson
from api.exceptions import APIException
from api.handler_classes.html_registered_user_handler import HtmlRegisteredUserHandler
from api.handle_url import handle_url

from api.rainwave_typeddicts import RatingsExportItem
from common.db.cursor import get_cursor

PAGE_SIZE = 2000


@handle_url("ratings_export")
class RatingsExportHandler(HtmlRegisteredUserHandler):
    description = "Returns all rated or favourited songs for a user."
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

        async with get_cursor() as cursor:
            self.write('{"ratings_export":[')
            # Send headers and first bytes
            await self.flush()

            last_id = 0
            while True:
                rows = await cursor.fetch_all(
                    """
                    SELECT 
                        r4_song_ratings.song_id AS song_id, 
                        song_title, 
                        album_name, 
                        song_rating_user AS rating_user,
                        song_fave AS song_fave
                    FROM r4_song_ratings
                        JOIN r4_songs USING (song_id)
                        JOIN r4_albums USING (album_id)
                    WHERE 
                        r4_song_ratings.user_id = %s
                        AND (
                            r4_song_ratings.song_rating_user IS NOT NULL
                            OR song_fave = TRUE
                        )
                        AND r4_songs.song_validated = TRUE
                        AND r4_song_ratings.song_id > %s 
                    ORDER BY r4_song_ratings.song_id
                    LIMIT %s
                    """,
                    (self.user.id, last_id, PAGE_SIZE),
                    row_type=RatingsExportItem,
                )
                if not rows:
                    break
                parts: List[str] = []
                for row in rows:
                    parts.append(
                        fastsimdjson.dumpb(
                            {
                                "rating_user": row["rating_user"],
                                "id": row["song_id"],
                                "song_title": row["song_title"],
                                "album_name": row["album_name"],
                                "fave": row["song_fave"],
                            }
                        ).decode()
                    )
                self.write(",".join(parts))
                await self.flush()
                last_id = rows[-1]["song_id"]
            self.write("]}")
