(() => {
  const P=Paper.PAL, ramp=Mol.interval;
  Mol.pcr=(v,ctx,st,p)=>{
    const {begin,put,dna,label,tag,line,paint}=v;
    begin(ctx,551,10);
    const u=st===0?p:1, dock=st===1?ramp(p,.09,.7):Number(st>1);
    const grow=st===2?ramp(p,.08,1):Number(st>2);
    const split=ramp(u,.19,1);
    if(st===0) {
      dna("duplex",60,281,370,23).pose({from:9,to:51,strength:1-ramp(u,0,.19),
        untwist:split,open:6.5*split});
      tag("5′",52,135);
      tag("3′",509,135);
      tag("3′",52,605);
      tag("5′",509,605);
    } else if(st<=2) {
      for(const side of [1,-1]) {
        const y=370-side*174, a=side===1?0:Math.PI;

        const n=60, k=23;
        const offset=Math.floor(30*grow);
        const start=30-offset;
        const m=dna("template"+side,n,281,y+side*k,k,{flat:true},a);
        m.pose({backbone:(i,b)=>b?(i>=30?P.sage:P.sagePale):(side===1?P.terracotta:P.dustyBlue),paired:i=>dock===1 && i>=start && i<50});
        const center=281-side*5*.34*k;
        const len=20+offset;
        const strand=put("bound"+side,()=>Mol.primer(50,P.sage,
          Array.from(m.seq.slice(0,50),b=>"TGCA"["ACGT".indexOf(b)]).reverse().join("")),
          center,y+side*(k+120*(1-dock)),dock===1?0:k,a+Math.PI,23);
        strand.pose({backbone:j=>j<20?P.sage:P.sagePale,length:len});
        if(st===1 && p>.15 && p<.92)
          put("loose"+side,()=>Mol.primer(20,P.sage),281-side*123+6*Math.sin(p*72),
            y+side*(k+115*ramp(p,.51,.92)),k*(1-ramp(p,.8,.92)),a+Math.PI);
        const x=281+side*(start-29.5)*.34*k;
        tag("5′",281-side*227,y-65*side);
        tag("3′",x,y+side*114);
        if(st===2) {
          const step=30*grow%1;
          put("hand"+side,Mol.polymerase,x+side*13,y+side*22,41,a,37);
          const base="TGCA"["ACGT".indexOf(m.seq[Math.max(0,start-1)])];
          put("dNTP"+side+base,()=>Mol.dNTP(base),x+side*(58+52*(1-step)),y+side*69,53,a+Math.PI,55);
          put("ppi"+side,Mol.pyrophosphate,x+side*(126+step*30),y+side*(129+step*38),70,a-.44);
        }
      }
      if(st===1) label("SCAR primeri",359,242,0,-139,P.sagePale);
      else {
        label("DNA polimeraz",69,206,145,-135);
        label("dNTP",159,265,122,98,P.mustardPale);
        label("Yeni iplik",271,498,0,164,P.sagePale);
      }
    } else {
      const cycle=st===4?5:Math.min(5,Math.floor(p*6));
      const count=2**cycle;
      const exact=cycle>=3?count-2*cycle:0;
      tag("Üstel Çoğalma · 2ⁿ",281,65,P.bluePale);
      tag(String(count),281,138,P.mustard,36);
      for(let i=0;i<count;i++) {
        const full=i<exact;
        const x=281+((i%4)-1.5)*114,y=217+Math.floor(i/4)*50;
        const unit=dna("stack"+i+full,full?12:16,x,y,18,
          {colors:()=>full?P.terracotta:P.inkSoft});
        unit.children.forEach(o=>{o.material.transparent=true;o.material.opacity=full?1:.38;});
        if(full) line(x-41,y+21,x+41,y+21,P.terracotta,3);
      }
      tag("milyarlarca kopya",281,670,P.sagePale,30);
    }
    paint(p,null,true);
  };

  Mol.temperature=(v,ctx,p)=>{
    const {begin,put,dna,label,tag,line,paint}=v;
    begin(ctx,94,42);
    const u=ramp(p,.28,.91), off=ramp(u,.56,1);
    line(310,152,310,465,P.inkSoft);
    for(const s of [-1,1]) {
      const x=310+129*s, k=33;
      const count=s<0?10:10+Math.round(10*ramp(p,0,.31));
      const jiggle=Math.sin(p*83)*u*(1-p)*17;
      const template=dna("bind"+s,20,x,293,k,{flat:true});
      template.pose({length:20,paired:i=>i>=20-count && (s>0 || i>=10+Math.ceil(10*off)),
        backbone:(i,b)=>b?(i<10?P.sage:P.mustard):P.dustyBlue});
      if(s<0 && off>0)
        put("short",()=>Mol.primer(10),x+55-66*off+jiggle,293+120*off,33*(1-.32*off),Math.PI-.38*off,45);
      tag(s<0?"RAPD · 10 nt":"SCAR · 20-mer",x,193,s<0?P.mustard:P.sagePale);
    }
    tag(u<.5?"RAPD · 36 °C":"SCAR · 55 °C",310,509,P.terraPale,32);
    paint(p,ramp(p,0,.21));
  };
})();

