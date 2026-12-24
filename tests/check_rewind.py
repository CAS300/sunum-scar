"""Compare forward and reverse pixels along the deck's dynamic route."""

import io
import sys

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

from check_text import DECK


WAIT_SETTLED = """() =>
  !(window.__paperActive > 0) &&
  !document.querySelector(".s0-shatter-overlay") &&
  document.getAnimations({ subtree: true }).every(a => a.playState !== "running")
"""


def wait_settled(page):
    # Wait two frames first so Chromium starts any CSS transition triggered by the keypress
    page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
    page.wait_for_function(WAIT_SETTLED, timeout=10000)
    page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")


def grab_rgb(page):
    raw = page.screenshot()
    return Image.open(io.BytesIO(raw)).convert("RGB")


def verify_rewind(context):
    page = context.new_page()
    page.set_viewport_size({"width": 1366, "height": 768})
    page.goto(DECK.as_uri())
    page.wait_for_function("typeof window.__deck?.state === 'function'", timeout=5000)
    wait_settled(page)

    # 1. Walk forward through ALL stages from S0/0 to S18/last, capturing every settled frame
    forward_frames = []
    states = []
    last = page.locator("section.slide").last.get_attribute("data-id")
    while True:
        st = page.evaluate("window.__deck.state()")
        key = (st["id"], st["step"])
        states.append(key)
        forward_frames.append(grab_rgb(page))
        if states.count(key) > 1:
            raise AssertionError(f"Aşama ilerlemedi: {key}")
        if st["id"] == last and st["step"] == st["lastStep"]:
            break
        page.keyboard.press("ArrowRight")
        wait_settled(page)

    # 2. Walk backward with ArrowLeft through ALL stages back to S0/0 (incl. S1->S0 scissors rewind!)
    diffs = []
    for idx in range(len(states) - 2, -1, -1):
        page.keyboard.press("ArrowLeft")
        wait_settled(page)
        st = page.evaluate("window.__deck.state()")
        expected = states[idx]
        if (st["id"], st["step"]) != expected:
            diffs.append(f"Geri durum uyuşmazlığı: beklenen {expected}, gelen {(st['id'], st['step'])}")
            continue
        rev_img = grab_rgb(page)
        bbox = ImageChops.difference(forward_frames[idx], rev_img).getbbox()
        if bbox is not None:
            diffs.append(f"{expected[0]}/{expected[1]} ileri vs geri piksel farkı: {bbox}")

    # 3. Mid-animation keypress test: rapid presses during S0->S1 scissors & S5->S11 bench
    page.keyboard.press("Home")
    wait_settled(page)
    page.keyboard.press("ArrowRight")  # S0 -> S1/0 (scissors starts)
    page.wait_for_timeout(180)
    page.keyboard.press("ArrowRight")  # mid-scissors -> S1/1
    page.wait_for_timeout(140)
    page.keyboard.press("ArrowRight")  # mid-anim -> S1/2
    wait_settled(page)
    st_s1 = page.evaluate("window.__deck.state()")
    if (st_s1["id"], st_s1["step"]) != ("S1", 2):
        diffs.append(f"Animasyon ortası S0->S1 tuş testi hatalı: {st_s1}")

    # Rapid forward & rewind across S5..S6 mid-animation
    page.evaluate("window.__deck.go('S5')")
    wait_settled(page)
    presses = states.index(("S6", 3)) - states.index(("S5", 1))
    for _ in range(presses):
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(150)
    wait_settled(page)
    st_mid_fwd = page.evaluate("window.__deck.state()")
    if (st_mid_fwd["id"], st_mid_fwd["step"]) != ("S6", 3):
        diffs.append(f"Animasyon ortası tezgâh ileri testi hatalı: {st_mid_fwd}")
    for _ in range(presses):
        page.keyboard.press("ArrowLeft")
        page.wait_for_timeout(150)
    wait_settled(page)
    st_mid_rev = page.evaluate("window.__deck.state()")
    if (st_mid_rev["id"], st_mid_rev["step"]) != ("S5", 1):
        diffs.append(f"Animasyon ortası tezgâh geri testi hatalı: {st_mid_rev}")

    # Compare S5/1 after rapid mid-animation rewind against original S5/1 settled frame
    s5_idx = states.index(("S5", 1))
    mid_bbox = ImageChops.difference(forward_frames[s5_idx], grab_rgb(page)).getbbox()
    if mid_bbox is not None:
        diffs.append(f"Animasyon ortası geri sarma sonrası S5/1 piksel farkı: {mid_bbox}")

    page.close()
    if diffs:
        raise AssertionError("\n".join(diffs))

    print(
        f"OK: Tüm {len(states)} aşamada ileri/geri piksel-özdeşlik (S0↔S1 dahil) ve "
        f"animasyon ortası tuş testi 0 fark ile geçti."
    )


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(offline=True, viewport={"width": 1366, "height": 768})
        verify_rewind(context)
        browser.close()
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"HATA: {error}", file=sys.stderr)
        raise SystemExit(1)
