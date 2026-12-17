"""Time each molecular transition on the same warmed GPU used for presenting."""
import sys

from playwright.sync_api import sync_playwright

from check_text import DECK
from performance import frame_metrics

MEASURE = """async ([id,n])=>{
    const frame=()=>new Promise(requestAnimationFrame);
    const enter=()=>__deck.next();
    async function prepare(){
      if(n===0) __deck.go('S9',10);
      else {
        __deck.go(id);
        const first=__deck.state().firstStep;
        __deck.go(id,first+n-1);
      }
      while(window.__paperActive) await frame();
      await frame();
    }
    await prepare();
    enter();
    while(window.__paperActive) await frame();
    if (!document.querySelector('.slide.is-active canvas[data-render=three]')) return null;
    await prepare();
    const samples=[await frame()];
    enter();
    while(window.__paperActive) samples.push(await frame());
    return samples;
}"""


def main():
    with sync_playwright() as pw:
        args = ["--enable-gpu","--use-angle=d3d11"] if sys.platform=="win32" else []
        browser = pw.chromium.launch(args=args)
        page = browser.new_page(offline=True,viewport={"width":1366,"height":768})
        page.add_init_script("""(()=>{
          const original=HTMLCanvasElement.prototype.getContext;
          window.glContexts=new Set();
          HTMLCanvasElement.prototype.getContext=function(...args){
            const gl=original.apply(this,args);
            if(args[0]==='webgl2' && gl) glContexts.add(gl);
            return gl;
          };
        })()""")
        page.goto(DECK.as_uri())
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        passed=True
        # Each slide's local number is independent of the shared bench offset.
        for slide, numbers in [(1,range(1,5)), (3,range(1,6)), (5,[4]),(6,[3]),
                               (7,[2,4]),(8,[1]),(9,[5]),(10,range(4)),
                               (11,[5]),(12,[5,6]),(16,range(1,6))]:
            for n in numbers:
                if len(sys.argv)>1 and str(slide) not in sys.argv[1:]:
                    continue
                stamps=page.evaluate(MEASURE,[f"S{slide}",n])
                if not stamps:
                    raise AssertionError(f"S{slide}/{n} eksik")
                passed &= frame_metrics(f"S{slide}/{n}",stamps)
        contexts=page.evaluate("glContexts.size")
        print(f"WebGL2 = {contexts}, hatalar = {errors}")
        assert contexts==1 and not errors and passed
        browser.close()


if __name__ == "__main__":
    main()
