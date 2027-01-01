from psycopg import sql

from api.rainwave_typeddicts import AlbumInList
from api.routes.albums.all_albums_paginated import get_all_albums_list_sql
from common.db.cursor import RainwaveCursor


async def get_all_albums(
    cursor: RainwaveCursor, sid: int, user_id: int
) -> list[AlbumInList]:
    return await cursor.fetch_all(
        sql.SQL("{query} ORDER BY name").format(query=get_all_albums_list_sql(user_id)),
        {"sid": sid, "user_id": user_id},
        row_type=AlbumInList,
    )
