from dataclasses import dataclass
import os

from PIL import Image

from common import config, log
from common.db.cursor import RainwaveCursor
from scanner.exceptions import NonFatalScannerError
from scanner.scan_errors import add_scan_error


@dataclass
class AlbumArt:
    filename: str
    sid: int


MIN_IMAGE_DIMENSION = 320
# Size in the file name -> largest width or height of the image in pixels.
# _320 is allowed to be larger than its name, for high-density screens.
# _240 and _120 are only used by the rainwave5 website, which a rollback would bring back.
# Remove them here before deleting the existing files.
ALBUM_ART_SIZES = {320: 640, 240: 240, 120: 120}
unmatched_art: list[AlbumArt] = []


def get_album_art_path(sid: int, album_id: int, size: int = 320) -> str:
    return os.path.join(
        config.album_art_file_path,
        "%s_%s_%s.jpg" % (sid, album_id, size),
    )


def write_unmatched_art_log() -> None:
    if config.log_dir:
        with open(
            os.path.join(config.log_dir, "rw_unmatched_art.log"), "w"
        ) as unmatched_log:
            for art in unmatched_art:
                unmatched_log.write(art.filename)
                unmatched_log.write("\n")


async def reconcile_album_art(cursor: RainwaveCursor, album_id: int) -> None:
    for sid in await cursor.fetch_list(
        "SELECT sid FROM r4_album_sid WHERE album_id = %s", (album_id,), row_type=int
    ):
        for art_priority_sid in config.album_art_order[sid]:
            art_path = get_album_art_path(art_priority_sid, album_id)
            if os.path.exists(art_path):
                await cursor.update(
                    "UPDATE r4_album_sid SET album_art_url = %s WHERE album_id = %s AND sid = %s",
                    (
                        f"{config.album_art_url_path}/{art_priority_sid}_{album_id}",
                        album_id,
                        sid,
                    ),
                )
                break


async def reconcile_all_album_art(cursor: RainwaveCursor) -> None:
    for album_id in await cursor.fetch_list(
        "SELECT DISTINCT album_id FROM r4_album_sid ORDER BY album_id",
        params=None,
        row_type=int,
    ):
        await reconcile_album_art(cursor, album_id)


async def process_album_art(
    cursor: RainwaveCursor, filename: str, sid: int, add_to_unmatched: bool
) -> None:
    try:
        log.debug("album_art", filename)
        directory = os.path.dirname(filename) + os.sep
        album_ids = await cursor.fetch_list(
            "SELECT DISTINCT album_id FROM r4_songs WHERE song_filename LIKE %s || '%%'",
            (directory,),
            row_type=int,
        )
        if not album_ids or len(album_ids) == 0:
            if add_to_unmatched:
                unmatched_art.append(AlbumArt(filename, sid))
            return

        with Image.open(filename) as original:
            if (
                original.size[0] < MIN_IMAGE_DIMENSION
                or original.size[1] < MIN_IMAGE_DIMENSION
            ):
                await add_scan_error(
                    filename,
                    NonFatalScannerError(
                        "Small Art Warning: %sx%s"
                        % (original.size[0], original.size[1])
                    ),
                )

            # Clients expect real JPEG files, which have to be RGB.
            rgb = original.convert("RGB")
            images: dict[int, Image.Image] = {}
            for size, max_dimension in ALBUM_ART_SIZES.items():
                images[size] = rgb.copy()
                # Only ever shrinks, smaller images keep their size.
                images[size].thumbnail(
                    (max_dimension, max_dimension), Image.Resampling.LANCZOS
                )

            for album_id in album_ids:
                for size, img in images.items():
                    img.save(get_album_art_path(sid, album_id, size), format="JPEG")
                await reconcile_album_art(cursor, album_id)

                log.debug(
                    "album_art", "Scanned %s for album ID %s." % (filename, album_ids)
                )
    except (IOError, OSError) as err:
        await add_scan_error(
            filename,
            NonFatalScannerError(
                f"Could not open album art. (this can happen if a directory has been deleted) {err}"
            ),
        )
    except Exception as e:
        await add_scan_error(filename, e)


async def process_unmatched_art(cursor: RainwaveCursor) -> None:
    for art in unmatched_art:
        await process_album_art(cursor, art.filename, art.sid, False)
