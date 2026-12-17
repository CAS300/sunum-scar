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
        put("tube"+s,Mol.tube,x,333,108*appear);
        tag(s<0?"♀":"♂",x,134,s<0?P.terraPale:P.bluePale,38);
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
          dna("pool"+s+i,13,x,259+i*29-55*progress,35*k, {colors:()=>P.inkSoft},.6*Math.cos(i*2)*s);
        }
        if(t>1) {
          for(let i=0;i<5;i++) {
            const u=ramp(progress,.04*i,.6+.04*i);
            if(!heat && u<1)
              put("rain"+s+i,()=>Mol.primer(10,P.mustard),x+40*Math.sin(i),180+u*115,16,.3*i,162);
          }
          for(const k of [-1,1]) {
            const y=373-k*16;
            const active=s>0 && progress>.57;
            const count=heat?20:10;
            dna("pair"+s+k+active+heat,heat?50:30,x,y,heat?9.5:16,{flat:true,
              paired:i=>active && i>=(heat?30:20),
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
            tag(heat?"ALAMERI F/R":"OPC-06",x,282,heat?P.sagePale:P.mustard);
            if(heat) {
              for(let i=0;i<3;i++) dna("copy"+i,14,x,409+i*23,12*ramp(progress,.58+i*.1,.8+i*.1));
              bracket(x-60,474,x+60,"186 bp");
            } else bracket(x-76,418,x+76,"294 bp");
          }
        }
      }
      if(heat) tag(progress<.6?"36 °C":"55 °C",250,542,P.sagePale);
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
          tag("×",a,496,P.terraPale,32);
          if(read>i*.2) tag(Mol.motif[i],a+80*(1-read),429,P.cream);
        }
      }
    } else {
      const u=ramp(t,3.1,3.9);
      dna("sequence",50,330,337,32,{flat:true,colors:i=>i<9||i>=41?P.inkSoft:P.terracotta});
      for(const s of [-1,1])
        put("inner"+s,()=>Mol.primer(s>0?21:20,P.sage),330+s*116,337-s*(49+(1-u)*95),17,
          s>0?Math.PI:0,54);
      tag("ALAMERI F/R",330,152,P.sagePale);
      bracket(158,453,502,"186 bp");
    }
    paint(p,iris);
  };
})();
