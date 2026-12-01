(() => {
  "use strict";

  const W = 1040;
  const H = 810;

  window.registerScene("S3", host => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    let rafId = 0;
    let time = 0;
    let lastTs = 0;

    const isStatic = () => document.documentElement.dataset.static === "1";

    // Primer binding sites along DNA (x, strand: 0=top 1=bottom, looseMismatch: bool, phase)
    const primers = [
      { x: 118, strand: 0, mismatch: false, phase: 0.0 },
      { x: 256, strand: 1, mismatch: true,  phase: 1.1 },
      { x: 392, strand: 0, mismatch: true,  phase: 2.2 },
      { x: 520, strand: 1, mismatch: false, phase: 0.7 },
      { x: 648, strand: 0, mismatch: true,  phase: 3.1 },
      { x: 780, strand: 1, mismatch: true,  phase: 1.8 },
      { x: 888, strand: 0, mismatch: false, phase: 2.7 }
    ];

    // Two different gel band profiles for the SAME DNA sample
    const gel1Bands = [
      { y: 0.16, strong: true,  diff: false },
      { y: 0.29, strong: true,  diff: true  },
      { y: 0.43, strong: false, diff: true  },
      { y: 0.58, strong: true,  diff: false },
      { y: 0.73, strong: true,  diff: true  },
      { y: 0.87, strong: true,  diff: false }
    ];

    const gel2Bands = [
      { y: 0.16, strong: true,  diff: false },
      { y: 0.29, ghost:  true,  diff: true  }, // missing!
      { y: 0.38, strong: true,  diff: true  }, // extra spurious!
      { y: 0.58, strong: true,  diff: false },
      { y: 0.67, strong: false, diff: true  }, // extra!
      { y: 0.73, ghost:  true,  diff: true  }, // missing!
      { y: 0.87, strong: true,  diff: false }
    ];

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
    }

    function drawTopBinding(t) {
      // Panel header
      roundRect(24, 20, W - 48, 326, 18);
      ctx.fillStyle = "rgba(13, 25, 48, 0.86)";
      ctx.fill();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.34)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#fde68a";
      ctx.font = '700 25px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.fillText("10 nt RAPD primeri → genomda gevşek bağlanma", 48, 62);

      // Temperature pill
      roundRect(W - 224, 34, 176, 40, 20);
      ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
      ctx.fill();
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#fde68a";
      ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("~35 °C düşük", W - 136, 61);

      // DNA strands (orange top, blue bottom)
      const dnaX1 = 62;
      const dnaX2 = W - 62;
      const yTop = 166;
      const yBot = 236;

      // Strand labels
      ctx.font = '700 21px "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = "#fb923c";
      ctx.textAlign = "right";
      ctx.fillText("5'", dnaX1 - 10, yTop + 7);
      ctx.textAlign = "left";
      ctx.fillText("3'", dnaX2 + 10, yTop + 7);

      ctx.fillStyle = "#38bdf8";
      ctx.textAlign = "right";
      ctx.fillText("3'", dnaX1 - 10, yBot + 7);
      ctx.textAlign = "left";
      ctx.fillText("5'", dnaX2 + 10, yBot + 7);

      // Subtle base ticks
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 2;
      for (let x = dnaX1 + 14; x < dnaX2 - 10; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, yTop + 4);
        ctx.lineTo(x, yTop + 18);
        ctx.moveTo(x, yBot - 4);
        ctx.lineTo(x, yBot - 18);
        ctx.stroke();
      }

      // Main backbones
      ctx.lineCap = "round";
      ctx.strokeStyle = "#fb923c";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(dnaX1, yTop);
      ctx.lineTo(dnaX2, yTop);
      ctx.stroke();

      ctx.strokeStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(dnaX1, yBot);
      ctx.lineTo(dnaX2, yBot);
      ctx.stroke();

      // Short yellow primers wobbling / attaching loosely
      for (let i = 0; i < primers.length; i++) {
        const p = primers[i];
        const wobble = isStatic()
          ? (p.mismatch ? 14 : 3)
          : (p.mismatch ? 12 + Math.sin(t * 2.8 + p.phase) * 14 : 3 + Math.sin(t * 2.0 + p.phase) * 3);

        const pw = 66;
        const ph = 14;
        const py = p.strand === 0 ? (yTop - 28 - wobble) : (yBot + 14 + wobble);

        // Weak dashed H-bonds
        ctx.save();
        ctx.strokeStyle = p.mismatch ? "rgba(244, 63, 94, 0.72)" : "rgba(251, 191, 36, 0.72)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        for (let b = 0; b < 4; b++) {
          const bx = p.x + 8 + b * 16;
          ctx.beginPath();
          if (p.strand === 0) {
            ctx.moveTo(bx, py + ph);
            ctx.lineTo(bx, yTop - 4);
          } else {
            ctx.moveTo(bx, py);
            ctx.lineTo(bx, yBot + 4);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Yellow primer bar
        roundRect(p.x, py, pw, ph, 5);
        ctx.fillStyle = "#fbbf24";
        ctx.fill();
        ctx.strokeStyle = p.mismatch ? "#f43f5e" : "#fef08a";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Small mismatch indicator if loose
        if (p.mismatch) {
          ctx.fillStyle = "#fda4af";
          ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = "center";
          ctx.fillText("?", p.x + pw * 0.5, p.strand === 0 ? py - 8 : py + ph + 20);
        }
      }

      // Legend at bottom of top panel
      ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      roundRect(48, 304, 32, 12, 4);
      ctx.fillStyle = "#fbbf24";
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText("10 nt RAPD primeri", 92, 318);

      ctx.fillStyle = "#fda4af";
      ctx.fillText("? = kısmi uyum / kararsız bağlanma", 360, 318);
    }

    function drawGel(x, y, w, h, title, bands, migrateT) {
      // Gel outer frame
      roundRect(x, y, w, h, 18);
      ctx.fillStyle = "rgba(10, 20, 40, 0.92)";
      ctx.fill();
      ctx.strokeStyle = "rgba(116, 174, 255, 0.34)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Title
      ctx.fillStyle = "#e2e8f0";
      ctx.font = '700 25px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(title, x + w * 0.5, y + 40);

      // Gel slab
      const gx = x + 46;
      const gy = y + 60;
      const gw = w - 92;
      const gh = h - 88;
      roundRect(gx, gy, gw, gh, 12);
      ctx.fillStyle = "#081427";
      ctx.fill();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 3 wells
      const laneW = gw / 3;
      for (let lane = 0; lane < 3; lane++) {
        const lx = gx + lane * laneW + laneW * 0.5;
        roundRect(lx - 26, gy + 12, 52, 12, 3);
        ctx.fillStyle = "#1e3a5f";
        ctx.fill();

        // Draw bands in each lane (slight intensity variation across lanes)
        for (let b = 0; b < bands.length; b++) {
          const band = bands[b];
          const targetY = gy + 36 + band.y * (gh - 52);
          const curY = gy + 24 + (targetY - (gy + 24)) * migrateT;

          if (band.ghost) {
            if (migrateT > 0.7) {
              ctx.save();
              ctx.strokeStyle = "rgba(244, 63, 94, 0.65)";
              ctx.lineWidth = 2;
              ctx.setLineDash([5, 4]);
              roundRect(lx - 25, targetY - 4, 50, 9, 3);
              ctx.stroke();
              ctx.restore();
            }
            continue;
          }

          ctx.save();
          ctx.fillStyle = band.diff ? "#fbbf24" : "#38bdf8";
          ctx.globalAlpha = band.strong ? 0.92 : 0.58;
          ctx.shadowColor = band.diff ? "#fbbf24" : "#38bdf8";
          ctx.shadowBlur = band.diff ? 10 : 6;
          roundRect(lx - 25, curY - 4, 50, band.strong ? 9 : 6, 3);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      drawTopBinding(t);

      // Gel migration animation (smooth 2.2s run then hold)
      const cycle = isStatic() ? 1 : Math.min(1, (t % 5.5) / 1.8);
      const migrateT = 1 - Math.pow(1 - cycle, 3);

      const gelY = 374;
      const gelH = 414;
      const gelW = 426;
      drawGel(24, gelY, gelW, gelH, "Aynı örnek · Deneme 1", gel1Bands, migrateT);
      drawGel(W - 24 - gelW, gelY, gelW, gelH, "Aynı örnek · Deneme 2", gel2Bands, migrateT);

      // Center mismatch badge (≠)
      const cx = W * 0.5;
      const cy = gelY + gelH * 0.52;
      const pulse = isStatic() ? 1 : (0.94 + Math.sin(t * 4) * 0.06);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(244, 63, 94, 0.18)";
      ctx.fill();
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#fecdd3";
      ctx.font = '800 50px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("≠", 0, 2);
      ctx.restore();

      ctx.fillStyle = "#fda4af";
      ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Farklı desen", cx, cy + 72);
    }

    function tick(ts) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      time += dt;
      draw(time);
      rafId = requestAnimationFrame(tick);
    }

    return {
      steps: 0,
      mount() {
        host.append(canvas);
        draw(0);
      },
      step() {
        draw(isStatic() ? 10 : time);
      },
      reset() {
        time = 0;
        lastTs = 0;
        draw(0);
      },
      pause() {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastTs = 0;
      },
      resume() {
        if (!rafId && !isStatic()) {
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
