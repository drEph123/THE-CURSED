/*
 * THE CURSED — top-down portrait action game
 * Plain JavaScript + HTML5 canvas. Story and levels live in levels.js.
 *
 * Sections: CONFIG · HELPERS · MAP · AUDIO · GAME STATE · STORY FLOW · UPDATE · RENDER · INPUT · MAIN LOOP
 */
(() => {
  'use strict';
  const DATA = window.CURSED;
  const LEVELS = DATA.levels;

  // ======================= CONFIG =======================
  const PLAYER_SPEED = 200;
  const PLAYER_HP = 120;
  const MAX_AMMO = 240;

  const WEAPONS = {
    knife: { label: 'KNIFE', button: 'THROW', rate: 0.3, speed: 640, damage: 30, life: 0.7, range: 420 },
    sword: { label: 'CURSED SWORD', button: 'SLASH', rate: 0.46, speed: 760, damage: 60, life: 0.5, range: 380 },
    gun:   { label: 'GUN', button: 'FIRE', rate: 0.13, speed: 980, damage: 16, life: 0.55, range: 480 },
  };
  const ROOTS = { cooldown: 9, radius: 200, hold: 3.2, dps: 12 };

  const ENEMY = {
    raider: { hp: 40, speed: 150, r: 12, melee: 12, rate: 0.85, score: 1 },
    gunner: { hp: 45, speed: 115, r: 12, shoot: 8, rate: 1.6, score: 1 },
    wolf:   { hp: 26, speed: 215, r: 11, melee: 8, rate: 0.6, score: 1 },
    brute:  { hp: 240, speed: 95, r: 18, melee: 24, rate: 1.3, score: 3 },
    boss:   { hp: 1200, speed: 105, r: 26, melee: 28, rate: 1.2, score: 10 },
  };

  const ALLIES = {
    zuri:   { name: 'Zuri', body: '#2e7d32', head: '#3b2416', skin: '#8d5a3b', weapon: 'bow', hp: 120, rate: 0.8, damage: 16, speed: 660, proj: 'arrow', hair: 'short' },
    jabari: { name: 'Jabari', body: '#1a4f8f', head: '#1c120c', skin: '#7a4a2c', weapon: 'spear', hp: 160, rate: 1.05, damage: 32, speed: 580, proj: 'spear', hair: 'short' },
  };

  const VEHICLES = {
    car:  { maxSpeed: 440, accel: 430, turn: 2.7, offroad: 0.45, w: 58, h: 30 },
    jeep: { maxSpeed: 360, accel: 410, turn: 2.5, offroad: 0.9,  w: 56, h: 34 },
  };

  const GROUNDS = {
    village: ['#6f7d3c', ['#7c8a45', '#5f6c33', '#8a8050', '#6a5a38']],
    forest:  ['#2d5226', ['#24451f', '#3a6330', '#4a5a2a', '#5a4a2a']],
    grass:   ['#4f8a3c', ['#5c9a47', '#447a33', '#6aa852']],
    savanna: ['#a49a55', ['#b5ab66', '#938a48', '#c2b77a', '#8a7a40']],
    stone:   ['#7d766d', ['#8a837a', '#6e675f', '#958d82']],
  };

  // ======================= HELPERS =======================
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rand = (a, b) => a + Math.random() * (b - a);
  const d2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
  function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function store(key, val) { try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) { return null; } return null; }

  // ======================= CANVAS =======================
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let W = 360, H = 640, DPR = 1;

  function resize() {
    const r = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(200, r.width); H = Math.max(300, r.height);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    layoutControls();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function ellipse(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }
  function wrapText(text, maxW) {
    const words = text.split(' '), lines = []; let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  // ======================= MAP =======================
  const CELL = 160;
  let L = LEVELS[0], LW = 1000, LH = 1000;
  let trees = [], huts = [], rects = [], rivers = [], bridges = [], roads = [], stumps = [];
  let cells = [], GW = 1, GH = 1, qStamp = 0;
  const qBuf = [];

  function addObstacle(o) {
    const circ = o.kind === 0;
    const x0 = circ ? o.x - o.r : o.x, y0 = circ ? o.y - o.r : o.y;
    const x1 = circ ? o.x + o.r : o.x + o.w, y1 = circ ? o.y + o.r : o.y + o.h;
    for (let cy = clamp(Math.floor(y0 / CELL), 0, GH - 1); cy <= clamp(Math.floor(y1 / CELL), 0, GH - 1); cy++)
      for (let cx = clamp(Math.floor(x0 / CELL), 0, GW - 1); cx <= clamp(Math.floor(x1 / CELL), 0, GW - 1); cx++)
        cells[cy * GW + cx].push(o);
    o.s = 0;
  }
  // nearby obstacles. The returned array is reused: don't nest calls.
  function query(x, y, r) {
    qStamp++; qBuf.length = 0;
    const cx0 = clamp(Math.floor((x - r) / CELL), 0, GW - 1), cx1 = clamp(Math.floor((x + r) / CELL), 0, GW - 1);
    const cy0 = clamp(Math.floor((y - r) / CELL), 0, GH - 1), cy1 = clamp(Math.floor((y + r) / CELL), 0, GH - 1);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const c = cells[cy * GW + cx];
      for (let i = 0; i < c.length; i++) { const o = c[i]; if (o.s !== qStamp && !o.dead) { o.s = qStamp; qBuf.push(o); } }
    }
    return qBuf;
  }

  function onRoad(x, y, pad = 0) {
    for (const r of roads) if (x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad) return true;
    for (const b of bridges) if (x > b.x - pad && x < b.x + b.w + pad && y > b.y && y < b.y + b.h) return true;
    return false;
  }
  const inRiver = (y, pad) => rivers.some(rv => y > rv.y - pad && y < rv.y + rv.h + pad);

  // projectile=true: flies over water
  function blocked(x, y, r, projectile) {
    if (x < r || y < r || x > LW - r || y > LH - r) return true;
    const list = query(x, y, r + 4);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.kind === 0) { const m = r + o.cr; if (d2(x, y, o.x, o.y) < m * m) return true; }
      else {
        if (o.kind === 2 && projectile) continue;
        const cx = clamp(x, o.x, o.x + o.w), cy = clamp(y, o.y, o.y + o.h);
        if (d2(x, y, cx, cy) < r * r) return true;
      }
    }
    return false;
  }

  function resolveCircle(e, r) {
    let hit = false;
    const list = query(e.x, e.y, r + 4);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.kind === 0) {
        const dx = e.x - o.x, dy = e.y - o.y, m = r + o.cr, dd = dx * dx + dy * dy;
        if (dd < m * m) { const d = Math.sqrt(dd) || 0.01, p = m - d; e.x += (dx / d) * p; e.y += (dy / d) * p; hit = true; }
      } else {
        const cx = clamp(e.x, o.x, o.x + o.w), cy = clamp(e.y, o.y, o.y + o.h);
        const dx = e.x - cx, dy = e.y - cy, dd = dx * dx + dy * dy;
        if (dd < r * r) {
          if (dd > 0.0001) { const d = Math.sqrt(dd), p = r - d; e.x += (dx / d) * p; e.y += (dy / d) * p; }
          else {
            const l = e.x - o.x, rt = o.x + o.w - e.x, t = e.y - o.y, b = o.y + o.h - e.y, mn = Math.min(l, rt, t, b);
            if (mn === l) e.x = o.x - r; else if (mn === rt) e.x = o.x + o.w + r; else if (mn === t) e.y = o.y - r; else e.y = o.y + o.h + r;
          }
          hit = true;
        }
      }
    }
    if (e.x < r) { e.x = r; hit = true; } if (e.x > LW - r) { e.x = LW - r; hit = true; }
    if (e.y < r) { e.y = r; hit = true; } if (e.y > LH - r) { e.y = LH - r; hit = true; }
    return hit;
  }

  function fits(x, y, r, spacing) {
    if (inRiver(y, r)) return false;
    const list = query(x, y, r + 50);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.kind === 0) {
        const m = o.type === 'tree' && spacing ? (r + o.r) * spacing : r + o.r + 8;
        if (d2(x, y, o.x, o.y) < m * m) return false;
      } else {
        const cx = clamp(x, o.x, o.x + o.w), cy = clamp(y, o.y, o.y + o.h);
        if (d2(x, y, cx, cy) < (r + 8) * (r + 8)) return false;
      }
    }
    return true;
  }

  function loadMap(lv, index) {
    L = lv; LW = lv.w; LH = lv.h;
    trees = []; huts = []; rects = []; rivers = []; bridges = []; stumps = [];
    roads = lv.roads || [];
    GW = Math.ceil(LW / CELL); GH = Math.ceil(LH / CELL);
    cells = Array.from({ length: GW * GH }, () => []);
    const R = mulberry32(1000 + index * 7919);

    // places that must stay free of trees and buildings
    const keep = [{ x: lv.start.x, y: lv.start.y, r: 90 }];
    for (const s of lv.steps) if (s.reach) keep.push({ x: s.reach.x, y: s.reach.y, r: (s.reach.r || 80) + 20 });
    for (const g of lv.groups || []) keep.push({ x: g.x, y: g.y, r: g.r + 40 });
    for (const v of lv.vehicles || []) keep.push({ x: v[1], y: v[2], r: 60 });
    for (const c of lv.clearings || []) keep.push(c);
    const kept = (x, y, pad) => keep.some(k => d2(x, y, k.x, k.y) < (k.r + pad) * (k.r + pad));

    // rivers: water is split into pieces with gaps where bridges are
    for (const rv of lv.rivers || []) {
      rivers.push({ y: rv.y, h: rv.h });
      let x = 0;
      for (const bx of rv.bridges.slice().sort((a, b) => a - b)) {
        if (bx > x) addObstacle({ kind: 2, x, y: rv.y, w: bx - x, h: rv.h });
        bridges.push({ x: bx, y: rv.y - 18, w: 120, h: rv.h + 36 });
        x = bx + 120;
      }
      if (x < LW) addObstacle({ kind: 2, x, y: rv.y, w: LW - x, h: rv.h });
    }
    for (const w of lv.walls || []) { const o = { kind: 1, type: w.type, x: w.x, y: w.y, w: w.w, h: w.h, id: w.id }; rects.push(o); addObstacle(o); }
    if (lv.home) { const h = { kind: 0, type: 'hut', x: lv.home.x, y: lv.home.y, r: lv.home.r, cr: lv.home.r, home: true }; huts.push(h); addObstacle(h); }

    // city buildings
    const roofs = ['#b5654a', '#8c8f99', '#c9a66b', '#6d7f8c', '#a7a19a', '#7b5e57', '#5f7a6a'];
    const rectHitsRoad = (x, y, w, h) => roads.some(r => x < r.x + r.w + 14 && x + w > r.x - 14 && y < r.y + r.h + 14 && y + h > r.y - 14);
    const rectHitsKeep = (x, y, w, h) => keep.some(k => { const cx = clamp(k.x, x, x + w), cy = clamp(k.y, y, y + h); return d2(k.x, k.y, cx, cy) < k.r * k.r; });
    for (const a of lv.blocks || []) {
      let px = a.x + 20;
      while (px < a.x + a.w - 100) {
        const bw = Math.min(100 + R() * 100, a.x + a.w - 20 - px); if (bw < 80) break;
        let py = a.y + 20;
        while (py < a.y + a.h - 90) {
          const bh = Math.min(80 + R() * 100, a.y + a.h - 20 - py); if (bh < 70) break;
          if (R() < 0.75 && !rectHitsRoad(px, py, bw, bh) && !rectHitsKeep(px, py, bw, bh)) {
            const b = { kind: 1, type: 'building', x: px, y: py, w: bw, h: bh, roof: roofs[Math.floor(R() * roofs.length)], details: [] };
            const n = 1 + Math.floor(R() * 3);
            for (let i = 0; i < n; i++) b.details.push({ x: px + 14 + R() * (bw - 46), y: py + 14 + R() * (bh - 42), w: 14 + R() * 10, h: 12 + R() * 8 });
            rects.push(b); addObstacle(b);
          }
          py += bh + 50;
        }
        px += bw + 50;
      }
    }
    // village huts
    for (const a of lv.huts || []) {
      for (let i = 0, n = 0; i < a.n * 12 && n < a.n; i++) {
        const r = 32 + R() * 14, x = a.x + r + R() * (a.w - 2 * r), y = a.y + r + R() * (a.h - 2 * r);
        if (onRoad(x, y, r + 14) || kept(x, y, r) || !fits(x, y, r + 22)) continue;
        const h = { kind: 0, type: 'hut', x, y, r, cr: r, burning: R() < (lv.burning || 0), flick: R() * 10 };
        huts.push(h); addObstacle(h); n++;
      }
    }
    // trees
    for (const a of lv.trees || []) {
      for (let i = 0, n = 0; i < a.n * 4 && n < a.n; i++) {
        const r = a.town ? 16 + R() * 12 : 18 + R() * 16;
        const x = a.x + R() * a.w, y = a.y + R() * a.h;
        if (x < 10 || y < 10 || x > LW - 10 || y > LH - 10) continue;
        if (onRoad(x, y, r * 0.5 + 6) || kept(x, y, r * 0.5) || !fits(x, y, r, 0.78)) continue;
        makeTree(R, x, y, r, a.town); n++;
      }
    }
    // rocks
    for (const a of lv.rocks || []) {
      for (let i = 0, n = 0; i < a.n * 4 && n < a.n; i++) {
        const r = 12 + R() * 14, x = a.x + R() * a.w, y = a.y + R() * a.h;
        if (onRoad(x, y, r + 6) || kept(x, y, r) || !fits(x, y, r)) continue;
        const o = { kind: 0, type: 'rock', x, y, r, cr: r * 0.9, shade: ['#8d8a85', '#7a7772', '#9a968f'][Math.floor(R() * 3)] };
        trees.push(o); addObstacle(o); n++;
      }
    }
    grassPat = getPattern(lv.ground);
    buildMinimap();
  }

  function makeTree(R, x, y, r, town) {
    const greens = town ? ['#3f8a3a', '#4f9a44', '#5aa84e'] : ['#1f4d1f', '#275e25', '#2f6b2b', '#245422'];
    const t = {
      kind: 0, type: 'tree', x, y, r, cr: r * 0.42,
      c1: greens[Math.floor(R() * greens.length)], c2: town ? '#62b358' : '#3a7a34',
      c3: town ? 'rgba(160,220,120,0.35)' : 'rgba(120,190,90,0.28)', blobs: [],
    };
    for (let i = 0; i < 4; i++) { const a = R() * TAU; t.blobs.push({ dx: Math.cos(a) * r * 0.45, dy: Math.sin(a) * r * 0.45, r: r * (0.45 + R() * 0.2) }); }
    trees.push(t); addObstacle(t);
  }

  // ======================= PATTERNS & MINIMAP =======================
  const patCache = {};
  let grassPat = null;
  function getPattern(name) {
    if (patCache[name]) return patCache[name];
    const [base, specks] = GROUNDS[name] || GROUNDS.grass;
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), R = mulberry32(name.length * 31 + 7);
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1100; i++) {
      g.globalAlpha = 0.3 + R() * 0.45; g.fillStyle = specks[i % specks.length];
      g.fillRect(R() * 256, R() * 256, 1.5 + R() * 3, 1.5 + R() * 3);
    }
    if (name === 'stone') {
      g.globalAlpha = 0.18; g.strokeStyle = '#3e3a35'; g.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? 0 : 32; x < 256; x += 64) g.strokeRect(x, y, 64, 32);
    }
    g.globalAlpha = 1;
    return (patCache[name] = ctx.createPattern(c, 'repeat'));
  }

  let MM_W = 84, MM_H = 126;
  const mmCanvas = document.createElement('canvas');
  function buildMinimap() {
    MM_H = 130; MM_W = Math.round(MM_H * LW / LH);
    if (MM_W > 90) { MM_W = 90; MM_H = Math.round(MM_W * LH / LW); }
    mmCanvas.width = MM_W * 2; mmCanvas.height = MM_H * 2;
    const g = mmCanvas.getContext('2d'), s = mmCanvas.width / LW;
    g.fillStyle = (GROUNDS[L.ground] || GROUNDS.grass)[0]; g.fillRect(0, 0, mmCanvas.width, mmCanvas.height);
    g.fillStyle = 'rgba(20,50,20,0.55)';
    for (const t of trees) if (t.type === 'tree') g.fillRect((t.x - t.r) * s, (t.y - t.r) * s, t.r * 2 * s, t.r * 2 * s);
    for (const rd of roads) { g.fillStyle = rd.type === 'asphalt' ? '#55585e' : rd.type === 'stone' ? '#b0a898' : '#8a7350'; g.fillRect(rd.x * s, rd.y * s, rd.w * s, rd.h * s); }
    g.fillStyle = '#2f6f9f'; for (const rv of rivers) g.fillRect(0, rv.y * s, mmCanvas.width, rv.h * s);
    g.fillStyle = '#8b5a2b'; for (const b of bridges) g.fillRect(b.x * s, b.y * s, b.w * s, b.h * s);
    g.fillStyle = '#9a8f86'; for (const b of rects) g.fillRect(b.x * s, b.y * s, b.w * s, b.h * s);
    g.fillStyle = '#a07a3c'; for (const h of huts) { g.beginPath(); g.arc(h.x * s, h.y * s, h.r * s, 0, TAU); g.fill(); }
  }

  // ======================= AUDIO =======================
  let actx = null, noiseBuf = null, muted = store('cursed_muted') === '1';
  function ensureAudio() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.5, actx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { actx = null; }
  }
  function tone(type, f0, f1, dur, vol) {
    const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    const t = actx.currentTime, s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(actx.destination); s.start(t); s.stop(t + dur + 0.02);
  }
  function sfx(n) {
    if (muted || !actx) return;
    try {
      switch (n) {
        case 'throw': noise(0.12, 0.25, 2600); tone('triangle', 900, 300, 0.1, 0.06); break;
        case 'sword': noise(0.18, 0.35, 3200); tone('sine', 1400, 2600, 0.22, 0.07); tone('triangle', 520, 260, 0.2, 0.05); break;
        case 'shoot': noise(0.08, 0.45, 1300); tone('square', 170, 60, 0.08, 0.1); break;
        case 'eshoot': noise(0.07, 0.12, 900); break;
        case 'arrow': noise(0.08, 0.12, 4000); break;
        case 'hit': tone('sawtooth', 220, 80, 0.1, 0.1); break;
        case 'kill': tone('sawtooth', 320, 45, 0.25, 0.12); break;
        case 'hurt': tone('square', 140, 70, 0.18, 0.13); break;
        case 'slash': noise(0.1, 0.2, 3500); break;
        case 'pickup': tone('sine', 600, 1300, 0.15, 0.15); break;
        case 'door': tone('square', 200, 140, 0.08, 0.08); break;
        case 'crash': noise(0.3, 0.45, 400); break;
        case 'cut': noise(0.25, 0.35, 700); tone('triangle', 160, 60, 0.25, 0.1); break;
        case 'roots': tone('sine', 90, 40, 0.6, 0.25); noise(0.5, 0.25, 300); break;
        case 'click': tone('sine', 500, 700, 0.06, 0.08); break;
        case 'goal': tone('sine', 660, 990, 0.15, 0.12); setTimeout(() => { try { tone('sine', 990, 1320, 0.2, 0.12); } catch (e) { /* */ } }, 120); break;
        case 'boss': tone('sawtooth', 70, 40, 0.8, 0.2); break;
      }
    } catch (e) { /* ignore audio errors */ }
  }

  // ======================= GAME STATE =======================
  // states: menu | levels | story | play | paused | complete | dead
  let state = 'menu';
  let levelIndex = 0, unlocked = clamp(+(store('cursed_unlocked') || 1), 1, LEVELS.length);
  let player, allies = [], vehicles = [], enemies = [], projectiles = [], pickups = [], particles = [], texts = [], effects = [];
  let kills = 0, levelTime = 0, shake = 0, stateT = 0, menuT = 0;
  let stepIndex = -1, curStep = null, goalText = '', stepGroups = null, bossRef = null, bossAddsDone = false;
  let dialog = null, story = null;
  let nearVehicle = null;
  const toast = { text: '', t: 0 };
  const cam = { x: 0, y: 0, zoom: 1 };
  const input = { x: 0, y: 0, attack: false };
  let uiButtons = [];

  function showToast(text, t = 2.5) { toast.text = text; toast.t = t; }
  function addParticles(x, y, n, color, speed = 120, life = 0.5, size = 3, vyBias = 0) {
    for (let i = 0; i < n && particles.length < 600; i++) {
      const a = Math.random() * TAU, s = Math.random() * speed;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + vyBias, life: life * rand(0.6, 1), max: life, color, size: size * rand(0.6, 1.3) });
    }
  }
  function addText(x, y, text, color = '#fff') { texts.push({ x, y, text, color, life: 1.1 }); }

  // ======================= STORY FLOW =======================
  function showStory(pages, done) {
    if (!pages || !pages.length) { done(); return; }
    story = { pages, i: 0, done }; state = 'story'; stateT = 0;
  }
  function advanceStory() {
    if (stateT < 0.35) return;
    story.i++; stateT = 0; sfx('click');
    if (story.i >= story.pages.length) { const d = story.done; story = null; d(); }
  }

  function playFrom(i) {
    levelIndex = i;
    const lv = LEVELS[i];
    const pages = (i === 0 ? DATA.prologue : []).concat(lv.intro || []);
    showStory(pages, () => beginLevel(i));
  }

  function beginLevel(i) {
    levelIndex = i;
    const lv = LEVELS[i];
    loadMap(lv, i);
    const lo = lv.loadout;
    player = {
      x: lv.start.x, y: lv.start.y, angle: -Math.PI / 2, hp: PLAYER_HP, weapons: lo.weapons.slice(), weapon: lo.weapons[lo.weapons.length - 1],
      ammo: lo.ammo, roots: lo.roots, rootsCd: 0, cool: 0, vehicle: null, hurtT: 0, walk: 0, swingT: 0,
    };
    allies = []; for (const k of lo.allies) addAlly(k, true);
    vehicles = (lv.vehicles || []).map(s => ({ type: s[0], x: s[1], y: s[2], angle: s[3], speed: 0, color: s[4] }));
    enemies = []; projectiles = []; particles = []; texts = []; effects = []; pickups = [];
    for (let k = 0; k < (lv.pickups || 0); k++) {
      const p = randomFreeSpot(14);
      if (p) pickups.push({ type: k % 3 === 0 ? 'health' : 'ammo', x: p.x, y: p.y, life: Infinity, bob: Math.random() * TAU });
    }
    for (const g of lv.groups) if (!g.wave) spawnGroup(g);
    kills = 0; levelTime = 0; shake = 0; bossRef = null; bossAddsDone = false; toast.t = 0;
    stepIndex = -1; curStep = null; goalText = ''; dialog = null;
    cam.x = player.x; cam.y = player.y;
    state = 'play'; stateT = 0;
    nextStep();
  }

  function nextStep() {
    stepIndex++;
    const steps = L.steps;
    if (stepIndex >= steps.length) { levelComplete(); return; }
    curStep = steps[stepIndex]; goalText = '';
    if (curStep.say) openDialog(curStep.say, activateStep); else activateStep();
  }
  function activateStep() {
    const s = curStep;
    if (s.give) give(s.give);
    stepGroups = s.spawn || null;
    if (s.spawn) for (const id of s.spawn) { const g = L.groups.find(q => q.id === id); if (g) spawnGroup(g); }
    goalText = s.goal || '';
    if (s.tip) showToast(s.tip, 4.5);
    if (!s.reach && !s.clear && !s.drive) nextStep();
  }
  function checkStep() {
    const s = curStep; if (!s || dialog) return;
    let done = false;
    if (s.reach) done = s.reach.above !== undefined ? player.y < s.reach.above : d2(player.x, player.y, s.reach.x, s.reach.y) < s.reach.r * s.reach.r;
    else if (s.clear) done = enemiesLeft() === 0;
    else if (s.drive) done = !!player.vehicle;
    if (done) {
      if (s.open) for (const o of rects) if (o.id === s.open) { o.dead = true; addParticles(o.x + o.w / 2, o.y + o.h / 2, 30, '#8b5a2b', 160, 0.8, 4); }
      sfx('goal'); curStep = null; goalText = '';
      nextStep();
    }
  }
  function enemiesLeft() { return stepGroups ? enemies.filter(e => stepGroups.includes(e.group)).length : enemies.length; }

  function give(what) {
    const p = player;
    if (WEAPONS[what]) {
      if (!p.weapons.includes(what)) p.weapons.push(what);
      p.weapon = what;
      if (what === 'gun') p.ammo = Math.max(p.ammo, 60);
      if (what === 'sword') addParticles(p.x, p.y, 40, '#9ff3ff', 200, 0.8, 3);
    } else if (what === 'roots') {
      p.roots = true; p.rootsCd = 0;
      addParticles(p.x, p.y, 40, '#7ddc6a', 180, 0.9, 4);
    } else if (ALLIES[what]) addAlly(what, false);
  }

  function addAlly(key, quiet) {
    if (allies.some(a => a.key === key)) return;
    const D = ALLIES[key];
    const a = { key, x: player.x + rand(-40, 40), y: player.y + 40, angle: -Math.PI / 2, hp: D.hp, max: D.hp, down: 0, cool: 0, walk: 0, hurtT: 0, inCar: false };
    resolveCircle(a, 12);
    allies.push(a);
    if (!quiet) addParticles(a.x, a.y, 20, '#ffffff', 120, 0.5, 3);
  }

  function openDialog(lines, done) { dialog = { lines, i: 0, done, t: 0 }; }
  function advanceDialog() {
    if (dialog.t < 0.25) return;
    dialog.i++; dialog.t = 0; sfx('click');
    if (dialog.i >= dialog.lines.length) { const d = dialog.done; dialog = null; d(); }
  }

  function levelComplete() {
    state = 'complete'; stateT = 0;
    unlocked = Math.max(unlocked, Math.min(LEVELS.length, levelIndex + 2));
    store('cursed_unlocked', String(unlocked));
  }
  function afterComplete() {
    const lv = LEVELS[levelIndex];
    const last = levelIndex >= LEVELS.length - 1;
    showStory(lv.outro || [], () => {
      if (last) showStory(DATA.ending, () => { state = 'menu'; });
      else playFrom(levelIndex + 1);
    });
  }

  // ======================= SPAWNING =======================
  function randomFreeSpot(r) {
    for (let i = 0; i < 40; i++) {
      const x = rand(r, LW - r), y = rand(r, LH - r);
      if (!blocked(x, y, r) && d2(x, y, L.start.x, L.start.y) > 120 * 120) return { x, y };
    }
    return null;
  }
  function spawnEnemy(kind, x, y, group) {
    const D = ENEMY[kind];
    const e = { kind, group, x, y, hp: D.hp, max: D.hp, r: D.r, angle: Math.PI / 2, cool: rand(0.4, 1.4), chase: false, wx: x, wy: y, wt: 0, hitT: 0, walk: 0, slashT: 0, strafe: Math.random() < 0.5 ? 1 : -1, rootT: 0, ringT: 2 };
    if (kind === 'boss') { e.chase = true; bossRef = e; sfx('boss'); shake = 10; }
    enemies.push(e);
    return e;
  }
  function spawnGroup(g) {
    for (const [kind, n] of g.units) for (let i = 0; i < n; i++) {
      let x = g.x, y = g.y;
      for (let t = 0; t < 25; t++) {
        const a = Math.random() * TAU, d = Math.random() * g.r;
        const tx = g.x + Math.cos(a) * d, ty = g.y + Math.sin(a) * d;
        if (!blocked(tx, ty, ENEMY[kind].r + 2)) { x = tx; y = ty; break; }
      }
      const e = spawnEnemy(kind, x, y, g.id);
      if (g.wave) e.chase = true;
    }
  }

  // ======================= UPDATE =======================
  function update(dt) {
    levelTime += dt;
    readInput();
    updatePlayer(dt);
    updateAllies(dt);
    updateEnemies(dt);
    updateProjectiles(dt);
    updatePickups(dt);
    updateEffects(dt);
    checkStep();
    if (toast.t > 0) toast.t -= dt;
  }

  function updateCamera(dt) {
    if (!player) return;
    const v = player.vehicle;
    const tx = player.x + (v ? Math.cos(v.angle) * v.speed * 0.35 : 0);
    const ty = player.y + (v ? Math.sin(v.angle) * v.speed * 0.35 : 0);
    const k = Math.min(1, dt * 6);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    const base = clamp(W / 430, 0.75, 1.7);
    const tz = v ? base * 0.75 : bossRef ? base * 0.85 : base;
    cam.zoom += (tz - cam.zoom) * Math.min(1, dt * 2.5);
    const hw = W / 2 / cam.zoom, hh = H / 2 / cam.zoom;
    cam.x = hw * 2 > LW ? LW / 2 : clamp(cam.x, hw, LW - hw);
    cam.y = hh * 2 > LH ? LH / 2 : clamp(cam.y, hh, LH - hh);
    shake = Math.max(0, shake - dt * 30);
  }

  function nearestEnemy(x, y, range) {
    let best = null, bd = range * range;
    for (const e of enemies) { const dd = d2(x, y, e.x, e.y); if (dd < bd) { bd = dd; best = e; } }
    return best;
  }

  function updatePlayer(dt) {
    const p = player;
    p.cool -= dt; p.hurtT -= dt; p.swingT -= dt; p.rootsCd -= dt;
    if (p.vehicle) {
      driveVehicle(p.vehicle, dt, input.x, input.y);
      p.x = p.vehicle.x; p.y = p.vehicle.y;
    } else {
      const mag = Math.hypot(input.x, input.y);
      if (mag > 0) {
        p.x += input.x * PLAYER_SPEED * dt; p.y += input.y * PLAYER_SPEED * dt;
        if (p.swingT <= 0) p.angle = Math.atan2(input.y, input.x);
        p.walk += dt * mag * 12;
      }
      resolveCircle(p, 12);
      pushOutOfVehicles(p, 12);
    }
    for (const v of vehicles) if (v !== p.vehicle && v.speed !== 0) driveVehicle(v, dt, 0, 0);

    nearVehicle = null;
    if (!p.vehicle) {
      let bd = 85 * 85;
      for (const v of vehicles) { const dd = d2(p.x, p.y, v.x, v.y); if (dd < bd) { bd = dd; nearVehicle = v; } }
    }
    if (input.attack && p.cool <= 0) playerAttack();
  }

  function playerAttack() {
    const p = player;
    if (p.weapon === 'gun' && p.ammo <= 0) {
      p.weapon = p.weapons.includes('sword') ? 'sword' : 'knife'; showToast('Out of bullets!'); return;
    }
    const Wp = WEAPONS[p.weapon];
    const tgt = nearestEnemy(p.x, p.y, Wp.range);
    let ang = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : (p.vehicle ? p.vehicle.angle : p.angle);
    if (!p.vehicle) p.angle = ang;
    const off = p.vehicle ? 30 : 16;
    const sx = p.x + Math.cos(ang) * off, sy = p.y + Math.sin(ang) * off;
    if (p.weapon === 'sword') {
      sfx('sword'); p.swingT = 0.25;
      // close-range sweep
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (d2(e.x, e.y, p.x, p.y) < (85 + e.r) ** 2 && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), ang)) < 1.1) damageEnemy(e, Wp.damage * 0.8, Math.cos(ang), Math.sin(ang));
      }
      // blade of light
      projectiles.push({ x: sx, y: sy, vx: Math.cos(ang) * Wp.speed, vy: Math.sin(ang) * Wp.speed, life: Wp.life, max: Wp.life, owner: 'p', type: 'wave', dmg: Wp.damage, rot: ang, hits: new Set() });
      addParticles(sx, sy, 8, '#bff6ff', 120, 0.3, 2.5);
    } else {
      if (p.weapon === 'gun') {
        p.ammo--; ang += rand(-0.05, 0.05); sfx('shoot');
        addParticles(p.x + Math.cos(ang) * 22, p.y + Math.sin(ang) * 22, 4, '#ffd36b', 90, 0.12, 3);
      } else sfx('throw');
      projectiles.push({ x: sx, y: sy, vx: Math.cos(ang) * Wp.speed, vy: Math.sin(ang) * Wp.speed, life: Wp.life, owner: 'p', type: p.weapon, dmg: Wp.damage, rot: ang });
    }
    p.cool = Wp.rate;
  }

  function useRoots() {
    const p = player;
    if (state !== 'play' || dialog || !p.roots) return;
    if (p.rootsCd > 0) { showToast('Roots are still growing back...', 1.2); return; }
    p.rootsCd = ROOTS.cooldown; sfx('roots'); shake = 5;
    effects.push({ type: 'ring', x: p.x, y: p.y, t: 0, max: 0.6, r: ROOTS.radius });
    let n = 0;
    for (const e of enemies) {
      if (d2(e.x, e.y, p.x, p.y) < (ROOTS.radius + e.r) ** 2) { e.rootT = e.kind === 'boss' ? ROOTS.hold * 0.6 : ROOTS.hold; e.chase = true; n++; addParticles(e.x, e.y, 8, '#6fcf5a', 80, 0.6, 3); }
    }
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * TAU, d = Math.random() * ROOTS.radius;
      particles.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, vx: 0, vy: -10, life: 0.8, max: 0.8, color: '#4caf50', size: rand(3, 6) });
    }
    if (n === 0) showToast('No enemies close enough', 1.2);
  }

  function vehicleCircles(v) {
    const T = VEHICLES[v.type], o = T.w / 4, c = Math.cos(v.angle), s = Math.sin(v.angle);
    return [{ x: v.x + c * o, y: v.y + s * o }, { x: v.x - c * o, y: v.y - s * o }];
  }
  function pushOutOfVehicles(e, r) {
    for (const v of vehicles) {
      if (v === player.vehicle) continue;
      const m = VEHICLES[v.type].h / 2 + r;
      for (const c of vehicleCircles(v)) {
        const dx = e.x - c.x, dy = e.y - c.y, dd = dx * dx + dy * dy;
        if (dd < m * m) { const d = Math.sqrt(dd) || 0.01; e.x += (dx / d) * (m - d); e.y += (dy / d) * (m - d); }
      }
    }
  }

  function driveVehicle(v, dt, ix, iy) {
    const T = VEHICLES[v.type];
    const mag = Math.min(1, Math.hypot(ix, iy));
    const surf = onRoad(v.x, v.y) ? 1 : T.offroad;
    const maxS = T.maxSpeed * surf;
    if (mag > 0.1) {
      const target = Math.atan2(iy, ix), diff = angDiff(target, v.angle), ad = Math.abs(diff);
      if (v.speed <= 40 && ad > 2.2) {
        v.speed = Math.max(v.speed - T.accel * 0.8 * dt * mag, -maxS * 0.4);
        const rd = angDiff(target, v.angle + Math.PI), tr = T.turn * 0.7 * Math.min(1, Math.abs(v.speed) / 80);
        v.angle += clamp(rd, -tr * dt, tr * dt);
      } else if (v.speed > 40 && ad > 1.9) {
        v.speed -= T.accel * 1.8 * dt;
        v.angle += clamp(diff, -T.turn * 0.6 * dt, T.turn * 0.6 * dt);
      } else {
        const tr = T.turn * Math.min(1, Math.abs(v.speed) / 140 + 0.2);
        v.angle += clamp(diff, -tr * dt, tr * dt);
        v.speed += T.accel * mag * dt * (ad < 1 ? 1 : 0.4);
      }
    } else { v.speed *= Math.pow(0.3, dt); if (Math.abs(v.speed) < 5) v.speed = 0; }
    if (v.speed > maxS) v.speed = Math.max(maxS, v.speed - 700 * dt);
    if (v.speed < -maxS * 0.4) v.speed = Math.min(-maxS * 0.4, v.speed + 700 * dt);
    v.x += Math.cos(v.angle) * v.speed * dt; v.y += Math.sin(v.angle) * v.speed * dt;

    let hit = false;
    const r = T.h / 2 + 1;
    for (const c of vehicleCircles(v)) { const ox = c.x, oy = c.y; if (resolveCircle(c, r)) { v.x += c.x - ox; v.y += c.y - oy; hit = true; } }
    if (hit) {
      if (Math.abs(v.speed) > 160 && v === player.vehicle) { shake = 8; sfx('crash'); addParticles(v.x + Math.cos(v.angle) * 28, v.y + Math.sin(v.angle) * 28, 10, '#ffcf6b', 160, 0.3, 2.5); }
      v.speed *= -0.3;
    }
    for (const o of vehicles) {
      if (o === v) continue;
      const dd = d2(v.x, v.y, o.x, o.y), m = 46;
      if (dd < m * m) {
        const d = Math.sqrt(dd) || 0.01, nx = (o.x - v.x) / d, ny = (o.y - v.y) / d, pp = (m - d) / 2;
        o.x += nx * pp; o.y += ny * pp; v.x -= nx * pp; v.y -= ny * pp;
        if (Math.abs(v.speed) > 80) { o.speed += v.speed * 0.3 * (Math.cos(o.angle) * nx + Math.sin(o.angle) * ny); v.speed *= 0.6; }
      }
    }
    if (v === player.vehicle) {
      if (Math.abs(v.speed) > 100) {
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (d2(e.x, e.y, v.x, v.y) < (T.w / 2 + e.r - 2) ** 2) {
            if (e.kind === 'boss' || e.kind === 'brute') { damageEnemy(e, 30, Math.cos(v.angle), Math.sin(v.angle)); v.speed *= -0.4; shake = 6; }
            else killEnemy(e, true);
          }
        }
      }
      if (surf < 1 && Math.abs(v.speed) > 80 && Math.random() < 0.6) {
        const bx = v.x - Math.cos(v.angle) * 26, by = v.y - Math.sin(v.angle) * 26;
        particles.push({ x: bx + rand(-8, 8), y: by + rand(-8, 8), vx: rand(-20, 20), vy: rand(-20, 20), life: 0.6, max: 0.6, color: 'rgba(150,120,80,0.6)', size: rand(5, 9) });
      }
    }
  }

  function toggleVehicle() {
    if (state !== 'play' || dialog) return;
    const p = player;
    if (p.vehicle) {
      const v = p.vehicle, T = VEHICLES[v.type];
      const opts = [[v.angle - Math.PI / 2, T.h / 2 + 20], [v.angle + Math.PI / 2, T.h / 2 + 20], [v.angle + Math.PI, T.w / 2 + 18], [v.angle, T.w / 2 + 18]];
      for (const [a, dist] of opts) {
        const x = v.x + Math.cos(a) * dist, y = v.y + Math.sin(a) * dist;
        if (!blocked(x, y, 12)) { p.x = x; p.y = y; p.vehicle = null; v.speed *= 0.4; sfx('door'); return; }
      }
      showToast('No room to get out here!');
    } else if (nearVehicle) { p.vehicle = nearVehicle; sfx('door'); }
  }

  function switchWeapon() {
    if (state !== 'play' || dialog) return;
    const p = player;
    if (p.weapons.length < 2) { showToast('You have only one weapon for now', 1.4); return; }
    let i = p.weapons.indexOf(p.weapon);
    for (let k = 0; k < p.weapons.length; k++) {
      i = (i + 1) % p.weapons.length;
      if (p.weapons[i] !== 'gun' || p.ammo > 0) break;
    }
    p.weapon = p.weapons[i]; sfx('click');
  }

  function hurtPlayer(dmg) {
    const p = player;
    p.hp -= p.vehicle ? dmg * 0.5 : dmg;
    p.hurtT = 0.25; shake = Math.max(shake, 6); sfx('hurt');
    try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) { /* */ }
    if (p.hp <= 0) {
      p.hp = 0; state = 'dead'; stateT = 0;
      addParticles(p.x, p.y, 40, '#8b0000', 200, 0.9, 4);
    }
  }
  function hurtAlly(a, dmg) {
    a.hp -= dmg; a.hurtT = 0.2;
    if (a.hp <= 0) { a.hp = 0; a.down = 7; addText(a.x, a.y - 20, ALLIES[a.key].name + ' is down!', '#ffab91'); }
  }

  function damageEnemy(e, dmg, vx, vy) {
    e.hp -= dmg; e.hitT = 0.12; e.chase = true;
    const m = Math.hypot(vx, vy) || 1, kb = e.kind === 'boss' ? 1 : e.kind === 'brute' ? 2 : 6;
    e.x += (vx / m) * kb; e.y += (vy / m) * kb;
    addParticles(e.x, e.y, 6, e.kind === 'wolf' ? '#7a1010' : '#a3171f', 110, 0.4, 3);
    if (e.hp <= 0) killEnemy(e, false); else sfx('hit');
  }
  function killEnemy(e, runOver) {
    const i = enemies.indexOf(e); if (i < 0) return;
    enemies.splice(i, 1); kills++;
    sfx('kill');
    addParticles(e.x, e.y, runOver ? 22 : e.kind === 'boss' ? 60 : 14, '#8e1018', runOver ? 220 : 150, 0.6, 4);
    addText(e.x, e.y - 18, runOver ? 'ROADKILL!' : e.kind === 'boss' ? 'THE WARDEN FALLS!' : '+' + ENEMY[e.kind].score, runOver || e.kind === 'boss' ? '#ffcf3f' : '#fff');
    if (e === bossRef) { bossRef = null; shake = 14; }
    if (Math.random() < (e.kind === 'brute' ? 1 : 0.3)) pickups.push({ type: Math.random() < 0.55 ? 'ammo' : 'health', x: e.x, y: e.y, life: 30, bob: 0 });
  }

  function cutObstacle(o) {
    o.dead = true;
    sfx('cut'); shake = Math.max(shake, 3);
    if (o.type === 'tree') {
      stumps.push({ x: o.x, y: o.y, r: o.r * 0.32 });
      addParticles(o.x, o.y, 22, '#3f8a3a', 160, 0.8, 5);
      addParticles(o.x, o.y, 8, '#6d4c2f', 120, 0.6, 4);
    } else addParticles(o.x, o.y, 18, o.shade || '#8d8a85', 150, 0.6, 5);
  }

  function updateAllies(dt) {
    const p = player;
    allies.forEach((a, idx) => {
      const D = ALLIES[a.key];
      a.hurtT -= dt;
      if (p.vehicle) { a.x = p.x; a.y = p.y; a.inCar = true; return; }
      if (a.inCar) {
        a.inCar = false;
        const ang = (p.vehicle ? 0 : p.angle) + (idx ? 2.2 : -2.2);
        a.x = p.x + Math.cos(ang) * 40; a.y = p.y + Math.sin(ang) * 40; resolveCircle(a, 12);
      }
      if (a.down > 0) { a.down -= dt; if (a.down <= 0) { a.hp = a.max * 0.5; addText(a.x, a.y - 20, D.name + ' is back!', '#a5d6a7'); } return; }
      a.cool -= dt;
      a.hp = Math.min(a.max, a.hp + dt * 2);
      const off = p.angle + Math.PI + (idx ? 0.75 : -0.75);
      const tx = p.x + Math.cos(off) * 58, ty = p.y + Math.sin(off) * 58;
      const dx = tx - a.x, dy = ty - a.y, dd = Math.hypot(dx, dy);
      if (dd > 700) { if (!blocked(tx, ty, 12)) { a.x = tx; a.y = ty; } }
      else if (dd > 16) {
        const sp = Math.min(240, dd * 4);
        a.x += (dx / dd) * sp * dt; a.y += (dy / dd) * sp * dt; a.walk += dt * 11; a.angle = Math.atan2(dy, dx);
      }
      const t = nearestEnemy(a.x, a.y, 420);
      if (t) {
        a.angle = Math.atan2(t.y - a.y, t.x - a.x);
        if (a.cool <= 0) {
          const lead = Math.hypot(t.x - a.x, t.y - a.y) / D.speed;
          const ang = Math.atan2(t.y - a.y, t.x - a.x) + rand(-0.05, 0.05);
          projectiles.push({ x: a.x + Math.cos(ang) * 14, y: a.y + Math.sin(ang) * 14, vx: Math.cos(ang) * D.speed, vy: Math.sin(ang) * D.speed, life: 0.75 + lead * 0, owner: 'a', type: D.proj, dmg: D.damage, rot: ang });
          a.cool = D.rate; sfx('arrow');
        }
      }
      resolveCircle(a, 12);
    });
  }

  function enemyTarget(e) {
    let best = player, bd = d2(e.x, e.y, player.x, player.y);
    for (const a of allies) {
      if (a.down > 0 || a.inCar) continue;
      const dd = d2(e.x, e.y, a.x, a.y);
      if (dd < bd * 0.8) { bd = dd; best = a; }
    }
    return best;
  }

  function updateEnemies(dt) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i], D = ENEMY[e.kind];
      e.cool -= dt; e.hitT -= dt; e.slashT -= dt;
      if (e.rootT > 0) {
        e.rootT -= dt; e.hp -= ROOTS.dps * dt;
        if (e.hp <= 0) { killEnemy(e, false); continue; }
        continue;
      }
      const tgt = enemyTarget(e);
      const dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.hypot(dx, dy) || 1;
      const pd = Math.hypot(player.x - e.x, player.y - e.y);
      if (pd < 460) e.chase = true;
      let mx = 0, my = 0, spd = 0;
      if (e.chase) {
        e.angle = Math.atan2(dy, dx);
        if (e.kind === 'gunner') {
          spd = D.speed;
          if (d > 300) { mx = dx / d; my = dy / d; } else if (d < 190) { mx = -dx / d; my = -dy / d; }
          else { mx = (-dy / d) * e.strafe * 0.6; my = (dx / d) * e.strafe * 0.6; }
          if (e.cool <= 0 && d < 500) {
            const a = e.angle + rand(-0.08, 0.08);
            projectiles.push({ x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, life: 1.5, owner: 'e', type: 'bullet', dmg: D.shoot, rot: a });
            e.cool = rand(1.3, 2.0); if (pd < 450) sfx('eshoot');
          }
        } else {
          spd = D.speed;
          const reach = e.r + 16;
          if (d > reach - 4) { mx = dx / d; my = dy / d; }
          const inCar = tgt === player && player.vehicle;
          if (d < reach + 8 && !inCar && e.cool <= 0) {
            e.cool = D.rate; e.slashT = 0.18; sfx('slash');
            if (tgt === player) hurtPlayer(D.melee); else hurtAlly(tgt, D.melee);
          }
          if (e.kind === 'boss') {
            e.ringT -= dt;
            if (e.ringT <= 0) {
              e.ringT = e.hp < e.max / 2 ? 1.9 : 2.7;
              const n = e.hp < e.max / 2 ? 14 : 10, o = Math.random() * TAU;
              for (let k = 0; k < n; k++) { const a = o + (k / n) * TAU; projectiles.push({ x: e.x + Math.cos(a) * 30, y: e.y + Math.sin(a) * 30, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, life: 1.8, owner: 'e', type: 'orb', dmg: 9, rot: a }); }
              sfx('boss');
            }
            if (!bossAddsDone && e.hp < e.max / 2) {
              bossAddsDone = true; showToast('The Warden: "Men! To me!"', 2.5);
              spawnGroup({ id: 'boss', x: e.x, y: e.y + 60, r: 160, wave: true, units: [['raider', 4], ['gunner', 1]] });
            }
          }
        }
      } else {
        e.wt -= dt;
        if (e.wt <= 0) { e.wx = e.x + rand(-120, 120); e.wy = e.y + rand(-120, 120); e.wt = rand(2, 4); }
        const wx = e.wx - e.x, wy = e.wy - e.y, wd = Math.hypot(wx, wy);
        if (wd > 10) { mx = wx / wd; my = wy / wd; spd = 50; e.angle = Math.atan2(wy, wx); }
      }
      e.x += mx * spd * dt; e.y += my * spd * dt;
      if (spd > 0 && (mx || my)) e.walk += dt * (e.kind === 'wolf' ? 16 : 10);
      if (resolveCircle(e, e.r)) { if (e.chase) e.strafe = -e.strafe; else e.wt = 0; }
      pushOutOfVehicles(e, e.r);
    }
    for (let i = 0; i < enemies.length; i++) for (let j = i + 1; j < enemies.length; j++) {
      const a = enemies[i], b = enemies[j], m = a.r + b.r, dd = d2(a.x, a.y, b.x, b.y);
      if (dd < m * m && dd > 0.01) {
        const d = Math.sqrt(dd), pp = (m - d) / 2, nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
        a.x -= nx * pp; a.y -= ny * pp; b.x += nx * pp; b.y += ny * pp;
      }
    }
  }

  function updateProjectiles(dt) {
    outer:
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
      if (pr.type === 'knife') pr.rot += dt * 22;
      if (pr.life <= 0) { projectiles.splice(i, 1); continue; }
      const sp = Math.hypot(pr.vx, pr.vy), steps = Math.max(1, Math.ceil((sp * dt) / 10));
      for (let s = 0; s < steps; s++) {
        pr.x += (pr.vx * dt) / steps; pr.y += (pr.vy * dt) / steps;
        if (pr.type === 'wave') {
          // the cursed blade cuts trees and rocks, and is stopped only by buildings and walls
          const list = query(pr.x, pr.y, 40);
          let stop = false; const cut = [];
          for (const o of list) {
            if (o.kind === 0 && (o.type === 'tree' || o.type === 'rock')) { if (d2(pr.x, pr.y, o.x, o.y) < (o.cr + 22) ** 2) cut.push(o); }
            else if (o.kind === 1 || (o.kind === 0 && o.type === 'hut')) {
              if (o.kind === 1 ? (pr.x > o.x && pr.x < o.x + o.w && pr.y > o.y && pr.y < o.y + o.h) : d2(pr.x, pr.y, o.x, o.y) < o.r * o.r) stop = true;
            }
          }
          cut.forEach(cutObstacle);
          for (const e of enemies.slice()) {
            if (pr.hits.has(e)) continue;
            if (d2(pr.x, pr.y, e.x, e.y) < (e.r + 24) ** 2) { pr.hits.add(e); damageEnemy(e, pr.dmg, pr.vx, pr.vy); }
          }
          if (stop || pr.x < 0 || pr.y < 0 || pr.x > LW || pr.y > LH) { addParticles(pr.x, pr.y, 10, '#bff6ff', 120, 0.3, 3); projectiles.splice(i, 1); continue outer; }
          continue;
        }
        if (blocked(pr.x, pr.y, 2, true)) {
          addParticles(pr.x, pr.y, 5, pr.owner === 'e' ? '#ffcf6b' : '#dfe6ee', 90, 0.25, 2);
          projectiles.splice(i, 1); continue outer;
        }
        if (pr.owner !== 'e') {
          for (const e of enemies) {
            if (d2(pr.x, pr.y, e.x, e.y) < (e.r + 4) ** 2) { damageEnemy(e, pr.dmg, pr.vx, pr.vy); projectiles.splice(i, 1); continue outer; }
          }
        } else {
          const r = player.vehicle ? 26 : 13;
          if (d2(pr.x, pr.y, player.x, player.y) < r * r) { hurtPlayer(pr.dmg); projectiles.splice(i, 1); continue outer; }
          for (const a of allies) {
            if (a.down > 0 || a.inCar) continue;
            if (d2(pr.x, pr.y, a.x, a.y) < 13 * 13) { hurtAlly(a, pr.dmg); projectiles.splice(i, 1); continue outer; }
          }
        }
      }
    }
  }

  function updatePickups(dt) {
    const p = player, r = p.vehicle ? 40 : 26;
    for (let i = pickups.length - 1; i >= 0; i--) {
      const k = pickups[i];
      k.life -= dt; k.bob += dt * 4;
      if (k.life <= 0) { pickups.splice(i, 1); continue; }
      if (d2(k.x, k.y, p.x, p.y) < r * r) {
        if (k.type === 'ammo') {
          if (!p.weapons.includes('gun')) {
            if (p.weapons.includes('knife')) { addText(k.x, k.y - 14, 'KNIVES', '#ddd'); sfx('pickup'); pickups.splice(i, 1); }
            continue;
          }
          if (p.ammo >= MAX_AMMO) continue;
          p.ammo = Math.min(MAX_AMMO, p.ammo + 20); addText(k.x, k.y - 14, '+20 AMMO', '#ffd36b');
        } else {
          if (p.hp >= PLAYER_HP) continue;
          p.hp = Math.min(PLAYER_HP, p.hp + 30); addText(k.x, k.y - 14, '+30 HP', '#7dff9a');
          for (const a of allies) if (a.down <= 0) a.hp = Math.min(a.max, a.hp + 30);
        }
        sfx('pickup'); pickups.splice(i, 1);
      }
    }
  }

  function updateEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      q.life -= dt; if (q.life <= 0) { particles.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - dt * 4; q.vy *= 1 - dt * 4;
    }
    for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.life -= dt; t.y -= 30 * dt; if (t.life <= 0) texts.splice(i, 1); }
    for (let i = effects.length - 1; i >= 0; i--) { const f = effects[i]; f.t += dt; if (f.t > f.max) effects.splice(i, 1); }
    // fire embers from burning huts
    if (L.burning) for (const h of huts) {
      if (!h.burning || !inView(h.x, h.y, 80) || Math.random() > 0.5) continue;
      const a = Math.random() * TAU, d = Math.random() * h.r * 0.8;
      particles.push({ x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d, vx: rand(-15, 15), vy: rand(-70, -30), life: rand(0.4, 0.9), max: 0.9, color: Math.random() < 0.5 ? '#ff9800' : '#ffd54f', size: rand(2, 5) });
    }
  }

  // ======================= RENDER: WORLD =======================
  const view = { x0: 0, y0: 0, x1: 0, y1: 0 };
  function inView(x, y, m) { return x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m; }

  function drawGround() {
    ctx.fillStyle = grassPat; ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    for (const c of L.clearings || []) {
      if (!inView(c.x, c.y, c.r)) continue;
      ctx.fillStyle = L.ground === 'forest' ? 'rgba(110,150,70,0.35)' : 'rgba(0,0,0,0.06)'; circle(c.x, c.y, c.r);
    }
  }

  function drawRoads() {
    for (const r of roads) {
      if (r.x > view.x1 || r.y > view.y1 || r.x + r.w < view.x0 || r.y + r.h < view.y0) continue;
      const vert = r.h > r.w;
      if (r.type === 'asphalt') {
        ctx.fillStyle = '#9aa0a8'; ctx.fillRect(r.x - (vert ? 7 : 0), r.y - (vert ? 0 : 7), r.w + (vert ? 14 : 0), r.h + (vert ? 0 : 14));
      }
    }
    for (const r of roads) {
      if (r.x > view.x1 || r.y > view.y1 || r.x + r.w < view.x0 || r.y + r.h < view.y0) continue;
      ctx.fillStyle = r.type === 'asphalt' ? '#3a3d42' : r.type === 'stone' ? '#a39a8c' : '#7a6242';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      const vert = r.h > r.w;
      if (r.type === 'dirt') {
        ctx.fillStyle = 'rgba(60,45,28,0.4)';
        if (vert) { ctx.fillRect(r.x + 28, r.y, 10, r.h); ctx.fillRect(r.x + r.w - 38, r.y, 10, r.h); }
        else { ctx.fillRect(r.x, r.y + 28, r.w, 10); ctx.fillRect(r.x, r.y + r.h - 38, r.w, 10); }
      } else if (r.type === 'stone') {
        ctx.strokeStyle = 'rgba(60,55,50,0.25)'; ctx.lineWidth = 2;
        const step = 30;
        if (vert) for (let y = Math.max(r.y, Math.floor(view.y0 / step) * step); y < Math.min(r.y + r.h, view.y1); y += step) { ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); ctx.stroke(); }
        else for (let x = Math.max(r.x, Math.floor(view.x0 / step) * step); x < Math.min(r.x + r.w, view.x1); x += step) { ctx.beginPath(); ctx.moveTo(x, r.y); ctx.lineTo(x, r.y + r.h); ctx.stroke(); }
      } else {
        ctx.fillStyle = '#d8c25a';
        if (vert) for (let y = Math.max(r.y, Math.floor(view.y0 / 60) * 60); y < Math.min(r.y + r.h, view.y1); y += 60) { if (!onCross(r.x + r.w / 2, y, r)) ctx.fillRect(r.x + r.w / 2 - 2, y, 4, 30); }
        else for (let x = Math.max(r.x, Math.floor(view.x0 / 60) * 60); x < Math.min(r.x + r.w, view.x1); x += 60) { if (!onCross(x, r.y + r.h / 2, r)) ctx.fillRect(x, r.y + r.h / 2 - 2, 30, 4); }
      }
    }
  }
  function onCross(x, y, self) {
    for (const r of roads) if (r !== self && x > r.x - 20 && x < r.x + r.w + 20 && y > r.y - 20 && y < r.y + r.h + 20) return true;
    return false;
  }

  function drawWater() {
    const t = menuT;
    for (const rv of rivers) {
      if (rv.y > view.y1 || rv.y + rv.h < view.y0) continue;
      ctx.fillStyle = '#b59b6a'; ctx.fillRect(view.x0, rv.y - 12, view.x1 - view.x0, rv.h + 24);
      ctx.fillStyle = '#2f6f9f'; ctx.fillRect(view.x0, rv.y, view.x1 - view.x0, rv.h);
      ctx.fillStyle = '#3d86ba'; ctx.fillRect(view.x0, rv.y + rv.h * 0.3, view.x1 - view.x0, rv.h * 0.4);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
      for (let row = 0; row < 4; row++) {
        const y = rv.y + 22 + row * (rv.h - 44) / 3;
        ctx.beginPath();
        for (let x = Math.floor(view.x0 / 40) * 40; x < view.x1; x += 40) {
          const ox = ((t * 30 + row * 17) % 40);
          ctx.moveTo(x + ox, y); ctx.quadraticCurveTo(x + ox + 8, y - 4, x + ox + 16, y);
        }
        ctx.stroke();
      }
    }
    for (const b of bridges) {
      if (!inView(b.x + b.w / 2, b.y + b.h / 2, b.h)) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(b.x + 6, b.y + 6, b.w, b.h);
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = '#6d4420';
      for (let y = b.y + 4; y < b.y + b.h; y += 14) ctx.fillRect(b.x, y, b.w, 3);
      ctx.fillStyle = '#4e2f15'; ctx.fillRect(b.x - 4, b.y, 6, b.h); ctx.fillRect(b.x + b.w - 2, b.y, 6, b.h);
    }
  }

  function drawRects() {
    for (const b of rects) {
      if (b.dead || b.x > view.x1 || b.y > view.y1 || b.x + b.w < view.x0 - 12 || b.y + b.h < view.y0 - 12) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(b.x + 8, b.y + 10, b.w, b.h);
      if (b.type === 'building') {
        ctx.fillStyle = '#4a4744'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = b.roof; ctx.fillRect(b.x + 5, b.y + 5, b.w - 10, b.h - 10);
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(b.x + 5, b.y + 5, b.w - 10, (b.h - 10) / 2);
        for (const d of b.details) {
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(d.x + 3, d.y + 3, d.w, d.h);
          ctx.fillStyle = '#c7cbd0'; ctx.fillRect(d.x, d.y, d.w, d.h);
          ctx.fillStyle = '#8d939a'; ctx.fillRect(d.x + 3, d.y + 3, d.w - 6, d.h - 6);
        }
      } else if (b.type === 'fence') {
        ctx.fillStyle = '#5a3d24'; ctx.fillRect(b.x, b.y + 6, b.w, 10);
        ctx.fillStyle = '#7a5434';
        for (let x = b.x; x < b.x + b.w; x += 16) { ctx.fillRect(x, b.y, 10, b.h); ctx.fillStyle = '#7a5434'; }
      } else if (b.type === 'citywall') {
        ctx.fillStyle = '#6e665c'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#8d8479'; ctx.fillRect(b.x, b.y, b.w, b.h - 14);
        ctx.fillStyle = '#a39a8c';
        for (let x = b.x; x < b.x + b.w; x += 30) ctx.fillRect(x + 4, b.y + 4, 18, 14);
      } else if (b.type === 'gate') {
        ctx.fillStyle = '#4e2f15'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#6d4420'; for (let x = b.x + 4; x < b.x + b.w; x += 14) ctx.fillRect(x, b.y + 2, 9, b.h - 4);
        ctx.fillStyle = '#2b2b2b'; ctx.fillRect(b.x, b.y + 8, b.w, 5); ctx.fillRect(b.x, b.y + b.h - 13, b.w, 5);
      } else {
        ctx.fillStyle = '#7a5a3a'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#4e3520'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.moveTo(b.x + b.w, b.y); ctx.lineTo(b.x, b.y + b.h); ctx.stroke();
      }
    }
  }

  function drawHuts() {
    for (const h of huts) {
      if (!inView(h.x, h.y, h.r + 20)) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; circle(h.x + 7, h.y + 9, h.r);
      ctx.fillStyle = h.burning ? '#5a3a1a' : '#a07a3c'; circle(h.x, h.y, h.r);
      ctx.fillStyle = h.burning ? '#3e2410' : '#8a6430'; circle(h.x, h.y, h.r * 0.72);
      ctx.strokeStyle = h.burning ? 'rgba(30,15,5,0.6)' : 'rgba(80,55,20,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; ctx.moveTo(h.x + Math.cos(a) * h.r * 0.2, h.y + Math.sin(a) * h.r * 0.2); ctx.lineTo(h.x + Math.cos(a) * h.r, h.y + Math.sin(a) * h.r); }
      ctx.stroke();
      ctx.fillStyle = h.burning ? '#2a1608' : '#6e4e22'; circle(h.x, h.y, h.r * 0.18);
      if (h.burning) {
        const f = 0.5 + Math.sin(menuT * 9 + h.flick) * 0.2 + Math.sin(menuT * 23 + h.flick) * 0.1;
        ctx.fillStyle = `rgba(255,120,20,${0.35 * f + 0.2})`; circle(h.x + Math.sin(menuT * 5 + h.flick) * 4, h.y, h.r * 0.65);
        ctx.fillStyle = `rgba(255,210,80,${0.4 * f})`; circle(h.x, h.y - 3, h.r * 0.35);
      }
      if (h.home) {
        ctx.fillStyle = '#ffd23f'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('HOME', h.x, h.y + 5);
      }
    }
  }

  function drawStumps() {
    for (const s of stumps) {
      if (!inView(s.x, s.y, 20)) continue;
      ctx.fillStyle = '#6d4c2f'; circle(s.x, s.y, s.r + 2);
      ctx.fillStyle = '#c9a56b'; circle(s.x, s.y, s.r);
      ctx.strokeStyle = '#8d6a3f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.55, 0, TAU); ctx.stroke();
    }
  }

  function drawObstacleShadows() {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (const t of trees) { if (t.dead || !inView(t.x, t.y, t.r + 12)) continue; circle(t.x + (t.type === 'rock' ? 4 : 8), t.y + (t.type === 'rock' ? 5 : 10), t.r); }
    for (const t of trees) {
      if (t.dead || t.type !== 'rock' || !inView(t.x, t.y, t.r)) continue;
      ctx.fillStyle = t.shade; circle(t.x, t.y, t.r);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; circle(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.45);
    }
  }

  function drawTreeCanopies() {
    const px = player.x, py = player.y;
    for (const t of trees) {
      if (t.dead || t.type !== 'tree' || !inView(t.x, t.y, t.r + 12)) continue;
      const near = d2(px, py, t.x, t.y) < (t.r + 18) * (t.r + 18);
      ctx.globalAlpha = near ? 0.5 : 0.92;
      ctx.fillStyle = t.c1; circle(t.x, t.y, t.r);
      ctx.fillStyle = t.c2; for (const b of t.blobs) circle(t.x + b.dx, t.y + b.dy, b.r);
      ctx.fillStyle = t.c3; circle(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.45);
    }
    ctx.globalAlpha = 1;
  }

  function drawPickups() {
    for (const k of pickups) {
      if (!inView(k.x, k.y, 30)) continue;
      if (k.life < 5 && Math.floor(k.life * 6) % 2 === 0) continue;
      const s = 1 + Math.sin(k.bob) * 0.08;
      ctx.save(); ctx.translate(k.x, k.y); ctx.scale(s, s);
      ctx.fillStyle = k.type === 'ammo' ? 'rgba(255,210,90,0.25)' : 'rgba(120,255,150,0.22)'; circle(0, 0, 18);
      if (k.type === 'ammo') {
        ctx.fillStyle = '#5b6b2e'; rr(-10, -8, 20, 16, 3); ctx.fill();
        ctx.fillStyle = '#e8c04a'; for (let i = -6; i <= 4; i += 5) ctx.fillRect(i, -5, 3, 10);
      } else {
        ctx.fillStyle = '#f4f4f4'; rr(-10, -9, 20, 18, 3); ctx.fill();
        ctx.fillStyle = '#e53935'; ctx.fillRect(-2.5, -6, 5, 12); ctx.fillRect(-6, -2.5, 12, 5);
      }
      ctx.restore();
    }
  }

  function drawVehicle(v) {
    const T = VEHICLES[v.type], w = T.w, h = T.h;
    if (!inView(v.x, v.y, w)) return;
    ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; rr(-w / 2 + 5, -h / 2 + 6, w, h, 8); ctx.fill();
    ctx.fillStyle = '#151515';
    for (const sx of [-w * 0.3, w * 0.28]) { ctx.fillRect(sx - 6, -h / 2 - 3, 12, 5); ctx.fillRect(sx - 6, h / 2 - 2, 12, 5); }
    ctx.fillStyle = v.color; rr(-w / 2, -h / 2, w, h, v.type === 'jeep' ? 5 : 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(-w / 2 + 3, -h / 2 + 3, w - 6, h / 2 - 3, 6); ctx.fill();
    if (v.type === 'jeep') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-w * 0.34, -h / 2 + 4, w * 0.44, h - 8);
      ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 3; ctx.strokeRect(-w * 0.2, -h / 2 + 3, 4, h - 6);
      ctx.fillStyle = '#1c1c1c'; circle(-w / 2 - 2, 0, 6);
      ctx.fillStyle = '#9cd3ff'; ctx.fillRect(w * 0.12, -h / 2 + 4, 5, h - 8);
      if (v === player.vehicle) {
        ctx.fillStyle = '#3b2416'; circle(-w * 0.02, -h * 0.2, 5);
        allies.forEach((a, i) => { ctx.fillStyle = ALLIES[a.key].head; circle(-w * 0.22, (i ? 1 : -1) * h * 0.2, 4.5); });
      }
    } else {
      ctx.fillStyle = '#9cd3ff'; rr(w * 0.06, -h / 2 + 4, w * 0.17, h - 8, 3); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(-w * 0.24, -h / 2 + 4, w * 0.3, h - 8, 3); ctx.fill();
      ctx.fillStyle = '#7fb6e0'; rr(-w * 0.38, -h / 2 + 5, w * 0.12, h - 10, 3); ctx.fill();
    }
    ctx.fillStyle = '#fff6b0'; ctx.fillRect(w / 2 - 4, -h / 2 + 3, 4, 6); ctx.fillRect(w / 2 - 4, h / 2 - 9, 4, 6);
    ctx.fillStyle = '#c62828'; ctx.fillRect(-w / 2, -h / 2 + 3, 3, 5); ctx.fillRect(-w / 2, h / 2 - 8, 3, 5);
    ctx.restore();
  }

  function drawWeapon(w, skin) {
    switch (w) {
      case 'knife':
        ctx.fillStyle = '#d9dde3'; ctx.beginPath(); ctx.moveTo(9, 5.5); ctx.lineTo(21, 7.5); ctx.lineTo(9, 9.5); ctx.fill();
        ctx.fillStyle = '#5a3a22'; ctx.fillRect(4, 5.5, 5, 4); break;
      case 'cursed':
        ctx.fillStyle = 'rgba(110,230,255,0.35)'; ctx.fillRect(9, 2.5, 32, 9);
        ctx.fillStyle = '#eaffff'; ctx.fillRect(10, 5.4, 30, 3);
        ctx.fillStyle = '#c9a227'; ctx.fillRect(6, 3, 4, 8); ctx.fillStyle = '#3b2416'; ctx.fillRect(1, 5.5, 5, 3); break;
      case 'sword':
        ctx.fillStyle = '#cfd6de'; ctx.fillRect(9, 5.5, 24, 2.5); ctx.fillStyle = '#222'; ctx.fillRect(4, 4.5, 6, 4); break;
      case 'club':
        ctx.fillStyle = '#5d4027'; ctx.fillRect(4, 4, 22, 6); circle(27, 7, 6); break;
      case 'gun':
        ctx.fillStyle = '#2b2b2b'; ctx.fillRect(6, 4, 16, 4); break;
      case 'rifle':
        ctx.fillStyle = '#2b2b2b'; ctx.fillRect(6, 4, 22, 4); break;
      case 'bow':
        ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(4, 0, 14, -1.15, 1.15); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath();
        ctx.moveTo(4 + Math.cos(-1.15) * 14, Math.sin(-1.15) * 14); ctx.lineTo(4 + Math.cos(1.15) * 14, Math.sin(1.15) * 14); ctx.stroke(); break;
      case 'spear':
        ctx.strokeStyle = '#7b5a36'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-12, 7); ctx.lineTo(28, 7); ctx.stroke();
        ctx.fillStyle = '#d0d6dc'; ctx.beginPath(); ctx.moveTo(28, 4); ctx.lineTo(37, 7); ctx.lineTo(28, 10); ctx.fill(); break;
    }
    if (skin && w !== 'bow') { ctx.fillStyle = skin; circle(7, 7, 3); }
  }

  function drawFighter(x, y, a, o) {
    const s = o.scale || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ellipse(3, 4, 13, 11);
    ctx.rotate(a);
    const sw = Math.sin(o.walk || 0) * 3.5;
    ctx.fillStyle = '#111'; ellipse(sw, -6, 5, 3.5); ellipse(-sw, 6, 5, 3.5);
    if (o.cape) { ctx.fillStyle = o.cape; ctx.beginPath(); ctx.moveTo(-2, -12); ctx.quadraticCurveTo(-18, -sw, -16, 0); ctx.quadraticCurveTo(-18, sw, -2, 12); ctx.fill(); }
    ctx.fillStyle = o.hit ? '#fff' : o.body; ellipse(0, 0, 9, 14);
    ctx.save();
    if (o.swing !== undefined && o.swing >= 0) ctx.rotate(-1.4 + o.swing * 2.8);
    drawWeapon(o.weapon, o.skin);
    ctx.restore();
    if (o.hair === 'braid') {
      ctx.strokeStyle = '#1e120b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(-12, sw * 0.8, -19, -1 + sw); ctx.stroke();
      ctx.fillStyle = '#c62828'; circle(-19, -1 + sw, 2);
      ctx.lineCap = 'butt';
    }
    ctx.fillStyle = o.hit ? '#fff' : o.head; circle(1, 0, 7.5);
    if (o.helmet) { ctx.fillStyle = o.helmet; circle(1, 0, 8.2); ctx.fillStyle = 'rgba(255,255,255,0.15)'; circle(-1, -2, 4); }
    if (o.band) {
      ctx.strokeStyle = o.band; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(1, 0, 6.6, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-14, -3 + sw * 0.6); ctx.moveTo(-5, 1); ctx.lineTo(-13, 4 - sw * 0.6); ctx.stroke();
    }
    if (o.crown) { ctx.fillStyle = o.crown; for (let k = 0; k < 5; k++) { const ang = (k / 5) * TAU; circle(1 + Math.cos(ang) * 6.5, Math.sin(ang) * 6.5, 1.8); } }
    if (o.skin && !o.helmet) { ctx.fillStyle = o.skin; ctx.fillRect(5.5, -3.5, 2.2, 7); }
    ctx.restore();
  }

  function drawWolf(e) {
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ellipse(3, 4, 16, 9);
    ctx.rotate(e.angle);
    const sw = Math.sin(e.walk) * 3;
    ctx.fillStyle = '#3a3a3a';
    ellipse(8 + sw, -6, 3, 2.5); ellipse(8 - sw, 6, 3, 2.5); ellipse(-8 - sw, -6, 3, 2.5); ellipse(-8 + sw, 6, 3, 2.5);
    ctx.strokeStyle = e.hitT > 0 ? '#fff' : '#555'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-22, sw * 1.2); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = e.hitT > 0 ? '#fff' : '#6b6b6b'; ellipse(0, 0, 14, 7.5);
    ctx.fillStyle = e.hitT > 0 ? '#fff' : '#5a5a5a'; circle(13, 0, 6);
    ctx.fillStyle = '#4a4a4a'; ellipse(19, 0, 4.5, 3);
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(13, -9); ctx.lineTo(15, -4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(13, 9); ctx.lineTo(15, 4); ctx.fill();
    ctx.fillStyle = '#ffd54f'; circle(16, -2.5, 1.2); circle(16, 2.5, 1.2);
    ctx.restore();
  }

  function drawVines(e) {
    const r = e.r + 6;
    ctx.strokeStyle = '#3e8e2f'; ctx.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + e.x * 0.01;
      ctx.beginPath();
      ctx.moveTo(e.x + Math.cos(a) * r * 1.4, e.y + Math.sin(a) * r * 1.4);
      ctx.quadraticCurveTo(e.x + Math.cos(a + 0.9) * r, e.y + Math.sin(a + 0.9) * r, e.x + Math.cos(a + 1.6) * r * 0.5, e.y + Math.sin(a + 1.6) * r * 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#6fcf5a';
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.5; ellipse(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 3.5, 2); }
  }

  function drawCharacters() {
    const list = [];
    for (const e of enemies) if (inView(e.x, e.y, 40)) list.push(e);
    for (const e of list) {
      if (e.rootT > 0) drawVines(e);
      const hit = e.hitT > 0, sw = e.slashT > 0 ? 1 : -1;
      if (e.kind === 'wolf') drawWolf(e);
      else if (e.kind === 'raider') drawFighter(e.x, e.y, e.angle, { body: '#2b2b33', head: '#1a1a20', band: '#8e24aa', skin: '#c9996b', weapon: 'sword', walk: e.walk, hit, swing: sw });
      else if (e.kind === 'gunner') drawFighter(e.x, e.y, e.angle, { body: '#3d3a2e', head: '#22221a', helmet: '#4a4a3a', weapon: 'rifle', skin: '#b5835a', walk: e.walk, hit });
      else if (e.kind === 'brute') drawFighter(e.x, e.y, e.angle, { body: '#4a2a1a', head: '#2e1a10', band: '#8e24aa', weapon: 'club', skin: '#9c6b45', walk: e.walk, hit, scale: 1.5, swing: sw });
      else if (e.kind === 'boss') drawFighter(e.x, e.y, e.angle, { body: '#2a0f14', head: '#1a0a0d', crown: '#ffd23f', cape: '#6a1b1b', weapon: 'sword', skin: '#8d5a3b', walk: e.walk, hit, scale: 2, swing: sw });
      if (e.hp < e.max && e.kind !== 'boss') {
        const w = e.r * 2.4;
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(e.x - w / 2, e.y - e.r - 14, w, 4);
        ctx.fillStyle = '#ff4d4d'; ctx.fillRect(e.x - w / 2, e.y - e.r - 14, w * Math.max(0, e.hp / e.max), 4);
      }
    }
    for (const a of allies) {
      if (a.inCar || !inView(a.x, a.y, 30)) continue;
      const D = ALLIES[a.key];
      ctx.globalAlpha = a.down > 0 ? 0.45 : 1;
      drawFighter(a.x, a.y, a.angle, { body: D.body, head: D.head, skin: D.skin, weapon: D.weapon, walk: a.walk, hit: a.hurtT > 0 });
      ctx.globalAlpha = 1;
      const w = 26;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(a.x - w / 2, a.y - 24, w, 3.5);
      ctx.fillStyle = a.down > 0 ? '#888' : '#66bb6a'; ctx.fillRect(a.x - w / 2, a.y - 24, w * (a.down > 0 ? 1 - a.down / 7 : a.hp / a.max), 3.5);
    }
    const p = player;
    if (!p.vehicle && state !== 'dead') {
      if (p.weapon === 'sword') { ctx.fillStyle = 'rgba(120,230,255,0.12)'; circle(p.x, p.y, 22); }
      drawFighter(p.x, p.y, p.angle, {
        body: '#8e1c2b', head: '#1e120b', hair: 'braid', skin: '#8d5a3b',
        weapon: p.weapon === 'sword' ? 'cursed' : p.weapon, walk: p.walk, hit: p.hurtT > 0.15,
        swing: p.swingT > 0 ? 1 - p.swingT / 0.25 : undefined,
      });
    }
  }

  function drawProjectiles() {
    for (const pr of projectiles) {
      if (!inView(pr.x, pr.y, 40)) continue;
      if (pr.type === 'wave') {
        const f = pr.life / pr.max;
        ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.rot);
        ctx.globalAlpha = 0.35 + f * 0.4; ctx.strokeStyle = '#6fe3ff'; ctx.lineWidth = 12;
        ctx.beginPath(); ctx.arc(-18, 0, 30, -1.05, 1.05); ctx.stroke();
        ctx.globalAlpha = 0.6 + f * 0.4; ctx.strokeStyle = '#f2ffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(-18, 0, 30, -1.0, 1.0); ctx.stroke();
        ctx.globalAlpha = 1; ctx.restore();
      } else if (pr.type === 'knife') {
        ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.rot);
        ctx.fillStyle = '#e6ebf0'; ctx.beginPath(); ctx.moveTo(-2, -2.5); ctx.lineTo(10, 0); ctx.lineTo(-2, 2.5); ctx.fill();
        ctx.fillStyle = '#5a3a22'; ctx.fillRect(-8, -2, 6, 4);
        ctx.restore();
      } else if (pr.type === 'arrow' || pr.type === 'spear') {
        const len = pr.type === 'spear' ? 22 : 14;
        ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.rot);
        ctx.strokeStyle = pr.type === 'spear' ? '#7b5a36' : '#c9a56b'; ctx.lineWidth = pr.type === 'spear' ? 2.5 : 1.8;
        ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(0, 0); ctx.stroke();
        ctx.fillStyle = '#d0d6dc'; ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(6, 0); ctx.lineTo(0, 3); ctx.fill();
        if (pr.type === 'arrow') { ctx.fillStyle = '#e53935'; ctx.fillRect(-len, -2, 4, 4); }
        ctx.restore();
      } else if (pr.type === 'orb') {
        ctx.fillStyle = 'rgba(200,40,60,0.45)'; circle(pr.x, pr.y, 8);
        ctx.fillStyle = '#ff8a80'; circle(pr.x, pr.y, 4);
      } else {
        const sp = Math.hypot(pr.vx, pr.vy), tx = (pr.vx / sp) * 12, ty = (pr.vy / sp) * 12;
        ctx.strokeStyle = pr.owner === 'e' ? '#ff6b3d' : '#ffe08a'; ctx.lineWidth = pr.owner === 'e' ? 3 : 2.5;
        ctx.beginPath(); ctx.moveTo(pr.x - tx, pr.y - ty); ctx.lineTo(pr.x, pr.y); ctx.stroke();
      }
    }
  }

  function drawEffects() {
    for (const f of effects) {
      const k = f.t / f.max;
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#7ddc6a'; ctx.lineWidth = 8 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.3 + k * 0.7), 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const q of particles) {
      if (!inView(q.x, q.y, 10)) continue;
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.fillStyle = q.color; ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawWorldMarkers() {
    if (nearVehicle && state === 'play') {
      const b = Math.sin(menuT * 6) * 4;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.moveTo(nearVehicle.x - 8, nearVehicle.y - 36 + b); ctx.lineTo(nearVehicle.x + 8, nearVehicle.y - 36 + b); ctx.lineTo(nearVehicle.x, nearVehicle.y - 26 + b); ctx.fill();
    }
    const g = goalTarget();
    if (g) {
      const pulse = 1 + Math.sin(menuT * 4) * 0.08;
      ctx.strokeStyle = 'rgba(255,210,63,0.8)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.arc(g.x, g.y, (g.r || 60) * pulse, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.textAlign = 'center'; ctx.font = 'bold 14px system-ui, sans-serif';
    for (const t of texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
  function goalTarget() {
    if (!curStep || dialog) return null;
    if (curStep.reach) return { x: curStep.reach.x, y: curStep.reach.y, r: curStep.reach.r || 70 };
    if (curStep.drive && vehicles.length) {
      let best = null, bd = Infinity;
      for (const v of vehicles) { const dd = d2(v.x, v.y, player.x, player.y); if (dd < bd) { bd = dd; best = v; } }
      return { x: best.x, y: best.y, r: 45 };
    }
    return null;
  }

  function drawLighting() {
    if (L.night) {
      const g = ctx.createRadialGradient(player.x, player.y, 90, player.x, player.y, 520);
      g.addColorStop(0, 'rgba(5,8,25,0.15)'); g.addColorStop(1, 'rgba(5,8,25,0.72)');
      ctx.fillStyle = g; ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
      ctx.globalCompositeOperation = 'lighter';
      for (const h of huts) {
        if (!h.burning || !inView(h.x, h.y, 160)) continue;
        const f = 0.8 + Math.sin(menuT * 11 + h.flick) * 0.15;
        const fg = ctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, 150 * f);
        fg.addColorStop(0, 'rgba(255,120,30,0.38)'); fg.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = fg; ctx.fillRect(h.x - 160, h.y - 160, 320, 320);
      }
      for (const pr of projectiles) if (pr.type === 'wave') {
        const fg = ctx.createRadialGradient(pr.x, pr.y, 5, pr.x, pr.y, 90);
        fg.addColorStop(0, 'rgba(120,230,255,0.4)'); fg.addColorStop(1, 'rgba(120,230,255,0)');
        ctx.fillStyle = fg; ctx.fillRect(pr.x - 90, pr.y - 90, 180, 180);
      }
      ctx.globalCompositeOperation = 'source-over';
    } else if (L.dusk) {
      ctx.fillStyle = 'rgba(255,110,40,0.13)'; ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
      ctx.fillStyle = 'rgba(40,10,40,0.12)'; ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    }
  }

  // ======================= RENDER: HUD & CONTROLS =======================
  const JOY_R = 56;
  const joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  const btn = { attack: { x: 0, y: 0, r: 44 }, sw: { x: 0, y: 0, r: 28 }, roots: { x: 0, y: 0, r: 30 }, enter: { x: 0, y: 0, r: 30 }, pause: { x: 0, y: 0, r: 15 }, mute: { x: 0, y: 0, r: 15 } };
  let attackPtr = -1;
  const isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;

  function layoutControls() {
    const s = clamp(W / 400, 0.85, 1.2);
    btn.attack.r = 44 * s; btn.attack.x = W - 24 - btn.attack.r; btn.attack.y = H - 44 - btn.attack.r;
    btn.sw.r = 28 * s; btn.sw.x = btn.attack.x - btn.attack.r - btn.sw.r - 14; btn.sw.y = H - 34 - btn.sw.r;
    btn.roots.r = 30 * s; btn.roots.x = btn.sw.x - 6; btn.roots.y = btn.sw.y - btn.sw.r - btn.roots.r - 16;
    btn.enter.r = 30 * s; btn.enter.x = btn.attack.x - 4; btn.enter.y = btn.attack.y - btn.attack.r - btn.enter.r - 18;
    btn.pause.x = W - 28; btn.mute.x = W - 64;
  }
  const hitBtn = (b, p) => d2(b.x, b.y, p.x, p.y) < (b.r + 8) * (b.r + 8);

  function drawButton(b, label, color, pressed, sub) {
    ctx.globalAlpha = pressed ? 0.95 : 0.72;
    ctx.fillStyle = color; circle(b.x, b.y, b.r);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(b.r * (label.length > 5 ? 0.3 : 0.36))}px system-ui, sans-serif`;
    ctx.fillText(label, b.x, b.y - (sub ? b.r * 0.12 : 0));
    if (sub) { ctx.font = `600 ${Math.round(b.r * 0.26)}px system-ui, sans-serif`; ctx.fillText(sub, b.x, b.y + b.r * 0.3); }
    ctx.textBaseline = 'alphabetic';
  }

  function drawHUD() {
    const p = player;
    const panelH = 62 + allies.length * 13;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(10, 10, 176, panelH, 10); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('AMARA', 20, 29);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; rr(66, 20, 108, 11, 5); ctx.fill();
    const hpf = p.hp / PLAYER_HP;
    ctx.fillStyle = hpf > 0.5 ? '#4cd964' : hpf > 0.25 ? '#ffcc00' : '#ff3b30'; rr(66, 20, Math.max(4, 108 * hpf), 11, 5); ctx.fill();
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = p.weapon === 'sword' ? '#9ff3ff' : '#fff'; ctx.fillText(WEAPONS[p.weapon].label, 20, 50);
    if (p.weapons.includes('gun')) { ctx.fillStyle = '#ffd36b'; ctx.textAlign = 'right'; ctx.fillText(`AMMO ${p.ammo}`, 176, 50); ctx.textAlign = 'left'; }
    ctx.fillStyle = '#ff8a80'; ctx.fillText(`KILLS ${kills}`, 20, 65);
    if (p.vehicle) { ctx.fillStyle = '#9cd3ff'; ctx.textAlign = 'right'; ctx.fillText(`${Math.round(Math.abs(p.vehicle.speed) / 4)} km/h`, 176, 65); ctx.textAlign = 'left'; }
    allies.forEach((a, i) => {
      const y = 78 + i * 13;
      ctx.fillStyle = DATA.characters[a.key].color; ctx.font = '700 10px system-ui, sans-serif'; ctx.fillText(ALLIES[a.key].name.toUpperCase(), 20, y);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(66, y - 7, 108, 6);
      ctx.fillStyle = a.down > 0 ? '#888' : '#66bb6a'; ctx.fillRect(66, y - 7, 108 * (a.down > 0 ? 1 - a.down / 7 : a.hp / a.max), 6);
    });

    // minimap
    const mx = W - MM_W - 10, my = 44, s = MM_W / LW;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(mx - 3, my - 3, MM_W + 6, MM_H + 6, 6); ctx.fill();
    ctx.drawImage(mmCanvas, mx, my, MM_W, MM_H);
    const g = goalTarget();
    if (g) { ctx.fillStyle = '#ffd23f'; ctx.globalAlpha = 0.6 + Math.sin(menuT * 6) * 0.4; circle(mx + g.x * s, my + g.y * s, 3.5); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#fff'; for (const v of vehicles) if (v !== p.vehicle) ctx.fillRect(mx + v.x * s - 1.5, my + v.y * s - 1.5, 3, 3);
    ctx.fillStyle = '#ff3b30'; for (const e of enemies) ctx.fillRect(mx + e.x * s - 1, my + e.y * s - 1, 2.5, 2.5);
    ctx.fillStyle = '#66bb6a'; for (const a of allies) if (!a.inCar) ctx.fillRect(mx + a.x * s - 1, my + a.y * s - 1, 2.5, 2.5);
    ctx.fillStyle = '#ffffff'; circle(mx + p.x * s, my + p.y * s, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    ctx.strokeRect(mx + (cam.x - W / 2 / cam.zoom) * s, my + (cam.y - H / 2 / cam.zoom) * s, (W / cam.zoom) * s, (H / cam.zoom) * s);

    // pause & sound
    btn.pause.y = btn.mute.y = 24;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; circle(btn.pause.x, btn.pause.y, 15); circle(btn.mute.x, btn.mute.y, 15);
    ctx.fillStyle = '#fff'; ctx.fillRect(btn.pause.x - 5, btn.pause.y - 6, 3.5, 12); ctx.fillRect(btn.pause.x + 1.5, btn.pause.y - 6, 3.5, 12);
    ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('♪', btn.mute.x, btn.mute.y + 1); ctx.textBaseline = 'alphabetic';
    if (muted) { ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(btn.mute.x - 9, btn.mute.y - 9); ctx.lineTo(btn.mute.x + 9, btn.mute.y + 9); ctx.stroke(); }

    // objective
    let ty = Math.max(panelH + 20, my + MM_H + 10) + 4;
    if (goalText) {
      let txt = goalText;
      if (curStep && curStep.clear) txt += `  (${enemiesLeft()} left)`;
      ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      const tw = Math.min(W - 20, ctx.measureText(txt).width + 40);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(W / 2 - tw / 2, ty, tw, 28, 14); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(W / 2 - tw / 2 + 14, ty + 14, 4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(txt, W / 2 + 6, ty + 19);
      ty += 34;
    }
    // boss bar
    if (bossRef) {
      const bw = W - 60;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(30, ty, bw, 26, 8); ctx.fill();
      ctx.fillStyle = '#b71c1c'; rr(34, ty + 13, (bw - 8) * Math.max(0, bossRef.hp / bossRef.max), 9, 4); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '800 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('THE WARDEN', W / 2, ty + 10);
      ty += 32;
    }
    // toast
    if (toast.t > 0) {
      ctx.globalAlpha = Math.min(1, toast.t * 2);
      ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      const lines = wrapText(toast.text, W - 70);
      const th = lines.length * 18 + 14, tw = Math.min(W - 40, Math.max(...lines.map(l => ctx.measureText(l).width)) + 28);
      ctx.fillStyle = 'rgba(10,25,35,0.8)'; rr(W / 2 - tw / 2, ty, tw, th, 12); ctx.fill();
      ctx.fillStyle = '#e0f7fa'; lines.forEach((l, i) => ctx.fillText(l, W / 2, ty + 21 + i * 18));
      ctx.globalAlpha = 1;
    }
    // arrow toward goal
    if (g && !dialog) {
      const sx = (g.x - cam.x) * cam.zoom + W / 2, sy = (g.y - cam.y) * cam.zoom + H / 2;
      if (sx < 20 || sx > W - 20 || sy < 20 || sy > H - 20) {
        const px = (p.x - cam.x) * cam.zoom + W / 2, py = (p.y - cam.y) * cam.zoom + H / 2;
        const a = Math.atan2(sy - py, sx - px);
        ctx.save(); ctx.translate(px + Math.cos(a) * 62, py + Math.sin(a) * 62); ctx.rotate(a);
        ctx.fillStyle = 'rgba(255,210,63,0.9)'; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-6, -9); ctx.lineTo(-2, 0); ctx.lineTo(-6, 9); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawControls() {
    if (dialog) return;
    if (joy.active) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; circle(joy.ox, joy.oy, JOY_R);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(joy.ox, joy.oy, JOY_R, 0, TAU); ctx.stroke();
      let dx = joy.x - joy.ox, dy = joy.y - joy.oy; const m = Math.hypot(dx, dy);
      if (m > JOY_R) { dx = (dx / m) * JOY_R; dy = (dy / m) * JOY_R; }
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; circle(joy.ox + dx, joy.oy + dy, 24);
    } else if (isTouch) {
      const gx = 30 + JOY_R, gy = H - 50 - JOY_R;
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; circle(gx, gy, JOY_R);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; circle(gx, gy, 22);
    }
    const p = player, Wp = WEAPONS[p.weapon];
    const atkColor = p.weapon === 'sword' ? '#0277bd' : p.weapon === 'gun' ? '#d84315' : '#b71c1c';
    drawButton(btn.attack, Wp.button, atkColor, attackPtr >= 0, p.weapon === 'gun' ? String(p.ammo) : null);
    if (p.weapons.length > 1) {
      const i = p.weapons.indexOf(p.weapon), next = p.weapons[(i + 1) % p.weapons.length];
      drawButton(btn.sw, next === 'sword' ? 'SWORD' : WEAPONS[next].label, '#37474f', false, 'switch');
    }
    if (p.roots) {
      const ready = p.rootsCd <= 0;
      drawButton(btn.roots, 'ROOTS', ready ? '#2e7d32' : '#33402f', false, ready ? null : Math.ceil(p.rootsCd) + 's');
      if (!ready) {
        ctx.strokeStyle = '#7ddc6a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(btn.roots.x, btn.roots.y, btn.roots.r + 3, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.rootsCd / ROOTS.cooldown)); ctx.stroke();
      }
    }
    if (p.vehicle || nearVehicle) {
      const pulse = p.vehicle ? 0 : Math.sin(menuT * 6) * 2;
      drawButton({ x: btn.enter.x, y: btn.enter.y, r: btn.enter.r + pulse }, p.vehicle ? 'EXIT' : 'ENTER', '#f9a825', false);
    }
  }

  function drawDialog() {
    const line = dialog.lines[dialog.i], who = DATA.characters[line[0]] || { name: line[0], color: '#fff' };
    ctx.font = '500 16px system-ui, sans-serif';
    const lines = wrapText(line[1], W - 64);
    const h = 64 + lines.length * 22, y = H - h - 30;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(12,14,22,0.92)'; rr(14, y, W - 28, h, 14); ctx.fill();
    ctx.strokeStyle = who.color; ctx.lineWidth = 2; rr(14, y, W - 28, h, 14); ctx.stroke();
    ctx.fillStyle = who.color; circle(42, y, 18);
    ctx.fillStyle = '#111'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(who.name[0] === 'T' && who.name.length > 6 ? 'W' : who.name[0], 42, y + 6);
    ctx.textAlign = 'left'; ctx.fillStyle = who.color; ctx.font = '800 15px system-ui, sans-serif'; ctx.fillText(who.name, 68, y + 22);
    ctx.fillStyle = '#f1f1f1'; ctx.font = '500 16px system-ui, sans-serif';
    const shown = Math.floor(dialog.t * 60);
    let used = 0;
    lines.forEach((l, i) => { const part = l.slice(0, Math.max(0, shown - used)); used += l.length; ctx.fillText(part, 32, y + 48 + i * 22); });
    ctx.globalAlpha = 0.5 + Math.sin(menuT * 5) * 0.5; ctx.fillStyle = who.color; ctx.textAlign = 'right'; ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('TAP ▸', W - 30, y + h - 12); ctx.globalAlpha = 1;
  }

  // ---------- full-screen overlays ----------
  function uiButton(x, y, w, h, label, fn, color = '#b71c1c', disabled = false) {
    ctx.fillStyle = disabled ? 'rgba(255,255,255,0.08)' : color; rr(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = disabled ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; rr(x, y, w, h, 12); ctx.stroke();
    ctx.fillStyle = disabled ? 'rgba(255,255,255,0.35)' : '#fff'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 6);
    if (!disabled) uiButtons.push({ x, y, w, h, fn });
  }

  function drawSwordEmblem(cx, cy, size, rot) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 1.3);
    g.addColorStop(0, 'rgba(120,230,255,0.45)'); g.addColorStop(1, 'rgba(120,230,255,0)');
    ctx.fillStyle = g; circle(0, 0, size * 1.3);
    ctx.fillStyle = '#eaffff'; ctx.beginPath(); ctx.moveTo(-4, -size * 0.25); ctx.lineTo(0, -size); ctx.lineTo(4, -size * 0.25); ctx.lineTo(4, size * 0.35); ctx.lineTo(-4, size * 0.35); ctx.fill();
    ctx.fillStyle = '#c9a227'; ctx.fillRect(-size * 0.28, size * 0.33, size * 0.56, 6);
    ctx.fillStyle = '#3b2416'; ctx.fillRect(-3, size * 0.4, 6, size * 0.32);
    ctx.fillStyle = '#c9a227'; circle(0, size * 0.76, 5);
    ctx.restore();
  }

  function drawEmbers() {
    for (let i = 0; i < 40; i++) {
      const x = ((i * 97.3 + menuT * (8 + (i % 5) * 4)) % (W + 40)) - 20;
      const y = H - (((i * 61.7 + menuT * (25 + (i % 7) * 6)) % (H + 40)) - 20);
      ctx.globalAlpha = 0.25 + (i % 4) * 0.15; ctx.fillStyle = i % 3 ? '#ff8f3a' : '#ffd36b';
      ctx.fillRect(x, y, 2 + (i % 3), 2 + (i % 3));
    }
    ctx.globalAlpha = 1;
  }

  function drawMenu() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0d0710'); g.addColorStop(0.6, '#1d0b10'); g.addColorStop(1, '#3a120c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawEmbers();
    drawSwordEmblem(W / 2, H * 0.27, Math.min(110, H * 0.13), Math.sin(menuT) * 0.05);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '700 15px system-ui, sans-serif'; ctx.fillText('THE', W / 2, H * 0.46);
    ctx.fillStyle = '#f2f2f2'; ctx.font = `900 ${Math.round(Math.min(64, W * 0.16))}px Georgia, "Times New Roman", serif`;
    ctx.fillText('CURSED', W / 2, H * 0.46 + Math.min(62, W * 0.155));
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '500 14px system-ui, sans-serif';
    ctx.fillText('One sword. One promise. One long road.', W / 2, H * 0.58);
    const bw = Math.min(260, W - 60), bx = W / 2 - bw / 2;
    const cont = unlocked > 1;
    uiButton(bx, H * 0.66, bw, 52, cont ? `CONTINUE: LEVEL ${unlocked}` : 'NEW GAME', () => playFrom(cont ? unlocked - 1 : 0));
    uiButton(bx, H * 0.66 + 64, bw, 46, 'CHOOSE LEVEL', () => { state = 'levels'; }, '#37474f');
    if (cont) uiButton(bx, H * 0.66 + 122, bw, 42, 'START FROM THE BEGINNING', () => playFrom(0), 'rgba(255,255,255,0.12)');
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '500 11px system-ui, sans-serif';
    ctx.fillText(isTouch ? 'Hold your phone upright' : 'WASD move · Space attack · Q switch · R roots · E car', W / 2, H - 20);
  }

  function drawLevels() {
    ctx.fillStyle = '#120a0e'; ctx.fillRect(0, 0, W, H);
    drawEmbers();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 28px Georgia, serif'; ctx.fillText('Chapter 1', W / 2, 70);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '500 13px system-ui, sans-serif'; ctx.fillText('The road to Ngome', W / 2, 94);
    const bw = Math.min(300, W - 40), bx = W / 2 - bw / 2;
    LEVELS.forEach((lv, i) => {
      const locked = i + 1 > unlocked;
      uiButton(bx, 120 + i * 66, bw, 54, locked ? `🔒  Level ${i + 1}` : `${i + 1}.  ${lv.name}`, () => playFrom(i), i + 1 === unlocked ? '#b71c1c' : '#2e3a40', locked);
    });
    uiButton(bx, 120 + LEVELS.length * 66 + 12, bw, 44, 'BACK', () => { state = 'menu'; }, 'rgba(255,255,255,0.12)');
  }

  function drawStory() {
    const page = story.pages[story.i];
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b0a12'); g.addColorStop(1, '#2a100c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawEmbers();
    const a = Math.min(1, stateT * 2.5);
    ctx.globalAlpha = a;
    drawSwordEmblem(W / 2, H * 0.24, 60, 0);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcc80'; ctx.font = `800 ${Math.round(Math.min(26, W * 0.065))}px Georgia, serif`;
    ctx.fillText(page.title || '', W / 2, H * 0.42);
    ctx.fillStyle = '#eee'; ctx.font = '500 18px Georgia, serif';
    const lines = wrapText(page.text, W - 60);
    lines.forEach((l, i) => ctx.fillText(l, W / 2, H * 0.42 + 44 + i * 28));
    ctx.globalAlpha = 1;
    for (let i = 0; i < story.pages.length; i++) { ctx.fillStyle = i === story.i ? '#ffcc80' : 'rgba(255,255,255,0.25)'; circle(W / 2 + (i - (story.pages.length - 1) / 2) * 16, H - 70, 4); }
    ctx.globalAlpha = 0.5 + Math.sin(menuT * 4) * 0.4; ctx.fillStyle = '#fff'; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(isTouch ? 'TAP TO CONTINUE' : 'CLICK OR PRESS SPACE', W / 2, H - 38); ctx.globalAlpha = 1;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5,8,12,0.75)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 30px Georgia, serif'; ctx.fillText('Paused', W / 2, H * 0.3);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '500 14px system-ui, sans-serif'; ctx.fillText(`Level ${levelIndex + 1}: ${L.name}`, W / 2, H * 0.3 + 28);
    const bw = Math.min(260, W - 60), bx = W / 2 - bw / 2;
    uiButton(bx, H * 0.42, bw, 52, 'RESUME', () => { state = 'play'; });
    uiButton(bx, H * 0.42 + 64, bw, 46, 'RESTART LEVEL', () => beginLevel(levelIndex), '#37474f');
    uiButton(bx, H * 0.42 + 122, bw, 46, 'MAIN MENU', () => { state = 'menu'; }, 'rgba(255,255,255,0.12)');
  }

  function drawComplete() {
    ctx.fillStyle = `rgba(5,10,8,${Math.min(0.8, stateT)})`; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcc80'; ctx.font = '700 15px system-ui, sans-serif'; ctx.fillText(`LEVEL ${levelIndex + 1} COMPLETE`, W / 2, H * 0.34);
    ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.round(Math.min(32, W * 0.08))}px Georgia, serif`; ctx.fillText(L.name, W / 2, H * 0.34 + 40);
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '600 16px system-ui, sans-serif';
    const m = Math.floor(levelTime / 60), s = Math.floor(levelTime % 60);
    ctx.fillText(`Enemies defeated: ${kills}`, W / 2, H * 0.5);
    ctx.fillText(`Time: ${m}:${String(s).padStart(2, '0')}`, W / 2, H * 0.5 + 26);
    if (stateT > 0.8) {
      ctx.globalAlpha = 0.6 + Math.sin(menuT * 4) * 0.4; ctx.fillStyle = '#ffd23f'; ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillText(isTouch ? 'TAP TO CONTINUE' : 'CLICK OR PRESS SPACE', W / 2, H * 0.7); ctx.globalAlpha = 1;
    }
  }

  function drawDead() {
    ctx.fillStyle = `rgba(40,0,0,${Math.min(0.78, stateT)})`; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.round(Math.min(34, W * 0.085))}px Georgia, serif`;
    ctx.fillText('Amara has fallen', W / 2, H * 0.38);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillText('The sword must reach Ngome.', W / 2, H * 0.38 + 30);
    if (stateT > 0.8) {
      const bw = Math.min(260, W - 60), bx = W / 2 - bw / 2;
      uiButton(bx, H * 0.52, bw, 52, 'TRY AGAIN', () => beginLevel(levelIndex));
      uiButton(bx, H * 0.52 + 64, bw, 46, 'MAIN MENU', () => { state = 'menu'; }, 'rgba(255,255,255,0.12)');
    }
  }

  function renderWorld() {
    const z = cam.zoom, sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    view.x0 = cam.x - W / 2 / z - 20; view.x1 = cam.x + W / 2 / z + 20;
    view.y0 = cam.y - H / 2 / z - 20; view.y1 = cam.y + H / 2 / z + 20;
    ctx.save();
    ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y);
    drawGround(); drawRoads(); drawWater(); drawStumps(); drawObstacleShadows(); drawPickups(); drawRects(); drawHuts();
    for (const v of vehicles) drawVehicle(v);
    drawCharacters(); drawProjectiles(); drawEffects(); drawTreeCanopies(); drawLighting(); drawWorldMarkers();
    ctx.restore();
    if (player.hurtT > 0) {
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.7);
      g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,0,0,${player.hurtT * 1.6})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }

  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    uiButtons = [];
    ctx.fillStyle = '#0b0f14'; ctx.fillRect(0, 0, W, H);
    if (state === 'menu') { drawMenu(); return; }
    if (state === 'levels') { drawLevels(); return; }
    if (state === 'story') { drawStory(); return; }
    renderWorld();
    if (state === 'play') { drawHUD(); drawControls(); if (dialog) drawDialog(); }
    else if (state === 'paused') { drawHUD(); drawPaused(); }
    else if (state === 'complete') drawComplete();
    else if (state === 'dead') { drawHUD(); drawDead(); }
  }

  // ======================= INPUT =======================
  const keys = {};
  function readInput() {
    let x = 0, y = 0;
    if (joy.active) {
      let dx = (joy.x - joy.ox) / JOY_R, dy = (joy.y - joy.oy) / JOY_R; const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      if (m > 0.15) { x = dx; y = dy; }
    } else {
      if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyD || keys.ArrowRight) x += 1;
      if (keys.KeyW || keys.ArrowUp) y -= 1; if (keys.KeyS || keys.ArrowDown) y += 1;
      const m = Math.hypot(x, y); if (m > 0) { x /= m; y /= m; }
    }
    input.x = x; input.y = y;
    input.attack = attackPtr >= 0 || !!keys.Space || !!keys.KeyJ;
  }

  function toggleMute() { muted = !muted; store('cursed_muted', muted ? '1' : '0'); if (!muted) sfx('click'); }

  function overlayTap(p) {
    for (const b of uiButtons) if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) { sfx('click'); b.fn(); return; }
    if (state === 'story') advanceStory();
    else if (state === 'complete' && stateT > 0.8) afterComplete();
  }

  function pointerPos(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); ensureAudio();
    const p = pointerPos(e);
    if (state !== 'play') { overlayTap(p); return; }
    if (dialog) { advanceDialog(); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    if (hitBtn(btn.pause, p)) { state = 'paused'; joy.active = false; attackPtr = -1; return; }
    if (hitBtn(btn.mute, p)) { toggleMute(); return; }
    if (hitBtn(btn.attack, p)) { attackPtr = e.pointerId; return; }
    if (player.weapons.length > 1 && hitBtn(btn.sw, p)) { switchWeapon(); return; }
    if (player.roots && hitBtn(btn.roots, p)) { useRoots(); return; }
    if ((player.vehicle || nearVehicle) && hitBtn(btn.enter, p)) { toggleVehicle(); return; }
    if (!joy.active && p.x < W * 0.6) { joy.active = true; joy.id = e.pointerId; joy.ox = p.x; joy.oy = p.y; joy.x = p.x; joy.y = p.y; }
  });
  canvas.addEventListener('pointermove', e => { if (joy.active && e.pointerId === joy.id) { const p = pointerPos(e); joy.x = p.x; joy.y = p.y; } });
  function endPointer(e) { if (joy.active && e.pointerId === joy.id) joy.active = false; if (e.pointerId === attackPtr) attackPtr = -1; }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    ensureAudio();
    if (e.repeat) return;
    const adv = e.code === 'Space' || e.code === 'Enter';
    if (state === 'story' && adv) { advanceStory(); return; }
    if (state === 'complete' && adv && stateT > 0.8) { afterComplete(); return; }
    if (state === 'dead' && adv && stateT > 0.8) { beginLevel(levelIndex); return; }
    if (state === 'menu' && adv) { playFrom(unlocked > 1 ? unlocked - 1 : 0); return; }
    if (state === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) { state = 'play'; return; }
    if (state !== 'play') return;
    if (dialog) { if (adv) advanceDialog(); return; }
    if (e.code === 'KeyQ' || e.code === 'KeyK') switchWeapon();
    if (e.code === 'KeyR' || e.code === 'KeyL') useRoots();
    if (e.code === 'KeyE' || e.code === 'KeyF') toggleVehicle();
    if (e.code === 'KeyM') toggleMute();
    if (e.code === 'Escape' || e.code === 'KeyP') state = 'paused';
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.active = false; attackPtr = -1; if (state === 'play') state = 'paused'; });

  // ======================= MAIN LOOP =======================
  resize();
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.05) dt = 0.05;
    menuT += dt; stateT += dt;
    if (state === 'play') {
      if (dialog) { dialog.t += dt; updateEffects(dt); }
      else update(dt);
    } else if (state === 'dead' || state === 'complete') updateEffects(dt);
    if (player) updateCamera(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // hooks for automated testing in the browser console
  window.__game = {
    get state() { return state; }, get player() { return player; }, get enemies() { return enemies; }, get allies() { return allies; },
    get step() { return stepIndex; }, get dialog() { return dialog; }, get goal() { return goalText; },
    beginLevel, playFrom, advanceDialog, advanceStory, useRoots, toggleVehicle, switchWeapon, afterComplete,
    get trees() { return trees; }, get bossRef() { return bossRef; },
  };
})();
