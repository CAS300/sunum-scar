(() => {
  "use strict";

  const W = 1050;
  const H = 840;

  // Exact hoca_s36.png F2 gel patterns (LOCKED — DO NOT CHANGE)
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

  function easeOutCubic(t) {
    const x = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - x, 3);
  }

  window.registerScene("S12", host => {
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

    function laneX(idx) {
      if (idx === 0) return 96;
      if (idx === 1) return 174;
      return 294 + (idx - 2) * 74;
    }

    function drawPanelHeader(y, title, accentColor, subtitle) {
      ctx.textAlign = "left";
      ctx.fillStyle = accentColor;
      ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(title, 36, y);

      ctx.textAlign = "right";
      ctx.fillStyle = "#dbeafe";
      ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(subtitle, W - 36, y);
    }

    function drawCodominant(p) {
      const py = 20, ph = 392;
      box(20, py, W - 40, ph, 20, "rgba(9, 22, 42, 0.92)", "rgba(52, 211, 153, 0.5)", 2);
      drawPanelHeader(py + 44, "Ko-dominant Markör", "#6ee7b7", "Heterozigot (2, 3, 5, 7, 8): iki bant → ayrılır");

      // High-contrast group headers (>= 24px)
      ctx.textAlign = "center";
      ctx.fillStyle = "#dbeafe";
      ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Ebeveynler", 135, py + 84);
      ctx.fillText("F2 Bitkileri", 627, py + 84);

      const gx = 42, gy = py + 98, gw = W - 84, gh = 228;
      box(gx, gy, gw, gh, 14, "#061224", "rgba(56, 189, 248, 0.35)", 1.6);

      ctx.strokeStyle = "rgba(186, 230, 253, 0.38)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(234, gy + 12);
      ctx.lineTo(234, gy + gh - 12);
      ctx.stroke();
      ctx.setLineDash([]);

      const wellY = gy + 50;
      const topBandY = gy + 120;
      const botBandY = gy + 178;

      for (let i = 0; i < CODOM.length; i++) {
        const lane = CODOM[i];
        const x = laneX(i);
        const isHet = lane.top && lane.bot;
        const laneP = easeOutCubic((p * 1.45) - i * 0.045);

        if (isHet) {
          box(x - 28, gy + 8, 56, gh - 16, 10, "rgba(52, 211, 153, 0.13)", "rgba(52, 211, 153, 0.42)", 1.3);
        }

        // Parent labels match their band colors: A = blue (#38bdf8), B = orange (#fb923c)
        let labelColor = "#e2e8f0";
        if (lane.label === "A") labelColor = "#38bdf8";
        else if (lane.label === "B") labelColor = "#fb923c";
        else if (isHet) labelColor = "#6ee7b7";

        ctx.textAlign = "center";
        ctx.fillStyle = labelColor;
        ctx.font = '800 25px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(lane.label, x, gy + 35);

        // High-contrast well slot bar
        box(x - 20, wellY, 40, 11, 3, "#4b79b8", "#93c5fd", 1.2);

        if (lane.top && laneP > 0.01) {
          const curY = wellY + 12 + (topBandY - (wellY + 12)) * laneP;
          ctx.save();
          ctx.shadowColor = "#38bdf8";
          ctx.shadowBlur = 10;
          box(x - 21, curY - 7, 42, 14, 4, "#38bdf8", "#e0f2fe", 1);
          ctx.restore();
        }

        if (lane.bot && laneP > 0.01) {
          const curY = wellY + 12 + (botBandY - (wellY + 12)) * laneP;
          ctx.save();
          ctx.shadowColor = "#fb923c";
          ctx.shadowBlur = 10;
          box(x - 21, curY - 7, 42, 14, 4, "#fb923c", "#ffedd5", 1);
          ctx.restore();
        }
      }

      // Bottom legend row (>= 24px)
      const ly = py + 365;
      ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      box(42, ly - 15, 28, 12, 3, "#38bdf8", null);
      ctx.fillStyle = "#bae6fd";
      ctx.fillText("Üst bant (A: 4, 6, 9)", 80, ly - 1);

      box(350, ly - 15, 28, 12, 3, "#fb923c", null);
      ctx.fillStyle = "#fed7aa";
      ctx.fillText("Alt bant (B: 1, 10)", 388, ly - 1);

      box(634, ly - 15, 28, 12, 3, "rgba(52, 211, 153, 0.35)", "#34d399", 1.5);
      ctx.fillStyle = "#a7f3d0";
      ctx.fillText("İki bant (2, 3, 5, 7, 8)", 672, ly - 1);
    }

    function drawDominant(p) {
      const py = 432, ph = 388;
      box(20, py, W - 40, ph, 20, "rgba(9, 22, 42, 0.92)", "rgba(251, 191, 36, 0.45)", 2);
      drawPanelHeader(py + 44, "Dominant Markör", "#fde68a", "Bant var / yok → heterozigot ayrılamaz");

      // High-contrast group headers (>= 24px)
      ctx.textAlign = "center";
      ctx.fillStyle = "#dbeafe";
      ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Ebeveynler", 135, py + 84);
      ctx.fillText("F2 Bitkileri", 627, py + 84);

      const gx = 42, gy = py + 98, gw = W - 84, gh = 222;
      box(gx, gy, gw, gh, 14, "#061224", "rgba(251, 191, 36, 0.32)", 1.6);

      ctx.strokeStyle = "rgba(186, 230, 253, 0.38)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(234, gy + 12);
      ctx.lineTo(234, gy + gh - 12);
      ctx.stroke();
      ctx.setLineDash([]);

      const wellY = gy + 50;
      const bandY = gy + 150;

      for (let i = 0; i < DOM.length; i++) {
        const lane = DOM[i];
        const x = laneX(i);
        const laneP = easeOutCubic((p * 1.45) - 0.12 - i * 0.045);

        ctx.textAlign = "center";
        // High-contrast lane numbers even for absent lanes (3, 6, 7, 10)
        ctx.fillStyle = lane.parent ? "#fde68a" : (lane.has ? "#fef08a" : "#cbd5e1");
        ctx.font = '800 25px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(lane.label, x, gy + 35);

        // High-contrast well slot bar
        box(x - 20, wellY, 40, 11, 3, "#4b79b8", "#93c5fd", 1.2);

        if (lane.has && laneP > 0.01) {
          const curY = wellY + 12 + (bandY - (wellY + 12)) * laneP;
          ctx.save();
          ctx.shadowColor = "#fbbf24";
          ctx.shadowBlur = 10;
          box(x - 21, curY - 7, 42, 14, 4, "#fbbf24", "#fef9c3", 1);
          ctx.restore();
        } else if (!lane.has && laneP > 0.5) {
          // High-contrast em-dash for absent bands (>= 24px)
          ctx.fillStyle = "#cbd5e1";
          ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
          ctx.fillText("—", x, bandY + 8);
        }
      }

      // Bottom legend row (>= 24px, high contrast)
      const ly = py + 360;
      ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      box(42, ly - 15, 28, 12, 3, "#fbbf24", null);
      ctx.fillStyle = "#fde68a";
      ctx.fillText("Var (B · 1, 2, 4, 5, 8, 9)", 80, ly - 1);

      ctx.fillStyle = "#dbeafe";
      ctx.fillText("—  Yok (A · 3, 6, 7, 10)", 452, ly - 1);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const p = isStatic() ? 1 : animT;
      drawCodominant(p);
      drawDominant(p);
    }

    function tick(ts) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (animT < 1) {
        animT = Math.min(1, animT + dt / 1.8);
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
