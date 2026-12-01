(() => {
  "use strict";

  const W = 796;
  const H = 446;

  // Exact Q18 Figure 4 pattern from SUNUM_METNI.md S16:
  // Males (186 bp band + ♂): 2, 3, 5, 7, 11, 13, 15
  // Females (no band + ♀):   1, 4, 6, 8, 9, 10, 12, 14
  const MALES = new Set([2, 3, 5, 7, 11, 13, 15]);
  const COUNT = 15;

  function easeOutBack(t) {
    const x = Math.max(0, Math.min(1, t));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function easeOutCubic(t) {
    const x = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - x, 3);
  }

  window.registerScene("S16", host => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    let animT = 1;
    let lastTs = 0;
    let rafId = 0;

    const isStatic = () => document.documentElement.dataset.static === "1";

    function box(x, y, w, h, r, fill, stroke, lw = 1.5) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    }

    function drawSeedling(cx, baseY, isMale, revealT) {
      // Small nursery pot
      ctx.fillStyle = "#92400e";
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 12, baseY - 18);
      ctx.lineTo(cx + 12, baseY - 18);
      ctx.lineTo(cx + 9, baseY);
      ctx.lineTo(cx - 9, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Date palm fronds (crisp stylized leaves)
      const leafColor = revealT > 0.5 ? (isMale ? "#38bdf8" : "#34d399") : "#4ade80";
      ctx.strokeStyle = leafColor;
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 18);
      ctx.lineTo(cx, baseY - 52);
      ctx.moveTo(cx, baseY - 26);
      ctx.quadraticCurveTo(cx - 10, baseY - 40, cx - 16, baseY - 44);
      ctx.moveTo(cx, baseY - 34);
      ctx.quadraticCurveTo(cx - 8, baseY - 48, cx - 13, baseY - 56);
      ctx.moveTo(cx, baseY - 26);
      ctx.quadraticCurveTo(cx + 10, baseY - 40, cx + 16, baseY - 44);
      ctx.moveTo(cx, baseY - 34);
      ctx.quadraticCurveTo(cx + 8, baseY - 48, cx + 13, baseY - 56);
      ctx.stroke();

      // Dropping ♂ (blue) or ♀ (pink) badge above seedling
      if (revealT > 0.05) {
        const drop = easeOutBack(revealT);
        const by = baseY - 118 + drop * 34;
        ctx.save();
        ctx.globalAlpha = Math.min(1, revealT * 1.6);
        ctx.beginPath();
        ctx.arc(cx, by, 17, 0, Math.PI * 2);
        ctx.fillStyle = isMale ? "rgba(59, 130, 246, 0.28)" : "rgba(236, 72, 153, 0.28)";
        ctx.fill();
        ctx.strokeStyle = isMale ? "#60a5fa" : "#f472b6";
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.fillStyle = isMale ? "#bae6fd" : "#fbcfe8";
        ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isMale ? "♂" : "♀", cx, by + 1);
        ctx.restore();
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const p = isStatic() ? 1 : animT;

      const leftPad = 112;
      const rightPad = 16;
      const usableW = W - leftPad - rightPad;
      const stepX = usableW / COUNT;

      // Top header + high-contrast ♂/♀ legend (all >= 24px design)
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#eef4ff";
      ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("15 hurma fidanı (Q18 Şekil 4)", 14, 28);

      ctx.fillStyle = "#93c5fd";
      ctx.fillText("♂ Erkek (7): bant var", 14, 60);
      ctx.fillStyle = "#f9a8d4";
      ctx.fillText("♀ Dişi (8): bant yok", 316, 60);

      // Gel tank rectangle below seedlings
      const gelX = leftPad - 8;
      const gelY = 264;
      const gelW = usableW + 16;
      const gelH = 168;
      box(gelX, gelY, gelW, gelH, 14, "#051120", "rgba(52, 211, 153, 0.55)", 2);

      // Left axis single-line label for 186 bp (>= 24px)
      ctx.textAlign = "right";
      ctx.fillStyle = "#6ee7b7";
      ctx.font = '800 24px "Cascadia Mono", Consolas, monospace';
      ctx.fillText("186 bp", gelX - 8, gelY + 123);

      // High-contrast 186 bp dashed guide line (visible on projector)
      ctx.strokeStyle = "rgba(52, 211, 153, 0.78)";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(gelX + 4, gelY + 115);
      ctx.lineTo(gelX + gelW - 4, gelY + 115);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < COUNT; i++) {
        const well = i + 1;
        const isMale = MALES.has(well);
        const cx = leftPad + i * stepX + stepX * 0.5;

        const localRaw = (p * 1.55) - (i / COUNT) * 0.55;
        const bandT = easeOutCubic(localRaw);
        const badgeT = easeOutCubic((localRaw - 0.18) / 0.82);

        // Seedling above well
        drawSeedling(cx, 208, isMale, badgeT);

        // Well number 1..15 (>= 24px)
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = badgeT > 0.2 ? (isMale ? "#93c5fd" : "#fbcfe8") : "#cbd5e1";
        ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(String(well), cx, 246);

        // High-contrast gel well slot
        box(cx - 14, gelY + 16, 28, 11, 3, "#4b79b8", "#93c5fd", 1.3);

        // Band (186 bp) ONLY in male wells (2,3,5,7,11,13,15)
        if (isMale && bandT > 0.02) {
          const curY = gelY + 30 + (gelY + 115 - (gelY + 30)) * bandT;
          ctx.save();
          ctx.shadowColor = "#34d399";
          ctx.shadowBlur = 12;
          box(cx - 14, curY - 7, 28, 14, 4, "#34d399", "#ecfdf5", 1.2);
          ctx.restore();
        }
      }
    }

    function tick(ts) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (animT < 1) {
        animT = Math.min(1, animT + dt / 2.2);
      }
      draw();
      if (animT < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    }

    return {
      steps: 0,
      mount() {
        host.append(canvas);
        draw();
      },
      step() {
        draw();
      },
      reset() {
        animT = isStatic() ? 1 : 0;
        lastTs = 0;
        draw();
      },
      pause() {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastTs = 0;
      },
      resume() {
        if (!rafId && !isStatic() && animT < 1) {
          lastTs = 0;
          rafId = requestAnimationFrame(tick);
        }
      },
      destroy() {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        canvas.remove();
      }
    };
  });
})();
