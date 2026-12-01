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

    function draw(ctx, stage, p) {
      ctx.clearRect(0, 0, W, H);
      const t = Paper.easeOutCubic(p);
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
      destroy() { runner.destroy(); canvas.remove(); }
    };
  });
})();
