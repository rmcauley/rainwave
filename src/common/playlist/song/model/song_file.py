import fastsimdjson
import os
from psycopg import sql
from typing import TypedDict


from common.db.build_insert import (
    build_insert,
    build_update,
)
from common.db.cursor import RainwaveCursor
from common.playlist.get_searchable_string import get_searchable_string
from common.playlist.album.model.album import Album
from common.playlist.artist.artist import Artist
from common.playlist.song.set_song_sids import set_song_sids
from scanner.get_tags_from_song import TagsFromFile, load_tag_from_file
from common.playlist.song.model.song_on_station import ArtistParseable
from common.playlist.song.replaygain import get_gain_for_song
from common.playlist.song_group.song_group import SongGroup


class SongUpdateDict(TypedDict):
    album_id: int
    song_origin_sid: int
    song_verified: bool
    song_scanned: bool
    song_filename: str
    song_title: str
    song_title_searchable: str
    song_artist_tag: str
    song_url: str | None
    song_link_text: str | None
    song_length: int
    song_file_mtime: int
    song_artist_parseable: str


class SongInsertDict(SongUpdateDict):
    song_replay_gain: str


class SongFileRow(SongInsertDict):
    song_id: int


class SongFile:
    filename: str
    existing_song_row: SongFileRow | None
    tags: TagsFromFile

    def __init__(
        self, filename: str, existing_song_row: SongFileRow | None, tags: TagsFromFile
    ):
        super().__init__()
        self.filename = filename
        self.existing_song_row = existing_song_row
        self.tags = tags

    @staticmethod
    async def create(cursor: RainwaveCursor, filename: str) -> SongFile:
        tags = load_tag_from_file(filename)
        existing_song_row = await cursor.fetch_row(
            "SELECT * FROM r4_songs WHERE song_filename = %s",
            (filename,),
            row_type=SongFileRow,
        )
        if not existing_song_row:
            existing_song_row = await cursor.fetch_row(
                """
                SELECT r4_songs.* FROM r4_songs
                JOIN r4_albums USING (album_id)
                WHERE song_title = %s AND song_artist_tag = %s AND song_length = %s
                ORDER BY song_id
                LIMIT 1
                """,
                (tags.title, tags.artist, tags.length),
                row_type=SongFileRow,
            )

        return SongFile(filename, existing_song_row, tags)

    async def set_sids(self, cursor: RainwaveCursor, new_sids: list[int]) -> None:
        if not self.existing_song_row:
            return

        await set_song_sids(cursor, self.existing_song_row["song_id"], new_sids)

    async def upsert(
        self, cursor: RainwaveCursor, new_sids: list[int], origin_sid: int
    ) -> None:
        # If there are current albums/groups, this will update them before
        # we go assigning the new ones in here.
        # There is some duplicate work, but it saves us some headache
        # in state juggling if we do this distinctly in 2 steps.
        await self.set_sids(cursor, new_sids)

        album = await Album.upsert(cursor, self.tags.album)
        artists = [
            await Artist.upsert(cursor, artist.strip())
            for artist in self.tags.artist.split(",")
            if artist.strip()
        ]
        artist_parseable: list[ArtistParseable] = [
            {"id": artist.data["artist_id"], "name": artist.data["artist_name"]}
            for artist in artists
        ]

        groups = (
            [
                await SongGroup.upsert(cursor, group.strip())
                for group in self.tags.genre.split(",")
                if group.strip()
            ]
            if self.tags.genre
            else []
        )

        to_upsert: SongUpdateDict = {
            "album_id": album.id,
            "song_artist_parseable": fastsimdjson.dumpb(artist_parseable).decode(
                "utf-8"
            ),
            "song_artist_tag": self.tags.artist,
            "song_file_mtime": int(os.stat(self.filename)[8]),
            "song_filename": self.filename,
            "song_length": self.tags.length,
            "song_link_text": self.tags.comment,
            "song_origin_sid": origin_sid,
            "song_scanned": True,
            "song_title": self.tags.title,
            "song_title_searchable": get_searchable_string(self.tags.title),
            "song_url": self.tags.url,
            "song_verified": True,
        }

        song_row = self.existing_song_row

        if not song_row:
            # Replaygain scanning is expensive, so only do it for brand new songs.
            # Existing songs keep their stored value on update.
            to_insert: SongInsertDict = {
                **to_upsert,
                "song_replay_gain": get_gain_for_song(self.filename),
            }
            song_row = await cursor.fetch_row(
                build_insert(
                    "r4_songs",
                    to_insert,
                )
                + sql.SQL(" RETURNING *"),
                to_insert,
                row_type=SongFileRow,
            )
        else:
            to_update = {**to_upsert, "song_id": song_row["song_id"]}
            song_row = await cursor.fetch_row(
                build_update(
                    "r4_songs",
                    to_upsert,
                    sql.SQL("song_id = {song_id}").format(
                        song_id=sql.Placeholder(name="song_id")
                    ),
                )
                + sql.SQL(" RETURNING *"),
                to_update,
                row_type=SongFileRow,
            )

        if song_row is None:
            raise Exception(f"{self.filename} failed to insert into database.")

        self.existing_song_row = song_row

        await cursor.update(
            "DELETE FROM r4_song_artist WHERE song_id = %s AND NOT (artist_id = ANY(%s))",
            (song_row["song_id"], [artist.id for artist in artists]),
        )
        artist_insert_rows = [
            (song_row["song_id"], artist.id, artist_order)
            for artist_order, artist in enumerate(artists)
        ]
        await cursor.update(
            sql.SQL("""
                    INSERT INTO r4_song_artist (song_id, artist_id, artist_order) VALUES {values}
                    ON CONFLICT (artist_id, song_id)
                    DO UPDATE SET artist_order = EXCLUDED.artist_order
                    """).format(
                values=sql.SQL(", ").join(
                    sql.SQL("(%s, %s, %s)") for _ in artist_insert_rows
                )
            ),
            [v for row in artist_insert_rows for v in row],
        )

        await cursor.update(
            "DELETE FROM r4_song_group WHERE song_id = %s AND NOT (group_id = ANY(%s))",
            (song_row["song_id"], [group.id for group in groups]),
        )
        group_insert_rows = [(song_row["song_id"], group.id) for group in groups]
        if group_insert_rows:
            await cursor.update(
                sql.SQL("""
                    INSERT INTO r4_song_group (song_id, group_id) VALUES {values}
                    ON CONFLICT DO NOTHING
                    """).format(
                    values=sql.SQL(", ").join(
                        sql.SQL("(%s, %s)") for _ in group_insert_rows
                    )
                ),
                [v for row in group_insert_rows for v in row],
            )

        await self.set_sids(cursor, new_sids)
