"""Check the locked terms in slide text. F1 warns, F3 uses --strict."""

import argparse
import re
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DECK = ROOT / "dist" / "scar.html"
TERMS = (
    "15–30", "16–24", "24-mer", "20-mer", "36", "55", "294", "186", "300",
    "OPC-06", "ALAMERI", "21", "55 ek örnek", "5–7 yıl", "950", "1000",
    "SCARFrl", "2012",
)


class SlideText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_slide = False
        self.skip = None
        self.parts = []

    def handle_starttag(self, tag, attrs):
        classes = dict(attrs).get("class", "").split()
        if tag == "section" and "slide" in classes:
            self.in_slide = True
        if self.in_slide and self.skip is None:
            if tag in ("script", "style") or (tag == "aside" and "notes" in classes):
                self.skip = tag

    def handle_endtag(self, tag):
        if tag == self.skip:
            self.skip = None
        if tag == "section":
            self.in_slide = False
            self.parts.append("\n")

    def handle_data(self, data):
        if self.in_slide and self.skip is None:
            self.parts.append(data)


def missing_terms(html):
    parser = SlideText()
    parser.feed(html)
    parser.close()
    text = " ".join("".join(parser.parts).split())
    missing = []
    for term in TERMS:
        # The locked Turkish phrase occurs as “55 ek örnekte” on S16.
        ending = r"(?:te)?" if term == "55 ek örnek" else ""
        if not re.search(r"(?<!\w)" + re.escape(term) + ending + r"(?!\w)", text):
            missing.append(term)
    return missing


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--strict", action="store_true", help="Eksik terimde çıkış kodu 1")
    args = parser.parse_args()
    if not DECK.is_file():
        print("HATA: dist/scar.html bulunamadı. Önce python build.py çalıştırın.")
        return 1
    missing = missing_terms(DECK.read_text(encoding="utf-8"))
    if missing:
        level = "HATA" if args.strict else "UYARI (F1)"
        print(f"{level}: Slayt metninde eksik terimler: {', '.join(missing)}")
        return int(args.strict)
    print(f"OK: {len(TERMS)} kilitli terim slayt metninde bulundu.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
