(() => {
  "use strict";

  const W = 1140;
  const H = 800;

  // Deterministic binding sites along DNA
  const PRIMERS = [
    { x: 112, strand: 0, mismatch: false },
    { x: 244, strand: 1, mismatch: true  },
    { x: 374, strand: 0, mismatch: true  },
    { x: 492, strand: 1, mismatch: false },
    { x: 618, strand: 0, mismatch: true  },
    { x: 742, strand: 1, mismatch: true  },
    { x: 842, strand: 0, mismatch: false }
  ];

  const GEL1 = [
    { y: 0.16, strong: true,  diff: false },
    { y: 0.30, strong: true,  diff: true  },
    { y: 0.44, strong: false, diff: true  },
    { y: 0.59, strong: true,  diff: false },
    { y: 0.74, strong: true,  diff: true  },
    { y: 0.88, strong: true,  diff: false }
  ];

  const GEL2 = [
    { y: 0.16, strong: true,  diff: false },
    { y: 0.30, ghost:  true,  diff: true  },
    { y: 0.39, strong: true,  diff: true  },
    { y: 0.59, strong: true,  diff: false },
    { y: 0.68, strong: false, diff: true  },
    { y: 0.74, ghost:  true,  diff: true  },
    { y: 0.88, strong: true,  diff: false }
  ];

  window.registerScene("S3", host => {
    const Paper = window.Paper;
    const PAL = Paper.PAL;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;

    function drawGel(ctx, x, y, w, h, title, bands, runT, seedBase) {
      Paper.drawRect(ctx, x, y, w, h, {
        fill: PAL.cardstock,
        shadow: 0.9,
        seed: seedBase,
        stroke: PAL.dustyBlue,
        strokeWidth: 2
      });

      ctx.fillStyle = PAL.ink;
      ctx.font = Paper.fSans(25, 800);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title, x + w * 0.5, y + 32);

      const gx = x + 28, gy = y + 54, gw = w - 56, gh = h - 72;
      Paper.drawRect(ctx, gx, gy, gw, gh, {
        fill: PAL.cream,
        shadow: 0.3,
        seed: seedBase + 1,
        stroke: PAL.blueDk,
        strokeWidth: 1.8
      });

      const laneW = gw / 3;
      for (let lane = 0; lane < 3; lane++) {
        const lx = gx + lane * laneW + laneW * 0.5;
        Paper.drawRect(ctx, lx - 30, gy + 12, 60, 13, {
          fill: PAL.charcoal,
          shadow: 0.2,
          darkGrain: true,
          seed: seedBase + 10 + lane,
          jitter: 0.8
        });

        for (let b = 0; b < bands.length; b++) {
          const band = bands[b];
          const destY = gy + 38 + band.y * (gh - 52);
          const curY = gy + 26 + (destY - (gy + 26)) * runT;

          if (band.ghost) {
            if (runT > 0.65) {
              ctx.save();
              ctx.strokeStyle = PAL.terracotta;
              ctx.lineWidth = 2.4;
              ctx.setLineDash([5, 4]);
              ctx.strokeRect(lx - 29, destY - 5, 58, 11);
              ctx.restore();
            }
            continue;
          }

          Paper.drawRect(ctx, lx - 29, curY - 5, 58, band.strong ? 11 : 8, {
            fill: band.diff ? PAL.mustard : PAL.charcoal,
            shadow: 0.35,
            darkGrain: !band.diff,
            seed: seedBase + 40 + lane * 10 + b,
            jitter: 0.7
          });
        }
      }
    }

    // Stages 0..4 (5 stages per §4 S3)
    function draw(ctx, stage, p) {
      ctx.clearRect(0, 0, W, H);
      const t = Paper.easeOutCubic(p);

      // Top panel: DNA + 10 nt primers + ~35 °C thermometer
      Paper.drawRect(ctx, 18, 16, W - 36, 316, {
        fill: PAL.cardstock,
        shadow: 0.9,
        seed: 301,
        stroke: PAL.mustard,
        strokeWidth: 2.5
      });

      ctx.fillStyle = PAL.ink;
      ctx.font = Paper.fSans(26, 800);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("10 nt kısa RAPD primeri → genomda gevşek bağlanma", 42, 50);

      // DNA double strand (terracotta + dusty blue)
      const dnaX1 = 68, dnaX2 = 928;
      const yTop = 148, yBot = 204;
      const dnaW = (stage === 0 ? t : 1) * (dnaX2 - dnaX1);

      ctx.font = Paper.fMono(24, 700);
      ctx.fillStyle = PAL.terraDk;
      ctx.textAlign = "right";
      ctx.fillText("5'", dnaX1 - 12, yTop + 6);
      ctx.fillStyle = PAL.blueDk;
      ctx.fillText("3'", dnaX1 - 12, yBot + 6);

      if (dnaW > 8) {
        Paper.drawRect(ctx, dnaX1, yTop, dnaW, 12, { fill: PAL.terracotta, shadow: 0.35, seed: 302, jitter: 1 });
        Paper.drawRect(ctx, dnaX1, yBot, dnaW, 12, { fill: PAL.dustyBlue,  shadow: 0.35, seed: 303, jitter: 1 });
        ctx.strokeStyle = "rgba(36, 49, 57, 0.25)";
        ctx.lineWidth = 2.5;
        for (let bx = dnaX1 + 22; bx < dnaX1 + dnaW - 12; bx += 26) {
          ctx.beginPath();
          ctx.moveTo(bx, yTop + 12); ctx.lineTo(bx, yTop + 26);
          ctx.moveTo(bx, yBot);      ctx.lineTo(bx, yBot - 14);
          ctx.stroke();
        }
      }

      // Stage 0: Single 10 nt mustard primer shown; Stage >= 1: all 7 primers loosely bound + ~35 °C thermometer
      const looseT = stage < 1 ? 0 : (stage === 1 ? t : 1);
      const count = stage === 0 ? 1 : PRIMERS.length;
      for (let i = 0; i < count; i++) {
        const pr = PRIMERS[i];
        const enter = stage === 0 ? t : (i === 0 ? 1 : looseT);
        if (enter <= 0.02) continue;

        const pw = 70, ph = 18;
        const gap = pr.mismatch ? 14 : 5;
        const slideOff = (1 - enter) * 44;
        const py = pr.strand === 0 ? (yTop - ph - gap - slideOff) : (yBot + 12 + gap + slideOff);

        // Weak dashed H-bonds
        ctx.save();
        ctx.strokeStyle = pr.mismatch ? PAL.terracotta : PAL.mustardDk;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 4]);
        for (let b = 0; b < 4; b++) {
          const hx = pr.x + 10 + b * 16;
          ctx.beginPath();
          if (pr.strand === 0) { ctx.moveTo(hx, py + ph); ctx.lineTo(hx, yTop); }
          else { ctx.moveTo(hx, py); ctx.lineTo(hx, yBot + 12); }
          ctx.stroke();
        }
        ctx.restore();

        Paper.drawRect(ctx, pr.x, py, pw, ph, {
          fill: PAL.mustard,
          shadow: 0.5,
          stroke: pr.mismatch ? PAL.terracotta : PAL.mustardDk,
          strokeWidth: 2,
          seed: 320 + i,
          jitter: 0.8
        });

        if (pr.mismatch && enter > 0.5) {
          ctx.fillStyle = PAL.terraDk;
          ctx.font = Paper.fSans(24, 800);
          ctx.textAlign = "center";
          ctx.fillText("?", pr.x + pw * 0.5, pr.strand === 0 ? py - 14 : py + ph + 18);
        }
      }

      // Legend bottom-left of top panel
      Paper.drawRect(ctx, 42, 294, 38, 16, { fill: PAL.mustard, shadow: 0.25, seed: 330, jitter: 0.6 });
      ctx.fillStyle = PAL.ink;
      ctx.font = Paper.fSans(24, 700);
      ctx.textAlign = "left";
      ctx.fillText("10 nt RAPD primeri", 92, 302);
      if (stage >= 1) {
        ctx.fillStyle = PAL.terraDk;
        ctx.fillText("? = kısmi uyum / gevşek tutunma", 358, 302);
      }

      // Mini cut-paper ~35 °C thermometer on right of top panel (appears Stage 1)
      if (looseT > 0.02) {
        const tx = 970, ty = 42, tw = 132, th = 264;
        ctx.save();
        ctx.globalAlpha = looseT;
        Paper.drawRect(ctx, tx, ty, tw, th, { fill: PAL.cream, shadow: 0.6, seed: 340, stroke: PAL.mustardDk, strokeWidth: 2 });
        // Tube
        Paper.drawShape(ctx, c => { c.beginPath(); c.roundRect(tx + 54, ty + 24, 24, 150, 12); }, { fill: PAL.charcoal, shadow: 0.25, darkGrain: true });
        ctx.fillStyle = PAL.cardstock;
        ctx.fillRect(tx + 59, ty + 30, 14, 138);
        // Low mustard fill (~35 °C)
        ctx.fillStyle = PAL.mustard;
        ctx.fillRect(tx + 59, ty + 114, 14, 54);
        Paper.drawShape(ctx, c => { c.beginPath(); c.arc(tx + 66, ty + 178, 20, 0, Math.PI * 2); }, { fill: PAL.mustard, shadow: 0.35, stroke: PAL.charcoal, strokeWidth: 3 });

        ctx.fillStyle = PAL.terraDk;
        ctx.font = Paper.fSans(24, 800);
        ctx.textAlign = "center";
        ctx.fillText("~35 °C", tx + tw * 0.5, ty + 224);
        ctx.fillStyle = PAL.inkSoft;
        ctx.fillText("düşük", tx + tw * 0.5, ty + 250);
        ctx.restore();
      }

      // Bottom half: Gel 1 (Stage 2) + Gel 2 & ≠ (Stage 3) + Dominant stamp (Stage 4)
      const gelY = 352, gelH = 368, gelW = 472;
      if (stage >= 2) {
        const run1 = stage === 2 ? t : 1;
        drawGel(ctx, 18, gelY, gelW, gelH, "Aynı örnek · Koşu 1", GEL1, run1, 350);
      }
      if (stage >= 3) {
        const run2 = stage === 3 ? t : 1;
        drawGel(ctx, W - 18 - gelW, gelY, gelW, gelH, "Aynı örnek · Koşu 2", GEL2, run2, 380);

        // Center terracotta ≠ badge
        const cx = W * 0.5, cy = gelY + gelH * 0.48;
        ctx.save();
        ctx.globalAlpha = run2;
        Paper.drawShape(ctx, c => { c.beginPath(); c.arc(cx, cy, 46, 0, Math.PI * 2); }, {
          fill: PAL.terracotta,
          shadow: 0.9
        });
        ctx.fillStyle = PAL.cardstock;
        ctx.font = Paper.fSans(54, 800);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("≠", cx, cy + 2);
        Paper.drawTag(ctx, cx, cy + 78, "Farklı desen", {
          fill: PAL.terraPale,
          textColor: PAL.terraDk,
          fontSize: 24,
          padX: 12,
          padY: 6,
          align: "center",
          seed: 395
        });
        ctx.restore();
      }

      // Stage 4: Dominant var/yok cut-paper ribbon at bottom
      if (stage >= 4) {
        const domT = stage === 4 ? t : 1;
        ctx.save();
        ctx.globalAlpha = domT;
        Paper.drawTag(ctx, W * 0.5, 762, "Bant var / yok → dominant (heterozigot ayrılamaz)", {
          fill: PAL.mustardPale,
          textColor: PAL.ink,
          fontSize: 26,
          padX: 28,
          padY: 10,
          align: "center",
          seed: 399
        });
        ctx.restore();
      }
    }

    let view;
    function render(ctx,stage,p) {
      window.__molLabels=[];
      if (!Mol.renderer()) {
        canvas.dataset.render="paper";
        draw(ctx,4,1);
        return;
      }
      view ??= Mol.view(W,H);
      Mol.rapd(view,ctx,stage,p);
    }
    const runner = Paper.createStepRunner(canvas,render,{
      durations:(stage,dir)=>dir<0?1200:stage===0?750:2600
    });

    return {
      steps: 5,
      mount() { host.append(canvas); },
      step(n, dir) { runner.setStage(n, n===0 && runner.current()===0 || Math.abs(n-runner.current())>1 ? 0 : dir); },
      reset() { runner.reset(0); },
      pause() { runner.pause(); },
      resume() { runner.resume(); },
      destroy() { runner.destroy(); view?.destroy(); canvas.remove(); }
    };
  });
})();
