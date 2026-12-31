(() => {
  "use strict";

  const Recap = (window.Recap = window.Recap || {});

  const VIEW_W = 136;   // Khung hiển thị pixel (Dot-Matrix)
  const WORLD_W = 280;  // Toàn cảnh Sài Gòn kéo ngang: Cầu Ba Son (trái) - Bitexco (giữa) - Landmark 81 (phải)
  const H = 240;
  const HORIZON = 136;
  const BANK_Y = 182;

  const BAYER4 = [
    [ 0,  8,  2, 10],
    [12,  4, 14,  6],
    [ 3, 11,  1,  9],
    [15,  7, 13,  5]
  ];

  const PALETTES = [
    [[255, 214, 102], [255, 130, 80]],
    [[255, 115, 179], [255, 220, 235]],
    [[96, 239, 255],  [129, 140, 248]],
    [[110, 255, 175], [255, 240, 140]],
    [[255, 92, 92],   [255, 210, 95]]
  ];

  let mainCanvas = null;
  let bloomCanvas = null;
  let mainCtx = null;
  let bloomCtx = null;
  let imgData = null;
  const frameBuf = new Float32Array(WORLD_W * H * 3);

  let rafId = null;
  let saluteTimer = null;
  let running = false;
  let lastTime = 0;
  let autoTimer = 0.25;
  let camX = (WORLD_W - VIEW_W) / 2; // Mặc định căn giữa ngay tháp Bitexco (72)
  let camVel = 0;
  let tapCount = 0;

  // Font pixel 5x7 cho pháo hoa chữ Easter Egg
  const PIXEL_FONT = {
    "2": [".###.", "#...#", "....#", "..##.", ".#...", "#....", "#####"],
    "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
    "0": [".###.", "#..##", "#.#.#", "#.#.#", "##..#", "#...#", ".###."],
    "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
    ".": ["..", "..", "..", "..", "..", "##", "##"],
    "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    "N": ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
    "H": ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    "I": ["###", ".#.", ".#.", ".#.", ".#.", ".#.", "###"],
    "U": ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    "E": ["####", "#...", "#...", "###.", "#...", "#...", "####"],
    "M": ["#...#", "##.##", "#.#.#", "#...#", "#...#", "#...#", "#...#"],
    "!": ["#", "#", "#", "#", "#", ".", "#"],
    " ": ["...", "...", "...", "...", "...", "...", "..."]
  };

  const stars = Array.from({ length: 112 }, () => ({
    x: Math.floor(Math.random() * WORLD_W),
    y: Math.floor(Math.random() * (HORIZON - 24)),
    phase: Math.random() * Math.PI * 2,
    speed: 1.2 + Math.random() * 2.5,
    bright: 0.4 + Math.random() * 0.6
  }));

  // Đường chân trời Sài Gòn mở rộng toàn cảnh (Quận 1 -> Bến Bạch Đằng -> Vinhomes Central Park)
  const buildings = [
    // Khu trái gần Cầu Ba Son
    { x: 4,   w: 11, h: 24, c: [14, 19, 34] },
    { x: 17,  w: 13, h: 38, c: [17, 24, 42] },
    { x: 32,  w: 9,  h: 20, c: [13, 18, 30] },
    { x: 78,  w: 10, h: 28, c: [15, 21, 37] },
    // Khu trung tâm Quận 1 quanh Bitexco (cx = 142)
    { x: 96,  w: 10, h: 24, c: [14, 19, 34] },
    { x: 108, w: 12, h: 40, c: [17, 24, 42] }, // Vietcombank Tower
    { x: 122, w: 8,  h: 20, c: [13, 18, 30] },
    { x: 154, w: 9,  h: 27, c: [15, 22, 38] },
    { x: 165, w: 13, h: 36, c: [18, 26, 44] }, // Marina Central
    { x: 180, w: 10, h: 22, c: [14, 20, 34] },
    { x: 192, w: 9,  h: 30, c: [16, 22, 38] },
    // Khu phải Vinhomes quanh Landmark 81 (lmX = 234)
    { x: 205, w: 11, h: 26, c: [14, 20, 36] },
    { x: 218, w: 9,  h: 34, c: [16, 23, 40] },
    { x: 244, w: 10, h: 32, c: [16, 23, 40] },
    { x: 256, w: 11, h: 24, c: [14, 19, 34] },
    { x: 269, w: 10, h: 19, c: [13, 18, 32] }
  ];

  const windows = [];
  buildings.forEach((b) => {
    for (let wy = HORIZON - b.h + 3; wy < HORIZON - 2; wy += 3) {
      for (let wx = b.x + 1; wx < b.x + b.w - 1; wx += 2) {
        if (Math.random() < 0.5) {
          const warm = Math.random() < 0.72;
          windows.push({
            x: wx,
            y: wy,
            r: warm ? 245 : 155,
            g: warm ? 196 : 210,
            b: warm ? 115 : 255,
            a: 0.35 + Math.random() * 0.55
          });
        }
      }
    }
  });

  const boats = [
    { x: 42,  y: HORIZON + 19, vx: 2.2,  len: 8 },
    { x: 158, y: HORIZON + 30, vx: -1.7, len: 9 },
    { x: 230, y: HORIZON + 23, vx: 1.4,  len: 7 }
  ];

  const shells = [];
  const sparks = [];
  const flashes = [];

  function playBoom(heavy = false) {
    const audio = Recap.audio;
    if (!audio || audio.muted || !audio.ctx) return;
    const ctx = audio.ctx;
    const dest = audio.master || ctx.destination;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(heavy ? 95 : 130, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + (heavy ? 0.45 : 0.3));
    gain.gain.setValueAtTime(heavy ? 0.52 : 0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.48 : 0.32));
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + 0.5);

    const len = Math.floor(ctx.sampleRate * 0.26);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = heavy ? 1100 : 1800;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    noise.connect(filter).connect(nGain).connect(dest);
    noise.start(now);
  }

  function setPx(x, y, r, g, b, a = 1) {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || ix >= WORLD_W || iy < 0 || iy >= H) return;
    const idx = (iy * WORLD_W + ix) * 3;
    if (a >= 1) {
      frameBuf[idx] = r;
      frameBuf[idx + 1] = g;
      frameBuf[idx + 2] = b;
    } else {
      const inv = 1 - a;
      frameBuf[idx] = frameBuf[idx] * inv + r * a;
      frameBuf[idx + 1] = frameBuf[idx + 1] * inv + g * a;
      frameBuf[idx + 2] = frameBuf[idx + 2] * inv + b * a;
    }
  }

  function addPx(x, y, r, g, b) {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || ix >= WORLD_W || iy < 0 || iy >= H) return;
    const idx = (iy * WORLD_W + ix) * 3;
    frameBuf[idx] = Math.min(255, frameBuf[idx] + r);
    frameBuf[idx + 1] = Math.min(255, frameBuf[idx + 1] + g);
    frameBuf[idx + 2] = Math.min(255, frameBuf[idx + 2] + b);
  }

  function fillRect(x, y, w, h, r, g, b, a = 1) {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        setPx(xx, yy, r, g, b, a);
      }
    }
  }

  function drawLine(x0, y0, x1, y1, r, g, b, a = 1, additive = false) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      if (additive) addPx(x, y, r * a, g * a, b * a);
      else setPx(x, y, r, g, b, a);
    }
  }

  function spawnShell(targetX, targetY, forcedType = null) {
    const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const types = ["chrysanthemum", "willow", "doubleRing", "heart"];
    const type = forcedType || types[Math.floor(Math.random() * types.length)];
    const startX = Math.max(14, Math.min(WORLD_W - 14, targetX + (Math.random() - 0.5) * 16));
    const startY = HORIZON;
    const flightTime = 0.62 + Math.random() * 0.25;
    const g = 34;

    shells.push({
      x: startX,
      y: startY,
      vx: (targetX - startX) / flightTime,
      vy: (targetY - startY - 0.5 * g * flightTime * flightTime) / flightTime,
      g,
      age: 0,
      flightTime,
      type,
      palette,
      trail: []
    });
  }

  function spawnTwinSalute() {
    const y = 24 + Math.random() * 24;
    const leftX = camX + 28 + Math.random() * 14;
    const rightX = camX + VIEW_W - 28 - Math.random() * 14;
    spawnShell(leftX, y, "chrysanthemum");
    spawnShell(rightX, y, "chrysanthemum");
  }

  function spawnTextBurst(originX, originY, text, palette, scale = 2) {
    const chars = text.toUpperCase().split("");
    let totalCols = 0;
    chars.forEach((ch, idx) => {
      const g = PIXEL_FONT[ch] || PIXEL_FONT[" "];
      totalCols += g[0].length + (idx < chars.length - 1 ? 1 : 0);
    });
    const textW = totalCols * scale;
    const textH = 7 * scale;
    const minLeft = camX + 8;
    const maxLeft = Math.max(minLeft, camX + VIEW_W - textW - 8);
    const startX = Math.max(minLeft, Math.min(maxLeft, originX - textW / 2));
    const startY = Math.max(18, Math.min(54 - textH / 2, originY - textH / 2));

    let colCursor = 0;
    const [c1, c2] = palette;
    chars.forEach((ch, idx) => {
      const glyph = PIXEL_FONT[ch] || PIXEL_FONT[" "];
      for (let r = 0; r < glyph.length; r++) {
        for (let c = 0; c < glyph[r].length; c++) {
          if (glyph[r][c] !== "#") continue;
          const tx = startX + (colCursor + c) * scale;
          const ty = startY + r * scale;
          const mix = (colCursor + c) / Math.max(1, totalCols);
          const col = [
            c1[0] + (c2[0] - c1[0]) * mix,
            c1[1] + (c2[1] - c1[1]) * mix,
            c1[2] + (c2[2] - c1[2]) * mix
          ];
          const maxLife = 2.75 + Math.random() * 0.45;
          sparks.push({
            mode: "text",
            sx: originX,
            sy: originY,
            tx,
            ty,
            x: originX,
            y: originY,
            vx: (Math.random() - 0.5) * 4,
            vy: 0,
            age: 0,
            morphDur: 0.34 + Math.random() * 0.08,
            holdUntil: 2.05 + Math.random() * 0.2,
            drag: 0.97,
            g: 14,
            r: col[0], gC: col[1], b: col[2],
            life: maxLife,
            maxLife,
            twinkle: true,
            trail: []
          });
        }
      }
      colCursor += glyph[0].length + (idx < chars.length - 1 ? 1 : 0);
    });
  }

  function explode(shell) {
    const { x, y, type, palette } = shell;
    const [c1, c2] = palette;
    playBoom(type === "willow" || type === "doubleRing" || type.startsWith("egg"));

    flashes.push({
      x, y,
      r: type === "eggLove" ? 255 : c1[0],
      g: type === "eggLove" ? 135 : c1[1],
      b: type === "eggLove" ? 190 : c1[2],
      life: 0.46,
      maxLife: 0.46,
      radius: type.startsWith("egg") ? 46 : 36
    });

    if (type === "eggHeart") {
      [
        { count: 46, scale: 1.95, r: 255, g: 105, b: 175 },
        { count: 28, scale: 1.15, r: 255, g: 222, b: 130 }
      ].forEach((layer) => {
        for (let i = 0; i < layer.count; i++) {
          const a = (i / layer.count) * Math.PI * 2;
          const hx = 16 * Math.pow(Math.sin(a), 3);
          const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
          sparks.push({
            x, y,
            vx: hx * layer.scale,
            vy: hy * layer.scale,
            drag: 0.962,
            g: 13,
            r: layer.r, gC: layer.g + Math.random() * 25, b: layer.b + Math.random() * 25,
            life: 1.55 + Math.random() * 0.35,
            maxLife: 1.9,
            twinkle: true,
            trail: []
          });
        }
      });
      return;
    }

    if (type === "eggDate") {
      spawnTextBurst(x, y, "25.07", [[255, 224, 120], [255, 160, 95]], 2);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const speed = 22 + Math.random() * 14;
        sparks.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 0.955,
          g: 18,
          r: 255, gC: 215, b: 120,
          life: 1.1 + Math.random() * 0.35,
          maxLife: 1.45,
          twinkle: true,
          trail: []
        });
      }
      return;
    }

    if (type === "eggLove") {
      spawnTextBurst(x, y, "ANH IU EM!", [[255, 125, 185], [255, 226, 130]], 2);
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const speed = 26 + Math.random() * 18;
        sparks.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 0.955,
          g: 16,
          r: 255, gC: 150 + Math.random() * 75, b: 190 + Math.random() * 45,
          life: 1.3 + Math.random() * 0.4,
          maxLife: 1.7,
          twinkle: true,
          trail: []
        });
      }
      spawnShell(camX + 24, 62, "heart");
      spawnShell(camX + VIEW_W - 24, 62, "heart");
      return;
    }

    if (type === "heart") {
      const count = 44;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(a), 3);
        const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        const scale = 1.65;
        sparks.push({
          x, y,
          vx: hx * scale,
          vy: hy * scale,
          drag: 0.96,
          g: 14,
          r: 255, gC: 105 + Math.random() * 55, b: 165 + Math.random() * 45,
          life: 1.35 + Math.random() * 0.35,
          maxLife: 1.7,
          twinkle: true,
          trail: []
        });
      }
      return;
    }

    if (type === "doubleRing") {
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 22 : 34;
        const speed = ring === 0 ? 16 : 30;
        const col = ring === 0 ? c2 : c1;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + ring * 0.12;
          sparks.push({
            x, y,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            drag: 0.965,
            g: 18,
            r: col[0], gC: col[1], b: col[2],
            life: 1.15 + Math.random() * 0.35,
            maxLife: 1.5,
            twinkle: ring === 1,
            trail: []
          });
        }
      }
      return;
    }

    const isWillow = type === "willow";
    const count = isWillow ? 48 : 56;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = (isWillow ? 12 : 10) + Math.random() * (isWillow ? 20 : 28);
      const col = isWillow ? [255, 206, 112] : (Math.random() < 0.72 ? c1 : c2);
      sparks.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        drag: isWillow ? 0.955 : 0.965,
        g: isWillow ? 28 : 19,
        r: col[0], gC: col[1], b: col[2],
        life: (isWillow ? 1.75 : 1.1) + Math.random() * 0.55,
        maxLife: isWillow ? 2.3 : 1.65,
        twinkle: !isWillow && Math.random() < 0.45,
        trail: []
      });
    }
  }

  function updateFireworks(dt) {
    // Trôi quán tính nhẹ khi thả tay sau lúc kéo ngang ngắm thành phố
    if (Math.abs(camVel) > 0.05) {
      camX = Math.max(0, Math.min(WORLD_W - VIEW_W, camX + camVel * dt));
      camVel *= Math.pow(0.88, dt * 60);
      if (camX <= 0 || camX >= WORLD_W - VIEW_W) camVel = 0;
    }

    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 6) s.trail.shift();

      s.age += dt;
      s.vy += s.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (s.age >= s.flightTime) {
        explode(s);
        shells.splice(i, 1);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      if (p.mode === "text") {
        p.age += dt;
        if (p.age < p.morphDur) {
          const u = 1 - Math.pow(1 - p.age / p.morphDur, 3);
          p.x = p.sx + (p.tx - p.sx) * u;
          p.y = p.sy + (p.ty - p.sy) * u;
        } else if (p.age < p.holdUntil) {
          p.x = p.tx;
          p.y = p.ty;
        } else {
          const damp = Math.pow(p.drag, dt * 60);
          p.vx *= damp;
          p.vy = p.vy * damp + p.g * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
        p.life -= dt;
        if (p.life <= 0 || p.y > HORIZON) sparks.splice(i, 1);
        continue;
      }

      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 5) p.trail.shift();

      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy = p.vy * damp + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || p.y > HORIZON) sparks.splice(i, 1);
    }

    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].life -= dt;
      if (flashes[i].life <= 0) flashes.splice(i, 1);
    }
  }

  function renderSky(t, visL, visR) {
    for (let y = 0; y < HORIZON; y++) {
      const p = y / HORIZON;
      const r = 6 + p * 18;
      const g = 10 + p * 22;
      const b = 24 + p * 34;
      const row = y * WORLD_W * 3;
      for (let x = visL; x <= visR; x++) {
        const idx = row + x * 3;
        frameBuf[idx] = r;
        frameBuf[idx + 1] = g;
        frameBuf[idx + 2] = b;
      }
    }

    for (const f of flashes) {
      const k = f.life / f.maxLife;
      const rad = f.radius;
      const minX = Math.max(visL, Math.floor(f.x - rad));
      const maxX = Math.min(visR, Math.ceil(f.x + rad));
      const minY = Math.max(0, Math.floor(f.y - rad));
      const maxY = Math.min(HORIZON - 1, Math.ceil(f.y + rad));
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const d = Math.hypot(x - f.x, y - f.y);
          if (d < rad) {
            const falloff = Math.pow(1 - d / rad, 2) * k * 0.42;
            addPx(x, y, f.r * falloff, f.g * falloff, f.b * falloff);
          }
        }
      }
    }

    for (const s of stars) {
      if (s.x < visL || s.x > visR) continue;
      const tw = 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
      const v = 170 * s.bright * tw;
      addPx(s.x, s.y, v * 0.85, v * 0.92, v);
    }
  }

  function renderSkyline(t) {
    let glowR = 0, glowG = 0, glowB = 0;
    for (const f of flashes) {
      const k = (f.life / f.maxLife) * 0.35;
      glowR += f.r * k;
      glowG += f.g * k;
      glowB += f.b * k;
    }

    // 1. Đường chân trời Quận 1 & Vinhomes
    for (const b of buildings) {
      fillRect(b.x, HORIZON - b.h, b.w, b.h, b.c[0], b.c[1], b.c[2]);
    }
    for (const w of windows) {
      setPx(w.x, w.y, w.r, w.g, w.b, w.a);
    }

    // 2. Cầu Ba Son toàn nhịp (khu bên trái: x = 22..94)
    const deckY = HORIZON - 8;
    drawLine(18, deckY + 2, 92, deckY, 24, 34, 54);
    drawLine(18, deckY + 1, 92, deckY - 1, 255, 196, 110, 0.5, true);
    // Trụ tháp cầu nghiêng đặc trưng
    drawLine(50, HORIZON, 58, HORIZON - 36, 36, 48, 76);
    drawLine(51, HORIZON, 59, HORIZON - 36, 125, 160, 220, 0.72);
    [26, 32, 38, 44, 64, 70, 76, 82, 88].forEach((tx, idx) => {
      const py = HORIZON - 34 + (idx % 4) * 3;
      drawLine(58, py, tx, deckY, 255, 208, 128, 0.36, true);
    });

    // 3. Tháp Bitexco Financial Tower (trung tâm: cx = 142)
    const cx = 142;
    const topY = HORIZON - 60;
    const baseY = HORIZON;
    for (let y = topY; y < baseY; y++) {
      const p = (y - topY) / (baseY - topY);
      const halfW = Math.max(1.2, 2.2 + Math.sin(p * Math.PI * 0.72) * 5.2 + p * 1.4);
      const left = Math.round(cx - halfW);
      const right = Math.round(cx + halfW);

      for (let x = left; x <= right; x++) {
        const edge = x === left || x === right;
        let r = 20 + glowR * 0.35;
        let g = 30 + glowG * 0.35;
        let b = 52 + glowB * 0.35;

        if (edge) {
          r += 55 + glowR * 0.45;
          g += 85 + glowG * 0.45;
          b += 135 + glowB * 0.45;
        } else if (y % 4 === 0 && (x + y) % 2 === 0) {
          r += 42; g += 56; b += 78;
        }
        setPx(x, y, Math.min(255, r), Math.min(255, g), Math.min(255, b));
      }
    }

    const heliY = topY + 18;
    drawLine(cx + 4, heliY, cx + 15, heliY, 195, 220, 255);
    drawLine(cx + 4, heliY + 1, cx + 13, heliY + 1, 70, 96, 140);
    drawLine(cx + 5, heliY + 2, cx + 9, heliY + 1, 90, 120, 165);
    if (Math.sin(t * 5.5) > -0.15) {
      setPx(cx + 15, heliY - 1, 255, 72, 72);
      setPx(cx, topY - 1, 255, 88, 88);
    }

    // 4. Landmark 81 sừng sững bên phải (lmX = 234) với LED đổi sắc nhẹ
    const lmX = 234;
    fillRect(lmX - 5, HORIZON - 46, 11, 46, 15, 22, 40);
    fillRect(lmX - 4, HORIZON - 58, 9,  12, 18, 26, 46);
    fillRect(lmX - 3, HORIZON - 69, 7,  11, 21, 30, 52);
    fillRect(lmX - 2, HORIZON - 78, 5,  9,  24, 34, 58);
    fillRect(lmX - 1, HORIZON - 84, 3,  6,  28, 40, 66);
    drawLine(lmX, HORIZON - 94, lmX, HORIZON - 84, 140, 185, 245, 0.9);
    // Dải LED chạy dọc thân Landmark 81
    const lmPulse = 0.65 + 0.35 * Math.sin(t * 2.2);
    for (let y = HORIZON - 82; y < HORIZON - 4; y += 3) {
      addPx(lmX - 3, y, 60 * lmPulse, 130 * lmPulse, 220 * lmPulse);
      addPx(lmX + 3, y, 60 * lmPulse, 130 * lmPulse, 220 * lmPulse);
      if (y % 6 === 0) addPx(lmX, y, 220 * lmPulse, 200 * lmPulse, 140 * lmPulse);
    }
    if (Math.sin(t * 4) > 0) setPx(lmX, HORIZON - 95, 255, 90, 90);

    // 5. Dải đèn Bến Bạch Đằng kéo suốt toàn cảnh
    for (let x = 0; x < WORLD_W; x += 3) {
      const pulse = 0.7 + 0.3 * Math.sin(t * 2 + x * 0.4);
      addPx(x, HORIZON - 1, 255 * pulse * 0.75, 195 * pulse * 0.65, 110 * pulse * 0.45);
    }
  }

  function renderFireworks() {
    for (const s of shells) {
      s.trail.forEach((pt, idx) => {
        const a = (idx + 1) / s.trail.length;
        addPx(pt.x, pt.y, 255 * a, 215 * a, 150 * a);
      });
      addPx(s.x, s.y, 255, 245, 210);
    }

    for (const p of sparks) {
      const lifeK = Math.max(0, p.life / p.maxLife);
      if (p.mode === "text") {
        const tw = 0.84 + 0.16 * Math.sin(p.age * 16 + p.tx * 0.5);
        const fade = p.age < p.holdUntil ? 1 : Math.max(0, lifeK * 2.2);
        const bright = Math.min(1, fade) * tw;
        addPx(p.x, p.y, p.r * bright, p.gC * bright, p.b * bright);
        if (p.age >= p.morphDur * 0.6 && p.age < p.holdUntil) {
          addPx(p.x + 1, p.y, p.r * bright * 0.52, p.gC * bright * 0.52, p.b * bright * 0.52);
          addPx(p.x, p.y + 1, p.r * bright * 0.52, p.gC * bright * 0.52, p.b * bright * 0.52);
        }
        continue;
      }

      const tw = p.twinkle ? 0.5 + 0.5 * Math.sin(p.life * 32) : 1;
      const bright = Math.pow(lifeK, 0.75) * tw;

      p.trail.forEach((pt, idx) => {
        const ta = ((idx + 1) / p.trail.length) * bright * 0.55;
        addPx(pt.x, pt.y, p.r * ta, p.gC * ta, p.b * ta);
      });
      addPx(p.x, p.y, p.r * bright, p.gC * bright, p.b * bright);
    }
  }

  function renderRiverAndBoats(t, dt, ox) {
    const endX = ox + VIEW_W;
    for (let y = HORIZON; y < BANK_Y; y++) {
      const dy = y - HORIZON;
      const srcY = Math.max(0, Math.min(HORIZON - 1, Math.floor(HORIZON - 1 - dy * 1.65)));
      const fade = Math.max(0.26, 0.78 - dy * 0.01);
      const waveAmp = 0.6 + dy * 0.042;

      for (let x = ox; x < endX; x++) {
        const wave = Math.sin(dy * 0.55 - t * 3.4 + x * 0.08) * waveAmp;
        const sx = Math.max(0, Math.min(WORLD_W - 1, Math.round(x + wave)));
        const sIdx = (srcY * WORLD_W + sx) * 3;
        const dIdx = (y * WORLD_W + x) * 3;

        const shimmer = Math.sin(x * 0.35 + dy * 1.1 - t * 4.2) > 0.94 ? 18 : 0;
        frameBuf[dIdx]     = Math.min(255, frameBuf[sIdx] * fade * 0.88 + 4 + shimmer);
        frameBuf[dIdx + 1] = Math.min(255, frameBuf[sIdx + 1] * fade * 0.92 + 8 + shimmer);
        frameBuf[dIdx + 2] = Math.min(255, frameBuf[sIdx + 2] * fade * 1.05 + 16 + shimmer);
      }
    }

    for (const b of boats) {
      b.x += b.vx * dt;
      if (b.x > WORLD_W + 12) b.x = -12;
      if (b.x < -12) b.x = WORLD_W + 12;
      const bx = Math.round(b.x);
      const by = b.y;
      fillRect(bx, by, b.len, 2, 10, 14, 24);
      addPx(bx + 1, by - 1, 255, 200, 120);
      addPx(bx + b.len - 2, by - 1, b.vx > 0 ? 110 : 255, b.vx > 0 ? 255 : 90, 110);
    }
  }

  function renderForeground(t) {
    // Bờ kè Thủ Thiêm & lan can trải suốt toàn cảnh
    fillRect(0, BANK_Y, WORLD_W, H - BANK_Y, 8, 11, 18);
    drawLine(0, BANK_Y, WORLD_W - 1, BANK_Y, 28, 36, 52);
    drawLine(0, BANK_Y - 3, WORLD_W - 1, BANK_Y - 3, 22, 28, 42);
    for (let x = 2; x < WORLD_W; x += 8) {
      drawLine(x, BANK_Y - 3, x, BANK_Y, 22, 28, 42);
    }

    // Đèn công viên dọc bờ sông Thủ Thiêm
    [22, 82, 136, 198, 256].forEach((lx) => {
      drawLine(lx, BANK_Y - 12, lx, BANK_Y + 2, 18, 22, 34);
      addPx(lx, BANK_Y - 13, 255, 215, 130);
      for (let oy = -4; oy <= 4; oy++) {
        for (let ox = -4; ox <= 4; ox++) {
          const d = Math.hypot(ox, oy);
          if (d > 0 && d <= 4) {
            const k = (1 - d / 4) * 0.24;
            addPx(lx + ox, BANK_Y - 13 + oy, 255 * k, 195 * k, 100 * k);
          }
        }
      }
    });

    // Băng ghế gỗ & hai dáng người ngồi tựa nhau (ở khu trung tâm nhìn thẳng Bitexco)
    const bx = 160, by = BANK_Y + 7;
    fillRect(bx, by, 24, 3, 26, 20, 22);
    fillRect(bx - 1, by + 4, 26, 2, 32, 24, 26);
    fillRect(bx + 2, by + 6, 2, 6, 16, 14, 18);
    fillRect(bx + 20, by + 6, 2, 6, 16, 14, 18);

    fillRect(bx + 6, by - 5, 4, 4, 12, 14, 22);
    fillRect(bx + 5, by - 1, 6, 6, 14, 17, 26);
    fillRect(bx + 12, by - 4, 4, 4, 12, 14, 22);
    fillRect(bx + 11, by, 6, 5, 15, 18, 28);

    // Nhánh cây rủ đung đưa bên mép trái & mép phải toàn cảnh
    const wind = Math.sin(t * 1.1) * 2.2 + Math.sin(t * 2.3) * 0.8;
    drawLine(0, 0, 24, 10, 8, 12, 16);
    [5, 10, 15, 20, 24].forEach((rx, idx) => {
      const len = 24 - idx * 3;
      const sway = wind * (0.6 + idx * 0.12);
      for (let k = 0; k < len; k++) {
        const p = k / len;
        const x = rx + Math.sin(p * 1.4) * sway;
        const y = 3 + idx * 1.6 + k;
        setPx(x, y, 10, 18, 22, 0.92);
        if (k % 3 === 0) setPx(x + 1, y, 16, 30, 34, 0.75);
      }
    });
  }

  function presentFrame() {
    const out = imgData.data;
    const levels = 28;
    const ox = Math.max(0, Math.min(WORLD_W - VIEW_W, Math.round(camX)));
    for (let y = 0; y < H; y++) {
      const bRow = BAYER4[y & 3];
      const worldRow = y * WORLD_W;
      const viewRow = y * VIEW_W;
      for (let x = 0; x < VIEW_W; x++) {
        const idx3 = (worldRow + ox + x) * 3;
        const idx4 = (viewRow + x) * 4;
        const dither = (bRow[x & 3] / 16 - 0.5) * (255 / levels);

        out[idx4]     = Math.max(0, Math.min(255, Math.round(((frameBuf[idx3] + dither) / 255) * levels) * (255 / levels)));
        out[idx4 + 1] = Math.max(0, Math.min(255, Math.round(((frameBuf[idx3 + 1] + dither) / 255) * levels) * (255 / levels)));
        out[idx4 + 2] = Math.max(0, Math.min(255, Math.round(((frameBuf[idx3 + 2] + dither) / 255) * levels) * (255 / levels)));
        out[idx4 + 3] = 255;
      }
    }
    mainCtx.putImageData(imgData, 0, 0);
    bloomCtx.clearRect(0, 0, VIEW_W, H);
    bloomCtx.drawImage(mainCanvas, 0, 0);
  }

  function initCanvases() {
    if (mainCanvas) return true;
    mainCanvas = document.getElementById("bitexcoMain");
    bloomCanvas = document.getElementById("bitexcoBloom");
    if (!mainCanvas || !bloomCanvas) return false;
    mainCanvas.width = VIEW_W;
    mainCanvas.height = H;
    bloomCanvas.width = VIEW_W;
    bloomCanvas.height = H;
    mainCtx = mainCanvas.getContext("2d");
    bloomCtx = bloomCanvas.getContext("2d");
    imgData = mainCtx.createImageData(VIEW_W, H);
    return true;
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
    lastTime = now;
    const t = now / 1000;

    autoTimer -= dt;
    if (autoTimer <= 0) {
      if (Math.random() < 0.25) {
        spawnTwinSalute();
      } else {
        // Bắn chủ yếu trong vùng bầu trời đang nhìn để luôn mãn nhãn khi kéo qua lại
        const targetX = camX + 16 + Math.random() * (VIEW_W - 32);
        spawnShell(targetX, 20 + Math.random() * 44);
      }
      autoTimer = 0.85 + Math.random() * 1.05;
    }

    updateFireworks(dt);
    const ox = Math.max(0, Math.min(WORLD_W - VIEW_W, Math.round(camX)));
    const visL = Math.max(0, ox - 5);
    const visR = Math.min(WORLD_W - 1, ox + VIEW_W + 4);
    renderSky(t, visL, visR);
    renderSkyline(t);
    renderFireworks();
    renderRiverAndBoats(t, dt, ox);
    renderForeground(t);
    presentFrame();

    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (!initCanvases()) return;
    if (running) return;
    running = true;
    camX = (WORLD_W - VIEW_W) / 2;
    camVel = 0;
    tapCount = 0;
    lastTime = performance.now();
    autoTimer = 0.3;
    spawnShell(camX + VIEW_W * 0.5, 42, "heart");
    clearTimeout(saluteTimer);
    saluteTimer = setTimeout(() => {
      saluteTimer = null;
      if (running) spawnTwinSalute();
    }, 520);
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    clearTimeout(saluteTimer);
    saluteTimer = null;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    shells.length = 0;
    sparks.length = 0;
    flashes.length = 0;
  }

  function panBy(deltaClientX, stageWidth) {
    if (!running || !stageWidth) return;
    const dWorld = (-deltaClientX / stageWidth) * VIEW_W;
    camX = Math.max(0, Math.min(WORLD_W - VIEW_W, camX + dWorld));
  }

  function setVelocity(velClientX, stageWidth) {
    if (!stageWidth) return;
    camVel = (-velClientX / stageWidth) * VIEW_W;
  }

  function launchAt(clientX, clientY) {
    if (!running || !mainCanvas) return;
    const rect = mainCanvas.getBoundingClientRect();
    const localX = ((clientX - rect.left) / rect.width) * VIEW_W;
    const py = ((clientY - rect.top) / rect.height) * H;
    const clampedY = Math.max(16, Math.min(HORIZON - 20, py));
    const worldX = camX + localX;

    tapCount += 1;
    if (tapCount === 1) {
      spawnShell(worldX, clampedY, "eggHeart");
    } else if (tapCount === 2) {
      spawnShell(worldX, Math.min(clampedY, 50), "eggDate");
    } else if (tapCount === 3) {
      spawnShell(worldX, Math.min(clampedY, 42), "eggLove");
    } else {
      spawnShell(worldX, clampedY);
    }
  }

  Recap.bitexcoFireworks = { start, stop, panBy, setVelocity, launchAt };
})();
