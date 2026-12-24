(() => {
  "use strict";

  const W = 1020;
  const H = 820;

  // Exact hoca_s36.png F2 gel patterns (LOCKED)
  // Co-dominant: A=upper, B=lower; F2: 1,10=lower; 4,6,9=upper; 2,3,5,7,8=both
  const CODOM = [
    { label: "A",  parent: true,  top: true,  bot: false },
    { label: "B",  parent: true,  top: false, bot: true  },
    { label: "1",  parent: false, top: false, bot: true  },
    { label: "2",  parent: false, top: true,  bot: true  },
    { label: "3",  parent: false, top: true,  bot: true  },
    { label: "4",  parent: false, top: true,  bot: false },
    { label: "5",  parent: false, top: true,  bot: true  },
    { label: "6",  parent: false, top: true,  bot: false },
    { label: "7",  parent: false, top: true,  bot: true  },
    { label: "8",  parent: false, top: true,  bot: true  },
    { label: "9",  parent: false, top: true,  bot: false },
    { label: "10", parent: false, top: false, bot: true  }
  ];

  // Dominant: A=absent, B=present; F2: 1,2,4,5,8,9=present; 3,6,7,10=absent
  const DOM = [
    { label: "A",  parent: true,  has: false },
    { label: "B",  parent: true,  has: true  },
    { label: "1",  parent: false, has: true  },
    { label: "2",  parent: false, has: true  },
    { label: "3",  parent: false, has: false },
    { label: "4",  parent: false, has: true  },
    { label: "5",  parent: false, has: true  },
    { label: "6",  parent: false, has: false },
    { label: "7",  parent: false, has: false },
    { label: "8",  parent: false, has: true  },
    { label: "9",  parent: false, has: true  },
    { label: "10", parent: false, has: false }
  ];

  window.registerScene("S12", host => {
    const Paper = window.Paper;
    const PAL = Paper.PAL;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;

    function laneX(idx) {
      if (idx === 0) return 94;
      if (idx === 1) return 168;
      return 282 + (idx - 2) * 72;
    }

    // Stages 0..7:
    // 0: parents A, B on co-dominant gel | 1: co-dominant F2 1..10
    // 2: heterozygotes 2,3,5,7,8 highlighted | 3: dominant gel A,B,1..10
    // 4..7: gels stay settled while right-side cards reveal via DOM data-step
    function draw(ctx, stage, p) {
      ctx.clearRect(0, 0, W, H);
      const t = Paper.easeOutCubic(p);

      // --- TOP PANEL: Co-dominant F2 Gel ---
      const py = 12, ph = 390;
      Paper.drawRect(ctx, 12, py, W - 24, ph, {
        fill: PAL.cardstock, shadow: 1.0, stroke: PAL.sage, strokeWidth: 2.5, seed: 1201
      });

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = PAL.sageDk;
      ctx.font = Paper.fSerif(30, 700);
      ctx.fillText("Ko-dominant · genel örnek", 32, py + 42);

      if (stage >= 2) {
        ctx.save();
        ctx.globalAlpha = stage === 2 ? t : 1;
        ctx.textAlign = "right";
        ctx.fillStyle = PAL.ink;
        ctx.font = Paper.fSans(24, 700);
        ctx.fillText("Heterozigot (2, 3, 5, 7, 8): iki bant → ayrılır", W - 32, py + 40);
        ctx.restore();
      }

      ctx.textAlign = "center";
      ctx.fillStyle = PAL.ink;
      ctx.font = Paper.fSans(24, 700);
      ctx.fillText("Ebeveynler", 131, py + 82);
      if (stage >= 1) ctx.fillText("F2 Bitkileri", 606, py + 82);

      const gx = 32, gy = py + 94, gw = W - 64, gh = 228;
      Paper.drawRect(ctx, gx, gy, gw, gh, {
        fill: PAL.cream, shadow: 0.35, stroke: PAL.charcoal, strokeWidth: 2, seed: 1202
      });

      ctx.save();
      ctx.strokeStyle = "rgba(36, 49, 57, 0.32)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(226, gy + 12);
      ctx.lineTo(226, gy + gh - 12);
      ctx.stroke();
      ctx.restore();

      const wellY = gy + 48;
      const topBandY = gy + 118;
      const botBandY = gy + 178;

      const parentT = stage === 0 ? t : 1;
      const f2T     = stage < 1 ? 0 : (stage === 1 ? t : 1);
      const hetT    = stage < 2 ? 0 : (stage === 2 ? t : 1);

      for (let i = 0; i < CODOM.length; i++) {
        const lane = CODOM[i];
        if (!lane.parent && stage < 1) continue;
        const x = laneX(i);
        const isHet = lane.top && lane.bot;
        const runT = lane.parent ? parentT : Paper.easeOutCubic(f2T * 1.35 - (i - 2) * 0.04);

        // Stage 2: Highlight heterozygotes with soft sage paper backing
        if (isHet && hetT > 0.02) {
          ctx.save();
          ctx.globalAlpha = hetT;
          Paper.drawRect(ctx, x - 28, gy + 8, 56, gh - 16, {
            fill: PAL.sagePale, shadow: 0.25, stroke: PAL.sageDk, strokeWidth: 1.8, seed: 1210 + i, jitter: 0.8
          });
          ctx.restore();
        }

        // Parent labels match band colors: A = dusty blue, B = terracotta
        let lblCol = PAL.ink;
        if (lane.label === "A") lblCol = PAL.blueDk;
        else if (lane.label === "B") lblCol = PAL.terraDk;
        else if (isHet && hetT > 0.2) lblCol = PAL.sageDk;

        ctx.textAlign = "center";
        ctx.fillStyle = lblCol;
        ctx.font = Paper.fSans(25, 800);
        ctx.fillText(lane.label, x, gy + 34);

        // Well slot
        Paper.drawRect(ctx, x - 20, wellY, 40, 11, {
          fill: PAL.charcoal, shadow: 0.15, darkGrain: true, seed: 1220 + i, jitter: 0.5
        });

        // Upper band (Allele A — dusty blue)
        if (lane.top && runT > 0.01) {
          const curY = wellY + 12 + (topBandY - (wellY + 12)) * runT;
          Paper.drawRect(ctx, x - 21, curY - 7, 42, 15, {
            fill: PAL.dustyBlue, shadow: 0.45, stroke: PAL.blueDk, strokeWidth: 1.5, seed: 1230 + i, jitter: 0.7
          });
        }

        // Lower band (Allele B — terracotta)
        if (lane.bot && runT > 0.01) {
          const curY = wellY + 12 + (botBandY - (wellY + 12)) * runT;
          Paper.drawRect(ctx, x - 21, curY - 7, 42, 15, {
            fill: PAL.terracotta, shadow: 0.45, stroke: PAL.terraDk, strokeWidth: 1.5, seed: 1245 + i, jitter: 0.7
          });
        }
      }

      // Legend bottom of co-dominant panel
      const ly = py + 362;
      ctx.font = Paper.fSans(24, 700);
      ctx.textAlign = "left";
      Paper.drawRect(ctx, 34, ly - 15, 28, 13, { fill: PAL.dustyBlue, shadow: 0.2, seed: 1260 });
      ctx.fillStyle = PAL.ink;
      ctx.fillText("Üst bant (A: 4, 6, 9)", 72, ly - 1);

      Paper.drawRect(ctx, 336, ly - 15, 28, 13, { fill: PAL.terracotta, shadow: 0.2, seed: 1261 });
      ctx.fillText("Alt bant (B: 1, 10)", 374, ly - 1);

      Paper.drawRect(ctx, 622, ly - 15, 28, 13, { fill: PAL.sagePale, shadow: 0.2, stroke: PAL.sageDk, strokeWidth: 1.5, seed: 1262 });
      ctx.fillText("İki bant (2, 3, 5, 7, 8)", 660, ly - 1);

      // --- BOTTOM PANEL: Dominant F2 Gel (Stage 3+) ---
      if (stage >= 3) {
        const domT = stage === 3 ? t : 1;
        const py2 = 418, ph2 = 390;
        ctx.save();
        ctx.globalAlpha = Math.min(1, domT * 1.4);
        Paper.drawRect(ctx, 12, py2, W - 24, ph2, {
          fill: PAL.cardstock, shadow: 1.0, stroke: PAL.mustardDk, strokeWidth: 2.5, seed: 1270
        });

        ctx.textAlign = "left";
        ctx.fillStyle = "#8F6112";
        ctx.font = Paper.fSerif(30, 700);
        ctx.fillText("Dominant markör", 32, py2 + 42);
        Paper.drawTag(ctx, 415, py2 + 32, "ayrı örnek", {
          align: "center", fill: PAL.mustardPale, fontSize: 24, padX: 12, padY: 5
        });

        ctx.textAlign = "right";
        ctx.fillStyle = PAL.ink;
        ctx.font = Paper.fSans(24, 700);
        ctx.fillText("Bant var / yok → heterozigot ayrılamaz", W - 32, py2 + 40);

        ctx.textAlign = "center";
        ctx.fillStyle = PAL.ink;
        ctx.font = Paper.fSans(24, 700);
        ctx.fillText("Ebeveynler", 131, py2 + 82);
        ctx.fillText("F2 Bitkileri", 606, py2 + 82);

        const gy2 = py2 + 94, gh2 = 224;
        Paper.drawRect(ctx, gx, gy2, gw, gh2, {
          fill: PAL.cream, shadow: 0.35, stroke: PAL.charcoal, strokeWidth: 2, seed: 1271
        });

        ctx.save();
        ctx.strokeStyle = "rgba(36, 49, 57, 0.32)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(226, gy2 + 12);
        ctx.lineTo(226, gy2 + gh2 - 12);
        ctx.stroke();
        ctx.restore();

        const wellY2 = gy2 + 48;
        const bandY2 = gy2 + 150;

        for (let i = 0; i < DOM.length; i++) {
          const lane = DOM[i];
          const x = laneX(i);
          const runT = Paper.easeOutCubic(domT * 1.35 - i * 0.035);

          ctx.textAlign = "center";
          ctx.fillStyle = lane.has ? PAL.ink : PAL.inkSoft;
          ctx.font = Paper.fSans(25, 800);
          ctx.fillText(lane.label, x, gy2 + 34);

          Paper.drawRect(ctx, x - 20, wellY2, 40, 11, {
            fill: PAL.charcoal, shadow: 0.15, darkGrain: true, seed: 1280 + i, jitter: 0.5
          });

          if (lane.has && runT > 0.01) {
            const curY = wellY2 + 12 + (bandY2 - (wellY2 + 12)) * runT;
            Paper.drawRect(ctx, x - 21, curY - 7, 42, 15, {
              fill: PAL.mustard, shadow: 0.45, stroke: PAL.mustardDk, strokeWidth: 1.5, seed: 1295 + i, jitter: 0.7
            });
          } else if (!lane.has && runT > 0.4) {
            ctx.fillStyle = PAL.inkSoft;
            ctx.font = Paper.fSans(26, 800);
            ctx.fillText("—", x, bandY2 + 8);
          }
        }

        const ly2 = py2 + 360;
        ctx.font = Paper.fSans(24, 700);
        ctx.textAlign = "left";
        Paper.drawRect(ctx, 34, ly2 - 15, 28, 13, { fill: PAL.mustard, shadow: 0.2, seed: 1310 });
        ctx.fillStyle = PAL.ink;
        ctx.fillText("Var (B · 1, 2, 4, 5, 8, 9)", 72, ly2 - 1);

        ctx.fillStyle = PAL.inkSoft;
        ctx.fillText("—  Yok (A · 3, 6, 7, 10)", 452, ly2 - 1);
        ctx.restore();
      }
    }

    const diagram=host.closest(".slide").querySelector(".s12-mech-svg");
    const mechanism=document.createElement("canvas");
    mechanism.className="s12-mech-svg";
    mechanism.width=658;
    mechanism.height=260;
    mechanism.setAttribute("role","img");
    mechanism.setAttribute("aria-label",diagram.getAttribute("aria-label"));
    let view;
    function render(ctx,stage,p) {
      draw(ctx,stage,p);
      const active=stage>=5 && !!Mol.renderer();
      // Mount only the active representation, including for print and assistive technology.
      if(active && diagram.isConnected) diagram.replaceWith(mechanism);
      if(!active && mechanism.isConnected) mechanism.replaceWith(diagram);
      window.__molLabels=[];
      if(active) {
        view ??= Mol.view(658,260);
        Mol.alleles(view,mechanism.getContext("2d"),stage,p);
      } else {
        canvas.dataset.render="paper";
      }
    }
    const runner = Paper.createStepRunner(canvas,render,{
      duration:750,revDuration:620,initialStage:0,
      durations:(stage,dir)=>[5,6].includes(stage)?(dir<0?1100:2200):undefined
    });

    return {
      steps: 7,
      mount() { host.append(canvas); runner.snap(); },
      step(n, dir) { runner.setStage(n,dir<0 && n!==runner.current()-1 ? 0 : dir); },
      reset() { runner.reset(0); },
      pause() { runner.pause(); },
      resume() { runner.resume(); },
      destroy() { runner.destroy(); view?.destroy(); mechanism.replaceWith(diagram); canvas.remove(); }
    };
  });
})();
