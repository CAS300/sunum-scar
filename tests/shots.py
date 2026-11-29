"""Capture every keyboard-accessible slide/step at both projector resolutions."""

import math

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from run_tests import DECK, ROOT, build, open_deck, route_states


OUTPUT = ROOT / ".hermes" / "shots"
VIEWPORTS = [(1920, 1080), (1366, 768)]


def contact_sheet(images):
    columns, tile_width, tile_height = 4, 320, 208
    rows = math.ceil(len(images) / columns)
    sheet = Image.new("RGB", (columns * tile_width, rows * tile_height), "#252525")
    draw = ImageDraw.Draw(sheet)
    for i, path in enumerate(images):
        x, y = (i % columns) * tile_width, (i // columns) * tile_height
        with Image.open(path) as image:
            image.thumbnail((tile_width - 8, 180), Image.Resampling.LANCZOS)
            sheet.paste(image, (x + 4, y + 4))
        draw.text((x + 5, y + 184), f"{path.stem}   {path.parent.name}", fill="white")
    sheet.save(OUTPUT / "contact.png")


def main():
    build()
    images = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width, height in VIEWPORTS:
            folder = OUTPUT / f"{width}x{height}"
            folder.mkdir(exist_ok=True, parents=True)
            context = browser.new_context(offline=True, device_scale_factor=1,
                                          viewport={"width": width, "height": height})
            page = context.new_page()
            open_deck(page, DECK.as_uri() + "?static=1")
            count = 0
            for slide_id, step in route_states(page):
                path = folder / f"S{int(slide_id[1:]):02d}-{step:02d}.png"
                page.screenshot(path=path, animations="disabled")
                images.append(path)
                count += 1
            context.close()
            print(f"{width}x{height}: {count} PNG")
        browser.close()
    contact_sheet(images)
    print(f"{len(images)} ekran görüntüsü: {OUTPUT / 'contact.png'}")


if __name__ == "__main__":
    main()
