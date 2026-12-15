/*
 * THE CURSED — cartoon action game, played upright on a phone.
 * Plain JavaScript + HTML5 canvas. Story and levels live in levels.js, Google save in cloud.js.
 *
 * Sections: CONFIG · HELPERS · PROFILE & SAVE · MAP · AUDIO · STATE · STORY FLOW · UPDATE ·
 *           DRAWING (people, world) · HUD · SCREENS · INPUT · PROFILE PANEL · MAIN LOOP
 */
(() => {
  'use strict';
  const DATA = window.CURSED;
  const LEVELS = DATA.levels;
  const Cloud = window.CursedCloud || { enabled: false, signedIn: false, status: '', onChange() {}, save() {}, load() { return null; }, signIn() { return false; }, signOut() {}, wantsAutoSignIn() { return false; } };

  // ======================= CONFIG =======================
  const PLAYER_SPEED = 190;
  const MAX_AMMO = 240;

  const DIFFICULTY = {
    easy:   { label: 'Easy',   hp: 160, dmg: 0.6, ehp: 0.8, stam: 0.7 },
    normal: { label: 'Normal', hp: 120, dmg: 1.0, ehp: 1.0, stam: 1.0 },
    hard:   { label: 'Hard',   hp: 100, dmg: 1.45, ehp: 1.3, stam: 1.35 },
  };

  const WEAPONS = {
    knife: { label: 'KNIFE', rate: 0.32, speed: 620, damage: 30, life: 0.7, range: 400 },
    sword: { label: 'CURSED SWORD', rate: 0.42, speed: 760, damage: 60, life: 0.5, range: 360 },
    gun:   { label: 'PISTOL', rate: 0.16, speed: 960, damage: 16, life: 0.55, range: 460 },
  };
  // The sword is the strongest weapon, so it tires her out
  // The sword is the strongest weapon: in a fight she can hold it for about 5 seconds, then she must get her strength back
  const STAMINA = { max: 100, drain: 20, regen: 14, delay: 0.4 };
  const ROOTS = { cooldown: 9, radius: 200, hold: 3.2, dps: 12 };

  const ENEMY = {
    raider: { hp: 40, speed: 145, r: 12, melee: 12, rate: 0.85 },
    gunner: { hp: 45, speed: 110, r: 12, shoot: 8, rate: 1.6 },
    wolf:   { hp: 26, speed: 210, r: 12, melee: 8, rate: 0.6 },
    brute:  { hp: 240, speed: 92, r: 17, melee: 24, rate: 1.3 },
    boss:   { hp: 1200, speed: 100, r: 22, melee: 28, rate: 1.2 },
  };
  const RAIDER_CAR = { hp: 170, ram: 22, shoot: 9, rate: 1.5 };
  const PLAYER_CAR_HP = 240;

  const ALLIES = {
    poppy:  { name: 'Poppy', weapon: 'bow', hp: 120, rate: 0.8, damage: 16, speed: 660, proj: 'arrow' },
    callum: { name: 'Callum', weapon: 'spear', hp: 160, rate: 1.05, damage: 32, speed: 580, proj: 'spear' },
  };

  const VEHICLES = {
    car:    { maxSpeed: 430, accel: 430, turn: 2.7, offroad: 0.45, w: 58, h: 30 },
    jeep:   { maxSpeed: 360, accel: 410, turn: 2.5, offroad: 0.9,  w: 56, h: 34 },
    raider: { maxSpeed: 330, accel: 380, turn: 2.4, offroad: 0.6,  w: 56, h: 30 },
  };

  const GROUNDS = {
    village: ['#6f8a3c', ['#7c9a45', '#5f7a33', '#8a9050', '#6a7a38']],
    forest:  ['#2f5a28', ['#24491f', '#3a6a30', '#4a6a2a', '#5a5a2a']],
    grass:   ['#58953f', ['#64a549', '#4b8536', '#74b454']],
    moor:    ['#7c8a4a', ['#8d9a5a', '#6a7a3d', '#8a6a8a', '#9a7aa0']],
    stone:   ['#8a8278', ['#968e84', '#7a736a', '#a39a8e']],
  };

  // character looks (the heroine's come from the profile)
  const SKINS = ['#f6d3b8', '#e8b48f', '#c68642', '#8d5524', '#5c3a21'];
  const HAIRS = ['#2b1a10', '#6b3e1f', '#c4692a', '#e3c16f', '#1c1c1c', '#8a2be2'];
  const OUTFITS = ['#b3243a', '#1f5fa8', '#2e7d32', '#6a1b9a', '#37474f', '#d17a00'];
  const OUT = '#1d1418';

  const LOOKS = {
    poppy:  { skin: '#f3cdb0', hair: '#c4692a', hairStyle: 'bob', top: '#3f8f3a', bottom: '#5a4330', shoes: '#3a2414', blush: true, dress: true },
    callum: { skin: '#e3b08a', hair: '#3a2414', hairStyle: 'short', top: '#1f4e8c', bottom: '#2f2f2f', shoes: '#2a1a14', scale: 1.06 },
    mum:    { skin: '#efc7a8', hair: '#6b3e1f', hairStyle: 'long', top: '#8d6e63', bottom: '#4e342e', shoes: '#2a1a14', dress: true, blush: true },
    dad:    { skin: '#e3b08a', hair: '#4a3020', hairStyle: 'short', top: '#5d4037', bottom: '#33302c', shoes: '#2a1a14', beard: true },
    warden: { skin: '#cf9e7c', hair: '#1c1c1c', hairStyle: 'helm', top: '#2a0f14', bottom: '#1a1a1a', shoes: '#111', cape: '#7a1b1b', beard: true },
    bandit: { skin: '#d9a37a', hair: '#1c1c1c', hairStyle: 'tricorn', top: '#3d3a2e', bottom: '#2a2a2a', shoes: '#111' },
    raider: { skin: '#d9a37a', hair: '#26262e', hairStyle: 'hood', top: '#24242c', bottom: '#2a2a2a', shoes: '#111', mask: '#6a1f7a' },
    gunner: { skin: '#d0a07a', hair: '#1c1c1c', hairStyle: 'tricorn', top: '#3d3a2e', bottom: '#2a2a2a', shoes: '#111', coat: true },
    brute:  { skin: '#c48c66', hair: '#1c1c1c', hairStyle: 'bald', top: '#4a2a1a', bottom: '#2a2018', shoes: '#111', beard: true },
  };

  // Characters bought with coins. She keeps her name and skin tone.
  const CHARACTERS = [
    { id: 'village', name: 'Village Girl', price: 0, perk: 'Your own colours', look: null },
    { id: 'knight', name: 'Knight of Avalon', price: 300, perk: '+30 health', hp: 30, look: { hairStyle: 'helm', top: '#aab4c0', cape: '#b3243a', bottom: '#5f6670', shoes: '#3a3a3a' } },
    { id: 'ranger', name: 'Sherwood Ranger', price: 450, perk: 'Runs 15% faster', speed: 1.15, look: { hairStyle: 'hood', hair: '#2e6b2e', top: '#3f7a32', cape: '#2e5a24', bottom: '#5a4330', shoes: '#3a2414' } },
    { id: 'shadow', name: 'Shadow Assassin', price: 600, perk: 'Sword tires her 30% less', stam: 0.7, look: { hairStyle: 'hood', hair: '#1c1c22', top: '#22222a', mask: '#c62828', bottom: '#1a1a1a', shoes: '#111111' } },
    { id: 'duchess', name: 'The Duchess', price: 800, perk: '50% more coins', coin: 1.5, look: { hairStyle: 'long', top: '#6a1b9a', cape: '#4a148c', crown: '#ffd23f', bottom: '#3b2f2a', shoes: '#2a1a14', blush: true } },
    { id: 'highland', name: 'Highland Warrior', price: 1000, perk: 'Sword hits 25% harder', sword: 1.25, look: { hairStyle: 'long', hair: '#b5481e', top: '#1b5e20', tartan: true, bottom: '#8e1c2b', shoes: '#2a1a14', blush: true } },
  ];
  const COIN_BONUS = { easy: 1, normal: 1.3, hard: 1.7 };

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
  const mainCtx = canvas.getContext('2d');
  let ctx = mainCtx;
  let W = 360, H = 640, DPR = 1;

  function resize() {
    const r = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(200, r.width); H = Math.max(300, r.height);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));

  function rrp(x, y, w, h, r) {
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); rrp(x, y, w, h, r); }
  function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function ellipse(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }
  // filled shape with cartoon outline
  function shape(path, fill) { ctx.beginPath(); path(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); }
  function wrapText(text, maxW) {
    const words = text.split(' '), lines = []; let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  // ======================= PROFILE & SAVE =======================
  let profile = null;            // { name, skin, hair, outfit }
  let settings = { difficulty: 'normal', autoFire: true, vibrate: true, quality: 'high', unlockAll: false };
  let progress = { ch1Done: false, ch2Done: false, tutorialSeen: false, coachDone: false, runnerTutorial: false };
  let unlocked = 1, coins = 0, owned = ['village'], charId = 'village';
  (function loadLocal() {
    try {
      const s = JSON.parse(store('cursed_save') || 'null');
      if (s) { profile = s.profile || null; settings = Object.assign(settings, s.settings || {}); progress = Object.assign(progress, s.progress || {}); unlocked = clamp(+s.unlocked || 1, 1, LEVELS.length); coins = Math.max(0, +s.coins || 0); owned = Array.isArray(s.owned) && s.owned.length ? s.owned : ['village']; charId = owned.includes(s.charId) ? s.charId : 'village'; }
    } catch (e) { /* fresh start */ }
  })();
  const DIFF = () => DIFFICULTY[settings.difficulty] || DIFFICULTY.normal;
  const heroName = () => 'Nimue';
  const sub = s => String(s).replace(/\{name\}/g, heroName());
  function lookFor(c, prof) {
    const p = prof || profile || {};
    const base = { skin: p.skin || SKINS[1], hair: p.hair || HAIRS[1], hairStyle: 'long', top: p.outfit || OUTFITS[0], bottom: '#3b2f2a', shoes: '#2a1a14', blush: true, dress: true };
    return c && c.look ? Object.assign({}, base, { dress: false }, c.look) : base;
  }
  function heroChar() { return CHARACTERS.find(c => c.id === charId) || CHARACTERS[0]; }
  function heroLook() { return lookFor(heroChar()); }
  function saveData() { return { profile, settings, progress, unlocked, coins, owned, charId, updated: Date.now() }; }
  function saveProgress() {
    store('cursed_save', JSON.stringify(saveData()));
    if (Cloud.signedIn) Cloud.save(saveData());
  }
  async function mergeCloud() {
    const data = await Cloud.load();
    if (data) {
      if (+data.unlocked > unlocked) unlocked = clamp(+data.unlocked, 1, LEVELS.length);
      if (+data.coins > coins) coins = +data.coins;
      if (data.progress) { progress.ch1Done = progress.ch1Done || !!data.progress.ch1Done; progress.ch2Done = progress.ch2Done || !!data.progress.ch2Done; }
      if (Array.isArray(data.owned)) for (const id of data.owned) if (!owned.includes(id)) owned.push(id);
      if (data.profile && data.profile.name && !profile) profile = data.profile;
      if (data.settings && !store('cursed_save')) settings = Object.assign(settings, data.settings);
    }
    saveProgress();
    syncPanel();
  }

  // ======================= MAP =======================
  const CELL = 160;
  let L = LEVELS[0], LW = 1000, LH = 1000;
  let trees = [], rects = [], rivers = [], bridges = [], roads = [], stumps = [];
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

  function blocked(x, y, r, projectile) {
    if (x < r || y < r || x > LW - r || y > LH - r) return true;
    const list = query(x, y, r + 4);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.kind === 0) { const m = r + o.cr; if (d2(x, y, o.x, o.y) < m * m) return true; }
      else {
        if (o.kind === 2 && projectile) continue;
        if (projectile && o.low) continue;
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
    const list = query(x, y, r + 60);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.kind === 0) {
        const m = o.type === 'tree' && spacing ? (r + o.r) * spacing : r + o.r + 8;
        if (d2(x, y, o.x, o.y) < m * m) return false;
      } else {
        const cx = clamp(x, o.x, o.x + o.w), cy = clamp(y, o.y, o.y + o.h);
        if (d2(x, y, cx, cy) < (r + 10) * (r + 10)) return false;
        if (x > o.x - r && x < o.x + o.w + r && y > o.y - (o.H || 0) - r && y < o.y + o.h) return false;
      }
    }
    return true;
  }

  function loadMap(lv, index) {
    L = lv; LW = lv.w; LH = lv.h;
    trees = []; rects = []; rivers = []; bridges = []; stumps = [];
    roads = lv.roads || [];
    GW = Math.ceil(LW / CELL); GH = Math.ceil(LH / CELL);
    cells = Array.from({ length: GW * GH }, () => []);
    const R = mulberry32(1000 + index * 7919);

    const keep = [{ x: lv.start.x, y: lv.start.y, r: 90 }];
    for (const s of lv.steps) if (s.reach) keep.push({ x: s.reach.x, y: s.reach.y, r: (s.reach.r || 80) + 20 });
    for (const g of lv.groups || []) keep.push({ x: g.x, y: g.y, r: g.r + 40 });
    for (const v of lv.vehicles || []) keep.push({ x: v[1], y: v[2], r: 60 });
    for (const c of lv.clearings || []) keep.push(c);
    const kept = (x, y, pad) => keep.some(k => d2(x, y, k.x, k.y) < (k.r + pad) * (k.r + pad));
    const rectHitsRoad = (x, y, w, h, m = 14) => roads.some(r => x < r.x + r.w + m && x + w > r.x - m && y < r.y + r.h + m && y + h > r.y - m);
    const rectHitsKeep = (x, y, w, h) => keep.some(k => { const cx = clamp(k.x, x, x + w), cy = clamp(k.y, y, y + h); return d2(k.x, k.y, cx, cy) < k.r * k.r; });
    const rectHitsRects = (x, y, w, h, m) => rects.some(o => x < o.x + o.w + m && x + w > o.x - m && y < o.y + o.h + m && y + h > o.y - (o.H || 0) - m);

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
    const wallH = { fence: 22, citywall: 78, gate: 66, barricade: 24 };
    for (const w of lv.walls || []) {
      const o = { kind: 1, type: w.type, x: w.x, y: w.y, w: w.w, h: w.h, H: wallH[w.type] || 30, id: w.id, low: w.type === 'fence' || w.type === 'barricade' };
      rects.push(o); addObstacle(o);
    }
    if (lv.home) {
      const h = lv.home;
      const o = { kind: 1, type: 'cottage', x: h.x, y: h.y, w: h.w, h: h.h, H: 46, home: true, windows: 2, seed: R() };
      rects.push(o); addObstacle(o);
    }
    // village cottages
    for (const a of lv.cottages || []) {
      for (let i = 0, n = 0; i < a.n * 14 && n < a.n; i++) {
        const w = 100 + R() * 40, h = 64 + R() * 24;
        const x = a.x + R() * (a.w - w), y = a.y + R() * (a.h - h);
        if (rectHitsRoad(x, y, w, h, 18) || rectHitsKeep(x, y, w, h) || rectHitsRects(x, y, w, h, 40)) continue;
        const o = { kind: 1, type: 'cottage', x, y, w, h, H: 42 + R() * 8, burning: R() < (lv.burning || 0), flick: R() * 10, windows: 2, seed: R() };
        rects.push(o); addObstacle(o); n++;
      }
    }
    // town buildings
    const roofs = ['#5d6470', '#7b4a3a', '#4f5a66', '#6d5a4a', '#8a4b3a'];
    const walls = ['#a65a42', '#c2b59b', '#9c8a72', '#b5714f', '#d1c4a8'];
    for (const a of lv.blocks || []) {
      let px = a.x + 20;
      while (px < a.x + a.w - 100) {
        const bw = Math.min(100 + R() * 90, a.x + a.w - 20 - px); if (bw < 80) break;
        let py = a.y + 60;
        while (py < a.y + a.h - 80) {
          const bh = Math.min(70 + R() * 70, a.y + a.h - 20 - py); if (bh < 60) break;
          if (R() < 0.75 && !rectHitsRoad(px, py - 60, bw, bh + 60) && !rectHitsKeep(px, py, bw, bh)) {
            const o = { kind: 1, type: 'building', x: px, y: py, w: bw, h: bh, H: 50 + R() * 30, roof: roofs[Math.floor(R() * roofs.length)], wall: walls[Math.floor(R() * walls.length)], windows: Math.max(1, Math.floor(bw / 34)), seed: R() };
            rects.push(o); addObstacle(o);
          }
          py += bh + 110;
        }
        px += bw + 45;
      }
    }
    // trees
    for (const a of lv.trees || []) {
      for (let i = 0, n = 0; i < a.n * 4 && n < a.n; i++) {
        const r = a.town ? 18 + R() * 10 : 20 + R() * 14;
        const x = a.x + R() * a.w, y = a.y + R() * a.h;
        if (x < 10 || y < 40 || x > LW - 10 || y > LH - 10) continue;
        if (onRoad(x, y, r * 0.5 + 6) || kept(x, y, r * 0.5) || !fits(x, y, r * 0.9, a.spacing || 0.85)) continue;
        makeTree(R, x, y, r, a.town); n++;
      }
    }
    for (const a of lv.rocks || []) {
      for (let i = 0, n = 0; i < a.n * 4 && n < a.n; i++) {
        const r = 11 + R() * 12, x = a.x + R() * a.w, y = a.y + R() * a.h;
        if (onRoad(x, y, r + 6) || kept(x, y, r) || !fits(x, y, r)) continue;
        const o = { kind: 0, type: 'rock', x, y, r, cr: r * 0.9, shade: ['#9a968f', '#8d8a85', '#a8a49c'][Math.floor(R() * 3)], seed: R() };
        trees.push(o); addObstacle(o); n++;
      }
    }
    grassPat = getPattern(lv.ground);
    buildMinimap();
  }
  function makeTree(R, x, y, r, town) {
    const greens = town ? ['#4caf50', '#5cb85c', '#43a047'] : ['#2e7d32', '#33691e', '#388e3c', '#2c6b2f'];
    const t = { kind: 0, type: 'tree', x, y, r, cr: r * 0.34, c1: greens[Math.floor(R() * greens.length)], phase: R() * 10, trunk: r * 1.05, blobs: [] };
    t.c2 = town ? '#7cc576' : '#4f9a45';
    const n = 3 + Math.floor(R() * 2);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(); t.blobs.push({ dx: Math.cos(a) * r * 0.45, dy: Math.sin(a) * r * 0.32, r: r * (0.55 + R() * 0.2) }); }
    trees.push(t); addObstacle(t);
  }

  const patCache = {};
  let grassPat = null;
  function getPattern(name) {
    if (patCache[name]) return patCache[name];
    const [base, specks] = GROUNDS[name] || GROUNDS.grass;
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), R = mulberry32(name.length * 31 + 7);
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      g.globalAlpha = 0.35 + R() * 0.4; g.fillStyle = specks[i % specks.length];
      const x = R() * 256, y = R() * 256;
      if (name === 'stone') g.fillRect(x, y, 3, 3);
      else { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y - 6); g.lineTo(x + 4, y); g.fill(); }
    }
    if (name === 'stone') {
      g.globalAlpha = 0.22; g.strokeStyle = '#4e4840'; g.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? 0 : 32; x < 256; x += 64) g.strokeRect(x, y, 64, 32);
    }
    g.globalAlpha = 1;
    return (patCache[name] = mainCtx.createPattern(c, 'repeat'));
  }

  let MM_W = 84, MM_H = 126;
  const mmCanvas = document.createElement('canvas');
  function buildMinimap() {
    MM_H = 120; MM_W = Math.round(MM_H * LW / LH);
    if (MM_W > 84) { MM_W = 84; MM_H = Math.round(MM_W * LH / LW); }
    mmCanvas.width = MM_W * 2; mmCanvas.height = MM_H * 2;
    const g = mmCanvas.getContext('2d'), s = mmCanvas.width / LW;
    g.fillStyle = (GROUNDS[L.ground] || GROUNDS.grass)[0]; g.fillRect(0, 0, mmCanvas.width, mmCanvas.height);
    g.fillStyle = 'rgba(20,60,20,0.6)';
    for (const t of trees) if (t.type === 'tree') g.fillRect((t.x - t.r) * s, (t.y - t.r) * s, t.r * 2 * s, t.r * 2 * s);
    for (const rd of roads) { g.fillStyle = rd.type === 'asphalt' ? '#55585e' : rd.type === 'stone' ? '#c0b8a8' : '#9a8050'; g.fillRect(rd.x * s, rd.y * s, rd.w * s, rd.h * s); }
    g.fillStyle = '#2f7fbf'; for (const rv of rivers) g.fillRect(0, rv.y * s, mmCanvas.width, rv.h * s);
    g.fillStyle = '#8b5a2b'; for (const b of bridges) g.fillRect(b.x * s, b.y * s, b.w * s, b.h * s);
    for (const b of rects) { g.fillStyle = b.type === 'cottage' ? '#d9b46a' : '#a09488'; g.fillRect(b.x * s, b.y * s, b.w * s, b.h * s); }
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
        case 'tired': tone('sine', 300, 150, 0.4, 0.12); break;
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
        case 'boom': noise(0.6, 0.6, 200); tone('sawtooth', 90, 30, 0.5, 0.2); break;
        case 'cut': noise(0.25, 0.35, 700); tone('triangle', 160, 60, 0.25, 0.1); break;
        case 'roots': tone('sine', 90, 40, 0.6, 0.25); noise(0.5, 0.25, 300); break;
        case 'wind': noise(1.2, 0.12, 500); break;
        case 'coin': tone('sine', 1320, 1980, 0.08, 0.07); break;
        case 'click': tone('sine', 500, 700, 0.06, 0.08); break;
        case 'goal': tone('sine', 660, 990, 0.15, 0.12); setTimeout(() => { try { tone('sine', 990, 1320, 0.2, 0.12); } catch (e) { /* */ } }, 120); break;
        case 'boss': tone('sawtooth', 70, 40, 0.8, 0.2); break;
      }
    } catch (e) { /* ignore audio errors */ }
  }

  // ======================= STATE =======================
  // states: menu | levels | story | play | paused | complete | dead
  let state = 'menu';
  let levelIndex = 0;
  let player = null, allies = [], vehicles = [], enemies = [], projectiles = [], pickups = [], particles = [], texts = [], effects = [];
  let levelCoins = 0, levelBonus = 0, shopMsg = '', shopMsgT = 0;
  let kills = 0, levelTime = 0, shake = 0, stateT = 0, menuT = 0;
  let stepIndex = -1, curStep = null, goalText = '', stepGroups = null, bossRef = null, bossAddsDone = false;
  let dialog = null, story = null, nearVehicle = null, panelOpen = false;
  const wind = { a: 0, base: 0, gust: 0, gt: 8, told: false };
  const toast = { text: '', t: 0 };
  const cam = { x: 0, y: 0, zoom: 1 };
  const input = { x: 0, y: 0, attack: false };
  let uiButtons = [];

  function showToast(text, t = 2.5) { toast.text = sub(text); toast.t = t; }
  function addParticles(x, y, n, color, speed = 120, life = 0.5, size = 3) {
    for (let i = 0; i < n && particles.length < 700; i++) {
      const a = Math.random() * TAU, s = Math.random() * speed;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * rand(0.6, 1), max: life, color, size: size * rand(0.6, 1.3) });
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
  function needProfile(then) {
    if (profile) { then(); return; }
    openPanel('look', then, true);
  }
  function playFrom(i) {
    needProfile(() => {
      levelIndex = i;
      const lv = LEVELS[i];
      const go = () => showStory((i === 0 ? DATA.prologue : []).concat(lv.intro || []), () => beginLevel(i));
      if (!progress.tutorialSeen) openHowTo('menu', go); else go();
    });
  }

  function beginLevel(i) {
    levelIndex = i;
    const lv = LEVELS[i], lo = lv.loadout;
    loadMap(lv, i);
    player = {
      x: lv.start.x, y: lv.start.y, angle: -Math.PI / 2, aim: -Math.PI / 2, hp: DIFF().hp + (heroChar().hp || 0), maxHp: DIFF().hp + (heroChar().hp || 0),
      weapons: lo.weapons.slice(), weapon: lo.weapons[lo.weapons.length - 1], ammo: lo.ammo, roots: lo.roots, rootsCd: 0,
      cool: 0, vehicle: null, hurtT: 0, walk: 0, moving: false, swingT: 0, stam: STAMINA.max, stamT: 0, exhausted: 0, tapQ: 0,
    };
    allies = []; for (const k of lo.allies) addAlly(k, true);
    vehicles = (lv.vehicles || []).map(s => ({ type: s[0], x: s[1], y: s[2], angle: s[3], speed: 0, color: s[4], hp: PLAYER_CAR_HP, max: PLAYER_CAR_HP }));
    enemies = []; projectiles = []; particles = []; texts = []; effects = []; pickups = [];
    for (let k = 0; k < (lv.pickups || 0); k++) {
      const p = randomFreeSpot(14);
      if (p) pickups.push({ type: k % 3 === 0 ? 'health' : 'ammo', x: p.x, y: p.y, life: Infinity, bob: Math.random() * TAU });
    }
    for (let k = 0; k < 14; k++) { const p = randomFreeSpot(10); if (p) pickups.push({ type: 'coin', x: p.x, y: p.y, value: 2, life: Infinity, bob: Math.random() * TAU, vx: 0, vy: 0 }); }
    for (const g of lv.groups) if (!g.wave) spawnGroup(g);
    levelCoins = 0; levelBonus = 0; kills = 0; levelTime = 0; shake = 0; bossRef = null; bossAddsDone = false; toast.t = 0;
    wind.a = rand(0, TAU); wind.base = lv.wind || 0; wind.gust = 0; wind.gt = rand(6, 10); wind.told = false;
    stepIndex = -1; curStep = null; goalText = ''; dialog = null;
    cam.x = player.x; cam.y = player.y;
    coach = i === 0 && !progress.coachDone ? { step: 0, t: 0, sx: player.x, sy: player.y, k0: 0 } : null;
    state = 'play'; stateT = 0;
    nextStep();
  }
  function nextStep() {
    stepIndex++;
    if (stepIndex >= L.steps.length) { levelComplete(); return; }
    curStep = L.steps[stepIndex]; goalText = '';
    if (curStep.say) openDialog(curStep.say, activateStep); else activateStep();
  }
  function activateStep() {
    const s = curStep;
    if (s.give) give(s.give);
    stepGroups = s.spawn || null;
    if (s.spawn) for (const id of s.spawn) { const g = L.groups.find(q => q.id === id); if (g) spawnGroup(g); }
    goalText = sub(s.goal || '');
    if (s.tip) showToast(s.tip, 5);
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
  function enemiesLeft() {
    const inGroup = g => !stepGroups || stepGroups.includes(g);
    return enemies.filter(e => inGroup(e.group)).length + vehicles.filter(v => v.enemy && !v.wreck && inGroup(v.group)).length;
  }
  function give(what) {
    const p = player;
    if (WEAPONS[what]) {
      if (!p.weapons.includes(what)) p.weapons.push(what);
      p.weapon = what;
      if (what === 'gun') p.ammo = Math.max(p.ammo, 60);
      if (what === 'sword') addParticles(p.x, p.y, 40, '#9ff3ff', 200, 0.8, 3);
    } else if (what === 'roots') { p.roots = true; p.rootsCd = 0; addParticles(p.x, p.y, 40, '#7ddc6a', 180, 0.9, 4); }
    else if (ALLIES[what]) addAlly(what, false);
  }
  function addAlly(key, quiet) {
    if (allies.some(a => a.key === key)) return;
    const D = ALLIES[key];
    const a = { key, x: player.x + rand(-40, 40), y: player.y + 40, angle: -Math.PI / 2, hp: D.hp, max: D.hp, down: 0, cool: 0, walk: 0, moving: false, hurtT: 0, inCar: false };
    resolveCircle(a, 12);
    allies.push(a);
    if (!quiet) addParticles(a.x, a.y, 20, '#ffffff', 120, 0.5, 3);
  }
  function openDialog(lines, done) { dialog = { lines, i: 0, done, t: 0 }; }
  function advanceDialog() {
    if (dialog.t < 0.25) return;
    const full = sub(dialog.lines[dialog.i][1]).length;
    if (dialog.t * 60 < full) { dialog.t = full / 60 + 0.3; return; }   // first tap shows the whole line
    dialog.i++; dialog.t = 0; sfx('click');
    if (dialog.i >= dialog.lines.length) { const d = dialog.done; dialog = null; d(); }
  }
  function levelComplete() {
    state = 'complete'; stateT = 0;
    unlocked = Math.max(unlocked, Math.min(LEVELS.length, levelIndex + 2));
    levelBonus = Math.round((25 + 15 * levelIndex) * (COIN_BONUS[settings.difficulty] || 1) * (heroChar().coin || 1));
    coins += levelBonus;
    saveProgress();
  }
  function afterComplete() {
    const lv = LEVELS[levelIndex], last = levelIndex >= LEVELS.length - 1;
    showStory(lv.outro || [], () => {
      if (last) { progress.ch1Done = true; saveProgress(); showStory(DATA.ending, () => playChapter2()); }
      else playFrom(levelIndex + 1);
    });
  }
  // ---------- Chapter 2: the 3D chase lives in runner.js ----------
  const ch2Open = () => progress.ch1Done || settings.unlockAll;
  function playChapter2() {
    needProfile(() => showStory(DATA.chapter2.intro, launchRunner));
  }
  function launchRunner() {
    state = 'runner'; touches.clear(); joy.active = false;
    const hearts = settings.difficulty === 'easy' ? 4 : settings.difficulty === 'hard' ? 2 : 3;
    import('./runner.js?v=6').then(mod => mod.start({
      frame: canvas.parentElement, heroName: heroName(), tutorial: !progress.runnerTutorial,
      onTutorialDone: () => { progress.runnerTutorial = true; saveProgress(); },
      onMute: m => { if (m !== muted) toggleMute(); }, outfit: heroLook().top, quality: settings.quality, muted, vibrate: settings.vibrate,
      models: (window.CURSED_CONFIG && window.CURSED_CONFIG.models) || undefined,
      autoFire: settings.autoFire, difficulty: { dmg: DIFF().dmg, stam: DIFF().stam * (heroChar().stam || 1), hearts },
      onDone: r => {
        coins += Math.round((r.coins || 0) * (heroChar().coin || 1)) + Math.round(150 * (COIN_BONUS[settings.difficulty] || 1));
        progress.ch2Done = true; saveProgress();
        showStory(DATA.chapter2.outro, () => { state = 'menu'; });
      },
      onExit: r => { if (r && r.coins) { coins += r.coins; saveProgress(); } state = 'menu'; },
    })).catch(err => {
      console.error(err); state = 'menu';
      showStory([{ title: 'Chapter 2 could not start', text: 'This device or browser could not load the 3D chapter. Try updating your browser, or switch Graphics to Fast in Settings.' }], () => { state = 'menu'; });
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
    const D = ENEMY[kind], hp = Math.round(D.hp * DIFF().ehp);
    const e = { kind, group, x, y, hp, max: hp, r: D.r, angle: Math.PI / 2, cool: rand(0.4, 1.4), chase: false, wx: x, wy: y, wt: 0, hitT: 0, walk: 0, moving: false, slashT: 0, strafe: Math.random() < 0.5 ? 1 : -1, rootT: 0, ringT: 2 };
    if (kind === 'boss') { e.chase = true; bossRef = e; sfx('boss'); shake = 10; }
    enemies.push(e);
    return e;
  }
  function spawnRaiderCar(x, y, group) {
    const hp = Math.round(RAIDER_CAR.hp * DIFF().ehp);
    const a = Math.atan2(player.y - y, player.x - x);
    vehicles.push({ type: 'raider', x, y, angle: a, speed: 0, color: '#26262c', enemy: true, group, hp, max: hp, cool: rand(1, 2), hitCd: 0, rootT: 0, hitT: 0, active: false });
  }
  function spawnGroup(g) {
    for (const [kind, n] of g.units) for (let i = 0; i < n; i++) {
      if (kind === 'car') { spawnRaiderCar(g.x + (i - (n - 1) / 2) * 50, g.y + i * 70, g.id); continue; }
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
    updateWind(dt);
    updatePlayer(dt);
    updateAllies(dt);
    updateEnemies(dt);
    updateEnemyCars(dt);
    updateProjectiles(dt);
    updatePickups(dt);
    updateEffects(dt);
    checkStep();
    if (coach && !dialog) {
      coach.t += dt;
      if (coach.step === 0 && Math.hypot(player.x - coach.sx, player.y - coach.sy) > 90) { coach.step = 1; coach.t = 0; coach.k0 = kills; }
      else if (coach.step === 1 && (kills > coach.k0 || coach.t > 7)) { coach.step = 2; coach.t = 0; }
      else if (coach.step === 2 && coach.t > 5) { coach = null; progress.coachDone = true; saveProgress(); }
    }
    if (toast.t > 0) toast.t -= dt;
  }

  function updateWind(dt) {
    wind.a += Math.sin(levelTime * 0.13) * dt * 0.15;
    wind.gt -= dt;
    if (wind.gt <= 0 && wind.base > 0.3) {
      wind.gust = 1; wind.gt = rand(9, 16) / wind.base; sfx('wind');
      if (!wind.told) { wind.told = true; showToast('A strong gust of wind!', 1.6); }
    }
    wind.gust = Math.max(0, wind.gust - dt * 0.35);
    const str = wind.base + wind.gust * 1.2;
    // blowing leaves
    if (L.trees && settings.quality !== 'low' && Math.random() < str * dt * 14) {
      const wx = Math.cos(wind.a), wy = Math.sin(wind.a);
      const x = cam.x - wx * 260 + rand(-220, 220), y = cam.y - wy * 400 + rand(-400, 400);
      particles.push({ x, y, vx: wx * 140 * str, vy: wy * 140 * str, life: 3, max: 3, color: ['#6ab04c', '#c9a227', '#a0522d', '#4caf50'][Math.floor(Math.random() * 4)], size: 5, leaf: true, rot: Math.random() * TAU, spin: rand(-6, 6) });
    }
  }
  const windPush = () => wind.gust * 40;

  function updateCamera(dt) {
    if (!player) return;
    const v = player.vehicle;
    const tx = player.x + (v ? Math.cos(v.angle) * v.speed * 0.35 : 0);
    const ty = player.y + (v ? Math.sin(v.angle) * v.speed * 0.35 : 0);
    const k = Math.min(1, dt * 6);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    const base = clamp(W / 400, 0.85, 1.7);
    const tz = v ? base * 0.78 : bossRef ? base * 0.88 : base;
    cam.zoom += (tz - cam.zoom) * Math.min(1, dt * 2.5);
    const hw = W / 2 / cam.zoom, hh = H / 2 / cam.zoom;
    cam.x = hw * 2 > LW ? LW / 2 : clamp(cam.x, hw, LW - hw);
    cam.y = hh * 2 > LH ? LH / 2 : clamp(cam.y, hh, LH - hh);
    shake = Math.max(0, shake - dt * 30);
  }

  // all living targets: people/animals and raider cars
  function nearestTarget(x, y, range, dir, cone) {
    let best = null, bd = range * range;
    const ok = (tx, ty) => { const dd = d2(x, y, tx, ty); if (dd >= bd) return false; if (dir !== undefined && Math.abs(angDiff(Math.atan2(ty - y, tx - x), dir)) > cone) return false; bd = dd; return true; };
    for (const e of enemies) if (ok(e.x, e.y)) best = e;
    for (const v of vehicles) if (v.enemy && !v.wreck && ok(v.x, v.y)) best = v;
    return best;
  }

  function updatePlayer(dt) {
    const p = player;
    p.cool -= dt; p.hurtT -= dt; p.swingT -= dt; p.rootsCd -= dt; p.tapQ -= dt;
    // sword energy: holding the sword in a fight drains it; when it is empty she switches weapon and recovers
    const inFight = !!nearestTarget(p.x, p.y, 330);
    if (p.weapon === 'sword' && inFight && p.exhausted <= 0) {
      p.stam -= STAMINA.drain * DIFF().stam * (heroChar().stam || 1) * dt; p.stamT = STAMINA.delay;
      if (p.stam <= 0) {
        p.stam = 0; p.exhausted = 1; p.swordAuto = true; sfx('tired');
        p.weapon = p.weapons.includes('gun') && p.ammo > 0 ? 'gun' : 'knife';
        showToast(`{name} is exhausted! She switches to the ${p.weapon === 'gun' ? 'pistol' : 'knife'} while her strength comes back.`, 2.4);
      }
    } else if (p.stamT > 0) p.stamT -= dt;
    else p.stam = Math.min(STAMINA.max, p.stam + STAMINA.regen * dt);
    if (p.exhausted > 0) {
      if (Math.random() < dt * 5) particles.push({ x: p.x + rand(-8, 8), y: p.y - 14, vx: rand(-20, 20), vy: 30, life: 0.5, max: 0.5, color: '#7fd3ff', size: 3 });
      if (p.stam >= STAMINA.max) {
        p.exhausted = 0;
        if (p.swordAuto && settings.autoFire) { p.weapon = 'sword'; showToast('Sword ready! Her strength is back.', 1.6); sfx('goal'); }
        p.swordAuto = false;
      }
    }

    if (p.vehicle) {
      driveVehicle(p.vehicle, dt, input.x, input.y);
      p.x = p.vehicle.x; p.y = p.vehicle.y; p.moving = false;
    } else {
      const mag = Math.hypot(input.x, input.y);
      const sp = PLAYER_SPEED * (p.exhausted > 0 ? 0.6 : 1) * (heroChar().speed || 1);
      p.moving = mag > 0;
      if (mag > 0) {
        p.x += input.x * sp * dt; p.y += input.y * sp * dt;
        p.angle = Math.atan2(input.y, input.x);
        if (p.swingT <= 0 && p.cool < WEAPONS[p.weapon].rate - 0.15) p.aim = p.angle;
        p.walk += dt * mag * 11 * (p.exhausted > 0 ? 0.7 : 1);
      }
      p.x += Math.cos(wind.a) * windPush() * dt; p.y += Math.sin(wind.a) * windPush() * dt;
      resolveCircle(p, 12);
      pushOutOfVehicles(p, 12);
    }
    for (const v of vehicles) if (v !== p.vehicle && !v.enemy && v.speed !== 0) driveVehicle(v, dt, 0, 0);

    nearVehicle = null;
    if (!p.vehicle) {
      let bd = 85 * 85;
      for (const v of vehicles) { if (v.enemy || v.wreck) continue; const dd = d2(p.x, p.y, v.x, v.y); if (dd < bd) { bd = dd; nearVehicle = v; } }
    }

    // attacking: hold a second finger / Space, tap the screen, or auto-fire when facing an enemy
    // automatic weapons: whatever she holds attacks the nearest enemy by itself
    let want = input.attack || p.tapQ > 0, target = null;
    if (!want && settings.autoFire && !(p.weapon === 'gun' && p.ammo <= 0)) {
      target = nearestTarget(p.x, p.y, p.weapon === 'sword' ? 240 : WEAPONS[p.weapon].range * 0.9);
      if (target) want = true;
    }
    if (want && p.cool <= 0) { playerAttack(target); p.tapQ = 0; }
  }

  function playerAttack(target) {
    const p = player;
    if (p.weapon === 'gun' && p.ammo <= 0) {
      p.weapon = p.weapons.includes('sword') ? 'sword' : 'knife'; showToast('Out of bullets!', 1.2); return;
    }
    const Wp = WEAPONS[p.weapon];
    if (p.weapon === 'sword') {
      if (p.exhausted > 0) { p.weapon = p.weapons.includes('gun') && p.ammo > 0 ? 'gun' : 'knife'; p.cool = 0.2; return; }
    }
    const tgt = target || nearestTarget(p.x, p.y, Wp.range);
    let ang = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : (p.vehicle ? p.vehicle.angle : p.angle);
    p.aim = ang; if (!p.vehicle && !p.moving) p.angle = ang;
    const off = p.vehicle ? 30 : 16;
    const sx = p.x + Math.cos(ang) * off, sy = p.y + Math.sin(ang) * off;
    if (p.weapon === 'sword') {
      sfx('sword'); p.swingT = 0.25;
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (d2(e.x, e.y, p.x, p.y) < (85 + e.r) ** 2 && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), ang)) < 1.1) damageEnemy(e, Wp.damage * 0.8 * (heroChar().sword || 1), Math.cos(ang), Math.sin(ang));
      }
      projectiles.push({ x: sx, y: sy, vx: Math.cos(ang) * Wp.speed, vy: Math.sin(ang) * Wp.speed, life: Wp.life, max: Wp.life, owner: 'p', type: 'wave', dmg: Wp.damage * (heroChar().sword || 1), rot: ang, hits: new Set() });
      addParticles(sx, sy, 8, '#bff6ff', 120, 0.3, 2.5);
    } else {
      if (p.weapon === 'gun') {
        p.ammo--; ang += rand(-0.05, 0.05); sfx('shoot');
        addParticles(p.x + Math.cos(ang) * 24, p.y + Math.sin(ang) * 24, 4, '#ffd36b', 90, 0.12, 3);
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
    for (const e of enemies) if (d2(e.x, e.y, p.x, p.y) < (ROOTS.radius + e.r) ** 2) { e.rootT = e.kind === 'boss' ? ROOTS.hold * 0.6 : ROOTS.hold; e.chase = true; n++; addParticles(e.x, e.y, 8, '#6fcf5a', 80, 0.6, 3); }
    for (const v of vehicles) if (v.enemy && !v.wreck && d2(v.x, v.y, p.x, p.y) < (ROOTS.radius + 30) ** 2) { v.rootT = ROOTS.hold; n++; }
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * TAU, d = Math.random() * ROOTS.radius;
      particles.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, vx: 0, vy: -14, life: 0.8, max: 0.8, color: '#4caf50', size: rand(3, 6) });
    }
    if (n === 0) showToast('No enemies close enough', 1.2);
  }

  function selectWeapon(w) {
    const p = player;
    if (!p.weapons.includes(w)) return;
    if (w === 'sword' && p.exhausted > 0) { showToast(`Too tired for the sword. Ready in ${Math.ceil((STAMINA.max - p.stam) / STAMINA.regen)}s.`, 1.4); return; }
    if (w === 'gun' && p.ammo <= 0) { showToast('No bullets. Find ammo boxes.', 1.2); return; }
    p.weapon = w; sfx('click');
  }
  function cycleWeapon() {
    const p = player; if (p.weapons.length < 2) return;
    let i = p.weapons.indexOf(p.weapon);
    for (let k = 0; k < p.weapons.length; k++) { i = (i + 1) % p.weapons.length; if (p.weapons[i] !== 'gun' || p.ammo > 0) break; }
    p.weapon = p.weapons[i]; sfx('click');
  }

  // ---------- vehicles ----------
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
    if (mag > 0.1 && !v.wreck) {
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
        const impact = Math.abs(v.speed) + Math.abs(o.speed) * 0.5;
        if (impact > 120 && (v.bumpCd || 0) <= 0) {
          v.bumpCd = 0.5;
          const pv = v === player.vehicle ? v : o === player.vehicle ? o : null;
          const ev = v.enemy && !v.wreck ? v : o.enemy && !o.wreck ? o : null;
          if (pv && ev) { damageCar(ev, impact * 0.14); damagePlayerCar(impact * 0.05 * DIFF().dmg); shake = 9; sfx('crash'); }
        }
        if (Math.abs(v.speed) > 80) { o.speed += v.speed * 0.3 * (Math.cos(o.angle) * nx + Math.sin(o.angle) * ny); v.speed *= 0.6; }
      }
    }
    v.bumpCd = (v.bumpCd || 0) - dt;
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
  function damageCar(v, dmg) {
    if (v.wreck) return;
    v.hp -= dmg; v.hitT = 0.12; v.active = true;
    if (v.hp <= 0) {
      v.wreck = true; v.speed *= 0.3; kills++; dropCoins(v.x, v.y, 8);
      sfx('boom'); shake = 12;
      addParticles(v.x, v.y, 40, '#ff9800', 220, 0.7, 6); addParticles(v.x, v.y, 25, '#424242', 150, 1.2, 8);
      addText(v.x, v.y - 30, 'CAR DESTROYED!', '#ffcf3f');
      for (let i = 0; i < 2; i++) {
        const a = v.angle + (i ? 1.6 : -1.6), x = v.x + Math.cos(a) * 34, y = v.y + Math.sin(a) * 34;
        if (!blocked(x, y, 12)) { const e = spawnEnemy('raider', x, y, v.group); e.chase = true; }
      }
    }
  }
  function damagePlayerCar(dmg) {
    const v = player.vehicle; if (!v) return;
    v.hp -= dmg; v.hitT = 0.12;
    if (v.hp <= 0) {
      v.wreck = true; v.speed = 0; sfx('boom'); shake = 14;
      addParticles(v.x, v.y, 40, '#ff9800', 220, 0.7, 6);
      showToast('Your car is wrecked!', 1.6);
      exitVehicle(true); hurtPlayer(15);
    }
  }
  function exitVehicle(force) {
    const p = player, v = p.vehicle; if (!v) return;
    const T = VEHICLES[v.type];
    const opts = [[v.angle - Math.PI / 2, T.h / 2 + 20], [v.angle + Math.PI / 2, T.h / 2 + 20], [v.angle + Math.PI, T.w / 2 + 18], [v.angle, T.w / 2 + 18]];
    for (const [a, dist] of opts) {
      const x = v.x + Math.cos(a) * dist, y = v.y + Math.sin(a) * dist;
      if (!blocked(x, y, 12)) { p.x = x; p.y = y; p.vehicle = null; v.speed *= 0.4; sfx('door'); return; }
    }
    if (force) { p.x = v.x; p.y = v.y + 30; p.vehicle = null; resolveCircle(p, 12); return; }
    showToast('No room to get out here!');
  }
  function toggleVehicle() {
    if (state !== 'play' || dialog) return;
    if (player.vehicle) exitVehicle(false);
    else if (nearVehicle) { player.vehicle = nearVehicle; sfx('door'); }
  }

  function updateEnemyCars(dt) {
    const p = player;
    for (const v of vehicles) {
      if (!v.enemy) continue;
      v.hitT -= dt;
      if (v.wreck) { if (Math.random() < dt * 8) particles.push({ x: v.x + rand(-10, 10), y: v.y - 14, vx: Math.cos(wind.a) * 30, vy: -40, life: 1.4, max: 1.4, color: 'rgba(60,60,60,0.6)', size: rand(6, 11) }); driveVehicle(v, dt, 0, 0); continue; }
      v.cool -= dt; v.hitCd -= dt;
      const dx = p.x - v.x, dy = p.y - v.y, d = Math.hypot(dx, dy) || 1;
      if (!v.active && d < 650) v.active = true;
      if (v.rootT > 0) { v.rootT -= dt; v.speed *= Math.pow(0.05, dt); driveVehicle(v, dt, 0, 0); continue; }
      if (!v.active) { driveVehicle(v, dt, 0, 0); continue; }
      let ix = dx / d, iy = dy / d;
      if (d < 70 && Math.abs(v.speed) < 50) { ix = -ix; iy = -iy; }
      driveVehicle(v, dt, ix, iy);
      if (v.cool <= 0 && d < 430) {
        const a = Math.atan2(dy, dx) + rand(-0.1, 0.1);
        projectiles.push({ x: v.x + Math.cos(a) * 24, y: v.y + Math.sin(a) * 24, vx: Math.cos(a) * 400, vy: Math.sin(a) * 400, life: 1.4, owner: 'e', type: 'bullet', dmg: RAIDER_CAR.shoot, rot: a });
        v.cool = RAIDER_CAR.rate * rand(0.8, 1.2); if (d < 450) sfx('eshoot');
      }
      if (Math.abs(v.speed) > 90 && v.hitCd <= 0) {
        if (!p.vehicle && d < 38) {
          hurtPlayer(RAIDER_CAR.ram); v.hitCd = 1; v.speed *= 0.5;
          p.x += Math.cos(v.angle) * 26; p.y += Math.sin(v.angle) * 26; resolveCircle(p, 12);
        }
        for (const a of allies) {
          if (a.down > 0 || a.inCar) continue;
          if (d2(a.x, a.y, v.x, v.y) < 38 * 38) { hurtAlly(a, RAIDER_CAR.ram); v.hitCd = 1; }
        }
      }
    }
  }

  // ---------- damage ----------
  function hurtPlayer(dmg) {
    const p = player; if (state !== 'play') return;
    const amount = dmg * DIFF().dmg * (p.vehicle ? 0.5 : 1);
    p.hp -= amount;
    p.hurtT = 0.25; shake = Math.max(shake, 6); sfx('hurt');
    try { if (settings.vibrate && navigator.vibrate) navigator.vibrate(30); } catch (e) { /* */ }
    if (p.hp <= 0) { p.hp = 0; state = 'dead'; stateT = 0; addParticles(p.x, p.y, 40, '#8b0000', 200, 0.9, 4); }
  }
  function hurtAlly(a, dmg) {
    a.hp -= dmg * DIFF().dmg; a.hurtT = 0.2;
    if (a.hp <= 0) { a.hp = 0; a.down = 7; addText(a.x, a.y - 34, ALLIES[a.key].name + ' is down!', '#ffab91'); }
  }
  function damageEnemy(e, dmg, vx, vy) {
    e.hp -= dmg; e.hitT = 0.12; e.chase = true;
    const m = Math.hypot(vx, vy) || 1, kb = e.kind === 'boss' ? 1 : e.kind === 'brute' ? 2 : 6;
    e.x += (vx / m) * kb; e.y += (vy / m) * kb;
    addParticles(e.x, e.y, 6, '#c62828', 110, 0.4, 3);
    if (e.hp <= 0) killEnemy(e, false); else sfx('hit');
  }
  function killEnemy(e, runOver) {
    const i = enemies.indexOf(e); if (i < 0) return;
    enemies.splice(i, 1); kills++;
    dropCoins(e.x, e.y, e.kind === 'boss' ? 60 : e.kind === 'brute' ? 12 : 1 + Math.floor(Math.random() * 3));
    sfx('kill');
    addParticles(e.x, e.y, runOver ? 22 : e.kind === 'boss' ? 60 : 14, '#8e1018', runOver ? 220 : 150, 0.6, 4);
    addParticles(e.x, e.y, 8, '#ffffff', 90, 0.4, 3);
    addText(e.x, e.y - 34, runOver ? 'ROADKILL!' : e.kind === 'boss' ? 'THE WARDEN FALLS!' : 'KO!', runOver || e.kind === 'boss' ? '#ffcf3f' : '#fff');
    if (e === bossRef) { bossRef = null; shake = 14; }
    if (Math.random() < (e.kind === 'brute' ? 1 : 0.3)) pickups.push({ type: Math.random() < 0.55 ? 'ammo' : 'health', x: e.x, y: e.y, life: 30, bob: 0 });
  }
  function dropCoins(x, y, value) {
    const n = Math.min(8, value), each = Math.ceil(value / n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = rand(60, 160);
      pickups.push({ type: 'coin', x, y, value: each, life: 25, bob: Math.random() * TAU, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
    }
  }

  function cutObstacle(o) {
    o.dead = true;
    sfx('cut'); shake = Math.max(shake, 3);
    if (o.type === 'tree') {
      stumps.push({ x: o.x, y: o.y, r: 6 + o.r * 0.12 });
      addParticles(o.x, o.y, 24, '#4caf50', 170, 0.9, 5);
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
        const ang = p.angle + (idx ? 2.2 : -2.2);
        a.x = p.x + Math.cos(ang) * 40; a.y = p.y + Math.sin(ang) * 40; resolveCircle(a, 12);
      }
      if (a.down > 0) { a.down -= dt; a.moving = false; if (a.down <= 0) { a.hp = a.max * 0.5; addText(a.x, a.y - 34, D.name + ' is back!', '#a5d6a7'); } return; }
      a.cool -= dt;
      a.hp = Math.min(a.max, a.hp + dt * 2);
      const off = p.angle + Math.PI + (idx ? 0.75 : -0.75);
      const tx = p.x + Math.cos(off) * 58, ty = p.y + Math.sin(off) * 58;
      const dx = tx - a.x, dy = ty - a.y, dd = Math.hypot(dx, dy);
      a.moving = false;
      if (dd > 700) { if (!blocked(tx, ty, 12)) { a.x = tx; a.y = ty; } }
      else if (dd > 16) {
        const sp = Math.min(240, dd * 4);
        a.x += (dx / dd) * sp * dt; a.y += (dy / dd) * sp * dt; a.walk += dt * 11; a.angle = Math.atan2(dy, dx); a.moving = true;
      }
      const t = nearestTarget(a.x, a.y, 420);
      a.aim = a.angle;
      if (t) {
        a.aim = Math.atan2(t.y - a.y, t.x - a.x); if (!a.moving) a.angle = a.aim;
        if (a.cool <= 0) {
          const ang = a.aim + rand(-0.05, 0.05);
          projectiles.push({ x: a.x + Math.cos(ang) * 14, y: a.y + Math.sin(ang) * 14, vx: Math.cos(ang) * D.speed, vy: Math.sin(ang) * D.speed, life: 0.75, owner: 'a', type: D.proj, dmg: D.damage, rot: ang });
          a.cool = D.rate; sfx('arrow');
        }
      }
      a.x += Math.cos(wind.a) * windPush() * dt; a.y += Math.sin(wind.a) * windPush() * dt;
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
      e.moving = false;
      if (e.rootT > 0) {
        e.rootT -= dt; e.hp -= ROOTS.dps * dt;
        if (e.hp <= 0) { killEnemy(e, false); continue; }
        continue;
      }
      const tgt = enemyTarget(e);
      const dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.hypot(dx, dy) || 1;
      const pd = Math.hypot(player.x - e.x, player.y - e.y);
      if (pd < 440) e.chase = true;
      let mx = 0, my = 0, spd = 0;
      if (e.chase) {
        e.angle = Math.atan2(dy, dx);
        if (e.kind === 'gunner') {
          spd = D.speed;
          if (d > 280) { mx = dx / d; my = dy / d; } else if (d < 170) { mx = -dx / d; my = -dy / d; }
          else { mx = (-dy / d) * e.strafe * 0.6; my = (dx / d) * e.strafe * 0.6; }
          if (e.cool <= 0 && d < 470) {
            const a = e.angle + rand(-0.08, 0.08);
            projectiles.push({ x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, life: 1.5, owner: 'e', type: 'bullet', dmg: D.shoot, rot: a });
            e.cool = rand(1.3, 2.0); e.slashT = 0.15; if (pd < 450) sfx('eshoot');
          }
        } else {
          spd = D.speed;
          const reach = e.r + 16;
          if (d > reach - 4) { mx = dx / d; my = dy / d; }
          const inCar = tgt === player && player.vehicle;
          if (d < reach + 8 && !inCar && e.cool <= 0) {
            e.cool = D.rate; e.slashT = 0.2; sfx('slash');
            if (tgt === player) hurtPlayer(D.melee); else hurtAlly(tgt, D.melee);
          }
          if (e.kind === 'boss') {
            e.ringT -= dt;
            if (e.ringT <= 0) {
              e.ringT = e.hp < e.max / 2 ? 1.9 : 2.7;
              const n = e.hp < e.max / 2 ? 14 : 10, o = Math.random() * TAU;
              for (let k = 0; k < n; k++) { const a = o + (k / n) * TAU; projectiles.push({ x: e.x + Math.cos(a) * 30, y: e.y + Math.sin(a) * 30, vx: Math.cos(a) * 290, vy: Math.sin(a) * 290, life: 1.8, owner: 'e', type: 'orb', dmg: 9, rot: a }); }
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
      if (spd > 0 && (mx || my)) { e.walk += dt * (e.kind === 'wolf' ? 16 : 10); e.moving = true; }
      if (e.kind !== 'boss') { e.x += Math.cos(wind.a) * windPush() * dt; e.y += Math.sin(wind.a) * windPush() * dt; }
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
    const wx = Math.cos(wind.a), wy = Math.sin(wind.a);
    outer:
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
      if (pr.type === 'knife') pr.rot += dt * 22;
      if (pr.type === 'knife' || pr.type === 'arrow' || pr.type === 'spear' || pr.type === 'orb') { pr.vx += wx * wind.gust * 140 * dt; pr.vy += wy * wind.gust * 140 * dt; }
      if (pr.life <= 0) { projectiles.splice(i, 1); continue; }
      const sp = Math.hypot(pr.vx, pr.vy), steps = Math.max(1, Math.ceil((sp * dt) / 10));
      for (let s = 0; s < steps; s++) {
        pr.x += (pr.vx * dt) / steps; pr.y += (pr.vy * dt) / steps;
        if (pr.type === 'wave') {
          const list = query(pr.x, pr.y, 40);
          let stop = false; const cut = [];
          for (const o of list) {
            if (o.kind === 0) { if (d2(pr.x, pr.y, o.x, o.y) < (o.cr + 22) ** 2) cut.push(o); }
            else if (o.kind === 1 && !o.low && pr.x > o.x && pr.x < o.x + o.w && pr.y > o.y && pr.y < o.y + o.h) stop = true;
          }
          cut.forEach(cutObstacle);
          for (const e of enemies.slice()) {
            if (pr.hits.has(e)) continue;
            if (d2(pr.x, pr.y, e.x, e.y) < (e.r + 24) ** 2) { pr.hits.add(e); damageEnemy(e, pr.dmg, pr.vx, pr.vy); }
          }
          for (const v of vehicles) {
            if (!v.enemy || v.wreck || pr.hits.has(v)) continue;
            if (d2(pr.x, pr.y, v.x, v.y) < 40 * 40) { pr.hits.add(v); damageCar(v, pr.dmg * 1.5); }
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
            if (d2(pr.x, pr.y, e.x, e.y) < (e.r + 5) ** 2) { damageEnemy(e, pr.dmg, pr.vx, pr.vy); projectiles.splice(i, 1); continue outer; }
          }
          for (const v of vehicles) {
            if (!v.enemy || v.wreck) continue;
            if (d2(pr.x, pr.y, v.x, v.y) < 27 * 27) { damageCar(v, pr.dmg); addParticles(pr.x, pr.y, 4, '#ffcf6b', 80, 0.2, 2); projectiles.splice(i, 1); continue outer; }
          }
        } else {
          const r = player.vehicle ? 26 : 13;
          if (d2(pr.x, pr.y, player.x, player.y) < r * r) {
            if (player.vehicle) damagePlayerCar(pr.dmg * 0.6 * DIFF().dmg);
            hurtPlayer(pr.dmg); projectiles.splice(i, 1); continue outer;
          }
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
      if (k.type === 'coin') {
        if (k.vx || k.vy) { k.x += k.vx * dt; k.y += k.vy * dt; k.vx *= 1 - dt * 5; k.vy *= 1 - dt * 5; if (Math.hypot(k.vx, k.vy) < 4) k.vx = k.vy = 0; }
        const dd = d2(k.x, k.y, p.x, p.y);
        if (dd < 130 * 130 && !k.vx) { const d = Math.sqrt(dd) || 1; k.x += ((p.x - k.x) / d) * 430 * dt; k.y += ((p.y - k.y) / d) * 430 * dt; }
        if (dd < 24 * 24) { const v = Math.max(1, Math.round(k.value * (heroChar().coin || 1))); coins += v; levelCoins += v; sfx('coin'); pickups.splice(i, 1); }
        continue;
      }
      if (d2(k.x, k.y, p.x, p.y) < r * r) {
        if (k.type === 'ammo') {
          if (!p.weapons.includes('gun')) { if (p.stam < STAMINA.max) { p.stam = STAMINA.max; p.exhausted = 0; addText(k.x, k.y - 22, 'ENERGY!', '#ffe082'); sfx('pickup'); pickups.splice(i, 1); } continue; }
          if (p.ammo >= MAX_AMMO) continue;
          p.ammo = Math.min(MAX_AMMO, p.ammo + 20); addText(k.x, k.y - 22, '+20 AMMO', '#ffd36b');
        } else {
          if (p.hp >= p.maxHp) continue;
          p.hp = Math.min(p.maxHp, p.hp + 30); addText(k.x, k.y - 22, '+30 HP', '#7dff9a');
          for (const a of allies) if (a.down <= 0) a.hp = Math.min(a.max, a.hp + 30);
          if (p.vehicle) p.vehicle.hp = Math.min(p.vehicle.max, p.vehicle.hp + 40);
        }
        sfx('pickup'); pickups.splice(i, 1);
      }
    }
  }

  function updateEffects(dt) {
    const wx = Math.cos(wind.a), wy = Math.sin(wind.a), str = wind.base + wind.gust * 1.2;
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      q.life -= dt; if (q.life <= 0) { particles.splice(i, 1); continue; }
      if (q.leaf) { q.rot += q.spin * dt; q.vx += (wx * 140 * str - q.vx) * dt; q.vy += (wy * 140 * str - q.vy) * dt + Math.sin(q.life * 6) * 20 * dt; }
      else { q.vx *= 1 - dt * 4; q.vy *= 1 - dt * 4; }
      q.x += q.vx * dt; q.y += q.vy * dt;
    }
    for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.life -= dt; t.y -= 30 * dt; if (t.life <= 0) texts.splice(i, 1); }
    for (let i = effects.length - 1; i >= 0; i--) { const f = effects[i]; f.t += dt; if (f.t > f.max) effects.splice(i, 1); }
    if (L.burning) for (const h of rects) {
      if (!h.burning || h.dead || !inView(h.x + h.w / 2, h.y + h.h / 2, 100) || Math.random() > 0.6) continue;
      const fx = h.x + rand(10, h.w - 10), fy = h.y + rand(8, h.h - 8);
      particles.push({ x: fx, y: fy, vx: rand(-15, 15) + wx * 40, vy: rand(-80, -35), life: rand(0.4, 0.9), max: 0.9, color: Math.random() < 0.5 ? '#ff9800' : '#ffd54f', size: rand(3, 6) });
      if (Math.random() < 0.3) particles.push({ x: fx, y: fy - 20, vx: wx * 50, vy: -50, life: 1.6, max: 1.6, color: 'rgba(50,40,40,0.45)', size: rand(8, 14) });
    }
  }

  // ======================= DRAWING: PEOPLE =======================
  function drawWeaponAt(w, o) {
    // drawn along +x from the hand
    ctx.lineWidth = 2;
    switch (w) {
      case 'knife':
        shape(() => { ctx.moveTo(2, -2); ctx.lineTo(13, 0); ctx.lineTo(2, 2); ctx.closePath(); }, '#e3e8ee');
        shape(() => rrp(-4, -2, 6, 4, 1), '#6d4c2f'); break;
      case 'cursed': {
        const glow = 0.5 + Math.sin(menuT * 6) * 0.2;
        ctx.fillStyle = `rgba(110,230,255,${glow * 0.5})`; rr(1, -6, 38, 12, 6); ctx.fill();
        shape(() => { ctx.moveTo(4, -2.6); ctx.lineTo(34, -1.5); ctx.lineTo(39, 0); ctx.lineTo(34, 1.5); ctx.lineTo(4, 2.6); ctx.closePath(); }, '#eaffff');
        shape(() => rrp(1, -6, 4, 12, 1.5), '#d4a017');
        shape(() => rrp(-6, -2, 7, 4, 1.5), '#4a2c17'); break;
      }
      case 'sword':
        shape(() => { ctx.moveTo(4, -2); ctx.lineTo(24, -1); ctx.lineTo(28, 0); ctx.lineTo(24, 1); ctx.lineTo(4, 2); ctx.closePath(); }, '#cfd6de');
        shape(() => rrp(-4, -2, 8, 4, 1), '#222'); break;
      case 'club':
        shape(() => rrp(-2, -3, 18, 6, 3), '#6d4c2f'); shape(() => ctx.arc(19, 0, 6, 0, TAU), '#5d4027'); break;
      case 'gun':
        shape(() => rrp(-1, -3, 15, 5, 1.5), '#2f2f33'); shape(() => rrp(0, 1, 5, 7, 1.5), '#5d4027'); break;
      case 'rifle':
        shape(() => rrp(-8, -2.5, 34, 5, 2), '#4a3a28'); shape(() => rrp(8, -2, 20, 3, 1), '#2f2f33'); break;
      case 'bow':
        ctx.strokeStyle = OUT; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(-2, 0, 15, -1.2, 1.2); ctx.stroke();
        ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-2, 0, 15, -1.2, 1.2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(-2 + Math.cos(-1.2) * 15, Math.sin(-1.2) * 15); ctx.lineTo(-2 + Math.cos(1.2) * 15, Math.sin(1.2) * 15); ctx.stroke();
        ctx.strokeStyle = OUT; break;
      case 'spear':
        ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(28, 0); ctx.stroke();
        ctx.strokeStyle = '#8d6e3f'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(28, 0); ctx.stroke();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2;
        shape(() => { ctx.moveTo(27, -4); ctx.lineTo(38, 0); ctx.lineTo(27, 4); ctx.closePath(); }, '#d0d6dc'); break;
    }
    ctx.lineWidth = 2.2;
  }

  // A cartoon person standing at (x,y) with feet on the ground. o = look + pose.
  function drawPerson(x, y, o) {
    const s = o.scale || 1;
    const face = o.face, fx = Math.cos(face), fy = Math.sin(face);
    const dir = Math.abs(fy) > Math.abs(fx) * 0.85 ? (fy > 0 ? 'down' : 'up') : 'side';
    let aim = o.aim === undefined ? face : o.aim;
    const flip = dir === 'side' ? fx < 0 : Math.cos(aim) < -0.05;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ellipse(0, 0, 14, 5);
    if (flip) { ctx.scale(-1, 1); aim = Math.PI - aim; }
    const step = o.moving ? Math.sin(o.walk) : 0;
    const bob = o.moving ? Math.abs(Math.cos(o.walk)) * 1.6 : Math.sin(menuT * 2.2 + x) * 0.5;
    ctx.translate(0, -bob);
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const behind = dir === 'up' || Math.sin(aim) < -0.45;

    if (o.cape) shape(() => { ctx.moveTo(-9, -31); ctx.lineTo(9, -31); ctx.lineTo(14 + step * 2, -2); ctx.lineTo(-14 + step * 2, -2); ctx.closePath(); }, o.cape);
    if (behind) drawArm(o, aim, dir);
    // legs
    if (dir === 'side') {
      for (const k of [-1, 1]) {
        const off = step * 5 * k;
        shape(() => rrp(-3.5 + off, -17, 7, 15, 3), o.bottom);
        shape(() => ctx.ellipse(1.5 + off, -2, 5.2, 2.8, 0, 0, TAU), o.shoes);
      }
    } else {
      for (const k of [-1, 1]) {
        const lift = Math.max(0, step * k) * 3;
        shape(() => rrp(k * 4.5 - 3.5, -17 - lift, 7, 15, 3), o.bottom);
        shape(() => ctx.ellipse(k * 4.5, -2.5 - lift, 4.6, 3, 0, 0, TAU), o.shoes);
      }
    }
    // body
    const bw = dir === 'side' ? 7 : 9.5;
    if (o.dress) shape(() => { ctx.moveTo(-bw + 1, -33); ctx.lineTo(bw - 1, -33); ctx.lineTo(bw + 3, -13); ctx.lineTo(-bw - 3, -13); ctx.closePath(); }, o.top);
    else if (o.coat) shape(() => { ctx.moveTo(-bw, -33); ctx.lineTo(bw, -33); ctx.lineTo(bw + 2, -9); ctx.lineTo(-bw - 2, -9); ctx.closePath(); }, o.top);
    else shape(() => rrp(-bw, -33, bw * 2, 19, 6), o.top);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(-bw + 1, -18); ctx.lineTo(bw - 1, -18); ctx.stroke(); ctx.strokeStyle = OUT;
    // free arm
    if (dir !== 'side') {
      const sw = step * 2.5;
      shape(() => rrp(-bw - 5, -31 + sw, 6, 13, 3), o.top);
      shape(() => ctx.arc(-bw - 2, -17 + sw, 3.2, 0, TAU), o.skin);
    }
    drawHead(o, dir);
    if (!behind) drawArm(o, aim, dir);
    if (o.hit) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; rr(-13, -56, 26, 56, 12); ctx.fill(); }
    ctx.restore();
  }

  function drawArm(o, aim, dir) {
    const sx = dir === 'side' ? 1 : 7.5, sy = -29;
    const ax = Math.cos(aim), ay = Math.sin(aim) * 0.65;
    const hx = sx + ax * 11, hy = sy + 2 + ay * 11;
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = 8.5; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = o.top; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.2;
    if (o.weapon) {
      ctx.save(); ctx.translate(hx, hy);
      let wa = Math.atan2(ay, ax);
      if (o.swing !== undefined && o.swing >= 0) wa += -1.5 + o.swing * 3;
      ctx.rotate(wa);
      drawWeaponAt(o.weapon, o);
      ctx.restore();
    }
    shape(() => ctx.arc(hx, hy, 3.4, 0, TAU), o.skin);
  }

  function drawHead(o, dir) {
    const hy = -43, R = 11;
    const hs = o.hairStyle;
    // hair that sits behind the head
    if (hs === 'long') {
      if (dir === 'down') shape(() => rrp(-12.5, hy - 5, 25, 22, 8), o.hair);
      else if (dir === 'side') {
        ctx.lineWidth = 9; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(-6, hy - 4); ctx.quadraticCurveTo(-16, hy + 2, -14, hy + 16); ctx.stroke();
        ctx.lineWidth = 5.5; ctx.strokeStyle = o.hair; ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = OUT;
      }
    }
    if (hs === 'hood') shape(() => ctx.arc(0, hy + 1, R + 3.5, 0, TAU), o.hair);
    // head
    if (dir === 'up') shape(() => ctx.arc(0, hy, R, 0, TAU), hs === 'bald' ? o.skin : o.hair);
    else shape(() => ctx.arc(0, hy, R, 0, TAU), o.skin);
    if (dir === 'up') {
      if (hs === 'long') shape(() => rrp(-10, hy, 20, 18, 7), o.hair);
      if (hs === 'helm' || hs === 'tricorn') drawHat(o, dir, hy, R);
      return;
    }
    // face
    const ex = dir === 'side' ? [5] : [-4, 4];
    for (const e of ex) {
      ctx.fillStyle = '#1b1b1f'; ellipse(e, hy + 1, 1.9, 2.7);
      ctx.fillStyle = '#fff'; circle(e + 0.6, hy, 0.7);
    }
    if (o.blush) { ctx.fillStyle = 'rgba(255,110,110,0.35)'; for (const e of ex) circle(e + (dir === 'side' ? 0 : e > 0 ? 2 : -2), hy + 5, 2.2); }
    ctx.strokeStyle = OUT; ctx.lineWidth = 1.4; ctx.beginPath();
    if (dir === 'side') { ctx.moveTo(5, hy + 7); ctx.lineTo(8, hy + 6.5); }
    else ctx.arc(0, hy + 5, 2.4, 0.3, Math.PI - 0.3);
    ctx.stroke(); ctx.lineWidth = 2.2;
    if (o.beard) shape(() => { ctx.arc(dir === 'side' ? 3 : 0, hy + 5, 7, 0.1, Math.PI - 0.1); ctx.closePath(); }, o.hair);
    if (o.mask) shape(() => { ctx.arc(dir === 'side' ? 3 : 0, hy + 3, 10, 0.05, Math.PI - 0.05); ctx.closePath(); }, o.mask);
    // hair on top
    switch (hs) {
      case 'long': case 'bob':
        if (dir === 'down') shape(() => { ctx.arc(0, hy, R + 0.8, Math.PI, 0); ctx.lineTo(R + 0.8, hy + (hs === 'bob' ? 6 : 2)); ctx.quadraticCurveTo(5, hy - 3, 0, hy - 5); ctx.quadraticCurveTo(-5, hy - 3, -R - 0.8, hy + (hs === 'bob' ? 6 : 2)); ctx.closePath(); }, o.hair);
        else shape(() => { ctx.arc(0, hy, R + 0.8, Math.PI * 0.55, Math.PI * 1.95); ctx.quadraticCurveTo(2, hy - 6, -2, hy + 2); ctx.closePath(); }, o.hair);
        break;
      case 'short':
        if (dir === 'down') shape(() => { ctx.arc(0, hy, R + 0.6, Math.PI * 1.02, -0.02); ctx.quadraticCurveTo(4, hy - 6, -R, hy - 2); ctx.closePath(); }, o.hair);
        else shape(() => { ctx.arc(0, hy, R + 0.6, Math.PI * 0.7, Math.PI * 1.9); ctx.quadraticCurveTo(0, hy - 6, -4, hy); ctx.closePath(); }, o.hair);
        break;
      case 'hood':
        shape(() => { ctx.arc(0, hy - 1, R + 3.5, Math.PI * 1.05, -0.05); ctx.quadraticCurveTo(0, hy - 8, -R - 3, hy - 2); ctx.closePath(); }, o.hair);
        break;
      case 'helm': case 'tricorn': drawHat(o, dir, hy, R); break;
    }
    if (o.crown) shape(() => { ctx.moveTo(-8, hy - 9); ctx.lineTo(-8, hy - 17); ctx.lineTo(-4, hy - 12); ctx.lineTo(0, hy - 19); ctx.lineTo(4, hy - 12); ctx.lineTo(8, hy - 17); ctx.lineTo(8, hy - 9); ctx.closePath(); }, o.crown);
  }
  function drawHat(o, dir, hy, R) {
    if (o.hairStyle === 'tricorn') {
      shape(() => ctx.ellipse(0, hy - 7, R + 6, 4.5, 0, 0, TAU), '#1c1c20');
      shape(() => { ctx.moveTo(-8, hy - 8); ctx.quadraticCurveTo(0, hy - 20, 8, hy - 8); ctx.closePath(); }, '#26262c');
    } else {
      shape(() => { ctx.arc(0, hy - 2, R + 1.5, Math.PI, 0); ctx.lineTo(R + 1.5, hy + 1); ctx.lineTo(-R - 1.5, hy + 1); ctx.closePath(); }, '#5f6670');
      shape(() => { ctx.moveTo(-2, hy - 13); ctx.quadraticCurveTo(-10, hy - 26, 4, hy - 24); ctx.quadraticCurveTo(2, hy - 18, 2, hy - 13); ctx.closePath(); }, '#c62828');
      ctx.fillStyle = '#ffd23f'; circle(0, hy - 6, 2.2);
    }
  }

  // Straight-down view of a person (Ninja Assassin style): head and hair, shoulders, swinging arms, stepping feet, weapon in hand.
  function drawTop(x, y, a, o) {
    const s = (o.scale || 1) * 1.3;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(2.5, 3.5, 13, 11);
    ctx.rotate(a);
    ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const st = o.moving ? Math.sin(o.walk) : 0;
    shape(() => ctx.ellipse(st * 5.5, -5.5, 5, 3.3, 0, 0, TAU), o.shoes);
    shape(() => ctx.ellipse(-st * 5.5, 5.5, 5, 3.3, 0, 0, TAU), o.shoes);
    if (o.cape) shape(() => { ctx.moveTo(-3, -11); ctx.quadraticCurveTo(-20, -st * 3, -18, 0); ctx.quadraticCurveTo(-20, st * 3, -3, 11); ctx.closePath(); }, o.cape);
    const sw = -st * 4.5;
    shape(() => ctx.ellipse(1 + sw, -11.5, 5, 3.4, 0.2, 0, TAU), o.top);
    shape(() => ctx.arc(5.5 + sw * 1.2, -12.5, 2.9, 0, TAU), o.skin);
    shape(() => ctx.ellipse(0, 0, 8.5, 13, 0, 0, TAU), o.hit ? '#ffffff' : o.top);
    if (o.tartan && !o.hit) {
      ctx.strokeStyle = 'rgba(200,40,40,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let k = -9; k <= 9; k += 4.5) { ctx.moveTo(-7, k); ctx.lineTo(7, k); } for (let k = -5; k <= 5; k += 5) { ctx.moveTo(k, -11); ctx.lineTo(k, 11); }
      ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
    }
    if (o.hairStyle === 'helm' && !o.hit) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ellipse(-2, -4, 4, 6); }
    // weapon arm
    ctx.save(); ctx.translate(1, 8.5);
    if (o.swing !== undefined && o.swing >= 0) ctx.rotate(-1.5 + o.swing * 3);
    shape(() => ctx.ellipse(4, 0.5, 5, 3.4, 0, 0, TAU), o.top);
    if (o.weapon) { ctx.save(); ctx.translate(9, 0); drawWeaponAt(o.weapon); ctx.restore(); ctx.lineWidth = 1.6; }
    shape(() => ctx.arc(9, 0, 3, 0, TAU), o.skin);
    ctx.restore();
    // head
    const hs = o.hairStyle;
    if (hs === 'long') {
      ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(-12, st * 2, -19, -1 + st * 2.5); ctx.stroke();
      ctx.lineWidth = 3.8; ctx.strokeStyle = o.hair; ctx.stroke(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUT;
      ctx.fillStyle = '#c62828'; circle(-19, -1 + st * 2.5, 1.9);
    }
    if (hs === 'hood') shape(() => { ctx.moveTo(-15, 0); ctx.lineTo(-3, -7); ctx.lineTo(-3, 7); ctx.closePath(); }, o.hair);
    if (hs !== 'helm') shape(() => ctx.ellipse(6.5, 0, 3.2, 4.4, 0, 0, TAU), o.skin);
    const hc = hs === 'bald' ? o.skin : hs === 'helm' ? '#9aa3ad' : hs === 'tricorn' ? '#1c1c20' : o.hair;
    shape(() => ctx.arc(0, 0, hs === 'hood' ? 8.6 : hs === 'bob' ? 8.3 : 7.6, 0, TAU), o.hit ? '#ffffff' : hc);
    if (hs === 'long' || hs === 'bob' || hs === 'short') { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(5, 0); ctx.stroke(); ctx.strokeStyle = OUT; }
    if (hs === 'bald') { ctx.fillStyle = 'rgba(255,255,255,0.35)'; circle(-2, -2.5, 2.4); }
    if (o.mask) shape(() => ctx.ellipse(7.2, 0, 2.6, 4.8, 0, 0, TAU), o.mask);
    if (hs === 'tricorn') shape(() => { ctx.moveTo(11, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.closePath(); }, '#26262c');
    if (hs === 'helm') {
      ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-14, st * 2); ctx.stroke();
      ctx.strokeStyle = '#c62828'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
      ctx.fillStyle = '#1b1b1f'; ctx.fillRect(5, -3.5, 2, 7);
    }
    if (o.beard) shape(() => ctx.ellipse(8.4, 0, 2.4, 4.2, 0, 0, TAU), o.hair);
    if (o.crown) { ctx.fillStyle = o.crown; for (let k = 0; k < 6; k++) { const an = (k / 6) * TAU; shape(() => ctx.arc(Math.cos(an) * 5.6, Math.sin(an) * 5.6, 1.9, 0, TAU), o.crown); } }
    ctx.restore();
  }

  function drawWolf(e) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1.2, 1.2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(3, 4, 17, 9);
    ctx.rotate(e.angle);
    ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const sw = e.moving ? Math.sin(e.walk) * 3 : 0, col = e.hitT > 0 ? '#ffffff' : '#7a7a80', dark = '#56565c';
    for (const [lx, ly, ph] of [[8, -6, 1], [8, 6, -1], [-8, -6, -1], [-8, 6, 1]]) shape(() => ctx.ellipse(lx + sw * ph, ly, 3.2, 2.6, 0, 0, TAU), dark);
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-22, sw * 1.3); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.strokeStyle = col; ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
    shape(() => ctx.ellipse(0, 0, 14, 7.5, 0, 0, TAU), col);
    shape(() => ctx.arc(13, 0, 6, 0, TAU), col);
    shape(() => ctx.ellipse(19, 0, 4.5, 3, 0, 0, TAU), dark);
    shape(() => { ctx.moveTo(10, -4); ctx.lineTo(12, -10); ctx.lineTo(15, -4); ctx.closePath(); }, col);
    shape(() => { ctx.moveTo(10, 4); ctx.lineTo(12, 10); ctx.lineTo(15, 4); ctx.closePath(); }, col);
    ctx.fillStyle = '#ffd54f'; circle(16, -2.6, 1.3); circle(16, 2.6, 1.3);
    ctx.restore();
  }

  function drawVines(x, y, r) {
    ctx.lineCap = 'round';
    const paths = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + x * 0.01;
      paths.push([x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5, x + Math.cos(a + 0.9) * r, y + Math.sin(a + 0.9) * r, x + Math.cos(a + 1.7) * r * 0.5, y + Math.sin(a + 1.7) * r * 0.5]);
    }
    ctx.strokeStyle = OUT; ctx.lineWidth = 5;
    for (const p of paths) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[2], p[3], p[4], p[5]); ctx.stroke(); }
    ctx.strokeStyle = '#43a047'; ctx.lineWidth = 3;
    for (const p of paths) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[2], p[3], p[4], p[5]); ctx.stroke(); }
    ctx.fillStyle = '#7ddc6a'; for (const p of paths) ellipse(p[2], p[3], 3.5, 2.2);
    ctx.lineWidth = 2; ctx.strokeStyle = OUT;
  }

  // ======================= DRAWING: WORLD =======================
  const view = { x0: 0, y0: 0, x1: 0, y1: 0 };
  function inView(x, y, m) { return x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m; }

  function drawGround() {
    ctx.fillStyle = grassPat; ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    for (const c of L.clearings || []) {
      if (!inView(c.x, c.y, c.r)) continue;
      ctx.fillStyle = L.ground === 'forest' ? 'rgba(130,170,80,0.3)' : 'rgba(0,0,0,0.05)'; circle(c.x, c.y, c.r);
    }
  }
  function drawRoads() {
    for (const r of roads) {
      if (r.x > view.x1 || r.y > view.y1 || r.x + r.w < view.x0 || r.y + r.h < view.y0) continue;
      const vert = r.h > r.w;
      if (r.type === 'asphalt') { ctx.fillStyle = '#b0b4ba'; ctx.fillRect(r.x - (vert ? 8 : 0), r.y - (vert ? 0 : 8), r.w + (vert ? 16 : 0), r.h + (vert ? 0 : 16)); }
      if (r.type === 'dirt') { ctx.fillStyle = 'rgba(80,60,30,0.35)'; ctx.fillRect(r.x - (vert ? 4 : 0), r.y - (vert ? 0 : 4), r.w + (vert ? 8 : 0), r.h + (vert ? 0 : 8)); }
    }
    for (const r of roads) {
      if (r.x > view.x1 || r.y > view.y1 || r.x + r.w < view.x0 || r.y + r.h < view.y0) continue;
      ctx.fillStyle = r.type === 'asphalt' ? '#44474d' : r.type === 'stone' ? '#b3a998' : '#9a7a4a';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      const vert = r.h > r.w;
      if (r.type === 'dirt') {
        ctx.fillStyle = 'rgba(90,65,35,0.35)';
        if (vert) { ctx.fillRect(r.x + 28, r.y, 10, r.h); ctx.fillRect(r.x + r.w - 38, r.y, 10, r.h); }
        else { ctx.fillRect(r.x, r.y + 28, r.w, 10); ctx.fillRect(r.x, r.y + r.h - 38, r.w, 10); }
      } else if (r.type === 'stone') {
        ctx.strokeStyle = 'rgba(80,70,60,0.3)'; ctx.lineWidth = 2;
        for (let y = Math.max(r.y, Math.floor(view.y0 / 24) * 24); y < Math.min(r.y + r.h, view.y1); y += 24) { ctx.beginPath(); ctx.moveTo(Math.max(r.x, view.x0), y); ctx.lineTo(Math.min(r.x + r.w, view.x1), y); ctx.stroke(); }
        for (let x = Math.max(r.x, Math.floor(view.x0 / 30) * 30); x < Math.min(r.x + r.w, view.x1); x += 30) for (let y = Math.max(r.y, Math.floor(view.y0 / 24) * 24); y < Math.min(r.y + r.h, view.y1); y += 24) { ctx.beginPath(); ctx.moveTo(x + ((y / 24) % 2) * 15, y); ctx.lineTo(x + ((y / 24) % 2) * 15, y + 24); ctx.stroke(); }
      } else {
        ctx.fillStyle = '#f2f2f2';
        if (vert) for (let y = Math.max(r.y, Math.floor(view.y0 / 60) * 60); y < Math.min(r.y + r.h, view.y1); y += 60) { if (!onCross(r.x + r.w / 2, y, r)) ctx.fillRect(r.x + r.w / 2 - 2, y, 4, 30); }
        else for (let x = Math.max(r.x, Math.floor(view.x0 / 60) * 60); x < Math.min(r.x + r.w, view.x1); x += 60) { if (!onCross(x, r.y + r.h / 2, r)) ctx.fillRect(x, r.y + r.h / 2 - 2, 30, 4); }
      }
    }
  }
  function onCross(x, y, self) { for (const r of roads) if (r !== self && x > r.x - 20 && x < r.x + r.w + 20 && y > r.y - 20 && y < r.y + r.h + 20) return true; return false; }

  function drawWater() {
    const t = menuT;
    for (const rv of rivers) {
      if (rv.y > view.y1 + 20 || rv.y + rv.h < view.y0 - 20) continue;
      ctx.fillStyle = '#c9ae78'; ctx.fillRect(view.x0, rv.y - 14, view.x1 - view.x0, rv.h + 28);
      ctx.fillStyle = '#2f7fbf'; ctx.fillRect(view.x0, rv.y, view.x1 - view.x0, rv.h);
      ctx.fillStyle = '#3f95d4'; ctx.fillRect(view.x0, rv.y + rv.h * 0.25, view.x1 - view.x0, rv.h * 0.5);
      ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(view.x0, rv.y); ctx.lineTo(view.x1, rv.y); ctx.moveTo(view.x0, rv.y + rv.h); ctx.lineTo(view.x1, rv.y + rv.h); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2.5;
      for (let row = 0; row < 4; row++) {
        const y = rv.y + 24 + row * (rv.h - 48) / 3;
        ctx.beginPath();
        for (let x = Math.floor(view.x0 / 50) * 50; x < view.x1; x += 50) {
          const ox = ((t * (30 + wind.base * 40) + row * 17) % 50);
          ctx.moveTo(x + ox, y); ctx.quadraticCurveTo(x + ox + 8, y - 5, x + ox + 16, y);
        }
        ctx.stroke();
      }
    }
    ctx.lineWidth = 2.2;
    for (const b of bridges) {
      if (!inView(b.x + b.w / 2, b.y + b.h / 2, b.h)) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(b.x + 6, b.y + 8, b.w, b.h);
      ctx.strokeStyle = OUT; ctx.fillStyle = '#a0692f'; ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7d4f22'; for (let y = b.y + 6; y < b.y + b.h; y += 15) ctx.fillRect(b.x + 2, y, b.w - 4, 3);
      ctx.fillStyle = '#5d3a17'; ctx.fillRect(b.x - 5, b.y, 7, b.h); ctx.fillRect(b.x + b.w - 2, b.y, 7, b.h);
    }
  }
  function drawStumps() {
    ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    for (const s of stumps) {
      if (!inView(s.x, s.y, 20)) continue;
      shape(() => ctx.arc(s.x, s.y, s.r + 2, 0, TAU), '#6d4c2f');
      shape(() => ctx.arc(s.x, s.y, s.r, 0, TAU), '#d7b47a');
      ctx.strokeStyle = 'rgba(110,80,40,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.55, 0, TAU); ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    }
  }
  function drawPickups() {
    ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    for (const k of pickups) {
      if (!inView(k.x, k.y, 30)) continue;
      if (k.life < 5 && Math.floor(k.life * 6) % 2 === 0) continue;
      const s = 1 + Math.sin(k.bob) * 0.08;
      ctx.save(); ctx.translate(k.x, k.y); ctx.scale(s, s);
      if (k.type === 'coin') {
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(2, 3, 8, 6);
        const sq = Math.abs(Math.cos(k.bob * 0.8));
        shape(() => ctx.ellipse(0, 0, 8 * (0.35 + 0.65 * sq), 8, 0, 0, TAU), '#ffc928');
        if (sq > 0.5) { ctx.fillStyle = '#a66b00'; ctx.font = '900 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('£', 0, 3.5); }
        ctx.restore(); continue;
      }
      ctx.fillStyle = k.type === 'ammo' ? 'rgba(255,210,90,0.3)' : 'rgba(120,255,150,0.3)'; circle(0, 0, 18);
      if (k.type === 'ammo') {
        if (player && !player.weapons.includes('gun')) {
          shape(() => rrp(-9, -9, 18, 18, 5), '#ffd54f');
          ctx.fillStyle = OUT; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('⚡', 0, 4);
        } else {
          shape(() => rrp(-11, -8, 22, 16, 3), '#5b6b2e');
          ctx.fillStyle = '#ffd54f'; for (let i = -7; i <= 5; i += 6) ctx.fillRect(i, -5, 3, 10);
        }
      } else {
        shape(() => rrp(-11, -9, 22, 18, 4), '#ffffff');
        ctx.fillStyle = '#e53935'; ctx.fillRect(-2.5, -6, 5, 12); ctx.fillRect(-6, -2.5, 12, 5);
      }
      ctx.restore();
    }
  }

  function drawTree(t) {
    const str = wind.base + wind.gust * 1.3;
    const sx = Math.sin(menuT * 1.7 + t.phase) * str * 2.5 + Math.cos(wind.a) * wind.gust * 6;
    const sy = Math.cos(menuT * 1.3 + t.phase) * str * 1.5 + Math.sin(wind.a) * wind.gust * 6;
    const cx = t.x + sx, cy = t.y + sy, p = player;
    const near = p && d2(p.x, p.y, t.x, t.y) < (t.r + 18) * (t.r + 18);
    ctx.globalAlpha = near ? 0.5 : 0.96;
    ctx.strokeStyle = OUT; ctx.lineWidth = 4;
    ctx.beginPath();
    for (const b of t.blobs) { ctx.moveTo(cx + b.dx + b.r, cy + b.dy * 1.4); ctx.arc(cx + b.dx, cy + b.dy * 1.4, b.r, 0, TAU); }
    ctx.moveTo(cx + t.r * 0.72, cy); ctx.arc(cx, cy, t.r * 0.72, 0, TAU);
    ctx.stroke(); ctx.fillStyle = t.c1; ctx.fill();
    ctx.fillStyle = t.c2; ctx.beginPath(); ctx.arc(cx - t.r * 0.25, cy - t.r * 0.25, t.r * 0.42, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(cx - t.r * 0.35, cy - t.r * 0.35, t.r * 0.15, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.lineWidth = 2;
  }
  function drawRock(t) {
    ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    shape(() => ctx.arc(t.x, t.y, t.r, 0, TAU), t.shade);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; circle(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.4);
  }

  function drawRect(b) {
    ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    if (b.type === 'fence') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(b.x + 4, b.y + 5, b.w, b.h);
      shape(() => ctx.rect(b.x, b.y + b.h / 2 - 3, b.w, 6), '#a0692f');
      for (let x = b.x + 2; x < b.x + b.w - 4; x += 18) shape(() => rrp(x, b.y, 8, b.h, 2), '#8a5a30');
      return;
    }
    if (b.type === 'barricade') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(b.x + 5, b.y + 6, b.w, b.h);
      shape(() => rrp(b.x, b.y, b.w, b.h, 4), '#8a5a30');
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(b.x + 4, b.y + 3); ctx.lineTo(b.x + b.w - 4, b.y + b.h - 3); ctx.moveTo(b.x + b.w - 4, b.y + 3); ctx.lineTo(b.x + 4, b.y + b.h - 3); ctx.stroke();
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(b.x + 9, b.y + 11, b.w, b.h);
    if (b.type === 'citywall') {
      shape(() => ctx.rect(b.x, b.y, b.w, b.h), '#9a9184');
      ctx.fillStyle = '#b5ab9c'; ctx.fillRect(b.x, b.y + 12, b.w, b.h - 24);
      for (let x = b.x + 3; x < b.x + b.w - 14; x += 24) { shape(() => ctx.rect(x, b.y, 14, 10), '#857c70'); shape(() => ctx.rect(x, b.y + b.h - 10, 14, 10), '#857c70'); }
      return;
    }
    if (b.type === 'gate') {
      shape(() => ctx.rect(b.x, b.y, b.w, b.h), '#6d4420');
      ctx.fillStyle = '#5a3818'; for (let x = b.x + 5; x < b.x + b.w; x += 14) ctx.fillRect(x, b.y + 3, 7, b.h - 6);
      ctx.fillStyle = '#2b2b2b'; ctx.fillRect(b.x, b.y + 7, b.w, 4); ctx.fillRect(b.x, b.y + b.h - 11, b.w, 4);
      return;
    }
    const cottage = b.type === 'cottage', horiz = b.w >= b.h;
    if (cottage) {
      shape(() => rrp(b.x, b.y, b.w, b.h, 12), b.burning ? '#6a4a28' : '#d4aa5a');
      ctx.strokeStyle = b.burning ? 'rgba(30,15,5,0.5)' : 'rgba(130,90,30,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath();
      if (horiz) for (let x = b.x + 6; x < b.x + b.w - 4; x += 8) { ctx.moveTo(x, b.y + 4); ctx.lineTo(x, b.y + b.h - 4); }
      else for (let y = b.y + 6; y < b.y + b.h - 4; y += 8) { ctx.moveTo(b.x + 4, y); ctx.lineTo(b.x + b.w - 4, y); }
      ctx.stroke();
      ctx.strokeStyle = OUT; ctx.lineWidth = 3.5; ctx.beginPath();
      if (horiz) { ctx.moveTo(b.x + 10, b.y + b.h / 2); ctx.lineTo(b.x + b.w - 10, b.y + b.h / 2); } else { ctx.moveTo(b.x + b.w / 2, b.y + 10); ctx.lineTo(b.x + b.w / 2, b.y + b.h - 10); }
      ctx.stroke(); ctx.lineWidth = 2;
      shape(() => ctx.rect(b.x + b.w * 0.72, b.y + b.h * 0.18, 12, 12), '#8d6e63');
    } else {
      shape(() => ctx.rect(b.x, b.y, b.w, b.h), b.roof);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.2; ctx.beginPath();
      if (horiz) for (let y = b.y + 7; y < b.y + b.h; y += 8) { ctx.moveTo(b.x + 2, y); ctx.lineTo(b.x + b.w - 2, y); }
      else for (let x = b.x + 7; x < b.x + b.w; x += 8) { ctx.moveTo(x, b.y + 2); ctx.lineTo(x, b.y + b.h - 2); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3; ctx.beginPath();
      if (horiz) { ctx.moveTo(b.x + 4, b.y + b.h / 2); ctx.lineTo(b.x + b.w - 4, b.y + b.h / 2); } else { ctx.moveTo(b.x + b.w / 2, b.y + 4); ctx.lineTo(b.x + b.w / 2, b.y + b.h - 4); }
      ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      shape(() => ctx.rect(b.x + 10, b.y + 10, 12, 12), '#8d5a4a');
    }
    if (b.home && !b.burning) {
      ctx.fillStyle = '#ffd23f'; ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeText('HOME', b.x + b.w / 2, b.y + b.h / 2 + 5); ctx.fillText('HOME', b.x + b.w / 2, b.y + b.h / 2 + 5); ctx.lineWidth = 2;
    }
    if (b.burning) {
      for (let k = 0; k < 5; k++) {
        const fx = b.x + b.w * (0.15 + (k % 3) * 0.33), fy = b.y + b.h * (k < 3 ? 0.35 : 0.7) + (k > 2 ? 0 : 0);
        const f = 0.8 + Math.sin(menuT * 12 + k * 2 + b.flick) * 0.25;
        ctx.fillStyle = 'rgba(255,109,0,0.85)'; circle(fx, fy, 13 * f);
        ctx.fillStyle = 'rgba(255,213,79,0.9)'; circle(fx + Math.sin(menuT * 9 + k) * 2, fy, 6.5 * f);
      }
    }
  }

  function drawVehicle(v) {
    const T = VEHICLES[v.type], w = T.w, h = T.h;
    if (!inView(v.x, v.y, w)) return;
    ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.angle);
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(-w / 2 + 5, -h / 2 + 7, w, h, 8); ctx.fill();
    for (const sx of [-w * 0.3, w * 0.28]) { shape(() => rrp(sx - 7, -h / 2 - 4, 14, 7, 2), '#1c1c1c'); shape(() => rrp(sx - 7, h / 2 - 3, 14, 7, 2), '#1c1c1c'); }
    const body = v.wreck ? '#3a3533' : v.hitT > 0 ? '#ffffff' : v.color;
    shape(() => rrp(-w / 2, -h / 2, w, h, v.type === 'jeep' ? 6 : 10), body);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; rr(-w / 2 + 4, -h / 2 + 3, w - 8, h / 2 - 4, 6); ctx.fill();
    if (v.type === 'raider' && !v.wreck) { ctx.fillStyle = '#c62828'; ctx.fillRect(-w / 2 + 2, -3, w - 4, 6); }
    if (v.type === 'jeep') {
      shape(() => rrp(-w * 0.36, -h / 2 + 4, w * 0.46, h - 8, 3), v.wreck ? '#222' : '#2b3a26');
      shape(() => rrp(w * 0.12, -h / 2 + 4, 6, h - 8, 2), '#9cd3ff');
      shape(() => ctx.arc(-w / 2 - 3, 0, 6, 0, TAU), '#1c1c1c');
      if (v === player.vehicle) {
        const hl = heroLook();
        shape(() => ctx.arc(-w * 0.02, -h * 0.2, 5.5, 0, TAU), hl.hairStyle === 'helm' ? '#9aa3ad' : hl.hair);
        allies.forEach((a, i) => shape(() => ctx.arc(-w * 0.24, (i ? 1 : -1) * h * 0.2, 5, 0, TAU), LOOKS[a.key].hair));
      }
    } else {
      shape(() => rrp(w * 0.06, -h / 2 + 4, w * 0.17, h - 8, 3), v.wreck ? '#222' : '#9cd3ff');
      shape(() => rrp(-w * 0.26, -h / 2 + 4, w * 0.32, h - 8, 3), v.wreck ? '#2a2a2a' : 'rgba(0,0,0,0.3)');
      shape(() => rrp(-w * 0.4, -h / 2 + 5, w * 0.12, h - 10, 3), v.wreck ? '#222' : '#7fb6e0');
      if (v.type === 'raider' && !v.wreck) { ctx.fillStyle = '#24242c'; circle(-w * 0.08, -h * 0.18, 5); circle(-w * 0.2, h * 0.18, 5); }
    }
    ctx.fillStyle = '#fff6b0'; ctx.fillRect(w / 2 - 4, -h / 2 + 3, 4, 6); ctx.fillRect(w / 2 - 4, h / 2 - 9, 4, 6);
    ctx.fillStyle = '#c62828'; ctx.fillRect(-w / 2, -h / 2 + 3, 3, 5); ctx.fillRect(-w / 2, h / 2 - 8, 3, 5);
    ctx.restore();
    if (v.rootT > 0) drawVines(v.x, v.y, 24);
    if ((v.enemy && !v.wreck && v.hp < v.max) || (v === player.vehicle && v.hp < v.max)) {
      const bw = 44;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(v.x - bw / 2, v.y - 34, bw, 5);
      ctx.fillStyle = v.enemy ? '#ff4d4d' : '#4fc3f7'; ctx.fillRect(v.x - bw / 2, v.y - 34, bw * Math.max(0, v.hp / v.max), 5);
    }
  }

  function enemyLook(e) {
    if (e.kind === 'raider') return LOOKS.raider;
    if (e.kind === 'gunner') return LOOKS.gunner;
    if (e.kind === 'brute') return LOOKS.brute;
    return LOOKS.warden;
  }
  function drawEnemy(e) {
    if (e.rootT > 0) drawVines(e.x, e.y, e.r + 6);
    if (e.kind === 'wolf') drawWolf(e);
    else {
      const look = enemyLook(e);
      const weapon = e.kind === 'gunner' ? 'rifle' : e.kind === 'brute' ? 'club' : 'sword';
      const scale = e.kind === 'brute' ? 1.35 : e.kind === 'boss' ? 1.7 : 1;
      drawTop(e.x, e.y, e.angle, { ...look, walk: e.walk, moving: e.moving, weapon, hit: e.hitT > 0, scale, swing: e.slashT > 0 && weapon !== 'rifle' ? 1 - e.slashT / 0.2 : undefined });
    }
    if (e.hp < e.max && e.kind !== 'boss') {
      const w = e.r * 2.6, top = e.kind === 'brute' ? 36 : e.kind === 'wolf' ? 22 : 28;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(e.x - w / 2, e.y - top, w, 4);
      ctx.fillStyle = '#ff4d4d'; ctx.fillRect(e.x - w / 2, e.y - top, w * Math.max(0, e.hp / e.max), 4);
    }
  }
  function drawAlly(a) {
    const look = LOOKS[a.key], D = ALLIES[a.key];
    ctx.globalAlpha = a.down > 0 ? 0.45 : 1;
    drawTop(a.x, a.y, a.aim === undefined ? a.angle : a.aim, { ...look, walk: a.walk, moving: a.moving, weapon: D.weapon, hit: a.hurtT > 0 });
    ctx.globalAlpha = 1;
    const w = 28;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(a.x - w / 2, a.y - 28, w, 4);
    ctx.fillStyle = a.down > 0 ? '#888' : '#66bb6a'; ctx.fillRect(a.x - w / 2, a.y - 28, w * (a.down > 0 ? 1 - a.down / 7 : a.hp / a.max), 4);
  }
  function drawHero() {
    const p = player;
    if (p.vehicle || state === 'dead') return;
    if (p.weapon === 'sword') { ctx.fillStyle = 'rgba(120,230,255,0.16)'; circle(p.x, p.y, 24); }
    drawTop(p.x, p.y, p.aim, {
      ...heroLook(), walk: p.walk, moving: p.moving,
      weapon: p.weapon === 'sword' ? 'cursed' : p.weapon, hit: p.hurtT > 0.15, swing: p.swingT > 0 ? 1 - p.swingT / 0.25 : undefined,
    });
  }

  function heroHidden() { return false; }
  function drawProjectiles() {
    ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    for (const pr of projectiles) {
      if (!inView(pr.x, pr.y, 40)) continue;
      if (pr.type === 'wave') {
        const f = pr.life / pr.max;
        ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.rot);
        ctx.globalAlpha = 0.35 + f * 0.4; ctx.strokeStyle = '#6fe3ff'; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(-20, 0, 32, -1.05, 1.05); ctx.stroke();
        ctx.globalAlpha = 0.7 + f * 0.3; ctx.strokeStyle = '#f2ffff'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(-20, 0, 32, -1.0, 1.0); ctx.stroke();
        ctx.globalAlpha = 1; ctx.restore(); ctx.strokeStyle = OUT;
      } else if (pr.type === 'knife') {
        ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.rot); drawWeaponAt('knife'); ctx.restore();
      } else if (pr.type === 'arrow' || pr.type === 'spear') {
        const len = pr.type === 'spear' ? 26 : 16;
        ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.rot);
        ctx.lineWidth = pr.type === 'spear' ? 5 : 4; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(0, 0); ctx.stroke();
        ctx.strokeStyle = pr.type === 'spear' ? '#8d6e3f' : '#d7b47a'; ctx.lineWidth = pr.type === 'spear' ? 2.6 : 2; ctx.stroke();
        ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
        shape(() => { ctx.moveTo(0, -3.5); ctx.lineTo(7, 0); ctx.lineTo(0, 3.5); ctx.closePath(); }, '#d0d6dc');
        if (pr.type === 'arrow') { ctx.fillStyle = '#e53935'; ctx.fillRect(-len, -3, 5, 6); }
        ctx.restore();
      } else if (pr.type === 'orb') {
        ctx.fillStyle = 'rgba(200,40,60,0.45)'; circle(pr.x, pr.y, 9);
        shape(() => ctx.arc(pr.x, pr.y, 4.5, 0, TAU), '#ff8a80');
      } else {
        const sp = Math.hypot(pr.vx, pr.vy), tx = (pr.vx / sp) * 12, ty = (pr.vy / sp) * 12;
        ctx.strokeStyle = pr.owner === 'e' ? '#ff6b3d' : '#ffe08a'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(pr.x - tx, pr.y - ty); ctx.lineTo(pr.x, pr.y); ctx.stroke(); ctx.strokeStyle = OUT;
      }
    }
    ctx.lineWidth = 2;
  }
  function drawEffects() {
    for (const f of effects) {
      const k = f.t / f.max;
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#7ddc6a'; ctx.lineWidth = 8 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.3 + k * 0.7), 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function drawParticles() {
    for (const q of particles) {
      if (!inView(q.x, q.y, 10)) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, q.life / q.max * 1.5));
      ctx.fillStyle = q.color;
      if (q.leaf) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ellipse(0, 0, 4.5, 2.2); ctx.restore(); }
      else ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
    }
    ctx.globalAlpha = 1;
  }
  function drawWorldMarkers() {
    if (nearVehicle && state === 'play') {
      const b = Math.sin(menuT * 6) * 4;
      ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      shape(() => { ctx.moveTo(nearVehicle.x - 9, nearVehicle.y - 38 + b); ctx.lineTo(nearVehicle.x + 9, nearVehicle.y - 38 + b); ctx.lineTo(nearVehicle.x, nearVehicle.y - 26 + b); ctx.closePath(); }, '#ffd23f');
    }
    const g = goalTarget();
    if (g) {
      const pulse = 1 + Math.sin(menuT * 4) * 0.08;
      ctx.strokeStyle = 'rgba(255,210,63,0.85)'; ctx.lineWidth = 4; ctx.setLineDash([12, 9]);
      ctx.beginPath(); ctx.arc(g.x, g.y, (g.r || 60) * pulse, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.textAlign = 'center'; ctx.font = '900 15px system-ui, sans-serif'; ctx.lineWidth = 3.5; ctx.strokeStyle = OUT;
    for (const t of texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.strokeText(t.text, t.x, t.y); ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1; ctx.lineWidth = 2;
  }
  function goalTarget() {
    if (!curStep || dialog) return null;
    if (curStep.reach) return { x: curStep.reach.x, y: curStep.reach.y, r: curStep.reach.r || 70 };
    if (curStep.drive) {
      let best = null, bd = Infinity;
      for (const v of vehicles) { if (v.enemy || v.wreck) continue; const dd = d2(v.x, v.y, player.x, player.y); if (dd < bd) { bd = dd; best = v; } }
      return best ? { x: best.x, y: best.y, r: 45 } : null;
    }
    return null;
  }
  function drawLighting() {
    if (L.night) {
      const g = ctx.createRadialGradient(player.x, player.y, 90, player.x, player.y, 480);
      g.addColorStop(0, 'rgba(10,12,40,0.12)'); g.addColorStop(1, 'rgba(10,12,40,0.66)');
      ctx.fillStyle = g; ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
      ctx.globalCompositeOperation = 'lighter';
      for (const h of rects) {
        if (!h.burning || h.dead || !inView(h.x + h.w / 2, h.y + h.h / 2, 180)) continue;
        const cx = h.x + h.w / 2, cy = h.y + h.h / 2, f = 0.85 + Math.sin(menuT * 11 + h.flick) * 0.12;
        const fg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 170 * f);
        fg.addColorStop(0, 'rgba(255,120,30,0.42)'); fg.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = fg; ctx.fillRect(cx - 180, cy - 180, 360, 360);
      }
      for (const pr of projectiles) if (pr.type === 'wave') {
        const fg = ctx.createRadialGradient(pr.x, pr.y, 5, pr.x, pr.y, 90);
        fg.addColorStop(0, 'rgba(120,230,255,0.4)'); fg.addColorStop(1, 'rgba(120,230,255,0)');
        ctx.fillStyle = fg; ctx.fillRect(pr.x - 90, pr.y - 90, 180, 180);
      }
      ctx.globalCompositeOperation = 'source-over';
    } else if (L.dusk) {
      ctx.fillStyle = 'rgba(255,110,40,0.12)'; ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
      ctx.fillStyle = 'rgba(40,10,40,0.1)'; ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    }
  }
  function drawWindStreaks() {
    if (settings.quality === 'low') return;
    const str = wind.base + wind.gust * 1.3;
    if (str < 0.15) return;
    const wx = Math.cos(wind.a), wy = Math.sin(wind.a);
    const n = Math.floor(8 + str * 22);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const sp = 260 + (i % 5) * 60;
      const px = ((i * 137.5 + menuT * sp * wx) % (W + 200) + W + 200) % (W + 200) - 100;
      const py = ((i * 89.3 + menuT * sp * wy) % (H + 200) + H + 200) % (H + 200) - 100;
      const len = 14 + str * 26;
      ctx.globalAlpha = 0.25 + str * 0.25;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + wx * len * 0.5 - wy * 4, py + wy * len * 0.5 + wx * 4, px + wx * len, py + wy * len); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function renderWorld() {
    const z = cam.zoom, sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    view.x0 = cam.x - W / 2 / z - 30; view.x1 = cam.x + W / 2 / z + 30;
    view.y0 = cam.y - H / 2 / z - 30; view.y1 = cam.y + H / 2 / z + 30;
    ctx.save();
    ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y);
    drawGround(); drawRoads(); drawWater(); drawStumps(); drawEffects(); drawPickups();
    // straight-down view: shadows, rocks and roofs, then vehicles and people, then tree tops above them
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (const t of trees) if (!t.dead && t.type === 'tree' && inView(t.x, t.y, t.r + 20)) circle(t.x + 8, t.y + 10, t.r);
    for (const t of trees) if (!t.dead && t.type === 'rock' && inView(t.x, t.y, t.r + 10)) drawRock(t);
    for (const b of rects) if (!b.dead && b.x < view.x1 + 20 && b.x + b.w > view.x0 - 20 && b.y < view.y1 + 20 && b.y + b.h > view.y0 - 20) drawRect(b);
    for (const v of vehicles) drawVehicle(v);
    for (const e of enemies) if (inView(e.x, e.y, 60)) drawEnemy(e);
    for (const a of allies) if (!a.inCar && inView(a.x, a.y, 40)) drawAlly(a);
    drawHero();
    drawProjectiles(); drawParticles();
    for (const t of trees) if (!t.dead && t.type === 'tree' && inView(t.x, t.y, t.r + 20)) drawTree(t);
    drawLighting(); drawWorldMarkers();
    ctx.restore();
    drawWindStreaks();
    if (player.hurtT > 0) {
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.7);
      g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,0,0,${player.hurtT * 1.6})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }

  // ======================= HUD =======================
  const touches = new Map();
  const joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  const JOY_R = 58;
  const hud = { pause: { x: 0, y: 0, r: 17 }, mute: { x: 0, y: 0, r: 17 }, slots: [] };
  const isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;

  function drawIcon(kind, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    switch (kind) {
      case 'knife': ctx.rotate(-0.7); drawWeaponAt('knife'); break;
      case 'sword': ctx.rotate(-0.8); ctx.translate(-16, 0); drawWeaponAt('cursed'); break;
      case 'gun': ctx.translate(-6, -1); drawWeaponAt('gun'); break;
      case 'roots':
        shape(() => { ctx.moveTo(0, 12); ctx.quadraticCurveTo(-12, 0, 0, -13); ctx.quadraticCurveTo(12, 0, 0, 12); ctx.closePath(); }, '#66bb6a');
        ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(0, -9); ctx.stroke(); break;
      case 'car':
        shape(() => rrp(-14, -6, 28, 12, 4), '#ffd23f'); shape(() => rrp(-6, -12, 14, 7, 3), '#9cd3ff');
        shape(() => ctx.arc(-8, 7, 4, 0, TAU), '#222'); shape(() => ctx.arc(8, 7, 4, 0, TAU), '#222'); break;
    }
    ctx.restore();
  }

  function layoutSlots() {
    const p = player, items = [];
    for (const w of ['knife', 'sword', 'gun']) if (p.weapons.includes(w)) items.push({ kind: w });
    if (p.roots) items.push({ kind: 'roots' });
    if (p.vehicle || nearVehicle) items.push({ kind: 'car' });
    const size = clamp(W / 7.2, 46, 62), gap = 8;
    const total = items.length * size + (items.length - 1) * gap;
    let x = W / 2 - total / 2;
    const y = H - size - 16;
    items.forEach(it => { it.x = x; it.y = y; it.s = size; x += size + gap; });
    hud.slots = items;
  }

  function drawCoinCount(xr, y, size, light) {
    ctx.font = `900 ${size}px system-ui, sans-serif`; ctx.textAlign = 'right';
    const txt = String(coins), tw = ctx.measureText(txt).width;
    ctx.fillStyle = light ? '#fff8e1' : '#6d4c41'; ctx.fillText(txt, xr, y);
    ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.fillStyle = '#ffc928';
    ctx.beginPath(); ctx.arc(xr - tw - size * 0.65, y - size * 0.36, size * 0.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a66b00'; ctx.font = `900 ${Math.round(size * 0.7)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('£', xr - tw - size * 0.65, y - size * 0.1);
    ctx.textAlign = 'left';
  }

  function drawHUD() {
    const p = player, D = DIFF();
    ctx.lineWidth = 2.5; ctx.strokeStyle = OUT;
    // hero card
    const cardH = 74 + allies.length * 14;
    ctx.fillStyle = 'rgba(251,244,232,0.94)'; rr(10, 10, 190, cardH, 14); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(36, 36, 20, 0, TAU); ctx.fillStyle = '#ffe0b2'; ctx.fill(); ctx.stroke(); ctx.clip();
    drawPerson(36, 82, { ...heroLook(), face: Math.PI / 2, aim: Math.PI / 2, walk: 0, moving: false, scale: 1.3 });
    ctx.restore();
    ctx.fillStyle = OUT; ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(heroName().toUpperCase(), 62, 25);
    ctx.fillStyle = '#6d4c41'; ctx.font = '800 10px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(`KO ${kills}`, 190, 25); ctx.textAlign = 'left';
    // health
    ctx.fillStyle = '#e0d6c8'; rr(62, 31, 128, 11, 5); ctx.fill();
    const hpf = clamp(p.hp / p.maxHp, 0, 1);
    ctx.fillStyle = hpf > 0.5 ? '#43a047' : hpf > 0.25 ? '#f9a825' : '#e53935'; rr(62, 31, Math.max(5, 128 * hpf), 11, 5); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = OUT; rr(62, 31, 128, 11, 5); ctx.stroke();
    // sword energy
    if (p.weapons.includes('sword')) {
      ctx.fillStyle = '#e0d6c8'; rr(62, 46, 128, 8, 4); ctx.fill();
      const sf = clamp(p.stam / STAMINA.max, 0, 1);
      ctx.fillStyle = p.exhausted > 0 ? (Math.floor(menuT * 6) % 2 ? '#ef5350' : '#ffcdd2') : '#ffca28'; rr(62, 46, Math.max(4, 128 * sf), 8, 4); ctx.fill();
      rr(62, 46, 128, 8, 4); ctx.stroke();
      ctx.fillStyle = p.exhausted > 0 ? '#c62828' : '#7a5a00'; ctx.font = '800 9px system-ui, sans-serif'; ctx.fillText(p.exhausted > 0 ? 'RESTING' : `SWORD ${Math.ceil(p.stam / STAMINA.drain)}s`, 62, 66);
    }
    drawCoinCount(190, 66, 11);
    allies.forEach((a, i) => {
      const y = 80 + i * 14;
      ctx.fillStyle = '#4e342e'; ctx.font = '800 10px system-ui, sans-serif'; ctx.fillText(ALLIES[a.key].name.toUpperCase(), 20, y);
      ctx.fillStyle = '#e0d6c8'; ctx.fillRect(74, y - 7, 116, 6);
      ctx.fillStyle = a.down > 0 ? '#9e9e9e' : '#66bb6a'; ctx.fillRect(74, y - 7, 116 * (a.down > 0 ? 1 - a.down / 7 : a.hp / a.max), 6);
    });

    // minimap
    const mx = W - MM_W - 12, my = 66, s = MM_W / LW;
    ctx.fillStyle = OUT; rr(mx - 3, my - 3, MM_W + 6, MM_H + 6, 8); ctx.fill();
    ctx.drawImage(mmCanvas, mx, my, MM_W, MM_H);
    const g = goalTarget();
    if (g) { ctx.fillStyle = '#ffd23f'; ctx.globalAlpha = 0.6 + Math.sin(menuT * 6) * 0.4; circle(mx + g.x * s, my + g.y * s, 4); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#fff'; for (const v of vehicles) if (v !== p.vehicle && !v.enemy && !v.wreck) ctx.fillRect(mx + v.x * s - 1.5, my + v.y * s - 1.5, 3, 3);
    ctx.fillStyle = '#ff3b30'; for (const e of enemies) ctx.fillRect(mx + e.x * s - 1, my + e.y * s - 1, 2.5, 2.5);
    for (const v of vehicles) if (v.enemy && !v.wreck) ctx.fillRect(mx + v.x * s - 2, my + v.y * s - 2, 4, 4);
    ctx.fillStyle = '#66bb6a'; for (const a of allies) if (!a.inCar) ctx.fillRect(mx + a.x * s - 1, my + a.y * s - 1, 2.5, 2.5);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(mx + p.x * s, my + p.y * s, 3.5, 0, TAU); ctx.fill(); ctx.stroke();

    // pause & sound
    hud.pause.x = W - 30; hud.mute.x = W - 70; hud.pause.y = hud.mute.y = 28;
    ctx.lineWidth = 2.5;
    for (const b of [hud.pause, hud.mute]) { ctx.fillStyle = 'rgba(251,244,232,0.94)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = OUT; ctx.fillRect(hud.pause.x - 5, hud.pause.y - 6, 3.5, 12); ctx.fillRect(hud.pause.x + 1.5, hud.pause.y - 6, 3.5, 12);
    ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('♪', hud.mute.x, hud.mute.y + 1); ctx.textBaseline = 'alphabetic';
    if (muted) { ctx.strokeStyle = '#e53935'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(hud.mute.x - 10, hud.mute.y - 10); ctx.lineTo(hud.mute.x + 10, hud.mute.y + 10); ctx.stroke(); }
    ctx.font = '900 9px system-ui, sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.fillStyle = '#fff';
    for (const [b, t] of [[hud.pause, 'PAUSE'], [hud.mute, muted ? 'SOUND OFF' : 'SOUND']]) { ctx.strokeText(t, b.x, b.y + 29); ctx.fillText(t, b.x, b.y + 29); }

    // objective
    let ty = Math.max(cardH + 20, my + MM_H + 12);
    if (goalText) {
      let txt = goalText;
      if (curStep && curStep.clear) txt += `  (${enemiesLeft()} left)`;
      ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      const tw = Math.min(W - 20, ctx.measureText(txt).width + 44);
      ctx.fillStyle = 'rgba(251,244,232,0.94)'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; rr(W / 2 - tw / 2, ty, tw, 30, 15); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffb300'; circle(W / 2 - tw / 2 + 15, ty + 15, 5);
      ctx.fillStyle = OUT; ctx.fillText(txt, W / 2 + 6, ty + 20);
      ty += 36;
    }
    if (bossRef) {
      const bw = W - 50;
      ctx.fillStyle = 'rgba(20,10,12,0.85)'; ctx.strokeStyle = OUT; rr(25, ty, bw, 28, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c62828'; rr(30, ty + 14, (bw - 10) * Math.max(0, bossRef.hp / bossRef.max), 9, 4); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('THE WARDEN', W / 2, ty + 11);
      ty += 34;
    }
    if (toast.t > 0) {
      ctx.globalAlpha = Math.min(1, toast.t * 2);
      ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      const lines = wrapText(toast.text, W - 70);
      const th = lines.length * 18 + 14, tw = Math.min(W - 30, Math.max(...lines.map(l => ctx.measureText(l).width)) + 30);
      ctx.fillStyle = 'rgba(30,20,24,0.88)'; ctx.strokeStyle = '#fbf4e8'; ctx.lineWidth = 2; rr(W / 2 - tw / 2, ty, tw, th, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff8e1'; lines.forEach((l, i) => ctx.fillText(l, W / 2, ty + 21 + i * 18));
      ctx.globalAlpha = 1;
    }
    // arrow towards the goal
    if (g && !dialog) {
      const sx = (g.x - cam.x) * cam.zoom + W / 2, sy = (g.y - cam.y) * cam.zoom + H / 2;
      if (sx < 20 || sx > W - 20 || sy < 20 || sy > H - 20) {
        const px = (p.x - cam.x) * cam.zoom + W / 2, py = (p.y - 25 - cam.y) * cam.zoom + H / 2;
        const a = Math.atan2(sy - py, sx - px);
        ctx.save(); ctx.translate(px + Math.cos(a) * 70, py + Math.sin(a) * 70); ctx.rotate(a);
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
        shape(() => { ctx.moveTo(14, 0); ctx.lineTo(-7, -11); ctx.lineTo(-2, 0); ctx.lineTo(-7, 11); ctx.closePath(); }, '#ffd23f');
        ctx.restore();
      }
    }
  }

  function drawControls() {
    if (dialog) return;
    const p = player;
    if (joy.active) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; circle(joy.ox, joy.oy, JOY_R);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(joy.ox, joy.oy, JOY_R, 0, TAU); ctx.stroke();
      let dx = joy.x - joy.ox, dy = joy.y - joy.oy; const m = Math.hypot(dx, dy);
      if (m > JOY_R) { dx = (dx / m) * JOY_R; dy = (dy / m) * JOY_R; }
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(joy.ox + dx, joy.oy + dy, 24, 0, TAU); ctx.fill(); ctx.stroke();
    }
    layoutSlots();
    for (const it of hud.slots) {
      const sel = it.kind === p.weapon;
      const cx = it.x + it.s / 2, cy = it.y + it.s / 2;
      ctx.lineWidth = 3; ctx.strokeStyle = OUT;
      ctx.fillStyle = sel ? '#ffd23f' : it.kind === 'roots' ? (p.rootsCd > 0 ? '#9e9e9e' : '#a5d6a7') : it.kind === 'car' ? '#90caf9' : 'rgba(251,244,232,0.92)';
      rr(it.x, it.y, it.s, it.s, 14); ctx.fill(); ctx.stroke();
      if (sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; rr(it.x + 4, it.y + 4, it.s - 8, it.s - 8, 10); ctx.stroke(); }
      drawIcon(it.kind, cx, cy - 4, it.s / 50);
      ctx.fillStyle = OUT; ctx.font = `900 ${Math.round(it.s * 0.18)}px system-ui, sans-serif`; ctx.textAlign = 'center';
      const label = it.kind === 'gun' ? `${p.ammo}` : it.kind === 'roots' ? (p.rootsCd > 0 ? `${Math.ceil(p.rootsCd)}s` : 'ROOTS') : it.kind === 'car' ? (p.vehicle ? 'EXIT' : 'DRIVE') : it.kind === 'sword' ? 'SWORD' : 'KNIFE';
      ctx.fillText(label, cx, it.y + it.s - 6);
      if (it.kind === 'roots' && p.rootsCd > 0) {
        ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 4; ctx.beginPath();
        ctx.arc(cx, cy, it.s / 2 + 4, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.rootsCd / ROOTS.cooldown)); ctx.stroke();
      }
      if (it.kind === 'sword' && p.exhausted > 0) { ctx.fillStyle = 'rgba(200,40,40,0.35)'; rr(it.x, it.y, it.s, it.s, 14); ctx.fill(); }
      if (it.kind === 'car' && !p.vehicle) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.globalAlpha = 0.5 + Math.sin(menuT * 6) * 0.5; rr(it.x - 3, it.y - 3, it.s + 6, it.s + 6, 16); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    if (coach && !dialog) {
      const lines = [['DRAG YOUR FINGER ANYWHERE', 'TO WALK'], ['ENEMIES! HER WEAPON ATTACKS', 'BY ITSELF. TAP TO ATTACK TOO'], ['TAP PAUSE TO STOP THE GAME', 'TAP SOUND FOR SOUND ON / OFF']][coach.step];
      const y = H * 0.6;
      ctx.fillStyle = 'rgba(20,12,16,0.78)'; rr(W / 2 - 150, y - 26, 300, 64, 14); ctx.fill();
      ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f';
      ctx.fillText(lines[0], W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(lines[1], W / 2, y + 24);
      ctx.strokeStyle = OUT; ctx.lineWidth = 3;
      if (coach.step === 0) {
        const k = Math.sin(menuT * 2.5) * 40;
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; circle(W / 2, y + 110, 50);
        shape(() => ctx.ellipse(W / 2 + k, y + 105, 12, 15, -0.3, 0, TAU), '#ffd7b5');
      } else if (coach.step === 2) {
        const bob = Math.sin(menuT * 6) * 5;
        for (const b of [hud.pause, hud.mute]) shape(() => { ctx.moveTo(b.x, b.y + 46 + bob); ctx.lineTo(b.x - 10, b.y + 64 + bob); ctx.lineTo(b.x + 10, b.y + 64 + bob); ctx.closePath(); }, '#ffd23f');
      }
    } else if (isTouch && levelTime < 6 && levelIndex === 0 && !joy.active && progress.coachDone) {
      ctx.globalAlpha = Math.min(1, (6 - levelTime) / 2) * 0.9;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center';
      const y = H * 0.62;
      ctx.strokeText('DRAG ANYWHERE TO MOVE', W / 2, y); ctx.fillText('DRAG ANYWHERE TO MOVE', W / 2, y);
      ctx.strokeText('TAP ANYWHERE TO ATTACK', W / 2, y + 24); ctx.fillText('TAP ANYWHERE TO ATTACK', W / 2, y + 24);
      ctx.globalAlpha = 1;
    }
  }

  function drawBust(look, bg, cx, cy, r) {
    ctx.save();
    ctx.strokeStyle = OUT; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = bg; ctx.fill(); ctx.stroke(); ctx.clip();
    drawPerson(cx, cy + r * 2.4, { ...look, face: Math.PI / 2, aim: Math.PI / 2, walk: 0, moving: false, scale: r / 15 });
    ctx.restore();
  }
  function drawPortrait(key, cx, cy, r) {
    drawBust(key === 'hero' ? heroLook() : LOOKS[key] || LOOKS.bandit, (DATA.characters[key] || {}).color || '#ddd', cx, cy, r);
  }
  function drawDialog() {
    const line = dialog.lines[dialog.i], who = DATA.characters[line[0]] || { name: line[0], color: '#fff' };
    const text = sub(line[1]);
    ctx.font = '600 16px system-ui, sans-serif';
    const lines = wrapText(text, W - 64);
    const h = 70 + lines.length * 22, y = H - h - 24;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fbf4e8'; ctx.strokeStyle = OUT; ctx.lineWidth = 3.5; rr(14, y, W - 28, h, 16); ctx.fill(); ctx.stroke();
    drawPortrait(line[0], 50, y, 28);
    ctx.textAlign = 'left'; ctx.fillStyle = OUT; ctx.font = '900 16px system-ui, sans-serif'; ctx.fillText(sub(who.name), 86, y + 24);
    ctx.fillStyle = '#3e2723'; ctx.font = '600 16px system-ui, sans-serif';
    const shown = Math.floor(dialog.t * 60);
    let used = 0;
    lines.forEach((l, i) => { const part = l.slice(0, Math.max(0, shown - used)); used += l.length; ctx.fillText(part, 30, y + 54 + i * 22); });
    ctx.globalAlpha = 0.5 + Math.sin(menuT * 5) * 0.5; ctx.fillStyle = '#c62828'; ctx.textAlign = 'right'; ctx.font = '900 12px system-ui, sans-serif';
    ctx.fillText('TAP ▸', W - 30, y + h - 12); ctx.globalAlpha = 1;
  }

  // ======================= SCREENS =======================
  function uiButton(x, y, w, h, label, fn, color = '#c62828', disabled = false, small = false) {
    ctx.lineWidth = 3; ctx.strokeStyle = OUT;
    if (!disabled) { ctx.fillStyle = OUT; rr(x, y + 4, w, h, 14); ctx.fill(); }
    ctx.fillStyle = disabled ? 'rgba(255,255,255,0.12)' : color; rr(x, y, w, h, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = disabled ? 'rgba(255,255,255,0.45)' : color === '#fbf4e8' ? OUT : '#fff'; ctx.font = `900 ${small ? 14 : 16}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 6);
    if (!disabled) uiButtons.push({ x, y, w, h, fn });
  }
  function drawSwordEmblem(cx, cy, size, rot) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 1.3);
    g.addColorStop(0, 'rgba(120,230,255,0.45)'); g.addColorStop(1, 'rgba(120,230,255,0)');
    ctx.fillStyle = g; circle(0, 0, size * 1.3);
    ctx.rotate(-Math.PI / 2); ctx.scale(size / 34, size / 34); ctx.translate(-12, 0);
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    drawWeaponAt('cursed');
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
    g.addColorStop(0, '#1a0e1a'); g.addColorStop(0.6, '#2a1016'); g.addColorStop(1, '#4a1a10');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawEmbers();
    drawSwordEmblem(W / 2, H * 0.17, Math.min(86, H * 0.1), Math.sin(menuT) * 0.05);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(W - 120, 14, 106, 30, 15); ctx.fill();
    drawCoinCount(W - 26, 34, 15, true);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '800 15px system-ui, sans-serif'; ctx.fillText('THE', W / 2, H * 0.31);
    const fs = Math.round(Math.min(66, W * 0.17));
    ctx.font = `900 ${fs}px Georgia, "Times New Roman", serif`;
    ctx.lineWidth = 7; ctx.strokeStyle = OUT; ctx.strokeText('CURSED', W / 2, H * 0.31 + fs * 0.95);
    ctx.fillStyle = '#fbf4e8'; ctx.fillText('CURSED', W / 2, H * 0.31 + fs * 0.95);
    ctx.fillStyle = '#ffcc80'; ctx.font = '800 13px system-ui, sans-serif'; ctx.fillText('SEASON 1', W / 2, H * 0.31 + fs * 1.35);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`Nimue · ${heroChar().name} · ${DIFF().label}`, W / 2, H * 0.31 + fs * 1.35 + 20);
    const bw = Math.min(290, W - 50), bx = W / 2 - bw / 2, gap = Math.min(54, (H * 0.47) / 6);
    let y = H * 0.5;
    let label, go;
    if (!profile) { label = 'NEW GAME'; go = () => playFrom(0); }
    else if (!progress.ch1Done) { label = `CONTINUE: EPISODE ${unlocked}`; go = () => playFrom(unlocked - 1); }
    else if (!progress.ch2Done) { label = 'CONTINUE: CHAPTER 2'; go = () => playChapter2(); }
    else { label = 'PLAY CHAPTER 2 AGAIN'; go = () => playChapter2(); }
    uiButton(bx, y, bw, Math.min(52, gap - 6), label, go); y += gap;
    uiButton(bx, y, bw, Math.min(46, gap - 8), 'CHAPTERS', () => needProfile(() => { state = 'levels'; }), '#37474f'); y += gap;
    uiButton(bx, y, bw, Math.min(46, gap - 8), 'CHARACTER SHOP', () => needProfile(() => { state = 'shop'; shopMsg = ''; }), '#d17a00'); y += gap;
    uiButton(bx, y, bw, Math.min(46, gap - 8), 'HOW TO PLAY', () => openHowTo('menu'), '#2e7d32'); y += gap;
    uiButton(bx, y, bw, Math.min(46, gap - 8), "NIMUE'S LOOK", () => openPanel('look'), '#fbf4e8'); y += gap;
    uiButton(bx, y, bw, Math.min(46, gap - 8), 'SETTINGS', () => openPanel('settings'), '#fbf4e8');
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '500 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(Cloud.signedIn ? 'Progress is saved to your Google account' : isTouch ? 'Hold your phone upright' : 'WASD move · Space attack · 1-3 weapons · R roots · E car', W / 2, H - 14);
  }
  function drawShop() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1a0e1a'); g.addColorStop(1, '#3a1a10');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawEmbers();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fbf4e8'; ctx.font = '900 28px Georgia, serif'; ctx.fillText('Characters', W / 2, 48);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(W / 2 - 55, 60, 110, 30, 15); ctx.fill();
    drawCoinCount(W / 2 + 40, 81, 15, true);
    const gap = 10, cw = Math.min(180, (W - 24 - gap) / 2), ch = Math.min(178, (H - 190) / 3 - gap);
    const x0 = W / 2 - (2 * cw + gap) / 2, y0 = 102;
    CHARACTERS.forEach((c, i) => {
      const x = x0 + (i % 2) * (cw + gap), y = y0 + Math.floor(i / 2) * (ch + gap);
      const has = owned.includes(c.id), sel = charId === c.id, afford = coins >= c.price;
      ctx.fillStyle = '#fbf4e8'; ctx.strokeStyle = sel ? '#ffb300' : OUT; ctx.lineWidth = sel ? 5 : 3; rr(x, y, cw, ch, 16); ctx.fill(); ctx.stroke();
      drawBust(lookFor(c), sel ? '#ffe082' : '#ffe0b2', x + cw / 2, y + ch * 0.3, Math.min(cw, ch) * 0.2);
      ctx.fillStyle = OUT; ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(c.name, x + cw / 2, y + ch * 0.6);
      ctx.fillStyle = '#6d4c41'; ctx.font = '700 11px system-ui, sans-serif'; ctx.fillText(c.perk, x + cw / 2, y + ch * 0.6 + 16);
      const label = sel ? 'SELECTED' : has ? 'SELECT' : `BUY  ${c.price}`;
      const col = sel ? '#2e7d32' : has ? '#37474f' : afford ? '#c62828' : '#9e9e9e';
      ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; rr(x + 12, y + ch - 38, cw - 24, 28, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 13px system-ui, sans-serif'; ctx.fillText(label, x + cw / 2, y + ch - 19);
      uiButtons.push({ x, y, w: cw, h: ch, fn: () => {
        if (sel) return;
        if (has) { charId = c.id; saveProgress(); shopMsg = `${c.name} selected`; shopMsgT = 2; return; }
        if (!afford) { shopMsg = `You need ${c.price - coins} more coins. Play episodes to earn them!`; shopMsgT = 2.5; return; }
        coins -= c.price; owned.push(c.id); charId = c.id; saveProgress(); sfx('goal'); shopMsg = `${c.name} unlocked!`; shopMsgT = 2.5;
      } });
    });
    const by = y0 + 3 * (ch + gap) + 6;
    uiButton(W / 2 - 110, Math.min(by, H - 58), 220, 44, 'BACK', () => { state = 'menu'; }, '#fbf4e8');
    if (shopMsgT > 0) {
      shopMsgT -= 1 / 60;
      ctx.font = '700 13px system-ui, sans-serif'; const tw = Math.min(W - 30, ctx.measureText(shopMsg).width + 30);
      ctx.fillStyle = 'rgba(30,20,24,0.92)'; ctx.strokeStyle = '#fbf4e8'; ctx.lineWidth = 2; rr(W / 2 - tw / 2, H / 2 - 18, tw, 36, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff8e1'; ctx.textAlign = 'center'; ctx.fillText(shopMsg, W / 2, H / 2 + 5);
    }
  }
  function drawLevels() {
    ctx.fillStyle = '#1a0e14'; ctx.fillRect(0, 0, W, H);
    drawEmbers();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fbf4e8'; ctx.font = '900 28px Georgia, serif'; ctx.fillText('Season 1', W / 2, 50);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '600 13px system-ui, sans-serif'; ctx.fillText(`Difficulty: ${DIFF().label}`, W / 2, 72);
    const bw = Math.min(320, W - 32), bx = W / 2 - bw / 2;
    const row = clamp((H - 250) / 10.5, 38, 54), bh = row - 8;
    let y = 92;
    const label = t => { ctx.fillStyle = '#ffcc80'; ctx.font = '900 12px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(t, bx + 4, y + 12); y += 20; };
    label('CHAPTER 1: THE ROAD TO RAVENSGATE');
    LEVELS.forEach((lv, i) => {
      const locked = i + 1 > unlocked && !settings.unlockAll;
      uiButton(bx, y, bw, bh, locked ? `Locked: Episode ${i + 1}` : `Episode ${i + 1}: ${lv.name}`, () => playFrom(i), i + 1 === unlocked && !progress.ch1Done ? '#c62828' : '#37474f', locked, true);
      y += row;
    });
    y += 4; label('CHAPTER 2: ' + DATA.chapter2.name.toUpperCase() + ' (3D)');
    uiButton(bx, y, bw, bh + 4, ch2Open() ? 'Play Chapter 2' : 'Locked: finish Chapter 1', () => playChapter2(), '#6a1b9a', !ch2Open(), true);
    y += row + 8;
    (DATA.comingChapters || []).forEach((n, i) => {
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`Chapter ${i + 3}: ${n} · coming soon`, bx + 4, y + 12); y += 20;
    });
    uiButton(bx, Math.min(y + 8, H - 54), bw, 42, 'BACK', () => { state = 'menu'; }, '#fbf4e8');
  }
  function drawStory() {
    const page = story.pages[story.i];
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#120c18'); g.addColorStop(1, '#3a140e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawEmbers();
    ctx.globalAlpha = Math.min(1, stateT * 2.5);
    drawSwordEmblem(W / 2, H * 0.22, 56, 0);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcc80'; ctx.font = `900 ${Math.round(Math.min(26, W * 0.065))}px Georgia, serif`;
    ctx.fillText(sub(page.title || ''), W / 2, H * 0.4);
    ctx.fillStyle = '#f3ece0'; ctx.font = '500 18px Georgia, serif';
    wrapText(sub(page.text), W - 56).forEach((l, i) => ctx.fillText(l, W / 2, H * 0.4 + 44 + i * 28));
    ctx.globalAlpha = 1;
    for (let i = 0; i < story.pages.length; i++) { ctx.fillStyle = i === story.i ? '#ffcc80' : 'rgba(255,255,255,0.25)'; circle(W / 2 + (i - (story.pages.length - 1) / 2) * 16, H - 70, 4); }
    ctx.globalAlpha = 0.5 + Math.sin(menuT * 4) * 0.4; ctx.fillStyle = '#fff'; ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(isTouch ? 'TAP TO CONTINUE' : 'CLICK OR PRESS SPACE', W / 2, H - 38); ctx.globalAlpha = 1;
  }
  function drawPaused() {
    ctx.fillStyle = 'rgba(10,6,10,0.8)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fbf4e8'; ctx.font = '900 30px Georgia, serif'; ctx.fillText('Paused', W / 2, H * 0.12);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '600 13px system-ui, sans-serif'; ctx.fillText(`Episode ${levelIndex + 1}: ${L.name} · ${DIFF().label}`, W / 2, H * 0.12 + 24);
    const bw = Math.min(300, W - 40), bx = W / 2 - bw / 2;
    const bh = clamp((H * 0.76) / 7 - 12, 36, 48), gap = bh + 11;
    let y = H * 0.18;
    uiButton(bx, y, bw, bh + 4, 'RESUME', () => { state = 'play'; }); y += gap + 4;
    uiButton(bx, y, bw, bh, 'RESTART THIS EPISODE', () => beginLevel(levelIndex), '#37474f', false, true); y += gap;
    const armed = restartArm > menuT;
    uiButton(bx, y, bw, bh, armed ? 'TAP AGAIN: START FROM EPISODE 1' : 'RESTART THE WHOLE GAME', () => { if (restartArm > menuT) { restartArm = 0; playFrom(0); } else restartArm = menuT + 3; }, '#8e2a22', false, true); y += gap;
    uiButton(bx, y, bw, bh, muted ? 'SOUND: OFF  (tap to turn on)' : 'SOUND: ON  (tap to turn off)', () => toggleMute(), '#fbf4e8', false, true); y += gap;
    uiButton(bx, y, bw, bh, 'HOW TO PLAY', () => openHowTo('paused'), '#fbf4e8', false, true); y += gap;
    uiButton(bx, y, bw, bh, 'SETTINGS', () => openPanel('settings'), '#fbf4e8', false, true); y += gap;
    uiButton(bx, y, bw, bh, 'MAIN MENU', () => { state = 'menu'; }, '#37474f', false, true);
    if (armed) { ctx.fillStyle = '#ffab91'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Your coins and characters are kept.', W / 2, H - 12); }
  }
  // ---------- HOW TO PLAY ----------
  let restartArm = 0, howto = null, coach = null;
  const HOWTO = [
    { title: 'Move', text: 'Put your finger anywhere on the screen and drag. Nimue walks the way you drag. Let go to stop.', art: 'move' },
    { title: 'Fighting is automatic', text: 'When an enemy comes near, her weapon attacks by itself. You can also tap anywhere to attack.', art: 'auto' },
    { title: 'Weapons', text: 'Tap a weapon in the bar at the bottom to hold it. The cursed sword is the strongest, but she can only hold it in a fight for about 5 seconds. Then she switches weapon while her yellow sword bar fills up again.', art: 'weapons' },
    { title: 'Powers and cars', text: 'ROOTS: vines grab every enemy near her. DRIVE: walk up to a car and tap DRIVE. You can shoot while driving.', art: 'powers' },
    { title: 'Pause and sound', text: 'Tap PAUSE (top right) to stop the game. From there you can resume, restart the episode, restart the whole game or change settings. Tap SOUND to turn sound on or off.', art: 'pause' },
    { title: 'Chapter 2 (3D)', text: 'Swipe left or right to change lane, swipe up to jump, swipe down to slide. Weapons fire by themselves.', art: 'swipe' },
  ];
  function openHowTo(ret, then) { howto = { i: 0, ret, then }; state = 'howto'; stateT = 0; }
  function closeHowTo() {
    progress.tutorialSeen = true; saveProgress();
    const h = howto; howto = null;
    if (h.then) h.then(); else state = h.ret || 'menu';
  }
  function drawHowToArt(kind, cx, cy, sc) {
    const t = menuT;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
    ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const finger = (x, y) => { shape(() => { ctx.ellipse(x, y, 11, 14, -0.3, 0, TAU); }, '#ffd7b5'); shape(() => rrp(x - 6, y + 8, 12, 30, 6), '#ffd7b5'); };
    if (kind === 'move') {
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; circle(0, 0, 58); ctx.stroke();
      const k = Math.sin(t * 2) * 32;
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; circle(k, -Math.abs(k) * 0.3, 22);
      finger(k + 6, -Math.abs(k) * 0.3 + 6);
      drawTop(0, 90, -Math.PI / 2 + k / 60, { ...heroLook(), walk: t * 10, moving: true, weapon: 'knife' });
    } else if (kind === 'auto') {
      drawTop(-50, 40, -0.4, { ...heroLook(), walk: 0, moving: false, weapon: 'gun' });
      drawTop(60, -30, Math.PI - 0.4, { ...LOOKS.raider, walk: t * 8, moving: true, weapon: 'sword' });
      const f = (t * 1.6) % 1; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-30 + f * 70, 28 - f * 50); ctx.lineTo(-18 + f * 70, 20 - f * 50); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('AUTOMATIC', 0, -80);
    } else if (kind === 'weapons') {
      const kinds = ['knife', 'sword', 'gun'];
      kinds.forEach((k, i) => {
        const x = -84 + i * 62, sel = Math.floor(t / 1.2) % 3 === i;
        ctx.fillStyle = sel ? '#ffd23f' : '#fbf4e8'; ctx.lineWidth = 3; rr(x, -28, 50, 50, 12); ctx.fill(); ctx.stroke();
        drawIcon(k, x + 25, -6, 1);
      });
      ctx.fillStyle = '#e0d6c8'; rr(-84, 40, 174, 12, 6); ctx.fill(); ctx.stroke();
      const e = 1 - ((t / 5) % 1); ctx.fillStyle = '#ffca28'; rr(-84, 40, 174 * e, 12, 6); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(`SWORD ${Math.ceil(e * 5)}s`, 3, 72);
    } else if (kind === 'powers') {
      ctx.fillStyle = '#a5d6a7'; rr(-90, -30, 64, 64, 14); ctx.fill(); ctx.stroke(); drawIcon('roots', -58, -2, 1.2);
      ctx.fillStyle = '#90caf9'; rr(26, -30, 64, 64, 14); ctx.fill(); ctx.stroke(); drawIcon('car', 58, -2, 1.2);
      ctx.fillStyle = '#fff'; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('ROOTS', -58, 56); ctx.fillText('DRIVE', 58, 56);
    } else if (kind === 'pause') {
      for (const [x, lab] of [[-45, 'SOUND'], [45, 'PAUSE']]) {
        ctx.fillStyle = '#fbf4e8'; ctx.beginPath(); ctx.arc(x, 0, 30, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = OUT; if (lab === 'PAUSE') { ctx.fillRect(x - 9, -11, 6, 22); ctx.fillRect(x + 3, -11, 6, 22); } else { ctx.font = '900 28px system-ui'; ctx.textAlign = 'center'; ctx.fillText('♪', x, 10); }
        ctx.fillStyle = '#fff'; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(lab, x, 50);
      }
      finger(45 + 8, 14 + Math.abs(Math.sin(t * 3)) * 8);
    } else if (kind === 'swipe') {
      const dirs = [[-1, 0, 'LANE'], [1, 0, 'LANE'], [0, -1, 'JUMP'], [0, 1, 'SLIDE']];
      const d = dirs[Math.floor(t / 1.1) % 4], f = (t / 1.1) % 1;
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-d[0] * 50, -d[1] * 50); ctx.lineTo(d[0] * 50, d[1] * 50); ctx.stroke();
      finger(-d[0] * 50 + d[0] * 100 * f, -d[1] * 50 + d[1] * 100 * f);
      ctx.fillStyle = '#fff'; ctx.font = '900 16px system-ui'; ctx.textAlign = 'center'; ctx.fillText(d[2], 0, -78);
    }
    ctx.restore();
  }
  function drawHowTo() {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a0e1a'); g.addColorStop(1, '#3a1a10');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const pg = HOWTO[howto.i];
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffcc80'; ctx.font = '900 13px system-ui, sans-serif'; ctx.fillText(`HOW TO PLAY · ${howto.i + 1} OF ${HOWTO.length}`, W / 2, 44);
    ctx.fillStyle = '#fbf4e8'; ctx.font = `900 ${Math.round(Math.min(30, W * 0.075))}px Georgia, serif`; ctx.fillText(pg.title, W / 2, 82);
    drawHowToArt(pg.art, W / 2, H * 0.36, clamp(W / 360, 0.9, 1.5));
    ctx.fillStyle = '#f3ece0'; ctx.font = '600 17px system-ui, sans-serif';
    wrapText(pg.text, W - 50).forEach((l, i) => ctx.fillText(l, W / 2, H * 0.6 + i * 25));
    for (let i = 0; i < HOWTO.length; i++) { ctx.fillStyle = i === howto.i ? '#ffcc80' : 'rgba(255,255,255,0.25)'; circle(W / 2 + (i - (HOWTO.length - 1) / 2) * 16, H - 100, 4.5); }
    const bw = Math.min(150, (W - 50) / 2);
    if (howto.i > 0) uiButton(W / 2 - bw - 6, H - 76, bw, 48, 'BACK', () => { howto.i--; }, '#fbf4e8');
    else uiButton(W / 2 - bw - 6, H - 76, bw, 48, 'SKIP', () => closeHowTo(), '#fbf4e8');
    const last = howto.i === HOWTO.length - 1;
    uiButton(W / 2 + 6, H - 76, bw, 48, last ? (howto.then ? "LET'S PLAY" : 'DONE') : 'NEXT', () => { if (last) closeHowTo(); else howto.i++; });
  }
  function drawComplete() {
    ctx.fillStyle = `rgba(10,14,10,${Math.min(0.8, stateT)})`; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcc80'; ctx.font = '800 15px system-ui, sans-serif'; ctx.fillText(`EPISODE ${levelIndex + 1} COMPLETE`, W / 2, H * 0.32);
    ctx.fillStyle = '#fbf4e8'; ctx.font = `900 ${Math.round(Math.min(32, W * 0.08))}px Georgia, serif`; ctx.fillText(L.name, W / 2, H * 0.32 + 40);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '700 16px system-ui, sans-serif';
    const m = Math.floor(levelTime / 60), s = Math.floor(levelTime % 60);
    ctx.fillText(`Enemies defeated: ${kills}`, W / 2, H * 0.48);
    ctx.fillText(`Time: ${m}:${String(s).padStart(2, '0')}`, W / 2, H * 0.48 + 26);
    ctx.fillStyle = '#ffd54f'; ctx.fillText(`Coins: +${levelCoins}   Episode bonus: +${levelBonus}`, W / 2, H * 0.48 + 52);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    if (Cloud.signedIn) { ctx.fillStyle = '#a5d6a7'; ctx.font = '600 13px system-ui, sans-serif'; ctx.fillText('Saved to your Google account', W / 2, H * 0.48 + 78); }
    if (stateT > 0.8) {
      ctx.globalAlpha = 0.6 + Math.sin(menuT * 4) * 0.4; ctx.fillStyle = '#ffd23f'; ctx.font = '900 18px system-ui, sans-serif';
      ctx.fillText(isTouch ? 'TAP TO CONTINUE' : 'CLICK OR PRESS SPACE', W / 2, H * 0.7); ctx.globalAlpha = 1;
    }
  }
  function drawDead() {
    ctx.fillStyle = `rgba(40,0,0,${Math.min(0.78, stateT)})`; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fbf4e8'; ctx.font = `900 ${Math.round(Math.min(32, W * 0.08))}px Georgia, serif`;
    ctx.fillText(`${heroName()} has fallen`, W / 2, H * 0.36);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillText('The sword must reach Ravensgate.', W / 2, H * 0.36 + 30);
    if (stateT > 0.8) {
      const bw = Math.min(270, W - 50), bx = W / 2 - bw / 2;
      uiButton(bx, H * 0.5, bw, 52, 'TRY AGAIN', () => beginLevel(levelIndex));
      if (settings.difficulty !== 'easy') uiButton(bx, H * 0.5 + 64, bw, 46, 'TRY ON EASY', () => { settings.difficulty = 'easy'; saveProgress(); beginLevel(levelIndex); }, '#37474f');
      uiButton(bx, H * 0.5 + (settings.difficulty !== 'easy' ? 122 : 64), bw, 46, 'MAIN MENU', () => { state = 'menu'; }, '#fbf4e8');
    }
  }

  let lastScreen = '';
  function render() {
    if (state !== lastScreen) { lastScreen = state; document.body.dataset.screen = state; }
    ctx = mainCtx;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    uiButtons = [];
    ctx.fillStyle = '#0b0f14'; ctx.fillRect(0, 0, W, H);
    if (state === 'menu') { drawMenu(); return; }
    if (state === 'runner') return;
    if (state === 'howto') { drawHowTo(); return; }
    if (state === 'levels') { drawLevels(); return; }
    if (state === 'shop') { drawShop(); return; }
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
    let hold = false; for (const t of touches.values()) if (t.mode === 'attack') hold = true;
    input.attack = hold || !!keys.Space || !!keys.KeyJ;
  }
  function toggleMute() { muted = !muted; store('cursed_muted', muted ? '1' : '0'); if (!muted) sfx('click'); }
  function overlayTap(p) {
    for (const b of uiButtons) if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) { sfx('click'); b.fn(); return; }
    if (state === 'story') advanceStory();
    else if (state === 'complete' && stateT > 0.8) afterComplete();
  }
  function pointerPos(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  const hitCircle = (b, p) => d2(b.x, b.y, p.x, p.y) < (b.r + 8) * (b.r + 8);

  function hudTap(p) {
    if (hitCircle(hud.pause, p)) { state = 'paused'; touches.clear(); joy.active = false; return true; }
    if (hitCircle(hud.mute, p)) { toggleMute(); return true; }
    for (const it of hud.slots) {
      if (p.x > it.x - 4 && p.x < it.x + it.s + 4 && p.y > it.y - 4 && p.y < it.y + it.s + 4) {
        if (it.kind === 'roots') useRoots();
        else if (it.kind === 'car') toggleVehicle();
        else selectWeapon(it.kind);
        return true;
      }
    }
    return false;
  }

  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); ensureAudio();
    if (Cloud.wantsAutoSignIn()) Cloud.signIn(true).then(ok => { if (ok) mergeCloud(); });
    if (panelOpen) return;
    const p = pointerPos(e);
    if (state !== 'play') { overlayTap(p); return; }
    if (dialog) { advanceDialog(); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    if (hudTap(p)) return;
    // the first finger moves (drag) or attacks (quick tap); any other finger attacks while held
    if (!joy.active && ![...touches.values()].some(t => t.mode === 'pending')) touches.set(e.pointerId, { mode: 'pending', sx: p.x, sy: p.y, t: performance.now() });
    else { touches.set(e.pointerId, { mode: 'attack' }); player.tapQ = 0.25; }
  });
  canvas.addEventListener('pointermove', e => {
    const t = touches.get(e.pointerId); if (!t) return;
    const p = pointerPos(e);
    if (t.mode === 'pending' && Math.hypot(p.x - t.sx, p.y - t.sy) > 12) {
      t.mode = 'joy'; joy.active = true; joy.id = e.pointerId; joy.ox = t.sx; joy.oy = t.sy;
    }
    if (t.mode === 'joy') {
      joy.x = p.x; joy.y = p.y;
      const dx = joy.x - joy.ox, dy = joy.y - joy.oy, m = Math.hypot(dx, dy);
      if (m > JOY_R * 1.6) { joy.ox = joy.x - (dx / m) * JOY_R * 1.6; joy.oy = joy.y - (dy / m) * JOY_R * 1.6; }   // joystick follows a long drag
    }
  });
  function endPointer(e) {
    const t = touches.get(e.pointerId); if (!t) return;
    if (t.mode === 'pending' && state === 'play' && performance.now() - t.t < 350) player.tapQ = 0.25;   // quick tap = attack
    if (t.mode === 'joy') joy.active = false;
    touches.delete(e.pointerId);
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('keydown', e => {
    if (panelOpen) return;
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    ensureAudio();
    if (e.repeat) return;
    const adv = e.code === 'Space' || e.code === 'Enter';
    if (state === 'story' && adv) { advanceStory(); return; }
    if (state === 'complete' && adv && stateT > 0.8) { afterComplete(); return; }
    if (state === 'dead' && adv && stateT > 0.8) { beginLevel(levelIndex); return; }
    if (state === 'menu' && adv) { if (progress.ch1Done) playChapter2(); else playFrom(profile ? unlocked - 1 : 0); return; }
    if (state === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) { state = 'play'; return; }
    if ((state === 'shop' || state === 'levels') && e.code === 'Escape') { state = 'menu'; return; }
    if (state === 'howto') { if (adv || e.code === 'ArrowRight') { if (howto.i < HOWTO.length - 1) howto.i++; else closeHowTo(); } else if (e.code === 'ArrowLeft' && howto.i > 0) howto.i--; return; }
    if (state !== 'play') return;
    if (dialog) { if (adv) advanceDialog(); return; }
    if (e.code === 'Digit1') selectWeapon('knife');
    if (e.code === 'Digit2') selectWeapon('sword');
    if (e.code === 'Digit3') selectWeapon('gun');
    if (e.code === 'KeyQ') cycleWeapon();
    if (e.code === 'KeyR') useRoots();
    if (e.code === 'KeyE' || e.code === 'KeyF') toggleVehicle();
    if (e.code === 'KeyM') toggleMute();
    if (e.code === 'Escape' || e.code === 'KeyP') state = 'paused';
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; touches.clear(); joy.active = false; if (state === 'play') state = 'paused'; });

  // ======================= PROFILE PANEL =======================
  const $ = id => document.getElementById(id);
  const panel = $('panel');
  let draft = null, panelDone = null;
  function makeSwatches(el, colors, key) {
    el.innerHTML = '';
    colors.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', key + ' colour ' + (i + 1)); b.dataset.c = c;
      b.addEventListener('click', () => { draft[key] = c; syncPanel(); });
      el.appendChild(b);
    });
  }
  let panelMode = 'look', resetArmed = 0;
  function segSet(id, val) { for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.v === val)); }
  function syncPanel() {
    if (!panel || !draft) return;
    for (const [id, key] of [['pSkin', 'skin'], ['pHair', 'hair'], ['pOutfit', 'outfit']]) for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.c === draft[key]));
    segSet('pDiff', draft.difficulty); segSet('pAuto', draft.autoFire ? 'on' : 'off'); segSet('pSound', draft.sound ? 'on' : 'off');
    segSet('pVib', draft.vibrate ? 'on' : 'off'); segSet('pQual', draft.quality); segSet('pUnlock', draft.unlockAll ? 'on' : 'off');
    $('gLabel').textContent = Cloud.signedIn ? 'Sign out of Google' : 'Sign in with Google';
    $('gBtn').disabled = !Cloud.enabled;
    $('gStatus').textContent = Cloud.enabled ? (Cloud.signedIn ? Cloud.status : 'Sign in to save your progress and carry on from any device.') : 'Google sign-in is not set up yet. Progress is saved on this device.';
    const inst = window.CursedInstall;
    $('pInstall').hidden = !inst || inst.installed();
    $('pInstallHelp').textContent = inst && inst.installed() ? 'The Cursed is installed on this device.' : '';
    $('pReset').textContent = resetArmed > Date.now() ? 'Tap again to reset' : 'Reset progress';
    drawPreview();
  }
  function drawPreview() {
    const pc = $('pPreview'); if (!pc || panelMode !== 'look') return;
    const g = pc.getContext('2d');
    const saved = ctx; ctx = g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pc.width, pc.height);
    drawBust(lookFor(heroChar(), draft), '#ffe0b2', pc.width / 2, pc.height / 2, Math.min(pc.width, pc.height) / 2 - 6);
    ctx = saved;
  }
  function openPanel(mode, done, firstTime) {
    if (!panel) { if (done) done(); return; }
    panelMode = mode === 'settings' ? 'settings' : 'look';
    const p = profile || {};
    draft = { skin: p.skin || SKINS[1], hair: p.hair || HAIRS[1], outfit: p.outfit || OUTFITS[0], difficulty: settings.difficulty, autoFire: settings.autoFire,
      sound: !muted, vibrate: settings.vibrate, quality: settings.quality, unlockAll: settings.unlockAll };
    for (const sec of panel.querySelectorAll('[data-sec]')) sec.hidden = sec.dataset.sec !== panelMode;
    $('pTitle').textContent = panelMode === 'settings' ? 'Settings' : "Nimue's look";
    $('pSave').textContent = firstTime ? 'Start the adventure' : 'Save';
    panelDone = done || null; panelOpen = true; panel.hidden = false; resetArmed = 0;
    touches.clear(); joy.active = false;
    syncPanel();
  }
  if (panel) {
    makeSwatches($('pSkin'), SKINS, 'skin'); makeSwatches($('pHair'), HAIRS, 'hair'); makeSwatches($('pOutfit'), OUTFITS, 'outfit');
    const seg = (id, fn) => { for (const b of $(id).children) b.addEventListener('click', () => { fn(b.dataset.v); syncPanel(); }); };
    seg('pDiff', v => { draft.difficulty = v; });
    seg('pAuto', v => { draft.autoFire = v === 'on'; });
    seg('pSound', v => { draft.sound = v === 'on'; });
    seg('pVib', v => { draft.vibrate = v === 'on'; });
    seg('pQual', v => { draft.quality = v; });
    seg('pUnlock', v => { draft.unlockAll = v === 'on'; });
    $('gBtn').addEventListener('click', async () => {
      if (Cloud.signedIn) { Cloud.signOut(); syncPanel(); return; }
      const ok = await Cloud.signIn(false);
      if (ok) await mergeCloud();
      syncPanel();
    });
    $('pInstall').addEventListener('click', async () => {
      const inst = window.CursedInstall; if (!inst) return;
      const help = inst.help();
      if (inst.canPrompt()) await inst.prompt(); else $('pInstallHelp').textContent = help;
    });
    $('pReset').addEventListener('click', () => {
      if (resetArmed > Date.now()) {
        try { localStorage.removeItem('cursed_save'); } catch (e) { /* */ }
        location.reload(); return;
      }
      resetArmed = Date.now() + 3000; syncPanel(); setTimeout(syncPanel, 3100);
    });
    Cloud.onChange(() => { if (panelOpen) syncPanel(); });
    $('pForm').addEventListener('submit', e => {
      e.preventDefault();
      if (panelMode === 'look' || !profile) profile = { name: 'Nimue', skin: draft.skin, hair: draft.hair, outfit: draft.outfit };
      if (panelMode === 'settings') {
        settings.difficulty = draft.difficulty; settings.autoFire = draft.autoFire; settings.vibrate = draft.vibrate;
        settings.quality = draft.quality; settings.unlockAll = draft.unlockAll;
        if (muted === draft.sound) toggleMute();
      }
      saveProgress();
      panel.hidden = true; panelOpen = false;
      const d = panelDone; panelDone = null; if (d) d();
    });
  }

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
    get state() { return state; }, get player() { return player; }, get enemies() { return enemies; }, get allies() { return allies; }, get vehicles() { return vehicles; },
    get step() { return stepIndex; }, get dialog() { return dialog; }, get goal() { return goalText; }, get panelOpen() { return panelOpen; },
    beginLevel, playFrom, advanceDialog, advanceStory, useRoots, toggleVehicle, selectWeapon, afterComplete,
    setProfile(p) { profile = p; saveProgress(); }, settings,
  };
})();
