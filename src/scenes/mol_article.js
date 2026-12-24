(() => {
  const P=Paper.PAL, ramp=Mol.interval;
  Mol.article=(v,ctx,stage,p)=>{
    const {begin,put,dna,label,tag,line,after,bracket,paint}=v;
    begin(ctx,96,10);
    const t=Math.min(5,stage-1+p);
    const iris=ramp(t,0,.24)*(stage===6?1-ramp(p,0,.36):1);
    if(t<=2.12 || t>4.17) {
      const heat=t>4, progress=heat?ramp(t,4.2,5):ramp(t,1,2);
      const appear=heat?ramp(t,4.17,4.36):ramp(t,.09,.4);
      const fall=ramp(t,.25,1);
      for(const s of [-1,1]) {
        const x=330+s*121;
        put("tube"+s,Mol.tube,x,317,96*appear);
        tag(s<0?"♀":"♂",x,135,s<0?P.terraPale:P.bluePale,34);
        if(!heat && t<=1) {
          for(let i=0;i<21;i++){
            const u=ramp(fall,i*.021,.57+i*.021);
            const a=x+(i%7-3)*16, b=196+Math.floor(i/7)*19+u*149;
            if(u<1) after(c=>{
              c.fillStyle=P.sagePale;c.beginPath();c.arc(a,b,6,0,Math.PI*2);c.fill();
              Paper.drawLeader(c,a,b,a+6*Math.sin(i),b+19,P.cream);
            });
          }
        }
        for(let i=0;i<4;i++) {
          const k=(heat?1:fall)*(1-.45*progress);
          dna("pool"+s+i,13,x,252+i*29-43*progress,31*k, {colors:()=>P.inkSoft},.6*Math.cos(i*2)*s);
        }
        if(t>1) {
          for(let i=0;i<5;i++) {
            const u=ramp(progress,.04*i,.6+.04*i);
            if(!heat && u<1)
              put("rain"+s+i,()=>Mol.primer(10,P.mustard),x+40*Math.sin(i),180+u*115,16,.3*i,162);
          }
          for(const k of [-1,1]) {
            const y=342-k*16;
            const active=s>0 && progress>.57;
            const count=heat?(k>0?21:20):10;
            const bases=heat?50:30;
            dna("pair"+s+k+active+heat,bases,x,y,heat?8:14,{flat:true,
              paired:i=>active && i>=bases-count,
              colors:(i,b)=>b?(heat?P.sage:P.mustard):(s>0?P.terracotta:P.bluePale)
            },k>0?0:Math.PI,125);
            if(!active && (heat || s>0)) {
              const away=s<0?ramp(progress,.48,.94):0;
              const jolt=4*Math.sin(60*progress)*progress;
              put("approach"+s+k+heat,()=>Mol.primer(count,heat?P.sage:P.mustard),
                x+48*k+away*k*104,y+80*(progress-.57)+jolt,13*(1-away),k>0?Math.PI:0,165);
            }
          }
          if(s>0 && progress>.57) {
            if(heat) {
              for(let i=0;i<3;i++) dna("copy"+i,14,x,384+i*25,11*ramp(progress,.58+i*.1,.8+i*.1));
            }
            bracket(x-54,480,x+54,heat?"186 bp":"294 bp");
          }
        }
      }
      if(t>1) {
        tag(heat?"SCAR · ALAMERI F/R":"RAPD · OPC-06",330,83,heat?P.sagePale:P.mustardPale);
        tag(heat?"55 °C":"36 °C",330,567,heat?P.sagePale:P.mustardPale);
      }
    } else if(t<3.1) {
      const insert=ramp(t,2.12,2.4), enter=ramp(t,2.4,2.68), read=ramp(t,2.66,3);
      const size=69-40*enter;
      const x=330-105*enter;
      put("plasmid",()=>Mol.plasmid(1.15),x,302,size,0,124);
      dna("insert",10,x,302-1.72*size-(1-insert)*90,size*.7,{colors:i=>i<2||i>7?P.mustard:undefined},0,135);
      put("cell",Mol.ecoli,337,302,121*enter);
      if(read>0) {
        for(let i=0;i<4;i++) {
          const a=176+i*102;
          if(read>i*.2) tag(Mol.motif[i],a+80*(1-read),429,P.cream);
        }
        tag("GenBank'ta benzeri yok",330,499,P.cream);
      }
    } else {
      const split=ramp(t,3.1,3.48), dock=ramp(t,3.49,3.92);
      const top=Mol.motif.repeat(6);
      const bottom=Array.from(top,b=>"TGCA"["ACGT".indexOf(b)]).reverse().join("");
      // Each row uses its own template and paired bases, as on the PCR slide.
      // Reversing the lower row puts both 3′ ends inside the product.
      for(const side of [1,-1]) {
        const y=326-side*87*split, len=side===1?21:20;
        const end=55, start=end-len;
        const row=dna("template"+side,60,330,y,25,
          {seq:side===1?top:bottom,flat:true},side===1?0:Math.PI);
        row.pose({paired:i=>i>=start && i<end && dock>0,
          open:(1-dock)*.68,range:[start,end],strength:dock,
          backbone:(i,b)=>b?P.sage:side===1?P.terracotta:P.dustyBlue});
        if(dock>.15) {
          const inner=330+side*(start-29.5)*8.5;
          const outer=330+side*(end-1-29.5)*8.5;
          tag("3′",inner,y+side*64);
          tag("5′",outer,y+side*64);
          tag(side===1?"ALAMERI R":"ALAMERI F",330+side*123,y-side*73,P.sagePale);
          after(c=>Paper.drawArrow(c,inner-side*8,y+side*25,inner-side*65,y+side*25,P.sagePale,5));
        }
      }
      bracket(122,511,538,"186 bp");
    }
    paint(p,iris);
  };
})();
