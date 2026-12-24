// Install once before navigating. Record the actual paper tags and well positions,
// including canvas-only text that DOM bounding boxes cannot measure.
() => {
  const boxes = new WeakMap();
  const proto = CanvasRenderingContext2D.prototype;
  const clear = proto.clearRect, text = proto.fillText;
  const rect = Paper.drawRect, tag = Paper.drawTag;
  function record(ctx, name, box) {
    const list = boxes.get(ctx.canvas);
    if (!list) return;
    const {a,d,e,f}=ctx.getTransform();
    list.push({name,x:a*box.x+e,y:d*box.y+f,w:a*box.w,h:d*box.h});
  }
  proto.clearRect = function(x,y,w,h) {
    if (!x && !y && w===this.canvas.width && h===this.canvas.height)
      boxes.set(this.canvas, []);
    return clear.apply(this, arguments);
  };
  Paper.drawTag = function(ctx,x,y,t,opts) {
    const b = tag.apply(this,arguments);
    if (ctx.canvas.closest('[data-id="S16"]') ||
        /^(RAPD JELİ|RAPD jeli|RAPD Jeli|SCAR Jeli|[123] \()/.test(t) ||
        (opts?.mono && /^[ACGT]$/.test(t)))
      record(ctx,t,b);
    return b;
  };
  Paper.drawRect = function(ctx,x,y,w,h,opts) {
    const seed = opts?.seed;
    if ([530,531,532,1110,1111,1112,1150,1151,1152].includes(seed))
      record(ctx,'kuyucuk',{x,y,w,h});
    if (seed===630) record(ctx,'tüp',{x,y,w:196,h:462});
    if (seed===1140 && opts.stroke) record(ctx,'SCAR paneli',{x,y,w,h});
    return rect.apply(this,arguments);
  };
  proto.fillText = function(t,x,y) {
    if (/^[123] \([+−]\)$/.test(t) && this.canvas.closest('[data-id="S11"]')) {
      const m=this.measureText(t);
      record(this,t,{x:x-m.actualBoundingBoxLeft,y:y-m.actualBoundingBoxAscent,
        w:m.actualBoundingBoxLeft+m.actualBoundingBoxRight,
        h:m.actualBoundingBoxAscent+m.actualBoundingBoxDescent});
    }
    return text.apply(this,arguments);
  };
  window.checkLayout = () => {
    const slide=document.querySelector('.slide.is-active');
    const {id,step,firstStep}=__deck.state();
    const errors=[];
    const panels=slide.querySelectorAll([
      '.ed-series','.ed-title-strip','.ed-cite','.s1-card','.s2-strip-card','.s2-def-card',
      '.s3-item','.s3-scene-box','.s4-card','.bench-canvas-wrap','.bench-info','.bench-ribbon',
      '.s12-hoca-box','.s12-gel-box','.s12-mech-card','.s12-local-card','.s13-table-card',
      '.s14-col','.s15-card','.s16-col','.s17-row','.s18-list li'
    ].join(','));
    if (id!=='S0' && !panels.length) errors.push('Panel bulunamadı');
    for (const selector of ['.portal-link','#counter-box']) {
      const a=document.querySelector(selector).getBoundingClientRect();
      if (id!=='S0' && !a.width) errors.push(selector+' görünmüyor');
      for (const panel of panels) {
        if (!panel.checkVisibility({visibilityProperty:true,opacityProperty:true})) continue;
        const b=panel.getBoundingClientRect();
        if (a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom)
          errors.push(selector+' × '+panel.className);
      }
    }
    const key=id+'/'+(step-firstStep);
    if (id==='S16' && step>0) {
      const heading=slide.querySelector('.s16-result-col > .paper-tag').textContent;
      if (heading!==(step<6?'Yöntem':'Sonuç · 15 fidan jeli')) errors.push('S16 panel başlığı');
      const canvas=slide.querySelector('.s16-scene-box canvas');
      const labels=boxes.get(canvas) || [];
      const has=t=>labels.some(b=>b.name===t);
      if (step===2 && (!has('RAPD · OPC-06') || !has('294 bp') || !has('36 °C') || has('55 °C')))
        errors.push('RAPD taraması');
      if (step===3 && (!has("GenBank'ta benzeri yok") || has('×'))) errors.push('GenBank etiketi');
      if (step===4 && (!has('ALAMERI F') || !has('ALAMERI R') ||
          ['3′','5′'].some(t=>labels.filter(b=>b.name===t).length!==2)))
        errors.push('SCAR primer uçları');
      if (step===5) {
        const temp=labels.find(b=>b.name==='55 °C');
        if (!has('SCAR · ALAMERI F/R') || !has('186 bp') || has('36 °C') ||
            !temp || Math.abs(temp.x+temp.w/2-canvas.width/2)>1)
          errors.push('SCAR sonucu veya ortak sıcaklık konumu');
      }
    }
    const expected={'S5/4':7,'S6/3':2,'S8/1':4,'S11/5':15}[key];
    if (expected) {
      const c=slide.querySelector('.bench-canvas-wrap canvas');
      const labels=boxes.get(c) || [];
      if (labels.length!==expected || !c.dataset.lens)
        errors.push('Eksik mercek veya kutu: '+labels.length+'/'+expected);
      if (c.dataset.lens) {
        const a=JSON.parse(c.dataset.lens);
        for (const b of labels)
          if (a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h)
            errors.push('Mercek × '+b.name);
      }
    }
    return errors;
  };
}
