"""Print each static slide's final state in Chromium at the 16:9 design size."""

import re

from playwright.sync_api import sync_playwright

from check_text import DECK


OUTPUT = DECK.with_suffix(".pdf")
VIEWPORT = {"width": 1920, "height": 1080}
PDF_DATES = re.compile(rb"/(?:CreationDate|ModDate) \(D:[^()\r\n]+\)")
PRINT_STYLES = """
@page { size: 1920px 1080px; margin: 0; }
html { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
body { overflow: visible; }
.print-slide {
  position: relative;
  width: 1920px;
  height: 1080px;
  overflow: hidden;
  break-inside: avoid;
}
.print-slide + .print-slide { break-before: page; }
"""

COLLECT_PAGES = """
async () => {
  await document.fonts.ready;
  const stage = document.getElementById("stage");
  const slides = Array.from(stage.querySelectorAll(".slide[data-id]"));
  if (document.documentElement.dataset.static !== "1" || slides.length !== 19) {
    throw new Error("PDF için statik mod ve 19 slayt gerekli.");
  }
  const {background, backgroundSize} = getComputedStyle(stage);
  const pages = slides.map(slide => {
    __deck.go(slide.dataset.id);
    const {step, lastStep} = __deck.state();
    if (step !== lastStep) __deck.go(slide.dataset.id, lastStep);
    const current = __deck.state();
    if (current.id !== slide.dataset.id || current.step !== lastStep) {
      throw new Error("Son kareye ulaşılamadı: " + slide.dataset.id);
    }

    const frame = document.createElement("div");
    frame.className = "print-slide";
    frame.style.background = background;
    frame.style.backgroundSize = backgroundSize;
    const copy = slide.cloneNode(true);
    copy.querySelectorAll("aside.notes").forEach(notes => notes.remove());
    const originals = slide.querySelectorAll("canvas");
    copy.querySelectorAll("canvas").forEach((canvas, index) => {
      canvas.getContext("2d").drawImage(originals[index], 0, 0);
    });
    frame.append(copy);
    return frame;
  });
  document.body.replaceChildren(...pages);
}
"""


def export_pdf(browser):
    page = browser.new_page(offline=True, viewport=VIEWPORT)
    try:
        page.goto(DECK.as_uri() + "?static=1")
        page.wait_for_function("typeof window.__deck?.state === 'function'", timeout=5000)
        page.add_style_tag(content=PRINT_STYLES)
        page.evaluate(COLLECT_PAGES)
        pdf = page.pdf(prefer_css_page_size=True, print_background=True)
    finally:
        page.close()
    # Keep an existing export when only Chromium's creation time changed.
    previous = OUTPUT.read_bytes() if OUTPUT.exists() else b""
    if PDF_DATES.sub(b"", previous) != PDF_DATES.sub(b"", pdf):
        OUTPUT.write_bytes(pdf)
    print("OK: dist/scar.pdf, 19 statik son kare (16:9).")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        export_pdf(browser)
        browser.close()
