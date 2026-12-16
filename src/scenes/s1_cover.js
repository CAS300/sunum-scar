import * as T from "three";
(() => {
  "use strict";

  const W = 1920;
  const H = 1080;

  window.registerScene("S1", host => {
    const Paper = window.Paper;
    const PAL = Paper.PAL;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;

    // Offscreen WebGL, composited into the existing deterministic paper timeline.
    function helix() {
      const surface = document.createElement('canvas');
      const context = surface.getContext('webgl2', {alpha:true, antialias:true});
      if (!context) return null;
      const renderer = new T.WebGLRenderer({canvas:surface, context, alpha:true, antialias:true});
      renderer.setSize(1280,720,false);
      const scene = new T.Scene(), dna = new T.Group();
      const camera = new T.OrthographicCamera(-960,960,540,-540,1,3000);
      camera.position.z = 1600;
      const light = new T.DirectionalLight(0xfff4df,2.5);
      light.position.set(-2,5,4);
      scene.add(dna,light,new T.HemisphereLight(0xfffaf2,0xb5b9cc,1.6));
      dna.rotation.z = 0.405;
      const point = (x,side) => new T.Vector3(x,side*139*Math.cos(x/103),side*139*Math.sin(x/103));
      const material = color => new T.MeshStandardMaterial({color,roughness:0.62});
      for (const side of [-1,1]) {
        const curve = new T.CatmullRomCurve3(Array.from({length:241},(_,i)=>point(i*10-1200,side)));
        dna.add(new T.Mesh(new T.TubeGeometry(curve,360,21,12),material(side>0?PAL.terracotta:PAL.dustyBlue)));
      }
      const rod = new T.CylinderGeometry(8,8,278,12);
      const colors = [PAL.mustard,PAL.sagePale,PAL.cream].map(material);
      for (let i=-20;i<=20;i++) {
        const rung = new T.Mesh(rod,colors[(i+21)%3]);
        rung.position.x = i*59;
        rung.rotation.x = rung.position.x/103;
        dna.add(rung);
      }
      return {
        paint(ctx,time) {
          if (context.isContextLost()) return false;
          dna.rotation.x = time*1.45;
          renderer.render(scene,camera);
          ctx.drawImage(surface,0,0,W,H);
          return true;
        },
        dispose() {
          dna.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});
          renderer.dispose();
        }
      };
    }
    let model;
    function draw(ctx, stage, p) {
      ctx.clearRect(0, 0, W, H);
      const t = Paper.easeOutCubic(p);
      try {
        if (model === undefined) model = helix();
        if (model?.paint(ctx,stage ? stage-1+p*p*(3-2*p) : 0)) {
          canvas.dataset.render = 'three';
          return;
        }
      } catch (error) {
        console.warn('SCAR: 2D fallback',error);
        model?.dispose();
        model = null;
      }
      canvas.dataset.render = 'paper';
      // Cut-paper DNA ribbon framing the charcoal workbench behind the cream SCAR card
      const reveal = stage === 0 ? t : 1;

      ctx.save();
      ctx.globalAlpha = 0.85 * reveal;
      const count = 20;
      for (let i = 0; i < count; i++) {
        const bx = 68 + i * 94;
        const y1 = 540 + Math.sin(i * 0.48) * 320;
        const y2 = 540 - Math.sin(i * 0.48) * 320;
        // Paper rung strip
        ctx.strokeStyle = i % 2 === 0 ? PAL.mustard : PAL.sage;
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(bx, y1);
        ctx.lineTo(bx, y2);
        ctx.stroke();

        // Cut-paper circular nucleotides on strand ends
        ctx.fillStyle = PAL.terracotta;
        ctx.beginPath();
        ctx.arc(bx, y1, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = PAL.dustyBlue;
        ctx.beginPath();
        ctx.arc(bx, y2, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const runner = Paper.createStepRunner(canvas, draw, { duration: 750, revDuration: 600, initialStage: 0 });

    return {
      steps: 2,
      mount() { host.append(canvas); },
      step(n, dir) { runner.setStage(n, dir); },
      reset() { runner.reset(0); },
      pause() { runner.pause(); },
      resume() { runner.resume(); },
      destroy() { runner.destroy(); model?.dispose(); canvas.remove(); }
    };
  });
})();
