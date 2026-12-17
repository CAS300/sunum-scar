"""Render the live molecular stages, including navigation and lens boundaries."""
import sys
from playwright.sync_api import sync_playwright
from check_text import DECK, ROOT
from check_mol import check_boxes

OUT = ROOT / ".hermes" / "shots_v3"


def capture(page, size, selected=None):
    folder = OUT / str(size)
    folder.mkdir(parents=True, exist_ok=True)
    page.goto(DECK.as_uri() + "?static=1")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    for i in range(19):
        if selected and i not in selected:
            continue
        page.evaluate("i=>__deck.go('S'+i)", i)
        bounds = page.evaluate("__deck.state()")
        for step in range(bounds["firstStep"],bounds["lastStep"]+1):
            if step != bounds["firstStep"]:
                page.keyboard.press("ArrowRight")
            assert not errors, (i, step, errors)
            data = page.evaluate("""()=>{
              const el=document.querySelector('.slide.is-active canvas[data-render=three]');
              if(!el) return null;
              const lens=JSON.parse(el.dataset.lens || 'null');
              const hits=[];
              if(lens) {
                const r=el.getBoundingClientRect(), sx=r.width/el.width, sy=r.height/el.height;
                const left=r.left+lens.x*sx,top=r.top+lens.y*sy;
                for(const box of document.querySelectorAll('.is-active .bench-info,.is-active .bench-ribbon')) {
                  const a=box.getBoundingClientRect();
                  if(a.left<left+lens.w*sx && a.right>left && a.top<top+lens.h*sy && a.bottom>top)
                    hits.push(box.className);
                }
              }
              return [el.width,el.height,window.__molLabels,hits];
            }""")
            if not data:
                continue
            w,h,labels,hits = data
            assert not hits, (i,step,hits)
            check_boxes(labels,w,h)
            name = f"S{i:02}-{step-bounds['firstStep']:02}"
            print(name, len(labels), flush=True)
            page.screenshot(path=folder / (name+".png"))
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-gpu", "--use-angle=d3d11"] if sys.platform=="win32" else [])
        for w,h in ((1920,1080),(1366,768)):
            page = browser.new_page(offline=True,viewport={"width":w,"height":h})
            capture(page,w,list(map(int,sys.argv[1:])))
            page.close()
        browser.close()
