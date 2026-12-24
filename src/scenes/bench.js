(() => {
  "use strict";

  const W = 1120;
  const H = 760;

  // RAPD gel lanes matching hoca_s20.png (lanes 1(+), 2(-), 3(+); target at y=0.47)
  const RAPD_LANES = [
    { label: "1 (+)", sub: "taşıyan",   trait: true,  bands: [0.15, 0.31, 0.47, 0.62, 0.76, 0.90] },
    { label: "2 (−)", sub: "taşımayan", trait: false, bands: [0.15, 0.31, 0.62, 0.76, 0.90] },
    { label: "3 (+)", sub: "taşıyan",   trait: true,  bands: [0.15, 0.31, 0.47, 0.62, 0.76, 0.90] }
  ];
  const TARGET_Y = 0.47;

  // Deterministic Sanger sequence (first 10 nt = RAPD, middle 16 nt = insert, last 10 nt = RAPD)
  const FULL_SEQ = "GTTTCGCTCCAGTGCATGCTAGCTAGGGAGCGAAAC"; // 36 bases
  const S8_BASES = ["A", "C", "G", "T"];
  const S8_PATHS = (() => {
    const plotX = 60, plotW = W - 120, baseY = 348, stepX = plotW / (FULL_SEQ.length - 1);
    return S8_BASES.map(chBase => {
      const path = new Path2D();
      for (let px = 0; px <= plotW; px += 4) {
        let val = 0;
        for (let k = 0; k < FULL_SEQ.length; k++) {
          if (FULL_SEQ[k] !== chBase) continue;
          const d = (px - k * stepX) / (stepX * 0.36);
          if (Math.abs(d) < 3.2) val += (145 + ((k * 37) % 66)) * Math.exp(-d * d);
        }
        const y = baseY - Math.min(242, val);
        if (px === 0) path.moveTo(plotX + px, y);
        else path.lineTo(plotX + px, y);
      }
      return path;
    });
  })();

  const sharedCanvas = document.createElement("canvas");
  sharedCanvas.width = W;
  sharedCanvas.height = H;

  window.registerScene("bench", host => {
    const Paper = window.Paper;
    const PAL = Paper.PAL;
    const BASE_COL = { A: PAL.sageDk, C: PAL.blueDk, G: PAL.mustardDk, T: PAL.terracotta };

    const canvas = sharedCanvas;
    Paper.getPatterns(canvas.getContext("2d"));

    // -----------------------------------------------------------------------
    // S5 (slide 1) — RAPD Gel: stages 0..3
    // 0: cassette + wells | 1: samples drip | 2: bands migrate | 3: terracotta ring
    // -----------------------------------------------------------------------
    function drawS5(ctx, st, t, compact=false) {
      const trayX = compact?12:36, trayY = 16, trayW = compact?590:1048, trayH = 724;
      Paper.drawRect(ctx, trayX, trayY, trayW, trayH, {
        fill: PAL.dustyBlue,
        shadow: 1.4,
        seed: 501,
        angle: -0.004
      });

      Paper.drawTag(ctx, trayX + trayW * 0.5, trayY + 34, "RAPD JELİ · TEK RASTGELE PRİMER (10 nt)", {
        fill: PAL.cardstock,
        textColor: PAL.ink,
        fontSize: 25,
        padX: 28,
        padY: 9,
        align: "center",
        seed: 502
      });

      const gelX = trayX + 96, gelY = trayY + 84, gelW = trayW - 144, gelH = trayH - 118;
      Paper.drawRect(ctx, gelX, gelY, gelW, gelH, {
        fill: PAL.cream,
        shadow: 0.45,
        seed: 503,
        stroke: PAL.blueDk,
        strokeWidth: 2
      });

      // Polarity badges (- top -> + bottom)
      Paper.drawShape(ctx, c => Paper.hexPath(c, trayX + 48, gelY + 46, 23, 510), { fill: PAL.cardstock, shadow: 0.55 });
      ctx.fillStyle = PAL.ink; ctx.font = Paper.fSans(30, 800); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("−", trayX + 48, gelY + 47);

      Paper.drawShape(ctx, c => Paper.hexPath(c, trayX + 48, gelY + gelH - 46, 23, 511), { fill: PAL.terracotta, shadow: 0.55 });
      ctx.fillStyle = PAL.cardstock;
      ctx.fillText("+", trayX + 48, gelY + gelH - 45);
      Paper.drawArrow(ctx, trayX + 48, gelY + 82, trayX + 48, gelY + gelH - 80, PAL.cardstock, 3.5, true);

      const laneW = gelW / 3;
      const dripT = st < 1 ? 0 : (st === 1 ? t : 1);
      const runT  = st < 2 ? 0 : (st === 2 ? t : 1);
      const ringT = st < 3 ? 0 : (st === 3 ? t : 1);
      let targetX = 0, targetY = 0;

      for (let i = 0; i < 3; i++) {
        const lane = RAPD_LANES[i];
        const lx = gelX + i * laneW + laneW * 0.5;

        if (i > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(36, 49, 57, 0.13)";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(gelX + i * laneW, gelY + 22);
          ctx.lineTo(gelX + i * laneW, gelY + gelH - 22);
          ctx.stroke();
          ctx.restore();
        }

        Paper.drawTag(ctx, lx, gelY + 34, compact?lane.label:`${lane.label} ${lane.sub}`, {
          fill: lane.trait ? PAL.sagePale : PAL.cardstock,
          textColor: PAL.ink,
          fontSize: 24,
          padX: 16,
          padY: 7,
          align: "center",
          seed: 520 + i,
          shadow: 0.4
        });

        // Well slot
        Paper.drawRect(ctx, lx - 58, gelY + 72, 116, 22, {
          fill: PAL.charcoal,
          shadow: 0.2,
          darkGrain: true,
          seed: 530 + i,
          jitter: 1.0
        });

        // Stage 1: Sample droplets entering wells
        if (dripT > 0.02 && runT < 0.25) {
          const dropY = gelY + 46 + dripT * 36;
          ctx.save();
          ctx.globalAlpha = 1 - runT * 4;
          Paper.drawShape(ctx, c => {
            c.beginPath();
            c.moveTo(lx, dropY - 14);
            c.quadraticCurveTo(lx + 14, dropY + 4, lx, dropY + 12);
            c.quadraticCurveTo(lx - 14, dropY + 4, lx, dropY - 14);
            c.closePath();
          }, { fill: PAL.mustard, shadow: 0.4 });
          ctx.restore();
        }

        // Filled sample glow inside well once dripped
        if (dripT > 0.6) {
          ctx.fillStyle = PAL.mustard;
          ctx.fillRect(lx - 50, gelY + 78, 100, 10);
        }

        // Stage 2+: Bands migrate down
        if (runT > 0.01) {
          for (let b = 0; b < lane.bands.length; b++) {
            const frac = lane.bands[b];
            const isTarget = Math.abs(frac - TARGET_Y) < 0.01;
            const destY = gelY + 114 + frac * (gelH - 148);
            const curY = gelY + 90 + (destY - (gelY + 90)) * runT;

            Paper.drawRect(ctx, lx - 54, curY - 8, 108, isTarget ? 19 : 14, {
              fill: isTarget ? PAL.mustard : PAL.charcoal,
              shadow: isTarget ? 0.8 : 0.4,
              darkGrain: !isTarget,
              seed: 540 + i * 20 + b,
              jitter: 1.0
            });

            if (isTarget && i === 2) {
              targetX = lx;
              targetY = destY + 1;
            }
          }
        }
      }

      // Stage 3: Hand-cut terracotta oval ring around Lane 3 polymorphic band
      if (ringT > 0.02) {
        ctx.save();
        ctx.globalAlpha = ringT;
        const sc = 1.25 - 0.25 * ringT;
        ctx.translate(targetX, targetY);
        ctx.scale(sc, sc);
        Paper.drawShape(ctx, c => {
          c.beginPath();
          c.ellipse(0, 0, 84, 36, -0.03, 0, Math.PI * 2);
          c.moveTo(70, 0);
          c.ellipse(0, 0, 70, 23, -0.03, 0, Math.PI * 2, true);
        }, { fill: PAL.terracotta, shadow: 1.0 });
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // S6 (slide 2) — Cut & Purify: stages 0..2
    // 0: scalpel slices band | 1: slice arcs into tube | 2: gel tag & DNA purified
    // -----------------------------------------------------------------------
    function drawS6(ctx, st, t) {
      const cutT  = st === 0 ? t : 1;
      const moveT = st < 1 ? 0 : (st === 1 ? t : 1);
      const tagT  = st < 2 ? 0 : (st === 2 ? t : 1);

      // Left: Zoomed cut-paper gel block
      const gx = 38, gy = 48, gw = 460, gh = 660;
      Paper.drawRect(ctx, gx, gy, gw, gh, {
        fill: PAL.cream,
        shadow: 1.3,
        seed: 601,
        stroke: PAL.dustyBlue,
        strokeWidth: 4,
        angle: -0.005
      });

      Paper.drawTag(ctx, gx + gw * 0.5, gy + 40, "RAPD jeli · hedef bant", {
        fill: PAL.dustyBlue,
        textColor: PAL.cardstock,
        fontSize: 25,
        padX: 22,
        padY: 8,
        align: "center",
        seed: 602
      });

      const bandYs = [168, 266, 368, 480, 586];
      for (let i = 0; i < bandYs.length; i++) {
        if (i === 2) continue;
        Paper.drawRect(ctx, gx + 135, bandYs[i], 190, 16, {
          fill: PAL.charcoal,
          shadow: 0.4,
          darkGrain: true,
          seed: 610 + i
        });
      }

      const origX = gx + 130, origY = 360;
      if (moveT > 0.05) {
        ctx.save();
        ctx.strokeStyle = PAL.terracotta;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(origX - 12, origY - 12, 224, 48);
        ctx.restore();
      } else {
        Paper.drawShape(ctx, c => {
          c.beginPath();
          c.ellipse(origX + 100, origY + 12, 126, 38, 0, 0, Math.PI * 2);
          c.moveTo(origX + 214, origY + 12);
          c.ellipse(origX + 100, origY + 12, 114, 27, 0, 0, Math.PI * 2, true);
        }, { fill: PAL.terracotta, shadow: 0.8 });
      }

      // Cut-paper scalpel gliding across band
      if (st !== 3) {
        const scX = origX - 24 + cutT * 238;
        const scY = origY - 10 - Math.sin(cutT * Math.PI) * 18;
        ctx.save();
        ctx.globalAlpha = moveT > 0.4 ? 0.35 : 1;
        ctx.translate(scX, scY);
        ctx.rotate(-0.55);
        Paper.drawShape(ctx, c => {
          c.beginPath();
          c.moveTo(0, 0); c.lineTo(62, -16); c.lineTo(62, 6); c.closePath();
        }, { fill: PAL.bluePale, shadow: 0.7, stroke: PAL.blueDk, strokeWidth: 1.5 });
        Paper.drawRect(ctx, 60, -14, 148, 22, { fill: PAL.terracotta, shadow: 0.8, seed: 620 });
        ctx.restore();
      }

      // Right: Cut-paper Eppendorf microcentrifuge tube
      const tx = st===3 ? 994 : 834, ty = 148;
      // Open cap
      Paper.drawRect(ctx, tx - 98, ty - 48, 114, 24, { fill: PAL.creamDeep, shadow: 0.7, stroke: PAL.charcoal, strokeWidth: 2.5, seed: 630 });
      // Tube body
      Paper.drawShape(ctx, c => {
        c.beginPath();
        c.moveTo(tx - 92, ty);
        c.lineTo(tx + 92, ty);
        c.lineTo(tx + 84, ty + 224);
        c.quadraticCurveTo(tx + 74, ty + 382, tx, ty + 414);
        c.quadraticCurveTo(tx - 74, ty + 382, tx - 84, ty + 224);
        c.closePath();
      }, { fill: PAL.cardstock, shadow: 1.3, stroke: PAL.charcoal, strokeWidth: 3.5 });

      // Buffer liquid layer in bottom cone
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tx - 84, ty + 236);
      ctx.lineTo(tx + 84, ty + 236);
      ctx.quadraticCurveTo(tx + 72, ty + 378, tx, ty + 408);
      ctx.quadraticCurveTo(tx - 72, ty + 378, tx - 84, ty + 236);
      ctx.closePath();
      ctx.fillStyle = moveT > 0.7 ? PAL.sagePale : PAL.bluePale;
      ctx.fill();
      ctx.restore();

      // Dotted trajectory arc
      if (st !== 3) {
        ctx.save();
        ctx.strokeStyle = PAL.terracotta;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([9, 8]);
        ctx.beginPath();
        ctx.moveTo(origX + 190, origY - 24);
        ctx.quadraticCurveTo(590, 52, tx, ty - 16);
        ctx.stroke();
        ctx.restore();
      }

      // Excised gel slice moving into tube
      const sx0 = origX + 100, sy0 = origY + 12;
      const sx1 = tx, sy1 = ty + 310;
      const px = sx0 + (sx1 - sx0) * moveT;
      const py = sy0 + (sy1 - sy0) * moveT - Math.sin(moveT * Math.PI) * 250;
      const sScale = 1 - moveT * 0.35;

      ctx.save();
      ctx.translate(px, py);
      ctx.scale(sScale, sScale);
      Paper.drawRect(ctx, -96, -16, 192, 32, { fill: PAL.mustardPale, shadow: 0.9, stroke: PAL.terracotta, strokeWidth: 2.5, seed: 640 });
      Paper.drawRect(ctx, -82, -7, 164, 14, { fill: PAL.mustard, shadow: 0.3, seed: 641 });
      ctx.restore();

      // Purified DNA strands visible inside tube at end of stage 1+
      if (moveT > 0.75) {
        Paper.drawRect(ctx, tx - 48, ty + 266, 96, 8, { fill: PAL.terracotta, shadow: 0.25, seed: 650, jitter: 0.6 });
        Paper.drawRect(ctx, tx - 48, ty + 282, 96, 8, { fill: PAL.dustyBlue,  shadow: 0.25, seed: 651, jitter: 0.6 });
      }

      // Stage 2: Bottom paper badge ("Agaroz / poliakrilamit jel (H)")
      if (tagT > 0.02) {
        ctx.save();
        ctx.globalAlpha = tagT;
        Paper.drawTag(ctx, st===3?783:tx, st===3?697:648, "Saflaştırılmış DNA · Agaroz / poliakrilamit jel", {
          fill: PAL.sage,
          textColor: PAL.cardstock,
          fontSize: 24,
          padX: 22,
          padY: 12,
          align: "center",
          seed: 660
        });
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // S7 (slide 3) — Clone: stages 0..4
    // 0: plasmid opens | 1: fragment ligates | 2: enters E. coli | 3: petri colonies | 4: white selected
    // -----------------------------------------------------------------------
    function drawS7(ctx, st, t, focusCell=false) {
      const yTop = 26, boxH = 700, boxW = 336;
      const x1 = 22, x2 = 392, x3 = 762;

      // Panel 1: Plasmid opens (Stage 0) & Insert ligates (Stage 1)
      Paper.drawRect(ctx, x1, yTop, boxW, boxH, { fill: PAL.cardstock, shadow: 1.2, seed: 701, angle: -0.004 });
      Paper.drawTag(ctx, x1 + boxW * 0.5, yTop + 40, "1. Plazmid + Ligasyon", {
        fill: PAL.dustyBlue, textColor: PAL.cardstock, fontSize: 24, padX: 18, padY: 8, align: "center", seed: 702
      });

      const pcx = x1 + boxW * 0.5, pcy = yTop + 344, pr = 108;
      const openT = st === 0 ? t : 1;
      const gapAng = 0.24 * openT;

      // Dusty-blue plasmid ring
      ctx.save();
      ctx.strokeStyle = PAL.dustyBlue;
      ctx.lineWidth = 18;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(pcx, pcy, pr, -Math.PI * 0.5 + gapAng + 0.14, Math.PI * 1.5 - gapAng - 0.14);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = PAL.inkSoft;
      ctx.font = Paper.fSans(24, 700);
      ctx.textAlign = "center";
      ctx.fillText("Plazmid vektör (lacZ)", pcx, pcy + pr + 58);

      // Stage 1+: Target insert slides in and ligates
      if (st >= 1) {
        const ligT = st === 1 ? t : 1;
        const insY = (1 - ligT) * -130;
        ctx.save();
        ctx.translate(0, insY);
        ctx.strokeStyle = PAL.terracotta;
        ctx.lineWidth = 19;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(pcx, pcy, pr, -Math.PI * 0.5 - 0.34, -Math.PI * 0.5 + 0.34);
        ctx.stroke();
        // Mustard RAPD ends
        ctx.fillStyle = PAL.mustard;
        ctx.beginPath();
        ctx.arc(pcx + Math.cos(-Math.PI * 0.5 - 0.34) * pr, pcy + Math.sin(-Math.PI * 0.5 - 0.34) * pr, 10, 0, Math.PI * 2);
        ctx.arc(pcx + Math.cos(-Math.PI * 0.5 + 0.34) * pr, pcy + Math.sin(-Math.PI * 0.5 + 0.34) * pr, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        Paper.drawTag(ctx, pcx, yTop + 132, "RAPD bandı (insert)", {
          fill: PAL.terraPale, textColor: PAL.ink, fontSize: 24, padX: 16, padY: 6, align: "center", seed: 705
        });
      }

      // Panel 2: E. coli transformation (Stage 2+)
      if (st >= 2) {
        const ecT = st === 2 ? t : 1;
        if (!focusCell)
          Paper.drawArrow(ctx, x1 + boxW + 4, yTop + boxH * 0.5, x2 - 4, yTop + boxH * 0.5, PAL.terracotta, 4);
        Paper.drawRect(ctx, x2, yTop, boxW, boxH, { fill: PAL.cardstock, shadow: 1.2, seed: 710, angle: 0.004 });
        Paper.drawTag(ctx, x2 + boxW * 0.5, yTop + 40, "2. E. coli içine aktar", {
          fill: PAL.dustyBlue, textColor: PAL.cardstock, fontSize: 24, padX: 18, padY: 8, align: "center", seed: 711
        });

        const ecx = x2 + boxW * 0.5, ecy = yTop + 344;
        // Cut-paper capsule E. coli
        Paper.drawShape(ctx, c => { c.beginPath(); c.roundRect(ecx - 122, ecy - 70, 244, 140, 70); }, {
          fill: PAL.cream, shadow: 0.9, stroke: PAL.blueDk, strokeWidth: 4
        });
        Paper.drawShape(ctx, c => { c.beginPath(); c.roundRect(ecx - 106, ecy - 54, 212, 108, 54); }, {
          fill: PAL.bluePale, shadow: 0, stroke: PAL.dustyBlue, strokeWidth: 2
        });

        // Plasmid entering cell
        const px = ecx - 96 + ecT * 96;
        const py = ecy - 135 + ecT * 135;
        ctx.save();
        ctx.translate(px, py);
        ctx.strokeStyle = PAL.blueDk; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(0, 0, 32, -Math.PI * 0.25, Math.PI * 1.25); ctx.stroke();
        ctx.strokeStyle = PAL.terracotta;
        ctx.beginPath(); ctx.arc(0, 0, 32, -Math.PI * 0.72, -Math.PI * 0.28); ctx.stroke();
        ctx.restore();

        ctx.fillStyle = PAL.ink;
        ctx.font = 'italic 700 28px Georgia, serif';
        ctx.textAlign = "center";
        ctx.fillText("E. coli", ecx, ecy + 114);
        ctx.font = Paper.fSans(24, 600);
        ctx.fillStyle = PAL.inkSoft;
        ctx.fillText("Rekombinant hücre", ecx, ecy + 150);
      }

      // Panel 3: Petri dish (Stage 3) & White colony selected (Stage 4)
      if (st >= 3) {
        const petT = st === 3 ? t : 1;
        const pickT = st < 4 ? 0 : (st === 4 ? t : 1);
        Paper.drawArrow(ctx, x2 + boxW + 4, yTop + boxH * 0.5, x3 - 4, yTop + boxH * 0.5, PAL.sageDk, 4);
        Paper.drawRect(ctx, x3, yTop, boxW, boxH, { fill: PAL.cardstock, shadow: 1.2, seed: 720, stroke: PAL.sage, strokeWidth: 3 });
        Paper.drawTag(ctx, x3 + boxW * 0.5, yTop + 40, "3. Mavi / Beyaz Koloni", {
          fill: PAL.sage, textColor: PAL.cardstock, fontSize: 24, padX: 18, padY: 8, align: "center", seed: 721
        });

        const dcx = x3 + boxW * 0.5, dcy = yTop + 304, dr = 128;
        Paper.drawShape(ctx, c => { c.beginPath(); c.arc(dcx, dcy, dr, 0, Math.PI * 2); }, {
          fill: PAL.cream, shadow: 0.9, stroke: PAL.charcoal, strokeWidth: 3.5
        });

        const cols = [
          { dx: -64, dy: -54, white: false },
          { dx: -14, dy: -74, white: false },
          { dx:  54, dy: -46, white: true  },
          { dx: -72, dy:  20, white: false },
          { dx:   8, dy:   6, white: true, pick: true },
          { dx:  70, dy:  32, white: false },
          { dx: -36, dy:  72, white: true  },
          { dx:  34, dy:  80, white: false }
        ];

        for (let i = 0; i < cols.length; i++) {
          const col = cols[i];
          const r = (col.pick ? 16 : 13) * petT;
          if (r < 1) continue;
          Paper.drawShape(ctx, c => { c.beginPath(); c.arc(dcx + col.dx, dcy + col.dy, r, 0, Math.PI * 2); }, {
            fill: col.white ? PAL.cardstock : PAL.dustyBlue,
            shadow: 0.45,
            stroke: col.white ? PAL.charcoal : PAL.blueDk,
            strokeWidth: 2
          });
          if (col.pick && pickT > 0.05) {
            ctx.save();
            ctx.globalAlpha = pickT;
            Paper.drawShape(ctx, c => {
              c.beginPath();
              c.arc(dcx + col.dx, dcy + col.dy, 31, 0, Math.PI * 2);
              c.moveTo(dcx + col.dx + 23, dcy + col.dy);
              c.arc(dcx + col.dx, dcy + col.dy, 23, 0, Math.PI * 2, true);
            }, { fill: PAL.terracotta, shadow: 0.7 });
            ctx.restore();
          }
        }

        // Legend cleanly below petri dish
        ctx.textAlign = "left";
        ctx.fillStyle = PAL.blueDk;
        ctx.beginPath(); ctx.arc(x3 + 40, yTop + 496, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PAL.inkSoft; ctx.font = Paper.fSans(24, 600);
        ctx.fillText("Mavi: boş vektör", x3 + 62, yTop + 504);

        ctx.fillStyle = PAL.cardstock; ctx.strokeStyle = PAL.charcoal; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x3 + 40, yTop + 544, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = PAL.ink; ctx.font = Paper.fSans(24, 700);
        ctx.fillText("Beyaz: insert var ✓", x3 + 62, yTop + 552);

        if (pickT > 0.05) {
          ctx.save();
          ctx.globalAlpha = pickT;
          Paper.drawTag(ctx, x3 + boxW * 0.5, yTop + 622, "Beyaz koloni seçilir", {
            fill: PAL.sage, textColor: PAL.cardstock, fontSize: 25, padX: 24, padY: 11, align: "center", seed: 730
          });
          ctx.restore();
        }
      }
    }

    // -----------------------------------------------------------------------
    // S8 (slide 4) — Sequence: stages 0..2
    // 0: Sanger chromatogram peaks | 1: sequence types out | 2: 10 nt mustard ends
    // -----------------------------------------------------------------------
    function drawS8(ctx, st, t) {
      const peakT = st === 0 ? t : 1;
      const typeT = st < 1 ? 0 : (st === 1 ? t : 1);
      const endT  = st < 2 ? 0 : (st === 2 ? t : 1);

      // Top panel: Sanger Chromatogram on cream paper
      const cx = 24, cy = 22, cw = W - 48, ch = 368;
      Paper.drawRect(ctx, cx, cy, cw, ch, { fill: PAL.cardstock, shadow: 1.2, seed: 801 });

      ctx.textAlign = "left";
      ctx.fillStyle = PAL.ink;
      ctx.font = Paper.fSans(26, 800);
      ctx.fillText("Sanger Kromatogramı (A · C · G · T)", cx + 28, cy + 44);

      const bases = ["A", "C", "G", "T"];
      for (let i = 0; i < 4; i++) {
        Paper.drawTag(ctx, cx + cw - 246 + i * 58, cy + 40, bases[i], {
          fill: BASE_COL[bases[i]],
          textColor: PAL.cardstock,
          fontSize: 24,
          padX: 12,
          padY: 5,
          align: "center",
          mono: true,
          seed: 805 + i
        });
      }

      const baseY = cy + ch - 42;
      const plotX = cx + 36;
      const plotW = cw - 72;
      const stepX = plotW / (FULL_SEQ.length - 1);

      // Mustard shaded paper bands under first & last 10 nt (appear Stage 2)
      if (endT > 0.02) {
        ctx.save();
        ctx.globalAlpha = endT * 0.45;
        ctx.fillStyle = PAL.mustardPale;
        ctx.fillRect(plotX - 8, cy + 72, stepX * 9 + 16, baseY - (cy + 72));
        ctx.fillRect(plotX + stepX * 26 - 8, cy + 72, stepX * 9 + 16, baseY - (cy + 72));
        ctx.restore();
      }

      ctx.strokeStyle = PAL.inkSoft;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(plotX - 10, baseY); ctx.lineTo(plotX + plotW + 10, baseY); ctx.stroke();

      // Pre-computed Sanger Gaussian peaks (drawn via Path2D at 60 FPS)
      const clipW = (plotW + 24) * peakT;
      ctx.save();
      ctx.beginPath();
      ctx.rect(plotX - 12, cy + 70, clipW, ch - 84);
      ctx.clip();
      for (let bi = 0; bi < 4; bi++) {
        ctx.strokeStyle = BASE_COL[S8_BASES[bi]];
        ctx.lineWidth = 3.4;
        ctx.stroke(S8_PATHS[bi]);
      }
      ctx.restore();

      // Bottom panel: Typed DNA sequence (Stage 1+) & Mustard 10 nt end highlights (Stage 2)
      if (st >= 1) {
        const sx = 24, sy = 418, sw = W - 48, sh = 316;
        Paper.drawRect(ctx, sx, sy, sw, sh, { fill: PAL.cardstock, shadow: 1.2, seed: 820 });

        ctx.textAlign = "left";
        ctx.fillStyle = PAL.ink;
        ctx.font = Paper.fSans(25, 800);
        ctx.fillText("Okunan Dizi (5' → 3'):", sx + 28, sy + 44);

        const cellW = 25.6;
        const seqStartX = sx + 74;
        const seqY = sy + 144;

        ctx.font = Paper.fMono(24, 700);
        ctx.fillStyle = PAL.terraDk;
        ctx.textAlign = "right";
        ctx.fillText("5'", seqStartX - 14, seqY + 8);
        ctx.textAlign = "left";
        ctx.fillText("3'", seqStartX + FULL_SEQ.length * cellW + 10, seqY + 8);

        // Background strips behind ends & middle
        Paper.drawRect(ctx, seqStartX - 4, seqY - 28, 10 * cellW + 6, 54, {
          fill: endT > 0.2 ? PAL.mustard : PAL.cream,
          shadow: endT > 0.2 ? 0.65 : 0.2,
          stroke: endT > 0.2 ? PAL.mustardDk : PAL.creamDeep,
          strokeWidth: 2,
          seed: 830
        });
        Paper.drawRect(ctx, seqStartX + 10 * cellW + 4, seqY - 28, 16 * cellW - 8, 54, {
          fill: PAL.cream,
          shadow: 0.2,
          stroke: PAL.dustyBlue,
          strokeWidth: 1.8,
          seed: 831
        });
        Paper.drawRect(ctx, seqStartX + 26 * cellW - 2, seqY - 28, 10 * cellW + 6, 54, {
          fill: endT > 0.2 ? PAL.mustard : PAL.cream,
          shadow: endT > 0.2 ? 0.65 : 0.2,
          stroke: endT > 0.2 ? PAL.mustardDk : PAL.creamDeep,
          strokeWidth: 2,
          seed: 832
        });

        const typedCount = Math.max(1, Math.round(FULL_SEQ.length * typeT));
        ctx.font = Paper.fMono(25, 700);
        ctx.textAlign = "center";
        for (let i = 0; i < typedCount; i++) {
          const ch = FULL_SEQ[i];
          const isEnd = i < 10 || i >= 26;
          ctx.fillStyle = (isEnd && endT > 0.2) ? PAL.ink : BASE_COL[ch];
          ctx.fillText(ch, seqStartX + i * cellW + cellW * 0.5, seqY + 8);
        }

        if (endT > 0.05) {
          ctx.save();
          ctx.globalAlpha = endT;
          Paper.drawTag(ctx, seqStartX + 5 * cellW, sy + 244, "İlk 10 nt = RAPD", {
            fill: PAL.mustardPale, textColor: PAL.ink, fontSize: 24, padX: 16, padY: 7, align: "center", seed: 840
          });
          Paper.drawTag(ctx, seqStartX + 18 * cellW, sy + 244, "İç özgül dizi", {
            fill: PAL.bluePale, textColor: PAL.ink, fontSize: 24, padX: 16, padY: 7, align: "center", seed: 841
          });
          Paper.drawTag(ctx, seqStartX + 31 * cellW, sy + 244, "Son 10 nt = RAPD", {
            fill: PAL.mustardPale, textColor: PAL.ink, fontSize: 24, padX: 16, padY: 7, align: "center", seed: 842
          });
          ctx.restore();
        }
      }
    }

    // -----------------------------------------------------------------------
    // S9 (slide 5) — Design SCAR Primers: stages 0..4
    // 0: Yol 1 (10+10=20-mer) | 1: Yol 2 (internal 20-21 nt) | 2: Thermometer 36->55 °C
    // 3: 15-30 / 16-24 bp badge | 4: Takeaway stamp
    // -----------------------------------------------------------------------
    function drawS9(ctx, st, t) {
      const snap1 = st === 0 ? t : 1;
      const snap2 = st < 1 ? 0 : (st === 1 ? t : 1);
      const tempT = st < 2 ? 0 : (st === 2 || st===5 ? t : 1);

      const lx = 20, lw = 768;

      // Top-left: Yol 1 (10 mustard + 10 sage = 20-mer)
      Paper.drawRect(ctx, lx, 16, lw, 344, { fill: PAL.cardstock, shadow: 1.2, seed: 910, angle: -0.004 });
      Paper.drawTag(ctx, lx + 24, 54, "Yol 1 · SCAR 10 + 10 = 20-mer (D05) · Marul 24-mer", {
        fill: PAL.mustard, textColor: PAL.ink, fontSize: 24, padX: 18, padY: 8, seed: 911
      });

      const dy1 = 192, dy2 = 248;
      Paper.drawRect(ctx, lx + 38, dy1, lw - 76, 12, { fill: PAL.terracotta, shadow: 0.35, seed: 912, jitter: 0.9 });
      Paper.drawRect(ctx, lx + 38, dy2, lw - 76, 12, { fill: PAL.dustyBlue,  shadow: 0.35, seed: 913, jitter: 0.9 });
      ctx.strokeStyle = "rgba(36, 49, 57, 0.22)"; ctx.lineWidth = 2.5;
      for (let rx = lx + 64; rx < lx + lw - 54; rx += 28) {
        ctx.beginPath(); ctx.moveTo(rx, dy1 + 12); ctx.lineTo(rx, dy2); ctx.stroke();
      }

      const gap1 = (1 - snap1) * 58;
      Paper.drawRect(ctx, lx + 42, dy2 + 20, 148, 32, { fill: PAL.mustard, shadow: 0.65, seed: 914, jitter: 1 });
      Paper.drawRect(ctx, lx + 194 + gap1, dy2 + 20, 148, 32, { fill: PAL.sage, shadow: 0.65, seed: 915, jitter: 1 });
      ctx.font = Paper.fSans(24, 800); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = PAL.ink; ctx.fillText("RAPD 10 nt", lx + 116, dy2 + 36);
      ctx.fillStyle = PAL.cardstock; ctx.fillText("+10 nt", lx + 268 + gap1, dy2 + 36);

      Paper.drawTag(ctx, lx + 465, dy2 + 36, "20-mer F →", {
        fill: PAL.cream, textColor: PAL.ink, fontSize: 24, padX: 14, padY: 4, align: "center", seed: 916, shadow: 0.3
      });

      const rEnd = lx + lw - 42;
      Paper.drawRect(ctx, rEnd - 148, dy1 - 40, 148, 32, { fill: PAL.mustard, shadow: 0.65, seed: 917, jitter: 1 });
      Paper.drawRect(ctx, rEnd - 300 - gap1, dy1 - 40, 148, 32, { fill: PAL.sage, shadow: 0.65, seed: 918, jitter: 1 });
      ctx.fillStyle = PAL.ink; ctx.fillText("RAPD 10 nt", rEnd - 74, dy1 - 24);
      ctx.fillStyle = PAL.cardstock; ctx.fillText("+10 nt", rEnd - 226 - gap1, dy1 - 24);

      Paper.drawTag(ctx, rEnd - 464, dy1 - 24, "← 20-mer R", {
        fill: PAL.cream, textColor: PAL.ink, fontSize: 24, padX: 14, padY: 5, align: "center", seed: 919, shadow: 0.3
      });

      // Bottom-left: Yol 2 (Internal Primer3 20-21 nt) — Stage 1+
      if (st >= 1) {
        ctx.save();
        ctx.globalAlpha = snap2;
        Paper.drawRect(ctx, lx, 384, lw, 356, { fill: PAL.cardstock, shadow: 1.2, seed: 920, angle: 0.004 });
        Paper.drawTag(ctx, lx + 24, 422, "Yol 2 · İçten yeni primer: 20–21 nt (Primer3)", {
          fill: PAL.sage, textColor: PAL.cardstock, fontSize: 24, padX: 18, padY: 8, seed: 921
        });

        const iy1 = 548, iy2 = 626;
        Paper.drawRect(ctx, lx + 38, iy1, lw - 76, 12, { fill: PAL.terracotta, shadow: 0.35, seed: 922, jitter: 0.9 });
        Paper.drawRect(ctx, lx + 38, iy2, lw - 76, 12, { fill: PAL.dustyBlue,  shadow: 0.35, seed: 923, jitter: 0.9 });

        // Pale unused RAPD ends
        Paper.drawRect(ctx, lx + 42, iy2 + 20, 96, 16, { fill: PAL.mustardPale, shadow: 0.2, seed: 924, jitter: 0.8 });
        Paper.drawRect(ctx, lx + lw - 138, iy1 - 24, 96, 16, { fill: PAL.mustardPale, shadow: 0.2, seed: 925, jitter: 0.8 });

        const inF = lx + 178, inR = lx + lw - 374;
        const drop = (1 - snap2) * 30;
        Paper.drawRect(ctx, inF, iy1 + 18, (inR + 196) - inF, iy2 - iy1 - 24, { fill: PAL.sagePale, shadow: 0.25, seed: 926 });
        ctx.fillStyle = PAL.ink; ctx.font = Paper.fSans(24, 700); ctx.textAlign = "center";
        ctx.fillText("RAPD 294 → SCAR 186 bp", lx + lw * 0.5, (iy1 + iy2) * 0.5 + 6);

        Paper.drawRect(ctx, inF, iy2 + 20 + drop, 196, 32, { fill: PAL.sage, shadow: 0.7, seed: 927 });
        Paper.drawRect(ctx, inR, iy1 - 40 - drop, 196, 32, { fill: PAL.sage, shadow: 0.7, seed: 928 });
        ctx.fillStyle = PAL.cardstock; ctx.font = Paper.fSans(24, 800);
        ctx.fillText("20–21 nt F →", inF + 98, iy2 + 36 + drop);
        ctx.fillText("← 20–21 nt R", inR + 98, iy1 - 24 - drop);

        ctx.fillStyle = PAL.inkSoft; ctx.font = Paper.fSans(24, 700); ctx.textAlign = "left";
        ctx.fillText("Hurma · ALAMERI F/R · Tm 60,5–61,3 °C · Q18", lx + 38, 706);
        ctx.restore();
      }

      // Right: Vertical Cut-Paper Thermometer (Stage 2+)
      if (st >= 2) {
        const tx = 812, ty = 16, tw = 290, th = 724;
        const tempVal = Math.round(36 + (55 - 36) * tempT);

        Paper.drawRect(ctx, tx, ty, tw, th, { fill: PAL.cardstock, shadow: 1.4, seed: 940, angle: 0.008 });
        ctx.fillStyle = PAL.ink; ctx.font = Paper.fSans(25, 800); ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("BAĞLANMA", tx + tw * 0.5, ty + 42);

        Paper.drawTag(ctx, tx + tw * 0.5, ty + 100, `${tempVal} °C`, {
          fill: tempVal >= 50 ? PAL.sage : PAL.mustard,
          textColor: tempVal >= 50 ? PAL.cardstock : PAL.ink,
          fontSize: 38,
          padX: 28,
          padY: 10,
          align: "center",
          seed: 941
        });

        const tubeX = tx + 86;
        const tubeTop = ty + 166;
        const tubeH = 420;
        const bulbY = tubeTop + tubeH + 26;

        Paper.drawShape(ctx, c => { c.beginPath(); c.roundRect(tubeX - 24, tubeTop, 48, tubeH + 22, 24); }, {
          fill: PAL.charcoal, shadow: 0.5, darkGrain: true
        });
        Paper.drawShape(ctx, c => { c.beginPath(); c.roundRect(tubeX - 15, tubeTop + 8, 30, tubeH + 12, 15); }, {
          fill: PAL.cream, shadow: 0
        });

        const y36 = tubeTop + 286;
        const y55 = tubeTop + 82;
        const curTop = y36 - (y36 - y55) * tempT;
        ctx.fillStyle = PAL.mustard;
        ctx.fillRect(tubeX - 13, y36, 26, (tubeTop + tubeH + 20) - y36);
        if (curTop < y36) {
          ctx.fillStyle = PAL.sage;
          ctx.fillRect(tubeX - 13, curTop, 26, y36 - curTop);
        }

        Paper.drawShape(ctx, c => { c.beginPath(); c.arc(tubeX, bulbY, 38, 0, Math.PI * 2); }, { fill: PAL.charcoal, shadow: 0.7, darkGrain: true });
        Paper.drawShape(ctx, c => { c.beginPath(); c.arc(tubeX, bulbY, 28, 0, Math.PI * 2); }, { fill: PAL.terracotta, shadow: 0.2 });

        // Left-side calibration ticks (never colliding with right leaders!)
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.6;
        for (let k = 0; k <= 8; k++) {
          const tyk = tubeTop + 34 + k * 45;
          ctx.beginPath();
          ctx.moveTo(tubeX - 30, tyk);
          ctx.lineTo(tubeX - ((k === 1 || k === 5) ? 50 : 40), tyk);
          ctx.stroke();
        }

        Paper.drawTag(ctx, tubeX + 42, y55, "SCAR 55 °C", { fill: PAL.sagePale, textColor: PAL.ink, fontSize: 24, padX: 10, padY: 6, seed: 945 });
        Paper.drawLeader(ctx, tubeX + 50, y55, tubeX + 20, y55, PAL.ink);

        Paper.drawTag(ctx, tubeX + 42, y36, "RAPD 36 °C", { fill: PAL.mustardPale, textColor: PAL.ink, fontSize: 24, padX: 10, padY: 6, seed: 946 });
        Paper.drawLeader(ctx, tubeX + 50, y36, tubeX + 20, y36, PAL.ink);
      }
    }

    // -----------------------------------------------------------------------
    // S10 (slide 6) — PCR Cycle: stages 0..4
    // 0: 94°C denature | 1: 55°C anneal | 2: 72°C extend | 3: copy counter | 4: 36->55 summary
    // -----------------------------------------------------------------------
    function drawS10(ctx, st, t) {
      // Left card: Circular 3-phase thermal cycler
      const lx = 20, ly = 16, lw = 512, lh = 724;
      Paper.drawRect(ctx, lx, ly, lw, lh, { fill: PAL.cardstock, shadow: 1.2, seed: 1001, angle: -0.004 });

      const rcx = lx + lw * 0.5, rcy = ly + 332, rr = 152;
      const arcs = [
        { a0: -Math.PI * 0.85, a1: -Math.PI * 0.18, col: PAL.terracotta, temp: "94 °C", lbl: "Ayrılma",  tx: rcx,       ty: rcy - 216, on: st >= 0 },
        { a0: -Math.PI * 0.12, a1:  Math.PI * 0.50, col: PAL.sage,       temp: "55 °C", lbl: "Bağlanma", tx: rcx + 128, ty: rcy + 194, on: st >= 1 },
        { a0:  Math.PI * 0.56, a1:  Math.PI * 1.12, col: PAL.dustyBlue,  temp: "72 °C", lbl: "Uzama",    tx: rcx - 128, ty: rcy + 194, on: st >= 2 }
      ];

      for (let i = 0; i < 3; i++) {
        const a = arcs[i];
        const active = (st === i);
        ctx.save();
        ctx.globalAlpha = a.on ? 1 : 0.28;
        ctx.strokeStyle = a.col;
        ctx.lineWidth = active ? 20 : 14;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(rcx, rcy, rr, a.a0, a.a1);
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = a.on ? PAL.ink : PAL.inkSoft;
        ctx.font = Paper.fSerif(30, 700);
        ctx.fillText(a.temp, a.tx, a.ty);
        ctx.font = Paper.fSans(24, 700);
        ctx.fillStyle = a.col;
        ctx.fillText(a.lbl, a.tx, a.ty + 30);
        ctx.restore();
      }

      // Center DNA showing active PCR stage
      const sep = st === 0 ? (10 + 26 * t) : 36;
      Paper.drawRect(ctx, rcx - 88, rcy - sep, 176, 10, { fill: PAL.terracotta, shadow: 0.35, seed: 1010, jitter: 0.8 });
      Paper.drawRect(ctx, rcx - 88, rcy + sep - 10, 176, 10, { fill: PAL.dustyBlue, shadow: 0.35, seed: 1011, jitter: 0.8 });

      if (st >= 1) {
        const annT = st === 1 ? t : 1;
        const off = (1 - annT) * 26;
        Paper.drawRect(ctx, rcx + 30, rcy - sep + 14 + off, 54, 12, { fill: PAL.sage, shadow: 0.4, seed: 1012, jitter: 0.6 });
        Paper.drawRect(ctx, rcx - 84, rcy + sep - 26 - off, 54, 12, { fill: PAL.sage, shadow: 0.4, seed: 1013, jitter: 0.6 });
      }
      if (st >= 2) {
        const extT = st === 2 ? t : 1;
        const extW = 114 * extT;
        Paper.drawRect(ctx, rcx + 30 - extW, rcy - sep + 16, extW, 8, { fill: PAL.bluePale, shadow: 0.2, seed: 1014, jitter: 0.6 });
        Paper.drawRect(ctx, rcx - 30, rcy + sep - 24, extW, 8, { fill: PAL.terraPale, shadow: 0.2, seed: 1015, jitter: 0.6 });
      }

      if (st >= 4) {
        const fT = st === 4 ? t : 1;
        ctx.save();
        ctx.globalAlpha = fT;
        Paper.drawTag(ctx, rcx, ly + lh - 58, "RAPD 36 °C → SCAR 55 °C", {
          fill: PAL.sage, textColor: PAL.cardstock, fontSize: 25, padX: 24, padY: 10, align: "center", seed: 1020
        });
        ctx.restore();
      }

      // Right card: Exponential copy counter (Stage 3+)
      const rx = 556, ry = 16, rw = 544, rh = 724;
      Paper.drawRect(ctx, rx, ry, rw, rh, { fill: PAL.cardstock, shadow: 1.2, seed: 1030, angle: 0.004 });
      Paper.drawTag(ctx, rx + 26, ry + 48, "Üstel Çoğalma · 2ⁿ", {
        fill: PAL.dustyBlue, textColor: PAL.cardstock, fontSize: 26, padX: 20, padY: 8, seed: 1031
      });

      const ladderT = st < 3 ? 0 : (st === 3 ? t : 1);
      const rows = [
        { lbl: "Döngü 0", val: "1",  n: 1  },
        { lbl: "Döngü 1", val: "2",  n: 2  },
        { lbl: "Döngü 2", val: "4",  n: 4  },
        { lbl: "Döngü 3", val: "8",  n: 8  },
        { lbl: "Döngü 4", val: "16", n: 16 }
      ];
      for (let i = 0; i < rows.length; i++) {
        const rowY = ry + 114 + i * 82;
        const on = st >= 3 && ladderT >= i * 0.16;
        ctx.save();
        ctx.globalAlpha = on ? 1 : 0.22;
        ctx.textAlign = "left";
        ctx.fillStyle = PAL.ink; ctx.font = Paper.fSans(24, 700);
        ctx.fillText(rows[i].lbl, rx + 28, rowY + 24);

        const gap = Math.min(26, 270 / rows[i].n);
        for (let b = 0; b < rows[i].n; b++) {
          const bx = rx + 158 + b * gap;
          ctx.fillStyle = b % 2 === 0 ? PAL.terracotta : PAL.dustyBlue;
          ctx.fillRect(bx, rowY + 4, Math.max(6, gap - 6), 12);
          ctx.fillStyle = PAL.sage;
          ctx.fillRect(bx, rowY + 20, Math.max(6, gap - 6), 12);
        }

        ctx.textAlign = "right";
        ctx.fillStyle = PAL.sageDk; ctx.font = Paper.fMono(28, 700);
        ctx.fillText(rows[i].val, rx + rw - 32, rowY + 26);
        ctx.restore();
      }

      if (st >= 3) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.2, ladderT);
        Paper.drawRect(ctx, rx + 28, ry + 540, rw - 56, 146, {
          fill: PAL.sagePale, shadow: 0.85, stroke: PAL.sageDk, strokeWidth: 3, seed: 1040
        });
        ctx.textAlign = "center";
        ctx.fillStyle = PAL.ink;
        ctx.font = Paper.fSerif(42, 700);
        ctx.fillText("milyarlarca kopya", rx + rw * 0.5, ry + 602);
        ctx.font = Paper.fSans(24, 700);
        ctx.fillStyle = PAL.sageDk;
        ctx.fillText("1 → 2 → 4 → 8 → … tek hedef bölge", rx + rw * 0.5, ry + 650);
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // S11 (slide 7) — SCAR Gel: stages 0..4
    // 0: RAPD gel | 1: SCAR gel beside it | 2: extra RAPD bands fade
    // 3: 294 -> 186 bp banner | 4: direct dye callout
    // -----------------------------------------------------------------------
    function drawS11(ctx, st, t) {
      const scarIn = st < 1 ? 0 : (st === 1 ? t : 1);
      const fadeT  = st < 2 ? 0 : (st === 2 ? t : 1);
      const bpT    = st < 3 ? 0 : (st === 3 ? t : 1);
      const dyeT   = st < 4 ? 0 : (st === 4 ? t : 1);

      const gy = 20, gh = 602, gw = 448;
      const gx1 = 28, gx2 = W - 28 - gw;

      // Left: RAPD gel
      Paper.drawRect(ctx, gx1, gy, gw, gh, { fill: PAL.cardstock, shadow: 1.2, stroke: PAL.mustardDk, strokeWidth: 2.5, seed: 1101 });
      Paper.drawTag(ctx, gx1 + gw * 0.5, gy + 36, "RAPD Jeli (çok bant)", {
        fill: PAL.mustard, textColor: PAL.ink, fontSize: 25, padX: 22, padY: 8, align: "center", seed: 1102
      });

      const inner1 = { x: gx1 + 24, y: gy + 74, w: gw - 48, h: gh - 96 };
      Paper.drawRect(ctx, inner1.x, inner1.y, inner1.w, inner1.h, { fill: PAL.cream, shadow: 0.3, seed: 1103 });

      const lw1 = inner1.w / 3;
      let targetY = 0;
      for (let i = 0; i < 3; i++) {
        const lane = RAPD_LANES[i];
        const lx = inner1.x + i * lw1 + lw1 * 0.5;
        ctx.fillStyle = PAL.ink; ctx.font = Paper.fSans(24, 800); ctx.textAlign = "center";
        ctx.fillText(lane.label, lx, inner1.y + 30);
        Paper.drawRect(ctx, lx - 36, inner1.y + 46, 72, 14, { fill: PAL.charcoal, shadow: 0.2, darkGrain: true, seed: 1110 + i });

        for (let b = 0; b < lane.bands.length; b++) {
          const frac = lane.bands[b];
          const isTarget = Math.abs(frac - TARGET_Y) < 0.01;
          const by = inner1.y + 82 + frac * (inner1.h - 112);
          if (isTarget) targetY = by;

          ctx.save();
          ctx.globalAlpha = isTarget ? 1 : (1 - fadeT * 0.82);
          Paper.drawRect(ctx, lx - 35, by - 6, 70, isTarget ? 14 : 10, {
            fill: isTarget ? PAL.mustard : PAL.charcoal,
            shadow: isTarget ? 0.65 : 0.25,
            darkGrain: !isTarget,
            seed: 1120 + i * 10 + b
          });
          ctx.restore();
        }
      }
      // Terracotta ring on Lane 3 target
      Paper.drawShape(ctx, c => {
        c.beginPath();
        c.ellipse(inner1.x + 2.5 * lw1, targetY, 54, 22, 0, 0, Math.PI * 2);
        c.moveTo(inner1.x + 2.5 * lw1 + 45, targetY);
        c.ellipse(inner1.x + 2.5 * lw1, targetY, 45, 14, 0, 0, Math.PI * 2, true);
      }, { fill: PAL.terracotta, shadow: 0.65 });

      // Right: SCAR gel (Stage 1+)
      if (st >= 1) {
        ctx.save();
        ctx.globalAlpha = scarIn;
        const midX1 = gx1 + gw + 18, midX2 = gx2 - 18, midY = gy + gh * 0.5;
        Paper.drawArrow(ctx, midX1, midY, midX2, midY, PAL.sageDk, 5);
        Paper.drawTag(ctx, (midX1 + midX2) * 0.5, midY - 36, "SCAR", {
          fill: PAL.sage, textColor: PAL.cardstock, fontSize: 24, padX: 14, padY: 5, align: "center", seed: 1130
        });
        Paper.drawTag(ctx, (midX1 + midX2) * 0.5, midY + 38, "55 °C", {
          fill: PAL.cream, textColor: PAL.ink, fontSize: 24, padX: 12, padY: 5, align: "center", seed: 1131
        });

        Paper.drawRect(ctx, gx2, gy, gw, gh, { fill: PAL.cardstock, shadow: 1.3, stroke: PAL.sageDk, strokeWidth: 3, seed: 1140 });
        Paper.drawTag(ctx, gx2 + gw * 0.5, gy + 36, "SCAR Jeli (tek bant)", {
          fill: PAL.sage, textColor: PAL.cardstock, fontSize: 25, padX: 22, padY: 8, align: "center", seed: 1141
        });

        const inner2 = { x: gx2 + 24, y: gy + 74, w: gw - 48, h: gh - 96 };
        Paper.drawRect(ctx, inner2.x, inner2.y, inner2.w, inner2.h, { fill: PAL.cream, shadow: 0.3, seed: 1142 });

        const lw2 = inner2.w / 3;
        const scarY = inner2.y + 82 + 0.64 * (inner2.h - 112);
        for (let i = 0; i < 3; i++) {
          const lane = RAPD_LANES[i];
          const lx = inner2.x + i * lw2 + lw2 * 0.5;
          ctx.fillStyle = lane.trait ? PAL.sageDk : PAL.inkSoft;
          ctx.font = Paper.fSans(24, 800); ctx.textAlign = "center";
          ctx.fillText(lane.label, lx, inner2.y + 30);
          Paper.drawRect(ctx, lx - 36, inner2.y + 46, 72, 14, { fill: PAL.charcoal, shadow: 0.2, darkGrain: true, seed: 1150 + i });

          if (lane.trait) {
            const curY = inner2.y + 62 + (scarY - (inner2.y + 62)) * scarIn;
            Paper.drawRect(ctx, lx - 38, curY - 8, 76, 17, {
              fill: PAL.sage, shadow: 0.75, stroke: PAL.sageDk, strokeWidth: 1.8, seed: 1160 + i
            });
          }
        }
        ctx.restore();
      }

      // Stage 3+: Bottom 294 -> 186 bp banner
      if (st >= 3) {
        ctx.save();
        ctx.globalAlpha = bpT;
        Paper.drawTag(ctx, W * 0.5, 686, "Hurma (Q18): 294 bp (RAPD) → 186 bp (SCAR) · Tek, net bant", {
          fill: PAL.sagePale, textColor: PAL.ink, fontSize: 27, padX: 30, padY: 14, align: "center", seed: 1170
        });
        ctx.restore();
      }

      // Stage 4: Direct dye callout pinned cleanly on SCAR gel
      if (st >= 4) {
        ctx.save();
        ctx.globalAlpha = dyeT;
        Paper.drawTag(ctx, gx2 + gw * 0.5, gy + 240, "Jel şart değil → boya ile görünür", {
          fill: PAL.terraPale, textColor: PAL.ink, fontSize: 24, padX: 18, padY: 9, align: "center", seed: 1180, angle: -0.02
        });
        ctx.restore();
      }
    }

    function decode(code) {
      return { slide: Math.floor(code / 10), stage: code % 10 };
    }

    const views = new Map();
    function view(key,w=620,h=620) {
      if (!views.has(key)) views.set(key,Mol.view(w,h));
      return views.get(key);
    }
    const lensCodes=new Set([14,23,32,34,41,75]);
    const molecular=code=>lensCodes.has(code) || code===55 || code>=60 && code<=63;
    function draw(ctx, code, p) {
      ctx.clearRect(0, 0, W, H);
      window.__molLabels=[];
      canvas.dataset.render="paper";
      delete canvas.dataset.lens;
      const { slide, stage } = decode(code);
      const t = Paper.easeOutCubic(p);
      if (lensCodes.has(code)) {
        const ready=!!Mol.renderer();
        if(code===23) drawS6(ctx,ready?3:2,1);
        if(code===14) {
          drawS5(ctx,3,1,ready);
        }
        if(code===32) drawS7(ctx,1,1);
        if(code===34) {
          // Keep the recombinant cell in view beside its close-up.
          ctx.save();
          if(ready) ctx.translate(-370,0);
          drawS7(ctx,2,1,ready);
          ctx.restore();
        }
        if(code===41) {
          drawS8(ctx,ready?0:2,ready?Mol.interval(p,.56,1):1);
          if(ready) {
            Paper.drawRect(ctx,24,424,432,241,{fill:PAL.cream,seed:823});
            for(let i=0;i<4;i++) {
              const y=468+i*50, x=181+58*i;
              Paper.drawRect(ctx,96,y, x-96,10,{fill:PAL.sage});
              ctx.font=Paper.fSans(24,700);
              ctx.textAlign="center";
              ctx.fillStyle=PAL.ink;
              ctx.fillText("5′",66,y+12);
              Paper.drawTag(ctx,x,y+5,FULL_SEQ[i],{fill:BASE_COL[FULL_SEQ[i]],textColor:PAL.cardstock,fontSize:24});
            }
          }
        }
        if(code===75) drawS11(ctx,4,1);
        if(ready) Mol.benchLens(view(code),ctx,code,p,FULL_SEQ);
        return;
      }
      if (slide===6 || code===55) {
        if (!Mol.renderer()) {
          if(slide===6) drawS10(ctx,stage,t);
          else drawS9(ctx,4,1);
        } else if (slide===6) {
          drawS10(ctx,stage,t);
          Mol.pcr(view("pcr",562,740),ctx,stage,p);
        } else {
          drawS9(ctx,5,Mol.interval(p,.28,.91));
          ctx.clearRect(0,0,805,H);
          Paper.drawRect(ctx,17,16,770,724,{fill:PAL.cardstock,seed:950});
          Paper.drawTag(ctx,402,694,"RAPD 36 °C → SCAR 55 °C",{align:"center",fill:PAL.sagePale});
          Paper.drawLeader(ctx,747,310,898,266,PAL.terraDk);
          Mol.temperature(view("temp"),ctx,p);
        }
        return;
      }
      switch (slide) {
        case 1: drawS5(ctx, stage, t); break;
        case 2: drawS6(ctx, stage, t); break;
        case 3: drawS7(ctx, [0,1,1,2,2,3,4][stage] ?? 4, t); break;
        case 4: drawS8(ctx, Math.max(0,stage-1), stage===0?0:t); break;
        case 5: drawS9(ctx, stage, t); break;
        case 6: drawS10(ctx, stage, t); break;
        case 7: drawS11(ctx, stage, t); break;
        default: drawS5(ctx, 0, t); break;
      }
    }

    const runner = Paper.createStepRunner(canvas, draw, {
      duration:750,revDuration:620,initialStage:10,
      durations:(code,dir)=>molecular(code) ? (dir<0?1250:code===62?3100:2400) : undefined
    });

    function resolveCode(stepVal) {
      const slideEl = host.closest(".slide");
      const slideNum = Math.max(1, Math.min(7, Number(slideEl?.dataset.sceneStep) || 1));
      const localStage = Math.max(0, (stepVal ?? slideNum) - slideNum);
      return slideNum * 10 + localStage;
    }

    return {
      steps: 11,
      mount() { host.append(canvas); },
      step(n, dir) {
        const code=resolveCode(n);
        runner.setStage(code,dir<0 && code!==runner.current()-1 ? 0 : dir);
      },
      reset() { runner.reset(resolveCode()); },
      pause() { runner.pause(); },
      resume() { runner.resume(); },
      destroy() { runner.destroy(); views.forEach(v=>v.destroy()); canvas.remove(); }
    };
  });
})();
