(() => {
  "use strict";

  const STAGE_W = 1920;
  const STAGE_H = 1080;
  const COLS = 24;
  const ROWS = 14;
  const DURATION = 2350; // <= 2.5s

  let playedOnce = false;
  let activeOverlay = null;
  let rafId = 0;

  function isStatic() {
    return document.documentElement.dataset.static === "1";
  }

  function stopTransition() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
  }

  function renderFakePptSnapshot() {
    const off = document.createElement("canvas");
    off.width = STAGE_W;
    off.height = STAGE_H;
    const ctx = off.getContext("2d");

    // White PPT background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // Top Office 2007 gradient bar
    const grad = ctx.createLinearGradient(0, 0, STAGE_W, 0);
    grad.addColorStop(0, "#1f497d");
    grad.addColorStop(0.62, "#4f81bd");
    grad.addColorStop(1, "#c6d9f1");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_W, 20);

    // Title
    ctx.fillStyle = "#1f497d";
    ctx.font = '700 74px Calibri, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Sekansı Tanımlanmış Çoğaltılmış Bölge (SCAR)", 128, 192);

    // Blue rule
    ctx.fillStyle = "#4f81bd";
    ctx.fillRect(128, 224, STAGE_W - 256, 4);

    // Subtitle
    ctx.font = '400 38px Calibri, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Moleküler Markörler ve Analiz Yöntemleri · Eren Şahin", 128, 294);

    // Bullet
    ctx.fillStyle = "#7f7f7f";
    ctx.font = '700 52px Calibri, "Segoe UI", Arial, sans-serif';
    ctx.fillText("•", 138, 412);
    ctx.fillStyle = "#3b3b3b";
    ctx.font = '400 42px Calibri, "Segoe UI", Arial, sans-serif';
    ctx.fillText('"15–30 bp primerin kullanıldığı PCR ile çoğaltılmış', 184, 410);
    ctx.fillText('DNA fragmentleridir."', 184, 470);

    // Crooked DNA clipart card
    ctx.save();
    ctx.translate(1630, 790);
    ctx.rotate(11 * Math.PI / 180);
    ctx.fillStyle = "#eef4fb";
    ctx.strokeStyle = "#95b3d7";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-145, -160, 290, 320, 18);
    ctx.fill();
    ctx.stroke();

    const rungCols = ["#808080", "#9bbb59", "#f79646", "#8064a2", "#4bacc6", "#9bbb59"];
    for (let i = 0; i < 6; i++) {
      const y = -110 + i * 44;
      ctx.strokeStyle = rungCols[i];
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-64, y);
      ctx.lineTo(64, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "#1f497d";
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(-68, -130);
    ctx.bezierCurveTo(-68, -50, 68, -50, 68, 0);
    ctx.bezierCurveTo(68, 50, -68, 50, -68, 130);
    ctx.stroke();

    ctx.strokeStyle = "#c0504d";
    ctx.beginPath();
    ctx.moveTo(68, -130);
    ctx.bezierCurveTo(68, -50, -68, -50, -68, 0);
    ctx.bezierCurveTo(-68, 50, 68, 50, 68, 130);
    ctx.stroke();
    ctx.restore();

    // Footer
    ctx.strokeStyle = "#d9d9d9";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, STAGE_H - 76);
    ctx.lineTo(STAGE_W - 128, STAGE_H - 76);
    ctx.stroke();
    ctx.fillStyle = "#7f7f7f";
    ctx.font = '400 26px Calibri, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Moleküler Markörler ve Analiz Yöntemleri", 128, STAGE_H - 42);
    ctx.textAlign = "right";
    ctx.fillText("Slayt 1", STAGE_W - 128, STAGE_H - 42);

    return off;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutQuart(t) {
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }

  function playShatterToDna() {
    stopTransition();
    const stage = document.getElementById("stage");
    if (!stage) return;

    const snapshot = renderFakePptSnapshot();
    const canvas = document.createElement("canvas");
    canvas.className = "s0-shatter-overlay";
    canvas.width = STAGE_W;
    canvas.height = STAGE_H;
    stage.append(canvas);
    activeOverlay = canvas;
    const ctx = canvas.getContext("2d");

    const tileW = STAGE_W / COLS;
    const tileH = STAGE_H / ROWS;
    const tiles = [];
    const total = COLS * ROWS;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const idx = r * COLS + c;
        const sx = c * tileW;
        const sy = r * tileH;
        const cx = sx + tileW * 0.5;
        const cy = sy + tileH * 0.5;
        const dx = cx - STAGE_W * 0.5;
        const dy = cy - STAGE_H * 0.5;
        const dist = Math.hypot(dx, dy) / Math.hypot(STAGE_W * 0.5, STAGE_H * 0.5);

        // Deterministic pseudo-random per tile
        const seed = Math.sin(idx * 12.9898 + 78.233) * 43758.5453;
        const rand1 = seed - Math.floor(seed);
        const seed2 = Math.sin(idx * 39.346 + 11.135) * 24634.6345;
        const rand2 = seed2 - Math.floor(seed2);

        const angle = Math.atan2(dy, dx) + (rand1 - 0.5) * 0.9;
        const burst = 260 + rand2 * 520;

        // DNA helix target mapping
        const role = idx % 3; // 0: strand A (orange), 1: strand B (blue), 2: base pair rung
        const norm = idx / total;
        const phase = norm * Math.PI * 5.2;

        tiles.push({
          sx, sy, cx, cy,
          delay: dist * 0.22 + rand1 * 0.1,
          scatterX: cx + Math.cos(angle) * burst,
          scatterY: cy + Math.sin(angle) * burst,
          rot: (rand1 - 0.5) * 6.5,
          role,
          norm,
          phase,
          color: role === 0 ? "#fb923c" : role === 1 ? "#38bdf8" : (idx % 2 === 0 ? "#34d399" : "#fbbf24")
        });
      }
    }

    const startTime = performance.now();

    function frame(now) {
      const elapsed = now - startTime;
      const overviewEl = document.getElementById("overview");
      if (elapsed >= DURATION || isStatic() || document.hidden || (overviewEl && !overviewEl.hidden)) {
        stopTransition();
        return;
      }

      const p = elapsed / DURATION;
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      // Phase 1: 0 .. 0.16 (0..376ms) — Bullet trembles on the fake PPT slide
      if (p < 0.16) {
        const local = p / 0.16;
        ctx.drawImage(snapshot, 0, 0);
        // Jitter the bullet region
        const shakeX = Math.sin(local * 56) * (6 + local * 10);
        const shakeY = Math.cos(local * 44) * (3 + local * 5);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(110, 345, 1180, 160);
        ctx.drawImage(snapshot, 110, 345, 1180, 160, 110 + shakeX, 345 + shakeY, 1180, 160);
        // Subtle crack lines radiating from bullet
        ctx.strokeStyle = `rgba(31, 73, 125, ${local * 0.55})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(420, 420);
        ctx.lineTo(310, 340);
        ctx.moveTo(420, 420);
        ctx.lineTo(570, 490);
        ctx.moveTo(420, 420);
        ctx.lineTo(480, 310);
        ctx.stroke();
      } else {
        // Dark lab void fades in as slide shatters, then fades out at the end to reveal S1
        let bgAlpha = 1;
        if (p < 0.28) bgAlpha = (p - 0.16) / 0.12;
        else if (p > 0.80) bgAlpha = Math.max(0, 1 - (p - 0.80) / 0.20);

        ctx.save();
        ctx.globalAlpha = bgAlpha;
        ctx.fillStyle = "#060b16";
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
        ctx.restore();

        // Global fade at the very end
        const endFade = p > 0.82 ? Math.max(0, 1 - (p - 0.82) / 0.18) : 1;
        const spin = (p - 0.45) * 4.5;

        // Draw subtle connecting helix backbone lines during coalescence
        if (p > 0.56) {
          const lineAlpha = Math.min(1, (p - 0.56) / 0.18) * endFade * 0.5;
          ctx.save();
          ctx.globalAlpha = lineAlpha;
          for (let s = 0; s < 2; s++) {
            ctx.strokeStyle = s === 0 ? "#fb923c" : "#38bdf8";
            ctx.lineWidth = 4;
            ctx.beginPath();
            for (let k = 0; k <= 80; k++) {
              const u = k / 80;
              const hx = 280 + u * 1360;
              const hy = STAGE_H * 0.5 + Math.sin(u * Math.PI * 5.2 + spin + s * Math.PI) * 165;
              if (k === 0) ctx.moveTo(hx, hy);
              else ctx.lineTo(hx, hy);
            }
            ctx.stroke();
          }
          ctx.restore();
        }

        for (let i = 0; i < tiles.length; i++) {
          const tile = tiles[i];
          // Phase 2: shatter (0.16 -> 0.50)
          const shatterRaw = (p - 0.16 - tile.delay * 0.35) / 0.28;
          const shatterT = easeOutCubic(Math.max(0, Math.min(1, shatterRaw)));

          // Phase 3: coalesce into DNA helix (0.48 -> 0.84)
          const helixRaw = (p - 0.48 - tile.delay * 0.22) / 0.32;
          const helixT = easeInOutQuart(Math.max(0, Math.min(1, helixRaw)));

          // DNA helix target position
          const hx = 280 + tile.norm * 1360;
          const sinA = Math.sin(tile.phase + spin);
          const sinB = Math.sin(tile.phase + spin + Math.PI);
          let hy;
          if (tile.role === 0) hy = STAGE_H * 0.5 + sinA * 165;
          else if (tile.role === 1) hy = STAGE_H * 0.5 + sinB * 165;
          else hy = STAGE_H * 0.5 + (sinA + (tile.norm % 0.1) * 0.5) * 85;

          const mx = tile.cx + (tile.scatterX - tile.cx) * shatterT;
          const my = tile.cy + (tile.scatterY - tile.cy) * shatterT;
          const x = mx + (hx - mx) * helixT;
          const y = my + (hy - my) * helixT;

          const scale = (1 - shatterT * 0.35) * (1 - helixT * 0.72);
          const angle = tile.rot * shatterT * (1 - helixT);

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(angle);
          ctx.globalAlpha = endFade;

          if (helixT < 0.62) {
            ctx.globalAlpha = endFade * (1 - helixT * 1.15);
            ctx.drawImage(
              snapshot,
              tile.sx, tile.sy, tileW, tileH,
              -tileW * 0.5 * scale, -tileH * 0.5 * scale,
              tileW * scale, tileH * scale
            );
          }

          if (helixT > 0.18) {
            const beadAlpha = Math.min(1, (helixT - 0.18) / 0.45) * endFade;
            ctx.globalAlpha = beadAlpha;
            const radius = tile.role === 2 ? 4.5 : 7.5;
            ctx.fillStyle = tile.color;
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
  }

  document.addEventListener("slide:leave", event => {
    const { id, dir } = event.detail || {};
    if (id === "S0" && dir === 1 && !playedOnce && !isStatic() && !document.hidden) {
      playedOnce = true;
      playShatterToDna();
    } else if (id === "S1") {
      stopTransition();
    }
  });

  document.addEventListener("slide:enter", event => {
    const { id } = event.detail || {};
    if (id !== "S1") stopTransition();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopTransition();
  });

  window.registerScene("S0", () => ({
    steps: 0,
    mount() {},
    step() {},
    reset() {},
    pause() {},
    resume() {},
    destroy() { stopTransition(); }
  }));
})();
