"""Check every state in both rendering modes, including deterministic 2D fallback."""
from playwright.sync_api import sync_playwright
from check_text import DECK
from check_mol import check_boxes


def validate(pw, expected):
    for mode in ("three","paper"):
        browser=pw.chromium.launch(args=[] if mode=="three" else ["--disable-webgl"])
        page=browser.new_page(offline=True,viewport={"width":1366,"height":768})
        errors=[]
        page.on("console",lambda m: errors.append(m.text) if m.type=="error" else None)
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(DECK.as_uri()+"?static=1")
        route=[]
        molecular=[]
        for i in range(19):
            page.evaluate("i=>__deck.go('S'+i)",i)
            bounds=page.evaluate("__deck.state()")
            first=bounds["firstStep"]
            for step in range(first,bounds["lastStep"]+1):
                if step>first:
                    page.keyboard.press("ArrowRight")
                n=step-first
                assert not errors,(i,n,errors)
                assert page.evaluate("__deck.state().step")==step
                data=page.evaluate("""() => {
                  const slide=document.querySelector('section.slide.is-active');
                  const canvas=[...slide.querySelectorAll('canvas')].filter(el=>el.getBoundingClientRect().width);
                  return canvas.map(el=>{
                    const {width:w,height:h}=el;
                    const ctx=el.getContext('2d');
                    const pixels=ctx.getImageData(0,0,w,h).data;
                    return {w,h,mode:el.dataset.render,
                      filled:pixels.some((c,i)=>i%4===3 && c>128),
                      lens:el.dataset.lens,labels:window.__molLabels || []};
                  });
                }""")
                route.append((i,n))
                if n in expected.get(i,()):
                    assert any(c.get("mode")==mode and c["filled"] for c in data),(mode,i,n,data)
                    molecular.append((i,n))
                    for c in data:
                        if c.get("mode")=="three":
                            check_boxes(c["labels"],c["w"],c["h"])
                if i==16 and n>=6:
                    assert not any(c.get("lens") for c in data)
                    assert page.locator(".s16-result-list").get_attribute("data-step")=="9"
                    assert page.locator(".s16-scene-box canvas").get_attribute("height")=="438"
        assert len(molecular)==sum(map(len,expected.values())),molecular
        print(mode,len(route),"durum",len(molecular),"molekül karesi",len(errors),"hata")
        browser.close()


STAGES={1:range(5),3:range(6),5:[4],6:[3],7:[2,4],8:[1],9:[5],10:range(5),11:[5],12:[5,6,7],16:range(1,6)}

if __name__=="__main__":
    with sync_playwright() as pw:
        validate(pw,STAGES)
