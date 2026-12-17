(() => {
  const P=Paper.PAL, ramp=Mol.interval;


  function matrix(v,opacity) {
    const net=v.put("mesh",()=>Mol.agarose(532),310,310,67,0,-96);
    for(const strand of net.children) {
      strand.material.transparent=true;
      strand.material.opacity=.24*opacity;
    }
  }
  function electrophoresis(v,p,compare) {
    const u=ramp(p,.16,.82), stain=ramp(p,.78,1);
    matrix(v,1);
    if(compare) {
      v.tag("RAPD",204,119,P.mustard);
      v.tag("SCAR",416,119,P.sagePale);
      v.line(310,152,310,481,P.creamDeep,2);
    } else {
      v.tag("Agaroz ağı",310,100);
      v.tag("−",119,216,P.bluePale,32);
      v.tag("+",119,421,P.terraPale,32);
      v.after(c=>Paper.drawArrow(c,119,250,119,385,P.cream,4,true));
    }
    for(let i=0;i<6;i++) {
      const scar=compare && i>=3;
      const row=scar ? 1 : i%3;
      const n=17-row*4;
      const x=(compare ? (scar?414:207) : 328)+
        (compare ? (scar?(i-4)*52:0) : i<3?-61:61)+Math.sin(p*17+i)*16*(1-u);
      const y=174+(63+row*111)*u;
      const piece=v.dna("run"+i,n,x,y,compare?13:21,{},.27*Math.cos(p*23+i)*(1-u));
      piece.rotation.x=1.2*u;
      if(scar && stain>0) {
        v.after(c=>{
          c.fillStyle=P.terraLight;
          for(let j=-1;j<=1;j++) {
            c.beginPath(); c.arc(x+j*14,y-(1-stain)*92,5,0,Math.PI*2);c.fill();
          }
        });
      }
    }
    if(compare) {
      if(stain>0) {
        v.line(414-83*stain,369,414+83*stain,369,P.terracotta,12);
        v.label("Boya",424,369,-6,74,P.terraPale);
      }
    } else if(u>.65) {
      v.after(c=>{
        c.strokeStyle=P.terracotta;c.lineWidth=9;
        c.beginPath();c.ellipse(328,348,139,41,0,0,Math.PI*2);c.stroke();
      });
    }
  }

  function purify(v,p) {
    const clear=ramp(p,.2,.74);
    matrix(v,1-clear);
    v.put("tube",Mol.tube,310,304,125*clear);
    for(let j=0;j<5;j++) {
      const x=310+114*Math.sin(j*5)*(1-clear);
      const y=198+j*53+Math.cos(j*7)*65*(1-clear);
      v.dna("sample"+j,16,x,y,20,{},(1-clear)*Math.sin(j*3),135);
    }
    if(clear<.7) v.tag("Agaroz ağı",310,115);
    else v.tag("Ürün",310,521,P.sagePale);
  }

  function ligation(v,p) {
    const open=ramp(p,.13,.38), slide=ramp(p,.34,.76), seal=ramp(p,.72,1);
    // Opening angle is sampled into a bounded set of reusable ring meshes.
    const index=Math.round(open*10);
    v.put("ring"+index,()=>Mol.plasmid(1.24*index/10),310,346,92,0,-8);
    v.dna("insert",10,310,41+142*slide,65*open,
      {colors:i=>i<2||i>=8?P.mustard:undefined},0,10);
    for(const s of [-1,1]) {
      const x=310+s*(142-36*seal);
      v.put("clip"+s,Mol.ligase,x,133+61*seal,57*slide,.4*s,80);
      if(seal>.5) for(let j=0;j<3;j++) v.line(x-9,192+j*8,x+9,188+j*8,P.cream,3);
    }
    v.label("Plazmid",331,525,-21,-98);
    v.label("lacZ",157,243,86,76,P.bluePale);
    if(slide>.6) v.label("Ligaz",447-31*seal,161+31*seal,28,100,P.mustard);
  }

  function divide(v,p) {
    const enter=ramp(p,.12,.36);
    const first=ramp(p,.35,.62), second=ramp(p,.62,.89);
    for(let i=0;i<4;i++) {
      const x=293-76*enter+(i%2?1:-1)*84*second;
      const y=319+(i<2?-1:1)*92*first;
      const scale=101-36*first-25*second;
      const visible=(i<2 || first>0) && (!(i%2) || second>0);
      if(!visible) continue;
      const cell=v.put("cell"+i,Mol.ecoli,x,y,scale,-.31);
      cell.children[0].material.opacity=.6-.31*Math.sin(enter*Math.PI);
      v.put("vector"+i,()=>Mol.plasmid(),x-168*(1-enter),y-122*(1-enter),scale*.27,-.32,110);
    }
    v.tag("E. coli",276,115,P.sagePale);
    if(second>.5) {
      for(const j of [0,1]) {
        const y=243+j*125;
        v.after(c=>Paper.drawShape(c,g=>{
          g.beginPath();g.arc(476,y,35,0,Math.PI*2);
        },{fill:j?P.dustyBlue:P.cardstock,shadow:.5}));
        v.put("example"+j,()=>Mol.plasmid(j?0:1.2),395,y,16);
        if(!j) v.line(376,217,414,217,P.mustard,8);
        v.after(c=>Paper.drawArrow(c,426,y,444,y,P.cream,3));
      }
      v.tag("lacZ",445,440,P.bluePale);
    }
  }

  function sanger(v,p,seq) {
    const u=ramp(p,.13,.57), read=ramp(p,.56,1);
    const n=4+Math.floor(9*u), x=158+(n-1)*23.8;
    const template=v.dna("template",14,309,216,70,
      {seq:Array.from(seq.slice(0,14),c=>"TGCA"["ACGT".indexOf(c)]).reverse().join(""),flat:true},Math.PI);
    template.pose({paired:i=>i>=14-n,backbone:(i,s)=>s?(i>9?P.sage:P.sagePale):P.dustyBlue});
    v.put("enzyme",Mol.polymerase,x,188,43,Math.PI,12);
    const terminal=u>.94;
    const b=seq[n];
    v.put("incoming"+b+terminal,()=>terminal?Mol.ddNTP(b):Mol.dNTP(b),x+30,151,57,0,79);
    v.label("DNA polimeraz",x,182,318-x,-85);
    v.tag(terminal?"ddNTP":"dNTP",318,292,P.mustardPale);
    v.tag("5′",141,293);
    v.tag("3′",Math.max(198,x),terminal?285:235);
    for(let j=0;j<4;j++) {
      const y=348+44*j;
      const k=8+3*j;
      const progress=ramp(read,j*.18,.44+j*.18);
      const right=160+220*progress;
      v.put("piece"+j,()=>Mol.primer(k,P.sagePale,seq),right-(k-1)*3.4,y+20,20,0,31);
      v.put("stop"+j,()=>Mol.ddNTP(seq[j]),right+9,y,46,0,58);
      if(progress>.94) v.tag(seq[j],453-j*14,y,P.cream,24);
    }
    v.line(368,322,368,487,P.cream,3);
  }

  Mol.benchLens=(v,ctx,code,p,seq)=>{
    const source={14:[283,431],23:[264,377],32:[190,259],34:[207,350],41:[301,322],75:[386,361]}[code];
    const iris=ramp(p,0,.16);
    Paper.drawLeader(ctx,619,246,...source,P.terraDk);
    v.begin(ctx,473,35);
    if(code===23) purify(v,p);
    if(code===14 || code===75) electrophoresis(v,p,code===75);
    if(code===32) ligation(v,p);
    if(code===34) divide(v,p);
    if(code===41) sanger(v,p,seq);
    v.paint(p,iris);
  };
})();
