/*
 * THE CURSED — Chapter 2: The Hollow Hunt.
 * A 3D chase in three stages, played upright on a phone:
 *   1. Ravensgate streets  — run from the Hollow: change lane, jump, slide, dodge fire
 *   2. The Road West       — drive the lorry, dodge wrecks, shoot the Hollow riders
 *   3. Saltmarsh Harbour   — fight the Blackcoats on the quay and board the Grey Gull
 * Uses three.js (vendor/) and two animated models (models/).
 */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../vendor/utils/SkeletonUtils.js';

const LANE = 2.3;
const STAGES = [
  { key: 'streets', title: 'Ravensgate', sub: 'Run! Don\'t look back.', mode: 'foot', length: 900, v0: 11, v1: 16.5, theme: 'city' },
  { key: 'road', title: 'The Road West', sub: 'Drive! Your gun shoots the riders by itself.', mode: 'truck', length: 1300, v0: 21, v1: 30, theme: 'moor' },
  { key: 'harbour', title: 'Saltmarsh Harbour', sub: 'Weapons strike by themselves. The sword lasts 5 seconds.', mode: 'fight', kills: 12, v0: 6.5, v1: 8, theme: 'harbour' },
];
const THEMES = {
  city:    { sky: 0x2b1822, fog: 0x3b1f2a, near: 22, far: 130, ground: 'cobble', side: 'stone', sun: 0xffa36a, hemi: [0xff9a6a, 0x201018] },
  moor:    { sky: 0x4a3550, fog: 0x5c4260, near: 35, far: 210, ground: 'asphalt', side: 'heather', sun: 0xffc28a, hemi: [0xffb08a, 0x2a2030] },
  harbour: { sky: 0x2a3748, fog: 0x3a4858, near: 25, far: 150, ground: 'planks', side: 'water', sun: 0xcfe0ff, hemi: [0xaac4ff, 0x18202a] },
};
const LINES = {
  streets: [[0, 'Morwenna', 'Run, child! Whatever you hear behind you, do not stop!'], [70, 'Poppy', 'What ARE those things?!'], [330, 'Callum', 'Keep going! They\'re right behind us!'], [640, 'hero', 'The west gate. There!']],
  road: [[0, 'Callum', 'Get in! I\'m driving!'], [90, 'Poppy', 'Riders! Coming up behind us!'], [600, 'Callum', 'Hold on to something!'], [1050, 'hero', 'I can see the sea!']],
  harbour: [[0, 'Callum', 'Right. I\'ve had enough of running.'], [120, 'Poppy', 'There! The Grey Gull! Clear the quay!']],
};

export async function start(opts) {
  const frame = opts.frame;
  const hero = opts.heroName || 'Nimue';
  const diff = opts.difficulty || { dmg: 1, stam: 1, hearts: 3 };
  const high = opts.quality !== 'low';

  // ---------- DOM ----------
  const root = document.createElement('div');
  root.style.cssText = 'position:absolute;inset:0;z-index:8;background:#120a10;touch-action:none;';
  const glCanvas = document.createElement('canvas');
  glCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  const hud = document.createElement('canvas');
  hud.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
  root.append(glCanvas, hud);
  frame.appendChild(root);
  const g = hud.getContext('2d');

  let W = 360, H = 640, DPR = 1;
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: high, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = high;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 0.5, 0.1, 400);

  function resize() {
    const r = root.getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(300, r.height);
    DPR = Math.min(window.devicePixelRatio || 1, high ? 1.5 : 1);
    renderer.setPixelRatio(DPR); renderer.setSize(W, H, false);
    const hd = Math.min(window.devicePixelRatio || 1, 2);
    hud.width = Math.round(W * hd); hud.height = Math.round(H * hd); g.setTransform(hd, 0, 0, hd, 0, 0);
    camera.aspect = W / H;
    // keep all three lanes in view, whatever the screen shape
    const need = 3.9, dist = 8;
    camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(need / dist / camera.aspect)), 55, 92);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  // ---------- audio ----------
  let actx = null;
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
  function tone(type, f0, f1, dur, vol) {
    if (!actx || muted) return;
    try {
      const t = actx.currentTime, o = actx.createOscillator(), gg = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      gg.gain.setValueAtTime(vol, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(gg); gg.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* */ }
  }
  const sfx = {
    coin: () => tone('sine', 1320, 1980, 0.08, 0.06), jump: () => tone('triangle', 300, 700, 0.15, 0.08), slide: () => tone('sawtooth', 200, 90, 0.2, 0.05),
    hit: () => tone('square', 140, 60, 0.25, 0.14), lane: () => tone('sine', 500, 620, 0.05, 0.03), shoot: () => tone('square', 220, 60, 0.08, 0.08),
    slash: () => { tone('sine', 1400, 2600, 0.2, 0.06); tone('triangle', 520, 240, 0.2, 0.05); }, boom: () => tone('sawtooth', 90, 30, 0.5, 0.16),
    win: () => { tone('sine', 660, 990, 0.15, 0.1); setTimeout(() => tone('sine', 990, 1480, 0.25, 0.1), 140); },
  };
  let muted = !!opts.muted;
  const vibrate = ms => { try { if (opts.vibrate !== false && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* */ } };

  // ---------- textures ----------
  function canvasTex(w, h, draw, rx, ry) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const TEX = {
    cobble: canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#3a3438'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 22) for (let x = (y / 22) % 2 ? -11 : 0; x < w; x += 28) {
        const v = 70 + Math.random() * 40; c.fillStyle = `rgb(${v},${v - 6},${v - 2})`;
        c.beginPath(); c.roundRect ? c.roundRect(x + 2, y + 2, 24, 18, 6) : c.rect(x + 2, y + 2, 24, 18); c.fill();
      }
    }, 3, 6),
    asphalt: canvasTex(256, 512, (c, w, h) => {
      c.fillStyle = '#2e2f33'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000; i++) { const v = 40 + Math.random() * 30; c.fillStyle = `rgb(${v},${v},${v + 4})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      c.fillStyle = '#e8e8e8'; c.fillRect(8, 0, 6, h); c.fillRect(w - 14, 0, 6, h);
      c.fillStyle = '#f2f2f2'; for (let y = 0; y < h; y += 128) { c.fillRect(w / 3 - 3, y, 6, 70); c.fillRect((2 * w) / 3 - 3, y, 6, 70); }
    }, 1, 6),
    planks: canvasTex(256, 256, (c, w, h) => {
      for (let x = 0; x < w; x += 32) { const v = 90 + Math.random() * 40; c.fillStyle = `rgb(${v},${v * 0.7},${v * 0.45})`; c.fillRect(x, 0, 32, h); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(x, 0, 3, h); }
      c.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 2);
    }, 3, 6),
    stone: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#4a4246'; c.fillRect(0, 0, w, h); for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},255,0.04)`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }, 4, 8),
    heather: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#4c5a34'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = Math.random() < 0.3 ? '#7a5a8a' : Math.random() < 0.5 ? '#5e6e3e' : '#3e4a2a'; c.fillRect(Math.random() * w, Math.random() * h, 2, 3); } }, 6, 12),
    water: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#20374a'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,200,230,0.25)'; c.lineWidth = 2; for (let i = 0; i < 30; i++) { const x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 6, y - 3, x + 12, y); c.stroke(); } }, 6, 12),
    windows: canvasTex(128, 256, (c, w, h) => {
      c.fillStyle = '#2a2226'; c.fillRect(0, 0, w, h);
      for (let y = 8; y < h; y += 28) for (let x = 8; x < w; x += 30) { c.fillStyle = Math.random() < 0.35 ? '#ffb45a' : '#1a1418'; c.fillRect(x, y, 16, 18); }
    }, 1, 1),
    barrier: canvasTex(128, 64, (c, w, h) => { for (let x = -h; x < w; x += 32) { c.fillStyle = '#d8d0c0'; c.beginPath(); c.moveTo(x, h); c.lineTo(x + 16, h); c.lineTo(x + 16 + h, 0); c.lineTo(x + h, 0); c.fill(); } c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#b3243a'; c.fillRect(0, 0, w, h); }, 1, 1),
  };

  // ---------- shared materials & geometry ----------
  const M = {
    wood: new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x4a3018, roughness: 0.95 }),
    barrier: new THREE.MeshStandardMaterial({ map: TEX.barrier, roughness: 0.7 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x6a6e74, roughness: 0.45, metalness: 0.6 }),
    stoneWall: new THREE.MeshStandardMaterial({ color: 0x5a5054, roughness: 0.95 }),
    fire: new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    fireCore: new THREE.MeshBasicMaterial({ color: 0xffe07a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
    pit: new THREE.MeshBasicMaterial({ color: 0x050203 }),
    pitGlow: new THREE.MeshBasicMaterial({ color: 0xff3a10, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }),
    coin: new THREE.MeshStandardMaterial({ color: 0xffc928, metalness: 0.9, roughness: 0.25, emissive: 0x4a3000 }),
    hollow: new THREE.MeshStandardMaterial({ color: 0x0b0709, roughness: 1, emissive: 0x3a0606, transparent: true, opacity: 0.88 }),
    eye: new THREE.MeshBasicMaterial({ color: 0xff5a1a }),
    wave: new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    tracer: new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffd08a }),
    hull: new THREE.MeshStandardMaterial({ color: 0x2f4a5a, roughness: 0.7 }),
    hullRed: new THREE.MeshStandardMaterial({ color: 0x8e2a22, roughness: 0.7 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x2f5a2a, roughness: 1 }),
  };
  const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1),
    coin: new THREE.CylinderGeometry(0.32, 0.32, 0.08, 20),
    flame: new THREE.ConeGeometry(0.35, 1.2, 7),
    sphere: new THREE.SphereGeometry(1, 14, 10),
    capsule: new THREE.CapsuleGeometry(0.28, 0.9, 4, 10),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
    cone: new THREE.ConeGeometry(1, 1, 8),
    rock: new THREE.DodecahedronGeometry(1, 0),
  };
  const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(GEO.box, mat); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = high; m.receiveShadow = high; return m; };

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1.0);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.castShadow = high;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 14, bottom: -6, near: 1, far: 60 });
  scene.add(hemi, sun, sun.target);

  // ---------- loading ----------
  let loadP = 0, loadText = 'Loading Chapter 2...';
  function drawLoading() {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#120a10'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffcc80'; g.textAlign = 'center'; g.font = '800 22px Georgia, serif'; g.fillText('Chapter 2: The Hollow Hunt', W / 2, H * 0.42);
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(W / 2 - 110, H * 0.48, 220, 10);
    g.fillStyle = '#9ff3ff'; g.fillRect(W / 2 - 110, H * 0.48, 220 * loadP, 10);
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = '600 13px system-ui, sans-serif'; g.fillText(loadText, W / 2, H * 0.48 + 32);
  }
  resize(); drawLoading();
  const loader = new GLTFLoader();
  const loadModel = (url, share) => new Promise((res, rej) => loader.load(new URL(url, import.meta.url).href, res, e => { if (e.total) { loadP = Math.min(1, loadP + (e.loaded / e.total) * share * 0.02); drawLoading(); } }, rej));
  let heroGltf, coatGltf;
  try {
    const MODELS = Object.assign({ hero: '../models/hero.glb', blackcoat: '../models/blackcoat.glb' }, opts.models || {});
    heroGltf = await loadModel(MODELS.hero, 0.55); loadP = 0.55; drawLoading();
    coatGltf = await loadModel(MODELS.blackcoat, 0.45); loadP = 1; drawLoading();
  } catch (e) {
    loadText = 'Could not load the 3D models. Check your connection.'; drawLoading();
    await new Promise(r => setTimeout(r, 2500)); destroy(); opts.onExit && opts.onExit(); return { destroy };
  }

  function makeCharacter(gltf, body, joints, scale = 1) {
    const obj = cloneSkinned(gltf.scene);
    obj.traverse(o => {
      if (o.isMesh) {
        o.castShadow = high; o.receiveShadow = false; o.frustumCulled = false;
        o.material = o.material.clone();
        const n = (o.material.name || '').toLowerCase();
        if (body !== undefined && joints !== undefined) {
          if (n.includes('joint')) { o.material.color.setHex(joints); o.material.metalness = 0.6; o.material.roughness = 0.35; }
          else { o.material.color.setHex(body); o.material.metalness = 0.15; o.material.roughness = 0.55; }
        }
      }
    });
    obj.scale.setScalar(scale);
    const mixer = new THREE.AnimationMixer(obj);
    const acts = {};
    for (const clip of gltf.animations) acts[clip.name.toLowerCase()] = mixer.clipAction(clip);
    return { obj, mixer, acts };
  }
  const outfit = new THREE.Color(opts.outfit || '#b3243a').getHex();
  const player = makeCharacter(heroGltf, outfit, 0xd8dde3, 1);
  const poppy = makeCharacter(heroGltf, 0x3f8f3a, 0xc9a56b, 0.9);
  const callum = makeCharacter(heroGltf, 0x1f4e8c, 0x9aa3ad, 0.98);
  for (const c of [player, poppy, callum]) { c.obj.rotation.y = Math.PI; (c.acts.run || c.acts.walk).play(); scene.add(c.obj); }

  // ---------- the Hollow (demons made of ash and shadow) ----------
  function makeDemon(scale) {
    const d = new THREE.Group();
    const body = new THREE.Mesh(GEO.capsule, M.hollow); body.scale.set(1.3, 1.3, 1.1); body.position.y = 1.1;
    const head = new THREE.Mesh(GEO.sphere, M.hollow); head.scale.setScalar(0.32); head.position.set(0, 1.95, -0.1);
    const armL = new THREE.Mesh(GEO.capsule, M.hollow); armL.scale.set(0.45, 1.1, 0.45); armL.position.set(-0.55, 1.35, -0.2); armL.rotation.x = -1.1;
    const armR = armL.clone(); armR.position.x = 0.55;
    const e1 = new THREE.Mesh(GEO.sphere, M.eye); e1.scale.setScalar(0.06); e1.position.set(-0.11, 2.0, -0.38);
    const e2 = e1.clone(); e2.position.x = 0.11;
    d.add(body, head, armL, armR, e1, e2);
    d.userData = { armL, armR, phase: Math.random() * 6 };
    d.scale.setScalar(scale);
    return d;
  }
  const demons = [makeDemon(0.85), makeDemon(0.8), makeDemon(0.95), makeDemon(0.75)];
  demons.forEach(d => scene.add(d));

  // ---------- lorry ----------
  function makeLorry() {
    const t = new THREE.Group();
    const green = new THREE.MeshStandardMaterial({ color: 0x3a4a2c, roughness: 0.75, metalness: 0.2 });
    const canvas = new THREE.MeshStandardMaterial({ color: 0x5a5a40, roughness: 1 });
    t.add(box(2.3, 0.5, 6.2, M.metal, 0, 0.75, 0));
    t.add(box(2.3, 1.6, 1.8, green, 0, 1.75, -2.2));
    t.add(box(2.2, 0.7, 0.08, new THREE.MeshStandardMaterial({ color: 0x9cc8e8, roughness: 0.1, metalness: 0.5 }), 0, 2.05, -3.12));
    t.add(box(2.35, 2.1, 4.0, canvas, 0, 2.0, 0.9));
    const hl = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
    t.add(box(0.35, 0.22, 0.05, hl, -0.8, 1.25, -3.14), box(0.35, 0.22, 0.05, hl, 0.8, 1.25, -3.14));
    const wheels = [];
    for (const z of [-2.2, 0.6, 2.2]) for (const x of [-1.15, 1.15]) {
      const w = new THREE.Mesh(GEO.cyl, new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }));
      w.scale.set(0.5, 0.35, 0.5); w.rotation.z = Math.PI / 2; w.position.set(x, 0.5, z); w.castShadow = high; t.add(w); wheels.push(w);
    }
    t.userData.wheels = wheels;
    return t;
  }
  const lorry = makeLorry(); lorry.visible = false; scene.add(lorry);

  // ---------- road tiles ----------
  const TILE = 40, NT = 7;
  const tiles = [];
  const roadMat = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  const sideMat = new THREE.MeshStandardMaterial({ roughness: 1 });
  const roadGeo = new THREE.PlaneGeometry(9, TILE), sideGeo = new THREE.PlaneGeometry(60, TILE);
  for (let i = 0; i < NT; i++) {
    const grp = new THREE.Group();
    const road = new THREE.Mesh(roadGeo, roadMat); road.rotation.x = -Math.PI / 2; road.receiveShadow = high;
    const l = new THREE.Mesh(sideGeo, sideMat); l.rotation.x = -Math.PI / 2; l.position.set(-34.5, -0.02, 0); l.receiveShadow = high;
    const r = l.clone(); r.position.x = 34.5;
    grp.add(road, l, r); grp.position.z = -i * TILE + TILE / 2; scene.add(grp); tiles.push(grp);
  }

  // ---------- game state ----------
  let stageIdx = 0, stage = STAGES[0];
  let dist = 0, speed = 0, laneT = 0, x = 0, y = 0, vy = 0, slideT = 0, invul = 0, stumbleT = 0;
  let hearts = diff.hearts, truckHp = 100, coins = 0, kills = 0, stam = 100, stamT = 0, exhausted = 0;
  let mode = 'intro', modeT = 0, paused = false, chase = 6, lineIdx = 0, subtitle = null, banner = null, ended = false, boatSpawned = false, boat = null;
  let nextSpawn = 30, nextProp = 0, nextRider = 4, shootCool = 0, allyCool = 2.5, airTime = 0;
  const obstacles = [], props = [], coinObjs = [], riders = [], enemies = [], fx = [];

  function clearWorld() {
    for (const list of [obstacles, props, coinObjs, riders, fx]) { for (const o of list) scene.remove(o.mesh || o); list.length = 0; }
    for (const e of enemies) scene.remove(e.c.obj); enemies.length = 0;
    if (boat) { scene.remove(boat); boat = null; }
  }

  function setupStage(i) {
    stageIdx = i; stage = STAGES[i];
    clearWorld();
    const th = THEMES[stage.theme];
    scene.background = new THREE.Color(th.sky);
    scene.fog = new THREE.Fog(th.fog, th.near, th.far);
    hemi.color.setHex(th.hemi[0]); hemi.groundColor.setHex(th.hemi[1]); hemi.intensity = 1.1;
    sun.color.setHex(th.sun);
    roadMat.map = TEX[th.ground]; roadMat.needsUpdate = true;
    sideMat.map = TEX[th.side]; sideMat.color.setHex(th.side === 'water' ? 0x9fc0d8 : 0xffffff); sideMat.metalness = th.side === 'water' ? 0.3 : 0; sideMat.roughness = th.side === 'water' ? 0.35 : 1; sideMat.needsUpdate = true;
    dist = 0; speed = stage.v0; laneT = 0; x = 0; y = 0; vy = 0; slideT = 0; invul = 0; stumbleT = 0; chase = 6;
    hearts = diff.hearts; truckHp = 100; kills = 0; stam = 100; exhausted = 0; boatSpawned = false;
    nextSpawn = 35; nextProp = -20; nextRider = 3; lineIdx = 0; subtitle = null;
    tiles.forEach((t, k) => { t.position.z = -k * TILE + TILE / 2; });
    const truck = stage.mode === 'truck';
    lorry.visible = truck; player.obj.visible = !truck; poppy.obj.visible = !truck; callum.obj.visible = !truck;
    demons.forEach(d => { d.visible = stage.mode === 'foot'; });
    mode = 'intro'; modeT = 0; banner = { title: `Stage ${i + 1} of 3: ${stage.title}`, sub: stage.sub, t: 2.6 };
    coach.wait = false;
    if (i === 0 && coach.on) {
      coach.i = 0;
      addObstacle('cart', [0, 1], 48, { tut: true }); addCoins(-1, 40, 5);
      addObstacle('barrier', [-1, 0, 1], 88, { tut: true }); addObstacle('beam', [], 128, { tut: true }); nextSpawn = 170;
    }
    while (nextProp < 180) spawnProps(nextProp), nextProp += stage.theme === 'city' ? 9 : 12;
  }

  // ---------- scenery ----------
  const winMats = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ map: TEX.windows, emissive: 0xffffff, emissiveMap: TEX.windows, emissiveIntensity: 0.55, roughness: 0.9 }));
  function spawnProps(d) {
    const th = stage.theme, z = -d;
    for (const side of [-1, 1]) {
      let m;
      if (th === 'city') {
        const w = rnd(5, 8), h = rnd(9, 24), dd = rnd(7, 9);
        m = new THREE.Group();
        const b = new THREE.Mesh(GEO.box, winMats[Math.floor(Math.random() * 3)]); b.scale.set(w, h, dd); b.position.y = h / 2; b.castShadow = false; b.receiveShadow = high;
        const roof = box(w + 0.4, 0.6, dd + 0.4, M.stoneWall, 0, h + 0.3, 0);
        m.add(b, roof);
        m.position.set(side * (6.2 + w / 2), 0, z);
        if (Math.random() < 0.4) { const lampPost = box(0.15, 4, 0.15, M.metal, side * 5.2, 2, z + 4); const bulb = new THREE.Mesh(GEO.sphere, M.lamp); bulb.scale.setScalar(0.25); bulb.position.set(side * 5.2, 4.1, z + 4); props.push({ mesh: lampPost, z: z + 4 }, { mesh: bulb, z: z + 4 }); scene.add(lampPost, bulb); }
      } else if (th === 'moor') {
        m = new THREE.Group();
        if (Math.random() < 0.6) {
          const tr = box(0.3, 2.2, 0.3, M.darkWood, 0, 1.1, 0);
          const top = new THREE.Mesh(GEO.cone, M.leaf); top.scale.set(1.6, 3.6, 1.6); top.position.y = 3.6; top.castShadow = high;
          m.add(tr, top); m.position.set(side * rnd(7, 16), 0, z);
        } else {
          m.add(box(rnd(4, 9), 0.9, 0.6, M.stoneWall, 0, 0.45, 0)); m.position.set(side * rnd(6.5, 10), 0, z);
        }
        if (Math.random() < 0.15) { const hill = new THREE.Mesh(GEO.sphere, M.leaf); hill.scale.set(rnd(18, 30), rnd(6, 12), rnd(18, 30)); hill.position.set(side * rnd(40, 60), -2, z); props.push({ mesh: hill, z }); scene.add(hill); }
      } else {
        m = new THREE.Group();
        if (Math.random() < 0.5) {
          for (let k = 0; k < 3; k++) m.add(box(1.4, 1.2, 1.4, k % 2 ? M.wood : M.darkWood, rnd(-0.5, 0.5), 0.6 + k * 1.2 * (Math.random() < 0.5 ? 1 : 0), rnd(-0.5, 0.5)));
          m.position.set(side * rnd(5.3, 6.5), 0, z);
        } else {
          const hull = box(3.2, 1.6, 9, Math.random() < 0.5 ? M.hull : M.hullRed, 0, 0.3, 0);
          const cab = box(2.0, 1.8, 2.6, M.metal, 0, 1.9, 1.5);
          const mast = box(0.15, 7, 0.15, M.wood, 0, 4, -1);
          m.add(hull, cab, mast); m.position.set(side * rnd(10, 14), -0.4, z); m.rotation.y = rnd(-0.2, 0.2);
        }
      }
      props.push({ mesh: m, z }); scene.add(m);
    }
  }

  // ---------- obstacles ----------
  const laneX = l => l * LANE;
  function addObstacle(type, lanes, d, extra = {}) {
    const z = -d, grp = new THREE.Group();
    let len = 1.2;
    for (const l of lanes) {
      const lx = laneX(l);
      if (type === 'barrier') { grp.add(box(2.0, 0.85, 0.35, M.barrier, lx, 0.65, 0), box(0.12, 1.1, 0.4, M.darkWood, lx - 0.9, 0.55, 0), box(0.12, 1.1, 0.4, M.darkWood, lx + 0.9, 0.55, 0)); len = 0.8; }
      else if (type === 'crate') { grp.add(box(1.9, 0.95, 1.3, M.wood, lx, 0.48, 0)); len = 1.4; }
      else if (type === 'cart') { grp.add(box(2.0, 1.4, 3.0, M.wood, lx, 1.3, 0), box(2.1, 0.25, 3.1, M.darkWood, lx, 2.05, 0)); for (const s of [-1, 1]) for (const zz of [-1, 1]) { const w = new THREE.Mesh(GEO.cyl, M.darkWood); w.scale.set(0.55, 0.15, 0.55); w.rotation.z = Math.PI / 2; w.position.set(lx + s * 1.05, 0.55, zz); grp.add(w); } len = 3.0; }
      else if (type === 'car') {
        const col = [0x8e2a22, 0x2a4a8e, 0xc9c9c9, 0x3a3a3a, 0x6a5a2a][Math.floor(Math.random() * 5)];
        const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.4 });
        grp.add(box(1.9, 0.75, 4.0, mat, lx, 0.65, 0), box(1.6, 0.6, 2.0, new THREE.MeshStandardMaterial({ color: 0x1c2630, roughness: 0.15, metalness: 0.6 }), lx, 1.3, 0.2));
        len = 4.0;
      } else if (type === 'debris') { for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(GEO.rock, M.stoneWall); r.scale.setScalar(rnd(0.5, 0.9)); r.position.set(lx + rnd(-0.6, 0.6), 0.4, rnd(-0.8, 0.8)); r.castShadow = high; grp.add(r); } len = 2.0; }
      else if (type === 'fire') {
        const base = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.6), M.pit); base.rotation.x = -Math.PI / 2; base.position.set(lx, 0.02, 0); grp.add(base);
        for (let k = 0; k < 6; k++) { const f = new THREE.Mesh(GEO.flame, k % 2 ? M.fire : M.fireCore); f.position.set(lx + rnd(-0.75, 0.75), 0.5, rnd(-0.6, 0.6)); f.userData.flame = rnd(0, 6); grp.add(f); }
        len = 1.6;
      }
    }
    if (type === 'beam') {
      grp.add(box(3 * LANE + 0.6, 0.45, 0.5, M.darkWood, 0, 1.55, 0), box(0.4, 1.8, 0.4, M.darkWood, -(1.5 * LANE + 0.4), 0.9, 0), box(0.4, 1.8, 0.4, M.darkWood, 1.5 * LANE + 0.4, 0.9, 0));
      if (stage.theme === 'harbour') grp.children[0].material = M.metal;
      len = 0.6; lanes = [-1, 0, 1];
    } else if (type === 'gap') {
      const pit = new THREE.Mesh(new THREE.PlaneGeometry(3 * LANE + 1.2, 3.2), M.pit); pit.rotation.x = -Math.PI / 2; pit.position.y = 0.025; grp.add(pit);
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(3 * LANE + 1.2, 0.3), M.pitGlow); e.rotation.x = -Math.PI / 2; e.position.set(0, 0.03, s * 1.55); grp.add(e); }
      len = 3.0; lanes = [-1, 0, 1];
    }
    grp.position.z = z; scene.add(grp);
    obstacles.push({ mesh: grp, type, lanes, z, len, hit: false, ...extra });
  }
  function addCoins(lane, d, n, arc) {
    for (let k = 0; k < n; k++) {
      const c = new THREE.Mesh(GEO.coin, M.coin); c.rotation.x = Math.PI / 2;
      const zz = -(d + k * 1.6);
      const yy = arc ? 0.9 + Math.sin((k / (n - 1)) * Math.PI) * 1.6 : 0.9;
      c.position.set(laneX(lane), yy, zz); scene.add(c);
      coinObjs.push({ mesh: c, lane, z: zz, y: yy });
    }
  }
  function spawnPattern(d) {
    const m = stage.mode, r = Math.random(), lanes = [-1, 0, 1].sort(() => Math.random() - 0.5);
    if (m === 'foot') {
      if (d > 220 && r < 0.1) { addObstacle('gap', [], d); addCoins(lanes[0], d - 4, 5, true); return 26; }
      if (r < 0.28) { addObstacle('barrier', [lanes[0], lanes[1]], d); addCoins(lanes[2], d - 3, 6); return 20; }
      if (r < 0.46) { addObstacle('beam', [], d); addCoins(lanes[0], d - 2, 4); return 22; }
      if (r < 0.66) { addObstacle('cart', [lanes[0], lanes[1]], d); addCoins(lanes[2], d - 4, 6); return 24; }
      if (r < 0.84) { const all = Math.random() < 0.35; addObstacle('fire', all ? [-1, 0, 1] : [lanes[0]], d); if (!all) addCoins(lanes[1], d - 3, 5); else addCoins(lanes[1], d - 3, 5, true); return 20; }
      addObstacle('barrier', [lanes[0]], d); addObstacle('cart', [lanes[1]], d + 9); addCoins(lanes[2], d - 2, 8); return 28;
    }
    if (m === 'truck') {
      if (r < 0.45) { addObstacle('car', [lanes[0]], d); if (Math.random() < 0.5) addObstacle('car', [lanes[1]], d + 14); addCoins(lanes[2], d - 4, 6); return 30; }
      if (r < 0.7) { addObstacle('debris', [lanes[0], lanes[1]], d); addCoins(lanes[2], d - 4, 6); return 34; }
      addObstacle('fire', [lanes[0]], d); addObstacle('car', [lanes[1]], d + 6); addCoins(lanes[2], d, 6); return 32;
    }
    // harbour: light obstacles between enemy waves
    if (r < 0.4) { addObstacle('crate', [lanes[0]], d); addCoins(lanes[1], d - 2, 4); return 22; }
    if (r < 0.6) { addObstacle('beam', [], d); return 24; }
    addCoins(lanes[0], d, 6); return 18;
  }

  // ---------- enemies: Hollow riders and Blackcoats ----------
  function makeRider() {
    const r = new THREE.Group();
    const horse = new THREE.Group();
    horse.add(box(0.7, 0.8, 2.0, M.hollow, 0, 1.3, 0), box(0.45, 0.6, 0.9, M.hollow, 0, 1.9, -1.1));
    const legs = [];
    for (const lx of [-0.25, 0.25]) for (const lz of [-0.7, 0.7]) { const l = box(0.16, 0.95, 0.16, M.hollow, lx, 0.5, lz); legs.push(l); horse.add(l); }
    const e1 = new THREE.Mesh(GEO.sphere, M.eye); e1.scale.setScalar(0.07); e1.position.set(-0.14, 2.0, -1.55); horse.add(e1, e1.clone().translateX(0.28));
    const rider = new THREE.Mesh(GEO.capsule, M.hollow); rider.scale.set(1.1, 1.0, 1.0); rider.position.set(0, 2.4, 0.1);
    const re = new THREE.Mesh(GEO.sphere, M.eye); re.scale.setScalar(0.06); re.position.set(-0.1, 2.95, -0.25);
    r.add(horse, rider, re, re.clone().translateX(0.2));
    r.userData.legs = legs;
    return r;
  }
  function spawnRider() {
    const lanes = [-1, 0, 1].filter(l => Math.abs(laneX(l) - x) > 1);
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    const m = makeRider(); m.position.set(laneX(lane), 0, -dist + 14);
    scene.add(m);
    riders.push({ mesh: m, lane, x: laneX(lane), z: -dist + 14, v: speed + rnd(5, 8), hp: 2, cool: 0, swerveT: rnd(1.2, 2.4) });
  }
  function spawnBlackcoat() {
    const lane = [-1, 0, 1][Math.floor(Math.random() * 3)];
    const c = makeCharacter(coatGltf);
    (c.acts.run || c.acts.walk).play();
    c.obj.position.set(laneX(lane), 0, -dist - 46);
    scene.add(c.obj);
    enemies.push({ c, lane, z: -dist - 46, hp: 2, hitT: 0 });
  }
  function makeBoat() {
    const b = new THREE.Group();
    b.add(box(4.5, 2.0, 12, M.hull, 0, 0.2, 0), box(3.2, 2.2, 3.5, M.metal, 0, 2.2, 2), box(0.2, 8, 0.2, M.wood, 0, 5, -2));
    const flag = box(1.2, 0.7, 0.05, new THREE.MeshBasicMaterial({ color: 0xb3243a }), 0.6, 8.6, -2); b.add(flag);
    b.position.set(0, -0.6, -dist - 70);
    return b;
  }

  // ---------- particles ----------
  const PN = 400;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3);
  const pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts);
  let pNext = 0;
  function burst(px, py, pz, n, color, sp = 4, up = 2) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const k = pNext; pNext = (pNext + 1) % PN;
      pPos[k * 3] = px; pPos[k * 3 + 1] = py; pPos[k * 3 + 2] = pz;
      pVel[k * 3] = rnd(-sp, sp); pVel[k * 3 + 1] = rnd(0, up * 2); pVel[k * 3 + 2] = rnd(-sp, sp);
      pCol[k * 3] = c.r; pCol[k * 3 + 1] = c.g; pCol[k * 3 + 2] = c.b; pLife[k] = rnd(0.4, 0.9);
    }
  }
  function updateParticles(dt) {
    for (let k = 0; k < PN; k++) {
      if (pLife[k] <= 0) { pPos[k * 3 + 1] = -100; continue; }
      pLife[k] -= dt;
      pVel[k * 3 + 1] -= 6 * dt;
      pPos[k * 3] += pVel[k * 3] * dt; pPos[k * 3 + 1] += pVel[k * 3 + 1] * dt; pPos[k * 3 + 2] += pVel[k * 3 + 2] * dt;
      const f = Math.max(0, pLife[k]); pCol[k * 3] *= 0.995 + f * 0.0;
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  }
  // drifting embers
  const EN = high ? 140 : 60;
  const eGeo = new THREE.BufferGeometry(), ePos = new Float32Array(EN * 3);
  for (let i = 0; i < EN; i++) { ePos[i * 3] = rnd(-12, 12); ePos[i * 3 + 1] = rnd(0, 10); ePos[i * 3 + 2] = rnd(-40, 5); }
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const embers = new THREE.Points(eGeo, new THREE.PointsMaterial({ size: 0.12, color: 0xff9a4a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  embers.frustumCulled = false; scene.add(embers);

  function addFx(mesh, life, update) { scene.add(mesh); fx.push({ mesh, life, max: life, update }); }

  // ---------- input: swipe anywhere ----------
  const ptr = { id: -1, sx: 0, sy: 0, t: 0, done: false };
  const uiBtns = [];
  const coach = { on: !!opts.tutorial, i: 0, wait: false, steps: [
    { d: 48, need: 'left', a: 'SWIPE LEFT', b: 'to dodge the cart' },
    { d: 88, need: 'up', a: 'SWIPE UP', b: 'to jump over the barrier' },
    { d: 128, need: 'down', a: 'SWIPE DOWN', b: 'to slide under the beam' },
  ] };
  function coachNext() {
    coach.wait = false; coach.i++;
    if (coach.i >= coach.steps.length) { coach.on = false; say('Poppy', 'You\'ve got it! Now RUN!', 2.5); if (opts.onTutorialDone) opts.onTutorialDone(); }
  }
  function act(a) {
    if (mode !== 'run' || paused) return;
    if (coach.wait && a === coach.steps[coach.i].need) setTimeout(coachNext, 0);
    const truck = stage.mode === 'truck';
    if (a === 'left' && laneT > -1) { laneT--; sfx.lane(); }
    else if (a === 'right' && laneT < 1) { laneT++; sfx.lane(); }
    else if (a === 'up' && !truck && y <= 0.01 && slideT <= 0) { vy = 9; sfx.jump(); }
    else if (a === 'up' && !truck && slideT > 0) { slideT = 0; vy = 9; sfx.jump(); }
    else if (a === 'down' && !truck) { if (y > 0.05) vy = -16; slideT = 0.75; sfx.slide(); }
    else if (a === 'tap') attack();
  }
  hud.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (actx && actx.state === 'suspended') actx.resume();
    const r = hud.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    for (const b of uiBtns) if (px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) { b.fn(); return; }
    ptr.id = e.pointerId; ptr.sx = px; ptr.sy = py; ptr.t = performance.now(); ptr.done = false;
  });
  hud.addEventListener('pointermove', e => {
    if (e.pointerId !== ptr.id || ptr.done) return;
    const r = hud.getBoundingClientRect(), dx = e.clientX - r.left - ptr.sx, dy = e.clientY - r.top - ptr.sy;
    if (Math.hypot(dx, dy) > 28) { ptr.done = true; act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down')); }
  });
  hud.addEventListener('pointerup', e => { if (e.pointerId === ptr.id && !ptr.done && performance.now() - ptr.t < 400) act('tap'); ptr.id = -1; });
  function onKey(e) {
    const k = e.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    if (k === 'ArrowLeft' || k === 'KeyA') act('left');
    else if (k === 'ArrowRight' || k === 'KeyD') act('right');
    else if (k === 'ArrowUp' || k === 'KeyW' || (k === 'Space' && stage.mode !== 'fight' && stage.mode !== 'truck')) act('up');
    else if (k === 'ArrowDown' || k === 'KeyS') act('down');
    else if (k === 'KeyJ' || k === 'KeyF' || k === 'Enter' || k === 'Space') act('tap');
    else if (k === 'Escape' || k === 'KeyP') paused = !paused;
  }
  window.addEventListener('keydown', onKey);

  // ---------- combat ----------
  function attack() {
    if (stage.mode === 'truck') { shootRider(true); return; }
    if (stage.mode !== 'fight') return;
    if (shootCool > 0) return;
    if (exhausted <= 0) {
      // the cursed sword: a blade of light down your lane
      shootCool = 0.35; sfx.slash();
      const wave = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.12, 6, 20, Math.PI), M.wave);
      wave.rotation.set(Math.PI / 2, 0, 0); wave.position.set(laneX(laneT), 1.1, -dist - 1);
      addFx(wave, 0.5, (f, dt) => { f.mesh.position.z -= 60 * dt; f.mesh.material.opacity = 0.85 * (f.life / f.max); });
      const lx = laneX(laneT);
      let firstFar = null;
      for (const e of enemies) {
        if (Math.abs(e.c.obj.position.x - lx) > 1.2) continue;
        const ahead = -dist - e.z;
        if (ahead > -1 && ahead < 7) hurtEnemy(e, 2);
        else if (ahead >= 7 && ahead < 32 && (!firstFar || e.z > firstFar.z)) firstFar = e;
      }
      if (firstFar) hurtEnemy(firstFar, 2);
    } else {
      // too tired: the pistol
      shootCool = 0.4; sfx.shoot();
      const lx = laneX(laneT);
      let tgt = null;
      for (const e of enemies) { const ahead = -dist - e.z; if (Math.abs(e.c.obj.position.x - lx) < 1.2 && ahead > 0 && ahead < 30 && (!tgt || e.z > tgt.z)) tgt = e; }
      if (tgt) { tracer(x, 1.3, -dist - 0.5, tgt.c.obj.position.x, 1.3, tgt.z); hurtEnemy(tgt, 1); }
    }
  }
  function tracer(x1, y1, z1, x2, y2, z2) {
    const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    const m = new THREE.Mesh(GEO.box, M.tracer); m.scale.set(0.05, 0.05, len);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); m.lookAt(x2, y2, z2);
    addFx(m, 0.08, () => {});
  }
  function hurtEnemy(e, dmg) {
    e.hp -= dmg; e.hitT = 0.15;
    burst(e.c.obj.position.x, 1.3, e.z, 10, 0xff3030, 3, 1.5);
    if (e.hp <= 0) {
      scene.remove(e.c.obj); enemies.splice(enemies.indexOf(e), 1); kills++; coins += 3; sfx.boom();
      burst(e.c.obj.position.x, 1.2, e.z, 20, 0xffc928, 4, 2);
    }
  }
  function shootRider(manual) {
    if (shootCool > 0) return;
    let tgt = null, best = 1e9;
    for (const r of riders) { const ahead = -dist - r.z; if (ahead > -8 && ahead < 40) { const s = Math.abs(ahead) + Math.abs(r.x - x) * 2; if (s < best) { best = s; tgt = r; } } }
    if (!tgt) { if (manual) shootCool = 0.15; return; }
    shootCool = 0.32; sfx.shoot();
    tracer(x, 2.4, -dist - 2, tgt.x, 2.2, tgt.z);
    tgt.hp--; burst(tgt.x, 2.2, tgt.z, 8, 0xff6a2a, 3, 1.5);
    if (tgt.hp <= 0) { scene.remove(tgt.mesh); riders.splice(riders.indexOf(tgt), 1); coins += 4; sfx.boom(); burst(tgt.x, 1.6, tgt.z, 30, 0x332222, 5, 2); burst(tgt.x, 1.6, tgt.z, 15, 0xff6a2a, 4, 2); }
  }

  function say(who, text, t = 3.2) { subtitle = { who: who === 'hero' ? hero : who, text, t }; }
  function hurt(dmg, why) {
    if (invul > 0) return;
    sfx.hit(); vibrate(60);
    if (stage.mode === 'truck') { truckHp -= dmg * (diff.dmg || 1); invul = 0.6; if (truckHp <= 0) fail('The lorry is wrecked!'); return; }
    hearts--; invul = 1.3; stumbleT = 0.5; chase = Math.max(1.6, chase - 2.5);
    if (hearts <= 0) fail(why || 'The Hollow caught you!');
  }
  function fail(msg) { if (mode !== 'run') return; mode = 'fail'; modeT = 0; banner = null; failMsg = msg; sfx.boom(); vibrate(200); }
  let failMsg = '';

  // ---------- main update ----------
  function update(dt) {
    modeT += dt;
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    if (subtitle) { subtitle.t -= dt; if (subtitle.t <= 0) subtitle = null; }
    const truck = stage.mode === 'truck', fight = stage.mode === 'fight';
    if (mode === 'intro' && modeT > 1.6) { mode = 'run'; modeT = 0; }
    if (coach.on && stageIdx === 0 && mode === 'run' && coach.i < coach.steps.length) {
      const st = coach.steps[coach.i], ahead = st.d - dist;
      if (!coach.wait && ahead < 11 && ahead > -3) {
        if (st.need === 'left' && laneT === -1) coachNext(); else coach.wait = true;
      }
      if (coach.wait) dt *= 0.05;
    }
    const running = mode === 'run' || mode === 'intro';
    if (running) {
      // speed ramps up over the stage
      const prog = stage.length ? Math.min(1, dist / stage.length) : Math.min(1, kills / stage.kills);
      const target = stage.v0 + (stage.v1 - stage.v0) * prog;
      speed += (target * (stumbleT > 0 ? 0.6 : 1) - speed) * Math.min(1, dt * 2);
      if (mode === 'intro') speed = Math.min(speed, stage.v0 * 0.6);
      dist += speed * dt;
    }
    invul -= dt; stumbleT -= dt; shootCool -= dt;
    // lanes, jumping, sliding
    x += (laneX(laneT) - x) * Math.min(1, dt * 12);
    if (!truck) {
      vy -= 26 * dt; y += vy * dt; if (y <= 0) { y = 0; vy = 0; }
      slideT -= dt;
    }
    // stamina
    if (fight) {
      const pzz = -dist;
      const engaged = enemies.some(e => pzz - e.z > -2 && pzz - e.z < 20);
      if (engaged && exhausted <= 0 && mode === 'run') {
        stam -= 20 * (diff.stam || 1) * dt; stamT = 0.4;
        if (stam <= 0) { stam = 0; exhausted = 1; say(hero, 'My arms... I need a moment. Pistol!', 2); }
      } else if (stamT > 0) stamT -= dt;
      else stam = Math.min(100, stam + 14 * dt);
      if (exhausted > 0 && stam >= 100) { exhausted = 0; say(hero, 'The sword is ready again!', 1.8); }
      if (mode === 'run' && opts.autoFire !== false) {
        const lx = laneX(laneT);
        if (enemies.some(e => Math.abs(e.c.obj.position.x - lx) < 1.2 && pzz - e.z > -1 && pzz - e.z < (exhausted > 0 ? 26 : 14))) attack();
      }
    }
    // dialogue lines
    const lines = LINES[stage.key];
    const at = stage.length ? dist : kills * 20;
    while (lineIdx < lines.length && at >= lines[lineIdx][0]) { say(lines[lineIdx][1], lines[lineIdx][2]); lineIdx++; }

    // spawn obstacles and scenery ahead
    const endAt = stage.length || 1e9;
    while (running && nextSpawn < dist + 110 && nextSpawn < endAt - 25 && !(fight && boatSpawned)) nextSpawn += spawnPattern(nextSpawn);
    while (nextProp < dist + 170) { spawnProps(nextProp); nextProp += stage.theme === 'city' ? 9 : 12; }
    for (const t of tiles) if (t.position.z > -dist + TILE) t.position.z -= NT * TILE;
    for (let i = props.length - 1; i >= 0; i--) if (props[i].z > -dist + 25) { scene.remove(props[i].mesh); props.splice(i, 1); }

    const pz = -dist;
    const pTop = slideT > 0 ? 0.9 : 1.75;
    // obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      if (o.z > pz + 15) { scene.remove(o.mesh); obstacles.splice(i, 1); continue; }
      o.mesh.traverse(m => { if (m.userData.flame !== undefined) { m.userData.flame += dt * 12; m.scale.y = 0.8 + Math.sin(m.userData.flame) * 0.3; } });
      if (o.hit || mode !== 'run') continue;
      if (Math.abs(o.z - pz) > o.len / 2 + (truck ? 2.6 : 0.35)) continue;
      const inLane = o.lanes.some(l => Math.abs(laneX(l) - x) < (truck ? 1.9 : 1.15));
      if (!inLane) continue;
      let hit = false;
      if (o.type === 'barrier' || o.type === 'crate') hit = y < 0.95;
      else if (o.type === 'fire') hit = truck || y < 0.55;
      else if (o.type === 'beam') hit = pTop > 1.3 + 0.05 && !(slideT > 0);
      else if (o.type === 'gap') { if (y < 0.12) { o.hit = true; fail(`${hero} fell into the pit!`); } continue; }
      else hit = true;
      if (hit) {
        o.hit = true;
        if (o.tut) { stumbleT = 0.4; invul = 0.6; sfx.hit(); continue; }   // lesson obstacles never cost a heart
        if (truck) { hurt(o.type === 'car' ? 30 : o.type === 'fire' ? 14 : 20); burst(x, 1, pz - 3, 25, 0xffb04a, 5, 2); speed *= 0.6; }
        else hurt(1, o.type === 'cart' ? `${hero} crashed into a cart!` : undefined);
      }
    }
    // coins
    for (let i = coinObjs.length - 1; i >= 0; i--) {
      const c = coinObjs[i];
      c.mesh.rotation.z += dt * 4;
      if (c.z > pz + 12) { scene.remove(c.mesh); coinObjs.splice(i, 1); continue; }
      const reach = truck ? 2.2 : 0.9;
      if (Math.abs(c.z - pz) < reach && Math.abs(c.mesh.position.x - x) < (truck ? 1.6 : 0.9) && (truck || Math.abs(c.y - (y + 0.9)) < 1.1)) {
        coins += 1; sfx.coin(); scene.remove(c.mesh); coinObjs.splice(i, 1);
      }
    }
    // Hollow riders (lorry stage)
    if (truck && mode === 'run') {
      nextRider -= dt;
      if (nextRider <= 0 && dist < stage.length - 80) { spawnRider(); nextRider = rnd(2.2, 4.2) * (dist > 600 ? 0.75 : 1); }
      if (opts.autoFire !== false) shootRider(false);
    }
    for (let i = riders.length - 1; i >= 0; i--) {
      const r = riders[i];
      r.z -= r.v * dt;
      r.swerveT -= dt;
      const ahead = pz - r.z;
      if (r.swerveT <= 0 && ahead > 2 && ahead < 14) { r.lane = laneT; r.swerveT = 99; r.v = speed - 1; }
      r.x += (laneX(r.lane) - r.x) * Math.min(1, dt * 3);
      r.mesh.position.set(r.x, 0, r.z);
      r.mesh.userData.legs.forEach((l, k) => { l.rotation.x = Math.sin(modeT * 14 + k * 1.6) * 0.7; });
      if (Math.random() < 0.9) burst(r.x + rnd(-0.4, 0.4), rnd(0.8, 2.8), r.z + rnd(-1, 1.2), 1, 0xff5a1a, 0.6, 0.8);
      r.cool -= dt;
      if (Math.abs(r.x - x) < 1.6 && Math.abs(r.z - pz) < 3 && r.cool <= 0 && mode === 'run') { hurt(10); r.cool = 0.8; }
      if (r.z > pz + 20 || r.z < pz - 120) { scene.remove(r.mesh); riders.splice(i, 1); }
    }
    // Blackcoats (harbour stage)
    if (fight && mode === 'run') {
      if (!boatSpawned) {
        const want = Math.min(5, 2 + Math.floor(kills / 4));
        if (enemies.length < want && Math.random() < dt * 1.4) spawnBlackcoat();
        if (kills >= stage.kills) { boatSpawned = true; boat = makeBoat(); scene.add(boat); say('Poppy', 'That\'s the last of them! To the boat!', 3); }
      } else if (boat && -dist < boat.position.z + 8) { finishStage(); }
      allyCool -= dt;
      if (allyCool <= 0 && enemies.length) {
        allyCool = rnd(2.4, 3.6);
        const e = enemies[Math.floor(Math.random() * enemies.length)];
        const from = Math.random() < 0.5 ? poppy : callum;
        if (-dist - e.z < 35) { tracer(from.obj.position.x, 1.4, from.obj.position.z, e.c.obj.position.x, 1.3, e.z); hurtEnemy(e, 1); }
      }
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.z += 3.2 * dt; e.hitT -= dt;
      e.c.obj.position.z = e.z; e.c.obj.rotation.y = 0;
      e.c.mixer.update(dt);
      if (mode === 'run' && Math.abs(e.z - pz) < 1.1 && Math.abs(e.c.obj.position.x - x) < 1.1) { hurt(1, 'The Blackcoats overwhelmed you!'); scene.remove(e.c.obj); enemies.splice(i, 1); continue; }
      if (e.z > pz + 10) { scene.remove(e.c.obj); enemies.splice(i, 1); }
    }
    // the Hollow chasing behind
    if (stage.mode === 'foot') {
      chase += ((stumbleT > 0 ? 2.2 : hearts < diff.hearts ? 6.2 : 7.4) - chase) * dt * (stumbleT > 0 ? 2.5 : 0.5);
      demons.forEach((d, k) => {
        const off = [-2.4, 2.3, -1.3, 1.4][k];
        d.position.set(x * 0.5 + off, Math.sin(modeT * 6 + k) * 0.08 - 0.15, pz + chase + [0.2, 0.5, 1.1, 0.8][k]);
        d.userData.armL.rotation.x = -1.2 + Math.sin(modeT * 9 + k) * 0.5; d.userData.armR.rotation.x = -1.2 - Math.sin(modeT * 9 + k) * 0.5;
        if (Math.random() < 0.3) burst(d.position.x + rnd(-0.4, 0.4), 1.2, d.position.z + 0.3, 1, 0x3a1010, 0.4, 1);
      });
    }
    // stage end
    if (stage.length && dist >= stage.length && mode === 'run') finishStage();

    // ---------- place characters ----------
    const runAnim = (c, sp) => { const a = c.acts.run || c.acts.walk; if (a) a.timeScale = sp; c.mixer.update(dt * (mode === 'fail' ? 0.2 : 1)); };
    if (truck) {
      lorry.position.set(x, 0, pz); lorry.rotation.y = (laneX(laneT) - x) * -0.08; lorry.rotation.z = (laneX(laneT) - x) * 0.02;
      lorry.userData.wheels.forEach(w => { w.rotation.x -= speed * dt * 2; });
      if (invul > 0 && Math.floor(invul * 12) % 2) lorry.position.y = 0.05;
    } else {
      player.obj.position.set(x, y, pz);
      player.obj.rotation.set(slideT > 0 ? -1.15 : stumbleT > 0 ? 0.25 : 0, Math.PI + (laneX(laneT) - x) * -0.15, 0);
      if (slideT > 0) player.obj.position.y = y + 0.25;
      player.obj.visible = !(invul > 0 && Math.floor(invul * 10) % 2);
      runAnim(player, speed / 9);
      const fy = Math.max(0, y - 0.25);
      poppy.obj.position.set(THREE.MathUtils.clamp(x - 1.4, -LANE - 0.9, LANE + 0.9), fy, pz + 2.2);
      callum.obj.position.set(THREE.MathUtils.clamp(x + 1.4, -LANE - 0.9, LANE + 0.9), fy, pz + 2.5);
      runAnim(poppy, speed / 9); runAnim(callum, speed / 9);
    }
    // camera follows from behind and above
    const cd = truck ? 10.5 : 7.6, ch = truck ? 5.2 : 3.9;
    camera.position.set(x * 0.65, ch + y * 0.25, pz + cd);
    camera.lookAt(x * 0.75, truck ? 1.6 : 1.2, pz - (truck ? 10 : 7));
    sun.position.set(x + 6, 14, pz + 4); sun.target.position.set(x, 0, pz - 6);
    // embers follow the camera
    for (let i = 0; i < EN; i++) {
      ePos[i * 3 + 1] += dt * 0.9; ePos[i * 3] += Math.sin(modeT + i) * dt * 0.3;
      const wz = ePos[i * 3 + 2];
      if (ePos[i * 3 + 1] > 10 || wz > pz + 8 || wz < pz - 50) { ePos[i * 3] = x + rnd(-12, 12); ePos[i * 3 + 1] = rnd(0, 2); ePos[i * 3 + 2] = pz - rnd(0, 45); }
    }
    eGeo.attributes.position.needsUpdate = true;
    embers.visible = stage.theme !== 'harbour';
    for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.life -= dt; f.update(f, dt); if (f.life <= 0) { scene.remove(f.mesh); fx.splice(i, 1); } }
    if (boat) boat.position.y = -0.6 + Math.sin(modeT * 1.5) * 0.08;
    updateParticles(dt);
  }

  function finishStage() {
    if (mode !== 'run') return;
    sfx.win();
    if (stageIdx < STAGES.length - 1) { mode = 'clear'; modeT = 0; }
    else { mode = 'won'; modeT = 0; }
  }

  // ---------- HUD ----------
  function rr(x0, y0, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, w, h, r); else g.rect(x0, y0, w, h); }
  function btn(x0, y0, w, h, label, fn, color = '#c62828', text = '#fff') {
    g.fillStyle = '#1d1418'; rr(x0, y0 + 4, w, h, 14); g.fill();
    g.fillStyle = color; rr(x0, y0, w, h, 14); g.fill(); g.strokeStyle = '#1d1418'; g.lineWidth = 3; g.stroke();
    g.fillStyle = text; g.font = '900 16px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(label, x0 + w / 2, y0 + h / 2 + 6);
    uiBtns.push({ x: x0, y: y0, w, h, fn });
  }
  function drawHud() {
    uiBtns.length = 0;
    g.clearRect(0, 0, W, H);
    const OUT = '#1d1418';
    // top: progress
    const prog = stage.length ? Math.min(1, dist / stage.length) : Math.min(1, kills / stage.kills);
    g.fillStyle = 'rgba(251,244,232,0.94)'; g.strokeStyle = OUT; g.lineWidth = 2.5; rr(10, 10, W - 70, 46, 14); g.fill(); g.stroke();
    g.fillStyle = OUT; g.font = '900 12px system-ui, sans-serif'; g.textAlign = 'left';
    g.fillText(`CHAPTER 2 · ${stage.title.toUpperCase()}`, 22, 28);
    g.fillStyle = '#e0d6c8'; rr(22, 36, W - 160, 9, 4); g.fill();
    g.fillStyle = stage.mode === 'fight' ? '#c62828' : '#43a047'; rr(22, 36, Math.max(6, (W - 160) * prog), 9, 4); g.fill();
    g.textAlign = 'right'; g.font = '900 13px system-ui, sans-serif'; g.fillStyle = '#a66b00';
    g.fillText(`£ ${coins}`, W - 72, 45);
    // pause
    g.fillStyle = 'rgba(251,244,232,0.94)'; g.beginPath(); g.arc(W - 32, 33, 20, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = OUT; g.fillRect(W - 38, 25, 4, 16); g.fillRect(W - 30, 25, 4, 16);
    uiBtns.push({ x: W - 54, y: 12, w: 44, h: 44, fn: () => { if (mode === 'run' || mode === 'intro') paused = !paused; } });
    g.font = '900 9px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = OUT; g.fillStyle = '#fff';
    g.strokeText('PAUSE', W - 32, 66); g.fillText('PAUSE', W - 32, 66);
    // health
    if (stage.mode === 'truck') {
      g.fillStyle = 'rgba(0,0,0,0.45)'; rr(10, 64, 150, 22, 11); g.fill();
      g.fillStyle = truckHp > 50 ? '#4fc3f7' : truckHp > 25 ? '#ffb300' : '#e53935'; rr(14, 68, 142 * Math.max(0, truckHp) / 100, 14, 7); g.fill();
      g.fillStyle = '#fff'; g.font = '800 10px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('LORRY', 20, 79);
    } else {
      for (let i = 0; i < diff.hearts; i++) {
        const hx = 22 + i * 26, hy = 76, full = i < hearts;
        g.fillStyle = full ? '#e53935' : 'rgba(0,0,0,0.4)'; g.strokeStyle = OUT; g.lineWidth = 2;
        g.beginPath(); g.moveTo(hx, hy + 6); g.bezierCurveTo(hx - 12, hy - 4, hx - 6, hy - 12, hx, hy - 5); g.bezierCurveTo(hx + 6, hy - 12, hx + 12, hy - 4, hx, hy + 6); g.fill(); g.stroke();
      }
    }
    if (stage.mode === 'fight') {
      g.fillStyle = 'rgba(0,0,0,0.45)'; rr(10, 92, 150, 16, 8); g.fill();
      g.fillStyle = exhausted > 0 ? '#ef5350' : '#ffca28'; rr(13, 95, 144 * stam / 100, 10, 5); g.fill();
      g.fillStyle = '#fff'; g.font = '800 9px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(exhausted > 0 ? 'RESTING: PISTOL' : `SWORD ${Math.ceil(stam / 20)}s`, 18, 104);
      g.textAlign = 'right'; g.font = '900 12px system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(`BLACKCOATS ${Math.min(kills, stage.kills)} / ${stage.kills}`, W - 12, 80);
    }
    if (stage.mode === 'foot' && mode === 'run') {
      const a = Math.max(0, Math.min(0.55, (7.6 - chase) / 7));
      const gr = g.createLinearGradient(0, H, 0, H * 0.7); gr.addColorStop(0, `rgba(120,10,10,${0.25 + a})`); gr.addColorStop(1, 'rgba(120,10,10,0)');
      g.fillStyle = gr; g.fillRect(0, H * 0.7, W, H * 0.3);
    }
    // subtitles
    if (subtitle) {
      g.font = '700 14px system-ui, sans-serif';
      const text = subtitle.text, tw = Math.min(W - 30, g.measureText(text).width + 30);
      const sy = H * 0.74;
      g.globalAlpha = Math.min(1, subtitle.t * 2);
      g.fillStyle = 'rgba(20,12,16,0.82)'; rr(W / 2 - tw / 2, sy, tw, 48, 12); g.fill();
      g.fillStyle = '#ffcc80'; g.font = '900 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(subtitle.who.toUpperCase(), W / 2, sy + 18);
      g.fillStyle = '#fff'; g.font = '600 14px system-ui, sans-serif'; g.fillText(text, W / 2, sy + 37, W - 40);
      g.globalAlpha = 1;
    }
    // stage banner
    if (banner) {
      g.globalAlpha = Math.min(1, banner.t);
      g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = OUT;
      g.font = '900 24px Georgia, serif'; g.strokeText(banner.title, W / 2, H * 0.3); g.fillStyle = '#fbf4e8'; g.fillText(banner.title, W / 2, H * 0.3);
      g.font = '800 15px system-ui, sans-serif'; g.lineWidth = 4; g.strokeText(banner.sub, W / 2, H * 0.3 + 30); g.fillStyle = '#ffcc80'; g.fillText(banner.sub, W / 2, H * 0.3 + 30);
      const hint = stage.mode === 'truck' ? 'SWIPE ← → TO CHANGE LANE · TAP TO SHOOT' : stage.mode === 'fight' ? 'SWIPE TO DODGE · TAP TO STRIKE' : 'SWIPE ← → LANE · ↑ JUMP · ↓ SLIDE';
      g.font = '900 13px system-ui, sans-serif'; g.lineWidth = 3; g.strokeText(hint, W / 2, H * 0.3 + 58); g.fillStyle = '#fff'; g.fillText(hint, W / 2, H * 0.3 + 58);
      g.globalAlpha = 1;
    }
    if (coach.wait && !paused) {
      const st = coach.steps[coach.i];
      g.fillStyle = 'rgba(10,6,10,0.35)'; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = OUT;
      g.font = '900 30px system-ui, sans-serif'; g.strokeText(st.a, W / 2, H * 0.42); g.fillStyle = '#ffd23f'; g.fillText(st.a, W / 2, H * 0.42);
      g.font = '800 17px system-ui, sans-serif'; g.lineWidth = 4; g.strokeText(st.b, W / 2, H * 0.42 + 30); g.fillStyle = '#fff'; g.fillText(st.b, W / 2, H * 0.42 + 30);
      const dx = st.need === 'left' ? -1 : st.need === 'right' ? 1 : 0, dy = st.need === 'up' ? -1 : st.need === 'down' ? 1 : 0;
      const f = (performance.now() / 900) % 1, hx = W / 2 - dx * 60 + dx * 120 * f, hy = H * 0.58 - dy * 60 + dy * 120 * f;
      g.strokeStyle = 'rgba(255,210,63,0.9)'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(W / 2 - dx * 60, H * 0.58 - dy * 60); g.lineTo(hx, hy); g.stroke();
      g.fillStyle = '#ffd7b5'; g.strokeStyle = OUT; g.lineWidth = 3; g.beginPath(); g.ellipse(hx, hy, 14, 18, -0.3, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = '700 12px system-ui, sans-serif'; g.fillText('(keyboard: arrow keys)', W / 2, H * 0.58 + 100);
    }
    const cx = W / 2, bw = Math.min(260, W - 60);
    if (paused) {
      g.fillStyle = 'rgba(10,6,10,0.75)'; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.fillStyle = '#fbf4e8'; g.font = '900 30px Georgia, serif'; g.fillText('Paused', cx, H * 0.2);
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = '600 13px system-ui, sans-serif';
      g.fillText('Swipe ← → lane · ↑ jump · ↓ slide · weapons are automatic', cx, H * 0.2 + 26, W - 20);
      let yy = H * 0.28;
      btn(cx - bw / 2, yy, bw, 50, 'RESUME', () => { paused = false; }); yy += 62;
      btn(cx - bw / 2, yy, bw, 44, 'RESTART THIS STAGE', () => { paused = false; setupStage(stageIdx); }, '#37474f'); yy += 56;
      btn(cx - bw / 2, yy, bw, 44, 'RESTART CHAPTER 2', () => { paused = false; setupStage(0); }, '#8e2a22'); yy += 56;
      btn(cx - bw / 2, yy, bw, 44, muted ? 'SOUND: OFF (tap for on)' : 'SOUND: ON (tap for off)', () => { muted = !muted; if (opts.onMute) opts.onMute(muted); }, '#fbf4e8', OUT); yy += 56;
      btn(cx - bw / 2, yy, bw, 44, 'MAIN MENU', () => exit(), '#fbf4e8', OUT);
    }
    if (mode === 'fail') {
      g.fillStyle = `rgba(40,0,0,${Math.min(0.78, modeT)})`; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.fillStyle = '#fbf4e8'; g.font = '900 26px Georgia, serif'; g.fillText(failMsg, cx, H * 0.36, W - 30);
      if (modeT > 0.8) {
        btn(cx - bw / 2, H * 0.46, bw, 50, 'TRY AGAIN', () => setupStage(stageIdx));
        btn(cx - bw / 2, H * 0.46 + 62, bw, 46, 'MAIN MENU', () => exit(), '#fbf4e8', OUT);
      }
    }
    if (mode === 'clear') {
      g.fillStyle = `rgba(10,14,10,${Math.min(0.7, modeT)})`; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.fillStyle = '#ffcc80'; g.font = '900 15px system-ui, sans-serif'; g.fillText(`STAGE ${stageIdx + 1} CLEAR`, cx, H * 0.38);
      g.fillStyle = '#fbf4e8'; g.font = '900 28px Georgia, serif'; g.fillText(stage.title, cx, H * 0.38 + 36);
      g.fillStyle = '#ffd54f'; g.font = '800 15px system-ui, sans-serif'; g.fillText(`Coins so far: ${coins}`, cx, H * 0.38 + 66);
      if (modeT > 0.8) btn(cx - bw / 2, H * 0.56, bw, 52, `NEXT: ${STAGES[stageIdx + 1].title.toUpperCase()}`, () => setupStage(stageIdx + 1));
    }
    if (mode === 'won' && modeT > 0.3) {
      g.fillStyle = `rgba(10,14,20,${Math.min(0.8, modeT)})`; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.fillStyle = '#ffcc80'; g.font = '900 15px system-ui, sans-serif'; g.fillText('CHAPTER 2 COMPLETE', cx, H * 0.36);
      g.fillStyle = '#fbf4e8'; g.font = '900 28px Georgia, serif'; g.fillText('The Hollow Hunt', cx, H * 0.36 + 36);
      g.fillStyle = '#ffd54f'; g.font = '800 15px system-ui, sans-serif'; g.fillText(`Coins: ${coins}`, cx, H * 0.36 + 66);
      if (modeT > 1) btn(cx - bw / 2, H * 0.54, bw, 52, 'CONTINUE', () => { if (!ended) { ended = true; destroy(); opts.onDone && opts.onDone({ won: true, coins }); } });
    }
  }

  // ---------- loop ----------
  let last = performance.now(), raf = 0, alive = true;
  function frameLoop(now) {
    if (!alive) return;
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!paused && mode !== 'won') update(dt);
    else if (mode === 'won') { modeT += dt; update(0.0001); }
    renderer.render(scene, camera);
    drawHud();
    raf = requestAnimationFrame(frameLoop);
  }
  function exit() { if (ended) return; ended = true; destroy(); opts.onExit && opts.onExit({ coins }); }
  function destroy() {
    alive = false; cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize); window.removeEventListener('keydown', onKey);
    try { renderer.dispose(); } catch (e) { /* */ }
    root.remove();
    try { if (actx) actx.close(); } catch (e) { /* */ }
  }
  function onVis() { if (document.hidden && (mode === 'run' || mode === 'intro')) paused = true; }
  document.addEventListener('visibilitychange', onVis);

  setupStage(opts.startStage || 0);
  raf = requestAnimationFrame(frameLoop);

  // hooks for automated testing
  const api = {
    destroy, get state() { return { mode, stage: stageIdx, dist, coins, hearts, kills, truckHp, paused }; },
    act, setStage: i => setupStage(i), skip: () => { if (stage.length) dist = stage.length; else kills = stage.kills; },
    god(v) { diff.hearts = v ? 99 : 3; hearts = v ? 99 : hearts; truckHp = v ? 9999 : truckHp; },
  };
  window.__runner = api;
  return api;
}
