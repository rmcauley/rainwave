#!/usr/bin/env python3
"""Re-arrange the rating-bar spritesheets from vertical to horizontal.

Each source sheet in ``public/static/images/rating-bar/`` stacks 28px-tall
sprites vertically: slot 0 holds the 0 value (a tiny 3px dash in global.png,
blank space in the others), slots 1-25 hold the rated sprites, all at 56px
pitch. This script crops each sprite to its ink bounding box and lays the
sprites out horizontally in a uniform-pitch sheet: every slot is 128px wide
(the widest sprite's 100px plus 28px of blank space), so the sprite's
position never depends on its width.

Sheets are processed individually and written to
``public/static/images/rating-bar-h/`` under the same filename. The originals
are never modified.

The four sheets are processed; the touch sheet (touch.png, 96px sprites,
192px pitch) and the global-hidden sheet (3px-tall copies of the dash) are
intentionally skipped rather than cut incorrectly.

Usage:
    ../.venv/bin/python scripts/rearrange_rating_bar_sheets.py
"""

from pathlib import Path

from PIL import Image

FRONTEND_ROOT = Path(__file__).resolve().parent.parent
SOURCE_DIR = FRONTEND_ROOT / "public" / "static" / "images" / "rating-bar"
DEST_DIR = FRONTEND_ROOT / "public" / "static" / "images" / "rating-bar-h"

# The sheets with 28px-tall sprites. touch.png (96px) and global-hidden.png (3px) are skipped.
SPRITE_HEIGHT = 28
BLANK_BETWEEN = 28
NUM_SPRITES = 25

# Output filenames are the input filenames, minus the skipped sheets.
INCLUDE = ("global.png", "incomplete.png", "user.png", "user-fave.png")


def find_sprite_bands(image):
    """Return the rows' y-ranges containing non-transparent pixels, grouped
    into contiguous bands."""
    width, height = image.size
    alpha = image.getchannel("A")
    bands = []
    band_start = None
    band_end = None
    for y in range(height):
        has_content = any(alpha.getpixel((x, y)) > 0 for x in range(width))
        if has_content:
            if band_start is None:
                band_start = y
            band_end = y
        else:
            if band_start is not None:
                bands.append((band_start, band_end))
                band_start = None
                band_end = None
    if band_start is not None:
        bands.append((band_start, band_end))
    return bands


def crop_strip(image, y0, y1):
    """Crop the strip [y0..y1] down to its ink bounding box."""
    width = image.size[0]
    alpha = image.getchannel("A")
    x_min, x_max = None, None
    for y in range(y0, y1 + 1):
        for x in range(width):
            if alpha.getpixel((x, y)) > 0:
                if x_min is None or x < x_min:
                    x_min = x
                if x_max is None or x > x_max:
                    x_max = x
    if x_min is None:
        raise RuntimeError(f"no ink found in strip {y0}-{y1}")
    return image.crop((x_min, y0, x_max + 1, y1 + 1))


def process(source_path):
    name = source_path.name
    print(f"processing {name}...")
    image = Image.open(source_path).convert("RGBA")

    bands = find_sprite_bands(image)
    sprites = []
    dash = None
    for y0, y1 in bands:
        height = y1 - y0 + 1
        strip = crop_strip(image, y0, y1)
        if height == SPRITE_HEIGHT:
            sprites.append(strip)
        elif height == 3 and strip.size[0] > 50:
            # the dash occupying the 0-value slot (global.png only)
            dash = strip
        else:
            print(f"  skipping junk band y={y0}..{y1} ({height}px tall)")

    if len(sprites) != NUM_SPRITES:
        raise RuntimeError(f"{name}: expected {NUM_SPRITES} sprite bands, found {len(sprites)}")

    # Uniform slot width: widest content plus 28px of blank space, so every
    # sprite lands at a known multiple of the pitch regardless of width.
    max_width = max([strip.size[0] for strip in sprites]
                    + ([dash.size[0]] if dash else []))
    pitch = max_width + BLANK_BETWEEN

    slot_count = NUM_SPRITES + 1  # slot 0 is the 0 value, slots 1..25 the sprites
    output = Image.new("RGBA", (pitch * slot_count, SPRITE_HEIGHT), (0, 0, 0, 0))

    # slot 0: the 0 value. global.png carries a 3px dash, the others blank.
    if dash:
        dash_y = (SPRITE_HEIGHT - dash.size[1]) // 2
        output.paste(dash, (0, dash_y))
        print(f"  slot 0: dash ({dash.size[0]}x{dash.size[1]})")
    else:
        print("  slot 0: blank")

    for index, strip in enumerate(sprites, start=1):
        # No mask: plain paste copies RGBA pixels exactly, preserving
        # low-alpha pixels (e.g. alpha 10) that the mask version drops.
        output.paste(strip, (index * pitch, 0))

    DEST_DIR.mkdir(parents=True, exist_ok=True)
    destination = DEST_DIR / name
    output.save(destination)
    print(f"  wrote {destination} ({NUM_SPRITES + 1} slots @ {pitch}px pitch, "
          f"{output.size[0]}x{output.size[1]})")


def main():
    for filename in INCLUDE:
        source = SOURCE_DIR / filename
        if not source.exists():
            raise FileNotFoundError(f"source sheet not found: {source}")
        process(source)


if __name__ == "__main__":
    main()
