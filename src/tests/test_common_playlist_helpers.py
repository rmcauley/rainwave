from __future__ import annotations

import asyncio
import shutil
from pathlib import Path
from typing import Any

import mutagen.id3 as mutagen_id3
import pytest

from common import stations
from common.playlist.get_searchable_string import get_searchable_string
from common.playlist.remove_all_locks import remove_all_locks
from common.playlist.song.get_album_for_song import get_album_for_song
from common.playlist.song.get_artists_for_song import get_artists_for_song
from common.playlist.song.get_groups_for_song import get_groups_for_song
from common.playlist.song.model.song_file import SongFile
from common.playlist.song.replaygain import get_gain_for_song
from common.playlist.song.set_song_sids import set_song_sids
from tests.db import get_test_cursor

TEMP_HELPER_SID = 98

id3: Any = mutagen_id3


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("Yoshi's Island", "yoshis island"),
        ("Mega Man X: Command Mission", "mega man x command mission"),
        ("Pokémon Ruby/Sapphire", "pokemon rubysapphire"),
        ("zircon & Jillian", "zircon  jillian"),
        ("東方", "東方"),
    ],
)
def test_searchable_string(name: str, expected: str) -> None:
    assert get_searchable_string(name) == expected


def test_playlist_helper_queries_and_sid_reconciliation(tmp_path: Path) -> None:
    async def _run() -> None:
        original_station_ids = set(stations.station_ids)
        stations.station_ids = set(original_station_ids) | {TEMP_HELPER_SID}
        try:
            async with get_test_cursor() as cursor:
                song_id = await cursor.fetch_var(
                    "SELECT song_id FROM r4_songs ORDER BY song_id LIMIT 1",
                    var_type=int,
                )
                assert song_id is not None

                album = await get_album_for_song(cursor, song_id)
                assert album.data["album_name"]

                artists = await get_artists_for_song(cursor, song_id)
                assert artists
                assert artists[0].data["artist_name"]

                groups = await get_groups_for_song(cursor, song_id)
                assert groups
                assert groups[0].data["group_name"]

                await set_song_sids(cursor, song_id, [1, TEMP_HELPER_SID])
                assert (
                    await cursor.fetch_var(
                        "SELECT song_exists FROM r4_song_sid WHERE song_id = %s AND sid = %s",
                        (song_id, TEMP_HELPER_SID),
                        var_type=bool,
                    )
                    is True
                )
                assert (
                    await cursor.fetch_var(
                        "SELECT album_exists FROM r4_album_sid WHERE album_id = %s AND sid = %s",
                        (album.id, TEMP_HELPER_SID),
                        var_type=bool,
                    )
                    is True
                )
                # Also for an album that wasn't on the station before.
                assert await cursor.fetch_var(
                    "SELECT album_newest_song_time FROM r4_album_sid WHERE album_id = %s AND sid = %s",
                    (album.id, TEMP_HELPER_SID),
                    var_type=int,
                ) == await cursor.fetch_var(
                    "SELECT song_added_on FROM r4_songs WHERE song_id = %s",
                    (song_id,),
                    var_type=int,
                )
                if groups:
                    assert (
                        await cursor.fetch_var(
                            "SELECT COUNT(*) FROM r4_group_sid WHERE group_id = %s AND sid = %s",
                            (groups[0].id, TEMP_HELPER_SID),
                            var_type=int,
                        )
                        == 1
                    )

                await set_song_sids(cursor, song_id, [1])
                assert (
                    await cursor.fetch_var(
                        "SELECT song_exists FROM r4_song_sid WHERE song_id = %s AND sid = %s",
                        (song_id, TEMP_HELPER_SID),
                        var_type=bool,
                    )
                    is False
                )
                assert (
                    await cursor.fetch_var(
                        "SELECT album_exists FROM r4_album_sid WHERE album_id = %s AND sid = %s",
                        (album.id, TEMP_HELPER_SID),
                        var_type=bool,
                    )
                    is False
                )
                if groups:
                    assert (
                        await cursor.fetch_var(
                            "SELECT COUNT(*) FROM r4_group_sid WHERE group_id = %s AND sid = %s",
                            (groups[0].id, TEMP_HELPER_SID),
                            var_type=int,
                        )
                        == 0
                    )

                await cursor.update("""
                    UPDATE r4_song_sid
                    SET song_elec_blocked = TRUE,
                        song_elec_blocked_num = 9,
                        song_cool = TRUE,
                        song_cool_end = 12345
                    WHERE sid = 1
                    """)
                await cursor.update("""
                    UPDATE r4_album_sid
                    SET album_cool = TRUE,
                        album_cool_lowest = 7
                    WHERE sid = 1
                    """)
                await remove_all_locks(cursor, 1)
                assert (
                    await cursor.fetch_var(
                        """
                        SELECT COUNT(*)
                        FROM r4_song_sid
                        WHERE sid = 1
                            AND (
                                song_elec_blocked = TRUE
                                OR song_elec_blocked_num <> 0
                                OR song_cool = TRUE
                                OR song_cool_end <> 0
                            )
                        """,
                        var_type=int,
                    )
                    == 0
                )
                assert (
                    await cursor.fetch_var(
                        """
                        SELECT COUNT(*)
                        FROM r4_album_sid
                        WHERE sid = 1
                            AND (
                                album_cool = TRUE
                                OR album_cool_lowest <> 0
                            )
                        """,
                        var_type=int,
                    )
                    == 0
                )
        finally:
            stations.station_ids = set(original_station_ids)

    asyncio.run(_run())


def test_song_file_create_matches_moved_file_by_title_artist_and_length(
    tmp_path: Path,
) -> None:
    async def _run() -> None:
        async with get_test_cursor() as cursor:
            fixture_source = Path(
                "src/tests/fixtures/song_file/fixture_song.mp3"
            ).resolve()
            original = tmp_path / "original_location.mp3"
            moved = tmp_path / "moved_location.mp3"
            shutil.copy2(fixture_source, original)
            # Other tests leave songs with the fixture's own tags in the shared
            # database, so this test needs a title that only it uses.
            tags = id3.ID3(original)
            tags.delall("TIT2")
            tags.add(id3.TIT2(encoding=3, text="Moved File Matching Song"))
            tags.save()
            shutil.copy2(original, moved)

            original_song_file = await SongFile.create(cursor, str(original))
            assert original_song_file.existing_song_row is None
            await original_song_file.upsert(cursor, [1], 1)
            song_id = await cursor.fetch_var(
                "SELECT song_id FROM r4_songs WHERE song_filename = %s",
                (str(original),),
                var_type=int,
            )
            assert song_id is not None

            # Same title, artist and length at a new path: matched as the same song.
            moved_song_file = await SongFile.create(cursor, str(moved))
            assert moved_song_file.existing_song_row is not None
            assert moved_song_file.existing_song_row["song_id"] == song_id

            # A different artist tag must no longer match.
            await cursor.update(
                "UPDATE r4_songs SET song_artist_tag = %s WHERE song_id = %s",
                ("Some Other Artist", song_id),
            )
            different_artist = await SongFile.create(cursor, str(moved))
            assert different_artist.existing_song_row is None

            # A different length must no longer match either.
            await cursor.update(
                "UPDATE r4_songs SET song_artist_tag = %s, song_length = song_length + 1 WHERE song_id = %s",
                (moved_song_file.tags.artist, song_id),
            )
            different_length = await SongFile.create(cursor, str(moved))
            assert different_length.existing_song_row is None

    asyncio.run(_run())


def test_song_file_trims_tags_before_inserting(tmp_path: Path) -> None:
    async def _run() -> None:
        async with get_test_cursor() as cursor:
            song_path = tmp_path / "untrimmed.mp3"
            shutil.copy2(
                Path("src/tests/fixtures/song_file/fixture_song.mp3").resolve(),
                song_path,
            )
            tags = id3.ID3(song_path)
            for frame in ("TIT2", "TPE1", "TALB", "TCON"):
                tags.delall(frame)
            tags.add(id3.TIT2(encoding=3, text=" Trim Title "))
            tags.add(id3.TPE1(encoding=3, text=" Trim One , Trim Two, "))
            tags.add(id3.TALB(encoding=3, text=" Trim Album "))
            tags.add(id3.TCON(encoding=3, text=" Trim Genre ,, "))
            tags.save()

            song_file = await SongFile.create(cursor, str(song_path))
            await song_file.upsert(cursor, [1], 1)
            assert song_file.existing_song_row is not None
            song_id = song_file.existing_song_row["song_id"]
            assert song_file.existing_song_row["song_title"] == "Trim Title"
            assert (
                song_file.existing_song_row["song_artist_tag"] == "Trim One , Trim Two,"
            )
            album = await get_album_for_song(cursor, song_id)
            assert album.data["album_name"] == "Trim Album"
            artists = await get_artists_for_song(cursor, song_id)
            assert [artist.data["artist_name"] for artist in artists] == [
                "Trim One",
                "Trim Two",
            ]
            groups = await get_groups_for_song(cursor, song_id)
            assert [group.data["group_name"] for group in groups] == ["Trim Genre"]

    asyncio.run(_run())


def test_song_file_helpers_and_replaygain_real_fixture(tmp_path: Path) -> None:
    async def _run() -> None:
        async with get_test_cursor() as cursor:
            fixture_source = Path(
                "src/tests/fixtures/song_file/fixture_song.mp3"
            ).resolve()
            working_copy = tmp_path / "fixture_song_helpers.mp3"
            shutil.copy2(fixture_source, working_copy)

            song_file = await SongFile.create(cursor, str(working_copy))
            await song_file.upsert(cursor, [1], 1)
            song_id = await cursor.fetch_var(
                "SELECT song_id FROM r4_songs WHERE song_filename = %s",
                (str(working_copy),),
                var_type=int,
            )
            assert song_id is not None

            album = await get_album_for_song(cursor, song_id)
            assert album.data["album_name"] == "Fixture Album"

            artists = await get_artists_for_song(cursor, song_id)
            assert [artist.data["artist_name"] for artist in artists] == [
                "Fixture Artist",
                "Guest Artist",
            ]

            groups = await get_groups_for_song(cursor, song_id)
            assert [group.data["group_name"] for group in groups] == [
                "Fixture Group",
                "Alt Group",
            ]

    asyncio.run(_run())

    gain = get_gain_for_song(str((tmp_path / "fixture_song_helpers.mp3").resolve()))
    assert gain.endswith(" dB")

    with pytest.raises(Exception):
        get_gain_for_song(str((tmp_path / "missing.mp3").resolve()))
