"""Offline molecular rendering, geometry and cover acceptance tests."""
from itertools import combinations

from playwright.sync_api import sync_playwright

from check_text import DECK, SOURCE

VOCAB = set("5′|3′|A|T|G|C|H-bağı|Yaprak hücresi|Çekirdek|Kromatin|Genom DNA'sı|RAPD primeri|SCAR primeri|Uyumsuz baz|DNA polimeraz|dNTP|ddNTP|Yeni iplik|Agaroz ağı|−|+|Plazmid|lacZ|Ligaz|E. coli|Ürün|Boya".split("|"))


def check_boxes(boxes, width=1920, height=1080):
    source = SOURCE.read_text(encoding="utf8")
    for b in boxes:
        assert b["text"] in VOCAB or b["text"] in source, b
        assert b["fontSize"] >= 24, b
        assert 0 < b["x"] < width - b["w"] and 0 < b["y"] < height - b["h"], b
    for a, b in combinations(boxes, 2):
        assert (a["x"] + a["w"] <= b["x"] or b["x"] + b["w"] <= a["x"]
                or a["y"] + a["h"] <= b["y"] or b["y"] + b["h"] <= a["y"]), (a, b)


def verify_mol(pw):
    for mode in ("three", "paper"):
        args = [] if mode == "three" else ["--disable-webgl"]
        browser = pw.chromium.launch(args=args)
        page = browser.new_page(offline=True, viewport={"width": 1920, "height": 1080})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(DECK.as_uri() + "?static=1#S1")
        assert not errors, errors
        assert page.locator("section.slide").count() == 19
        title = page.locator(".s1-expansion").text_content()
        assert title == "Sequence Characterized Amplified Region" and title in SOURCE.read_text(encoding="utf8")
        assert page.locator(".s1-expansion [data-word]").count() == 4
        assert page.evaluate("__deck.state().lastStep") == 4
        for step in range(5):
            page.evaluate("n => __deck.go('S1',n)", step)
            assert not errors, errors
            canvas = page.locator(".s1-canvas-bg canvas")
            assert canvas.get_attribute("data-render") == mode
            assert canvas.evaluate("""c=>c.getContext('2d').getImageData(0,0,c.width,c.height)
                .data.some((v,i)=>i%4===3 && v>128)""")
            boxes = page.evaluate("window.__molLabels")
            check_boxes(boxes)
            if mode == "three":
                assert len(boxes) == [0,13,0,4,8][step], boxes
                print("S1", step, "draw calls", page.evaluate("Mol.renderer().info.render.calls"))
        stats = page.evaluate("""() => {
            const dna=Mol.duplex({seq:"ATGC".repeat(5)});
            const p=dna.phosphates[0], q=dna.phosphates[1];
            const counts=dna.children.map(m=>m.count);
            const result={
              right:p.slice(2).every((c,i)=>p[i+1].clone().sub(p[i]).cross(c.clone().sub(p[i+1])).x>0),
              dimensions:p.every((a,i)=>Math.abs(Math.hypot(a.y,a.z)-1)<1e-6 &&
                Math.abs(a.y*q[i].y+a.z*q[i].z-Math.cos(5*Math.PI/6))<1e-6 &&
                (!i || Math.abs(a.x-p[i-1].x-.34)<1e-6) &&
                Math.abs(a.y-Math.cos((i-9.5)*2*Math.PI/10.5))<1e-6),
              bonds:[...dna.bonds],counts,ends:dna.ends().map(e=>e.text)
            };
            result.split=dna.unzip(1).bonds.every(v=>v===0);
            Mol.destroy(dna);
            return result;
        }""")
        assert stats["right"] and stats["dimensions"] and stats["split"], stats
        assert stats["ends"] == ["5′", "3′", "3′", "5′"], stats
        assert stats["bonds"] == [2, 2, 3, 3] * 5 and stats["counts"] == [40,40,40,88], stats
        browser.close()
        assert not errors, errors
    print("OK: Three.js, fallback, etiketler, B-DNA, H-bağları, 19 slayt ve S1 metni.")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        verify_mol(playwright)
