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
    } else if(t<=3) {
      const insert=ramp(t,2.12,2.4), enter=ramp(t,2.4,2.68), read=ramp(t,2.66,3);
      const size=69-40*enter;
      const x=330-105*enter;
      put("plasmid",()=>Mol.plasmid(1.15),x,302,size,0,124);
      dna("insert",10,x,302-1.72*size-(1-insert)*90,size*.7,{colors:i=>i<2||i>7?P.mustard:undefined},0,135);
      put("cell",Mol.ecoli,337,302,121*enter);
      if(read>0) {
        for(let i=0;i<4;i++) {
          const a=176+i*102;
          if(read>i*.2) tag(Mol.motif[i],a+80*(1-read),463,P.cream);
        }
        tag("GenBank'ta benzeri yok",330,531,P.cream);
      }
    } else {
      const split=ramp(t,3.04,3.34), dock=ramp(t,3.32,3.55);
      const grow=ramp(t,3.55,3.87), product=ramp(t,3.87,4);
      const top=Mol.motif.repeat(6);
      const bottom=Array.from(top,b=>"TGCA"["ACGT".indexOf(b)]).reverse().join("");
      tag("SCAR · ALAMERI F/R",330,83,P.sagePale);
      // The two templates start in register. Both primers extend toward
      // decreasing local indices, with the lower template rotated by 180°.
      for(const side of [1,-1]) {
        const y=326-side*94*split, len=side===1?21:20;
        const end=55, start=end-len;
        const seq=side===1?top:bottom, angle=side===1?0:Math.PI;
        const x=i=>330+side*(i-29.5)*8.5;
        const tip=start-(start-5)*grow;
        const row=dna("template"+side,60,330,y,25,{seq,flat:true},angle);
        row.pose({paired:i=>dock===1 && i>=Math.round(tip) && i<end,
          backbone:(i,b)=>b?(i>=start?P.sage:P.sagePale):side===1?P.terracotta:P.dustyBlue});
        if(dock>0 && dock<1) {
          put("primer"+side,()=>Mol.primer(len,P.sage,
            Array.from(seq.slice(start,end),b=>"TGCA"["ACGT".indexOf(b)]).reverse().join("")),
            x((start+end-1)/2),y+side*56*(1-dock),25*ramp(t,3.32,3.4),angle+Math.PI);
        }
        if(dock>0) {
          tag(side===1?"ALAMERI R":"ALAMERI F",330+side*123,y-side*73,P.sagePale);
        }
        if(dock===1) {
          const inner=x(tip), level=y+side*62;
          tag("3′",inner,level);
          tag("5′",x(end-1),level);
          after(c=>Paper.drawArrow(c,inner+side*98,level,inner+side*34,level,P.sagePale,5));
        }
      }
      if(product>0) {
        dna("product",50,330,326,11*product,{seq:top.slice(5,55)});
        bracket(330-208*product,525,330+208*product,"186 bp");
      }
    }
    paint(p,iris);
  };
})();
