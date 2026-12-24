// Shared orthographic stage. Layout coordinates are local pixels measured from
// the top left, while the molecules themselves keep their nm coordinates.
(() => {
  const P=Paper.PAL, ease=Paper.easeInOutCubic;
  const motif="AGTCTGTGCA";
  function view(w,h) {
    const {scene,camera}=Mol.studio(w,h);
    const pool=new Map();
    let tags=[], overlay=[], ctx, rect;
    function begin(context,x=0,y=0) {
      rect={x,y,w,h};
      ctx=context;
      tags=[];
      overlay=[];
      for(const m of pool.values()) m.visible=false;
    }
    function put(key,make,x,y,k,angle=0,z=0) {
      if(!pool.has(key)) {
        const obj=make();
        pool.set(key,obj);
        scene.add(obj);
      }
      const m=pool.get(key);
      m.visible=k>0;
      m.position.set(x-w/2,h/2-y,z);
      m.scale.setScalar(k);
      m.rotation.set(0,0,angle);
      return m;
    }
    function dna(key,n,x,y,k,options={},angle=0,z=0) {
      return put(key,()=>Mol.duplex({seq:motif.repeat(Math.ceil(n/10)).slice(0,n),...options}),x,y,k,angle,z);
    }
    function label(text,x,y,dx,dy,fill=P.cream) {
      tags.push({text,point:camera.position.clone().set(x-w/2,h/2-y,0),dx,dy,fill});
    }
    const after=fn=>overlay.push(fn);
    function tag(text,x,y,fill=P.cream,size=26) {
      after(c=>Paper.drawTag(c,x,y,text,{fill,align:"center",fontSize:size,padX:13,padY:7}));
    }
    function line(x,y,a,b,col=P.cream,width=4) {
      after(c=>{
        c.strokeStyle=col;
        c.lineWidth=width;
        c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
      });
    }
    function bracket(x,y,end,text) {
      line(x,y,x,y+14,P.terraLight);
      line(x,y+14,end,y+14,P.terraLight);
      line(end,y,end,y+14,P.terraLight);
      tag(text,(x+end)/2,y+47,P.terraPale);
    }
    function paint(p,lens,approach=false) {
      ctx.save();
      if(lens==null) {
        ctx.fillStyle=P.charcoal;
        ctx.fillRect(rect.x,rect.y,w,h);
      }
      const zoom=approach && p>0 && p<1 ? 1+.04*Math.sin(Math.PI*p)**2 : 1;
      if(camera.zoom!==zoom) {
        camera.zoom=zoom;
        camera.updateProjectionMatrix();
      }
      const settled=p===1 || p===0 || Paper.isStatic();
      Mol.paint(ctx,scene,camera,rect,{lens,resolution:settled?1:.72,shadow:settled});
      if(lens!=null) {
        ctx.beginPath();
        ctx.arc(rect.x+w/2,rect.y+h/2,(Math.min(w,h)/2-23)*lens,0,2*Math.PI);
        ctx.clip();
      }
      ctx.save();
      ctx.translate(rect.x,rect.y);
      // Match the camera projection for arrows and tags drawn on the 2D layer.
      if(zoom!==1) ctx.transform(zoom,0,0,zoom,w*(1-zoom)/2,h*(1-zoom)/2);
      for (const draw of overlay) draw(ctx);
      ctx.restore();
      Mol.labels(ctx,camera,tags);
      ctx.restore();
      ctx.canvas.dataset.render="three";
      if(lens!=null) ctx.canvas.dataset.lens=JSON.stringify(rect);
    }
    return {begin,put,dna,label,tag,after,line,bracket,paint,destroy:()=>Mol.destroy(scene)};
  }
  Mol.view=view;
  Mol.motif=motif;
  Mol.interval=(p,start,end)=>ease((p-start)/(end-start));
})();

