"""Build the offline presentation and its portal link with local npm dependencies (npm ci)."""

import base64
import html
import mimetypes
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
PORTAL_BUTTON = """<a href="/scar.html" class="portal-btn btn-biotech">
  <span>MOLEKÜLER MARKÖRLER</span>
  <span class="btn-tag">SCAR Markörü</span>
</a>
"""
CSS_URL = re.compile(
    r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*?))\s*\)""", re.I
)
ATTRIBUTE = re.compile(
    r"""(\s+)([^\s=/>]+)(\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))"""
)


def embed_asset(reference):
    if reference.startswith(("#", "data:")):
        return reference
    url = urlsplit(reference)
    if url.scheme or url.netloc or not url.path or url.path.startswith("/"):
        raise ValueError(f"src/ altında yerel bir dosya bekleniyor: {reference}")
    path = (SRC / unquote(url.path)).resolve()
    if not path.is_relative_to(SRC):
        raise ValueError(f"Dosya src/ dışında: {reference}")
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    fragment = "#" + url.fragment if url.fragment else ""
    return f"data:{mime};base64,{encoded}{fragment}"


def embed_css(css):
    def replace(match):
        url = next(value for value in match.groups() if value is not None)
        return f'url("{embed_asset(url)}")'

    if re.search(r"@import\s", css, re.I):
        raise ValueError("CSS içeriğini src/style.css içine ekleyin.")
    return CSS_URL.sub(replace, css)


def embed_srcset(value):
    candidates = []
    remaining = value.strip()
    while remaining:
        # A data URL can contain commas. Only a trailing comma terminates
        # a URL without a descriptor in the HTML srcset parsing algorithm.
        match = re.match(r"(\S+)\s*(.*)", remaining, re.S)
        url, remaining = match.groups()
        if url.endswith(","):
            candidates.append(embed_asset(url.rstrip(",")))
        else:
            descriptor, _, remaining = remaining.partition(",")
            candidates.append(" ".join(filter(None, [embed_asset(url), descriptor.strip()])))
        remaining = remaining.lstrip()
    return ", ".join(candidates)


class MarkupAssets(HTMLParser):
    """Edit only resource attributes, preserving slide text and SVG name casing."""

    def __init__(self, source):
        super().__init__()
        self.starts = [0, *(match.end() for match in re.finditer("\n", source))]
        self.edits = []
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        def replace(match):
            name = match[2].lower()
            value = html.unescape(next(v for v in match.groups()[3:] if v is not None))
            if name in ("href", "xlink:href") and tag == "a":
                if value == "/" or value.startswith("#"):
                    return match[0]
                raise ValueError(f"Çevrimdışı sunumda desteklenmeyen bağlantı: {value}")
            if name in ("src", "poster", "href", "xlink:href"):
                new_value = embed_asset(value)
            elif name == "style":
                new_value = embed_css(value)
            elif name == "srcset":
                new_value = embed_srcset(value)
            else:
                return match[0]
            if new_value == value:
                return match[0]
            return f'{match[1]}{match[2]}{match[3]}"{html.escape(new_value)}"'

        raw = self.get_starttag_text()
        updated = ATTRIBUTE.sub(replace, raw)
        if updated != raw:
            line, column = self.getpos()
            start = self.starts[line - 1] + column
            self.edits.append((start, start + len(raw), updated))

    handle_startendtag = handle_starttag


def build():
    template = (SRC / "index.html").read_text(encoding="utf-8")
    slots = ("<!--CSS-->", "<!--SLIDES-->", "<!--JS-->")
    for slot in slots:
        if template.count(slot) != 1:
            raise ValueError(f"Şablonda bir adet {slot} bekleniyor.")

    markup = template.replace(slots[1], (SRC / "slides.html").read_text(encoding="utf-8"))
    for start, end, replacement in reversed(MarkupAssets(markup).edits):
        markup = markup[:start] + replacement + markup[end:]

    css = embed_css((SRC / "style.css").read_text(encoding="utf-8"))
    scenes = SRC / "scenes"
    registry = scenes / "_registry.js"
    scene_scripts = sorted(scenes.glob("*.js"), key=lambda path: path.name)
    paper = scenes / "_paper.js"
    scripts = [registry, paper, *(path for path in scene_scripts if path not in (registry, paper)), SRC / "engine.js"]
    blocks = []
    for script in scripts:
        if script.name == "_mol.js":
            bundle = subprocess.check_output([
                "node", "-e", "require('esbuild').buildSync({entryPoints:[process.argv[1]],"
                "bundle:true,minify:true,supported:{'template-literal':false},format:'iife',legalComments:'inline'})", str(script)
            ], cwd=ROOT).decode("utf-8")
            license_text = (ROOT / "node_modules/three/LICENSE").read_text(encoding="utf-8")
            code = f"/* {license_text} */\n{bundle}"
        else:
            code = script.read_text(encoding="utf-8")
        code = re.sub(r"</script", lambda match: r"<\/" + match[0][2:], code, flags=re.I)
        blocks.append("<script>\n" + code + "\n</script>")

    markup = markup.replace(slots[0], f"<style>\n{css}\n</style>")
    markup = markup.replace(slots[2], "\n".join(blocks))
    DIST.mkdir(exist_ok=True)
    for name, output in (("scar.html", markup), ("portal-button.html", PORTAL_BUTTON)):
        (DIST / name).write_bytes(output.encode("utf-8"))
        print(f"dist/{name}")


if __name__ == "__main__":
    build()
