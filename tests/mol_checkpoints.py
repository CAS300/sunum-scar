"""Check the same models at intermediate points of the animated transitions."""

from playwright.sync_api import sync_playwright

from check_text import DECK


CHECK = """() => {
  const ctx=document.createElement('canvas').getContext('2d');
  ctx.canvas.width=1120;
  ctx.canvas.height=760;
  const v=Mol.view(562,740);
  const counts=[];
  const paint=Mol.paint;
  const poses=[];
  Mol.paint=(c,scene,camera,rect)=>{
    camera.userData.rect=rect;
    const strands=scene.children.filter(o=>o.visible && o.seq);
    poses.push(strands);
    counts.push([strands.length,strands.filter(s=>s.seq.length===12).length]);
  };
  try {
    for(let cycle=0;cycle<=5;cycle++) Mol.pcr(v,ctx,3,(cycle+.5)/6);
    const ends=[];
    for(const t of [0,.54,1]) {
      Mol.pcr(v,ctx,2,t);
      ends.push(poses.at(-1).filter(s=>s.seq.length===60)
        .map(s=>s.bonds.filter(Boolean).length));
    }
    Mol.pcr(v,ctx,0,.19);
    const intact=poses.at(-1)[0];
    const before=[intact.phosphates[0].length,intact.bonds.reduce((a,b)=>a+b,0)];
    const bad=Mol.duplex({seq:"AGCT",mismatch:[1]});
    const mismatch=[...bad.bonds];
    const d=Mol.dNTP("A"),dd=Mol.ddNTP("A"),pp=Mol.pyrophosphate();
    const parts=[d.phosphates.length,dd.phosphates.length,pp.children.length,
      dd.children.length-d.children.length];
    [bad,d,dd,pp].forEach(Mol.destroy);
    return {cycles:counts.slice(0,6),ends,before,mismatch,parts};
  } finally {
    Mol.paint=paint;
    v.destroy();
  }
}"""


def verify(page):
    page.goto(DECK.as_uri() + "?static=1#S1")
    result=page.evaluate(CHECK)
    assert result["cycles"]==[[1,0],[2,0],[4,0],[8,2],[16,8],[32,22]], result
    assert result["ends"]==[[20,20],[35,35],[50,50]], result
    assert result["before"]==[60,0], result
    assert result["mismatch"]==[2,0,3,2], result
    assert result["parts"]==[3,3,2,3], result
    print("PCR, uçlar, uyumsuzluk, fosfat ve kapak",result)


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        verify(browser.new_page(offline=True))
        browser.close()
