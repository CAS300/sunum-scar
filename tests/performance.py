"""Measure the shipping deck in normal, foreground headless Chromium."""

import sys

from playwright.sync_api import sync_playwright

from check_text import DECK


# Observe actual application callbacks. The sampler uses the original rAF so
# its own heartbeat never increments application counters or keeps a scene alive.
PROBE = """
(() => {
    const nativeFrame = requestAnimationFrame.bind(window);
    window.frameProbe = {nativeFrame, count: 0, recording: null};
    window.requestAnimationFrame = callback => nativeFrame(time => {
        frameProbe.count++;
        if (frameProbe.recording) frameProbe.recording.push(time);
        callback(time);
    });
})();
"""

SAMPLE = """
kind => new Promise(resolve => {
    const probe = window.frameProbe;
    const duration = 10000;
    const frames = [];
    const sceneFrames = [];
    let first;
    let slide = 5;
    function record(time) {
        frames.push(time);
        if (first === undefined) {
            first = time;
            probe.recording = sceneFrames;
            if (kind === "bench") __deck.go("S5");
            else __deck.next();
        }
        const elapsed = time - first;
        if (elapsed >= duration) {
            probe.recording = null;
            resolve({frames, sceneFrames, last: __deck.state().id,
                overlay: !!document.querySelector(".s0-shatter-overlay")});
            return;
        }
        if (kind === "bench" && slide < 11 && elapsed >= (slide - 4) * duration / 7) {
            __deck.next();
            slide++;
        }
        probe.nativeFrame(record);
    }
    probe.nativeFrame(record);
})
"""

TOUR = """
async () => {
    const paint = () => new Promise(done => frameProbe.nativeFrame(done));
    for (const dir of ["next", "prev"]) {
        const endpoint = dir === "next" ? "S18" : "S0";
        let states = 0;
        while (__deck.state().id !== endpoint) {
            if (++states > 512) throw Error("Slayt turu ilerlemiyor");
            __deck[dir]();
            await paint();
        }
    }
}
"""


def frame_metrics(label, stamps):
    if len(stamps) < 2:
        raise AssertionError(f"{label}: sahne rAF örneği yok")
    deltas = [end - start for start, end in zip(stamps, stamps[1:])]
    seconds = sum(deltas) / 1000
    fps = len(deltas) / seconds
    worst = max(deltas)
    offset = (stamps[deltas.index(worst)] - stamps[0]) / 1000
    print(f"{label}: {seconds:.3f} s · {len(deltas)} aralık · "
          f"{fps:.2f} FPS · en kötü {worst:.3f} ms (t={offset:.3f} s)", flush=True)
    # Chromium timestamps have decimal fractions; compare their millisecond
    # precision without floating-point subtraction turning 50 into 49.9999999.
    return fps >= 55 and round(worst, 3) < 50


def open_live(context, slide):
    page = context.new_page()
    page.goto(DECK.as_uri() + "#" + slide)
    if page.evaluate("document.hidden || document.documentElement.dataset.static === '1'"):
        raise AssertionError("FPS için görünür ve hareketli oynatma gerekli")
    page.evaluate("document.fonts.ready")
    return page


def measure_timing(context):
    passed = True
    for kind, start, endpoint in [("transition", "S0", "S1"), ("bench", "S4", "S11")]:
        page = open_live(context, start)
        data = page.evaluate(SAMPLE, kind)
        page.close()
        if data["last"] != endpoint or data["overlay"]:
            raise AssertionError(f"{kind}: animasyon bitişi beklenenden farklı")
        times = data["frames"]
        active = data["sceneFrames"]
        # Include the interval that entered the scene and mounted its canvas.
        active = [times[0], *active]
        duration = active[-1] - active[0]
        if kind == "transition":
            if not 2250 <= duration <= 2500:
                raise AssertionError(f"Kapak geçişi süresi: {duration:.1f} ms")
            passed &= frame_metrics("S0→S1 / 10 sn pencere", times)
            passed &= frame_metrics("S0→S1 / aktif geçiş", active)
        else:
            if duration < 9900:
                raise AssertionError("Tezgâh 10 saniyelik ölçüm boyunca çalışmadı")
            passed &= frame_metrics("S5–S11 / tezgâh", active)
    return passed


def verify_idle(context):
    page = open_live(context, "S0")
    for source in ("S1", "S3", "S5", "S12", "S16"):
        counts = page.evaluate("""async id => {
            const wait = ms => new Promise(done => setTimeout(done, ms));
            const before = frameProbe.count;
            __deck.go(id);
            await wait(150);
            const visible = frameProbe.count - before;
            __deck.go("S2");
            const hidden = frameProbe.count;
            await wait(400);
            return [visible, frameProbe.count - hidden];
        }""", source)
        if counts[0] == 0 or counts[1] != 0:
            raise AssertionError(f"{source}: görünür/gizli uygulama rAF = {counts}")
    page.close()
    print("OK: Geçiş, RAPD, tezgâh, F2 jeli ve makale gizliyken 400 ms içinde 0 rAF.", flush=True)


def measure_heap(context):
    page = open_live(context, "S0")
    session = context.new_cdp_session(page)
    session.send("Performance.enable")

    def heap():
        session.send("HeapProfiler.collectGarbage")
        metrics = session.send("Performance.getMetrics")["metrics"]
        return next(item["value"] for item in metrics if item["name"] == "JSHeapUsedSize")

    cold = heap()
    page.evaluate(TOUR)  # Instantiate the persistent scene hosts and populate caches.
    baseline = heap()
    samples = []
    for _ in range(3):
        page.evaluate(TOUR)
        samples.append(heap())
    growth = (samples[-1] / baseline - 1) * 100
    print(f"JS heap (bayt): soğuk {cold}, bir ısınma turu {baseline}, "
          f"üç ölçüm turu {samples}; değişim {growth:+.2f}%", flush=True)
    session.detach()
    page.close()
    return growth < 20


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        context = browser.new_context(viewport={"width": 1366, "height": 768},
                                      offline=True, reduced_motion="no-preference")
        context.add_init_script(PROBE)
        print(f"Chromium {browser.version}, 1366×768, varsayılan headless/vsync", flush=True)
        timing_ok = measure_timing(context)
        verify_idle(context)
        heap_ok = measure_heap(context)
        browser.close()
    if not timing_ok or not heap_ok:
        raise AssertionError("Hedef: ortalama ≥55 FPS, en kötü kare <50 ms, üç turda heap artışı <%20")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"HATA: {error}", file=sys.stderr)
        sys.exit(1)
