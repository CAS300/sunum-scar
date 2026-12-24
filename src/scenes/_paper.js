(() => {
  "use strict";

  const PAL = {
    cream:       "#F3EBDD",
    cardstock:   "#FFF8EB",
    creamDeep:   "#E6DAC5",
    charcoal:    "#243139",
    charcoalDk:  "#1B252C",
    ink:         "#1E2930",
    inkSoft:     "#465660",
    terracotta:  "#C56B50",
    terraDk:     "#9D4F38",
    terraLight:  "#DF9A82",
    terraPale:   "#F2CFC2",
    mustard:     "#E8B65C",
    mustardDk:   "#C4923A",
    mustardPale: "#F6DFB1",
    sage:        "#8A9B7C",
    sageDk:      "#687A5B",
    sagePale:    "#CBD5C2",
    dustyBlue:   "#7C9DA5",
    blueDk:      "#5B7B84",
    bluePale:    "#C6D9DE"
  };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp01(t) {
    return t < 0 ? 0 : (t > 1 ? 1 : t);
  }

  function easeOutCubic(t) {
    const x = clamp01(t);
    return 1 - Math.pow(1 - x, 3);
  }

  function easeInOutCubic(t) {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function easeOutBack(t) {
    const x = clamp01(t);
    const c1 = 1.5;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function fSerif(px, weight = 700) {
    return `${weight} ${px}px Georgia, Cambria, "Times New Roman", serif`;
  }

  function fSans(px, weight = 600) {
    return `${weight} ${px}px "Segoe UI", "Trebuchet MS", system-ui, sans-serif`;
  }

  function fMono(px, weight = 700) {
    return `${weight} ${px}px "Cascadia Mono", Consolas, monospace`;
  }

  // Generate toroidal seamless paper grain tile ONCE and reuse across all canvases
  function buildGrainTile(seed, size, lightAlpha, darkAlpha, fiberCount) {
    const tile = document.createElement("canvas");
    tile.width = size;
    tile.height = size;
    const g = tile.getContext("2d");
    const rng = mulberry32(seed);

    const img = g.createImageData(size, size);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = rng();
      if (v > 0.5) {
        data[i] = 255; data[i + 1] = 250; data[i + 2] = 238;
        data[i + 3] = Math.floor((v - 0.5) * 2 * lightAlpha * 255);
      } else {
        data[i] = 36; data[i + 1] = 28; data[i + 2] = 20;
        data[i + 3] = Math.floor((0.5 - v) * 2 * darkAlpha * 255);
      }
    }
    g.putImageData(img, 0, 0);

    g.lineCap = "round";
    for (let f = 0; f < fiberCount; f++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 6 + rng() * 15;
      const ang = rng() * Math.PI * 2;
      const bend = (rng() - 0.5) * 4;
      const isLight = rng() > 0.45;
      g.strokeStyle = isLight
        ? `rgba(255,250,240,${(0.055 + rng() * 0.065).toFixed(3)})`
        : `rgba(54,42,30,${(0.035 + rng() * 0.05).toFixed(3)})`;
      g.lineWidth = 0.6 + rng() * 0.8;
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          const sx = x + ox, sy = y + oy;
          if (sx < -22 || sx > size + 22 || sy < -22 || sy > size + 22) continue;
          g.beginPath();
          g.moveTo(sx, sy);
          g.quadraticCurveTo(
            sx + Math.cos(ang) * len * 0.5 - Math.sin(ang) * bend,
            sy + Math.sin(ang) * len * 0.5 + Math.cos(ang) * bend,
            sx + Math.cos(ang) * len,
            sy + Math.sin(ang) * len
          );
          g.stroke();
        }
      }
    }

    for (let m = 0; m < 14; m++) {
      const mx = rng() * size;
      const my = rng() * size;
      const mr = 24 + rng() * 42;
      const warm = rng() > 0.5;
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          const cxm = mx + ox, cym = my + oy;
          if (cxm + mr < 0 || cxm - mr > size || cym + mr < 0 || cym - mr > size) continue;
          const grad = g.createRadialGradient(cxm, cym, 2, cxm, cym, mr);
          grad.addColorStop(0, warm ? "rgba(218,196,164,0.05)" : "rgba(62,50,38,0.032)");
          grad.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = grad;
          g.beginPath();
          g.arc(cxm, cym, mr, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    return tile;
  }

  let lightTile = buildGrainTile(104729, 128, 0.085, 0.07, 70);
  let darkTile = buildGrainTile(224737, 128, 0.05, 0.10, 55);
  const patternCache = new WeakMap();

  function getPatterns(ctx) {
    let pair = patternCache.get(ctx);
    if (pair) return pair;
    pair = {
      light: ctx.createPattern(lightTile, "repeat"),
      dark: ctx.createPattern(darkTile, "repeat")
    };
    patternCache.set(ctx, pair);
    return pair;
  }

  // Hand-cut polygon cache keyed by (x,y,w,h,seed,jitter,segLen)
  function handCutRectPath(ctx, x, y, w, h, seed, jitter = 1.6, segLen = 48) {
    const rng = mulberry32(seed);
    const nx = Math.max(2, Math.round(w / segLen));
    const ny = Math.max(2, Math.round(h / segLen));
    const pts = [];
    for (let i = 0; i <= nx; i++) {
      const t = i / nx;
      const j = (i === 0 || i === nx) ? jitter * 0.35 : jitter;
      pts.push([x + w * t + (rng() - 0.5) * j * 0.5, y + (rng() - 0.5) * j]);
    }
    for (let i = 1; i <= ny; i++) {
      const t = i / ny;
      const j = (i === ny) ? jitter * 0.35 : jitter;
      pts.push([x + w + (rng() - 0.5) * j, y + h * t + (rng() - 0.5) * j * 0.5]);
    }
    for (let i = 1; i <= nx; i++) {
      const t = 1 - i / nx;
      const j = (i === nx) ? jitter * 0.35 : jitter;
      pts.push([x + w * t + (rng() - 0.5) * j * 0.5, y + h + (rng() - 0.5) * j]);
    }
    for (let i = 1; i < ny; i++) {
      const t = 1 - i / ny;
      pts.push([x + (rng() - 0.5) * jitter, y + h * t + (rng() - 0.5) * jitter * 0.5]);
    }
    if (typeof ctx.beginPath === "function") ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  function hexPath(ctx, cx, cy, r, seed = 1) {
    const rng = mulberry32(seed);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 3;
      const rr = r + (rng() - 0.5) * 1.0;
      const px = cx + Math.cos(ang) * rr;
      const py = cy + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  const rectPathCache = new Map();
  const textWidthCache = new Map();

  function measureTextCached(ctx, font, text) {
    const key = `${font}|${text}`;
    let w = textWidthCache.get(key);
    if (w !== undefined) return w;
    if (textWidthCache.size > 400) textWidthCache.clear();
    ctx.font = font;
    w = ctx.measureText(text).width;
    textWidthCache.set(key, w);
    return w;
  }

  function applyCanvasGrain(ctx, w, h) {
    const patterns = getPatterns(ctx);
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = patterns.light;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function getHandCutRectPath2D(x, y, w, h, seed, jitter, segLen) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    const key = `${rx}|${ry}|${rw}|${rh}|${seed}`;
    let p = rectPathCache.get(key);
    if (p) return p;
    if (rectPathCache.size > 600) rectPathCache.clear();
    p = new Path2D();
    handCutRectPath(p, rx, ry, rw, rh, seed, jitter, segLen);
    rectPathCache.set(key, p);
    return p;
  }

  function drawShape(ctx, buildPathFn, opts) {
    const {
      fill = PAL.cardstock,
      shadow = 0.9,
      darkGrain = false,
      bevel = true,
      stroke = null,
      strokeWidth = 1.6,
      angle = 0,
      cx = 0,
      cy = 0,
      path2d = null
    } = opts || {};

    ctx.save();
    if (angle) {
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.translate(-cx, -cy);
    }

    if (shadow > 0) {
      const dx = 2.5 + shadow * 3.0;
      const dy = 3.5 + shadow * 3.6;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = `rgba(12, 18, 22, ${(0.16 + shadow * 0.06).toFixed(2)})`;
      if (path2d) ctx.fill(path2d);
      else { buildPathFn(ctx); ctx.fill(); }
      ctx.restore();
    }

    const perShapeGrain = !ctx.__batchGrain;
    if (path2d) {
      ctx.fillStyle = fill;
      ctx.fill(path2d);
      if (perShapeGrain) {
        const patterns = getPatterns(ctx);
        ctx.fillStyle = darkGrain ? patterns.dark : patterns.light;
        ctx.fill(path2d);
      }
      if (bevel) {
        ctx.strokeStyle = "rgba(255, 252, 244, 0.46)";
        ctx.lineWidth = 1.4;
        ctx.stroke(path2d);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeWidth;
        ctx.stroke(path2d);
      }
    } else {
      buildPathFn(ctx);
      ctx.fillStyle = fill;
      ctx.fill();
      if (perShapeGrain) {
        const patterns = getPatterns(ctx);
        ctx.fillStyle = darkGrain ? patterns.dark : patterns.light;
        ctx.fill();
      }
      if (bevel) {
        ctx.strokeStyle = "rgba(255, 252, 244, 0.46)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawRect(ctx, x, y, w, h, opts = {}) {
    const seed = opts.seed ?? Math.abs(Math.round(x * 13 + y * 31 + w * 7 + h * 17));
    const jitter = opts.jitter ?? 1.8;
    const segLen = opts.segLen ?? 48;
    const path2d = getHandCutRectPath2D(x, y, w, h, seed, jitter, segLen);
    drawShape(ctx, null, {
      cx: x + w * 0.5,
      cy: y + h * 0.5,
      path2d,
      ...opts
    });
  }

  function drawTag(ctx, x, y, text, opts = {}) {
    const {
      fill = PAL.cardstock,
      textColor = PAL.ink,
      fontSize = 24,
      padX = 18,
      padY = 8,
      angle = 0,
      seed = 41,
      align = "left",
      shadow = 0.75,
      mono = false
    } = opts;

    const font = mono ? fMono(fontSize, 700) : fSans(fontSize, 700);
    const tw = measureTextCached(ctx, font, text);
    const bw = tw + padX * 2;
    const bh = fontSize + padY * 2;
    const bx = align === "center" ? x - bw * 0.5 : (align === "right" ? x - bw : x);
    const by = y - bh * 0.5;

    drawRect(ctx, bx, by, bw, bh, {
      fill,
      shadow,
      angle,
      seed,
      jitter: 1.4,
      segLen: 32,
      darkGrain: fill === PAL.charcoal
    });

    ctx.save();
    if (angle) {
      ctx.translate(bx + bw * 0.5, by + bh * 0.5);
      ctx.rotate(angle);
      ctx.translate(-(bx + bw * 0.5), -(by + bh * 0.5));
    }
    ctx.fillStyle = textColor;
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + bw * 0.5, by + bh * 0.5 + 1);
    ctx.restore();

    return { x: bx, y: by, w: bw, h: bh };
  }

  function drawLeader(ctx, x1, y1, x2, y2, color = PAL.ink) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x2, y2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawArrow(ctx, x1, y1, x2, y2, color = PAL.terracotta, lw = 4, dashed = false) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = 15;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    if (dashed) ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * 9, y2 - Math.sin(ang) * 9);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawScissors(ctx, cx, cy, angle = -0.35, openRad = 0.24, scale = 1.0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    ctx.save();
    ctx.rotate(-openRad);
    drawShape(ctx, c => {
      c.beginPath();
      c.moveTo(-26, -12); c.lineTo(195, -5); c.lineTo(205, 8); c.lineTo(-26, 16);
      c.closePath();
    }, { fill: PAL.dustyBlue, shadow: 1.1 });
    drawShape(ctx, c => {
      c.beginPath();
      c.ellipse(-66, -38, 44, 29, -0.14, 0, Math.PI * 2);
      c.moveTo(-66 + 24, -38);
      c.ellipse(-66, -38, 24, 15, -0.14, 0, Math.PI * 2, true);
    }, { fill: PAL.terracotta, shadow: 1.0 });
    ctx.restore();

    ctx.save();
    ctx.rotate(openRad);
    drawShape(ctx, c => {
      c.beginPath();
      c.moveTo(-26, -16); c.lineTo(205, -8); c.lineTo(195, 6); c.lineTo(-26, 12);
      c.closePath();
    }, { fill: "#95B4BC", shadow: 1.2 });
    drawShape(ctx, c => {
      c.beginPath();
      c.ellipse(-66, 38, 44, 29, 0.14, 0, Math.PI * 2);
      c.moveTo(-66 + 24, 38);
      c.ellipse(-66, 38, 24, 15, 0.14, 0, Math.PI * 2, true);
    }, { fill: PAL.terraDk, shadow: 1.1 });
    ctx.restore();

    drawShape(ctx, c => {
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
    }, { fill: PAL.charcoal, shadow: 0.5, darkGrain: true });
    ctx.fillStyle = PAL.cardstock;
    ctx.beginPath();
    ctx.arc(-2, -2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMiniDnaMarker(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.12);
    drawShape(ctx, c => {
      c.beginPath();
      c.roundRect(-21, -24, 42, 46, 13);
    }, { fill: PAL.cardstock, shadow: 0.75 });
    ctx.strokeStyle = PAL.terracotta;
    ctx.lineWidth = 3.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-9, -14);
    ctx.bezierCurveTo(-9, -3, 9, -3, 9, 5);
    ctx.bezierCurveTo(9, 14, -9, 14, -9, 18);
    ctx.stroke();

    ctx.strokeStyle = PAL.dustyBlue;
    ctx.beginPath();
    ctx.moveTo(9, -14);
    ctx.bezierCurveTo(9, -3, -9, -3, -9, 5);
    ctx.bezierCurveTo(-9, 14, 9, 14, 9, 18);
    ctx.stroke();

    ctx.strokeStyle = PAL.mustard;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-6, -8); ctx.lineTo(6, -8);
    ctx.moveTo(-6, 5);  ctx.lineTo(6, 5);
    ctx.stroke();
    ctx.restore();
  }

  function isStatic() {
    return document.documentElement.dataset.static === "1";
  }

  // Forward playback runs at half speed so the audience can follow it.
  // Rewind keeps its short durations. CSS fragment fades mirror this factor.
  const FORWARD_SLOWDOWN = 2;

  // Deterministic stage transition runner:
  // - Forward (dir === 1): animates draw(curStage, 0 -> 1) over durationMs, then stops cleanly at draw(curStage, 1)
  // - Reverse (dir === -1): animates draw(prevStage, 1 -> 0) over durationMs, then stops cleanly at draw(curStage, 1)
  // - Jump/static (dir === 0 or static): draws draw(curStage, 1) synchronously with 0 rAF
  // - Mid-animation keypress: immediately cuts to new transition without queueing
  function createStepRunner(canvas, drawFn, opts = {}) {
    const ctx = canvas.getContext("2d");
    const duration = opts.duration || 750;
    const revDuration = opts.revDuration || 650;
    let rafId = 0;
    let playing = false;
    let curStage = opts.initialStage ?? 0;
    let prevStage = curStage;
    let animDir = 0;
    let animStage = curStage;
    let animStart = 0;
    let animDur = duration;
    let animActive = false;
    let counted = false;

    function setCounted(on) {
      if (on === counted) return;
      counted = on;
      window.__paperActive = Math.max(0, (window.__paperActive || 0) + (on ? 1 : -1));
    }

    function stopRaf() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      setCounted(false);
    }

    function renderFrame(stage, p, dir, otherStage) {
      ctx.__batchGrain = true;
      drawFn(ctx, stage, p, dir, otherStage);
      ctx.__batchGrain = false;
      applyCanvasGrain(ctx, canvas.width, canvas.height);
    }

    function drawSettled() {
      animActive = false;
      stopRaf();
      renderFrame(curStage, 1, 0, curStage);
    }

    function tick(now) {
      if (!playing || isStatic() || !animActive) {
        rafId = 0;
        setCounted(false);
        if (isStatic()) drawSettled();
        return;
      }
      if (!animStart) animStart = now;
      const elapsed = now - animStart;
      const raw = clamp01(elapsed / animDur);
      if (raw >= 1) {
        drawSettled();
        return;
      }
      if (animDir === -1) {
        renderFrame(animStage, 1 - raw, -1, curStage);
      } else {
        renderFrame(curStage, raw, 1, prevStage);
      }
      rafId = requestAnimationFrame(tick);
    }

    function startAnim(stage, dir) {
      if (animActive && opts.durations) drawSettled();
      prevStage = curStage;
      curStage = stage;
      stopRaf();

      if (isStatic() || dir === 0 || (!playing && opts.skipWhenPaused)) {
        drawSettled();
        return;
      }

      if (dir === -1 && prevStage !== curStage) {
        animDir = -1;
        animStage = prevStage;
        animDur = revDuration;
      } else {
        animDir = 1;
        animStage = curStage;
        animDur = duration;
      }
      animDur = opts.durations?.(animStage, animDir) ?? animDur;
      if (animDir === 1) animDur *= FORWARD_SLOWDOWN;
      animStart = 0;
      animActive = true;
      if (animDir === -1) renderFrame(animStage, 1, -1, curStage);
      else renderFrame(curStage, 0, 1, prevStage);

      if (playing) {
        setCounted(true);
        rafId = requestAnimationFrame(tick);
      }
    }

    return {
      setStage(stage, dir) { startAnim(stage, dir); },
      snap() { drawSettled(); },
      reset(stage) {
        curStage = stage ?? (opts.initialStage ?? 0);
        prevStage = curStage;
        animActive = false;
        stopRaf();
      },
      pause() {
        playing = false;
        stopRaf();
      },
      resume() {
        playing = true;
        if (isStatic()) {
          drawSettled();
        } else if (animActive && !rafId) {
          animStart = 0;
          setCounted(true);
          rafId = requestAnimationFrame(tick);
        }
      },
      destroy() {
        playing = false;
        animActive = false;
        stopRaf();
      },
      isAnimating() {
        return animActive;
      },
      current() {
        return curStage;
      }
    };
  }

  window.Paper = {
    PAL,
    mulberry32,
    clamp01,
    easeOutCubic,
    easeInOutCubic,
    easeOutBack,
    fSerif,
    fSans,
    fMono,
    getPatterns,
    handCutRectPath,
    hexPath,
    drawShape,
    drawRect,
    drawTag,
    drawLeader,
    drawArrow,
    drawScissors,
    drawMiniDnaMarker,
    isStatic,
    FORWARD_SLOWDOWN,
    createStepRunner
  };
})();
