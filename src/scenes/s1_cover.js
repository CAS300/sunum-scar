(() => {
  "use strict";
  const {PAL:P, clamp01, easeInOutCubic:ease} = Paper;
  const rect = {x:0,y:0,w:1920,h:1080};
  // A schematic sequence, never presented as the sequence of the article's marker.
  const segment = "ACGTTGCACTGACCTATGCG";
  const seq = "TCGATAGCAGTC"+segment+"TAGATGCCGTCA";
  const reverse = Array.from(segment,b=>"TGCA"["ACGT".indexOf(b)]).reverse().join("");

  function cover() {
    const {scene,camera} = Mol.studio(rect.w,rect.h);
    const dna = Mol.duplex({seq});
    scene.add(dna);
    const growing = [segment,reverse].map(s=>Mol.primer(20,P.sage,s));
    const released=growing.map(()=>Mol.pyrophosphate());
    dna.add(...released);
    dna.add(...growing);
    const copies = Array.from({length:8},()=>Mol.duplex({seq:segment}));
    scene.add(...copies);
    const world = p => dna.localToWorld(p.clone());
    const screen = p => Mol.project(camera,world(p));

    function paint(ctx,t,settled) {
      const zoom=ease(t), scan=ease(t-1), amp=clamp01(t-2), back=ease(t-3);
      const turn=ease(amp/.27);
      const open=1.32*ease((amp-.13)/.2)*(1-ease((amp-.61)/.13));
      const flatten=ease(amp/.24)*(1-ease((amp-.63)/.14));
      const k=144+55*zoom-78*scan-38*turn-24*back;
      dna.scale.setScalar(k);
      dna.position.set(477*zoom-240*turn,0,0);
      dna.rotation.z=.405-.34*zoom+1.33*turn;
      dna.pose({
        from:12,to:12+Math.round(20*scan),phase:.95*zoom+.45*scan,
        strength:(1-ease(amp/.13))+ease((amp-.74)/.08), open, untwist:flatten,
        range:[12,32], backbone:i=>i>=12 && i<32 && back>.4 ? P.terracotta : undefined
      });

      const dock=ease((amp-.33)/.1), grow=ease((amp-.43)/.18);
      released.forEach((pair,i)=>{
        pair.visible=grow>0 && grow<1;
        const u=(14*grow)%1;
        pair.position.set((i?-1:1)*.34*(Math.floor(14*grow)-3.5),(i?1:-1)*(.32+.7*u),.3+u);
        pair.scale.setScalar(1-u*.6);
      });
      growing.forEach((strand,i)=>{
        strand.visible = amp>.33 && amp<.66;
        if (!strand.visible) return;
        strand.rotation.z=i*Math.PI;
        strand.position.y=(i?1:-1)*(.32+.25*(1-dock));
        strand.scale.setScalar(dock*(1-ease((amp-.61)/.05)));
        const len=6+Math.floor(14*grow);
        strand.pose({backbone:j=>j<6?P.sage:P.sagePale});
        for (const mesh of strand.children) mesh.count=mesh.geometry.type==="CylinderGeometry" &&
          mesh.geometry.parameters.radialSegments===6 ? len-1 : len;
      });
      copies.forEach((copy,i)=>{
        const u=ease((amp-.64-.068*Math.ceil(Math.log2(i+1)))/.15);
        copy.visible=u>0;
        copy.position.set(237+448*u,(3.5-i)*111*u,145);
        copy.scale.setScalar(48*u);
        copy.rotation.z=1.395*(1-u);
      });
      if (!Mol.paint(ctx,scene,camera,rect,{resolution:settled ? 1 : .5,shadow:settled})) return false;

      const tags=[];
      if (t>.7 && t<1.28) {
        for(let i=16;i<28;i++) {
          const point=world(dna.centers[0][i]);
          tags.push({point,text:seq[i],dy:222+point.y,fill:P.cream,size:28});
        }
        const a=dna.centers[0][20], b=dna.centers[1][20];
        const point=world(a.clone().lerp(b,.5));
        tags.push({text:"H-bağı",point,dy:point.y-262,fill:P.mustard});
      }
      if (t>1.28 && t<2.12) {
        const a=screen(dna.phosphates[0][12]), b=screen(dna.phosphates[0][31]);
        const x=a.x+(b.x-a.x)*ease((t-1.28)/.72);
        ctx.save();
        ctx.translate(x,540-(x-1437)*.065);
        ctx.rotate(-.065);
        ctx.strokeStyle=P.cream;
        ctx.lineWidth=9;
        ctx.strokeRect(-30,-151,60,302);
        ctx.restore();
      }
      if (amp===1) tags.push(...copies[0].ends());
      if (back===1) tags.push(...dna.ends());
      Mol.labels(ctx,camera,tags);
      return true;
    }
    return {paint,dispose:()=>Mol.destroy(scene)};
  }

  // Compile the toon shader once during startup, before the first scissors frame.
  let warm, opening;
  if ((!location.hash || location.hash==="#S0") && Mol.renderer()) {
    warm=cover();
    opening=document.createElement("canvas");
    opening.width=rect.w;
    opening.height=rect.h;
    warm.paint(opening.getContext("2d"),0,true);
    window.addEventListener("pagehide",e=>{ if (!e.persisted) warm?.dispose(); });
  }
  window.registerScene("S1",host=>{
    const canvas=document.createElement("canvas");
    canvas.width=rect.w;
    canvas.height=rect.h;
    const card=host.closest(".slide").querySelector(".s1-card");
    const words=card.querySelectorAll("[data-word]");
    const fragments=host.closest(".slide").querySelectorAll("[data-step]");
    let model=warm;
    warm=null;
    function draw(ctx,stage,p) {
      ctx.clearRect(0,0,rect.w,rect.h);
      const t=stage ? stage-1+p : 0;
      const slide=ease(t);
      card.style.transform="translate("+(-447*slide)+"px,"+(-130*slide)+"px) rotate(-0.45deg) scale("+(1-.34*slide)+")";
      card.style.setProperty("--cover-tab-size",25+10*slide+"px");
      for (const fragment of fragments) {
        const opacity=clamp01((t-Number(fragment.dataset.step)+1)*3);
        fragment.style.visibility=opacity ? "visible" : "hidden";
        fragment.style.opacity=opacity;
      }
      words.forEach((word,i)=>word.classList.toggle("current",Math.ceil(t)===i+1));
      window.__molLabels=[];
      if (Mol.renderer()) {
        if (t===0 && opening) {
          ctx.drawImage(opening,0,0);
          canvas.dataset.render="three";
          return;
        }
        model ??= cover();
        if (model.paint(ctx,t,p===1 || Paper.isStatic())) return;
      }
      canvas.dataset.render="paper";
      drawRibbon(ctx);
    }
    function drawRibbon(ctx) {

      ctx.save();
      ctx.globalAlpha = 0.85;
      const count = 20;
      for (let i = 0; i < count; i++) {
        const bx = 68 + i * 94;
        const y1 = 540 + Math.sin(i * 0.48) * 320;
        const y2 = 540 - Math.sin(i * 0.48) * 320;
        // Paper rung strip
        ctx.strokeStyle = i % 2 === 0 ? P.mustard : P.sage;
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(bx, y1);
        ctx.lineTo(bx, y2);
        ctx.stroke();

        // Cut-paper circular nucleotides on strand ends
        ctx.fillStyle = P.terracotta;
        ctx.beginPath();
        ctx.arc(bx, y1, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = P.dustyBlue;
        ctx.beginPath();
        ctx.arc(bx, y2, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const runner=Paper.createStepRunner(canvas,draw,{
      durations:(stage,dir)=>dir<0 ? 1200 : [750,1900,2200,3200,1700][stage]
    });
    return {
      steps:4,
      mount() { host.append(canvas); },
      step(n,dir) { runner.setStage(n,n===0 && runner.current()===0 || Math.abs(n-runner.current())>1 ? 0 : dir); },
      reset() { runner.reset(0); },
      pause() { runner.pause(); },
      resume() { runner.resume(); },
      destroy() { runner.destroy(); model?.dispose(); opening=null; canvas.remove(); }
    };
  });
})();
