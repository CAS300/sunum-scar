(() => {
  "use strict";

  const W = 780;
  const H = 430;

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
      ctx.lineWidth = 1.2;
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
      // Center stem
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 18);
      ctx.lineTo(cx, baseY - 52);
      // Left fronds
      ctx.moveTo(cx, baseY - 26);
      ctx.quadraticCurveTo(cx - 10, baseY - 40, cx - 16, baseY - 44);
      ctx.moveTo(cx, baseY - 34);
      ctx.quadraticCurveTo(cx - 8, baseY - 48, cx - 13, baseY - 56);
      // Right fronds
      ctx.moveTo(cx, baseY - 26);
      ctx.quadraticCurveTo(cx + 10, baseY - 40, cx + 16, baseY - 44);
      ctx.moveTo(cx, baseY - 34);
      ctx.quadraticCurveTo(cx + 8, baseY - 48, cx + 13, baseY - 56);
      ctx.stroke();

      // Dropping ♂ (blue) or ♀ (pink) badge above seedling
      if (revealT > 0.05) {
        const drop = easeOutBack(revealT);
        const by = baseY - 122 + drop * 38;
        ctx.save();
        ctx.globalAlpha = Math.min(1, revealT * 1.6);
        ctx.beginPath();
        ctx.arc(cx, by, 16, 0, Math.PI * 2);
        ctx.fillStyle = isMale ? "rgba(59, 130, 246, 0.25)" : "rgba(236, 72, 153, 0.25)";
        ctx.fill();
        ctx.strokeStyle = isMale ? "#60a5fa" : "#f472b6";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = isMale ? "#93c5fd" : "#f9a8d4";
        ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isMale ? "♂" : "♀", cx, by + 1);
        ctx.restore();
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const p = isStatic() ? 1 : animT;

      const leftPad = 88;
      const rightPad = 24;
      const usableW = W - leftPad - rightPad;
      const stepX = usableW / COUNT;

      // Top header legend
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#cbd5e1";
      ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("15 hurma fidanı (Q18 Şekil 4)", 18, 28);

      ctx.textAlign = "right";
      ctx.fillStyle = "#60a5fa";
      ctx.fillText("♂ Erkek (7): bant var", W - 250, 28);
      ctx.fillStyle = "#f472b6";
      ctx.fillText("♀ Dişi (8): bant yok", W - 18, 28);

      // Gel tank rectangle below seedlings
      const gelX = leftPad - 16;
      const gelY = 242;
      const gelW = usableW + 24;
      const gelH = 166;
      box(gelX, gelY, gelW, gelH, 14, "#051120", "rgba(52, 211, 153, 0.4)", 1.8);

      // Left axis label for 186 bp
      ctx.textAlign = "right";
      ctx.fillStyle = "#6ee7b7";
      ctx.font = '800 20px "Cascadia Mono", Consolas, monospace';
      ctx.fillText("186", gelX - 10, gelY + 108);
      ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("bp", gelX - 10, gelY + 129);

      // Pointer tick at 186 bp level
      ctx.strokeStyle = "rgba(52, 211, 153, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gelX + 4, gelY + 114);
      ctx.lineTo(gelX + gelW - 4, gelY + 114);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < COUNT; i++) {
        const well = i + 1;
        const isMale = MALES.has(well);
        const cx = leftPad + i * stepX + stepX * 0.5;

        // Staggered reveal left-to-right across 15 wells
        const localRaw = (p * 1.55) - (i / COUNT) * 0.55;
        const bandT = easeOutCubic(localRaw);
        const badgeT = easeOutCubic((localRaw - 0.18) / 0.82);

        // Seedling above well
        drawSeedling(cx, 186, isMale, badgeT);

        // Well number clearly between seedling pot and gel
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = badgeT > 0.2 ? (isMale ? "#93c5fd" : "#f9a8d4") : "#94a3b8";
        ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(String(well), cx, 224);

        // Gel well slot
        box(cx - 13, gelY + 16, 26, 9, 3, "#1e3a5f", null);

        // Band (186 bp) ONLY in male wells (2,3,5,7,11,13,15)
        if (isMale && bandT > 0.02) {
          const curY = gelY + 28 + (gelY + 114 - (gelY + 28)) * bandT;
          ctx.save();
          ctx.shadowColor = "#34d399";
          ctx.shadowBlur = 12;
          box(cx - 14, curY - 6, 28, 12, 4, "#34d399", "#ecfdf5", 1);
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
