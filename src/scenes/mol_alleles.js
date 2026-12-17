(() => {
  const P=Paper.PAL;
  // Keep the existing diagram available as the non-WebGL fallback.
  Mol.alleles=(view,ctx,stage,p)=>{
    const {begin,dna,put,paint,line,tag}=view;
    const second=stage>=6;
    const grow=Mol.interval(stage>6?1:p,.08,.88);
    begin(ctx);
    for(let i=0;i<2;i++) {
      const mismatch=!second && i===1;
      const insertion=second && i===1;
      const y=83+i*122;
      const n=insertion?32:24;
      const end=14-(mismatch?0:Math.round(grow*14));
      const x=207;
      const scale=31;
      const dnaRow=dna("allele"+i+second,n,x,y,scale,
        {flat:true,mismatch:mismatch?[14]:[]});
      dnaRow.pose({paired:j=>j>=end,
        backbone:(j,b)=>b?(j>=14?P.sage:P.sagePale):(i?P.dustyBlue:P.terracotta),
        loop:insertion?1:0});
      tag(i?"B":"A",35,y);
      if(mismatch) {
        line(226,y-12,249,y+12,P.terraLight,5);
        line(249,y-12,226,y+12,P.terraLight,5);
      } else {
        if(grow<1) put("hand"+i,Mol.polymerase,x+(end-(n-1)/2)*10.54,y,25,0,30);
        const w=insertion?144:101;
        // Short products travel further from the wells.
        const band=second?(insertion?100:191):y;
        line(529-w*grow/2,band,529+w*grow/2,band,insertion?P.dustyBlue:P.sagePale,14);
        if(second && grow>.75)
          tag(insertion?"Üst bant (uzun)":"Alt bant (kısa)",529,band-32,insertion?P.bluePale:P.sagePale,24);
      }
    }
    tag(second?"Ara bölgede boy farkı → iki bant":"Primer bölgesi farkı → var / yok",329,26,
        second?P.sagePale:P.mustardPale,24);
    line(402,54,402,246,P.inkSoft,2);
    paint(p);
    if(!ctx.__batchGrain) {
      ctx.globalCompositeOperation="source-atop";
      ctx.fillStyle=Paper.getPatterns(ctx).light;
      ctx.fillRect(0,0,658,260);
      ctx.globalCompositeOperation="source-over";
    }
  };
})();
