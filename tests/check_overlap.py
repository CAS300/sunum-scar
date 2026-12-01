"""Check SVG diagrams across all slides for text-stroke and text-text overlaps using getBBox."""

import sys

from playwright.sync_api import sync_playwright

from run_tests import DECK, build, open_deck, route_states


JS_CHECK = r"""
() => {
  const issues = [];
  const active = document.querySelector(".slide.is-active");
  if (!active) return issues;
  const slideId = active.dataset.id;

  const rectsOverlap = (a, b, pad = 0) =>
    a.x < b.x + b.width + pad &&
    a.x + a.width + pad > b.x &&
    a.y < b.y + b.height + pad &&
    a.y + a.height + pad > b.y;

  for (const svg of active.querySelectorAll("svg")) {
    const cs = getComputedStyle(svg);
    if (cs.display === "none" || cs.visibility === "hidden") continue;

    const texts = Array.from(svg.querySelectorAll("text")).filter(el => {
      if (el.closest("defs")) return false;
      const b = el.getBBox();
      return b.width > 0 && b.height > 0;
    });
    if (!texts.length) continue;

    // Check text vs text overlap
    for (let i = 0; i < texts.length; i++) {
      const a = texts[i].getBBox();
      for (let j = i + 1; j < texts.length; j++) {
        const b = texts[j].getBBox();
        if (rectsOverlap(a, b, 0)) {
          issues.push(`${slideId} SVG text-text overlap: "${texts[i].textContent.trim()}" vs "${texts[j].textContent.trim()}"`);
        }
      }
    }

    // Check text vs stroked lines/paths/polylines/polygons/rects
    const shapes = Array.from(svg.querySelectorAll("line, path, polyline, polygon, rect"))
      .filter(el => !el.closest("defs") && !el.closest("marker"));

    for (const textEl of texts) {
      const tb = textEl.getBBox();
      const label = textEl.textContent.trim();

      for (const shape of shapes) {
        const tag = shape.tagName.toLowerCase();
        const style = getComputedStyle(shape);
        const stroke = style.stroke;
        const hasStroke = stroke && stroke !== "none";
        const sw = hasStroke ? (parseFloat(style.strokeWidth) || 1) * 0.5 : 0;

        if (tag === "rect") {
          const rb = shape.getBBox();
          if (!hasStroke) {
            // Solid filled rect without stroke: only flag if partially overlapping
            const inside = tb.x >= rb.x && tb.y >= rb.y &&
              tb.x + tb.width <= rb.x + rb.width && tb.y + tb.height <= rb.y + rb.height;
            if (!inside && rectsOverlap(tb, rb, 0)) {
              issues.push(`${slideId} SVG text-rect overlap: "${label}"`);
            }
            continue;
          }
          // Check text against the 4 stroked borders of the rect
          const edges = [
            { x: rb.x, y: rb.y - sw, width: rb.width, height: sw * 2 },
            { x: rb.x, y: rb.y + rb.height - sw, width: rb.width, height: sw * 2 },
            { x: rb.x - sw, y: rb.y, width: sw * 2, height: rb.height },
            { x: rb.x + rb.width - sw, y: rb.y, width: sw * 2, height: rb.height },
          ];
          if (edges.some(edge => rectsOverlap(tb, edge, 0))) {
            issues.push(`${slideId} SVG text-rect-border overlap: "${label}"`);
          }
          continue;
        }

        const sb = shape.getBBox();
        if (!rectsOverlap(tb, sb, sw)) continue;

        // Refine using path sampling when available so curved paths are exact
        if (typeof shape.getTotalLength === "function") {
          const len = shape.getTotalLength();
          const samples = Math.max(12, Math.ceil(len / 4));
          let hit = false;
          for (let k = 0; k <= samples; k++) {
            const pt = shape.getPointAtLength((len * k) / samples);
            if (pt.x >= tb.x - sw && pt.x <= tb.x + tb.width + sw &&
                pt.y >= tb.y - sw && pt.y <= tb.y + tb.height + sw) {
              hit = true;
              break;
            }
          }
          if (hit) {
            issues.push(`${slideId} SVG text-${tag} overlap: "${label}"`);
          }
        } else {
          issues.push(`${slideId} SVG text-${tag} overlap: "${label}"`);
        }
      }
    }
  }
  return issues;
}
"""


def main():
    build()
    all_issues = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(offline=True, viewport={"width": 1920, "height": 1080})
        page = context.new_page()
        open_deck(page, DECK.as_uri() + "?static=1")
        for slide_id, step in route_states(page):
            found = page.evaluate(JS_CHECK)
            for item in found:
                entry = f"[{slide_id}/{step}] {item}"
                if entry not in all_issues:
                    all_issues.append(entry)
        browser.close()

    if all_issues:
        for item in all_issues:
            print(f"HATA: {item}", file=sys.stderr)
        return 1

    print("OK: SVG text-çizgi kesişmesi 0 (liste boş).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
