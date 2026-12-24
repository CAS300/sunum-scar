(() => {
  const P=Paper.PAL;
  // Keep the existing diagram available as the non-WebGL fallback.
  Mol.alleles=(view,ctx,stage,p)=>{
    const {begin,dna,put,paint,line,tag}=view;
    const second=stage>=6;
    const grow=Mol.interval(stage>6?1:p,.08,.88);
    begin(ctx);
    for(let i=0;i<2;i++) {
      const mismatch=!second && i===0;
      const insertion=second && i===0;
      const y=94+i*108;
      // Reuse the schematic Sanger fragment. Both alleles share the
      // primer site, apart from the single mismatch in the first example.
      const seq="GTTTCGCTCCAG"+(insertion?"GCATACCG":"")+"TGCATGCTAGCTAGGGAGCGAAAC";
      const n=seq.length, start=n-20;
      const end=mismatch?start:Math.round((1-grow)*start);
      const x=220, scale=21;
      const dnaRow=dna("allele"+i+second,n,x,y,scale,
        {seq,flat:true,mismatch:mismatch?[start]:[]});
      dnaRow.pose({paired:j=>j>=end,
        backbone:(j,b)=>b?(j>=start?P.sage:P.sagePale):(i?P.terracotta:P.dustyBlue),
        from:12,to:insertion?20:12,edge:P.mustard});
      tag(i?"B":"A",32,y);
      if(mismatch) {
        const site=x+(start-(n-1)/2)*.34*scale;
        line(site-12,y-12,site+12,y+12,P.terraLight,5);
        line(site+12,y-12,site-12,y+12,P.terraLight,5);
        tag("Bant yok",529,y,P.terraPale,24);
      } else {
        if(grow<1) put("hand"+i,Mol.polymerase,x+(end-(n-1)/2)*.34*scale,y,25,0,30);
        const w=insertion?144:101;
        // Short products travel further from the wells.
        const band=second?(insertion?100:191):y;
        line(529-w*grow/2,band,529+w*grow/2,band,second?(insertion?P.dustyBlue:P.terracotta):P.mustard,14);
        if(second && grow>.75)
          tag(insertion?"Üst bant (uzun)":"Alt bant (kısa)",529,band-32,insertion?P.bluePale:P.sagePale,24);
      }
    }
    tag(second?"Ara bölgede boy farkı → iki bant":"Primer bölgesi farkı → var / yok",329,26,
        second?P.sagePale:P.mustardPale,24);
    line(402,54,402,246,P.inkSoft,2);
    paint(p,null,true);
    if(!ctx.__batchGrain) {
      ctx.globalCompositeOperation="source-atop";
      ctx.fillStyle=Paper.getPatterns(ctx).light;
      ctx.fillRect(0,0,658,260);
      ctx.globalCompositeOperation="source-over";
    }
  };
})();
