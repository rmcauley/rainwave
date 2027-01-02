from typing import Any

from dataclasses import dataclass
from mutagen.mp3 import MP3

from scanner.exceptions import (
    NonFatalScannerError,
)


class MissingID3TagError(NonFatalScannerError):
    pass


@dataclass
class TagsFromFile:
    title: str
    album: str
    artist: str
    genre: str | None
    comment: str | None
    url: str | None
    length: int


def get_tag(tags: Any, tag: str) -> str | None:
    frame = tags.getall(tag)
    # Files can have several frames of the same kind, such as the volume data iTunes
    # stores as extra comments.  The first one is the one meant for people.
    if len(frame) > 0 and len(str(frame[0]).strip()) > 0:
        return str(frame[0]).strip()
    return None


def load_tag_from_file(filename: str) -> TagsFromFile:
    title: str | None = None
    album: str | None = None
    artist: str | None = None
    genre: str | None = None
    comment: str | None = None
    url: str | None = None
    length: int | None = None

    with open(filename, "rb") as mp3file:
        f = MP3(mp3file, translate=False)

        if not f.tags:
            raise MissingID3TagError('Song filename "%s" has no tags.' % filename)

        title = get_tag(f.tags, "TIT2")
        artist = get_tag(f.tags, "TPE1")
        album = get_tag(f.tags, "TALB")
        genre = get_tag(f.tags, "TCON")
        comment = get_tag(f.tags, "COMM")
        url = get_tag(f.tags, "WXXX")
        length = int(f.info.length)

    if title is None:
        raise MissingID3TagError(f'Song filename "{filename}" has no title tag.')
    if artist is None:
        raise MissingID3TagError(f'Song filename "{filename}" has no artist tag.')
    if album is None:
        raise MissingID3TagError(f'Song filename "{filename}" has no album tag.')

    return TagsFromFile(
        album=album,
        artist=artist,
        comment=comment,
        genre=genre,
        length=length,
        title=title,
        url=url,
    )
