(() => {
  "use strict";

  const STAGE_W = 1920;
  const STAGE_H = 1080;
  const STRIPS = 6;
  const DURATION = 1050; // rewind; forward is multiplied by Paper.FORWARD_SLOWDOWN

  let activeOverlay = null;
  let reusableOverlay = null;
  let rafId = 0;
  let cachedPpt = null;

  function getReusableOverlay() {
    if (reusableOverlay) return reusableOverlay;
    const canvas = document.createElement("canvas");
    canvas.className = "s0-shatter-overlay";
    canvas.width = STAGE_W;
    canvas.height = STAGE_H;
    window.Paper.getPatterns(canvas.getContext("2d"));
    reusableOverlay = canvas;
    return canvas;
  }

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
      window.__paperActive = Math.max(0, (window.__paperActive || 0) - 1);
    }
  }

  function getOffice2007Snapshot() {
    if (cachedPpt) return cachedPpt;
    const off = document.createElement("canvas");
    off.width = STAGE_W;
    off.height = STAGE_H;
    const g = off.getContext("2d");

    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, STAGE_W, STAGE_H);

    const grad = g.createLinearGradient(0, 0, STAGE_W, 0);
    grad.addColorStop(0, "#1f497d");
    grad.addColorStop(0.62, "#4f81bd");
    grad.addColorStop(1, "#c6d9f1");
    g.fillStyle = grad;
    g.fillRect(0, 0, STAGE_W, 22);

    g.fillStyle = "#1f497d";
    g.font = '700 72px Calibri, "Segoe UI", Arial, sans-serif';
    g.fillText("Sekansı Tanımlanmış Çoğaltılmış Bölge (SCAR)", 128, 194);

    g.fillStyle = "#4f81bd";
    g.fillRect(128, 226, STAGE_W - 256, 4);

    g.font = '400 38px Calibri, "Segoe UI", Arial, sans-serif';
    g.fillText("Moleküler Markörler ve Analiz Yöntemleri · Eren Şahin", 128, 296);

    g.fillStyle = "#7f7f7f";
    g.font = '700 50px Calibri, Arial, sans-serif';
    g.fillText("•", 136, 412);
    g.fillStyle = "#3b3b3b";
    g.font = '400 42px Calibri, "Segoe UI", Arial, sans-serif';
    g.fillText('"15–30 bp primerin kullanıldığı PCR ile çoğaltılmış', 184, 410);
    g.fillText('DNA fragmentleridir."', 184, 470);

    // Crooked clipart DNA bottom-right
    g.save();
    g.translate(1600, 775);
    g.rotate(11 * Math.PI / 180);
    g.fillStyle = "#eef4fb";
    g.strokeStyle = "#95b3d7";
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(-142, -155, 284, 310, 16);
    g.fill();
    g.stroke();
    const rc = ["#808080", "#9bbb59", "#f79646", "#8064a2", "#4bacc6", "#9bbb59"];
    for (let i = 0; i < 6; i++) {
      const y = -104 + i * 42;
      g.strokeStyle = rc[i];
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(-60, y);
      g.lineTo(60, y);
      g.stroke();
    }
    g.strokeStyle = "#1f497d";
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(-64, -124);
    g.bezierCurveTo(-64, -46, 64, -46, 64, 0);
    g.bezierCurveTo(64, 46, -64, 46, -64, 124);
    g.stroke();
    g.strokeStyle = "#c0504d";
    g.beginPath();
    g.moveTo(64, -124);
    g.bezierCurveTo(64, -46, -64, -46, -64, 0);
    g.bezierCurveTo(-64, 46, 64, 46, 64, 124);
    g.stroke();
    g.restore();

    g.strokeStyle = "#d9d9d9";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(128, STAGE_H - 76);
    g.lineTo(STAGE_W - 128, STAGE_H - 76);
    g.stroke();
    g.fillStyle = "#7f7f7f";
    g.font = '400 26px Calibri, Arial, sans-serif';
    g.fillText("Moleküler Markörler ve Analiz Yöntemleri", 128, STAGE_H - 42);
    g.textAlign = "right";
    g.fillText("Slayt 1", STAGE_W - 128, STAGE_H - 42);

    cachedPpt = off;
    return off;
  }

  // Deterministic bidirectional scissors cut (reverse = false: S0->S1, reverse = true: S1->S0)
  function playScissorsTransition(reverse) {
    stopTransition();
    const stage = document.getElementById("stage");
    if (!stage || isStatic() || document.hidden) return;

    const Paper = window.Paper;
    const ppt = getOffice2007Snapshot();
    const canvas = getReusableOverlay();
    stage.append(canvas);
    activeOverlay = canvas;
    window.__paperActive = (window.__paperActive || 0) + 1;
    const ctx = canvas.getContext("2d");

    const stripW = STAGE_W / STRIPS;
    const rots = [-0.28, 0.21, -0.17, 0.14, -0.19, 0.24];
    const duration = DURATION * (reverse ? 1 : Paper.FORWARD_SLOWDOWN);
    const startTime = performance.now();

    function drawProgress(p) {
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      // p = 0 -> full intact Office 2007 slide; p = 1 -> all 6 strips fallen away revealing S1
      for (let i = STRIPS - 1; i >= 0; i--) {
        const delay = i * 0.10;
        const local = Paper.easeInOutCubic((p - delay) / 0.50);
        const sx = i * stripW;
        const dx = (i - 2.5) * 42 * local;
        const dy = 1320 * local * local;
        const rot = rots[i] * local;

        if (dy > STAGE_H + 340) continue;

        ctx.save();
        ctx.translate(sx + stripW * 0.5 + dx, STAGE_H * 0.5 + dy);
        ctx.rotate(rot);

        // Fast matte drop shadow (zero shadowBlur stall)
        ctx.fillStyle = "rgba(12, 18, 22, 0.24)";
        ctx.fillRect(-stripW * 0.5 - 8, -STAGE_H * 0.5 + 10, stripW, STAGE_H);

        ctx.drawImage(ppt, sx, 0, stripW, STAGE_H, -stripW * 0.5, -STAGE_H * 0.5, stripW, STAGE_H);

        ctx.strokeStyle = "rgba(180, 170, 155, 0.65)";
        ctx.lineWidth = 2;
        ctx.strokeRect(-stripW * 0.5, -STAGE_H * 0.5, stripW, STAGE_H);
        ctx.restore();
      }

      // Active scissors sweeping left-to-right across the seams
      if (p > 0.02 && p < 0.94) {
        const scX = 180 + p * 1640;
        const scY = 660 - Math.sin(p * Math.PI) * 260;
        const snip = 0.08 + Math.abs(Math.sin(p * Math.PI * 10)) * 0.24;
        // Dotted terracotta cut seam ahead of scissors
        ctx.save();
        ctx.strokeStyle = Paper.PAL.terracotta;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(scX, 0);
        ctx.lineTo(scX, Math.max(0, scY - 80));
        ctx.stroke();
        ctx.restore();
        Paper.drawScissors(ctx, scX, scY, -Math.PI * 0.5 + 0.14, snip, 1.32);
      }
    }

    function frame(now) {
      const overviewEl = document.getElementById("overview");
      const elapsed = now - startTime;
      if (elapsed >= duration || isStatic() || document.hidden || (overviewEl && !overviewEl.hidden)) {
        stopTransition();
        return;
      }
      const raw = elapsed / duration;
      drawProgress(reverse ? (1 - raw) : raw);
      rafId = requestAnimationFrame(frame);
    }

    drawProgress(reverse ? 1 : 0);
    rafId = requestAnimationFrame(frame);
  }

  let leavingFrom = null;
  let leavingDir = 0;

  document.addEventListener("slide:leave", event => {
    const { id, dir } = event.detail || {};
    leavingFrom = id;
    leavingDir = dir;
  });

  document.addEventListener("slide:enter", event => {
    const { id } = event.detail || {};
    if (leavingFrom === "S0" && id === "S1" && leavingDir === 1) {
      playScissorsTransition(false);
    } else if (leavingFrom === "S1" && id === "S0" && leavingDir === -1) {
      playScissorsTransition(true);
    } else {
      stopTransition();
    }
    leavingFrom = null;
    leavingDir = 0;
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopTransition();
  });

  window.registerScene("S0", () => ({
    steps: 0,
    mount() { getOffice2007Snapshot(); getReusableOverlay(); },
    step() {},
    reset() {},
    pause() {},
    resume() {},
    destroy() { stopTransition(); }
  }));
})();
