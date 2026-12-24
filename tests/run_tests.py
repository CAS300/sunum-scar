"""Build the offline deck and exercise it in headless Chromium."""

import argparse
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from check_min_font import verify_r2
from check_mol import verify_mol
from mol_route import validate, STAGES
from check_rewind import verify_rewind
from check_text import DECK, ROOT
from export_pdf import export_pdf


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def build():
    subprocess.run([sys.executable, str(ROOT / "build.py")], cwd=ROOT, check=True)
    check(DECK.is_file(), "dist/scar.html bulunamadı")


def open_deck(page, url):
    page.goto(url)
    page.wait_for_function("typeof window.__deck?.state === 'function'", timeout=5000)


def state(page):
    return page.evaluate("window.__deck.state()")


def check_state(page, slide_id, step):
    current = state(page)
    check((current["id"], current["index"], current["step"]) ==
          (slide_id, int(slide_id[1:]), step), f"Beklenen {slide_id}/{step}, gelen {current}")
    check(page.locator(".slide:visible").evaluate_all(
        "els => els.map(el => el.dataset.id)") == [slide_id], f"Görünür slayt: {current}")


def route_states(page):
    """Yield all normal keyboard states, leaving the page at each one for capture."""
    page.keyboard.press("Home")
    for index in range(19):
        slide_id = f"S{index}"
        entry = state(page)
        for step in range(entry["firstStep"], entry["lastStep"] + 1):
            check_state(page, slide_id, step)
            yield slide_id, step
            page.keyboard.press("ArrowRight")
    check_state(page, "S18", entry["lastStep"])


def verify_artifact(page):
    check(page.locator("section").count() == 19, "19 section olmalı")
    ids = page.locator("section.slide").evaluate_all("els => els.map(e => e.dataset.id)")
    check(ids == [f"S{i}" for i in range(19)], "Slayt kimlikleri/sıralaması hatalı")
    check(page.locator("section.slide[data-title] aside.notes").count() == 19,
          "Her slaytta başlık ve not alanı olmalı")
    attrs = page.locator("[src], [href]").evaluate_all("""els => els.flatMap(el =>
        ['src', 'href'].filter(key => el.hasAttribute(key)).map(key => el.getAttribute(key)))""")
    bad = [url for url in attrs if url not in ("/", "") and
           not url.startswith(("#", "data:"))]
    check(not bad, f"Tek dosyaya gömülmemiş bağlantılar: {bad}")
    print("OK: 19 sıralı slayt, 19 not alanı, tek dosya ve çevrimdışı kaynaklar.")


def verify_navigation(page):
    route = list(route_states(page))
    for slide_id, step in reversed(route[:-1]):
        page.keyboard.press("ArrowLeft")
        check_state(page, slide_id, step)
    page.keyboard.press("ArrowLeft")
    check_state(page, "S0", 0)
    print(f"OK: Klavye ile {len(route)} durum ileri ve geri, uç sınırlar ve görünürlük.")

    check(not page.locator("#deck-ui a").is_visible() and not page.locator("#counter").is_visible(),
          "S0 üzerinde sabit UI gizli olmalı")
    page.keyboard.press("PageDown")
    check_state(page, "S1", 0)
    check(page.locator("#counter").is_visible(), "S1 üzerinde sayaç görünmeli")
    check(page.locator('#deck-ui a[href="/"]').is_visible(), "Portal bağlantısı eksik")
    check(page.locator("#counter").inner_text().replace(" ", "") == "2/19",
          "S1 sayacı hatalı")
    page.keyboard.press("Space")
    check_state(page, "S1", 1)
    page.keyboard.press("PageUp")
    check_state(page, "S1", 0)
    page.keyboard.press("n")
    drawer = page.locator("#notes-drawer")
    check(drawer.is_visible() and "Paran" in drawer.inner_text(), "S1 not çekmecesi hatalı")
    page.keyboard.press("n")
    check(not drawer.is_visible(), "Not çekmecesi kapanmadı")
    page.keyboard.press("o")
    check(page.locator("#overview").is_visible(), "Genel bakış açılmadı")
    page.keyboard.press("o")
    check(not page.locator("#overview").is_visible(), "Genel bakış kapanmadı")
    page.keyboard.press("f")
    page.wait_for_function("!!document.fullscreenElement", timeout=3000)
    page.keyboard.press("f")
    page.wait_for_function("!document.fullscreenElement", timeout=3000)
    page.keyboard.press("End")
    check_state(page, *route[-1])
    page.keyboard.press("Home")
    check_state(page, "S0", 0)
    print("OK: PageUp/PageDown, Space, Home/End, portal, sayaç, notlar, genel bakış ve tam ekran.")


def verify_click(page):
    """Right half advances, left half goes back; controls keep their own clicks."""
    width, height = page.viewport_size["width"], page.viewport_size["height"]
    right, left = (width * .75, height * .5), (width * .25, height * .5)
    route = list(route_states(page))
    page.keyboard.press("Home")
    page.mouse.click(*left)
    check_state(page, *route[0])
    for slide_id, step in route[1:]:
        page.mouse.click(*right)
        check_state(page, slide_id, step)
    page.mouse.click(*right)
    check_state(page, *route[-1])
    for slide_id, step in reversed(route[:-1]):
        page.mouse.click(*left)
        check_state(page, slide_id, step)
    page.mouse.click(*right, click_count=2)
    check_state(page, *route[2])
    check(page.evaluate("getSelection().isCollapsed"), "Çift tıklama metin seçti")
    page.mouse.click(*right, button="right")
    check_state(page, *route[2])
    page.keyboard.press("n")
    page.locator("#notes-drawer").click()
    check_state(page, *route[2])
    page.keyboard.press("n")
    page.keyboard.press("o")
    page.locator('#overview button[data-target="S5"]').click()
    check_state(page, "S5", 1)
    page.evaluate("""document.querySelector('.portal-link').addEventListener(
        'click', e => e.preventDefault(), {once: true, capture: true})""")
    page.locator(".portal-link").click()
    check_state(page, "S5", 1)
    page.keyboard.press("Home")
    print(f"OK: Tıklama ile {len(route)} durum ileri ve geri; sağ tuş, not, genel bakış ve portal etkilenmiyor.")


def verify_urls(context):
    for suffix, slide_id, step in [("#S12", "S12", 0), ("#S5/3", "S5", 3)]:
        page = context.new_page()
        open_deck(page, DECK.as_uri() + suffix)
        check_state(page, slide_id, step)
        page.close()
    page = context.new_page()
    open_deck(page, DECK.as_uri() + "?static=1")
    check(page.locator("html").get_attribute("data-static") == "1", "static=1 etkinleşmedi")
    page.close()
    print("OK: #S12, #S5/3 ve ?static=1 doğrudan açılışı.")


def verify_portal(context):
    page = context.new_page()
    page.goto((DECK.parent / "portal-button.html").as_uri())
    button = page.locator('a.portal-btn.btn-biotech[href="/scar.html"]')
    check(page.locator("a").count() == 1 and button.count() == 1, "Portal parçası/sınıfları hatalı")
    check(button.locator("span:not(.btn-tag)").all_text_contents() == ["MOLEKÜLER MARKÖRLER"]
          and button.locator(".btn-tag").all_text_contents() == ["SCAR Markörü"], "Portal metni hatalı")
    page.close()
    print("OK: Portal düğmesi, sınıfları, iki etiketi ve /scar.html hedefi.")


def verify_overlap(context):
    from check_overlap import JS_CHECK

    page = context.new_page()
    open_deck(page, DECK.as_uri() + "?static=1")
    issues = []
    for slide_id, step in route_states(page):
        issues.extend(f"{slide_id}/{step}: {item}" for item in page.evaluate(JS_CHECK))
    page.close()
    check(not issues, "\n".join(issues))
    print("OK: Tüm slayt ve adımlarda SVG metin–çizgi ve metin–metin kesişmesi 0.")


def verify_layout(context):
    install = (ROOT / "tests" / "check_layout.js").read_text(encoding="utf-8")
    for width, height in [(1366, 768), (1920, 1080)]:
        page = context.new_page()
        page.set_viewport_size({"width": width, "height": height})
        open_deck(page, DECK.as_uri() + "?static=1")
        page.evaluate(f"({install})()")
        issues = []
        for slide_id, step in route_states(page):
            issues.extend(f"{width} {slide_id}/{step}: {item}"
                          for item in page.evaluate("checkLayout()"))
        page.close()
        check(not issues, "\n".join(issues))
        print(f"OK: {width}×{height} portal, sayaç ve mercek kesişmesi 0.")


def write_fixture(path):
    """Use the shipping engine with synthetic markup and independent scene counters."""
    slides = []
    for index in range(19):
        scene = f' data-scene="bench" data-scene-step="{index - 4}"' if 5 <= index <= 11 else ""
        fragments = '<b data-step="1">a</b><i data-step="2">b</i>' if index == 4 else ""
        slides.append(f'<section class="slide" data-id="S{index}" data-title="S{index}"{scene}>'
                      f'{fragments}<aside class="notes" hidden></aside></section>')
    src = ROOT / "src"
    script = (src / "scenes" / "_registry.js").read_text(encoding="utf-8")
    script += """
window.probes = {};
for (const name of ['S4', 'bench']) {
    registerScene(name, host => {
        const p = window.probes[name] = {host, mounts: 0, ticks: 0, pauses: 0, steps: []};
        let frame = 0;
        function tick() { p.ticks++; frame = requestAnimationFrame(tick); }
        return {
            steps: name === 'bench' ? 7 : 2,
            mount() { p.mounts++; },
            step(n, dir) { p.steps.push([n, dir]); },
            reset() {},
            pause() { p.pauses++; cancelAnimationFrame(frame); frame = 0; },
            resume() { if (!frame) frame = requestAnimationFrame(tick); },
            destroy() { cancelAnimationFrame(frame); }
        };
    });
}
window.deckEvents = [];
for (const name of ['slide:enter', 'slide:leave', 'step']) {
    document.addEventListener(name, e => deckEvents.push([name, e.detail]));
}
"""
    script += (src / "engine.js").read_text(encoding="utf-8")
    template = (src / "index.html").read_text(encoding="utf-8")
    css = (src / "style.css").read_text(encoding="utf-8")
    html = template.replace("<!--CSS-->", f"<style>{css}</style>")
    html = html.replace("<!--SLIDES-->", "\n".join(slides))
    path.write_text(html.replace("<!--JS-->", f"<script>{script}</script>"), encoding="utf-8")


def verify_scenes(page, path):
    write_fixture(path)
    open_deck(page, path.as_uri() + "#S4")
    fragments = page.locator('[data-id="S4"] .is-on[data-step]')
    check(fragments.count() == 0, "Fragmentler başlangıçta kapalı olmalı")
    for key, step in [("ArrowRight", 1), ("ArrowRight", 2), ("ArrowLeft", 1)]:
        page.keyboard.press(key)
        check_state(page, "S4", step)
        check(fragments.count() == step, f"S4/{step} görünür fragment sayısı hatalı")
    page.wait_for_function("probes.S4.ticks >= 3")
    page.evaluate("window.__deck.go('S5')")
    page.wait_for_function("probes.bench.ticks >= 3")
    before = page.evaluate("probes.S4.ticks")
    check(page.evaluate("probes.S4.pauses") >= 1, "Önceki sahne duraklatılmadı")
    page.evaluate("window.probeHost = probes.bench.host")
    for index in range(6, 12):
        page.keyboard.press("ArrowRight")
        check_state(page, f"S{index}", index - 4)
        check(page.evaluate("probeHost === probes.bench.host && probes.bench.mounts === 1"),
              "Ortak tezgâh sahnesi yeniden oluşturuldu")
        check(page.evaluate("probes.bench.steps.at(-1)[0]") == index - 4,
              "Ortak sahneye yanlış adım iletildi")
    check(page.evaluate("probes.S4.ticks") == before, "Görünmeyen sahnenin rAF sayacı ilerledi")
    page.emulate_media(reduced_motion="reduce")
    check(page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"), "reduce taklidi çalışmadı")
    before = page.evaluate("probes.bench.ticks")
    page.wait_for_function("before => probes.bench.ticks > before + 2", arg=before)
    check(page.locator("html").get_attribute("data-static") is None,
          "İşletim sistemi ayarı animasyonu kapattı")
    page.emulate_media(reduced_motion="no-preference")
    events = page.evaluate("deckEvents")
    for name in ("slide:enter", "slide:leave", "step"):
        check(any(kind == name and {"id", "step", "dir"} <= detail.keys()
                  for kind, detail in events), f"{name} olay sözleşmesi hatalı")
    check(any(detail["dir"] == -1 for kind, detail in events if kind == "step"),
          "Geri adım yönü iletilmedi")
    open_deck(page, path.as_uri() + "?static=1#S5")
    page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    check(page.evaluate("probes.bench.ticks") == 0, "Statik modda rAF çalışıyor")
    print("OK: Fragmentler, olaylar, paylaşılan sahne, gizli sahnede rAF, statik mod ve işletim sistemi hareket ayarı.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--strict", action="store_true", help="F3 kontrolleri her çalıştırmada zorunludur")
    parser.parse_args()
    build()
    subprocess.run([sys.executable, str(ROOT / "tests" / "check_text.py"), "--strict"], check=True)
    subprocess.run([sys.executable, str(ROOT / "tests" / "performance.py")], check=True)
    errors = []
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        verify_mol(pw)
        validate(pw, STAGES)
        browser = pw.chromium.launch()
        context = browser.new_context(offline=True, viewport={"width": 1366, "height": 768})

        def watch(page):
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

        context.on("page", watch)
        context.on("request", lambda req: errors.append(req.url)
                   if urlsplit(req.url).scheme in ("http", "https") else None)
        page = context.new_page()
        page.set_default_timeout(5000)
        open_deck(page, DECK.as_uri())
        verify_artifact(page)
        verify_navigation(page)
        verify_click(page)
        verify_urls(context)
        verify_portal(context)
        verify_overlap(context)
        verify_layout(context)
        verify_r2(context)
        verify_rewind(context)
        verify_scenes(page, Path(tmp) / "fixture.html")
        check(not errors, f"Tarayıcı hataları/harici istekler: {errors}")
        context.close()
        export_pdf(browser)
        browser.close()
    print("OK: Tarayıcı/konsol hatası 0, harici istek 0. Tüm F3 kontrolleri geçti.")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"HATA: {error}", file=sys.stderr)
        sys.exit(1)
