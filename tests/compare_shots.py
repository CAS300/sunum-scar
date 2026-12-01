"""Compare current slide screenshots against fc4b5df baseline pixel-by-pixel."""

import sys
from pathlib import Path

from PIL import Image, ImageChops


ROOT = Path(__file__).resolve().parents[1]
BASE_DIR = ROOT / ".hermes" / "shots_base"
CURR_DIR = ROOT / ".hermes" / "shots"
VIEWPORTS = ("1920x1080", "1366x768")
EXPECTED_CHANGED_PREFIXES = ("S12-", "S16-")
ALLOWED_NOWRAP_PREFIXES = ("S09-",)


def main():
    if not BASE_DIR.is_dir():
        print(f"HATA: Taban klasör bulunamadı: {BASE_DIR}", file=sys.stderr)
        return 1

    identical = []
    expected_diff = []
    nowrap_diff = []
    unexpected_diff = []
    missing = []

    for vp in VIEWPORTS:
        base_vp = BASE_DIR / vp
        curr_vp = CURR_DIR / vp
        for base_png in sorted(base_vp.glob("*.png")):
            curr_png = curr_vp / base_png.name
            rel = f"{vp}/{base_png.name}"
            if not curr_png.is_file():
                missing.append(rel)
                continue
            with Image.open(base_png) as img_a, Image.open(curr_png) as img_b:
                if img_a.size != img_b.size:
                    unexpected_diff.append(f"{rel} (boyut farkı: {img_a.size} vs {img_b.size})")
                    continue
                bbox = ImageChops.difference(img_a.convert("RGB"), img_b.convert("RGB")).getbbox()
            if bbox is None:
                identical.append(rel)
            elif base_png.name.startswith(EXPECTED_CHANGED_PREFIXES):
                expected_diff.append(f"{rel} {bbox}")
            elif base_png.name.startswith(ALLOWED_NOWRAP_PREFIXES):
                nowrap_diff.append(f"{rel} {bbox}")
            else:
                unexpected_diff.append(f"{rel} {bbox}")

    print(f"Piksel-özdeş: {len(identical)} PNG")
    print(f"Beklenen S12/S16 farkı: {len(expected_diff)} PNG")
    for item in expected_diff:
        print(f"  [S12/S16] {item}")
    print(f"Nowrap kırılma düzeltmesi farkı: {len(nowrap_diff)} PNG")
    for item in nowrap_diff:
        print(f"  [NOWRAP]  {item}")

    if missing or unexpected_diff:
        for item in missing:
            print(f"HATA eksik PNG: {item}", file=sys.stderr)
        for item in unexpected_diff:
            print(f"HATA beklenmeyen fark: {item}", file=sys.stderr)
        return 1

    print("OK: S12, S16 (ve izinli nowrap) dışındaki tüm PNG'ler fc4b5df ile piksel-özdeş.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
