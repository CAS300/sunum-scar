"""Verify F2-R2 constraints on S12 and S16: min font >=16px @1366, canvas >=24px, nowrap, counter gap."""

import re
import sys

from playwright.sync_api import sync_playwright

from check_text import DECK, ROOT


SCENE_FILES = (
    ROOT / "src" / "scenes" / "s12_f2gel.js",
    ROOT / "src" / "scenes" / "s16_article.js",
)
NOWRAP_TERMS = (
    "OPC-06",
    "20–21 nt",
    "ALAMERI F/R",
    "294 bp",
    "186 bp",
    "36 → 55 °C",
    "60,5–61,3 °C",
    "950 / 1000 bp",
)
CANVAS_FONT_RE = re.compile(r"""ctx\.font\s*=\s*['"]([^'"]+)['"]""")
PX_RE = re.compile(r"(\d+(?:\.\d+)?)px")

JS_CHECK_MIN_FONT = r"""
(slideId) => {
  const slide = document.querySelector(`.slide[data-id="${slideId}"].is-active`);
  if (!slide) return { error: `Slide ${slideId} not active` };
  const stage = document.getElementById("stage");
  const stageScale = stage.getBoundingClientRect().width / 1920;
  const failures = [];
  let minSeen = Infinity;

  // Check visible HTML text nodes
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!node.nodeValue || !node.nodeValue.trim()) continue;
    const el = node.parentElement;
    if (!el || el.closest("aside.notes, script, style, svg")) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const px = parseFloat(cs.fontSize) * stageScale;
    if (px < minSeen) minSeen = px;
    if (px < 16 - 0.05) {
      failures.push(`${slideId} HTML "${node.nodeValue.trim().slice(0, 32)}": ${px.toFixed(2)}px (<16px)`);
    }
  }

  // Check visible SVG <text> nodes
  for (const textEl of slide.querySelectorAll("svg text")) {
    if (textEl.closest("defs, aside.notes")) continue;
    const cs = getComputedStyle(textEl);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const svg = textEl.ownerSVGElement;
    const svgRect = svg.getBoundingClientRect();
    const vb = svg.viewBox && svg.viewBox.baseVal;
    const svgScale = (vb && vb.width > 0 && vb.height > 0)
      ? Math.min(svgRect.width / vb.width, svgRect.height / vb.height)
      : stageScale;
    const px = parseFloat(cs.fontSize) * svgScale;
    if (px < minSeen) minSeen = px;
    if (px < 16 - 0.05) {
      failures.push(`${slideId} SVG "${textEl.textContent.trim()}": ${px.toFixed(2)}px (<16px)`);
    }
  }

  return { failures, minSeen };
}
"""

JS_CHECK_NOWRAP = r"""
({ slideId, terms }) => {
  const slide = document.querySelector(`.slide[data-id="${slideId}"].is-active`);
  if (!slide) return { failures: [`Slide ${slideId} not active`], checked: 0 };
  const failures = [];
  let checked = 0;

  // Check all visible text occurrences of target terms using Range.getClientRects()
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const val = node.nodeValue || "";
    if (!val.trim()) continue;
    const el = node.parentElement;
    if (!el || el.closest("aside.notes, script, style, svg")) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;

    for (const term of terms) {
      let start = 0;
      while ((start = val.indexOf(term, start)) !== -1) {
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, start + term.length);
        const rects = range.getClientRects();
        checked++;
        if (rects.length !== 1) {
          failures.push(`${slideId} term "${term}" wrapped across ${rects.length} lines`);
        }
        start += term.length;
      }
    }
  }

  // Also check explicit .nw spans on this slide
  for (const el of slide.querySelectorAll(".nw")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
    const rects = el.getClientRects();
    checked++;
    if (rects.length !== 1) {
      failures.push(`${slideId} .nw "${el.textContent.trim()}" wrapped across ${rects.length} lines`);
    }
  }

  return { failures, checked };
}
"""

JS_CHECK_COUNTER_GAP = r"""
() => {
  const card = document.querySelector('.slide[data-id="S12"].is-active .s12-local-card');
  const counter = document.getElementById("counter");
  if (!card || !counter) return { error: "S12 local card or #counter missing" };
  const a = card.getBoundingClientRect();
  const b = counter.getBoundingClientRect();
  const overlap = !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  const dx = Math.max(0, b.left - a.right, a.left - b.right);
  const dy = Math.max(0, b.top - a.bottom, a.top - b.bottom);
  const gap = overlap ? 0 : Math.hypot(dx, dy);
  return { overlap, dx, dy, gap };
}
"""


def check_canvas_fonts():
    failures = []
    checked = 0
    for path in SCENE_FILES:
        src = path.read_text(encoding="utf-8")
        for match in CANVAS_FONT_RE.finditer(src):
            font_str = match.group(1)
            px_match = PX_RE.search(font_str)
            if not px_match:
                failures.append(f"{path.name}: px bulunamadı -> {font_str}")
                continue
            size = float(px_match.group(1))
            checked += 1
            if size < 24:
                failures.append(f"{path.name}: ctx.font {size:g}px (<24px) -> {font_str}")
    return failures, checked


def verify_r2(context):
    failures = []
    canvas_failures, canvas_count = check_canvas_fonts()
    failures.extend(canvas_failures)

    page = context.new_page()
    page.set_viewport_size({"width": 1366, "height": 768})
    page.goto(DECK.as_uri() + "?static=1")
    page.wait_for_function("typeof window.__deck?.state === 'function'", timeout=5000)

    min_font_seen = float("inf")
    nowrap_checked = 0

    for slide_id, steps in (("S12", (0, 1)), ("S16", (0,))):
        for step in steps:
            page.evaluate("([id, st]) => window.__deck.go(id, st)", [slide_id, step])
            res_font = page.evaluate(JS_CHECK_MIN_FONT, slide_id)
            if res_font.get("error"):
                failures.append(res_font["error"])
            else:
                min_font_seen = min(min_font_seen, res_font["minSeen"])
                failures.extend(f"{slide_id}/{step}: {f}" for f in res_font["failures"])

            res_nw = page.evaluate(JS_CHECK_NOWRAP, {"slideId": slide_id, "terms": list(NOWRAP_TERMS)})
            nowrap_checked += res_nw["checked"]
            failures.extend(f"{slide_id}/{step}: {f}" for f in res_nw["failures"])

    # S12 step 1: .s12-local-card vs #counter clearance >= 17px at 1366x768
    page.evaluate("window.__deck.go('S12', 1)")
    gap_res = page.evaluate(JS_CHECK_COUNTER_GAP)
    if gap_res.get("error"):
        failures.append(gap_res["error"])
    elif gap_res["overlap"] or gap_res["gap"] < 17:
        failures.append(
            f"S12/1 .s12-local-card vs #counter yetersiz boşluk: "
            f"overlap={gap_res['overlap']}, gap={gap_res['gap']:.2f}px (<17px)"
        )

    page.close()
    if failures:
        raise AssertionError("\n".join(failures))
    print(
        f"OK: S12/S16 min font {min_font_seen:.2f}px (>=16px @1366), "
        f"{canvas_count} canvas ctx.font >=24px, {nowrap_checked} nowrap terimi tek satır, "
        f"S12 sayaç boşluğu {gap_res['gap']:.1f}px (>=17px)."
    )


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(offline=True, viewport={"width": 1366, "height": 768})
        verify_r2(context)
        browser.close()
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"HATA: {error}", file=sys.stderr)
        raise SystemExit(1)
