(() => {
  "use strict";

  const W = 852;
  const H = 438;

  // Exact Q18 Figure 4 pattern from SUNUM_METNI.md S16:
  // Males (186 bp band + ♂): 2, 3, 5, 7, 11, 13, 15
  // Females (no band + ♀):   1, 4, 6, 8, 9, 10, 12, 14
  const MALES = new Set([2, 3, 5, 7, 11, 13, 15]);
  const COUNT = 15;

  window.registerScene("S16", host => {
    const Paper = window.Paper;
    const PAL = Paper.PAL;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;

    function drawSeedling(ctx, cx, baseY, isMale, badgeT, seed) {
      // Terracotta cut-paper nursery pot
      Paper.drawShape(ctx, c => {
        c.beginPath();
        c.moveTo(cx - 13, baseY - 22);
        c.lineTo(cx + 13, baseY - 22);
        c.lineTo(cx + 10, baseY);
        c.lineTo(cx - 10, baseY);
        c.closePath();
      }, { fill: PAL.terracotta, shadow: 0.4, seed });
      Paper.drawRect(ctx, cx - 15, baseY - 27, 30, 7, { fill: PAL.terraDk, shadow: 0.15, seed: seed + 1, jitter: 0.5 });

      // Sage cut-paper palm fronds
      const leafCol = (badgeT > 0.5 && isMale) ? PAL.sageDk : PAL.sage;
      ctx.save();
      ctx.strokeStyle = leafCol;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 26); ctx.lineTo(cx, baseY - 64);
      ctx.moveTo(cx, baseY - 34); ctx.quadraticCurveTo(cx - 10, baseY - 50, cx - 16, baseY - 56);
      ctx.moveTo(cx, baseY - 42); ctx.quadraticCurveTo(cx - 8,  baseY - 58, cx - 13, baseY - 68);
      ctx.moveTo(cx, baseY - 34); ctx.quadraticCurveTo(cx + 10, baseY - 50, cx + 16, baseY - 56);
      ctx.moveTo(cx, baseY - 42); ctx.quadraticCurveTo(cx + 8,  baseY - 58, cx + 13, baseY - 68);
      ctx.stroke();
      ctx.restore();

      // Dropping ♂ (dusty blue) or ♀ (light terracotta) cut-paper badge (Stage 8+ = step >= 8)
      if (badgeT > 0.04) {
        const drop = Paper.easeOutBack(badgeT);
        const by = baseY - 126 + drop * 32;
        ctx.save();
        ctx.globalAlpha = Math.min(1, badgeT * 1.5);
        Paper.drawShape(ctx, c => { c.beginPath(); c.arc(cx, by, 17, 0, Math.PI * 2); }, {
          fill: isMale ? PAL.dustyBlue : PAL.terraLight,
          shadow: 0.55,
          stroke: isMale ? PAL.blueDk : PAL.terraDk,
          strokeWidth: 1.6
        });
        ctx.fillStyle = isMale ? PAL.cardstock : PAL.ink;
        ctx.font = Paper.fSans(24, 800);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isMale ? "♂" : "♀", cx, by + 1);
        ctx.restore();
      }
    }

    // Stages on S16:
    // step 0..5: the molecular lens occupies this slot before the gel.
    // step 6 (stage 7): 15 seedlings in pots + 15 gel wells appear
    // step 7 (stage 8): gel runs, 186 bp sage bands appear on wells 2,3,5,7,11,13,15
    // step 8 (stage 9): ♂/♀ badges drop onto all 15 seedlings
    // step 9 (stage 10): settled gel + finding cards below appear
    function draw(ctx, stage, p) {
      ctx.clearRect(0, 0, W, H);
      const t = Paper.easeOutCubic(p);

      const leftPad = 122;
      const rightPad = 18;
      const usableW = W - leftPad - rightPad;
      const stepX = usableW / COUNT;

      // Top header + high-contrast cut-paper legend (all >= 24px)
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = PAL.ink;
      ctx.font = Paper.fSans(24, 800);
      ctx.fillText("15 hurma fidanı (Q18 Şekil 4)", 14, 28);

      Paper.drawTag(ctx, 376, 20, "♂ Erkek (7): var", {
        fill: PAL.bluePale, textColor: PAL.ink, fontSize: 24, padX: 14, padY: 4, seed: 1601, shadow: 0.25
      });
      Paper.drawTag(ctx, 616, 20, "♀ Dişi (8): yok", {
        fill: PAL.terraPale, textColor: PAL.ink, fontSize: 24, padX: 14, padY: 4, seed: 1602, shadow: 0.25
      });

      const gelX = leftPad - 10;
      const gelY = 248;
      const gelW = usableW + 20;
      const gelH = 178;

      Paper.drawRect(ctx, gelX, gelY, gelW, gelH, {
        fill: PAL.cardstock, shadow: 0.6, stroke: PAL.charcoal, strokeWidth: 2.2, seed: 1610
      });

      const bandY = gelY + 122;
      const runT   = stage < 7 ? 0 : (stage === 7 ? t : 1);
      const badgeT = stage < 8 ? 0 : (stage === 8 ? t : 1);

      // Single-line "186 bp" paper tag on left of gel + dotted guide line
      Paper.drawTag(ctx, gelX - 8, bandY, "186 bp", {
        fill: PAL.sage, textColor: PAL.cardstock, fontSize: 24, padX: 11, padY: 5, align: "right", mono: true, seed: 1611, shadow: 0.35
      });

      ctx.save();
      ctx.strokeStyle = PAL.sageDk;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(gelX + 4, bandY);
      ctx.lineTo(gelX + gelW - 4, bandY);
      ctx.stroke();
      ctx.restore();

      const potIn = stage <= 6 ? t : 1;

      for (let i = 0; i < COUNT; i++) {
        const well = i + 1;
        const isMale = MALES.has(well);
        const cx = leftPad + i * stepX + stepX * 0.5;

        const localBand  = Paper.easeOutCubic(runT * 1.45 - (i / COUNT) * 0.45);
        const localBadge = Paper.easeOutCubic(badgeT * 1.45 - (i / COUNT) * 0.45);

        ctx.save();
        ctx.globalAlpha = potIn;
        drawSeedling(ctx, cx, 194, isMale, localBadge, 1700 + i * 3);

        // Well numbers 1..15 (>= 24px)
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = localBadge > 0.2 ? (isMale ? PAL.blueDk : PAL.terraDk) : PAL.ink;
        ctx.font = Paper.fSans(24, 800);
        ctx.fillText(String(well), cx, 232);

        // High-contrast charcoal gel well cutout
        Paper.drawRect(ctx, cx - 13, gelY + 16, 26, 11, {
          fill: PAL.charcoal, shadow: 0.15, darkGrain: true, seed: 1750 + i, jitter: 0.5
        });

        // Sage 186 bp band ONLY in male wells (2, 3, 5, 7, 11, 13, 15)
        if (isMale && localBand > 0.02) {
          const curY = gelY + 28 + (bandY - (gelY + 28)) * localBand;
          Paper.drawRect(ctx, cx - 14, curY - 7, 28, 15, {
            fill: PAL.sage, shadow: 0.55, stroke: PAL.sageDk, strokeWidth: 1.5, seed: 1780 + i, jitter: 0.7
          });
        }
        ctx.restore();
      }
    }

    const box=host.parentElement, rows=host.closest(".slide").querySelectorAll(".s16-steps li");
    const heading=box.previousElementSibling;
    const resultTitle=heading.textContent;
    // Without WebGL keep the method visible until the seedlings actually enter.
    function drawMethod(ctx,stage) {
      ctx.clearRect(0,0,W,H);
      const tag=(text,x,y,fill=PAL.cardstock)=>Paper.drawTag(ctx,x,y,text,{
        align:"center",fontSize:30,fill,padX:20,padY:10
      });
      const middle=W/2;
      if(stage===3) {
        tag("RAPD · 294 bp",middle,80,PAL.mustardPale);
        tag("Klonlama → Dizileme",middle,210);
        tag("GenBank'ta benzeri yok",middle,340,PAL.sagePale);
      } else if(stage===4) {
        for(const side of [1,-1]) {
          const y=195-80*side;
          Paper.drawRect(ctx,105,y,642,10,{fill:side>0?PAL.terracotta:PAL.dustyBlue});
          const x=middle+155*side;
          tag(side>0?"3′ ← ALAMERI R 5′":"5′ ALAMERI F → 3′",x,y+5+side*40,PAL.sagePale);
        }
        tag("SCAR · 186 bp",middle,375);
      } else {
        const scar=stage===5;
        tag(stage===1?"DNA havuzları":scar?"SCAR · ALAMERI F/R":"RAPD · OPC-06",middle,70);
        for(const side of [-1,1]) {
          const x=middle+side*165;
          tag(side>0?"21 ♂":"21 ♀",x,168,side>0?PAL.bluePale:PAL.terraPale);
          if(stage!==1) tag(side<0?"Hedef bant yok":scar?"186 bp":"294 bp",x,250);
        }
        if(stage!==1) tag(scar?"55 °C":"36 °C",middle,355,scar?PAL.sagePale:PAL.mustardPale);
      }
    }
    let view;
    function render(ctx,stage,p) {
      window.__molLabels=[];
      delete canvas.dataset.lens;
      const early=stage>=1 && stage<=5;
      const title=early?"Yöntem":resultTitle;
      if(heading.textContent!==title) heading.textContent=title;
      const molecular=(early || stage===6 && p<.36) && !!Mol.renderer();
      box.classList.toggle("molecular",molecular);
      rows.forEach((row,i)=>row.classList.toggle("current",stage===i+1));
      const height=molecular?680:H;
      if(canvas.height!==height) canvas.height=height;
      if(molecular) {
        ctx.clearRect(0,0,W,height);
        view ??= Mol.view(660,660);
        Mol.article(view,ctx,stage,p);
      } else {
        canvas.dataset.render="paper";
        if(early) drawMethod(ctx,stage);
        else draw(ctx,stage,stage===6?Math.max(0,(p-.36)/.64):p);
      }
    }
    const runner = Paper.createStepRunner(canvas,render,{
      duration:820,revDuration:650,
      durations:(stage,dir)=>stage>0 && stage<=6 ? (dir<0?1200:stage===6?1600:2600) : undefined
    });

    return {
      steps: 9,
      mount() { host.append(canvas); },
      step(n, dir) { runner.setStage(n,dir<0 && n!==runner.current()-1 || !n&&!runner.current()?0:dir); },
      reset() { runner.reset(0); },
      pause() { runner.pause(); },
      resume() { runner.resume(); },
      destroy() { runner.destroy(); view?.destroy(); canvas.remove(); }
    };
  });
})();
