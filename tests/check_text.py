"""Verify F3's slide copy, locked scientific values and speaker-note placement."""

import argparse
import re
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DECK = ROOT / "dist" / "scar.html"
SOURCE = ROOT / "content" / "SUNUM_METNI.md"
IDS = [f"S{index}" for index in range(19)]
TERMS = (
    "15–30", "16–24", "24-mer", "20-mer", "36", "55", "294", "186", "300",
    "OPC-06", "ALAMERI", "21", "55 ek örnekte", "5–7 yıl", "950", "1000",
    "SCARFrl", "2012",
)
# Numbers, units, reference keys and named identifiers in the slide copy.
NUMBER = r"\d+(?:,\d+)?(?:–\d+(?:,\d+)?)?"
VALUE = re.compile(
    r"doi:[\w./-]+|(?<!\w)(?:"
    + NUMBER + r"(?:-mer|\s*(?:bp|nt|°C|yıl|aylık))?|"
    r"OPC-\d+|SCARFrl|ALAMERI|Primer3|[PDMQK]\d\d|HortSci"
    r")(?!\w)"
)
TITLE = re.compile(r"\b(?:prof(?:esör)?|doç(?:ent)?|dr)\.?"
                   r"(?:\s+öğr\.?\s+üyesi)?\s+[A-ZÇĞİÖŞÜ]", re.I)
NAME = re.compile(r"\b[A-ZÇĞİÖŞÜ][^\W\d_]+(?:[ \t]+[A-ZÇĞİÖŞÜ][^\W\d_]+)+\b")
BLOCKS = {"p", "div", "li", "td", "th", "tr", "h1", "h2", "text"}


def compact(text):
    return " ".join(text.split())


def contains(text, term):
    return re.search(r"(?<!\w)" + re.escape(term) + r"(?!\w)", text) is not None


class SlideText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.public = defaultdict(list)
        self.notes = defaultdict(list)
        self.labels = []
        self.public_labels = []
        self.asides = []
        self.slides = []
        self.slide_id = None
        self.in_notes = False
        self.excluded = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get("class", "").split()
        if tag in ("script", "style"):
            self.excluded = tag
        if tag == "section" and "slide" in classes:
            self.slide_id = attrs.get("data-id")
            self.slides.append(self.slide_id)
        if tag == "aside" and "notes" in classes:
            self.in_notes = True
            self.asides.append((self.slide_id, "hidden" in attrs))
        if tag in BLOCKS and self.slide_id:
            parts = self.notes if self.in_notes else self.public
            parts[self.slide_id].append("\n")
        if not self.excluded:
            for key in ("title", "aria-label", "alt", "data-title"):
                if attrs.get(key):
                    self.labels.append(attrs[key])
                    if not self.in_notes:
                        self.public_labels.append(attrs[key])

    def handle_endtag(self, tag):
        if tag == self.excluded:
            self.excluded = None
        if tag == "aside":
            self.in_notes = False
        if tag == "section":
            self.slide_id = None
        if tag in BLOCKS and self.slide_id:
            parts = self.notes if self.in_notes else self.public
            parts[self.slide_id].append("\n")

    def handle_data(self, data):
        if not self.excluded and data.strip():
            self.labels.append(data)
            parts = self.notes if self.in_notes else self.public
            parts[self.slide_id].append(data)


def locked_copy(source):
    """Read each slide's projected copy separately from authoring directions and notes."""
    expected_notes = defaultdict(list)
    values = defaultdict(set)
    slide_id = None
    for line in source.splitlines():
        if line.startswith("#"):
            heading = re.match(r"^#{2,3} (S\d+)\s", line)
            slide_id = heading[1] if heading else None
            continue
        if not slide_id:
            continue
        note = re.fullmatch(r"`?\[N\]\s+(.+?)`?", line.strip())
        if note:
            expected_notes[slide_id].append(compact(note[1]))
            continue
        copy = line.strip().removeprefix("- ").replace("*", "")
        if (not copy or copy.startswith(("Görünüm:", "Animasyon", "Termometre:", "Geçiş (",
                                        "Sol sütun", "Orta ", 'Sağ "Sonuç"', "Üst panel",
                                        "Alt panel", "Yatay şerit:"))):
            continue
        copy = re.sub(r"^(Madde \(.*?\):|1 satır:|\d+\.)\s*", "", copy)
        values[slide_id].update(VALUE.findall(copy))
    return values, expected_notes


def validate(html, source):
    parsed = SlideText()
    parsed.feed(html)
    parsed.close()
    errors = []
    if parsed.slides != IDS or parsed.asides != [(key, True) for key in IDS]:
        errors.append("19 sıralı slaytın her birinde tek gizli aside.notes bulunmalı.")
    text = {key: compact(" ".join(parts)) for key, parts in parsed.public.items()}
    public = " ".join(text.values())
    all_public = public + " " + " ".join(parsed.public_labels)
    for term in TERMS:
        if not contains(public, term):
            errors.append(f"Kabul terimi eksik: {term}")

    values, notes = locked_copy(source)
    for key in IDS:
        missing = sorted(v for v in values[key] if not contains(text.get(key, ""), v))
        if missing:
            errors.append(f"{key} kilitli değerleri eksik: {', '.join(missing)}")
        expected = compact(" ".join(notes[key]))
        if expected != compact(" ".join(parsed.notes[key])):
            errors.append(f"{key} aside.notes ile kaynak [N] satırları farklı.")
        for note in notes[key]:
            if note in all_public:
                errors.append(f"{key} konuşmacı notu slayt yüzeyine sızmış.")
    if "[N]" in all_public:
        errors.append("Slayt yüzeyinde [N] not işareti var.")

    # The source names the presenter and cited authors. Catch an academic
    # attribution or an added personal name without storing the instructor's name.
    words = set(re.findall(r"[^\W\d_]+", source.casefold()))
    blocks = [compact(block) for parts in parsed.public.values()
              for block in " ".join(parts).splitlines()]
    for label in parsed.labels + blocks:
        if TITLE.search(label):
            errors.append("Kilitli içerik dışında akademik unvanla kişi adı bulundu.")
        for phrase in NAME.findall(label):
            if phrase == "Sunum Portalı":
                continue
            if any(word.casefold() not in words for word in phrase.split()):
                errors.append(f"Kaynakta bulunmayan özel ad/unvan dizisi: {phrase}")
    return sorted(set(errors)), sum(map(len, values.values())), sum(map(len, notes.values()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--strict", action="store_true", help="F3 kilidi her çalıştırmada zorunludur")
    parser.parse_args()
    errors, values, notes = validate(DECK.read_text(encoding="utf-8"), SOURCE.read_text(encoding="utf-8"))
    if errors:
        for error in errors:
            print(f"HATA: {error}")
        return 1
    print(f"OK: {len(TERMS)} kabul terimi, {values} slayt/değer eşleşmesi, "
          f"{notes} kilitli konuşmacı notu ve kişi adı denetimi.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
