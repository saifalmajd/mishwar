import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { explorer, reduced, tr } from './explore.js';
import { augmentData } from './landmarks.js?v=graphics-1';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, onRoad } from './world.js?v=graphics-1';
import { makeCar } from './car.js?v=graphics-1';
import { GameAudio } from './audio.js?v=drive-start-1';
import { makeSky } from './sky.js';
import { t, pick, digits, lang, setLang } from './i18n.js';
import { settings, initUI, icon, GFX } from './ui.js?v=mobile-drawer-1';
import { LiveRadio } from './radio.js';
const peopleMod = await import('./people.js').catch((e) => { console.warn('people', e); return null; });

const $ = (s) => document.querySelector(s);
$('#loading').hidden = false;
$('#loading [data-t]').textContent = t('loading');
const PLACES = await (await fetch('places.json')).json();
const TIMES = [
  {
    name: 'day', fog: 0xc4dce5, sun: 0xfff3df, sunI: 3.15, hemi: 0.72, hsky: 0xe0f1ff, hgnd: 0x9a815f, env: 1.05, night: 0, expo: 1.0, at: [140, 190, 90],
    sky: { zenith: 0x225fba, horizon: 0xc2ddeb, sunCol: 0xfff2dc, lit: 0xfffcf5, shade: 0x98afc4, cover: 0.46, haze: 0.82 }
  },
  {
    name: 'sunset', fog: 0xefc4a2, sun: 0xffbc84, sunI: 2.95, hemi: 0.76, hsky: 0xb4c7e0, hgnd: 0x786b57, env: 0.96, night: 0.3, expo: 1.00, at: [-230, 44, -80],
    sky: { zenith: 0x465895, horizon: 0xe8ac86, sunCol: 0xffaf7a, lit: 0xffdbc0, shade: 0x867995, cover: 0.47, haze: 1.16 }
  },
  {
    name: 'night', fog: 0x141c2e, sun: 0x8fa8ff, sunI: 1.4, hemi: 0.85, hsky: 0x7d91c4, hgnd: 0x5a4a3c, env: 0.85, night: 1, expo: 1.3, at: [-80, 190, -60],
    sky: { zenith: 0x040814, horizon: 0x18233d, sunCol: 0x6a7fb8, lit: 0x3d4a66, shade: 0x131a2b, cover: 0.42, stars: 1, moon: 1, haze: 0.5 }
  },
];
const SEA_PLACES = new Set(['gaza_port', 'fish_market', 'rashid_arch', 'fishing_pier']);
const MAX_STRIKES = 3;
const cfg = settings.all();
// level: ambient occlusion on/off (kept for old callers); tier: the 0..3 preset chosen in settings
const quality = { level: cfg.ao ? 1 : 0, tier: cfg.gfx };

const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, GFX[cfg.gfx].pr));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const camera = new THREE.PerspectiveCamera(62, 1, 0.4, 2600);

const real = new GameAudio();
real.prepare();
// sound is a nice-to-have: an audio error must never stop the game
const audio = new Proxy(real, { get: (o, k) => (...args) => { try { const r = o[k](...args); r?.catch?.(console.warn); return r; } catch (e) { console.warn(e); } } });
const radio = new LiveRadio();
let radioAutoTimer = null;
function syncRadioButton(st, station) {
  const btn = $('#radioBtn');
  if (!btn) return;
  const active = !!(station && station.id !== 'off');
  btn.classList.toggle('on', active);
  btn.dataset.st = active ? st || 'idle' : '';
  const statusKey = st === 'playing' ? 'radioStatusPlaying' : st === 'loading' ? 'radioStatusLoading' : st === 'error' ? 'radioStatusError' : 'radioStatusIdle';
  const label = active ? `${t('radio')}: ${lang === 'ar' ? station.ar : station.name} · ${t(statusKey)}` : t('radio');
  btn.title = label;
  btn.setAttribute('aria-label', label);
}
radio.onStatus(syncRadioButton);

let hour = 8.5, sunAt = TIMES[0].at;
let S = null, composer = null, gtao = null;
const fit = () => {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  composer?.setSize(innerWidth, innerHeight);
};
addEventListener('resize', fit);
fit();

/* ---------- reflections: a tiny sky scene baked to an environment map ---------- */
function makeEnvs() {
  const pm = new THREE.PMREMGenerator(renderer);
  const envs = TIMES.map((t, i) => {
    const sc = new THREE.Scene();
    const sk = makeSky(THREE);
    sk.set({ ...t.sky, sunAt: t.at });
    sk.mesh.scale.setScalar(0.02);
    sk.mesh.renderOrder = 0;
    sc.add(sk.mesh);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: i === 2 ? 0x15151a : 0x9c8d6d }));
    ground.material.depthWrite = true;
    ground.position.y = -1;
    sc.add(ground);
    const dir = new THREE.Vector3(...t.at).normalize().multiplyScalar(45);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(t.sun).multiplyScalar(i === 2 ? 3 : 14) }));
    sun.position.copy(dir);
    sc.add(sun);
    for (let k = 0; k < 14; k++) { // city skyline, so cars and windows reflect something
      const a = (k / 14) * 6.283, h = 6 + ((k * 7) % 5) * 3;
      const b = new THREE.Mesh(new THREE.BoxGeometry(7, h, 7), new THREE.MeshBasicMaterial({ color: i === 2 ? 0x1b2236 : 0xbdb3a1 }));
      b.position.set(Math.cos(a) * 40, h / 2 - 1, Math.sin(a) * 40);
      sc.add(b);
      if (i === 2) { const w = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcf73).multiplyScalar(4) })); w.position.set(Math.cos(a) * 36.4, h * 0.6, Math.sin(a) * 36.4); w.lookAt(0, h * 0.6, 0); sc.add(w); }
    }
    return pm.fromScene(sc, 0.02).texture;
  });
  pm.dispose();
  return envs;
}

/* ---------- boot ---------- */
$('#loading').hidden = false;
async function progress(n) {
  $('#loading progress').value = n;
  await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
}
await progress(10);
const data = augmentData(await (await fetch('data/gaza.json')).json());
await progress(20);
await new Promise((r) => setTimeout(r, 30));
const scene = new THREE.Scene();
const world = await buildWorld(data, { progress });
await progress(80);
scene.add(world.group);
const [lat0, lon0] = data.geo, kx = Math.cos((lat0 * Math.PI) / 180) * 111320;
const geo = ([la, lo]) => [(lo - lon0) * kx, -(la - lat0) * 111320];
const envs = makeEnvs();
await progress(90);
const hemi = new THREE.HemisphereLight(0xdfefff, 0x7a6a50, 0.5);
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = cfg.shadows;
sun.shadow.mapSize.set(GFX[cfg.gfx].shadowMap, GFX[cfg.gfx].shadowMap);
Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 1, far: 800 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
scene.add(hemi, sun, sun.target);
scene.fog = new THREE.FogExp2(0, 0.00085);

// the sky: one shader dome with clouds, sun, moon and stars
const sky = makeSky(THREE);
scene.add(sky.mesh);

// the visitor's classic 80s/90s Mercedes-Benz W124 sedan (Steel Blue-Grey Metallic)
const car = makeCar(THREE, 0x344659);
const tilt = new THREE.Group();
for (const mesh of [...car.group.children]) if (mesh.isMesh && !mesh.userData.fixed) tilt.add(mesh);
car.group.add(tilt);
const lamp = new THREE.SpotLight(0xfff0c8, 0, 115, 0.52, 0.55, 1.0);
lamp.position.set(0, 0.95, 2.1);
lamp.target.position.set(0, 0, 22);
car.group.add(lamp, lamp.target);
// Exhaust turbo backfire flames (dual left classic tailpipe tips)
const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a22, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const flameGeo = new THREE.ConeGeometry(0.085, 0.65, 10).rotateX(-Math.PI / 2);
const flames = [-0.46, -0.34].map((x) => { const f = new THREE.Mesh(flameGeo, flameMat); f.position.set(x, 0.31, -2.72); f.visible = false; tilt.add(f); return f; });
scene.add(car.group);
// Classic 80s/90s Mercedes cockpit: burled walnut dash strip + 4-spoke wheel with chrome center star ring
scene.add(camera);
const cockpit = new THREE.Group();
camera.add(cockpit);
const leather = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: .65 });
const walnut = new THREE.MeshStandardMaterial({ color: 0x5a2d12, roughness: .28, metalness: .08 });
const chromeTrim = new THREE.MeshStandardMaterial({ color: 0xdde3e8, roughness: .12, metalness: .95 });
const rim = new THREE.Mesh(new THREE.TorusGeometry(.178, .019, 10, 40), leather);
rim.position.set(-.095, -.315, -.53); cockpit.add(rim);
const hub = new THREE.Mesh(new THREE.BoxGeometry(.31, .062, .047), leather);
rim.add(hub);
const wheelStar = new THREE.Mesh(new THREE.TorusGeometry(.026, .004, 6, 18), chromeTrim);
wheelStar.position.set(0, 0, .028); hub.add(wheelStar);
for (const [w, h, d, x, y, z, m] of [
  [2.4, .19, .38, 0, -.43, -.88, new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: .75 })],
  [2.4, .042, .025, 0, -.355, -.69, walnut],
  [2.4, .009, .02, 0, -.332, -.68, chromeTrim],
  [2.2, .055, .65, 0, -.418, -1.29, new THREE.MeshStandardMaterial({ color: 0x344659, metalness: .48, roughness: .26 })],
  [.008, .09, .008, 0, -.385, -1.59, chromeTrim]
]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); cockpit.add(mesh);
}
cockpit.visible = false;

// transparent effects live in one group so the ambient-occlusion depth pass can skip them
const fx = new THREE.Group();
scene.add(fx);
// Distant night-sky aircraft/drone navigation light synced to real.onPlane
const skyPlane = new THREE.Group();
const planeRed = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2b20, fog: false }));
const planeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff8e6, fog: false }));
planeWhite.position.x = 3.2;
skyPlane.add(planeRed, planeWhite);
skyPlane.visible = false;
fx.add(skyPlane);
let planeState = null;
real.onPlane = (kind, dur, dir) => {
  planeState = { kind, dur, dir, t: 0, alt: kind === 'drone' ? 210 : 320, zOff: (Math.random() - 0.5) * 260 };
  skyPlane.visible = true;
};
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
beacon.visible = false;
fx.add(beacon);
const ringMat = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xffb020, emissiveIntensity: 1.2 });
const rings = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(5, 0.35, 10, 36), ringMat); m.visible = false; m.scale.setScalar(1 - i * 0.12); fx.add(m); return m; });

// tyre smoke: a small pool of soft round sprites (flat discs, faded by opacity)
const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); let r = 7; const q = () => ((r = (r * 16807) % 2147483647) / 2147483647); g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 46; i++) { const a = q() * 6.283, d = q() * 26; g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 12 + q() * 22, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const puffs = Array.from({ length: 36 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xd8d4cc, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; s.userData = { life: 0 }; fx.add(s); return s; });
let puffAt = 0;
function smoke(x, z, strong) {
  const s = puffs[puffAt++ % puffs.length];
  s.position.set(x, 0.3, z);
  s.userData = { life: 1, vx: (Math.random() - 0.5) * 1.4, vz: (Math.random() - 0.5) * 1.4, size: 1 + strong };
  s.visible = true;
}

/* warm light near street lamps at night: a few real point lights on the nearest lamps, plus flat translucent discs on the road under the lamps nearby */
let lampsNight = 0;
const LAMP_N = 4, LAMP_DISCS = 28;
const lampLights = Array.from({ length: LAMP_N }, () => { const l = new THREE.PointLight(0xffc874, 0, 30, 1.7); l.userData.lamp = null; scene.add(l); return l; });
const poolMat = (o) => new THREE.MeshBasicMaterial({ color: 0xffbf66, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const poolGeo = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
const pools = [[7.5, 0.05], [4.6, 0.07], [2.2, 0.08]].map(([r, o]) => { const m = new THREE.InstancedMesh(poolGeo, poolMat(o), LAMP_DISCS); m.count = 0; m.frustumCulled = false; m.userData.r = r; m.renderOrder = 2; fx.add(m); return m; });
const _pm = new THREE.Matrix4(), _pp = new THREE.Vector3(), _pq = new THREE.Quaternion(), _ps = new THREE.Vector3();
let lampT = 0;
function updateLamps(dt) {
  const on = lampsNight > 0.3;
  for (const m of pools) m.visible = on;
  if (!on) { for (const l of lampLights) l.intensity = 0; return; }
  lampT -= dt;
  if (lampT <= 0) {
    lampT = 0.3;
    const cx = S.x + Math.sin(S.h) * 12, cz = S.z + Math.cos(S.h) * 12;
    const near = S.world.props.near(cx, cz, 70).filter((p) => p.kind === 'lamp').sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
    for (const m of pools) {
      near.slice(0, LAMP_DISCS).forEach((p, i) => { _pp.set(p.x, 0.12, p.z); _ps.setScalar(m.userData.r); _pm.compose(_pp, _pq, _ps); m.setMatrixAt(i, _pm); });
      m.count = Math.min(near.length, LAMP_DISCS); m.instanceMatrix.needsUpdate = true;
    }
    // keep each light on its lamp while that lamp stays among the nearest, so lights never hop
    const top = near.slice(0, LAMP_N);
    for (const l of lampLights) if (l.userData.lamp && !top.includes(l.userData.lamp)) l.userData.lamp = null;
    for (const p of top) if (!lampLights.some((l) => l.userData.lamp === p)) { const f = lampLights.find((l) => !l.userData.lamp); if (f) f.userData.lamp = p; }
  }
  for (const l of lampLights) {
    const p = l.userData.lamp;
    if (p) { l.position.set(p.x, 5.9, p.z); l.intensity += (55 * lampsNight - l.intensity) * Math.min(1, dt * 6); } else l.intensity *= Math.max(0, 1 - dt * 6);
  }
}

const graph = makeGraph(world.roads);
function savedStamps() {
  try {
    const ids = JSON.parse(localStorage.getItem('mishwar.gaza'));
    if (Array.isArray(ids)) return new Set(ids.filter(id => world.marks.some(m => m.id === id)));
  } catch { /* storage disabled */ }
  return new Set();
}
S = { scene, world, car, tilt, lamp, sun, hemi, beacon, graph, found: savedStamps(), time: 0, cam: 0, cruise: false, job: null, drive: null, money: 0, v: { x: 0, z: 0 }, x: 0, z: 0, h: 0, steer: 0, path: null, traffic: [], camPos: new THREE.Vector3(), jobT: 0, roll: 0, pitch: 0, lastFwd: 0, fov: 62, playing: false, orbit: 0, scrape: 0, musicOn: false, paused: false, mode: 'roam', playedT: 0, strikes: 0, lastWarn: 0, flameT: 0, lobbyTimer: null };
const ui = initUI({
  S: () => S, PLACES, radio, begin, passport() { begin('roam'); travel.openBook(); }, travel(mode) { begin('roam'); travel.change(mode); if (mode === 'fly') travel.go(world.marks[0]); }, restart: () => begin(S.mode), goToPlace, ensurePlaying, applyTime: () => S.playing && !S.drive && setTime(cfg.time),
  get actions() { return actions; }, setLang: (l) => actions.lang(l), unlockAudio: () => audio.unlock(),
});
const vehMod = await import('./vehicles.js?v=graphics-1').catch(() => null);
spawnNearStart();
spawnTraffic();
if (peopleMod) { try { S.people = peopleMod.makePeople(THREE, scene, graph, { count: Math.max(8, Math.round(130 * cfg.peds)) }); } catch (e) { console.warn('people', e); } }
S.people?.setTrafficProbe?.((x, z) => S.traffic.some((t) => !t.parked && !t.off && Math.hypot(t.g.position.x - x, t.g.position.z - z) < 22));
setTime(0);
applyAllSettings();
S.map = drawMap(data);
audio.setStation('gaza');
applyLang(lang, { persist: false });
await progress(100);
$('#loading').hidden = true;
$('#menu').hidden = false;

S.orbit = 0;

function setupPost() {
  composer?.passes.forEach(p => p.dispose?.());
  composer?.dispose?.();
  composer = null;
  if (!quality.level) return;
  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 0 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.5, thickness: 2, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  const aoRender = gtao.render.bind(gtao);
  gtao.render = (...a) => {
    fx.visible = false;
    if (car.aoPlane) car.aoPlane.visible = false;
    aoRender(...a);
    fx.visible = true;
    if (car.aoPlane) car.aoPlane.visible = true;
  };
  composer.addPass(gtao);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .16, .45, 1.15));
  composer.addPass(new OutputPass());
  composer.setSize(innerWidth, innerHeight);
}

/* ---------- settings: apply the saved choices to the live game ---------- */
function applyGfx() {
  const P = GFX[cfg.gfx];
  quality.tier = cfg.gfx;
  // Sharper local shadows on lower tiers without a larger shadow texture.
  const shadowExtent = [64, 82, 100, 110][quality.tier];
  const shadowCam = sun.shadow.camera;
  Object.assign(shadowCam, { left: -shadowExtent, right: shadowExtent, top: shadowExtent, bottom: -shadowExtent });
  shadowCam.updateProjectionMatrix();
  const ao = !!cfg.ao;
  const aoChanged = (quality.level ? 1 : 0) !== (ao ? 1 : 0) || !composer !== !ao;
  quality.level = ao ? 1 : 0;
  renderer.setPixelRatio(Math.min(devicePixelRatio, P.pr));
  sun.castShadow = !!cfg.shadows;
  if (sun.shadow.mapSize.x !== P.shadowMap) { sun.shadow.mapSize.set(P.shadowMap, P.shadowMap); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (aoChanged) setupPost();
  fit();
}
function applyTraffic() {
  const mov = S.traffic.filter((x) => !x.parked), park = S.traffic.filter((x) => x.parked);
  const on = (list, n) => list.forEach((x, i) => { const want = i < n; if (want && x.off) { x.off = false; x.g.visible = true; respawn(x, true); } else if (!want) { x.off = true; x.g.visible = false; } });
  on(mov, Math.round(mov.length * cfg.traffic));
  on(park, Math.round(park.length * cfg.traffic));
}
function applyHud() {
  document.body.classList.toggle('nomap', !cfg.minimap);
  document.body.classList.toggle('nokeys', !cfg.keysHint);
  document.body.classList.toggle('autogear', cfg.gearbox === 'auto');
  const sp = $('#speedo');
  sp.classList.toggle('digital', cfg.speedo === 'digital');
  sp.height = cfg.speedo === 'digital' ? 220 : 520;
}
function applyAllSettings() {
  applyGfx(); applyTraffic(); applyHud(); applyVolumes();
  S.people?.setDensity?.(cfg.peds);
}
function applyVolumes() {
  audio.setVolumes({ master: cfg.master, engine: cfg.engine, fx: cfg.fx, music: cfg.music });
  radio.setVolume(cfg.master * cfg.radioVolume);
  radio.setMuted(real.muted);
}
settings.on((k) => {
  if (['gfx', 'shadows', 'ao'].includes(k)) applyGfx();
  else if (k === 'traffic') applyTraffic();
  else if (k === 'peds') S.people?.setDensity?.(cfg.peds);
  else if (k === 'minimap' || k === 'keysHint' || k === 'speedo') applyHud();
  else if (['master', 'engine', 'fx', 'music', 'radioVolume'].includes(k)) applyVolumes();
  else if (k === 'gearbox') { eng.auto = cfg.gearbox === 'auto'; applyHud(); }
  else if (k === 'radio') {
    clearTimeout(radioAutoTimer);
    if (cfg.radio !== 'off' && S.musicOn) { audio.toggleMusic(); S.musicOn = false; syncSoundButtons(); }
    syncRadioButton(radio.status, radio.current());
  }
  if (k === 'keysHint' && cfg.keysHint) { keysT = 0; document.body.classList.remove('keysgone'); }
  else if (k === 'time') { if (S.playing && !S.drive) setTime(cfg.time); }
});

/* ---------- road graph, used by traffic, cruise and route finding ---------- */
function makeGraph(roads) {
  const nodes = new Map();
  const node = ([x, z]) => {
    const k = Math.round(x) + ',' + Math.round(z);
    if (!nodes.has(k)) nodes.set(k, { x, z, out: [], id: nodes.size });
    return nodes.get(k);
  };
  for (const r of roads) for (let i = 0; i + 1 < r.pts.length; i++) {
    const a = node(r.pts[i]), b = node(r.pts[i + 1]);
    if (a === b) continue;
    a.out.push({ to: b, w: r.w });
    if (!r.one) b.out.push({ to: a, w: r.w });
  }
  return [...nodes.values()].filter((n) => n.out.length);
}

function nextEdge(from, at) {
  const dx = at.x - from.x, dz = at.z - from.z, L = Math.hypot(dx, dz) || 1;
  const opts = at.out.filter((e) => e.to !== from);
  if (!opts.length) return at.out[0] || { to: from, w: 6 };
  const score = (e) => ((e.to.x - at.x) * dx + (e.to.z - at.z) * dz) / (L * (Math.hypot(e.to.x - at.x, e.to.z - at.z) || 1)) + Math.random() * 0.9 + (e.w > 7 ? 0.3 : 0);
  return opts.map((e) => [score(e), e]).sort((a, b) => b[0] - a[0])[0][1];
}

// position on an edge, in the right hand lane (Gaza drives on the right)
function lanePoint(a, b, t, w) {
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, side = Math.min(w / 4, 2.8);
  return { x: a.x + dx * t - (dz / L) * side, z: a.z + dz * t + (dx / L) * side, h: Math.atan2(dx, dz), L };
}

function nearestNode(x, z, filter = () => true) {
  let best = null, bd = 1e12;
  for (const n of S.graph) {
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bd && filter(n, Math.sqrt(d))) { bd = d; best = n; }
  }
  return best;
}

// shortest road route between two nodes (Dijkstra, tiny binary heap)
function route(a, b) {
  const dist = new Map([[a, 0]]), prev = new Map(), heap = [[0, a]];
  const push = (it) => { heap.push(it); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (; ;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d, n] = pop();
    if (n === b) break;
    if (d > dist.get(n)) continue;
    for (const e of n.out) {
      const nd = d + Math.hypot(e.to.x - n.x, e.to.z - n.z) * (e.w >= 10 ? 0.85 : 1);
      if (nd < (dist.get(e.to) ?? 1e12)) { dist.set(e.to, nd); prev.set(e.to, n); push([nd, e.to]); }
    }
  }
  if (!prev.has(b) && a !== b) return null;
  const path = [b];
  while (path[0] !== a) path.unshift(prev.get(path[0]));
  return path;
}

function placeOn(n, faceX, faceZ) {
  const want = Math.atan2(faceX - n.x, faceZ - n.z);
  const ang = (o) => Math.atan2(o.to.x - n.x, o.to.z - n.z);
  const e = n.out.reduce((best, o) => (!best || Math.abs(Math.atan2(Math.sin(ang(o) - want), Math.cos(ang(o) - want))) < Math.abs(Math.atan2(Math.sin(ang(best) - want), Math.cos(ang(best) - want))) ? o : best), null);
  const p = lanePoint(n, e.to, Math.min(0.5, 6 / (Math.hypot(e.to.x - n.x, e.to.z - n.z) || 1)), e.w);
  Object.assign(S, { x: p.x, z: p.z, h: p.h, v: { x: 0, z: 0 } });
  S.path = null;
}

/* ---------- arrival: stand 35-60 m from a landmark with a clear view of it, or facing the sea ---------- */
// how many wall segments the ray a->b crosses (segments lying within skipR of (sx,sz) are the landmark's own and are ignored)
function wallHits(ax, az, bx, bz, sx, sz, skipR) {
  const seen = new Set(), L = Math.hypot(bx - ax, bz - az), rx = bx - ax, rz = bz - az;
  let n = 0;
  for (let d = 0; d <= L + 1; d += 12) {
    const q = Math.min(1, d / (L || 1));
    for (const w of S.world.walls.near(ax + rx * q, az + rz * q)) {
      if (seen.has(w)) continue;
      seen.add(w);
      const [cx, cz, dx, dz] = w;
      if (skipR && Math.hypot(cx - sx, cz - sz) < skipR && Math.hypot(dx - sx, dz - sz) < skipR) continue;
      const ex = dx - cx, ez = dz - cz, den = rx * ez - rz * ex;
      if (!den) continue;
      const t = ((cx - ax) * ez - (cz - az) * ex) / den, u = ((cx - ax) * rz - (cz - az) * rx) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) n++;
    }
  }
  return n;
}
function angDiff(a, b) { return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); }
// where the water is: heading and distance from a point to the nearest open sea, by marching rays against the sea polygon
var seaPoly = null, seaCache = null;
function inSea(x, z) {
  seaPoly ||= data.sea.map((r) => { const o = []; for (let i = 0; i + 1 < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; });
  for (const poly of seaPoly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i], [xj, zj] = poly[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    if (c) return true;
  }
  return false;
}
function seaward(x, z) {
  seaCache ||= new Map();
  const k = Math.round(x / 25) + ',' + Math.round(z / 25);
  if (seaCache.has(k)) return seaCache.get(k);
  let best = { h: -Math.PI / 2, d: 500 };
  for (let a = 0; a < 24; a++) {
    const h = (a / 24) * Math.PI * 2;
    for (let d = 10; d < best.d; d += 10) if (inSea(x + Math.sin(h) * d, z + Math.cos(h) * d)) { best = { h, d }; break; }
  }
  seaCache.set(k, best);
  return best;
}
// candidate standing spots: every node and the middle of every edge, with the heading you would drive
function* spots(x, z, r0, r1) {
  for (const n of S.graph) {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d > r1 + 40) continue;
    for (const e of n.out) {
      const len = Math.hypot(e.to.x - n.x, e.to.z - n.z);
      for (const t of len > 24 ? [0, 0.5] : [0]) {
        const p = lanePoint(n, e.to, t, e.w), dd = Math.hypot(p.x - x, p.z - z);
        if (dd >= r0 && dd <= r1) yield { n, e, x: p.x, z: p.z, h: p.h, d: dd };
      }
    }
  }
}
// turn from heading h toward heading want by at most max radians
function turnToward(h, want, max) { const d = Math.atan2(Math.sin(want - h), Math.cos(want - h)); return h + Math.max(-max, Math.min(max, d)); }
function pickArrival(id) {
  const m = S.world.marks.find((m) => m.id === id);
  if (!m) return null;
  const sea = SEA_PLACES.has(id);
  let best = null, bs = 1e12;
  for (const [r0, r1] of sea ? [[18, 140], [10, 220]] : [[33, 62], [25, 95], [18, 140]]) {
    for (const c of spots(m.x, m.z, r0, r1)) {
      let h, ang, hits, sc;
      if (sea) {
        const sw = seaward(c.x, c.z), want = sw.h;
        h = turnToward(c.h, want, 1.3); ang = angDiff(h, want);
        if (ang > 0.5) continue;
        hits = wallHits(c.x, c.z, c.x + Math.sin(h) * 110, c.z + Math.cos(h) * 110, 0, 0, 0);
        sc = hits * 70 + ang * 45 + angDiff(h, c.h) * 14 + Math.min(sw.d, 300) * 0.45 + c.d * 0.25 + (c.e.w < 5 ? 10 : 0);
      } else {
        const bear = Math.atan2(m.x - c.x, m.z - c.z);
        h = turnToward(c.h, bear, 1.2); ang = angDiff(h, bear);
        if (ang > 1.6) continue;
        hits = wallHits(c.x, c.z, m.x, m.z, m.x, m.z, 24);
        sc = hits * 60 + ang * 40 + angDiff(h, c.h) * 14 + Math.abs(c.d - 47) * 0.6 + (c.e.w < 5 ? 8 : 0);
      }
      if (sc < bs) { bs = sc; best = { ...c, h, hits, ang }; }
    }
    if (best && best.hits === 0) break;
  }
  return best && { ...best, m };
}
function setSpot(c) { Object.assign(S, { x: c.x, z: c.z, h: c.h, v: { x: 0, z: 0 } }); S.path = null; }
// a short camera move: from a high side view over the car, down into the chase camera
function startReveal(c) {
  if (!c || reduced.matches) return;
  const sw = SEA_PLACES.has(c.m.id);
  S.reveal = { t: 0, dur: 2.5, side: sw ? 1 : (Math.sin(c.h) * (c.m.z - c.z) - Math.cos(c.h) * (c.m.x - c.x) > 0 ? 1 : -1), sea: sw, m: c.m };
}
function revealCam(dt, p, l) {
  const R = S.reveal;
  R.t += dt;
  const k = Math.min(1, R.t / R.dur), e = k * k * (3 - 2 * k), fx = Math.sin(S.h), fz = Math.cos(S.h), sx = fz * R.side, sz = -fx * R.side;
  const h0 = 30, back = 14, side = 16;
  const p0 = new THREE.Vector3(S.x - fx * back + sx * side, h0, S.z - fz * back + sz * side);
  // look at the landmark (or far out ahead for the sea) first, then settle on the road ahead
  const l0 = R.sea ? new THREE.Vector3(S.x + fx * 90, 2, S.z + fz * 90) : new THREE.Vector3(R.m.x, 10, R.m.z);
  p.lerpVectors(p0, p, e); l.lerpVectors(l0, l, e);
  if (k >= 1) S.reveal = null;
}

function spawnNearStart() {
  const c = pickArrival('omari_mosque');
  if (c) { setSpot(c); return c; }
  const m = S.world.marks.find((m) => m.id === 'omari_mosque') || S.world.marks[0];
  const n = nearestNode(m.x, m.z, (n, d) => d > m.reach + 30 && n.out.some((e) => e.w >= 7)) || S.graph[0];
  placeOn(n, m.x, m.z);
}

/* ---------- traffic and parked cars ---------- */
const boxBody = new THREE.BoxGeometry(1.9, 0.65, 4.2).translate(0, 0.7, 0), boxCab = new THREE.BoxGeometry(1.7, 0.6, 2.2).translate(0, 1.33, -0.25);
const glass = new THREE.MeshStandardMaterial({ color: 0x2c3a47, roughness: 0.1, metalness: 0.5 });
function vehicle(i) {
  const kinds = ['taxi', 'taxi', 'sedan', 'hatch', 'van', 'minibus', 'pickup', 'sedan', 'hatch', 'taxi'];
  const colors = [0xe8e8e8, 0x1f4f82, 0xa6322a, 0x2b2b2e, 0x8d98a3, 0xb9b09a, 0x3a6a52];
  const kind = kinds[i % kinds.length];
  if (vehMod) { try { return vehMod.makeVehicle(THREE, kind, colors[i % colors.length]); } catch (e) { console.warn(e); } }
  const g = new THREE.Group();
  const body = new THREE.Mesh(boxBody, new THREE.MeshStandardMaterial({ color: kind === 'taxi' ? 0xf2b705 : colors[i % colors.length], roughness: 0.4, metalness: 0.4 }));
  body.castShadow = true;
  g.add(body, new THREE.Mesh(boxCab, glass));
  g.userData.footprint = { hull: [[-.95,-2.1],[.95,-2.1],[.95,2.1],[-.95,2.1]], radius: Math.hypot(.95, 2.1) };
  return g;
}
function spawnTraffic() {
  for (let i = 0; i < 38; i++) {
    const g = vehicle(i);
    S.scene.add(g);
    const t = { g, speed: 0, top: 6 + Math.random() * 6, parked: i >= 26 };
    respawn(t, true);
    S.traffic.push(t);
  }
}
function respawn(t, anywhere) {
  const v = S.view || [0, 0];
  const pool = S.graph.filter((n) => { const d = Math.hypot(n.x - S.x, n.z - S.z); return d > (anywhere ? 30 : 140) && d < 340 && (anywhere || ((n.x - S.x) * v[0] + (n.z - S.z) * v[1]) / d < 0.1); });
  const a = pool[(Math.random() * pool.length) | 0] || S.graph[(Math.random() * S.graph.length) | 0];
  const e = a.out[(Math.random() * a.out.length) | 0];
  Object.assign(t, { a, b: e.to, w: e.w, t: Math.random() * 0.7, speed: 0, bumpX: 0, bumpZ: 0, bumpBrake: 0 });
  if (t.parked) t.park = (Math.random() < 0.5 ? 1 : -1);
}
function moveTraffic(dt) {
  for (const t of S.traffic) {
    if (t.off) continue;
    let p = lanePoint(t.a, t.b, t.t, t.w);
    // Keep contact displacement through the render, then settle back toward the lane.
    const settle = Math.exp(-dt * 5);
    t.bumpX *= settle; t.bumpZ *= settle;
    t.bumpBrake = Math.max(0, t.bumpBrake - dt);
    if (t.parked) {
      // parked at the kerb, centre line shifted to the side
      const cx = t.a.x + (t.b.x - t.a.x) * t.t, cz = t.a.z + (t.b.z - t.a.z) * t.t, off = (t.w / 2 - 1.15) * t.park;
      t.g.position.set(cx - Math.cos(p.h) * off + t.bumpX, .15, cz + Math.sin(p.h) * off + t.bumpZ);
      t.g.rotation.y = p.h;
      if (Math.hypot(p.x - S.x, p.z - S.z) > 380) respawn(t);
    } else {
      const fx = Math.sin(p.h), fz = Math.cos(p.h);
      const blocked = (x, z) => { const dx = x - p.x, dz = z - p.z, ahead = dx * fx + dz * fz; return ahead > 0 && ahead < 10 && Math.abs(dx * fz - dz * fx) < 2.2; };
      const stop = t.bumpBrake > 0 || S.people?.ahead(p.x, p.z, fx, fz, 10) || blocked(S.x, S.z) || S.traffic.some((o) => o !== t && !o.off && !o.parked && blocked(o.g.position.x, o.g.position.z) && (Math.cos(o.g.rotation.y - p.h) > 0.3));
      t.speed += Math.max(-14 * dt, Math.min(3 * dt, (stop ? 0 : t.top) - t.speed));
      t.g.userData.setBrake?.(stop || t.speed > t.top + 0.5);
      t.t += (t.speed * dt) / p.L;
      if (t.t >= 1) { const e = nextEdge(t.a, t.b); Object.assign(t, { a: t.b, b: e.to, w: e.w, t: 0 }); }
      p = lanePoint(t.a, t.b, t.t, t.w);
      t.g.position.set(p.x + t.bumpX, .15, p.z + t.bumpZ);
      const turn = Math.atan2(Math.sin(p.h - t.g.rotation.y), Math.cos(p.h - t.g.rotation.y));
      t.g.rotation.y += turn * Math.min(1, dt * 8);
      if (Math.hypot(p.x - S.x, p.z - S.z) > 380) respawn(t);
    }
  }
}

// Check the swept path before moving, including reverse and cruise.
function yieldAhead(direction, distance) {
  const x = Math.sin(S.h) * direction, z = Math.cos(S.h) * direction;
  const near = (a, b, r) => {
    const dx = a - S.x, dz = b - S.z, d = x * dx + z * dz;
    return d > 0 && d < distance + r && Math.abs(dx * z - dz * x) < 1 + r;
  };
  return S.people?.ahead(S.x, S.z, x, z, distance) ||
    S.world.props.near(S.x, S.z, distance + 2).some(p => near(p.x, p.z, p.r)) ||
    S.traffic.some(t => !t.off && near(t.g.position.x, t.g.position.z, 1.8));
}

/* ---------- input ---------- */
const keys = {};
function stamp(m) {
  if (S.found.has(m.id)) return;
  S.found.add(m.id);
  try { localStorage.setItem('mishwar.gaza', JSON.stringify([...S.found])); } catch { }
  audio.chime();
}
const travel = explorer({
  S, camera, places: PLACES.places, keys, ui, snapCamera, stamp,
  road(x, z) { placeOn(nearestNode(x, z), x + Math.sin(S.h) * 30, z + Math.cos(S.h) * 30); }
});
travel.labels();
const photo = $('#photo'), clock = $('#clock'), lens = $('#lens');
let capture = false;
function togglePhoto() {
  photo.hidden = !photo.hidden;
  document.body.classList.toggle('shooting', !photo.hidden);
  if (photo.hidden) return;
  $('#more').hidden = true;
  for (const k in keys) keys[k] = false;
  $('#journal').hidden = true;
  S.reveal = null;
  if (travel.mode === 'tour') travel.change('fly');
  clock.value = Math.floor(hour * 60);
  lens.value = travel.zoom;
  clock.oninput();
  lens.oninput();
}
$('#photoBtn').onclick = photo.querySelector('button').onclick = togglePhoto;
clock.oninput = () => {
  hour = Number(clock.value) / 60; daylight();
  photo.querySelector('output').textContent = [Math.floor(hour), clock.value % 60].map(n => String(n).padStart(2, '0')).join(':');
};
lens.oninput = () => {
  travel.zoom = +lens.value;
  photo.querySelectorAll('span')[1].textContent = tr('Field of view', 'مجال الرؤية') + ' · ' + lens.value + '°';
};
$('#savePhoto').onclick = () => { capture = true; };
let intro = reduced.matches ? 1 : 0;
$('#skip').hidden = !!intro;
$('#skip').onclick = () => { intro = 1; $('#skip').hidden = true; };

const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'brake', ShiftLeft: 'turbo', ShiftRight: 'turbo' };
addEventListener('keydown', (e) => {
  if ($('#passport').open || (e.target.matches('input,select') && e.code !== 'Escape')) return;
  if (S.paused && ['Escape', 'KeyP'].includes(e.code) && !$('#pause').hidden) { actions.resume(); return; }
  if (!S.playing && e.code === 'Escape') $('#skip').click();
  if (!S.playing || ui.modalOpen()) return;
  if (e.target.closest('button,a') && ['Enter', 'Space'].includes(e.code)) return;
  if (e.code === 'KeyG' || (e.code === 'Escape' && !photo.hidden)) { if (!e.repeat) togglePhoto(); return; }
  if (!photo.hidden && !['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyE', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return;
  if (!$('#bigmap').hidden) { if (['Escape', 'KeyM'].includes(e.code)) actions.map(); return; }
  if (travel.key(e)) return;
  if (S.paused) return;
  if (!photo.hidden && travel.mode === 'drive') return;
  const k = KEYMAP[e.code];
  if (k) { keys[k] = true; e.preventDefault(); return; }
  if (e.repeat || e.metaKey || e.ctrlKey) return;
  const act = { KeyF: 'cruise', KeyJ: 'job', KeyM: 'map', KeyC: 'camera', KeyT: 'time', KeyN: 'music', KeyR: 'reset', KeyH: 'horn', KeyX: 'quality', KeyE: 'shiftUp', KeyQ: 'shiftDown', KeyV: 'gearbox', KeyI: 'info', Escape: 'pause', KeyP: 'pause' }[e.code];
  if (act) actions[act]();
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
// A real gameplay gesture can recover a context interrupted by the browser.
const recoverSound = (e) => {
  if (e.isTrusted && !e.repeat && S.playing && !S.paused && !document.hidden && real.c?.state !== 'running') audio.start();
};
addEventListener('pointerup', recoverSound, { capture: true, passive: true });
addEventListener('keydown', recoverSound, { capture: true });
$('#touch')?.addEventListener('contextmenu', (e) => e.preventDefault());
for (const b of document.querySelectorAll('[data-key]')) {
  const set = (v) => (e) => { e.preventDefault(); keys[b.dataset.key] = v; if (v && b.dataset.key === 'sup') actions.shiftUp(); if (v && b.dataset.key === 'sdn') actions.shiftDown(); };
  b.addEventListener('pointerdown', set(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, set(false));
}

/* ---------- driving ---------- */
function cruise(dt) {
  if (!S.path) {
    const a = nearestNode(S.x, S.z), fx = Math.sin(S.h), fz = Math.cos(S.h);
    const along = (o) => ((o.to.x - a.x) * fx + (o.to.z - a.z) * fz) / (Math.hypot(o.to.x - a.x, o.to.z - a.z) || 1);
    const e = a.out.reduce((best, o) => (!best || along(o) > along(best) ? o : best), null);
    S.path = { a, b: e.to, w: e.w, t: 0 };
    S.pace = Math.max(0, S.v.x * fx + S.v.z * fz);
  }
  const P = S.path, fx = Math.sin(S.h), fz = Math.cos(S.h);
  const blocker = S.traffic.find((o) => { if (o.off) return false; const x = o.g.position.x - S.x, z = o.g.position.z - S.z, ahead = x * fx + z * fz; return ahead > 0 && ahead < 9 && Math.abs(x * fz - z * fx) < 2; });
  S.waited = blocker ? (S.waited || 0) + dt : 0;
  if (S.waited > 3) respawn(blocker);
  S.pace += Math.max(-18 * dt, Math.min(6 * dt, (blocker ? 0 : 11) - S.pace));
  let p = lanePoint(P.a, P.b, P.t, P.w);
  P.t += (S.pace * dt) / p.L;
  if (P.t >= 1) {
    // on a scenic drive, follow the planned road; otherwise wander
    const nxt = S.drive?.path && S.drive.path[S.drive.pi + 1];
    const e = nxt && P.b === S.drive.path[S.drive.pi] ? P.b.out.find((o) => o.to === nxt) : null;
    if (e) S.drive.pi++;
    const pick = e || nextEdge(P.a, P.b);
    Object.assign(P, { a: P.b, b: pick.to, w: pick.w, t: 0 });
  }
  p = lanePoint(P.a, P.b, P.t, P.w);
  const ease = Math.min(1, dt * 7);
  S.x += (p.x - S.x) * ease;
  S.z += (p.z - S.z) * ease;
  S.h += Math.atan2(Math.sin(p.h - S.h), Math.cos(p.h - S.h)) * Math.min(1, dt * 5);
  S.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(p.h - S.h), Math.cos(p.h - S.h)) * 2));
  S.v = { x: Math.sin(S.h) * S.pace, z: Math.cos(S.h) * S.pace };
  { let gi = 1; while (gi < 6 && S.pace > GEAR_TOP[gi] * 0.88) gi++; eng.gear = gi; eng.rpm += (Math.max(IDLE, (S.pace / GEAR_TOP[gi]) * REDLINE) - eng.rpm) * Math.min(1, dt * 6); eng.shiftT = 0; eng.cut = 0; }
  return showCar(dt, S.pace, S.pace ? 0.5 : 0, blocker ? 1 : 0, false, 0);
}

function showCar(dt, fwd, gas, back, hand, side) {
  const c = S.car;
  c.group.position.set(S.x, 0.155, S.z);
  c.group.rotation.set(0, S.h, 0);
  const rollT = -S.steer * Math.min(Math.abs(fwd), 28) * 0.0038 * Math.sign(fwd || 1) - side * 0.012;
  const accel = (fwd - S.lastFwd) / Math.max(dt, 0.001);
  S.lastFwd = fwd;
  S.roll += (rollT - S.roll) * Math.min(1, dt * 6);
  S.pitch += (clampN(-accel * 0.0022, -0.05, 0.05) - S.pitch) * Math.min(1, dt * 5);
  // Damped chassis heave over uneven paving, wheels remain on the road.
  const roadHeight = Math.min(1, Math.abs(fwd) / 7) * (.018 * Math.sin(.91 * S.x + 1.6 * S.z) + .012 * Math.sin(2.7 * S.x - .8 * S.z));
  S.heaveV = ((S.heaveV || 0) + (roadHeight - S.tilt.position.y) * 140 * dt) * Math.exp(-10 * dt);
  S.tilt.position.y += dt * S.heaveV;
  S.tilt.rotation.set(S.pitch, 0, S.roll);
  for (const w of c.wheels) w.rotation.x += (fwd / 0.36) * dt;
  for (const w of c.steer) w.rotation.y = S.steer * 0.45;
  c.brakeMat.emissiveIntensity = (back && fwd > 0.5) || hand ? 2.8 : lampsNight > 0.5 ? 1.15 : 0.25;
  if ((hand && Math.abs(fwd) > 6) || Math.abs(side) > 4.5) for (const s of [-0.9, 0.9]) if (Math.random() < 0.5) smoke(S.x - Math.sin(S.h) * 1.4 + Math.cos(S.h) * s, S.z - Math.cos(S.h) * 1.4 - Math.sin(S.h) * s, Math.abs(side) * 0.2);
  // Exhaust turbo flames
  S.flameT = Math.max(0, (S.flameT || 0) - dt);
  const boosting = eng.turboOn && gas > 0 && eng.boost > 0.02;
  const fVis = boosting || S.flameT > 0;
  for (const f of flames) {
    f.visible = fVis;
    if (fVis) {
      const k = boosting ? 0.8 + Math.random() * 0.75 : (S.flameT / 0.22) * (0.6 + Math.random() * 0.6);
      f.scale.set(0.85 + Math.random() * 0.35, 0.85 + Math.random() * 0.35, k);
    }
  }
  if (fVis) {
    flameMat.color.setHex(boosting ? (Math.random() < 0.5 ? 0x4fb8ff : 0xffa638) : 0xff7b1a);
    flameMat.opacity = boosting ? 0.78 + Math.random() * 0.2 : Math.min(0.85, S.flameT * 4);
  }
  audio.update(Math.abs(fwd), gas, { rpm: eng.rpm, gear: fwd < -0.3 ? 0 : eng.gear, limiter: eng.cut > 0, shifting: eng.shiftT > 0, turbo: boosting ? 1 : 0, skid: clampN((Math.abs(side) - 2.5) / 6, 0, 1) * (Math.abs(fwd) > 4 ? 1 : 0) + (hand && Math.abs(fwd) > 8 ? 0.6 : 0) });
  return fwd;
}
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- engine and gearbox (manual by default, with TURBO boost!) ---------- */
const GEAR_TOP = [0, 15.2, 26.0, 37.5, 48.0, 58.0, 68.5]; // m/s at the rev limiter in each gear
const IDLE = 900, REDLINE = 7000;
const eng = { rpm: IDLE, gear: 1, auto: false, shiftT: 0, cut: 0, lastShift: 0, boost: 1, turboOn: false };
const torque = (r) => 0.42 + 0.58 * Math.pow(Math.sin(Math.PI * clampN((r - 800) / 6400, 0, 1)), 0.78);
function shift(dir) {
  if (eng.shiftT > 0) return;
  const g = eng.gear + dir;
  if (g < 1 || g > 6) return;
  const v = Math.max(0, S.v.x * Math.sin(S.h) + S.v.z * Math.cos(S.h));
  if (dir < 0 && (v / GEAR_TOP[g]) * REDLINE > 7400) { audio.badShift?.(); card(lang === 'ar' ? 'ناقل الحركة' : 'Gearbox', lang === 'ar' ? 'سرعة عالية' : 'too fast', lang === 'ar' ? 'لا يمكن التخفيض: المحرك سيزيد الدوران.' : 'Cannot downshift: the engine would over-rev.', 1800); return; }
  eng.gear = g;
  ui.notify('shift');
  eng.shiftT = dir > 0 ? 0.2 : 0.16;
  eng.rpm = dir > 0 ? Math.max(IDLE, eng.rpm * 0.64) : Math.min(7150, Math.max(eng.rpm, (v / GEAR_TOP[g]) * REDLINE) + 340);
  if (dir > 0 && (eng.turboOn || eng.rpm > 3800)) S.flameT = 0.22;
  if (dir > 0) eng.boost = Math.min(1, eng.boost + 0.12); // clean upshift spool reward
  audio.shift?.(dir > 0 ? 'up' : 'down');
}
// returns forward acceleration from the engine for this frame (fwd is signed forward speed)
function engine(dt, fwd, gas, turboWant) {
  const v = Math.max(0, fwd), g = eng.gear;
  const wheelRpm = (v / GEAR_TOP[g]) * REDLINE;
  if (eng.auto && eng.shiftT <= 0) {
    if (wheelRpm > 6400 && g < 6) shift(1);
    else if (wheelRpm < 2100 && g > 1 && v > 2) shift(-1);
  }
  eng.turboOn = !!(turboWant && gas > 0 && eng.boost > 0.03);
  if (eng.turboOn) eng.boost = Math.max(0, eng.boost - dt * 0.22);
  else eng.boost = Math.min(1, eng.boost + dt * (gas ? 0.14 : 0.28));
  eng.shiftT = Math.max(0, eng.shiftT - dt);
  eng.cut = Math.max(0, eng.cut - dt);
  const target = Math.max(wheelRpm, gas ? 1500 + gas * 550 : IDLE);
  const rate = target > eng.rpm ? (gas ? (eng.turboOn ? 22 : 16) : 9) : 6;
  eng.rpm += (target - eng.rpm) * Math.min(1, dt * rate);
  if (eng.rpm >= REDLINE - 60 && gas && eng.cut <= 0) { eng.cut = 0.09; eng.rpm = REDLINE - 330; S.flameT = 0.14; audio.limiterHit?.(); }
  if (!gas || eng.shiftT > 0 || eng.cut > 0) return 0;
  const lug = wheelRpm < 1300 ? 0.5 + wheelRpm / 2600 : 1;
  const boostMult = eng.turboOn ? 1.82 : 1.0;
  return 13.5 * boostMult * Math.pow(GEAR_TOP[1] / GEAR_TOP[g], 0.82) * torque(eng.rpm) * lug * gas;
}

function updateStrikesHud() {
  const box = $('#strikes');
  if (!box || !S) return;
  box.hidden = S.strikes <= 0;
  $('#strikesLabel').textContent = t('strikesLabel');
  $('#strikesVal').textContent = `${digits(S.strikes)} / ${digits(MAX_STRIKES)}`;
}
function warnBadDriver(kind) {
  const now = performance.now();
  if (kind === 'car') {
    if (now - (S.lastWarn || 0) < 1600) return;
    S.lastWarn = now;
    ui.toast(t('carBump'), { kind: 'warn', ms: 2600, ic: 'alert' });
    return;
  }
  // Pedestrian strike: up to 3 max, then back to lobby!
  if (S.lobbyTimer) return;
  S.strikes = Math.min(MAX_STRIKES, S.strikes + 1);
  updateStrikesHud();
  if (S.strikes >= MAX_STRIKES) {
    ui.banner(t('badDriver'), t('backToLobby', digits(MAX_STRIKES)), 2800);
    S.lobbyTimer = setTimeout(() => {
      S.lobbyTimer = null;
      actions.menu();
    }, 2600);
  } else {
    ui.toast(`${t('badDriver')} (${digits(S.strikes)} / ${digits(MAX_STRIKES)})`, { kind: 'warn', ms: 3000, ic: 'alert' });
  }
}

// Contact between the two rotated body outlines. Circle checks only reject
// distant pairs; they never decide when to play a bump or show a warning.
function bodyContact(player, dx, dz, yaw, other, heading) {
  if (!player || !other) return null;
  const reach = player.radius + other.radius;
  if (dx * dx + dz * dz >= reach * reach) return null;
  const rotated = (shape, ox, oz, h) => {
    const c = Math.cos(h), s = Math.sin(h);
    return shape.hull.map(([x, z]) => [ox + x * c + z * s, oz - x * s + z * c]);
  };
  const a = rotated(player, 0, 0, yaw), b = rotated(other, dx, dz, heading);
  let depth = Infinity, nx = 0, nz = 0;
  for (const shape of [a,b]) for (let i = 0; i < shape.length; i++) {
    const [x0,z0] = shape[i], [x1,z1] = shape[(i + 1) % shape.length];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 1e-6) continue;
    const x = (z1 - z0) / length, z = (x0 - x1) / length;
    let al = Infinity, ah = -Infinity, bl = Infinity, bh = -Infinity;
    for (const p of a) { const n = p[0] * x + p[1] * z; al = Math.min(al,n); ah = Math.max(ah,n); }
    for (const p of b) { const n = p[0] * x + p[1] * z; bl = Math.min(bl,n); bh = Math.max(bh,n); }
    const left = ah - bl, right = bh - al, overlap = Math.min(left,right);
    if (overlap <= 0) return null;
    if (overlap < depth) { depth = overlap; nx = left < right ? -x : x; nz = left < right ? -z : z; }
  }
  return { nx, nz, depth };
}

// Earlier cached car modules do not supply a footprint. Rebuild a conservative
// outline from their visible bodywork once, without lamps, mirrors, or wheels.
const fallbackFootprints = new WeakMap();
function footprintFor(group) {
  const shape = group.userData.footprint;
  if (shape?.hull?.length >= 3 && Number.isFinite(shape.radius) && shape.radius > 0) return shape;
  if (fallbackFootprints.has(group)) return fallbackFootprints.get(group);
  const box = new THREE.Box3();
  group.traverse((mesh) => {
    if (!mesh.isMesh || !['paint', 'trim', 'cladding'].includes(mesh.name)) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    box.union(mesh.geometry.boundingBox);
  });
  const { min, max } = box;
  const w = max.x - min.x, l = max.z - min.z;
  let fallback = null;
  if (Number.isFinite(w) && Number.isFinite(l) && w > 0 && l > 0) {
    const x0 = min.x + 0.03, x1 = max.x - 0.03, z0 = min.z + 0.03, z1 = max.z - 0.03;
    const cx = w * 0.12, cz = l * 0.085;
    const hull = [[x0+cx,z0],[x1-cx,z0],[x1,z0+cz],[x1,z1-cz],[x1-cx,z1],[x0+cx,z1],[x0,z1-cz],[x0,z0+cz]];
    fallback = { hull, radius: Math.max(...hull.map(([x,z]) => Math.hypot(x,z))) };
  }
  fallbackFootprints.set(group, fallback);
  return fallback;
}

function collideTraffic() {
  const player = footprintFor(S.car.group);
  if (!player) return;
  for (const t of S.traffic) {
    if (t.off || !t.g.visible) continue;
    const dx = t.g.position.x - S.x, dz = t.g.position.z - S.z;
    const hit = bodyContact(player, dx, dz, S.h, footprintFor(t.g), t.g.rotation.y);
    if (!hit) continue;
    const {nx,nz,depth} = hit;
    S.x += nx * depth; S.z += nz * depth;
    const into = S.v.x * nx + S.v.z * nz;
    if (into >= 0) continue;
    // The struck car yields slightly, but never rotates in response to a bump.
    if (into < -1) {
      const limit = t.parked ? 0.24 : 0.65;
      const nudge = Math.min(limit, -into * 0.06, depth * 0.55);
      const bx = t.bumpX - nx * nudge, bz = t.bumpZ - nz * nudge;
      const scale = Math.min(1, limit / Math.max(0.001, Math.hypot(bx, bz)));
      t.bumpX = bx * scale; t.bumpZ = bz * scale;
      if (!t.parked) t.bumpBrake = Math.max(t.bumpBrake, Math.min(0.55, -into * 0.06));
    }
    S.v.x -= nx * into * 0.85; S.v.z -= nz * into * 0.85;
    S.v.x *= 0.9; S.v.z *= 0.9;
    if (into < -2.2) {
      audio.bump(Math.min(1, -into / 22));
      S.shakeT = 0.25;
      warnBadDriver('car');
    }
  }
}

function driveStep(dt) {
  if (keys.up || keys.down || keys.left || keys.right || keys.turbo) { if (S.cruise) actions.cruise(); }
  if (S.cruise) {
    if (!yieldAhead(1, 3.2)) return cruise(dt);
    S.v.x = S.v.z = S.pace = 0;
    return showCar(dt, 0, 0, 1, false, 0);
  }
  const steer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0), gas = keys.up ? 1 : 0, back = keys.down ? 1 : 0, hand = !!keys.brake, turboWant = !!keys.turbo;
  let fx = Math.sin(S.h), fz = Math.cos(S.h);
  let fwd = S.v.x * fx + S.v.z * fz, side = S.v.x * fz - S.v.z * fx;
  if (fwd < -0.2 && gas) fwd += 28 * gas * dt; // braking out of reverse
  else { const a = engine(dt, fwd, gas, turboWant); if (a) fwd += a * dt; if (!gas && fwd > 0.5) { const engBrake = (0.5 + (fwd / GEAR_TOP[eng.gear]) * 2.2) * (1.4 - eng.gear * 0.1); fwd -= Math.min(fwd, engBrake * dt); } }
  if (back) fwd -= (fwd > 0.5 ? 25 : fwd > -10 ? 7 : 0) * back * dt;
  if (!gas && !back && fwd <= 0.5) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 2.2 * dt);
  if (hand) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 9.5 * dt);
  fwd -= fwd * 0.03 * dt;
  S.steer += (steer - S.steer) * Math.min(1, dt * 7.5 * cfg.steer);
  const grip = hand ? 1.25 : 9;
  S.h += S.steer * Math.min(1, Math.abs(fwd) / 7) * Math.sign(fwd) * (hand ? 2.7 : 1.95) * cfg.steer / (1 + Math.abs(fwd) / 42) * dt;
  side *= Math.exp(-grip * dt);
  fx = Math.sin(S.h);
  fz = Math.cos(S.h);
  S.v.x = fx * fwd + fz * side;
  S.v.z = fz * fwd - fx * side;
  const spd = Math.hypot(S.v.x, S.v.z);
  // Pedestrian contact: never hard-stop! Count strike (max 3 -> lobby)
  if (spd > 2.2 && S.people?.hitCar) {
    const hits = S.people.hitCar(S.x + fx * 1.45, S.z + fz * 1.45, 1.75);
    if (hits > 0) {
      audio.thud?.('soft');
      audio.bump(Math.min(0.6, spd / 26));
      S.shakeT = 0.32;
      S.v.x *= 0.95; S.v.z *= 0.95;
      for (let h = 0; h < hits; h++) warnBadDriver('person');
    }
  }
  const n = Math.ceil((Math.hypot(S.v.x, S.v.z) * dt) / 0.5) || 1;
  for (let i = 0; i < n; i++) {
    S.x += (S.v.x * dt) / n;
    S.z += (S.v.z * dt) / n;
    for (const off of [1.3, -1.3]) {
      const ox = Math.sin(S.h) * off, oz = Math.cos(S.h) * off, p = { x: S.x + ox, z: S.z + oz };
      const hit = S.world.walls.push(p, 1.05);
      if (!hit) continue;
      S.x = p.x - ox;
      S.z = p.z - oz;
      const into = S.v.x * hit.x + S.v.z * hit.z;
      if (into < 0) {
        // Smooth wall deflection: slide along the wall and gently turn the nose out so you never get stuck!
        S.v.x -= hit.x * into * 1.08;
        S.v.z -= hit.z * into * 1.08;
        const keep = into < -10 ? 0.95 : 0.985;
        S.v.x *= keep;
        S.v.z *= keep;
        // Gently nudge heading away from the wall normal so driving forward slides cleanly away
        const tx = -hit.z, tz = hit.x;
        const sign = (tx * Math.sin(S.h) + tz * Math.cos(S.h)) >= 0 ? 1 : -1;
        const slideH = Math.atan2(tx * sign, tz * sign);
        const dH = Math.atan2(Math.sin(slideH - S.h), Math.cos(slideH - S.h));
        S.h += dH * Math.min(0.28, Math.abs(into) * 0.025 + 0.08);
        S.scrape = Math.min(1, S.scrape + 0.25);
        if (into < -5) audio.bump(Math.min(0.85, -into / 28));
      }
    }
    collideTraffic();
  }
  audio.scrape?.(S.scrape);
  S.scrape *= 0.8;
  const [hw, hh] = S.world.half;
  S.x = clampN(S.x, -hw - 150, hw + 150);
  S.z = clampN(S.z, -hh - 150, hh + 150);
  return showCar(dt, fwd, gas, back, hand, side);
}

/* ---------- camera ---------- */
function clearDistance(ax, az, bx, bz) {
  let best = 1;
  for (const [cx, cz, dx, dz] of [...S.world.walls.near(ax, az), ...S.world.walls.near(bx, bz)]) {
    const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, den = rx * sz - rz * sx;
    if (!den) continue;
    const t = ((cx - ax) * sz - (cz - az) * sx) / den, u = ((cx - ax) * rz - (cz - az) * rx) / den;
    if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
  }
  return best;
}
function cameraTarget() {
  const fx = Math.sin(S.h), fz = Math.cos(S.h);
  const narrow = innerWidth < 600 && innerHeight > innerWidth;
  const [back, up, look, lookUp] = [narrow ? [10.5, 5.6, 14, 0.6] : [7.7, 3.05, 6.5, 1.15], [-0.15, 1.5, 20, 1.2], [1, 60, 4, 0], [16, 6.5, 8, 2]][S.cam];
  let x = S.x - fx * back, z = S.z - fz * back, y = up;
  if (S.cam === 0 || S.cam === 3) {
    const k = clearDistance(S.x, S.z, x, z);
    if (k < 1) { x = S.x - fx * back * k * 0.9; z = S.z - fz * back * k * 0.9; y = up + (1 - k) * 5; }
  }
  return [new THREE.Vector3(x, y, z), new THREE.Vector3(S.x + fx * look, lookUp, S.z + fz * look)];
}
function snapCamera() { const [p, l] = cameraTarget(); S.camPos.copy(p); camera.position.copy(p); camera.lookAt(l); }

/* ---------- time of day ---------- */
function setTime(i) {
  hour = [8.5, 17.3, 22][i];
  daylight();
}
// Artistic 24-hour clock. Interpolate sky colours in linear light.
function daylight() {
  const keys = [[0, 2], [4.5, 2], [6, 1], [9, 0], [14, 0], [17.5, 1], [19.5, 2], [24, 2]];
  const j = keys.findIndex(k => k[0] > hour);
  const [a, i] = keys[j - 1], [b, k] = keys[j];
  const u = THREE.MathUtils.smoothstep(hour, a, b), A = TIMES[i], B = TIMES[k];
  const mix = (x, y) => THREE.MathUtils.lerp(x, y, u);
  const color = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), u);
  const skyParams = {};
  for (const key of ['zenith', 'horizon', 'sunCol', 'lit', 'shade']) skyParams[key] = color(A.sky[key], B.sky[key]);
  for (const key of ['haze', 'cover', 'stars', 'moon']) skyParams[key] = mix(A.sky[key] || 0, B.sky[key] || 0);
  const angle = (hour - 6) * Math.PI / 12;
  const night = mix(A.night, B.night);
  sunAt = [225 * Math.cos(angle), Math.max(28, 220 * Math.sin(angle)), 65 * Math.sin(angle) - 45];
  const lunar = THREE.MathUtils.smoothstep(night, .4, 1);
  sunAt = sunAt.map((v, n) => THREE.MathUtils.lerp(v, TIMES[2].at[n], lunar));
  sky.set({ ...skyParams, sunAt });
  scene.fog.color.copy(color(A.fog, B.fog));
  scene.fog.density = .00115 + night * .0006;
  const preset = u < .5 ? i : k;
  if (scene.environment !== envs[preset]) {
    scene.environment = envs[preset]; audio.setTime(preset);
  }
  S.time = preset;
  scene.environmentIntensity = mix(A.env, B.env);
  renderer.toneMappingExposure = mix(A.expo, B.expo);
  sun.color.copy(color(A.sun, B.sun)); sun.intensity = mix(A.sunI, B.sunI);
  hemi.intensity = mix(A.hemi, B.hemi);
  hemi.color.copy(color(A.hsky, B.hsky)); hemi.groundColor.copy(color(A.hgnd, B.hgnd));
  lampsNight = night; world.night(night);
  for (const t of S.traffic) t.g.userData.setNight?.(night);
  S.car.headMat.emissiveIntensity = .95 + night * 2.8;
  if (S.car.amberMat) S.car.amberMat.emissiveIntensity = .85 + night * 1.2;
  if (S.car.reverseMat) S.car.reverseMat.emissiveIntensity = .55 + night * 0.35;
}

/* ---------- places, taxi jobs and scenic drives ---------- */
let cardTimer, cardFade, cardFact = null;
// a compact one-line toast that fades by itself. text: shown inline (short instructions); fact: the longer read, on demand (I / tap)
function card(title, label, text, ms = 3200, fact = null) {
  const c = $('#card');
  const kids = [['u', label], ['b', title]];
  if (text) kids.push(['p', text]);
  c.replaceChildren(...kids.map(([tag, v]) => Object.assign(document.createElement(tag), { textContent: v })));
  cardFact = fact;
  c.className = text ? 'txt' : fact ? 'long' : '';
  if (fact) { const m = document.createElement('span'); m.className = 'more'; m.textContent = t(isCoarse() ? 'infoHintT' : 'infoHint'); c.append(m); }
  c.hidden = false; c.classList.remove('out');
  clearTimeout(cardTimer); clearTimeout(cardFade);
  cardFade = setTimeout(() => c.classList.add('out'), Math.max(500, ms - 400));
  cardTimer = setTimeout(() => (c.hidden = true), ms);
}
const isCoarse = () => matchMedia('(pointer:coarse)').matches;
// show the longer fact for the last place
function cardMore() {
  const c = $('#card');
  if (c.hidden || !cardFact) return;
  const place = world.marks.find(m => pick(PLACES.places[m.id]).fact === cardFact);
  if (place) { c.hidden = true; travel.show(place); return; }
  const [title, label] = [c.querySelector('b').textContent, c.querySelector('u').textContent];
  c.replaceChildren(...[['u', label], ['b', title], ['p', cardFact]].map(([tag, v]) => Object.assign(document.createElement(tag), { textContent: v })));
  c.className = 'full';
  clearTimeout(cardTimer); clearTimeout(cardFade);
  cardFact = null;
  cardFade = setTimeout(() => c.classList.add('out'), 9000);
  cardTimer = setTimeout(() => (c.hidden = true), 9400);
}
$('#card').addEventListener('click', cardMore);
function newFare() {
  const n = nearestNode(S.x, S.z, (_, d) => d > 90 + Math.random() * 150) || S.graph[0];
  S.job = { stage: 'pickup', x: n.x, z: n.z };
  card(lang === 'ar' ? 'أحدهم يحتاج توصيلة' : 'Someone needs a lift', t('job').split(' ·')[0], lang === 'ar' ? 'ادخل إلى الشعاع البرتقالي وتوقّف.' : 'Drive into the orange beam and stop.', 4000);
}
function startDrive(def) {
  const stops = def.via.map((v) => (typeof v === 'string' ? (({ x, z }) => [x, z])(S.world.marks.find((m) => m.id === v)) : geo(v)));
  const first = typeof def.via[0] === 'string' ? pickArrival(def.via[0]) : null;
  const nodes = stops.map(([x, z]) => nearestNode(x, z));
  if (first) nodes[0] = first.n;
  let path = [];
  for (let i = 0; i + 1 < nodes.length; i++) {
    const seg = route(nodes[i], nodes[i + 1]);
    if (seg) path.push(...(path.length ? seg.slice(1) : seg));
  }
  if (path.length < 2) return false;
  // a checkpoint about every 110 m along the way
  const cps = [], at = [];
  let acc = 0;
  for (let i = 1; i < path.length; i++) {
    acc += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    if (acc >= 110 || i === path.length - 1) { const a = path[i - 1], b = path[i], h = Math.atan2(b.x - a.x, b.z - a.z), p = lanePoint(a, b, 1, 6); cps.push({ x: b.x, z: b.z, h }); at.push(i); acc = 0; }
  }
  S.drive = { def, path, cps, cp: 0, t: 0, pi: 0 };
  if (first) { setSpot(first); startReveal(first); } else placeOn(path[0], path[1].x, path[1].z);
  setTime(def.time);
  return true;
}
function update(dt) {
  for (const m of S.world.marks) {
    if (S.found.has(m.id) || Math.hypot(S.x - m.x, S.z - m.z) > m.reach) continue;
    stamp(m);
    const p = pick(PLACES.places[m.id]);
    card(p.name, t('placeOf', digits(S.found.size), digits(S.world.marks.length)), null, 3200, p.fact);
  }
  const speed = Math.hypot(S.v.x, S.v.z);
  const j = S.job;
  S.beacon.visible = !!j;
  if (j) {
    S.beacon.position.set(j.x, 20, j.z);
    S.jobT += dt;
    const d = Math.hypot(S.x - j.x, S.z - j.z);
    if (j.stage === 'pickup' && d < 7 && speed < 3) {
      const options = S.world.marks.filter((m) => Math.hypot(m.x - S.x, m.z - S.z) > m.reach + 40);
      const m = options[(Math.random() * options.length) | 0] || S.world.marks[0];
      const drop = nearestNode(m.x, m.z, (_, dist) => dist > m.reach * 0.7) || j;
      const km = Math.hypot(drop.x - S.x, drop.z - S.z);
      S.job = { stage: 'drop', x: drop.x, z: drop.z, name: pick(PLACES.places[m.id]).name, fare: Math.round(5 + km / 40), limit: km / 8 + 25 };
      S.jobT = 0;
      audio.chime();
      card(t('please', S.job.name), t('passenger'), t('inTime', digits(Math.round(S.job.limit))), 4000);
    } else if (j.stage === 'drop' && d < 9 && speed < 3) {
      const tip = S.jobT < j.limit ? Math.round(j.fare / 2) : 0;
      S.money += j.fare + tip;
      audio.chime();
      card(`+${digits(j.fare + tip)}`, tip ? t('fareTip') : t('fareLate'), t('earned', digits(S.money)), 3500);
      S.job = null;
      setTimeout(() => S.playing && $('#jobBtn').classList.contains('on') && !S.job && newFare(), 3600);
    }
  }
  // scenic drive checkpoints
  const D = S.drive;
  rings.forEach((r) => (r.visible = false));
  if (D) {
    D.t += dt;
    for (let k = 0; k < 3; k++) {
      const c = D.cps[D.cp + k], r = rings[k];
      if (!c) continue;
      r.visible = true;
      r.position.set(c.x, 4.2, c.z);
      r.rotation.set(0, c.h + Math.PI / 2, 0);
    }
    const c = D.cps[D.cp];
    if (c && Math.hypot(S.x - c.x, S.z - c.z) < 11) {
      D.cp++;
      audio.chime();
      if (D.cp >= D.cps.length) {
        const m = Math.floor(D.t / 60), s = Math.floor(D.t % 60);
        card(pick(D.def).name, t('done'), t('doneText', digits(`${m}:${String(s).padStart(2, '0')}`)), 5000);
        S.drive = null;
      }
    }
  }
  const next = S.world.marks.filter((m) => !S.found.has(m.id)).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z))[0];
  const cpt = D && D.cps[D.cp];
  const goal = S.job || cpt || next;
  if (goal) {
    const d = Math.round(Math.hypot(goal.x - S.x, goal.z - S.z));
    const label = S.job ? (S.job.stage === 'pickup' ? t('pickUp') : t('dropAt', S.job.name)) : cpt ? `${pick(D.def).name} · ${digits(D.cp + 1)}/${digits(D.cps.length)}` : pick(PLACES.places[goal.id]).name;
    $('#goalText').textContent = label;
    $('#goalDist').textContent = `${digits(d)} ${lang === 'ar' ? 'م' : 'm'}`;
    const rel = Math.atan2(goal.x - S.x, goal.z - S.z) - S.h;
    $('#arrow').style.transform = `rotate(${-rel}rad)`;
    $('#arrow').hidden = false;
  } else {
    $('#goalText').textContent = t('allFound');
    $('#goalDist').textContent = '';
    $('#arrow').hidden = true;
  }
}

/* ---------- maps and dials ---------- */
function drawMap(data) {
  const [hw, hh] = data.half, pad = 150;
  const c = document.createElement('canvas');
  c.width = (hw + pad) * 2;
  c.height = (hh + pad) * 2;
  const g = c.getContext('2d');
  g.translate(hw + pad, hh + pad);
  g.fillStyle = '#2b2a27';
  g.fillRect(-hw - pad, -hh - pad, c.width, c.height);
  const path = (f) => { g.beginPath(); for (let i = 0; i < f.length; i += 2) g[i ? 'lineTo' : 'moveTo'](f[i], f[i + 1]); };
  g.fillStyle = '#24587a';
  for (const f of data.sea) { path(f); g.fill(); }
  for (const f of data.water) { path(f); g.fill(); }
  g.fillStyle = '#3b5531';
  for (const f of data.parks) { path(f); g.fill(); }
  g.fillStyle = '#57534b';
  for (const [, f] of data.b) { path(f); g.fill(); }
  g.strokeStyle = '#d9d5ca';
  g.lineCap = g.lineJoin = 'round';
  for (const [w, , , f] of data.roads) { g.lineWidth = w; path(f); g.stroke(); }
  return { c, ox: hw + pad, oz: hh + pad };
}
const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
function miniMap() {
  const g = $('#mini').getContext('2d'), { c, ox, oz } = S.map, k = 1.5;
  g.fillStyle = '#141c21';
  g.fillRect(0, 0, 360, 360);
  g.save();
  g.translate(180, 180);
  g.rotate(S.h - Math.PI);
  g.scale(k, k);
  g.translate(-S.x - ox, -S.z - oz);
  g.drawImage(c, 0, 0);
  g.translate(ox, oz);
  if (S.drive) { g.strokeStyle = '#e6b566'; g.lineWidth = 5; g.beginPath(); S.drive.path.forEach((n, i) => g[i ? 'lineTo' : 'moveTo'](n.x, n.z)); g.stroke(); }
  for (const m of S.world.marks) dot(g, m.x, m.z, 9, S.found.has(m.id) ? '#a9c27a' : '#e6b566');
  if (S.job) dot(g, S.job.x, S.job.z, 9, '#e0705a');
  for (const t of S.traffic) if (!t.parked && !t.off) dot(g, t.g.position.x, t.g.position.z, 2.5, '#6fb6ff');
  g.restore();
  { const nx = 180 - Math.sin(S.h) * 156, ny = 180 + Math.cos(S.h) * 156; dot(g, nx, ny, 17, '#243139'); g.fillStyle = '#e8eef1'; g.font = '700 22px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 1); }
  g.fillStyle = '#e6b566';
  g.beginPath();
  g.moveTo(180, 162);
  g.lineTo(192, 194);
  g.lineTo(168, 194);
  g.fill();
}
function bigMap() {
  const cv = $('#big'), { c, ox, oz } = S.map;
  cv.width = c.width;
  cv.height = c.height;
  const g = cv.getContext('2d');
  g.drawImage(c, 0, 0);
  g.translate(ox, oz);
  const r = c.width / 140;
  g.font = `bold ${r * 1.8}px system-ui`;
  g.textAlign = 'center';
  for (const m of S.world.marks) {
    dot(g, m.x, m.z, r, S.found.has(m.id) ? '#7bd88f' : '#ffb020');
    g.fillStyle = '#fff';
    g.fillText(pick(PLACES.places[m.id]).name, m.x, m.z - r * 1.6);
  }
  dot(g, S.x, S.z, r, '#e0705a');
}
$('#mini').addEventListener('click', e => {
  const r = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width - .5) * 240, z = ((e.clientY - r.top) / r.height - .5) * 240;
  const a = Math.PI - S.h;
  const wx = S.x + x * Math.cos(a) - z * Math.sin(a), wz = S.z + x * Math.sin(a) + z * Math.cos(a);
  const m = world.marks.find(m => Math.hypot(m.x - wx, m.z - wz) < 16);
  if (m) { e.stopImmediatePropagation(); travel.change('fly'); travel.go(m); }
});
$('#big').onclick = (e) => {
  const cv = $('#big'), box = cv.getBoundingClientRect();
  const x = ((e.clientX - box.left) / box.width) * cv.width - S.map.ox, z = ((e.clientY - box.top) / box.height) * cv.height - S.map.oz;
  const m = [...world.marks].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).find(m => Math.hypot(m.x - x, m.z - z) < cv.width / 52);
  if (travel.mode !== 'drive') {
    $('#bigmap').hidden = true;
    if (m) { travel.change('fly'); travel.go(m); }
    else { travel.change('walk'); placeOn(nearestNode(x, z), x, z); travel.change('walk', true); }
    return;
  }
  const n = nearestNode(x, z);
  if (m) { $('#bigmap').hidden = true; travel.change('fly'); travel.go(m); return; }
  if (n) { placeOn(n, n.out[0].to.x, n.out[0].to.z); S.reveal = null; snapCamera(); }
  $('#bigmap').hidden = true;
};
$('#bigmap').addEventListener('click', (e) => { if (e.target.id !== 'big') $('#bigmap').hidden = true; });
const dial = { needle: 0, rpm: 0, gear: 1, shift: 0 };
const GEARS = [0, 24, 46, 74, 108]; // km/h at which each gear tops out (roughly)
const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
// speedometer palette: the same slate ramp and one gold as the CSS
const SP = { disc: '#121a1f', track: '#243139', t1: '#e8eef1', t2: '#aab8be', t3: '#8496a0', gold: '#e6b566', red: '#e0705a', ink: '#0e1418' };
// digits on a fixed grid so the number never jitters as it changes
function digitsAt(g, str, cx, cy, cell) {
  const x0 = cx - (str.length * cell) / 2 + cell / 2;
  for (let i = 0; i < str.length; i++) g.fillText(str[i], x0 + i * cell, cy);
}
function speedo(kmh, fwd, gas, dt) {
  const cv = $('#speedo'), g = cv.getContext('2d'), C = 260, R = 244, small = cv.clientWidth > 0 && cv.clientWidth < 200;
  const mph = cfg.units === 'mph', val = mph ? kmh * 0.621371 : kmh, MAX = mph ? 120 : 200, RED = mph ? 100 : 160, unit = t(mph ? 'unitMph' : 'kmh');
  const rev = fwd < -0.3, ff = 'system-ui, sans-serif';
  dial.rpm += ((eng.rpm - IDLE) / (REDLINE - IDLE) - dial.rpm) * Math.min(1, dt * 14);
  dial.gear = eng.gear;
  dial.needle += (val - dial.needle) * Math.min(1, dt * 10);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineCap = 'butt';
  const gearLabel = rev ? 'R' : String(dial.gear), mode = t(eng.auto ? 'auto' : 'manual');
  if (cfg.speedo === 'digital') {
    // compact read-out: rev bar, the number, the gear
    g.clearRect(0, 0, 520, 220);
    g.fillStyle = SP.disc; rrect(g, 0, 0, 520, 220, 24); g.fill();
    const bx = 32, bw = 456, hot = 0.8;
    g.fillStyle = SP.track; rrect(g, bx, 28, bw, 10, 5); g.fill();
    g.fillStyle = SP.gold; if (dial.rpm > 0.02) { rrect(g, bx, 28, Math.max(10, bw * Math.min(dial.rpm, hot)), 10, 5); g.fill(); }
    if (dial.rpm > hot) { g.fillStyle = SP.red; g.fillRect(bx + bw * hot, 28, bw * (dial.rpm - hot), 10); }
    // turbo boost bar
    g.fillStyle = SP.track; rrect(g, bx, 46, bw, 6, 3); g.fill();
    g.fillStyle = eng.turboOn ? '#4fb8ff' : '#3d8bc2'; if (eng.boost > 0.01) { rrect(g, bx, 46, Math.max(6, bw * eng.boost), 6, 3); g.fill(); }
    g.textAlign = 'center';
    g.fillStyle = dial.needle > RED ? SP.red : SP.t1; g.font = `600 112px ${ff}`; digitsAt(g, String(Math.round(val)), 150, 120, 66);
    g.fillStyle = SP.t3; g.font = `400 26px ${ff}`; g.fillText(unit, 150, 188);
    g.fillStyle = SP.t1; g.font = `600 84px ${ff}`; g.fillText(gearLabel, 404, 112);
    g.fillStyle = SP.t3; g.font = `400 24px ${ff}`; g.fillText(mode, 404, 176);
    return;
  }
  g.clearRect(0, 0, 520, 520);
  dot(g, C, C, R, SP.disc);
  const A0 = Math.PI * 0.75, SW = Math.PI * 1.5, ang = (v) => A0 + (clampN(v, 0, MAX) / MAX) * SW;
  // rev arc on the rim: quiet until the redline zone
  const hot = 0.8, rr = R - 20;
  g.lineWidth = 8;
  g.strokeStyle = SP.track; g.beginPath(); g.arc(C, C, rr, A0, A0 + SW); g.stroke();
  if (dial.rpm > 0.01) { g.strokeStyle = SP.t2; g.beginPath(); g.arc(C, C, rr, A0, A0 + SW * Math.min(dial.rpm, hot)); g.stroke(); }
  if (dial.rpm > hot) { g.strokeStyle = SP.red; g.beginPath(); g.arc(C, C, rr, A0 + SW * hot, A0 + SW * Math.min(dial.rpm, 1)); g.stroke(); }
  // turbo boost inner bottom arc
  const br = R - 34, bA0 = Math.PI * 0.28, bSW = Math.PI * 0.44;
  g.lineWidth = 6; g.strokeStyle = SP.track; g.beginPath(); g.arc(C, C, br, bA0, bA0 + bSW); g.stroke();
  if (eng.boost > 0.02) { g.strokeStyle = eng.turboOn ? '#5ac4ff' : '#357fb5'; g.beginPath(); g.arc(C, C, br, bA0, bA0 + bSW * eng.boost); g.stroke(); }
  // ticks and numbers
  for (let v = 0; v <= MAX; v += 10) {
    const big = v % 20 === 0, lab = small ? v % 40 === 0 : big, a = ang(v), r1 = R - 50, r2 = R - (big ? 74 : 64);
    g.strokeStyle = v > RED ? SP.red : big ? SP.t1 : SP.t3;
    g.lineWidth = big ? 4 : 2;
    g.beginPath(); g.moveTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1); g.lineTo(C + Math.cos(a) * r2, C + Math.sin(a) * r2); g.stroke();
    if (lab) { g.fillStyle = v > RED ? SP.red : SP.t2; g.font = `500 ${small ? 40 : 26}px ${ff}`; g.fillText(String(v), C + Math.cos(a) * (R - 104), C + Math.sin(a) * (R - 104)); }
  }
  // needle: one thin gold line, red past the red zone
  const na = ang(dial.needle);
  g.save();
  g.translate(C, C); g.rotate(na);
  g.strokeStyle = dial.needle > RED ? SP.red : SP.gold;
  g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-26, 0); g.lineTo(R - 56, 0); g.stroke();
  g.restore();
  dot(g, C, C, 12, SP.gold); dot(g, C, C, 5, SP.ink);
  // the number is the moment: large, on a fixed grid
  g.fillStyle = dial.needle > RED ? SP.red : SP.t1;
  g.font = `600 ${small ? 120 : 96}px ${ff}`;
  digitsAt(g, String(Math.round(val)), C, C + (small ? 70 : 78), small ? 70 : 56);
  g.font = `400 ${small ? 34 : 24}px ${ff}`; g.fillStyle = SP.t3;
  g.fillText(unit, C, C + (small ? 136 : 138));
  g.fillStyle = SP.t1; g.font = `600 ${small ? 48 : 36}px ${ff}`; g.fillText(gearLabel, C, C + (small ? 186 : 184));
  if (!small) { g.fillStyle = SP.t3; g.font = `400 20px ${ff}`; g.fillText(mode, C, C + 214); }
}

/* ---------- menu and buttons ---------- */
function begin(mode) {
  if (!photo.hidden) togglePhoto();
  $('#skip').click();
  travel.change('drive', true);
  ui.hidePause();

  if (S.lobbyTimer) { clearTimeout(S.lobbyTimer); S.lobbyTimer = null; }
  Object.assign(S, { playing: true, paused: false, cruise: false, job: null, drive: null, cam: 0, mode, playedT: 0, reveal: null, strikes: 0, flameT: 0, shakeT: 0 });
  updateStrikesHud();

  eng.gear = 1; eng.rpm = IDLE; eng.shiftT = 0; eng.cut = 0; eng.boost = 1; eng.turboOn = false; eng.auto = cfg.gearbox === 'auto';
  for (const k in keys) keys[k] = false;
  $('#cruiseBtn').classList.remove('on');
  $('#jobBtn').classList.remove('on');
  if (mode === 'roam') { startReveal(spawnNearStart()); setTime(cfg.time); }
  else if (mode === 'taxi') { spawnNearStart(); setTime(cfg.time); $('#jobBtn').classList.add('on'); newFare(); }
  else if (!startDrive(PLACES.routes.find((r) => r.id === mode))) { spawnNearStart(); }
  $('#menu').hidden = true;
  $('#hud').hidden = false;
  $('#card').hidden = true;
  snapCamera();
  S.camPos.copy(camera.position);
  audio.start();
  // Auto-turn on live Palestinian radio a few seconds into the drive
  clearTimeout(radioAutoTimer);
  radioAutoTimer = setTimeout(() => {
    if (!S.playing || S.musicOn || radio.stationId !== 'off') return;
    const targetId = cfg.radio && cfg.radio !== 'off' ? cfg.radio : 'quran';
    const st = radio.play(targetId);
    settings.set('radio', st.id);
    syncRadioButton(radio.status, st);
  }, 3200);
}
function ensurePlaying() { if (S.paused) actions.resume(); if (!S.playing) begin('roam'); }
function goToPlace(id) {
  begin('roam');
  const c = pickArrival(id), m = S.world.marks.find((m) => m.id === id);
  if (c) setSpot(c);
  else { const n = m && nearestNode(m.x, m.z, (_, d) => d > m.reach + 15); if (n) placeOn(n, m.x, m.z); }
  if (c) startReveal(c);
  snapCamera(); S.camPos.copy(camera.position);
  if (m) { travel.change('fly'); travel.go(m); }
}
function applyLang(l, options) {
  setLang(l, options);
  ui.refresh();
  if (window.__boot) travel.labels();
  $('#photoBtn').title = $('#photoBtn').ariaLabel = tr('Photo mode · G', 'وضع التصوير · G');
  $('#photo span').textContent = tr('Time of day', 'الوقت');
  $('#savePhoto').textContent = tr('Save PNG', 'حفظ PNG');
  syncSoundButtons();
  syncRadioButton(radio.status, radio.current());
  if (S) updateStrikesHud();
  buildKeybar();
}
function syncSoundButtons() {
  $('#musicBtn').classList.toggle('on', !!S?.musicOn);
  $('#muteBtn').firstChild.innerHTML = icon(real.muted ? 'mute' : 'sound');
  $('#muteBtn').classList.toggle('on', !!real.muted);
}
function buildKeybar() {
  const kb = $('#keybar');
  kb.replaceChildren();
  const add = (keys_, label) => { const s = document.createElement('span'), g_ = document.createElement('b'); g_.className = 'keys'; g_.dir = 'ltr'; for (const k of keys_) { const e = document.createElement('kbd'); e.textContent = k; g_.append(e); } s.append(g_, label); kb.append(s); };
  add(['W', 'A', 'S', 'D'], lang === 'ar' ? 'قيادة' : 'drive');
  add(['Shift'], lang === 'ar' ? 'توربو' : 'turbo');
  add(['E', 'Q'], lang === 'ar' ? 'الترس' : 'gears');
  add(['C'], lang === 'ar' ? 'كاميرا' : 'camera');
  add(['H'], lang === 'ar' ? 'منبّه' : 'horn');
  add(['M'], lang === 'ar' ? 'خريطة' : 'map');
  add(['Esc'], lang === 'ar' ? 'إيقاف' : 'pause');
}
const actions = {
  shiftUp() { shift(1); },
  shiftDown() { shift(-1); },
  gearbox() { eng.auto = !eng.auto; settings.set('gearbox', eng.auto ? 'auto' : 'manual'); ui.notify('gearbox'); card(t('gearboxTitle'), t(eng.auto ? 'auto' : 'manual'), lang === 'ar' ? 'اضغط V للتبديل. E رفع الترس، Q خفض الترس.' : 'V switches. E shifts up, Q shifts down.', 2200); },
  lang(l) { applyLang(typeof l === 'string' ? l : lang === 'ar' ? 'en' : 'ar'); },
  // back to the main menu
  menu() { clearTimeout(radioAutoTimer); radio.stop(); syncRadioButton('idle', null); if (S.lobbyTimer) { clearTimeout(S.lobbyTimer); S.lobbyTimer = null; } S.playing = false; S.paused = false; S.cruise = false; S.strikes = 0; updateStrikesHud(); ui.hidePause(); ui.endTutorial(); $('#hud').hidden = $('#bigmap').hidden = true; ui.buildMenu(); $('#menu').hidden = false; audio.pause(); setTime(cfg.time); },
  pause() { if (!S.playing || S.paused) return; more.hidden = true; S.paused = true; for (const k in keys) keys[k] = false; audio.pause(); radio.pause(); ui.showPause(); },
  resume() { if (!S.paused) return; S.paused = false; ui.hidePause(); ui.closeSettings(); audio.resume(); radio.resume(); },
  restart() { begin(S.mode); },
  settings() { for (const k in keys) keys[k] = false; ui.openSettings(); },
  howto() { ui.runTutorial(); },
  info() { cardMore(); },
  more() { more.hidden = !more.hidden; if (!more.hidden) drawMore(); },
  cruise() { S.cruise = !S.cruise; S.path = null; $('#cruiseBtn').classList.toggle('on', S.cruise); ui.notify('cruise'); },
  job() { const on = !$('#jobBtn').classList.contains('on'); $('#jobBtn').classList.toggle('on', on); if (on) newFare(); else S.job = null; ui.notify('job'); },
  time() { setTime((S.time + 1) % TIMES.length); },
  camera() { travel.change('drive', true); S.cam = (S.cam + 1) % 4; ui.notify('camera'); },
  music() {
    clearTimeout(radioAutoTimer);
    const on = audio.toggleMusic();
    S.musicOn = on;
    if (on && radio.stationId !== 'off') { radio.stop(); settings.set('radio', 'off'); syncRadioButton('idle', null); }
    syncSoundButtons();
  },
  radio() {
    clearTimeout(radioAutoTimer);
    for (const k in keys) keys[k] = false;
    ui.openRadio();
  },
  radioStop() {
    clearTimeout(radioAutoTimer);
    radio.stop();
    settings.set('radio', 'off');
    syncRadioButton('idle', null);
  },
  mute() { const m = audio.toggleMute(); radio.setMuted(real.muted); syncSoundButtons(); return m; },
  horn() { audio.horn(); ui.notify('horn'); },
  quality() { settings.setGfx((cfg.gfx + 1) % GFX.length); card(t('gfx'), t('lblGfx'), t('gfx' + cfg.gfx), 2500); },
  reset() { const n = nearestNode(S.x, S.z); placeOn(n, n.x + Math.sin(S.h), n.z + Math.cos(S.h)); },
  map() { for (const k in keys) keys[k] = false; const m = $('#bigmap'); m.hidden = !m.hidden; if (!m.hidden) { bigMap(); ui.notify('map'); } },
};
/* phone: the secondary buttons live in one menu */
const more = $('#more');
const MORE = [['time', 'time'], ['job', 'job'], ['cruise', 'cruise'], ['map', 'mapBtn'], ['music', 'music'], ['mute', 'sound'], ['settings', 'settings']];
function drawMore() {
  more.replaceChildren(...MORE.map(([act, ttl]) => {
    const b = document.createElement('button'); b.type = 'button';
    if (travel.mode !== 'drive' && ['job', 'cruise'].includes(act)) return null;
    const on = act === 'job' ? $('#jobBtn').classList.contains('on') : act === 'cruise' ? S.cruise : act === 'music' ? S.musicOn : false;
    b.classList.toggle('on', !!on);
    b.innerHTML = icon(act === 'mute' ? (real.muted ? 'mute' : 'sound') : act) + '<span></span>'; b.lastChild.textContent = t(ttl).split(' ·')[0];
    b.onclick = () => { more.hidden = true; actions[act](); };
    return b;
  }).filter(Boolean));
}
addEventListener('pointerdown', (e) => { if (!more.hidden && !e.target.closest('#more,#moreBtn')) more.hidden = true; }, true);
for (const el of document.querySelectorAll('[data-act]')) el.addEventListener('click', () => { actions[el.dataset.act](); el.blur(); });

/* ---------- loop ---------- */
const Tmix = THREE.MathUtils.lerp;
let last = performance.now(), frame = 0, keysT = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (!$('#bigmap').hidden || $('#passport').open) return;
  let fwd = 0;
  const panelOpen = !$('#journal').hidden && S.playing && photo.hidden;
  const compact = innerWidth < 761;
  const landscapeDrawer = !S.playing && isCoarse() && innerWidth > innerHeight && innerHeight <= 560;
  const offsetX = landscapeDrawer ? (lang === 'ar' ? 1 : -1) * Math.min(390, innerWidth * .58) / 2 : compact ? 0 : (lang === 'ar' ? 1 : -1) * (!S.playing ? 192 : panelOpen ? 156 : 0);
  const offsetY = landscapeDrawer ? 0 : compact ? (panelOpen ? -innerHeight * .18 : !S.playing ? innerHeight * .29 : 0) : 0;
  if (camera.view?.offsetX !== offsetX || camera.view?.offsetY !== offsetY || camera.view?.width !== innerWidth || camera.view?.height !== innerHeight)
    camera.setViewOffset(innerWidth, innerHeight, offsetX, offsetY, innerWidth, innerHeight);
  if (S.paused) { /* retain the scene under the pause sheet */ } else if (S.playing) {
    if ($('#photo').hidden) {
      // Smoothly transition from morning through golden sunset into night
      hour = (hour + dt / 22) % 24;
      if (frame % 6 === 0) daylight();
    }
    const driving = travel.mode === 'drive';
    if (driving) {
      S.lamp.intensity = lampsNight > .3 ? 135 : 0;
      if (photo.hidden) fwd = driveStep(dt);
    }
    else {
      travel.update(dt);
      S.car.group.visible = false;
      S.beacon.visible = false;
      for (const r of rings) r.visible = false;
      if (frame % 3 === 0 && cfg.minimap) miniMap();
    }
    if (photo.hidden) moveTraffic(dt);

    if (driving && photo.hidden) update(dt);
    updateLamps(dt);
    if (frame % 6 === 0) audio.spatial(camera, S, driving, data.coast[0]);
    { const cf = new THREE.Vector3(); camera.getWorldDirection(cf); const cl = Math.hypot(cf.x, cf.z) || 1; S.people?.update(dt, S.x, S.z, Math.hypot(S.v.x, S.v.z), lampsNight, cf.x / cl, cf.z / cl); S.view = [cf.x / cl, cf.z / cl]; }

    if (driving) {
      const [p, l] = cameraTarget();
      const moving = !!(keys.up || keys.down || keys.left || keys.right || Math.hypot(S.v.x, S.v.z) > 2.2);
      travel.orbitCar(p, l, dt, moving);
      if (S.reveal && S.cam === 0) { revealCam(dt, p, l); S.camPos.copy(p); } else S.camPos.lerp(p, Math.min(1, dt * (S.cam === 1 ? 24 : 6)));
      camera.position.copy(S.camPos);
      camera.lookAt(l);
      const kmh = Math.abs(fwd) * 3.6, fovT = travel.zoom - 2 + Math.min(20, kmh * 0.11) + (eng.turboOn ? 6.5 : 0) + (camera.aspect < 0.8 ? 14 : 0);
      if (!photo.hidden) S.fov = travel.zoom;
      else S.fov += (fovT - S.fov) * Math.min(1, dt * 3.5);
      if (Math.abs(camera.fov - S.fov) > 0.05) { camera.fov = S.fov; camera.updateProjectionMatrix(); }
      if (!reduced.matches && cfg.shake && (kmh > 70 || eng.turboOn)) camera.position.y += Math.sin(now / 34) * (0.004 * Math.max(0, kmh - 70) + (eng.turboOn ? 0.02 : 0));
      if (!reduced.matches && (S.shakeT || 0) > 0) {
        S.shakeT -= dt;
        const m = S.shakeT * 0.32;
        camera.position.x += (Math.random() - 0.5) * m;
        camera.position.y += (Math.random() - 0.5) * m;
      }
      S.car.group.visible = S.cam !== 1;
      speedo(kmh, fwd, keys.up, dt);
      if ((keysT += dt) > 20 && !document.body.classList.contains('keysgone')) document.body.classList.add('keysgone');
      if (frame % 3 === 0 && cfg.minimap) miniMap();
      ui.tick(dt, { kmh, rpm: eng.rpm, gear: eng.gear, gas: !!keys.up && !S.cruise, auto: eng.auto, keys, job: !!(S.job || S.drive) });
    }
    if (frame % 15 === 0) {
      const bearing = ((Math.atan2(Math.sin(S.h), -Math.cos(S.h)) * 180) / Math.PI + 360) % 360;
      $('#compass').textContent = t('dir' + (Math.round(bearing / 45) % 8));
      const sn = onRoad(S.world.roads, S.x, S.z, 3)?.name || '';
      $('#streetName').textContent = sn; $('#street').classList.toggle('none', !sn);
    }
  } else {
    // Opening showroom reveal: slowly orbit the gleaming classic Mercedes-Benz on the lit night street
    S.car.group.visible = true;
    S.car.group.position.set(S.x, 0.155, S.z);
    S.car.group.rotation.set(0, S.h, 0);
    S.tilt.position.y = 0;
    S.tilt.rotation.set(0, 0, 0);
    S.lamp.intensity = lampsNight > 0.25 ? 155 : 0;
    S.car.headMat.emissiveIntensity = 0.65 + lampsNight * 3.2;
    if (S.car.amberMat) S.car.amberMat.emissiveIntensity = 0.55 + lampsNight * 1.5;
    S.car.brakeMat.emissiveIntensity = 0.45 + lampsNight * 1.1;
    S.orbit = (S.orbit || 0.65) + dt * 0.28;
    const rad = 6.2 + Math.sin(S.orbit * 0.5) * 0.8;
    const elev = 1.9 + Math.sin(S.orbit * 0.7) * 0.35;
    camera.fov = 52;
    camera.updateProjectionMatrix();
    let x = S.x + Math.sin(S.h + S.orbit) * rad, z = S.z + Math.cos(S.h + S.orbit) * rad;
    if (isCoarse()) {
      const clear = clearDistance(S.x, S.z, x, z);
      if (clear < 1) { x = S.x + (x - S.x) * clear * .76; z = S.z + (z - S.z) * clear * .76; }
    }
    camera.position.set(x, elev, z);
    camera.lookAt(S.x, 0.85, S.z);
    intro = 1;
    $('#skip').hidden = true;
  }
  cockpit.visible = S.playing && travel.mode === 'drive' && S.cam === 1;
  rim.rotation.z = S.steer * 1.6;
  cockpit.position.y = .31 - .53 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  frame++;
  for (const s of puffs) if (s.visible && !S.paused) {
    const u = s.userData;
    u.life -= dt * 0.9;
    if (u.life <= 0) { s.visible = false; continue; }
    s.position.x += u.vx * dt; s.position.z += u.vz * dt; s.position.y += dt * 0.8;
    s.scale.setScalar(u.size + (1 - u.life) * 3);
    s.material.opacity = u.life * 0.5;
  }
  const dtw = S.paused ? 0 : dt;
  // Animate distant aircraft/drone nav strobe crossing the sky
  if (planeState && !S.paused) {
    planeState.t += dt;
    const p = planeState.t / planeState.dur;
    if (p >= 1) { planeState = null; skyPlane.visible = false; }
    else {
      const span = planeState.kind === 'drone' ? 750 : 1200;
      skyPlane.position.set(S.x + (p - 0.5) * span * planeState.dir, planeState.alt, S.z + planeState.zOff);
      const blink = Math.sin(now / 140) > 0.5;
      planeWhite.visible = blink;
    }
  }
  const [ox, oy, oz] = sunAt;
  S.sun.position.set(S.x + ox, oy, S.z + oz);
  S.sun.target.position.set(S.x, 0, S.z);
  S.world.update(dtw, camera.position, quality.tier);
  sky.update(performance.now() / 1000, camera.position);
  if (composer && quality.level) composer.render(); else renderer.render(scene, camera);
  if (capture) {
    capture = false;
    renderer.domElement.toBlob(blob => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob); link.download = 'Mishwar.png'; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 3000);
    });
  }
}
requestAnimationFrame(tick);
window.__game = { travel, cfg, ui, settings, eng, start: begin, state: () => S, step: (ms) => tick(last + ms), actions, keys, sound: real, quality, startDrive, goToPlace, pickArrival, spots, wallHits, PLACES, camera, renderer };
window.__boot = Math.round(performance.now());
