"""Render five review stills with the bundled kit, without changing the deck."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from check_text import DECK, ROOT
from check_mol import check_boxes

out = ROOT / ".hermes" / "storyboard_m"
out.mkdir(parents=True, exist_ok=True)
pose = Path(__file__).with_suffix(".js").read_text(encoding="utf8")
with sync_playwright() as pw:
    args = ["--enable-gpu", "--use-angle=d3d11"] if "--gpu" in sys.argv else []
    browser = pw.chromium.launch(args=args)
    page = browser.new_page(offline=True, viewport={"width":1920, "height":1080})
    page.on("pageerror", lambda err: print("ERROR", err))
    page.goto(DECK.as_uri() + "?static=1#S0")
    # Sample the actual cover timeline between the fourth and eighth copies.
    page.evaluate("""() => {
        const create=Paper.createStepRunner;
        Paper.createStepRunner=(canvas,draw,opts)=>{
            window.sampleCover=p=>{
                const ctx=canvas.getContext("2d");
                ctx.__batchGrain=true;
                draw(ctx,3,p);
                ctx.__batchGrain=false;
                ctx.save();
                ctx.globalCompositeOperation="source-atop";
                ctx.fillStyle=Paper.getPatterns(ctx).light;
                ctx.fillRect(0,0,canvas.width,canvas.height);
                ctx.restore();
            };
            Paper.createStepRunner=create;
            return create(canvas,draw,opts);
        };
    }""")
    for i in range(5):
        page.evaluate("i=>__deck.go('S1',i)", i)
        page.screenshot(path=out.parent / f"cover{i}.png")
    for idx,(slide,step) in enumerate([("S1",3),("S3",1),("S10",8),("S7",4),("S16",2)],1):
        page.evaluate("([id,st])=>__deck.go(id,st)",[slide,step])
        if idx==1:
            page.evaluate("sampleCover(.935)")
        else:
            result = page.evaluate(pose,slide)
            check_boxes(result["boxes"],result["w"],result["h"])
            print(slide,result["calls"],"calls")
        page.screenshot(path=out / f"{idx:02}.png")
    page.close()
    page = browser.new_page(offline=True, viewport={"width":1366,"height":768})
    page.goto(DECK.as_uri() + "#S1")
    print(page.evaluate("""() => {
      const gl=Mol.renderer().getContext();
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    }"""))
    for stage in range(1,5):
        print(stage,page.evaluate("""()=>new Promise(resolve=>{
          const times=[];
          function tick(t){
            times.push(t);
            if(times.length===1) __deck.next();
            if(window.__paperActive) requestAnimationFrame(tick);
            else resolve({fps:1000*(times.length-1)/(t-times[0]),
              worst:Math.max(...times.slice(1).map((v,i)=>v-times[i]))});
          }
          requestAnimationFrame(tick);
        })"""))
    browser.close()
