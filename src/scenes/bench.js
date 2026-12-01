(() => {
  "use strict";

  const W = 1176;
  const H = 840;

  // Consistent color dictionary
  const C = {
    rapd:   "#fbbf24", // yellow
    scar:   "#34d399", // green
    target: "#f43f5e", // red ring
    dnaA:   "#fb923c", // orange strand
    dnaB:   "#38bdf8", // blue strand
    text:   "#eef4ff",
    soft:   "#b8cae6",
    muted:  "#8ea5c9",
    panel:  "rgba(13, 25, 48, 0.88)",
    border: "rgba(116, 174, 255, 0.34)"
  };

  // RAPD gel bands matching hoca_s20.png (lanes 1(+), 2(-), 3(+); target at y=0.46)
  const RAPD_LANES = [
    { label: "1 (+)", trait: true,  bands: [0.14, 0.30, 0.46, 0.60, 0.74, 0.89] },
    { label: "2 (−)", trait: false, bands: [0.14, 0.60, 0.74, 0.89] },
    { label: "3 (+)", trait: true,  bands: [0.14, 0.30, 0.46, 0.60, 0.74, 0.89] }
  ];
  const TARGET_Y = 0.46;

  // Deterministic Sanger trace sequence (first 10 nt = RAPD, middle = insert, last 10 nt = RAPD)
  const SEQ_LEFT  = "GTTTCGCTCC";
  const SEQ_MID   = "AGTGCATGCTAGCTAG";
  const SEQ_RIGHT = "GGAGCGAAAC";
  const FULL_SEQ  = SEQ_LEFT + SEQ_MID + SEQ_RIGHT; // 36 bases displayed clearly
  const BASE_COLOR = { A: "#34d399", C: "#38bdf8", G: "#fbbf24", T: "#f43f5e" };

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  }

  function easeInOutCubic(t) {
    const x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  window.registerScene("bench", host => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    let currentStep = 1;
    let animT = 1;
    let idleTime = 0;
    let lastTs = 0;
    let rafId = 0;

    const isStatic = () => document.documentElement.dataset.static === "1";

    function box(x, y, w, h, r, fill, stroke, lw = 1.5) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    }

    function arrow(x1, y1, x2, y2, color, lw = 3.5) {
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const head = 14;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2 - Math.cos(ang) * 8, y2 - Math.sin(ang) * 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
      ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawBenchGrid() {
      ctx.clearRect(0, 0, W, H);
      // Subtle workbench ruler ticks along top and bottom edges
      ctx.strokeStyle = "rgba(116, 174, 255, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 48; x < W; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 48; y < H; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    }

    // -----------------------------------------------------------------------
    // STEP 1 (S5) — RAPD gel: find polymorphic candidate band
    // -----------------------------------------------------------------------
    function drawStep1(p, idle) {
      const migrate = easeOutCubic(Math.min(1, p / 0.65));
      const ringT = easeOutCubic(Math.max(0, (p - 0.55) / 0.45));

      // Header badge
      ctx.textAlign = "left";
      ctx.fillStyle = C.rapd;
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("RAPD Jeli · Rastgele 10 nt Primerler", 46, 56);

      // Gel tank
      const gx = 104, gy = 92, gw = 540, gh = 678;
      box(gx, gy, gw, gh, 22, "#071326", "rgba(56, 189, 248, 0.4)", 2);

      // Polarity labels
      ctx.fillStyle = "#93c5fd";
      ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("−", gx - 34, gy + 46);
      ctx.fillText("+", gx - 34, gy + gh - 24);
      arrow(gx - 34, gy + 74, gx - 34, gy + gh - 64, "rgba(147, 197, 253, 0.45)", 3);

      // Lane headers & wells
      const laneW = gw / 3;
      let targetCenterX = 0;
      let targetCenterY = 0;

      for (let i = 0; i < 3; i++) {
        const lane = RAPD_LANES[i];
        const lx = gx + i * laneW + laneW * 0.5;

        ctx.fillStyle = lane.trait ? "#a7f3d0" : "#cbd5e1";
        ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(lane.label, lx, gy + 42);

        // Well slot
        box(lx - 46, gy + 58, 92, 16, 4, "#1e3a5f", "rgba(148, 163, 184, 0.4)", 1);

        // Bands migrating down
        for (let b = 0; b < lane.bands.length; b++) {
          const frac = lane.bands[b];
          const isTarget = Math.abs(frac - TARGET_Y) < 0.01;
          const destY = gy + 96 + frac * (gh - 134);
          const curY = gy + 74 + (destY - (gy + 74)) * migrate;

          ctx.save();
          ctx.fillStyle = isTarget ? C.rapd : C.dnaB;
          ctx.shadowColor = isTarget ? C.rapd : C.dnaB;
          ctx.shadowBlur = isTarget ? 14 : 7;
          box(lx - 42, curY - 6, 84, isTarget ? 13 : 10, 4, ctx.fillStyle, null);
          ctx.restore();

          if (isTarget && i === 2) {
            targetCenterX = lx;
            targetCenterY = destY;
          }
        }
      }

      // Animated red target ring around Lane 3 polymorphic band (matching hoca_s20.png)
      if (ringT > 0.01) {
        const pulse = isStatic() ? 1 : 1 + Math.sin(idle * 4) * 0.04;
        ctx.save();
        ctx.translate(targetCenterX, targetCenterY);
        ctx.scale(pulse, pulse);
        ctx.strokeStyle = C.target;
        ctx.lineWidth = 5;
        ctx.shadowColor = C.target;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.ellipse(0, 0, 62, 26, 0, 0, Math.PI * 2 * ringT);
        ctx.stroke();
        ctx.restore();
      }

      // Right callout panel explaining target band
      const cx = 716, cy = 224, cw = 420, ch = 350;
      box(cx, cy, cw, ch, 20, C.panel, C.border, 1.5);

      ctx.textAlign = "left";
      ctx.fillStyle = "#fda4af";
      ctx.font = '800 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Aday Polimorfik Bant", cx + 28, cy + 54);

      ctx.fillStyle = C.text;
      ctx.font = '500 25px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("• Kuyucuk 1 (+) ve 3 (+) : var", cx + 28, cy + 114);
      ctx.fillText("• Kuyucuk 2 (−) : yok", cx + 28, cy + 158);
      ctx.fillStyle = C.soft;
      ctx.fillText("Özellikle ilişkili bu bant", cx + 28, cy + 224);
      ctx.fillText("SCAR'a dönüştürülecek.", cx + 28, cy + 262);

      // Legend pill inside callout
      box(cx + 28, cy + 286, 360, 42, 12, "rgba(244, 63, 94, 0.16)", C.target, 1.5);
      ctx.fillStyle = "#fecdd3";
      ctx.font = '700 23px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Kırmızı halka = hedef bant", cx + 208, cy + 314);

      // Clean pointer arrow from callout to red ring (no text overlap)
      if (ringT > 0.3) {
        arrow(cx - 12, targetCenterY, targetCenterX + 74, targetCenterY, C.target, 4);
      }
    }

    // -----------------------------------------------------------------------
    // STEP 2 (S6) — Excise band from gel & purify in tube
    // -----------------------------------------------------------------------
    function drawStep2(p, idle) {
      const cutT = easeInOutCubic(Math.min(1, p / 0.45));
      const moveT = easeInOutCubic(Math.max(0, (p - 0.38) / 0.42));
      const glowT = easeOutCubic(Math.max(0, (p - 0.72) / 0.28));

      ctx.textAlign = "left";
      ctx.fillStyle = C.dnaB;
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("UV Jel Kesimi → Mikrosantrifüj Tüpü → DNA Saflaştırma", 46, 56);

      // Left: UV gel block closeup
      const gx = 54, gy = 128, gw = 430, gh = 610;
      box(gx, gy, gw, gh, 22, "#07152a", "rgba(56, 189, 248, 0.45)", 2);
      ctx.fillStyle = "#93c5fd";
      ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Agaroz / Poliakrilamit Jel", gx + gw * 0.5, gy + 44);

      // Context bands in zoomed lane
      const bandPositions = [216, 314, 412, 524, 628];
      for (let i = 0; i < bandPositions.length; i++) {
        const by = bandPositions[i];
        if (i === 2) continue; // target band handled separately
        box(gx + 130, by, 170, 14, 5, "rgba(56, 189, 248, 0.45)", null);
      }

      // Excised target band origin slot
      const origX = gx + 125;
      const origY = 404;
      // Dashed cutout hole once lifted
      if (moveT > 0.05) {
        ctx.save();
        ctx.strokeStyle = "rgba(244, 63, 94, 0.7)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        box(origX - 10, origY - 12, 200, 46, 8, "rgba(244, 63, 94, 0.08)", "rgba(244, 63, 94, 0.7)", 2.5);
        ctx.restore();
      } else {
        // Red ring before cut
        ctx.strokeStyle = C.target;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(origX + 90, origY + 10, 118, 34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Scalpel slicing along the target band during cutT
      const scalpelX = origX - 20 + cutT * 220;
      const scalpelY = origY - 14 - Math.sin(cutT * Math.PI) * 14;
      const scalpelAlpha = moveT > 0.4 ? Math.max(0.25, 1 - (moveT - 0.4) * 1.4) : 1;
      ctx.save();
      ctx.globalAlpha = scalpelAlpha;
      ctx.translate(scalpelX, scalpelY);
      ctx.rotate(-0.55);
      // Blade
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(54, -14);
      ctx.lineTo(54, 4);
      ctx.closePath();
      ctx.fill();
      // Handle
      box(52, -12, 130, 18, 6, "#64748b", "#cbd5e1", 1.5);
      ctx.restore();

      // Right: Microcentrifuge (Eppendorf) tube
      const tx = 860, ty = 210;
      // Tube cap (open)
      ctx.save();
      ctx.strokeStyle = "#94a3b8";
      ctx.fillStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(tx - 92, ty - 54, 108, 22, 8);
      ctx.fill();
      ctx.stroke();

      // Tube conical body
      ctx.beginPath();
      ctx.moveTo(tx - 88, ty);
      ctx.lineTo(tx + 88, ty);
      ctx.lineTo(tx + 82, ty + 230);
      ctx.quadraticCurveTo(tx + 72, ty + 390, tx, ty + 420);
      ctx.quadraticCurveTo(tx - 72, ty + 390, tx - 82, ty + 230);
      ctx.closePath();
      ctx.fillStyle = "rgba(18, 36, 66, 0.72)";
      ctx.fill();
      ctx.strokeStyle = "#93c5fd";
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Buffer liquid inside bottom of tube
      ctx.save();
      ctx.clip();
      const liqY = ty + 245;
      ctx.fillStyle = glowT > 0.2 ? "rgba(52, 211, 153, 0.26)" : "rgba(56, 189, 248, 0.22)";
      ctx.fillRect(tx - 95, liqY, 190, 200);
      ctx.strokeStyle = glowT > 0.2 ? C.scar : C.dnaB;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tx - 85, liqY);
      ctx.quadraticCurveTo(tx, liqY + Math.sin(idle * 3) * 5, tx + 85, liqY);
      ctx.stroke();
      ctx.restore();
      ctx.restore();

      // Moving gel slice -> drops into tube!
      const sx0 = origX + 90, sy0 = origY + 10;
      const sx1 = tx, sy1 = ty + 318;
      const pieceX = sx0 + (sx1 - sx0) * moveT;
      const pieceY = sy0 + (sy1 - sy0) * moveT - Math.sin(moveT * Math.PI) * 260;

      // Dashed trajectory arc
      ctx.save();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(sx0 + 100, sy0 - 40);
      ctx.quadraticCurveTo((sx0 + sx1) * 0.5, 96, tx, ty - 18);
      ctx.stroke();
      ctx.restore();

      // Gel slice cube
      const sliceScale = 1 - glowT * 0.35;
      ctx.save();
      ctx.translate(pieceX, pieceY);
      ctx.scale(sliceScale, sliceScale);
      box(-88, -14, 176, 28, 6, "rgba(251, 191, 36, 0.24)", C.target, 2.5);
      box(-74, -6, 148, 12, 4, C.rapd, null);
      ctx.restore();

      // Purified DNA strands emerging cleanly below/inside tube
      if (glowT > 0.1) {
        ctx.save();
        ctx.globalAlpha = glowT;
        for (let k = 0; k < 2; k++) {
          const dy = ty + 280 + k * 28;
          ctx.strokeStyle = k === 0 ? C.dnaA : C.dnaB;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(tx - 44, dy);
          ctx.lineTo(tx + 44, dy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Clean tube label
      box(656, 680, 412, 72, 16, C.panel, glowT > 0.4 ? C.scar : C.border, 2);
      ctx.fillStyle = "#d1fae5";
      ctx.font = '700 25px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Tüpte Saflaştırılmış DNA", 862, 725);
    }

    // -----------------------------------------------------------------------
    // STEP 3 (S7) — Clone: Plasmid ligation -> E. coli -> White colony
    // -----------------------------------------------------------------------
    function drawStep3(p, idle) {
      const s1 = easeOutCubic(Math.min(1, p / 0.38));
      const s2 = easeOutCubic(Math.max(0, (p - 0.28) / 0.38));
      const s3 = easeOutCubic(Math.max(0, (p - 0.56) / 0.44));

      ctx.textAlign = "left";
      ctx.fillStyle = C.scar;
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Plazmid Ligasyonu → E. coli Transformasyonu → Beyaz Koloni Seçimi", 46, 56);

      // 3 clean stage boxes
      const yTop = 104, boxH = 668, boxW = 340;
      const x1 = 36, x2 = 418, x3 = 800;

      // Stage 1: Plasmid + Insert ligation
      box(x1, yTop, boxW, boxH, 20, C.panel, C.border, 1.5);
      ctx.fillStyle = "#bae6fd";
      ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("1. Plazmid + Ligasyon", x1 + boxW * 0.5, yTop + 48);

      const pcx = x1 + boxW * 0.5, pcy = yTop + 335, pr = 112;
      // Plasmid backbone arc (leaves gap at top for insert)
      ctx.strokeStyle = C.dnaB;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(pcx, pcy, pr, -Math.PI * 0.28, Math.PI * 1.28);
      ctx.stroke();

      // lacZ marker arc label cleanly below ring
      ctx.fillStyle = C.muted;
      ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Plazmid vektör (lacZ)", pcx, pcy + pr + 54);

      // Insert fragment sliding smoothly into the top gap
      const insOffsetY = (1 - s1) * -130;
      ctx.save();
      ctx.translate(0, insOffsetY);
      ctx.strokeStyle = C.dnaA;
      ctx.lineWidth = 15;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(pcx, pcy, pr, -Math.PI * 0.70, -Math.PI * 0.30);
      ctx.stroke();
      // Yellow RAPD ends on insert
      ctx.fillStyle = C.rapd;
      ctx.beginPath();
      ctx.arc(pcx + Math.cos(-Math.PI * 0.70) * pr, pcy + Math.sin(-Math.PI * 0.70) * pr, 9, 0, Math.PI * 2);
      ctx.arc(pcx + Math.cos(-Math.PI * 0.30) * pr, pcy + Math.sin(-Math.PI * 0.30) * pr, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#fed7aa";
      ctx.font = '700 23px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Hedef DNA (insert)", pcx, yTop + 132);

      // Arrow 1 -> 2
      arrow(x1 + boxW + 4, yTop + boxH * 0.5, x2 - 4, yTop + boxH * 0.5, C.dnaB, 4);

      // Stage 2: E. coli transformation
      box(x2, yTop, boxW, boxH, 20, C.panel, C.border, 1.5);
      ctx.fillStyle = "#bae6fd";
      ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("2. E. coli içine aktar", x2 + boxW * 0.5, yTop + 48);

      const ecx = x2 + boxW * 0.5, ecy = yTop + 335;
      // Capsule bacterium
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
      ctx.strokeStyle = "#60a5fa";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(ecx - 120, ecy - 68, 240, 136, 68);
      ctx.fill();
      ctx.stroke();
      // Inner membrane
      ctx.strokeStyle = "rgba(147, 197, 253, 0.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(ecx - 108, ecy - 56, 216, 112, 56);
      ctx.stroke();
      ctx.restore();

      // Recombinant plasmid moving into E. coli
      const pEnterX = ecx - 90 + s2 * 90;
      const pEnterY = ecy - 140 + s2 * 140;
      ctx.save();
      ctx.translate(pEnterX, pEnterY);
      ctx.rotate(isStatic() ? 0 : idle * 0.6);
      ctx.strokeStyle = C.dnaB;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 32, -Math.PI * 0.25, Math.PI * 1.25);
      ctx.stroke();
      ctx.strokeStyle = C.dnaA;
      ctx.beginPath();
      ctx.arc(0, 0, 32, -Math.PI * 0.72, -Math.PI * 0.28);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = C.soft;
      ctx.font = 'italic 700 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("E. coli", ecx, ecy + 114);
      ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.muted;
      ctx.fillText("Rekombinant hücre", ecx, ecy + 150);

      // Arrow 2 -> 3
      arrow(x2 + boxW + 4, yTop + boxH * 0.5, x3 - 4, yTop + boxH * 0.5, C.scar, 4);

      // Stage 3: Petri dish blue/white screening
      box(x3, yTop, boxW, boxH, 20, C.panel, C.scar, 2);
      ctx.fillStyle = "#a7f3d0";
      ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("3. Mavi / Beyaz Koloni", x3 + boxW * 0.5, yTop + 48);

      const dcx = x3 + boxW * 0.5, dcy = yTop + 310, dr = 132;
      // Agar plate
      ctx.beginPath();
      ctx.arc(dcx, dcy, dr, 0, Math.PI * 2);
      ctx.fillStyle = "#0a1c34";
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
      ctx.lineWidth = 4;
      ctx.stroke();

      // Colonies: blue (empty vector) & white (insert present)
      const colonies = [
        { dx: -68, dy: -56, white: false },
        { dx: -16, dy: -74, white: false },
        { dx:  56, dy: -48, white: true  },
        { dx: -74, dy:  18, white: false },
        { dx:   8, dy:   6, white: true, pick: true },
        { dx:  74, dy:  32, white: false },
        { dx: -38, dy:  74, white: true  },
        { dx:  34, dy:  82, white: false }
      ];

      for (let i = 0; i < colonies.length; i++) {
        const col = colonies[i];
        const rx = dcx + col.dx;
        const ry = dcy + col.dy;
        const r = col.pick ? 15 : 12;
        ctx.save();
        ctx.globalAlpha = Math.min(1, s3 * 1.4);
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.fillStyle = col.white ? "#f8fafc" : "#2563eb";
        ctx.fill();
        ctx.strokeStyle = col.white ? "#cbd5e1" : "#60a5fa";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Highlight selected white colony with emerald ring
        if (col.pick && s3 > 0.35) {
          const pulse = isStatic() ? 1 : 1 + Math.sin(idle * 4.5) * 0.08;
          ctx.strokeStyle = C.scar;
          ctx.lineWidth = 4;
          ctx.shadowColor = C.scar;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(rx, ry, 28 * pulse, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Legend clearly below petri dish
      ctx.textAlign = "left";
      ctx.beginPath();
      ctx.arc(x3 + 48, yTop + 504, 10, 0, Math.PI * 2);
      ctx.fillStyle = "#2563eb";
      ctx.fill();
      ctx.fillStyle = C.muted;
      ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Mavi: boş vektör", x3 + 70, yTop + 512);

      ctx.beginPath();
      ctx.arc(x3 + 48, yTop + 550, 10, 0, Math.PI * 2);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.fillStyle = "#a7f3d0";
      ctx.font = '700 23px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Beyaz: insert var ✓", x3 + 70, yTop + 558);

      box(x3 + 28, yTop + 586, boxW - 56, 52, 12, "rgba(52, 211, 153, 0.16)", C.scar, 1.5);
      ctx.fillStyle = "#ecfdf5";
      ctx.font = '700 23px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Beyaz koloni seçilir", x3 + boxW * 0.5, yTop + 620);
    }

    // -----------------------------------------------------------------------
    // STEP 4 (S8) — Sanger Chromatogram + Typewriter Sequence (10 nt yellow ends)
    // -----------------------------------------------------------------------
    function drawStep4(p) {
      const sweep = easeOutCubic(Math.min(1, p / 0.85));
      const typedCount = Math.max(1, Math.round(FULL_SEQ.length * sweep));

      ctx.textAlign = "left";
      ctx.fillStyle = C.dnaB;
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Sanger Kromatogramı ve Okunan DNA Dizisi", 46, 56);

      // Legend for 4 bases (top-right, no overlap)
      const bases = ["A", "C", "G", "T"];
      for (let i = 0; i < 4; i++) {
        const bx = W - 280 + i * 62;
        box(bx, 28, 48, 34, 8, "rgba(15, 29, 56, 0.9)", BASE_COLOR[bases[i]], 2);
        ctx.fillStyle = BASE_COLOR[bases[i]];
        ctx.font = '800 22px "Cascadia Mono", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.fillText(bases[i], bx + 24, 53);
      }

      // Top panel: Chromatogram
      const cx = 36, cy = 88, cw = W - 72, ch = 368;
      box(cx, cy, cw, ch, 20, "#071326", C.border, 1.5);

      const baselineY = cy + ch - 44;
      const plotX = cx + 38;
      const plotW = cw - 76;
      const stepX = plotW / (FULL_SEQ.length - 1);

      // Yellow shaded zones under first 10 nt and last 10 nt in chromatogram
      ctx.fillStyle = "rgba(251, 191, 36, 0.11)";
      ctx.fillRect(plotX - 10, cy + 20, stepX * 9 + 20, ch - 42);
      ctx.fillRect(plotX + stepX * (FULL_SEQ.length - 10) - 10, cy + 20, stepX * 9 + 20, ch - 42);

      // Baseline
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(plotX - 12, baselineY);
      ctx.lineTo(plotX + plotW + 12, baselineY);
      ctx.stroke();

      // Draw Gaussian peaks for each of the 4 channels
      const visibleX = plotX + plotW * sweep;
      ctx.save();
      ctx.beginPath();
      ctx.rect(plotX - 16, cy + 12, visibleX - (plotX - 16) + 12, ch - 24);
      ctx.clip();

      for (let bi = 0; bi < 4; bi++) {
        const chBase = bases[bi];
        ctx.strokeStyle = BASE_COLOR[chBase];
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let px = 0; px <= plotW; px += 4) {
          let val = 0;
          for (let k = 0; k < FULL_SEQ.length; k++) {
            if (FULL_SEQ[k] !== chBase) continue;
            const center = k * stepX;
            const d = (px - center) / (stepX * 0.36);
            if (Math.abs(d) < 3.2) {
              const amp = 155 + ((k * 37) % 68);
              val += amp * Math.exp(-d * d);
            }
          }
          const y = baselineY - Math.min(265, val);
          if (px === 0) ctx.moveTo(plotX + px, y);
          else ctx.lineTo(plotX + px, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Scanner playhead line during animation
      if (!isStatic() && sweep < 0.99) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(visibleX, cy + 16);
        ctx.lineTo(visibleX, baselineY);
        ctx.stroke();
      }

      // Bottom panel: Sequence readout (typewriter) with first & last 10 nt highlighted yellow
      const sx = 36, sy = 486, sw = W - 72, sh = 310;
      box(sx, sy, sw, sh, 20, C.panel, C.border, 1.5);

      ctx.textAlign = "left";
      ctx.fillStyle = C.soft;
      ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Okunan Dizi (5' → 3'):", sx + 32, sy + 46);

      // Draw 36 monospace characters cleanly in one row with distinct boxes for first 10 & last 10
      const cellW = 28.5;
      const seqStartX = sx + 74;
      const seqY = sy + 148;

      ctx.fillStyle = C.dnaA;
      ctx.font = '700 24px "Cascadia Mono", Consolas, monospace';
      ctx.textAlign = "right";
      ctx.fillText("5'", seqStartX - 16, seqY + 8);
      ctx.textAlign = "left";
      ctx.fillText("3'", seqStartX + FULL_SEQ.length * cellW + 10, seqY + 8);

      // Yellow box behind first 10 nt
      box(seqStartX - 4, seqY - 30, 10 * cellW + 6, 54, 10, "rgba(251, 191, 36, 0.22)", C.rapd, 2.5);
      // Blue/cyan box behind internal sequence
      box(seqStartX + 10 * cellW + 4, seqY - 30, 16 * cellW - 8, 54, 10, "rgba(56, 189, 248, 0.10)", "rgba(56, 189, 248, 0.35)", 1.5);
      // Yellow box behind last 10 nt
      box(seqStartX + 26 * cellW - 2, seqY - 30, 10 * cellW + 6, 54, 10, "rgba(251, 191, 36, 0.22)", C.rapd, 2.5);

      ctx.font = '800 27px "Cascadia Mono", Consolas, monospace';
      ctx.textAlign = "center";
      for (let i = 0; i < typedCount; i++) {
        const ch = FULL_SEQ[i];
        const isEnd = i < 10 || i >= 26;
        ctx.fillStyle = isEnd ? "#fef08a" : BASE_COLOR[ch];
        ctx.fillText(ch, seqStartX + i * cellW + cellW * 0.5, seqY + 8);
      }

      // Clean non-overlapping bracket labels below sequence
      ctx.font = '700 23px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.rapd;
      ctx.textAlign = "center";
      ctx.fillText("İlk 10 nt = RAPD primeri", seqStartX + 5 * cellW, sy + 236);
      ctx.fillText("Son 10 nt = RAPD primeri", seqStartX + 31 * cellW, sy + 236);

      ctx.fillStyle = "#bae6fd";
      ctx.fillText("İç özgül dizi (SCAR için yeni bilgi)", seqStartX + 18 * cellW, sy + 236);

      // Subtle underline pointers under the 3 sections
      ctx.strokeStyle = C.rapd;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(seqStartX + 4, sy + 196);
      ctx.lineTo(seqStartX + 10 * cellW - 4, sy + 196);
      ctx.moveTo(seqStartX + 26 * cellW + 4, sy + 196);
      ctx.lineTo(seqStartX + 36 * cellW - 4, sy + 196);
      ctx.stroke();

      ctx.strokeStyle = C.dnaB;
      ctx.beginPath();
      ctx.moveTo(seqStartX + 10 * cellW + 10, sy + 196);
      ctx.lineTo(seqStartX + 26 * cellW - 10, sy + 196);
      ctx.stroke();
    }

    // -----------------------------------------------------------------------
    // STEP 5 (S9) — Design SCAR Primers (2 paths) + Thermometer 36 -> 55 °C
    // -----------------------------------------------------------------------
    function drawStep5(p) {
      const snap = easeOutCubic(Math.min(1, p / 0.65));
      const tempT = easeInOutCubic(Math.max(0, (p - 0.15) / 0.78));
      const tempVal = Math.round(36 + (55 - 36) * tempT);

      ctx.textAlign = "left";
      ctx.fillStyle = C.scar;
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("İki Primer Tasarım Yolu ve Bağlanma Sıcaklığı Artışı", 42, 54);

      // Left panels (Path 1 top, Path 2 bottom)
      const lx = 36, lw = 842;

      // --- Path 1: Extend RAPD primer (10 yellow + 10 green = 20-mer) ---
      box(lx, 84, lw, 336, 20, C.panel, "rgba(251, 191, 36, 0.42)", 2);
      ctx.fillStyle = "#fde68a";
      ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Yol 1 · RAPD Primerini Uzat (10 + 10 = 20-mer)", lx + 28, 128);

      // DNA strands
      const dy1 = 232, dy2 = 286;
      ctx.strokeStyle = C.dnaA;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(lx + 42, dy1); ctx.lineTo(lx + lw - 42, dy1); ctx.stroke();
      ctx.strokeStyle = C.dnaB;
      ctx.beginPath(); ctx.moveTo(lx + 42, dy2); ctx.lineTo(lx + lw - 42, dy2); ctx.stroke();

      // Forward primer (top-left): 10 nt yellow + sliding 10 nt green
      const fYellowX = lx + 42;
      const fGreenGap = (1 - snap) * 70;
      box(fYellowX, dy1 - 36, 134, 24, 6, C.rapd, "#fef08a", 1.5);
      box(fYellowX + 136 + fGreenGap, dy1 - 36, 134, 24, 6, C.scar, "#a7f3d0", 1.5);

      ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = "#1c1917";
      ctx.fillText("10 nt RAPD", fYellowX + 67, dy1 - 18);
      ctx.fillText("+10 yeni nt", fYellowX + 136 + fGreenGap + 67, dy1 - 18);

      ctx.fillStyle = "#a7f3d0";
      ctx.font = '700 23px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("20-mer F →", fYellowX + 135, dy1 - 50);

      // Reverse primer (bottom-right): 10 nt yellow + sliding 10 nt green
      const rRight = lx + lw - 42;
      box(rRight - 134, dy2 + 12, 134, 24, 6, C.rapd, "#fef08a", 1.5);
      box(rRight - 270 - fGreenGap, dy2 + 12, 134, 24, 6, C.scar, "#a7f3d0", 1.5);

      ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "#1c1917";
      ctx.fillText("10 nt RAPD", rRight - 67, dy2 + 30);
      ctx.fillText("+10 yeni nt", rRight - 203 - fGreenGap, dy2 + 30);

      ctx.fillStyle = "#a7f3d0";
      ctx.font = '700 23px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("← 20-mer R", rRight - 135, dy2 + 68);

      // Result note bottom-left of Path 1
      ctx.textAlign = "left";
      ctx.fillStyle = C.soft;
      ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Aynı boyda ürün · D05: 20-mer · P93 marul: 24-mer", lx + 28, 396);

      // --- Path 2: Internal new primers (Primer3 · 20-21 nt) ---
      box(lx, 444, lw, 356, 20, C.panel, "rgba(52, 211, 153, 0.45)", 2);
      ctx.fillStyle = "#6ee7b7";
      ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Yol 2 · Dizinin İçinden Yeni Primer (Primer3 · 20–21 nt)", lx + 28, 488);

      const iy1 = 596, iy2 = 650;
      ctx.strokeStyle = C.dnaA;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(lx + 42, iy1); ctx.lineTo(lx + lw - 42, iy1); ctx.stroke();
      ctx.strokeStyle = C.dnaB;
      ctx.beginPath(); ctx.moveTo(lx + 42, iy2); ctx.lineTo(lx + lw - 42, iy2); ctx.stroke();

      // Dim old RAPD ends
      box(lx + 42, iy1 - 24, 90, 14, 4, "rgba(251, 191, 36, 0.28)", "rgba(251, 191, 36, 0.5)", 1);
      box(lx + lw - 132, iy2 + 10, 90, 14, 4, "rgba(251, 191, 36, 0.28)", "rgba(251, 191, 36, 0.5)", 1);

      // New internal green primers sliding cleanly into inner target
      const inF = lx + 206;
      const inR = lx + lw - 384;
      const drop = (1 - snap) * 32;
      box(inF, iy1 - 36 - drop, 178, 24, 6, C.scar, "#ecfdf5", 1.8);
      box(inR, iy2 + 12 + drop, 178, 24, 6, C.scar, "#ecfdf5", 1.8);

      ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = "#052e16";
      ctx.fillText("20–21 nt F →", inF + 89, iy1 - 18 - drop);
      ctx.fillText("← 20–21 nt R", inR + 89, iy2 + 30 + drop);

      // Internal amplicon highlight band between primers
      box(inF, iy1 + 12, (inR + 178) - inF, iy2 - iy1 - 24, 6, "rgba(52, 211, 153, 0.16)", "rgba(52, 211, 153, 0.5)", 1.5);
      ctx.fillStyle = "#a7f3d0";
      ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Daha kısa iç ürün · hurma 294 → 186 bp", lx + lw * 0.5, iy1 + 35);

      ctx.textAlign = "left";
      ctx.fillStyle = C.soft;
      ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("ALAMERI F/R · Tm 60,5–61,3 °C (Q18)", lx + 28, 772);

      // --- Right panel: Digital Lab Thermometer (36 -> 55 °C) ---
      const tx = 904, ty = 84, tw = 236, th = 716;
      box(tx, ty, tw, th, 20, C.panel, C.border, 1.5);

      ctx.textAlign = "center";
      ctx.fillStyle = "#e2e8f0";
      ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Bağlanma", tx + tw * 0.5, ty + 42);

      // Live temperature readout
      ctx.fillStyle = tempVal >= 50 ? C.scar : C.rapd;
      ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${tempVal} °C`, tx + tw * 0.5, ty + 108);

      // Thermometer stem & bulb
      const tubeX = tx + 84;
      const tubeTop = ty + 148;
      const tubeH = 440;
      const bulbY = tubeTop + tubeH + 28;

      box(tubeX - 18, tubeTop, 36, tubeH + 22, 18, "#081427", "#64748b", 3);
      ctx.beginPath();
      ctx.arc(tubeX, bulbY, 34, 0, Math.PI * 2);
      ctx.fillStyle = tempVal >= 50 ? C.scar : C.rapd;
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Rising fill column: 36°C sits at 32% height, 55°C sits at 82% height
      const fillFrac = 0.32 + 0.50 * tempT;
      const fillH = tubeH * fillFrac;
      const fillY = tubeTop + tubeH - fillH;
      const colGrad = ctx.createLinearGradient(0, tubeTop + tubeH, 0, tubeTop);
      colGrad.addColorStop(0, C.rapd);
      colGrad.addColorStop(1, C.scar);
      box(tubeX - 10, fillY, 20, fillH + 20, 10, colGrad, null);

      // Tick marks & labels (55 °C SCAR and 36 °C RAPD)
      const y55 = tubeTop + tubeH * (1 - 0.82);
      const y36 = tubeTop + tubeH * (1 - 0.32);

      ctx.strokeStyle = C.scar;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tubeX + 22, y55); ctx.lineTo(tubeX + 44, y55); ctx.stroke();
      ctx.textAlign = "left";
      ctx.fillStyle = "#6ee7b7";
      ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("55 °C", tubeX + 50, y55 + 2);
      ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("SCAR", tubeX + 50, y55 + 26);

      ctx.strokeStyle = C.rapd;
      ctx.beginPath(); ctx.moveTo(tubeX + 22, y36); ctx.lineTo(tubeX + 44, y36); ctx.stroke();
      ctx.fillStyle = "#fde68a";
      ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("36 °C", tubeX + 50, y36 + 2);
      ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("RAPD", tubeX + 50, y36 + 26);
    }

    // -----------------------------------------------------------------------
    // STEP 6 (S10) — PCR Cycle (94 / 55 / 72 °C) + Exponential Copy Counter
    // -----------------------------------------------------------------------
    function drawStep6(p, idle) {
      const cyclePhase = isStatic() ? 0.38 : ((idle * 0.45) % 1);
      const countT = easeOutCubic(Math.min(1, p / 0.9));

      ctx.textAlign = "left";
      ctx.fillStyle = C.dnaB;
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Yüksek Özgüllüklü SCAR-PCR Döngüsü", 42, 54);

      // Left module: Thermal cycle ring
      const lx = 36, ly = 86, lw = 490, lh = 710;
      box(lx, ly, lw, lh, 20, C.panel, C.border, 1.5);

      const rcx = lx + lw * 0.5, rcy = ly + 332, rr = 154;
      // 3 thermal arcs
      const arcs = [
        { a0: -Math.PI * 0.85, a1: -Math.PI * 0.18, color: C.target, temp: "94 °C", label: "Ayrılma",  tx: rcx,       ty: rcy - 208 },
        { a0: -Math.PI * 0.12, a1:  Math.PI * 0.50, color: C.scar,   temp: "55 °C", label: "Bağlanma", tx: rcx + 124, ty: rcy + 196 },
        { a0:  Math.PI * 0.56, a1:  Math.PI * 1.12, color: C.dnaB,   temp: "72 °C", label: "Uzama",    tx: rcx - 124, ty: rcy + 196 }
      ];

      for (let i = 0; i < 3; i++) {
        const a = arcs[i];
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(rcx, rcy, rr, a.a0, a.a1);
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = a.color;
        ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(a.temp, a.tx, a.ty);
        ctx.fillStyle = C.text;
        ctx.font = '600 23px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(a.label, a.tx, a.ty + 30);
      }

      // Orbiting thermal marker dot
      const dotAng = -Math.PI * 0.5 + cyclePhase * Math.PI * 2;
      const dx = rcx + Math.cos(dotAng) * rr;
      const dy = rcy + Math.sin(dotAng) * rr;
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = C.scar;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(dx, dy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Center of ring: mini DNA + green SCAR primers
      const sep = cyclePhase < 0.33 ? 28 : 22;
      ctx.strokeStyle = C.dnaA;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(rcx - 86, rcy - sep); ctx.lineTo(rcx + 86, rcy - sep); ctx.stroke();
      ctx.strokeStyle = C.dnaB;
      ctx.beginPath(); ctx.moveTo(rcx - 86, rcy + sep); ctx.lineTo(rcx + 86, rcy + sep); ctx.stroke();

      // Green primers bound tightly
      box(rcx - 84, rcy - sep + 6, 48, 10, 3, C.scar, null);
      box(rcx + 36, rcy + sep - 16, 48, 10, 3, C.scar, null);

      // Bottom highlight inside ring card
      box(lx + 34, ly + lh - 84, lw - 68, 56, 14, "rgba(52, 211, 153, 0.14)", C.scar, 1.5);
      ctx.fillStyle = "#a7f3d0";
      ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("55 °C → yalnız tek hedef lokus", rcx, ly + lh - 48);

      // Right module: Exponential amplification counter (2^n -> milyarlarca kopya)
      const rx = 556, ry = 86, rw = 584, rh = 710;
      box(rx, ry, rw, rh, 20, C.panel, C.border, 1.5);

      ctx.textAlign = "left";
      ctx.fillStyle = "#bae6fd";
      ctx.font = '800 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Üstel Çoğalma · 2ⁿ", rx + 32, ry + 54);

      // Visual exponential ladder (1 -> 2 -> 4 -> 8 -> 16 -> milyarlarca)
      const stages = [
        { label: "Döngü 0", copies: "1",    bars: 1  },
        { label: "Döngü 1", copies: "2",    bars: 2  },
        { label: "Döngü 2", copies: "4",    bars: 4  },
        { label: "Döngü 3", copies: "8",    bars: 8  },
        { label: "Döngü 4", copies: "16",   bars: 16 }
      ];

      for (let i = 0; i < stages.length; i++) {
        const st = stages[i];
        const rowY = ry + 116 + i * 82;
        const rowOn = countT >= i * 0.16;

        ctx.save();
        ctx.globalAlpha = rowOn ? 1 : 0.22;
        ctx.textAlign = "left";
        ctx.fillStyle = C.soft;
        ctx.font = '600 23px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(st.label, rx + 32, rowY + 26);

        // Draw miniature DNA duplex bars
        const maxDraw = st.bars;
        const availW = 300;
        const gap = Math.min(26, availW / maxDraw);
        for (let b = 0; b < maxDraw; b++) {
          const bx = rx + 164 + b * gap;
          ctx.fillStyle = b % 2 === 0 ? C.dnaA : C.dnaB;
          ctx.fillRect(bx, rowY + 4, Math.max(5, gap - 6), 12);
          ctx.fillStyle = C.scar;
          ctx.fillRect(bx, rowY + 20, Math.max(5, gap - 6), 12);
        }

        ctx.textAlign = "right";
        ctx.fillStyle = C.scar;
        ctx.font = '800 28px "Cascadia Mono", Consolas, monospace';
        ctx.fillText(st.copies, rx + rw - 34, rowY + 28);
        ctx.restore();
      }

      // Final big callout ("milyarlarca kopya" — NO 2^35 per SUNUM_METNI!)
      const finalAlpha = easeOutCubic(Math.max(0, (countT - 0.6) / 0.4));
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, finalAlpha);
      box(rx + 32, ry + 542, rw - 64, 134, 18, "rgba(52, 211, 153, 0.16)", C.scar, 2.5);
      ctx.textAlign = "center";
      ctx.fillStyle = "#ecfdf5";
      ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("milyarlarca kopya", rx + rw * 0.5, ry + 606);
      ctx.fillStyle = "#a7f3d0";
      ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("1 → 2 → 4 → 8 → … tek hedef bölge", rx + rw * 0.5, ry + 650);
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // STEP 7 (S11) — Side-by-side RAPD vs SCAR gel (noise fades, single band!)
    // -----------------------------------------------------------------------
    function drawStep7(p) {
      const fadeNoise = easeOutCubic(Math.min(1, p / 0.65));
      const scarRun = easeOutCubic(Math.max(0, (p - 0.15) / 0.72));

      ctx.textAlign = "left";
      ctx.fillStyle = C.scar;
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Çok Bantlı RAPD → Tek, Net Bantlı SCAR Jeli", 42, 54);

      const gy = 96, gh = 610, gw = 446;
      const gx1 = 44, gx2 = W - 44 - gw;

      // Left: RAPD gel (non-specific bands fading out!)
      box(gx1, gy, gw, gh, 22, "#071326", "rgba(251, 191, 36, 0.4)", 2);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde68a";
      ctx.font = '800 27px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("RAPD Jeli (çok bant)", gx1 + gw * 0.5, gy + 44);

      const lw1 = gw / 3;
      for (let i = 0; i < 3; i++) {
        const lane = RAPD_LANES[i];
        const lx = gx1 + i * lw1 + lw1 * 0.5;
        ctx.fillStyle = C.soft;
        ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(lane.label, lx, gy + 84);
        box(lx - 36, gy + 98, 72, 14, 4, "#1e3a5f", null);

        for (let b = 0; b < lane.bands.length; b++) {
          const frac = lane.bands[b];
          const isTarget = Math.abs(frac - TARGET_Y) < 0.01;
          const by = gy + 132 + frac * (gh - 170);

          ctx.save();
          ctx.globalAlpha = isTarget ? 1 : (0.85 - fadeNoise * 0.68);
          ctx.fillStyle = isTarget ? C.rapd : C.dnaB;
          box(lx - 34, by - 5, 68, isTarget ? 12 : 9, 4, ctx.fillStyle, null);
          ctx.restore();
        }
      }

      // Red dashed highlight on target row in RAPD gel
      const rapdTargetY = gy + 132 + TARGET_Y * (gh - 170);
      ctx.strokeStyle = C.target;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(gx1 + 2.5 * lw1, rapdTargetY, 50, 20, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Center transformation arrow
      const midX1 = gx1 + gw + 22;
      const midX2 = gx2 - 22;
      const midY = gy + gh * 0.5;
      arrow(midX1, midY, midX2, midY, C.scar, 5);
      ctx.textAlign = "center";
      ctx.fillStyle = "#a7f3d0";
      ctx.font = '800 23px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("SCAR", (midX1 + midX2) * 0.5, midY - 26);
      ctx.fillStyle = C.soft;
      ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("55 °C", (midX1 + midX2) * 0.5, midY + 38);

      // Right: SCAR gel (clean single band in lanes 1 and 3, empty in 2 — matching hoca_s20.png!)
      box(gx2, gy, gw, gh, 22, "#061923", C.scar, 2.5);
      ctx.fillStyle = "#6ee7b7";
      ctx.font = '800 27px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("SCAR Jeli (tek bant)", gx2 + gw * 0.5, gy + 44);

      const lw2 = gw / 3;
      const scarBandFrac = 0.64; // lower position -> shorter internal amplicon (186 bp vs 294 bp)
      for (let i = 0; i < 3; i++) {
        const lane = RAPD_LANES[i];
        const lx = gx2 + i * lw2 + lw2 * 0.5;
        ctx.fillStyle = lane.trait ? "#a7f3d0" : "#94a3b8";
        ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(lane.label, lx, gy + 84);
        box(lx - 36, gy + 98, 72, 14, 4, "#164e44", null);

        if (lane.trait) {
          const destY = gy + 132 + scarBandFrac * (gh - 170);
          const curY = gy + 114 + (destY - (gy + 114)) * scarRun;
          ctx.save();
          ctx.fillStyle = C.scar;
          ctx.shadowColor = C.scar;
          ctx.shadowBlur = 18;
          box(lx - 36, curY - 7, 72, 14, 5, C.scar, null);
          ctx.restore();
        }
      }

      // Bottom size comparison badge (294 -> 186 bp)
      box(44, 732, W - 88, 74, 16, C.panel, C.scar, 2);
      ctx.textAlign = "center";
      ctx.fillStyle = "#ecfdf5";
      ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Hurma örneği (Q18):  294 bp (RAPD)  →  186 bp (SCAR)   ·   Tek, net bant", W * 0.5, 779);
    }

    function draw() {
      drawBenchGrid();
      const p = isStatic() ? 1 : animT;
      switch (currentStep) {
        case 1: drawStep1(p, idleTime); break;
        case 2: drawStep2(p, idleTime); break;
        case 3: drawStep3(p, idleTime); break;
        case 4: drawStep4(p); break;
        case 5: drawStep5(p); break;
        case 6: drawStep6(p, idleTime); break;
        case 7: drawStep7(p); break;
        default: drawStep1(p, idleTime); break;
      }
    }

    function tick(ts) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      idleTime += dt;
      if (animT < 1) {
        animT = Math.min(1, animT + dt / 1.35);
      }
      draw();
      rafId = requestAnimationFrame(tick);
    }

    return {
      steps: 7,
      mount() {
        host.append(canvas);
        draw();
      },
      step(n) {
        currentStep = Math.max(1, Math.min(7, n || 1));
        animT = isStatic() ? 1 : 0;
        draw();
      },
      reset() {
        animT = isStatic() ? 1 : 0;
        idleTime = 0;
        lastTs = 0;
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
