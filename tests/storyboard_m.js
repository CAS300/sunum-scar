// Isolated still poses for design review. No extra slides or runtime scene registrations.
id => {
  const P = Paper.PAL;
  const slot = document.querySelector(".is-active [data-scene-slot]");
  const canvas = slot.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const W=canvas.width, H=canvas.height;
  let rect={x:0,y:0,w:W,h:H}, lens;
  if(id==="S10") rect={x:551,y:10,w:562,h:740};
  if(id==="S7") {
    rect={x:451,y:15,w:630,h:630};
    lens=1;
    Paper.drawLeader(ctx,540,230,190,264,P.terraDk);
  }
  if(id==="S16") {
    slot.classList.add("is-on");
    slot.style.height="680px";
    slot.style.background=P.cream;
    canvas.style.width="680px";
    canvas.style.margin="auto";
    canvas.width=680;
    canvas.height=680;
    rect={x:10,y:10,w:660,h:660};
    lens=1;
  }
  const {w,h}=rect;
  if (!lens) {
    ctx.fillStyle=P.charcoal;
    ctx.fillRect(rect.x,rect.y,w,h);
  } else if(id==="S16") {
    ctx.fillStyle=P.cream;
    ctx.fillRect(0,0,680,680);
  }
  const {scene,camera}=Mol.studio(w,h);
  const tags=[];
  const place=(obj,x,y,size,angle=0,z=0)=>{
    obj.position.set(x,y,z);
    obj.rotation.z=angle;
    obj.scale.setScalar(size);
    scene.add(obj);
    return obj;
  };
  function tag(text,x,y,dx,dy,fill=P.cream) {
    tags.push({text,point:camera.position.clone().set(x,y,0),dx,dy,fill});
  }
  const motif="AGTCTGTGCA";
  if (id==="S3") {
    // Seven imperfect sites out of fourteen, plus a magnified view of one.
    const size=w/(7*13*.34+2);
    for(const side of [1,-1]) {
      place(Mol.duplex({seq:(motif+"GTC").repeat(7),flat:true,
        colors:(i,s)=>s?P.mustard:(side===1?P.terracotta:P.dustyBlue),
        paired:i=>i%13<10,mismatch:(side===1?[0,2,4,6]:[1,3,5]).map(j=>13*j+5)
      }),0,h*.27+side*size*1.85,size,side===1?0:Math.PI);
    }
    const detail=place(Mol.duplex({seq:motif,flat:true,colors:(i,s)=>s?P.mustard:P.terracotta,
      mismatch:[5]}),0,-h*.17,Math.min(129,h*.165));
    tags.push(...detail.ends());
    tag("Uyumsuz baz",21,-h*.17,350,-12,P.terraPale);
    tag("RAPD primeri",-100,-h*.17-detail.scale.x,-220,100,P.mustard);
  }
  if(id==="S10") {
    for(const side of [1,-1]) {
      const y=side*174;
      const dna=place(Mol.duplex({seq:motif+"GCTATGC",flat:true,paired:i=>i>=7,
        colors:(i,s)=>s?(i>11?P.sage:P.sagePale):(side===1?P.terracotta:P.dustyBlue)
      }),0,y,80,side===1?0:Math.PI);
      place(Mol.polymerase(),-side*38,y-20*side,74,side===1?0:Math.PI,17);
      place(Mol.dNTP("A"),-side*168,y-54*side,70,side===1?Math.PI:0,20);
      place(Mol.pyrophosphate(),side*101,y-164*side,89,-.44);
      tags.push({...dna.ends()[0],dx:0,dy:-side*50});
      tag("3′",-side*28,y-76*side,-side*12,55*side);
    }
    tag("DNA polimeraz",-24,196,45,-126);
    tag("dNTP",-168,92,-25,90,P.mustardPale);
    tag("Yeni iplik",-147,-94,15,225,P.sagePale);
  }
  if(id==="S7") {
    place(Mol.plasmid(1.24),0,-35,93);
    place(Mol.duplex({seq:motif,colors:i=>i<2||i>=8?P.mustard:undefined}),0,191,66);
    for(const side of [-1,1]) place(Mol.ligase(),side*130,148,63,side*.44,82);
    tag("Plazmid",30,-218,-30,-120);
    tag("lacZ",-158,69,108,66,P.bluePale);
    tag("Ligaz",129,142,-49,134,P.mustard);
  }
  if(id==="S16") {
    for(const s of [-1,1]) {
      const x=s*121;
      place(Mol.tube(),x,3,108);
      for(let i=0;i<2;i++)
        place(Mol.duplex({seq:motif,colors:()=>P.inkSoft}),x,91-47*i,32,.13*s);
      for(const k of [-1,1]) {
        place(Mol.duplex({seq:motif.repeat(3),flat:true,
          paired:i=>s===1&&i>=20,colors:(i,b)=>b?P.mustard:(s>0?P.terracotta:P.bluePale)
        }),x,-43+k*16,16,k===1?0:Math.PI,125);
      }
      if(s>0) tag("OPC-06",x+44,-27,-44,-58,P.mustard);
    }
  }
  if (!Mol.paint(ctx,scene,camera,rect,{lens})) throw Error("WebGL2 required");
  if(id==="S16") {
    for(const s of [-1,1]) {
      const x=340+s*121;
      Paper.drawTag(ctx,x,144,s<0?"♀":"♂",{align:"center",fill:s<0?P.terraPale:P.bluePale,fontSize:38});
    }
    ctx.strokeStyle=P.terraLight;
    ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(385,428);ctx.lineTo(385,444);ctx.lineTo(537,444);ctx.lineTo(537,428);ctx.stroke();
    Paper.drawTag(ctx,461,480,"294 bp",{align:"center",fill:P.terraPale,fontSize:29});
  }
  if(id==="S7") Paper.drawArrow(ctx,766,196,766,246,P.mustard,6);
  Mol.labels(ctx,camera,tags);
  ctx.globalCompositeOperation="source-atop";
  ctx.fillStyle=Paper.getPatterns(ctx).light;
  ctx.fillRect(rect.x,rect.y,w,h);
  ctx.globalCompositeOperation="source-over";
  const result={w:canvas.width,h:canvas.height,calls:Mol.renderer().info.render.calls,boxes:window.__molLabels};
  Mol.destroy(scene);
  return result;
}
