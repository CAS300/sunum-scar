(() => {
  const P=Paper.PAL, ramp=Mol.interval;
  Mol.rapd=(v,ctx,stage,p)=>{
    const {begin,put,dna,label,tag,line,after,paint}=v;
    const t=stage ? stage-1+p : 0;
    begin(ctx);
    if(t<1.45) {
      const focus=ramp(t,0,.37), unwind=ramp(t,.45,1);
      if(t<.43) {
        const k=121+410*focus;
        put("cell",Mol.plantCell,731-728*focus,390-83*focus,k);
        if(t<.23) {
          after(c=>{
            c.strokeStyle=P.sagePale;c.lineWidth=8;
            c.beginPath(); c.moveTo(73,678);c.quadraticCurveTo(190,398,360,140);c.stroke();
            for(let i=0;i<13;i++) for(const s of [-1,1]) {
              const x=102+19*i,y=613-37*i;
              c.fillStyle=i%2 ? P.sage : P.sageDk;
              c.beginPath();c.moveTo(x,y);
              c.quadraticCurveTo(x+s*80,y-18,x+s*108,y-132);
              c.quadraticCurveTo(x+s*60,y-72,x,y);c.fill();
            }
            Paper.drawLeader(c,440,357,250,367,P.cream);
          });
          tag("Yaprak hücresi",696,116,P.sagePale);
          label("Çekirdek",893,414,34,244,P.terraPale);
        }
      }
      if(t>.21 && t<.94) {
        const u=ramp(t,.21,.52)*(1-ramp(t,.65,.94));
        for(let i=0;i<5;i++) {
          put("spool"+i,Mol.nucleosome,570+(i-2)*206*u,395+72*Math.sin(i*2),74*u,.4*Math.cos(i),660);
        }
        tag("Kromatin",570,152,P.mustardPale);
      }
      if(t>.45) {
        const split=ramp(t,1.13,1.45);
        dna("genome",23,570,405,125*unwind*(1-.76*split),{},.12*(1-split))
          .pose({phase:unwind,strength:1-ramp(t,1,1.13),untwist:split,open:3*split});
        if(t>.8) tag("Genom DNA'sı",570,125);
      }
    } else if(t<4.25) {
      const bind=ramp(t,1.45,2), slide=ramp(t,2,2.38);
      const shift=ramp(t,3,3.46), lift=Math.sin(Math.PI*shift);
      const finish=ramp(t,4,4.25);
      const mid=240-44*slide-350*finish;
      const starts=[0,14,27,40,54,67,81];
      const jumps=[0,2,-2,0,2,0,-2];
      for (const side of [1,-1]) {
        const y=mid-side*61;
        const angle=side===1?0:Math.PI;
        const row=dna("row"+side,91,570,y,34,{flat:true,single:true,
          colors:()=>side===1?P.terracotta:P.dustyBlue},angle);
        for(let j=0;j<7;j++) {
          const bad=(j+(side===1?0:1))%2===0;
          const loose=bad && jumps[j]!==0;
          const site=starts[j]+(loose?shift*jumps[j]:0);
          const x=570+side*(site-40.5)*11.56;
          const fall=ramp(bind,.04*j,.7+.04*j);
          const drop=(1-fall)*135+(loose?lift*68:0);
          const prim=dna("short"+side+j,10,x,y+side*drop,34*fall,{flat:true,
            mismatch:bad?[5]:[],colors:(i,s)=>s?P.mustard:side===1?P.terracotta:P.dustyBlue},angle,1);
          prim.pose({strength:drop>2?0:1});
          // The moving primer is single stranded until it meets the template.
          if(drop>2) prim.visible=false;
          if(drop>2) put("rain"+side+j,()=>Mol.primer(10),x,y+side*drop,34,angle+Math.PI,4);
        }
        row.visible=true;
      }
      tag("~35 °C",570,49-350*finish,P.mustard);
      line(664,49-350*finish,822,49-350*finish,P.cream,17);
      line(664,49-350*finish,760+lift*49,49-350*finish,P.terracotta,11);
      after(c=>{c.fillStyle=P.terracotta;c.beginPath();c.arc(664,49-350*finish,15,0,Math.PI*2);c.fill();});
      if(t<2.3) {
        const u=bind*(1-ramp(t,2,2.3));
        dna("mismatch",10,570,539,126*u,{flat:true,mismatch:[5],colors:(i,s)=>s?P.mustard:P.terracotta});
        if(u>.75) {
          label("Uyumsuz baz",590,539,350,0,P.terraPale);
          label("RAPD primeri",481,665,-178,76,P.mustard);
          for (const side of [-1,1]) {
            tag(side<0?"5′":"3′",570+side*243,387);
            tag(side<0?"3′":"5′",570+side*243,690);
          }
        }
      }
      for(let run=0;run<2;run++) {
        const a=t-2-run;
        if(a<=0) continue;
        const x=299+run*542, top=371+500*finish;
        const grow=ramp(a,run ? .45 : .34,.75);
        const products=run?[.15,.39,.59,.68]:[.15,.3,.59,.74];
        if(grow>0) {
          tag("Aynı örnek · Koşu "+(run+1),x,top,P.bluePale);
          for(let j=0;j<4;j++) {
            const y=top+66+products[j]*316;
            const from=95+263*j, len=17-j*2;
            const travel=ramp(a,.68+j*.025,.91+j*.025);
            if(grow<1) {
              line(from,mid,from+grow*159,mid,P.sagePale,9);
              put("enzyme"+j,Mol.polymerase,from+grow*159,mid,24,0,40);
            }
            if(travel<1) dna("product"+j,len,from+80+(x-from-80)*travel,mid+travel*(y-mid),29*grow);
            if(travel>.9) line(x-112,y,x+112,y,P.mustard,14);
          }
          if(run && a>.9) tag("≠",570,568+500*finish,P.terraPale,42);
        }
      }
    } else {
      const progress=ramp(t,4.25,5);
      for(const s of [-1,1]) {
        const x=570+s*272;
        dna("allele"+s,18,x,248,69,{flat:true,mismatch:s>0?[8]:[],
          paired:i=>i>=8,colors:(i,b)=>b?P.mustard:P.dustyBlue});
        tag("3′",x-12,375);
        if(s>0) label("Uyumsuz baz",x-12,248,0,-156,P.terraPale);
        else {
          line(x-20,317,x-201*progress,317,P.sagePale,14);
          dna("result",18,x,505,44*progress);
          if(progress>.6) tag("Ürün",x,595,P.sagePale);
        }
        line(x-110,653,x+110,653,s<0?P.mustard:P.inkSoft,s<0?14:3);
      }
      tag("Bant var / yok → dominant (heterozigot ayrılamaz)",570,752,P.mustardPale);
    }
    paint(p,null,stage>0);
  };
})();

