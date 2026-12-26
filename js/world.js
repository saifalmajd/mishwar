import * as THREE from 'three';
import { harbour } from './neighbourhood.js';
import { buildLandmark } from './landmarks.js?v=graphics-1';

// ---- optional pieces: if one of them fails to load or run, the city still builds ----
const optional = async (path) => { try { return await import(path); } catch (e) { console.warn(path, e); return null; } };
const tryRun = (fn, fallback) => { try { return fn(); } catch (e) { console.warn(e); return fallback; } };

const GROUND = 0xd6c298;
const SAND = 0xe9d8ab;
// radius around each place that blocks the car
const RADIUS = { omari_mosque: 22, katib_mosque: 12, sayyid_hashim: 20, gaza_port: 0, fish_market: 0, garden_gate: 0, qasr_basha: 20, porphyrius: 16, holy_family: 14, palestine_square: 10, unknown_soldier: 6, hammam_samra: 12, souq_zawiya: 6, qissariya: 12, rashid_arch: 5, fishing_pier: 0 };
const CELL = 24;
const key = (i, j) => i + ',' + j;

export class Walls {
  grid = new Map();
  add(ax, az, bx, bz) {
    const s = [ax, az, bx, bz];
    for (let i = Math.floor(Math.min(ax, bx) / CELL); i <= Math.floor(Math.max(ax, bx) / CELL); i++)
      for (let j = Math.floor(Math.min(az, bz) / CELL); j <= Math.floor(Math.max(az, bz) / CELL); j++) {
        const k = key(i, j);
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(s);
      }
  }
  near(x, z) {
    const out = [], i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL);
    const span = 1;
    for (let i = i0 - span; i <= i0 + span; i++) for (let j = j0 - span; j <= j0 + span; j++) out.push(...(this.grid.get(key(i, j)) || []));
    return out;
  }
  push(p, r) {
    let hit = null;
    for (const [ax, az, bx, bz] of this.near(p.x, p.z)) {
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1)));
      const ox = p.x - ax - dx * t, oz = p.z - az - dz * t, d = Math.hypot(ox, oz);
      if (d >= r || d === 0) continue;
      p.x += (ox / d) * (r - d);
      p.z += (oz / d) * (r - d);
      hit = { x: ox / d, z: oz / d };
    }
    return hit;
  }
}

const pairs = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };

// flat triangle soup that becomes one mesh. uv is either given or taken from the world position
class Soup {
  pos = []; col = []; uv = []; scale = 0;
  constructor(scale = 0) { this.scale = scale; }
  tri(a, b, c, color, ua, ub, uc) {
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col.push(color.r, color.g, color.b);
    if (ua) this.uv.push(...ua, ...ub, ...uc);
    else { const s = this.scale || 1; this.uv.push(a[0] / s, a[2] / s, b[0] / s, b[2] / s, c[0] / s, c[2] / s); }
  }
  get empty() { return !this.pos.length; }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }
}

function ribbon(soup, pts, width, y, color) {
  const h = width / 2;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, b = ((k + 1) / 8) * Math.PI * 2;
      soup.tri([x, y, z], [x + Math.cos(b) * h, y, z + Math.sin(b) * h], [x + Math.cos(a) * h, y, z + Math.sin(a) * h], color);
    }
    if (i === pts.length - 1) break;
    const [u, v] = pts[i + 1], L = Math.hypot(u - x, v - z) || 1, nx = (-(v - z) / L) * h, nz = ((u - x) / L) * h;
    soup.tri([x + nx, y, z + nz], [u + nx, y, v + nz], [u - nx, y, v - nz], color);
    soup.tri([x + nx, y, z + nz], [u - nx, y, v - nz], [x - nx, y, z - nz], color);
  }
}

function quad(soup, a, b, c, d, color) { soup.tri(a, b, c, color); soup.tri(a, c, d, color); }

function polygon(soup, pts, y, color) {
  const v = pts.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) {
    const P = [pts[a], pts[b], pts[c]];
    const up = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]) < 0;
    if (!up) [P[1], P[2]] = [P[2], P[1]];
    soup.tri([P[0][0], y, P[0][1]], [P[1][0], y, P[1][1]], [P[2][0], y, P[2][1]], color);
  }
}

function inside(p, x, z) {
  let odd = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd;
  }
  return odd;
}

/* ---------- textures: flat fills and speckle only ---------- */
function canvasTex(size, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function speckle(g, size, base, spread, count, r = rng(5), dot = 1.6) {
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < count; i++) {
    const v = Math.floor(128 + (r() - 0.5) * spread);
    g.fillStyle = `rgba(${v},${v},${v},${0.1 + r() * 0.25})`;
    g.fillRect(r() * size, r() * size, 0.8 + r() * dot, 0.8 + r() * dot);
  }
}
const asphaltTex = () => canvasTex(512, (g, s) => {
  const r = rng(11);
  speckle(g, s, '#505051', 144, 26000, r, 1.2);
  // broad tonal drift, then repair patches (flat rectangles, slightly different age/colour)
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,20,22,${0.06 + r() * 0.1})`; g.fillRect(r() * s, r() * s, 20 + r() * 90, 6 + r() * 40); }
  for (let i = 0; i < 6; i++) {
    const x = r() * s, y = r() * s, w = 30 + r() * 90, h = 18 + r() * 60, v = r() < 0.5 ? 56 : 78;
    g.fillStyle = `rgba(${v},${v},${v + 3},${0.28 + r() * 0.2})`; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(31,30,29,.26)'; g.lineWidth = 1; g.strokeRect(x, y, w, h);
    for (let k = 0; k < 160; k++) { const q = 70 + r() * 60; g.fillStyle = `rgba(${q},${q},${q},.35)`; g.fillRect(x + r() * w, y + r() * h, 1.4, 1.4); }
  }
  // oil stains, rubber streaks, potholes
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(12,12,14,${0.16 + r() * 0.16})`; g.beginPath(); g.ellipse(r() * s, r() * s, 6 + r() * 14, 4 + r() * 8, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(18,18,20,.5)'; g.fillRect(r() * s, r() * s, 60 + r() * 120, 2 + r() * 3); }
  for (let i = 0; i < 4; i++) { const x = r() * s, y = r() * s; g.fillStyle = 'rgba(29,28,28,.52)'; g.beginPath(); g.ellipse(x, y, 5 + r() * 7, 4 + r() * 5, r() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(75,71,66,.44)'; g.beginPath(); g.ellipse(x - 1, y - 1, 3 + r() * 3, 2 + r() * 3, 0, 0, 7); g.fill(); }
  // cracks: fine tar lines with branches, plus a few alligator networks
  const crack = (x, y, n, a, w) => { g.beginPath(); g.moveTo(x, y); for (let k = 0; k < n; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * (6 + r() * 14); y += Math.sin(a) * (6 + r() * 14); g.lineTo(x, y); if (r() < 0.18) crack(x, y, 3, a + (r() - 0.5) * 2.4, w * 0.7); g.moveTo(x, y); } g.lineWidth = w; g.stroke(); };
  g.strokeStyle = 'rgba(27,25,24,.55)';
  for (let i = 0; i < 16; i++) crack(r() * s, r() * s, 6, r() * 6.28, 1 + r());
  g.strokeStyle = 'rgba(120,118,112,.22)';
  for (let i = 0; i < 8; i++) crack(r() * s, r() * s, 5, r() * 6.28, 0.8);
  for (let i = 0; i < 3; i++) { const cx = r() * s, cy = r() * s; g.strokeStyle = 'rgba(27,25,24,.34)'; for (let k = 0; k < 7; k++) { const a = r() * 6.28, d = r() * 26; g.beginPath(); g.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); g.lineTo(cx + Math.cos(a + 1) * (d + 9), cy + Math.sin(a + 1) * (d + 9)); g.lineWidth = 1; g.stroke(); } }
});
const pavingTex = () => canvasTex(256, (g, s) => {
  const r = rng(23);
  g.fillStyle = '#76726b';
  g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 32) for (let x = 0; x < s; x += 32) {
    const k = ((x + y) / 32) & 1, v = (k ? 138 : 158) + Math.floor(r() * 36);
    g.fillStyle = `rgb(${v},${v - 4},${v - 14})`;
    g.fillRect(x + 1.5, y + 1.5, 29, 29);
    // The bevel is baked into the pavement texture, not extra geometry.
    g.fillStyle = 'rgba(255,242,210,.17)';
    g.fillRect(x + 2, y + 2, 27, 1);
    g.fillRect(x + 2, y + 3, 1, 26);
    g.fillStyle = 'rgba(49,45,40,.21)';
    g.fillRect(x + 2, y + 29, 28, 1);
    g.fillRect(x + 29, y + 3, 1, 26);
    if (r() < 0.12) { g.fillStyle = 'rgba(60,56,50,.35)'; g.fillRect(x + 1.5 + r() * 14, y + 1.5 + r() * 14, 8 + r() * 14, 5 + r() * 12); }
    if (r() < 0.1) { g.strokeStyle = 'rgba(50,48,44,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + r() * 32, y + r() * 32); g.lineTo(x + r() * 32, y + r() * 32); g.stroke(); }
  }
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(190,170,130,${0.1 + r() * 0.15})`; g.fillRect(r() * s, r() * s, 14 + r() * 40, 3 + r() * 8); } // blown dust
  speckle(g, s, 'rgba(0,0,0,0)', 120, 5000, r);
});
const sandTex = () => canvasTex(512, (g, s) => {
  const r = rng(31);
  speckle(g, s, '#d6c298', 150, 30000, r, 2.2);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(150,120,70,${0.05 + r() * 0.08})`; g.fillRect(r() * s, r() * s, 10 + r() * 50, 4 + r() * 18); }
});
const groundTex = () => canvasTex(512, (g, s) => {
  const r = rng(53);
  speckle(g, s, '#b3a994', 150, 34000, r, 2.4);
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,105,80' : '90,90,88'},${0.05 + r() * 0.09})`; g.fillRect(r() * s, r() * s, 14 + r() * 80, 6 + r() * 30); }
  for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(60,58,54,.35)'; g.lineWidth = 1; g.beginPath(); let x = r() * s, y = r() * s; g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(95,115,60,${0.1 + r() * 0.12})`; g.fillRect(r() * s, r() * s, 2 + r() * 6, 2 + r() * 5); }
});
const roofTex = () => canvasTex(256, (g, s) => {
  const r = rng(41);
  speckle(g, s, '#aaa59b', 100, 9000, r);
  for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(80,80,80,${0.1 + r() * 0.12})`; g.fillRect(r() * s, r() * s, 14 + r() * 50, 10 + r() * 36); }
});
const grassTex = () => canvasTex(256, (g, s) => { const r = rng(7); speckle(g, s, '#6b8e48', 120, 9000, r); });


/* ---------- world-space macro detail: a big, neutral-grey (128 = no change) overlay that is multiplied over the tiled map.
   It breaks the visible repeat of the small tiles and adds drifted sand, gravel, weeds, tyre marks and litter. Flat fills only. ---------- */
function macroTex(kind) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), r = rng(kind === 'ground' ? 901 : 733);
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, S, S);
  const wrap = (fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.save(); g.translate(ox, oy); fn(); g.restore(); } };
  const blob = (x, y, rx, ry, rot, col, a) => wrap(() => { g.fillStyle = `rgba(${col},${a})`; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); });
  const rect = (x, y, w, h, col, a) => wrap(() => { g.fillStyle = `rgba(${col},${a})`; g.fillRect(x, y, w, h); });
  const poly = (pts, col, w, a) => wrap(() => { g.strokeStyle = `rgba(${col},${a})`; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); });
  if (kind === 'ground') {
    for (let i = 0; i < 70; i++) { const x = r() * S, y = r() * S, rx = 50 + r() * 130, ry = 10 + r() * 34, rot = 0.45 + (r() - 0.5) * 0.5; for (let k = 0; k < 3; k++) blob(x + k * 3, y - k * 2, rx * (1 - k * 0.22), ry * (1 - k * 0.2), rot, k % 2 ? '168,156,130' : '150,140,116', 0.16); } // drifted sand with stepped edges
    for (let i = 0; i < 45; i++) blob(r() * S, r() * S, 25 + r() * 80, 14 + r() * 40, r() * 3, '100,94,84', 0.17); // dirt
    for (let i = 0; i < 34; i++) { const x = r() * S, y = r() * S, R0 = 14 + r() * 40; for (let k = 0; k < 260; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * R0, q = r() < 0.5 ? '176,174,170' : '86,84,80'; rect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + r() * 2.2, 1.5 + r() * 2, q, 0.55 + r() * 0.35); } } // gravel
    for (let i = 0; i < 60; i++) { const x = r() * S, y = r() * S, n = 6 + ((r() * 14) | 0); for (let k = 0; k < n; k++) { const a = -1.57 + (r() - 0.5) * 1.5, l = 4 + r() * 9, bx = x + (r() - 0.5) * 12, by = y + (r() - 0.5) * 6; poly([[bx, by], [bx + Math.cos(a) * l, by + Math.sin(a) * l]], r() < 0.7 ? '88,128,62' : '120,138,74', 1.6, 0.85); } blob(x, y, 8, 4, 0, '96,92,70', 0.18); } // weed clumps
    for (let i = 0; i < 16; i++) { let x = r() * S, y = r() * S, a = r() * 6.28; const L = 180 + r() * 260, pts1 = [], pts2 = []; for (let t = 0; t < L; t += 14) { a += (r() - 0.5) * 0.12; x += Math.cos(a) * 14; y += Math.sin(a) * 14; pts1.push([x, y]); pts2.push([x + Math.cos(a + 1.57) * 13, y + Math.sin(a + 1.57) * 13]); } poly(pts1, '84,80,74', 3, 0.5); poly(pts2, '84,80,74', 3, 0.5); } // tyre tracks
    for (let i = 0; i < 90; i++) rect(r() * S, r() * S, 2 + r() * 3, 2 + r() * 2, pick3(r, ['214,212,206', '86,108,176', '182,70,60', '200,170,60', '120,120,118']), 0.9); // litter
  } else {
    for (let i = 0; i < 60; i++) rect(r() * S, r() * S, 40 + r() * 160, 20 + r() * 90, r() < 0.5 ? '112,112,114' : '146,146,148', 0.2 + r() * 0.12); // repair patches
    for (let i = 0; i < 40; i++) blob(r() * S, r() * S, 30 + r() * 120, 8 + r() * 30, r() * 3.1, '96,96,98', 0.16); // wear and oil
    for (let i = 0; i < 26; i++) { let x = r() * S, y = r() * S, a = r() * 6.28; const pts = [[x, y]]; for (let k = 0; k < 14; k++) { a += (r() - 0.5) * 0.8; x += Math.cos(a) * (16 + r() * 30); y += Math.sin(a) * (16 + r() * 30); pts.push([x, y]); } poly(pts, '50,50,52', 1.8 + r() * 1.6, 0.6); } // long cracks
    for (let i = 0; i < 30; i++) { let x = r() * S, y = r() * S, a = r() * 6.28; const pts = [], L = 120 + r() * 200; for (let t = 0; t < L; t += 12) { a += (r() - 0.5) * 0.1; x += Math.cos(a) * 12; y += Math.sin(a) * 12; pts.push([x, y]); } poly(pts, '88,88,90', 4, 0.3); } // tyre wear
    for (let i = 0; i < 34; i++) { const x = r() * S, y = r() * S; for (let k = 0; k < 90; k++) rect(x + (r() - 0.5) * 60, y + (r() - 0.5) * 24, 1.6 + r() * 2, 1.6 + r() * 2, '170,158,132', 0.5); } // sand and dust drift
    for (let i = 0; i < 14; i++) blob(r() * S, r() * S, 6 + r() * 10, 4 + r() * 8, r() * 3, '44,44,46', 0.7); // potholes
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
const pick3 = (r, a) => a[Math.floor(r() * a.length)];
function addMacro(mat, tex, s1, s2, amp = 1) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.macroMap = { value: tex };
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 m1 = texture2D(macroMap, vMapUv * ${s1.toFixed(5)}).rgb, m2 = texture2D(macroMap, mat2(0.8, 0.6, -0.6, 0.8) * vMapUv * ${s2.toFixed(5)} + vec2(0.37, 0.61)).rgb;
        diffuseColor.rgb *= clamp(mix(vec3(1.0), m1 * 2.0, ${amp.toFixed(2)}) * mix(vec3(1.0), m2 * 2.0, ${(amp * 0.7).toFixed(2)}), 0.0, 2.0); }`);
    sh.fragmentShader = 'uniform sampler2D macroMap;\n' + sh.fragmentShader;
  };
  mat.customProgramCacheKey = () => 'macro' + s1 + s2;
}

// tileable height field turned into a normal map (sum of sine waves, so it tiles)
function waterNormal() {
  const N = 256, h = new Float32Array(N * N), r = rng(77);
  const waves = Array.from({ length: 14 }, () => ({ kx: Math.floor(r() * 9) - 4, ky: Math.floor(r() * 9) - 4, a: 0.3 + r(), p: r() * 6.28 })).filter((w) => w.kx || w.ky);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (const w of waves) v += w.a * Math.sin(((w.kx * x + w.ky * y) / N) * 6.2832 + w.p);
    h[y * N + x] = v;
  }
  const img = new ImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const nx = -dx * 0.9, ny = -dy * 0.9, nz = 1, l = Math.hypot(nx, ny, nz), i = (y * N + x) * 4;
    img.data.set([(nx / l) * 127 + 128, (ny / l) * 127 + 128, (nz / l) * 127 + 128, 255], i);
  }
  const c = document.createElement('canvas');
  c.width = c.height = N;
  c.getContext('2d').putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const foamTex = () => canvasTex(256, (g, s) => {
  const r = rng(99);
  g.clearRect(0, 0, s, s);
  for (let i = 0; i < 520; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`; g.beginPath(); g.ellipse(r() * s, r() * s, 3 + r() * 14, 1.5 + r() * 5, r() * 3, 0, 7); g.fill(); }
});

// a palm frond: a long curved leaf, wider in the middle
function frond(len, width, droop) {
  const seg = 7, pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, w = Math.sin(Math.PI * Math.min(1, t * 1.05)) * width + 0.02;
    const x = t * len, y = Math.sin(t * 1.6) * len * 0.22 - t * t * droop * len;
    pos.push(x, y, -w / 2, x, y, w / 2);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function mergeGeos(list) {
  const pos = [], nor = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

// WebP exports of facades.js. Defer light masks until the first dusk.
async function loadWalls() {
  const loader=new THREE.TextureLoader();
  const texture=async file=>{
    const t=await loader.loadAsync('data/facades/'+file+'.webp');
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace;
    t.anisotropy=8;
    return t;
  };
  try {
    return await Promise.all(Array.from({length:10},async (_,i)=>({
      map:await texture(i),loadLights:()=>texture(i+'-light')
    })));
  } catch {
    return (await import('./facades.js')).makeFacades(THREE);
  }
}

export async function buildWorld(data, opts = {}) {
  const group = new THREE.Group(), walls = new Walls();
  const [facades, sMod, pMod] = await Promise.all([loadWalls(), optional('./signs.js'), optional('./places.js')]);
  const signs = (sMod && tryRun(() => sMod.makeSigns(THREE), null)) || [];
  const C = (h) => new THREE.Color(h);
  const [hw, hh] = data.half;
  let seed = 3;
  const rw = rng(4242); // separate stream for the new detail, keeps the old layout stable
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lit = (o) => new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...o });
  const night = []; // materials that glow after dark

  /* ground */
  const gt = groundTex();
  gt.repeat.set((hw * 2 + 3000) / 12, (hh * 2 + 3000) / 12);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 + 3000, hh * 2 + 3000), lit({ map: gt, color: 0xffffff }));
  addMacro(ground.material, macroTex('ground'), 0.11, 0.043, 1.0);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  /* sea, beach and foam */
  const seaS = new Soup(17), sea2S = new Soup(7), beachS = new Soup(10), foamS = new Soup(), parkS = new Soup(8), wetS = new Soup(10);
  const rocks = [], wood = [];
  const seaCol = C(0xffffff), sandCol = C(0xffffff);
  for (const s of data.sea) { polygon(seaS, pairs(s), 0.03, seaCol); polygon(sea2S, pairs(s), 0.03, seaCol); }
  for (const line of data.coast) {
    const p = pairs(line);
    let along = 0;
    for (let i = 0; i + 1 < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az) || 1;
      walls.add(ax, az, bx, bz);
      const rx = -(bz - az) / L, rz = (bx - ax) / L; // water side
      const q = (d, y) => [ax + rx * d, y, az + rz * d], r2 = (d, y) => [bx + rx * d, y, bz + rz * d];
      if(i){
        const [px,pz]=p[i-1], length=Math.hypot(ax-px,az-pz)||1;
        beachS.tri(q(0,.025),q(-22,.025),[ax+22*(az-pz)/length,.025,az-22*(ax-px)/length],sandCol);
      }
      beachS.tri(q(0, 0.025), r2(0, 0.025), r2(-22, 0.025), sandCol);
      beachS.tri(q(0, 0.025), r2(-22, 0.025), q(-22, 0.025), sandCol);
      const u0 = along / 30, u1 = (along + L) / 30;
      const wet = C(0xc2b185);
      wetS.tri(q(-4.5, 0.032), r2(-4.5, 0.032), r2(0, 0.032), wet); wetS.tri(q(-4.5, 0.032), r2(0, 0.032), q(0, 0.032), wet);
      if (L > 4) {
        if (rw() < 0.16) rocks.push([ax + (bx - ax) * rw() + rx * (-3 - rw() * 10), az + (bz - az) * rw() + rz * (-3 - rw() * 10), rw(), 0.5 + rw() * 0.9]);
        if (rw() < 0.12) { const t = rw(); wood.push([ax + (bx - ax) * t + rx * (-2 - rw() * 8), az + (bz - az) * t + rz * (-2 - rw() * 8), rw() * 6.28, 1.2 + rw() * 2.5]); }
      }
      foamS.tri(q(-2, 0.05), r2(-2, 0.05), r2(9, 0.05), sandCol, [u0, 0], [u1, 0], [u1, 1]);
      foamS.tri(q(-2, 0.05), r2(9, 0.05), q(9, 0.05), sandCol, [u0, 0], [u1, 1], [u0, 1]);
      along += L;
    }
  }
  for (const w of data.water) { const p = pairs(w).slice(0, -1); polygon(seaS, p, 0.07, seaCol); p.forEach((a, i) => walls.add(...a, ...p[(i + 1) % p.length])); }
  for (const k of data.parks) polygon(parkS, pairs(k), 0.06, sandCol);
  const wn = waterNormal();
  wn.repeat.set(1, 1);
  const wn2 = wn.clone();
  wn2.needsUpdate = true;
  const sea = seaS.mesh(new THREE.MeshPhysicalMaterial({ color: 0x116478, roughness: 0.19, metalness: 0.0, normalMap: wn, normalScale: new THREE.Vector2(0.23, 0.23), clearcoat: 0.5, clearcoatRoughness: 0.10, envMapIntensity: 1.16 }));
  // Combine two rotated ripple scales before specular lighting.
  sea.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
      THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;',`
        vec2 uv=mat2(.78,.63,-.63,.78)*vNormalMapUv;
        vec2 bend=texture2D(normalMap,uv*.14).xy-.5;
        mapN.xy=texture2D(normalMap,vNormalMapUv+bend*.8).xy*2.-1.;
        mapN.xy+=.8*(texture2D(normalMap,uv*2.71+bend).xy*2.-1.);
        mapN.xy+=.62*(texture2D(normalMap,uv*6.13).xy*2.-1.);
        mapN.xy*=normalScale*vec2(.65,1.);
      `));
  };
  group.add(sea);
  const sea2 = sea2S.mesh(new THREE.MeshStandardMaterial({ color: 0x7fd0e6, roughness: 0.25, normalMap: wn2, normalScale: new THREE.Vector2(0.22, 0.22), transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  sea2.position.y = 0.012;
  group.add(sea2);
  const beach = beachS.mesh(lit({ side:THREE.DoubleSide, map: sandTex(), color: SAND }));
  beach.receiveShadow = true;
  beach.material.map.repeat.set(1, 1);
  group.add(beach);
  const wetM = wetS.mesh(lit({ side:THREE.DoubleSide, color: 0xffffff, vertexColors: true, roughness: 0.6 }));
  wetM.receiveShadow = true; group.add(wetM);
  const foamTexture = foamTex();
  const foam = foamS.mesh(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: foamTexture, transparent: true, opacity: 0.85, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -3 }));
  group.add(foam);
  const park = parkS.mesh(lit({ map: grassTex(), color: 0xffffff }));
  park.receiveShadow = true;
  group.add(park);

  await opts.progress?.(32);
  /* roads */
  const roads = data.roads.map(([w, n, one, f]) => ({ w, name: data.names[n], one, pts: pairs(f) }));
  // spatial index of road segments: same answers as onRoad() but without scanning every road per query
  const RCELL = 40, rgrid = new Map();
  for (const r of roads) for (let i = 0; i + 1 < r.pts.length; i++) {
    const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], h = r.w / 2 + 4.1, seg = { ax, az, bx, bz, w: r.w, r };
    for (let ix = Math.floor((Math.min(ax, bx) - h) / RCELL); ix <= Math.floor((Math.max(ax, bx) + h) / RCELL); ix++)
      for (let iz = Math.floor((Math.min(az, bz) - h) / RCELL); iz <= Math.floor((Math.max(az, bz) + h) / RCELL); iz++) {
        const k = key(ix, iz);
        if (!rgrid.has(k)) rgrid.set(k, []);
        rgrid.get(k).push(seg);
      }
  }
  const onRoadQ = (rs, x, z, extra = 0) => {
    if (extra > 4) return onRoad(rs, x, z, extra);
    const c = rgrid.get(key(Math.floor(x / RCELL), Math.floor(z / RCELL)));
    if (!c) return null;
    for (const s of c) {
      const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - s.ax - dx * t, z - s.az - dz * t) < s.w / 2 + extra) return s.r;
    }
    return null;
  };
  const walkS = new Soup(4), gutterS = new Soup(), roadS = new Soup(7), paintS = new Soup(), kerbS = new Soup();
  const white = C(0xffffff), gutter = C(0x3a3733), paint = C(0xe9e6da), amber = C(0xe9c24a), kerbC = C(0xb4aea2);
  for (const r of roads) ribbon(walkS, r.pts, r.w + 3.8, 0.1, white);
  for (const r of roads) ribbon(kerbS, r.pts, r.w + 1.25, 0.112, kerbC);
  for (const r of roads) ribbon(gutterS, r.pts, r.w + 0.7, 0.125, gutter);
  for (const r of roads) ribbon(roadS, r.pts, r.w, 0.14 + r.w * 0.001, white);
  const dash = (x, z, dx, dz, len, w, color) => {
    const y = 0.185, nx = -dz * w, nz = dx * w, ex = dx * len, ez = dz * len;
    // worn paint: each stripe is a little darker/dustier, some are half gone
    const f = 0.62 + rw() * 0.38, wc = color.clone().multiplyScalar(f), l2 = rw() < 0.18 ? 0.55 + rw() * 0.3 : 1, e2x = ex * l2, e2z = ez * l2;
    quad(paintS, [x + nx, y, z + nz], [x + e2x + nx, y, z + e2z + nz], [x + e2x - nx, y, z + e2z - nz], [x - nx, y, z - nz], wc);
  };
  const degree = new Map(), nodeKey = ([x, z]) => Math.round(x / 2) + ',' + Math.round(z / 2);
  for (const r of roads) for (let i = 0; i < r.pts.length; i++) degree.set(nodeKey(r.pts[i]), (degree.get(nodeKey(r.pts[i])) || 0) + (i === 0 || i === r.pts.length - 1 ? 1 : 2));
  for (const r of roads) {
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [x, z] = r.pts[i], [u, v] = r.pts[i + 1], L = Math.hypot(u - x, v - z), dx = (u - x) / L, dz = (v - z) / L;
      if (r.w >= 7) for (let s = 6 + r.w / 2; s + 4 < L - r.w / 2 - 6; s += 9) dash(x + dx * s, z + dz * s, dx, dz, 3, 0.1, r.w >= 10 ? amber : paint);
      // zebra crossings next to junctions
      for (const [end, nodeAt, ex, ez, sx, sz] of [[0, r.pts[i], dx, dz, x, z], [1, r.pts[i + 1], -dx, -dz, u, v]]) {
        if ((degree.get(nodeKey(nodeAt)) || 0) < 3 || r.w < 7 || L < r.w + 22) continue;
        const d = r.w / 2 + 4.5, cx = sx + ex * d, cz = sz + ez * d;
        for (let k = -r.w / 2 + 0.9; k < r.w / 2 - 0.5; k += 1.15) dash(cx - ez * k - ex * 1.6, cz + ex * k - ez * 1.6, ex, ez, 3.2, 0.24, paint);
      }
    }
  }
  const asphaltMap = asphaltTex(), paverMap = pavingTex();
  const walkM = walkS.mesh(lit({ map: paverMap, roughness: 0.9 })), kerbM = kerbS.mesh(lit({ color: 0xffffff, vertexColors: true })), gutterM = gutterS.mesh(lit({ color: 0xffffff, vertexColors: true })), roadM = roadS.mesh(lit({ map: asphaltMap, roughness: 0.82 })), paintM = paintS.mesh(lit({ roughness: 0.6, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  for (const m of [walkM, kerbM, gutterM, roadM, paintM]) { m.receiveShadow = true; group.add(m); }
  roadM.material.vertexColors = false; walkM.material.vertexColors = false;
  addMacro(roadM.material, macroTex('road'), 0.11, 0.043, 0.82);
  addMacro(beach.material, macroTex('ground'), 0.09, 0.037, 0.9);

  /* buildings */
  const wallMats = [];
  const fallbackFacade = canvasTex(256, (g, s) => {
    g.fillStyle = '#d9c9a8'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = '#3d4c59'; g.fillRect(i * 128 + 36, j * 128 + 30, 56, 70); }
  });
  const sets = facades && facades.length ? facades : [{ map: fallbackFacade, emissiveMap: null }];
  sets.forEach((f) => {
    const m = lit({ map: f.map, color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, vertexColors: true });
    m.bumpMap = f.map; m.bumpScale = 0.32; m.envMapIntensity = 0.48;
    // Baked-height grounding along the pavement, with no extra texture or pass.
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= mix(0.76, 1.0, smoothstep(0.0, 0.38, vMapUv.y));`);
    };
    m.customProgramCacheKey = () => 'facade-foot-1';
    if(f.loadLights) {
      m.emissive.set(0xffdfae);m.emissiveIntensity=0;
      // A black placeholder preserves the shader variant while masks stream.
      m.emissiveMap=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);
      m.emissiveMap.needsUpdate=true;
      night.push(m);
    }
    if (f.emissiveMap) { m.emissiveMap = f.emissiveMap; m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 0; night.push(m); }
    wallMats.push(m);
  });
  const roofMat = lit({ map: roofTex(), color: 0xffffff, vertexColors: true });
  const NS = sets.length;
  const wallPick = (h, a, old) => {
    if (NS < 10) return NS === 1 ? 0 : Math.floor(rnd() * NS);
    const w = (list) => { let r = rnd() * list.reduce((s, x) => s + x[1], 0); for (const [i, k] of list) { r -= k; if (r <= 0) return i; } return list[0][0]; };
    if (old < 380) return w([[3, 6], [8, 2], [7, 2], [1, 1]]);
    if (h < 8.5) return w([[1, 3.5], [7, 2], [0, 1.5], [6, 1.5], [4, 1], [9, 1], [8, 0.5]]);
    if (a > 900) return w([[5, 5], [9, 2.5], [2, 2], [0, 1]]);
    return w([[0, 2.2], [2, 1.4], [6, 1.4], [5, 1], [8, 1], [9, 1.2], [4, 0.7], [1, 0.4], [7, 0.4]]);
  };
  const omari = data.marks.omari_mosque || [0, 0];
  const chunks = new Map();
  const binfo = []; // every building: footprint, roof height, centre, area, wall style
  const awnings = [], tanks = [], solar = [], signList = [], boxesTop = [], dishes = [], masts = [], rebar = [];
  const SHOP = [0xc8452f, 0x1f6f78, 0xe0a526, 0x3b6ea5, 0x4c7a3f, 0xf0ead8];
  const tints = [0xffffff, 0xf6efe2, 0xece6d8, 0xfff6e4, 0xf1ead9, 0xe6ded0].map(C);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Ensure no building sits on or blocks the road asphalt:
  // skip buildings crossing a road centerline, and push encroaching vertices cleanly outside the kerb.
  const segCross = (ax, az, bx, bz, cx, cz, dx, dz) => {
    const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-8) return false;
    const t = ((cx - ax) * sz - (cz - az) * sx) / den, u = ((cx - ax) * rz - (cz - az) * rx) / den;
    return t > 0 && t < 1 && u > 0 && u < 1;
  };
  const clearBuilding = (raw) => {
    const pts = raw.map(([x, z]) => [x, z]);
    let cx = 0, cz = 0;
    for (const [x, z] of pts) { cx += x; cz += z; }
    cx /= pts.length; cz /= pts.length;
    // Check if building crosses any road centerline or its center lies inside asphalt
    if (onRoadQ(roads, cx, cz, 0.2)) return null;
    for (let i = 0; i < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
      const cellList = rgrid.get(key(Math.floor(ax / RCELL), Math.floor(az / RCELL)));
      if (cellList) for (const s of cellList) {
        if (segCross(ax, az, bx, bz, s.ax, s.az, s.bx, s.bz)) return null;
      }
    }
    // Push any vertex that encroaches into the road asphalt + small kerb margin outward
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < pts.length; i++) {
        let [px, pz] = pts[i];
        const cellList = rgrid.get(key(Math.floor(px / RCELL), Math.floor(pz / RCELL)));
        if (!cellList) continue;
        for (const s of cellList) {
          const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((px - s.ax) * dx + (pz - s.az) * dz) / l2));
          const ox = px - s.ax - dx * t, oz = pz - s.az - dz * t, d = Math.hypot(ox, oz);
          const minD = s.w / 2 + 1.35;
          if (d < minD && d > 1e-4) {
            const nx = ox / d, nz = oz / d;
            // Push vertex outward away from the road
            px += nx * (minD - d);
            pz += nz * (minD - d);
          }
        }
        pts[i][0] = px; pts[i][1] = pz;
      }
    }
    // Verify remaining polygon area isn't collapsed
    let ar = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      ar += a[0] * b[1] - b[0] * a[1];
    }
    if (Math.abs(ar) / 2 < 12) return null;
    return pts;
  };
  for (const [h, f] of data.b) {
    const p = clearBuilding(pairs(f));
    if (!p) continue;
    const id = key(Math.floor(p[0][0] / 240), Math.floor(p[0][1] / 240));
    if (!chunks.has(id)) chunks.set(id, { walls: Array.from({ length: NS }, () => new Soup()), roof: new Soup(6) });
    const ch = chunks.get(id);
    let cx = 0, cz = 0, ar = 0;
    for (let i = 0; i < p.length; i++) { const [a, b] = [p[i], p[(i + 1) % p.length]]; cx += a[0]; cz += a[1]; ar += a[0] * b[1] - b[0] * a[1]; }
    cx /= p.length; cz /= p.length; ar = Math.abs(ar) / 2;
    const style = wallPick(h, ar, Math.hypot(cx - omari[0], cz - omari[1]));
    const side = ch.walls[style], tint = tints[(rnd() * tints.length) | 0].clone().multiplyScalar(0.92 + rnd() * 0.14);
    const roofC = C(0xffffff).multiplyScalar(0.8 + rnd() * 0.25);
    // which way is out? test a point just beside the first long edge
    let out = 1;
    for (let i = 0; i < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az);
      if (L < 2) continue;
      const nx = (bz - az) / L, nz = -(bx - ax) / L;
      out = inside(p, (ax + bx) / 2 + nx * 0.3, (az + bz) / 2 + nz * 0.3) ? -1 : 1;
      break;
    }
    const floors = Math.max(1, Math.round(h / 3.2)), hh2 = floors * 3.2, v = floors / 2;
    let u = 0;
    for (let i = 0; i < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az);
      const u2 = u + Math.max(0.5, Math.round(L / 4) / 2);
      side.tri([ax, 0, az], [bx, 0, bz], [bx, hh2, bz], tint, [u, 0], [u2, 0], [u2, v]);
      side.tri([ax, 0, az], [bx, hh2, bz], [ax, hh2, az], tint, [u, 0], [u2, v], [u, v]);
      u = u2;
      walls.add(ax, az, bx, bz);
      if (L < 1.5) continue;
      const nx = ((bz - az) / L) * out, nz = (-(bx - ax) / L) * out, mx = (ax + bx) / 2, mz = (az + bz) / 2;
      // parapet: a low lip around the roof, outer face and top
      const pe = 0.95, pt = 0.22, gx = -nx * pt, gz = -nz * pt;
      const lu = L / 6, lv = pe / 6;
      ch.roof.tri([ax, hh2, az], [bx, hh2, bz], [bx, hh2 + pe, bz], roofC, [0, 0], [lu, 0], [lu, lv]); ch.roof.tri([ax, hh2, az], [bx, hh2 + pe, bz], [ax, hh2 + pe, az], roofC, [0, 0], [lu, lv], [0, lv]);
      quad(ch.roof, [ax, hh2 + pe, az], [bx, hh2 + pe, bz], [bx + gx, hh2 + pe, bz + gz], [ax + gx, hh2 + pe, az + gz], roofC);
      if (L > 5 && h > 5) {
        // ground floor: dark plinth, now and then a shop with an awning and a sign
        const base = C(0x6b6258), o = 0.05;
        const rr = rnd();
        const pu = L / 6;
        ch.roof.tri([ax + nx * o, 0, az + nz * o], [bx + nx * o, 0, bz + nz * o], [bx + nx * o, 1, bz + nz * o], base, [0, 0], [pu, 0], [pu, 0.17]);
        ch.roof.tri([ax + nx * o, 0, az + nz * o], [bx + nx * o, 1, bz + nz * o], [ax + nx * o, 1, az + nz * o], base, [0, 0], [pu, 0.17], [0, 0.17]);
        if (L > 7 && rr < 0.42) {
          const w = Math.min(L * 0.62, 7), yaw = Math.atan2(nx, nz);
          awnings.push([mx + nx * 0.75, mz + nz * 0.75, yaw, w, SHOP[(rnd() * SHOP.length) | 0]]);
          if (signs.length) signList.push([mx + nx * 0.12, mz + nz * 0.12, yaw, (rnd() * signs.length) | 0, Math.min(3.4, L * 0.5)]);
        }
      }
    }
    binfo.push({ p, h: hh2, cx, cz, ar, style, floors });
    polygon(ch.roof, p, hh2, roofC);
    // rooftop life: water tanks on stands, solar heaters, a stairwell box, dishes, masts and rebar
    if (hh2 < 38 && ar > 60) {
      const bx0 = Math.min(...p.map((q) => q[0])), bx1 = Math.max(...p.map((q) => q[0])), bz0 = Math.min(...p.map((q) => q[1])), bz1 = Math.max(...p.map((q) => q[1]));
      const spot = () => { for (let k = 0; k < 8; k++) { const x = bx0 + rw() * (bx1 - bx0), z = bz0 + rw() * (bz1 - bz0); if (inside(p, x, z) && inside(p, x + 1.4, z) && inside(p, x - 1.4, z) && inside(p, x, z + 1.4) && inside(p, x, z - 1.4)) return [x, z]; } return null; };
      for (let k = 0, n = 1 + (rw() < 0.55) + (rw() < 0.2); k < n; k++) { const s2 = spot(); if (s2) (rw() < 0.6 ? tanks : solar).push([s2[0], hh2 + 0.02, s2[1], rw()]); }
      if (ar > 100 && rw() < 0.42) { const s2 = spot(); if (s2) boxesTop.push([s2[0], hh2 + 0.02, s2[1], rw()]); }
      if (rw() < 0.38) { const s2 = spot(); if (s2) dishes.push([s2[0], hh2 + 0.02, s2[1], rw()]); }
      if (rw() < 0.26) { const s2 = spot(); if (s2) masts.push([s2[0], hh2 + 0.02, s2[1], rw()]); }
      if (rw() < 0.22) for (let k = 0; k < 2; k++) { const q = p[Math.floor(rw() * p.length)], d = Math.hypot(cx - q[0], cz - q[1]) || 1; rebar.push([q[0] + ((cx - q[0]) / d) * 0.35, hh2 + 0.02, q[1] + ((cz - q[1]) / d) * 0.35, rw()]); }
    }
  }
  for (const ch of chunks.values()) {
    ch.walls.forEach((s, i) => { if (!s.empty) { const m = s.mesh(wallMats[i]); m.castShadow = m.receiveShadow = true; group.add(m); } });
    const m = ch.roof.mesh(roofMat);
    m.userData.roof=true;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }

  await opts.progress?.(52);
  /* instanced detail */
  const dummy = new THREE.Object3D();
  const instanced = (geo, material, list, place, colorOf, shadow = true) => {
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, list.length));
    list.forEach((item, i) => {
      place(dummy, item);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (colorOf) m.setColorAt(i, C(colorOf(item)));
    });
    m.count = list.length;
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.computeBoundingSphere();
    group.add(m);
    return m;
  };
  const std = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.1, ...extra });
  instanced(new THREE.BoxGeometry(1, 0.14, 1.4).rotateX(0.28), std(0xffffff, { roughness: 0.9 }), awnings, (d, [x, z, r, w]) => { d.position.set(x, 3.05, z); d.rotation.set(0, r, 0); d.scale.set(w, 1, 1); }, (a) => a[4]);
  const TANKC = [0x1d2023, 0x1d2023, 0xe9e7e0, 0xe9e7e0, 0x2f6aa8, 0x7d8388, 0xb5532f];
  const steel = std(0x4a4d52, { roughness: 0.5, metalness: 0.5 });
  const leg = (x, z, h) => new THREE.BoxGeometry(0.07, h, 0.07).translate(x, h / 2, z);
  instanced(new THREE.CylinderGeometry(0.62, 0.62, 1.25, 14).translate(0, 0.9 + 0.62, 0), std(0xffffff, { roughness: 0.55 }), tanks, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, r * 6, 0); d.scale.set(0.8 + r * 0.5, 0.8 + r * 0.35, 0.8 + r * 0.5); }, (a) => TANKC[Math.floor(a[3] * 97) % TANKC.length]);
  instanced(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 10).translate(0, 0.9 + 1.33, 0), std(0xdad7cf, { roughness: 0.6 }), tanks, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, r * 6, 0); d.scale.set(0.8 + r * 0.5, 0.8 + r * 0.35, 0.8 + r * 0.5); }, null, false);
  instanced(mergeGeos([leg(0.45, 0.45, 0.9), leg(-0.45, 0.45, 0.9), leg(0.45, -0.45, 0.9), leg(-0.45, -0.45, 0.9), new THREE.BoxGeometry(1.0, 0.05, 0.05).translate(0, 0.35, 0.45), new THREE.BoxGeometry(1.0, 0.05, 0.05).translate(0, 0.35, -0.45), new THREE.BoxGeometry(1.3, 0.06, 1.3).translate(0, 0.9, 0)]), steel, tanks, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, r * 6, 0); d.scale.set(0.8 + r * 0.5, 0.8 + r * 0.35, 0.8 + r * 0.5); }, null, false);
  // solar water heater: a tilted collector on a frame with a white tank across the top
  const solarYaw = (r) => r * 6.28;
  instanced(new THREE.BoxGeometry(1.5, 0.07, 2.0).rotateX(-0.55).translate(0, 0.55, 0), std(0x24334f, { roughness: 0.25, metalness: 0.3 }), solar, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, solarYaw(r), 0); d.scale.set(1, 1, 1); }, null, false);
  instanced(new THREE.CylinderGeometry(0.2, 0.2, 1.45, 12).rotateZ(Math.PI / 2).translate(0, 1.17, -0.62), std(0xe8e6e0, { roughness: 0.5 }), solar, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, solarYaw(r), 0); d.scale.set(1, 1, 1); });
  instanced(mergeGeos([new THREE.BoxGeometry(0.06, 0.9, 0.06).translate(0.7, 0.45, -0.7), new THREE.BoxGeometry(0.06, 0.9, 0.06).translate(-0.7, 0.45, -0.7), new THREE.BoxGeometry(0.06, 0.2, 0.06).translate(0.7, 0.1, 0.8), new THREE.BoxGeometry(0.06, 0.2, 0.06).translate(-0.7, 0.1, 0.8)]), steel, solar, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, solarYaw(r), 0); d.scale.set(1, 1, 1); }, null, false);
  // stairwell box with a door and a thin slab roof
  instanced(new THREE.BoxGeometry(2.6, 2.5, 2.6).translate(0, 1.25, 0), std(0xc7bfae, { roughness: 0.95 }), boxesTop, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, r * 6.28, 0); d.scale.set(1, 1, 1); });
  instanced(new THREE.BoxGeometry(2.9, 0.14, 2.9).translate(0, 2.57, 0), std(0x8f8a80, { roughness: 0.95 }), boxesTop, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, r * 6.28, 0); d.scale.set(1, 1, 1); });
  instanced(new THREE.BoxGeometry(0.95, 1.9, 0.06).translate(0, 0.95, 1.31), std(0x5a4a3c, { roughness: 0.8 }), boxesTop, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, r * 6.28, 0); d.scale.set(1, 1, 1); }, null, false);
  // satellite dishes and TV masts
  instanced(mergeGeos([new THREE.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, 0.9).rotateX(-1.1).translate(0, 1.5, 0.1), new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6).translate(0, 0.75, 0)]), std(0xd9d9d6, { roughness: 0.5, side: THREE.DoubleSide }), dishes, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, r * 6.28, 0); d.scale.set(1, 1, 1); }, null, false);
  instanced(mergeGeos([new THREE.CylinderGeometry(0.025, 0.03, 4.2, 5).translate(0, 2.1, 0), ...[3.2, 3.7, 4.1].map((h, k) => new THREE.BoxGeometry(1.5 - k * 0.35, 0.025, 0.025).translate(0, h, 0))]), std(0x6f7377, { roughness: 0.6, metalness: 0.5 }), masts, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set(0, r * 6.28, 0); d.scale.set(1, 1, 1); }, null, false);
  // reinforcing bars left sticking up (unfinished storeys)
  instanced(new THREE.CylinderGeometry(0.014, 0.014, 1.6, 4).translate(0, 0.8, 0), std(0x6a4b36, { roughness: 0.9 }), rebar, (d, [x, y, z, r]) => { d.position.set(x, y, z); d.rotation.set((r - 0.5) * 0.14, 0, (r - 0.5) * 0.1); d.scale.set(1, 0.6 + r * 0.8, 1); }, null, false);
  // shop signs, one instanced mesh per sign
  signs.forEach((s, k) => {
    const mine = signList.filter((e) => e[3] === k);
    if (!mine.length) return;
    const geo = new THREE.PlaneGeometry(1, 1 / (s.aspect || 4));
    const m = new THREE.MeshStandardMaterial({ map: s.texture, roughness: 0.7, emissiveMap: s.texture, emissive: 0xffffff, emissiveIntensity: 0 });
    night.push(m);
    instanced(geo, m, mine, (d, [x, z, r, , w]) => { d.position.set(x, 3.95, z); d.rotation.set(0, r, 0); d.scale.set(w, w, 1); }, null, false);
  });

  /* trees, lamps, poles, wires */
  const trees = [], lamps = [], poles = [], bins = [];
  for (const r of roads) {
    let along = 0;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [x, z] = r.pts[i], [u, v] = r.pts[i + 1], L = Math.hypot(u - x, v - z) || 1;
      for (; along < L; along += r.w >= 9 ? 17 : 26) {
        const side = rnd() < 0.5 ? 1 : -1, off = r.w / 2 + 2.2;
        const p = { x: x + ((u - x) * along) / L - ((v - z) / L) * off * side, z: z + ((v - z) * along) / L + ((u - x) / L) * off * side };
        if (walls.push({ ...p }, 1.4) || onRoadQ(roads, p.x, p.z, 0.8)) continue;
        const q = rnd(), item = [p.x, p.z, rnd(), Math.atan2(u - x, v - z), side];
        if (r.w >= 9) (q < 0.45 ? trees : q < 0.8 ? lamps : bins).push(item);
        else (q < 0.3 ? trees : q < 0.55 ? poles : q < 0.65 ? bins : lamps).push(item);
      }
      along -= L;
    }
  }
  /* ---- believable vegetation: irregular multi-lobed canopies (jittered low-poly lobes, flat per-facet leaf tones) + alpha-tested leaf cards
     drawn from a flat noise leaf texture; twisted trunks; palms with hanging fronds. All flat colours, no gradient textures. ---- */
  const palms = trees.filter((t) => t[2] < 0.36), olives = trees.filter((t) => t[2] >= 0.36 && t[2] < 0.54), round = trees.filter((t) => t[2] >= 0.54 && t[2] < 0.84), cypress = trees.filter((t) => t[2] >= 0.84);
  const shrubs = [], weeds = [];
  const sc = (r) => 0.8 + r * 0.55;
  const tR = rng(9091), tr = (a, b) => a + (b - a) * tR();
  const mergeC = (list) => { // merge non-indexed geometries keeping position, normal, colour, uv
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cc = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
    for (const g0 of list) {
      const g = g0.index ? g0.toNonIndexed() : g0, c = g.attributes.position.count;
      P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
      if (g.attributes.color) Cc.set(g.attributes.color.array, o * 3); else Cc.fill(1, o * 3, (o + c) * 3);
      if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
      o += c;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    return out;
  };
  const tint = (g, base, vary, up = 0.22) => { // flat random tone per facet, lighter on top
    const n = g.attributes.position.count, nor = g.attributes.normal, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) { const f = base * (1 + (tR() - 0.5) * vary) * (1 + nor.getY(i) * up); for (let k = 0; k < 3; k++) { col[(i + k) * 3] = f; col[(i + k) * 3 + 1] = f * (0.97 + tR() * 0.06); col[(i + k) * 3 + 2] = f * (0.94 + tR() * 0.1); } }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  };
  const lobeG = (rad, jit, sx, sy, sz, x, y, z, vary = 0.5, base = 1) => { // one irregular leaf mass
    const g = new THREE.IcosahedronGeometry(rad, 1), p = g.attributes.position, cache = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = Math.round(p.getX(i) * 50) + ',' + Math.round(p.getY(i) * 50) + ',' + Math.round(p.getZ(i) * 50);
      let j = cache.get(k); if (!j) { j = 1 + (tR() - 0.5) * jit; cache.set(k, j); }
      p.setXYZ(i, p.getX(i) * j * sx, p.getY(i) * j * sy, p.getZ(i) * j * sz);
    }
    g.computeVertexNormals(); const tg = tint(g, base, vary); // facet tones come from the flat normals; then bend the shading normals upward so shaded sides never go black
    const q = g.attributes.position, nn = g.attributes.normal; for (let i = 0; i < q.count; i++) { const dx = q.getX(i), dy = q.getY(i), dz = q.getZ(i), l = Math.hypot(dx, dy, dz) || 1, ax = (dx / l) * 0.45, ay = (dy / l) * 0.45 + 0.85, az = (dz / l) * 0.45, m = Math.hypot(ax, ay, az); nn.setXYZ(i, ax / m, ay / m, az / m); }
    g.translate(x, y, z); return tg;
  };
  const cardsOn = (lobes, perLobe, size, base = 1) => { // leaf cards scattered over the surface of the lobes
    const out = [];
    for (const [rad, sx, sy, sz, x, y, z] of lobes) for (let k = 0; k < perLobe; k++) {
      const a = tR() * 6.283, b = Math.acos(tr(-0.55, 1)), dx = Math.sin(b) * Math.cos(a), dy = Math.cos(b), dz = Math.sin(b) * Math.sin(a), q = size * tr(0.7, 1.25);
      const px = x + dx * rad * sx * 0.98, py = y + dy * rad * sy * 0.98, pz = z + dz * rad * sz * 0.98;
      const tx = -dz, tz = dx, tl = Math.hypot(tx, tz) || 1, ux = tx / tl, uz = tz / tl, vx = dy * ux * 0, vy = 1, roll = tr(-0.6, 0.6), c = Math.cos(roll), sn = Math.sin(roll);
      const ax = ux * q * 0.5 * c, az = uz * q * 0.5 * c, ay = q * 0.5 * sn, bx = -ux * q * 0.5 * sn * 0.4, bz = -uz * q * 0.5 * sn * 0.4, by = q * 0.5 * c;
      const f = base * tr(0.78, 1.12), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([px - ax - bx, py - ay - by, pz - az - bz, px + ax - bx, py + ay - by, pz + az - bz, px + ax + bx, py + ay + by, pz + az + bz, px - ax - bx, py - ay - by, pz - az - bz, px + ax + bx, py + ay + by, pz + az + bz, px - ax + bx, py - ay + by, pz - az + bz], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(6).fill([dx * 0.45, 0.85 + dy * 0.3, dz * 0.45]).flat(), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(6).fill([f, f, f]).flat(), 3));
      out.push(g);
    }
    return mergeC(out);
  };
  const trunkG = (h, r0, r1, bend, col, branches = 0) => { // a twisted trunk made of leaning segments, optionally with a couple of branches
    const parts = [], N = 5; let x = 0, z = 0, ang = tR() * 6.28; const tw = bend;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, rr0 = r0 + (r1 - r0) * t0, rr1 = r0 + (r1 - r0) * t1, dx = Math.cos(ang) * tw * h / N, dz = Math.sin(ang) * tw * h / N;
      const g = new THREE.CylinderGeometry(rr1, rr0, h / N * 1.08, 6, 1); g.translate(0, h / N * (i + 0.5), 0);
      const pr = g.attributes.position; for (let k = 0; k < pr.count; k++) { const yy = pr.getY(k) / h; pr.setX(k, pr.getX(k) + x + dx * (yy * N - i)); pr.setZ(k, pr.getZ(k) + z + dz * (yy * N - i)); }
      g.computeVertexNormals(); parts.push(tint(g.toNonIndexed(), col * tr(0.88, 1.08), 0.2, 0)); x += dx; z += dz; ang += tr(-0.9, 0.9) + 0.6;
    }
    for (let b = 0; b < branches; b++) { const a = tR() * 6.28, len = tr(0.9, 1.5), g = new THREE.CylinderGeometry(r1 * 0.45, r1 * 0.7, len, 5, 1); g.translate(0, len / 2, 0); g.rotateZ(Math.cos(a) * 0.7); g.rotateX(Math.sin(a) * 0.7); g.translate(x * 0.9, h * tr(0.72, 0.9), z * 0.9); g.computeVertexNormals(); parts.push(tint(g.toNonIndexed(), col * 0.95, 0.15, 0)); }
    return { geo: mergeC(parts), top: [x, z] };
  };
  const cutout = (size, draw) => { // alpha-cut texture whose transparent texels keep a mid-grey colour (no dark halo in the mipmaps)
    const mk = (bg) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); if (bg) { g.fillStyle = 'rgb(215,215,215)'; g.fillRect(0, 0, size, size); } draw(g, size); return g.getImageData(0, 0, size, size).data; };
    const A = mk(false), Cc = mk(true), out = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) { out[i * 4] = Cc[i * 4]; out[i * 4 + 1] = Cc[i * 4 + 1]; out[i * 4 + 2] = Cc[i * 4 + 2]; out[i * 4 + 3] = A[i * 4 + 3] > 100 ? 255 : 0; }
    const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
  };
  const leafTex = cutout(256, (g, sz) => {
    const r = rng(4242), leaf = (x, y, a, l, w, v) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -w, l / 2, 0); g.quadraticCurveTo(0, w, -l / 2, 0); g.fill(); g.restore(); };
    for (let i = 0; i < 520; i++) { const v = 190 + Math.floor(r() * 65); for (const ox of [-sz, 0, sz]) for (const oy of [-sz, 0, sz]) { const x = r() * sz, y = r() * sz; if (x + ox < -20 || x + ox > sz + 20 || y + oy < -20 || y + oy > sz + 20) continue; if (ox === 0 && oy === 0) leaf(x, y, r() * 6.28, 15 + r() * 14, 4 + r() * 4, v); } }
    for (let i = 0; i < 70; i++) { const v = 150 + Math.floor(r() * 50), x = r() * sz, y = r() * sz; leaf(x, y, r() * 6.28, 10 + r() * 10, 3 + r() * 3, v); }
  });
  const tuftTex = cutout(128, (g, sz) => {
    const r = rng(777);
    for (let i = 0; i < 46; i++) { const x = 14 + r() * (sz - 28), h = 36 + r() * 78, lean = (r() - 0.5) * 34, v = 190 + Math.floor(r() * 65); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(x - 2.2, sz); g.lineTo(x + lean, sz - h); g.lineTo(x + 2.2, sz); g.fill(); }
  });
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 1, color: 0xffffff });
  const tuftMat = new THREE.MeshStandardMaterial({ map: tuftTex, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: false, roughness: 1, color: 0xffffff });
  const canopyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, color: 0xffffff });
  const barkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: 0xffffff });
  const pal = (list, k) => (a) => list[Math.floor(a[2] * k) % list.length];
  const ROUND = [0x71864c, 0x7f9356, 0x647b44, 0x8a9b5c, 0x6b8049, 0x93a060], OLIVE = [0x7f8f5a, 0x8b9a63, 0x6f7f4f, 0x93a06c, 0x7a8a60], CYP = [0x2f5a35, 0x3a6a3c, 0x274d30, 0x35553a], PALM = [0x5a7a38, 0x6b8a40, 0x4f6e34, 0x7a9446];
  const BARK = [0x6e5138, 0x7a6a58, 0x5e4a38, 0x80725f];
  const roundA = round.filter((t) => t[2] < 0.7), roundB = round.filter((t) => t[2] >= 0.7);
  const mkRound = (list, tall) => { // fig (broad) and sycamore (taller)
    const lobes = [];
    const ring = tall ? 6 : 7, R0 = tall ? 1.15 : 1.5;
    for (let i = 0; i < ring; i++) { const a = (i / ring) * 6.283 + tr(-0.4, 0.4), d = R0 * tr(0.6, 1.1), rad = tr(0.85, 1.35); lobes.push([rad, tr(0.95, 1.25), tr(0.75, 1.0), tr(0.95, 1.25), Math.cos(a) * d, (tall ? 4.4 : 3.4) + tr(-0.5, 0.9), Math.sin(a) * d]); }
    lobes.push([1.35, 1.1, 0.95, 1.1, tr(-0.3, 0.3), (tall ? 5.7 : 4.4), tr(-0.3, 0.3)], [1.0, 1, 0.9, 1, tr(-1, 1), (tall ? 6.3 : 4.9), tr(-1, 1)], [0.9, 1, 0.8, 1, tr(-1.6, 1.6), (tall ? 3.3 : 2.9), tr(-1.6, 1.6)]);
    const cg = mergeC(lobes.map((l) => lobeG(l[0] * 0.92, 0.3, l[1], l[2], l[3], l[4], l[5], l[6], 0.3, 1.15)));
    const cards = cardsOn(lobes, 17, 1.3, 1.3), tk = trunkG(tall ? 3.6 : 2.7, 0.3, 0.17, tall ? 0.18 : 0.3, 1, 2);
    const trunk = instanced(tk.geo, barkMat, list, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 20, 0); d.scale.setScalar(sc(r) * 0.95); }, pal(BARK, 47));
    const can = instanced(cg, canopyMat, list, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 20, 0); d.scale.setScalar(sc(r) * 0.95); }, pal(ROUND, 55));
    const cd = instanced(cards, leafMat, list, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 20, 0); d.scale.setScalar(sc(r) * 0.95); }, pal(ROUND, 55), false);
    return [trunk, can, cd];
  };
  const roundMeshesA = mkRound(roundA, false), roundMeshesB = mkRound(roundB, true);
  const olMeshes = (() => { // olive: low, wide, silvery, twisted split trunk
    const lobes = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + tr(-0.3, 0.3), d = tr(0.6, 1.3); lobes.push([tr(0.7, 1.05), tr(1.1, 1.5), tr(0.55, 0.75), tr(1.1, 1.5), Math.cos(a) * d, 2.35 + tr(-0.3, 0.5), Math.sin(a) * d]); }
    lobes.push([0.8, 1.3, 0.6, 1.3, 0, 3.0, 0]);
    const cg = mergeC(lobes.map((l) => lobeG(l[0], 0.4, l[1], l[2], l[3], l[4], l[5], l[6], 0.5))), cards = cardsOn(lobes, 14, 0.95, 1.12);
    const t1 = trunkG(2.2, 0.26, 0.15, 0.45, 1, 2), t2 = trunkG(1.8, 0.2, 0.12, 0.5, 1, 1), tg = mergeC([t1.geo, t2.geo.translate(0.25, 0, 0.1)]);
    return [instanced(tg, barkMat, olives, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 9, 0); d.scale.setScalar(0.85 + r * 0.4); }, () => 0x70665a),
      instanced(cg, canopyMat, olives, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 20, 0); d.scale.setScalar(0.85 + r * 0.4); }, pal(OLIVE, 61)),
      instanced(cards, leafMat, olives, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 20, 0); d.scale.setScalar(0.85 + r * 0.4); }, pal(OLIVE, 61), false)];
  })();
  const cyMeshes = (() => { // cypress: a ragged dark column, not a cone
    const lobes = [];
    for (let i = 0; i < 7; i++) { const t = i / 6; lobes.push([0.62 - t * 0.3, 0.9 + tr(0, 0.25), 1.7, 0.9 + tr(0, 0.25), tr(-0.12, 0.12), 0.9 + t * 5.4 + tr(-0.2, 0.2), tr(-0.12, 0.12)]); }
    const cg = mergeC(lobes.map((l) => lobeG(l[0], 0.3, l[1], l[2], l[3], l[4], l[5], l[6], 0.5, 1))), cards = cardsOn(lobes, 10, 0.8, 1.1);
    const f = (r) => 0.75 + r * 0.5;
    return [instanced(cg, canopyMat, cypress, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 9, 0); d.scale.set(f(r), 0.8 + r * 0.55, f(r)); }, pal(CYP, 33)),
      instanced(cards, leafMat, cypress, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 9, 0); d.scale.set(f(r), 0.8 + r * 0.55, f(r)); }, pal(CYP, 33), false)];
  })();
  const palmMeshes = (() => { // palm: banded trunk, upright fronds above, a skirt of long hanging fronds, a bunch of dates
    const tk = trunkG(5.5, 0.3, 0.2, 0.22, 1, 0), parts = [];
    const frondG = (len, width, droop, rotY, tilt, col) => {
      const seg = 9, pos = [], idx = []; for (let i = 0; i <= seg; i++) { const t = i / seg, w = Math.sin(Math.PI * Math.min(1, t * 1.04)) * width * (i % 2 ? 0.55 : 1) + 0.02, x = t * len, y = Math.sin(t * 1.4) * len * 0.2 - t * t * droop * len; pos.push(x, y, -w / 2, x, y, w / 2); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.rotateZ(tilt); g.rotateY(rotY); g.translate(0, 5.5, 0); g.computeVertexNormals();
      const ng = g.toNonIndexed(); ng.computeVertexNormals(); const n = ng.attributes.position.count, c = new Float32Array(n * 3); const f = col * tr(0.85, 1.15); for (let i = 0; i < n * 3; i++) c[i] = f; ng.setAttribute('color', new THREE.BufferAttribute(c, 3)); return ng;
    };
    for (let i = 0; i < 9; i++) parts.push(frondG(tr(2.5, 3.2), 0.55, tr(0.15, 0.4), (i / 9) * 6.283 + tr(-0.2, 0.2), tr(0.25, 0.7), 1));
    for (let i = 0; i < 9; i++) parts.push(frondG(tr(2.6, 3.4), 0.55, tr(0.9, 1.5), (i / 9) * 6.283 + 0.35 + tr(-0.2, 0.2), tr(-0.35, 0.05), 0.82));
    for (let i = 0; i < 4; i++) { const d = new THREE.IcosahedronGeometry(0.17, 0); d.translate(Math.cos(i * 1.6) * 0.3, 5.15 - (i % 2) * 0.2, Math.sin(i * 1.6) * 0.3); const g = tint(d, 1, 0.3, 0.1); const c = g.attributes.color; for (let k = 0; k < c.count; k++) c.setXYZ(k, c.getX(k) * 0.95, c.getY(k) * 0.45, c.getZ(k) * 0.2); parts.push(g); }
    const cg = mergeC(parts), f = (r) => sc(r);
    return [instanced(tk.geo, barkMat, palms, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 12, 0); d.scale.setScalar(f(r)); }, () => 0x86694a),
      instanced(cg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, color: 0xffffff }), palms, (d, [x, z, r]) => { d.position.set(x, 0, z); d.rotation.set(0, r * 12, 0); d.scale.setScalar(f(r)); }, pal(PALM, 40))];
  })();
  // low shrubs and potted bushes along the building line
  for (const r of roads) {
    let along = rw() * 15;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [x, z] = r.pts[i], [u, v] = r.pts[i + 1], L = Math.hypot(u - x, v - z) || 1;
      for (; along < L; along += 9 + rw() * 14) {
        if (rw() < 0.55) continue;
        const side = rw() < 0.5 ? 1 : -1, off = r.w / 2 + 1.75 + rw() * 0.2;
        const px = x + ((u - x) * along) / L - ((v - z) / L) * off * side, pz = z + ((v - z) * along) / L + ((u - x) / L) * off * side;
        if (walls.push({ x: px, z: pz }, 0.6) || onRoadQ(roads, px, pz, 0.6)) continue;
        shrubs.push([px, pz, rw()]);
      }
      along -= L;
    }
  }
  for (const r of roads) { // weed tufts hugging the building line
    let along = rw() * 6;
    for (let i = 0; i + 1 < r.pts.length && weeds.length < 6000; i++) {
      const [x, z] = r.pts[i], [u, v] = r.pts[i + 1], L = Math.hypot(u - x, v - z) || 1;
      for (; along < L; along += 2.2 + rw() * 3.5) {
        if (rw() < 0.35) continue;
        const side = rw() < 0.5 ? 1 : -1, off = r.w / 2 + 1.55 + rw() * 0.75, px = x + ((u - x) * along) / L - ((v - z) / L) * off * side, pz = z + ((v - z) * along) / L + ((u - x) / L) * off * side;
        if (walls.push({ x: px, z: pz }, 0.3) || onRoadQ(roads, px, pz, 0.3)) continue;
        weeds.push([px, pz, rw()]);
      }
      along -= L;
    }
  }
  { // low shrubs: little multi-lobed clusters with leaf cards, plus dry weed tufts along the walls
    const lb = [[0.5, 1.1, 0.8, 1.0, 0, 0.35, 0], [0.38, 1, 0.8, 1, 0.45, 0.28, 0.15], [0.34, 1, 0.8, 1, -0.4, 0.26, -0.2], [0.3, 1, 0.8, 1, 0.1, 0.55, -0.1]];
    const sg = mergeC(lb.map((l) => lobeG(l[0], 0.36, l[1], l[2], l[3], l[4], l[5], l[6], 0.5))), sc2 = cardsOn(lb, 12, 0.65, 1.1), SH = [0x587f3c, 0x6b8a45, 0x7a9a4a, 0x5f7a40, 0x8a9a55, 0x77823f];
    const place = (d, [x, z, r]) => { d.position.set(x, 0.1, z); d.rotation.set(0, r * 20, 0); d.scale.set(0.8 + r * 0.9, 0.7 + r * 0.7, 0.8 + r * 0.9); };
    instanced(sg, canopyMat, shrubs, place, pal(SH, 71), false);
    instanced(sc2, leafMat, shrubs, place, pal(SH, 71), false);
    const tg = mergeC([0, 1].map((k) => { const g = new THREE.PlaneGeometry(0.9, 0.8).translate(0, 0.4, 0); g.rotateY(k * Math.PI / 2); return g.toNonIndexed(); }));
    const TU = [0x7d9250, 0x8a9a52, 0xa5a56a, 0x9b8f5c, 0x6b8a48, 0x9aa060];
    instanced(tg, tuftMat, weeds, (d, [x, z, r]) => { d.position.set(x, 0.12, z); d.rotation.set(0, r * 31, 0); d.scale.set(0.7 + r * 0.9, 0.6 + r * 0.9, 0.7 + r * 0.9); }, pal(TU, 53), false);
  }
  for (const m of [...roundMeshesA, ...roundMeshesB, ...olMeshes, ...cyMeshes, ...palmMeshes]) if (m.material === canopyMat || m.material === leafMat) m.receiveShadow = false;
  // manhole covers and gutter grates
  const manholes = [], grates = [];
  for (const r of roads) {
    let along = rw() * 30;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [x, z] = r.pts[i], [u, v] = r.pts[i + 1], L = Math.hypot(u - x, v - z) || 1, nx = -(v - z) / L, nz = (u - x) / L;
      for (; along < L; along += 26 + rw() * 34) {
        const t = along / L, lat = (rw() < 0.5 ? -1 : 1) * (r.w * 0.16 + rw() * r.w * 0.12), bx = x + (u - x) * t, bz = z + (v - z) * t;
        manholes.push([bx + nx * lat, bz + nz * lat, rw()]);
        if (rw() < 0.5) { const g = (rw() < 0.5 ? -1 : 1) * (r.w / 2 - 0.16); grates.push([bx + nx * g, bz + nz * g, Math.atan2(u - x, v - z)]); }
      }
      along -= L;
    }
  }
  const iron = std(0x2d2c2a, { roughness: 0.5, metalness: 0.6 });
  instanced(new THREE.CylinderGeometry(0.38, 0.38, 0.03, 14), iron, manholes, (d, [x, z]) => { d.position.set(x, 0.17, z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); }, null, false);
  instanced(new THREE.CylinderGeometry(0.22, 0.22, 0.035, 10), std(0x4a4845, { roughness: 0.6, metalness: 0.5 }), manholes, (d, [x, z]) => { d.position.set(x, 0.172, z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); }, null, false);
  instanced(new THREE.BoxGeometry(0.34, 0.03, 0.8), iron, grates, (d, [x, z, yaw]) => { d.position.set(x, 0.165, z); d.rotation.set(0, yaw, 0); d.scale.set(1, 1, 1); }, null, false);
  // beach rocks and driftwood
  instanced(new THREE.IcosahedronGeometry(1, 0), std(0x8a8378, { roughness: 1 }), rocks, (d, [x, z, r, s2]) => { d.position.set(x, s2 * 0.25, z); d.rotation.set(r * 3, r * 9, 0); d.scale.set(s2 * 1.3, s2 * 0.7, s2); }, (a) => [0x8a8378, 0x7a756c, 0x9a9283][Math.floor(a[2] * 33) % 3]);
  instanced(new THREE.CylinderGeometry(0.06, 0.09, 1, 5).rotateZ(Math.PI / 2), std(0x9a8a74, { roughness: 1 }), wood, (d, [x, z, yaw, l]) => { d.position.set(x, 0.1, z); d.rotation.set(0, yaw, 0.05); d.scale.set(l, 1, 1); }, null, false);
  const lampPole = instanced(new THREE.CylinderGeometry(0.07, 0.11, 6.4, 7), std(0x3a3d42), lamps, (d, [x, z]) => { d.position.set(x, 3.2, z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); });
  const lampArm = instanced(new THREE.BoxGeometry(0.12, 0.1, 1.6), std(0x3a3d42), lamps, (d, [x, z, , yaw, side]) => { d.position.set(x - Math.cos(yaw) * 0.7 * side, 6.35, z + Math.sin(yaw) * 0.7 * side); d.rotation.set(0, yaw + Math.PI / 2, 0); d.scale.set(1, 1, 1); });
  const lampHead = new THREE.MeshStandardMaterial({ color: 0xfff1cc, emissive: 0xffd27a, emissiveIntensity: 0 });
  night.push(lampHead);
  const lampLens = instanced(new THREE.BoxGeometry(0.5, 0.12, 0.3), lampHead, lamps, (d, [x, z, , yaw, side]) => { d.position.set(x - Math.cos(yaw) * 1.4 * side, 6.28, z + Math.sin(yaw) * 1.4 * side); d.rotation.set(0, yaw + Math.PI / 2, 0); d.scale.set(1, 1, 1); }, null, false);
  // lit street lamps: flat additive halo and a faint light shaft (flat colours; invisible by day)
  const glowMat = (k) => { const m = new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }); Object.defineProperty(m, 'emissiveIntensity', { get() { return this.opacity; }, set(v) { this.opacity = Math.min(0.9, v * k); this.visible = v > 0.02; }, configurable: true }); m.visible = false; night.push(m); return m; };
  const lampPos = (d, [x, z, , yaw, side]) => { d.position.set(x - Math.cos(yaw) * 1.4 * side, 6.2, z + Math.sin(yaw) * 1.4 * side); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); };
  const halo1 = instanced(new THREE.IcosahedronGeometry(0.42, 1), glowMat(0.2), lamps, lampPos, null, false);
  const halo2 = instanced(new THREE.IcosahedronGeometry(1.05, 1), glowMat(0.05), lamps, lampPos, null, false);
  const shaft = instanced(new THREE.ConeGeometry(2.6, 6.0, 14, 1, true).translate(0, -3.0, 0), glowMat(0.022), lamps, lampPos, null, false);
  for (const m of [halo1, halo2, shaft]) { m.renderOrder = 5; m.frustumCulled = false; }
  const poleMesh = instanced(new THREE.BoxGeometry(0.34, 7.4, 0.34), std(0x6d6760, { roughness: 1 }), poles, (d, [x, z]) => { d.position.set(x, 3.7, z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); });
  const poleArm = instanced(new THREE.BoxGeometry(2, 0.12, 0.12), std(0x5a544d), poles, (d, [x, z, , yaw]) => { d.position.set(x, 7, z); d.rotation.set(0, yaw + Math.PI / 2, 0); d.scale.set(1, 1, 1); });
  const binMesh = instanced(new THREE.BoxGeometry(1.5, 1.1, 1), std(0x2f6b45, { roughness: 0.6 }), bins, (d, [x, z, r]) => { d.position.set(x, 0.55, z); d.rotation.set(0, r * 6.28, 0); d.scale.set(1, 1, 1); });
  // Read-only collision and lamp index, independent of render batches.
  const PGRID = 10, propGrid = new Map();
  const reg = (list, kind, r, h, mass, meshes) => list.forEach((it, i) => {
    const pr = { x: it[0], z: it[1], r, h, kind, mass };
    const k = Math.floor(pr.x / PGRID) + ',' + Math.floor(pr.z / PGRID);
    if (!propGrid.has(k)) propGrid.set(k, []);
    propGrid.get(k).push(pr);
  });
  reg(palms, 'palm', 0.45, 6, 1.4, palmMeshes);
  reg(olives, 'tree', 0.5, 3.4, 1.0, olMeshes);
  reg(cypress, 'tree', 0.45, 6.5, 0.9, cyMeshes);
  reg(roundA, 'tree', 0.5, 4.2, 1.1, roundMeshesA);
  reg(roundB, 'tree', 0.5, 5.2, 1.1, roundMeshesB);
  reg(lamps, 'lamp', 0.3, 6.4, 0.5, [lampPole, lampArm, lampLens, halo1, halo2, shaft]);
  reg(poles, 'pole', 0.4, 7.4, 1.8, [poleMesh, poleArm]);
  reg(bins, 'bin', 0.85, 1.1, 0.25, [binMesh]);
  const props = {
    near(x, z, r) {
      const out = [], i0 = Math.floor(x / PGRID), j0 = Math.floor(z / PGRID);
      const span = Math.ceil((r+1)/PGRID);
      for (let i = i0 - span; i <= i0 + span; i++) for (let j = j0 - span; j <= j0 + span; j++) for (const p of propGrid.get(i + ',' + j) || []) if (Math.hypot(p.x - x, p.z - z) < r + p.r) out.push(p);
      return out;
    },
  };
  // wires between neighbouring poles: three drooping runs per span, plus a loose bundle and drops to the buildings
  const wire = [];
  const sorted = poles.slice().sort((a, b) => a[0] - b[0]);
  const run = (a, b, ha, hb, sag, lat, segs = 6) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
    let prev = [a[0] + nx * lat, ha, a[1] + nz * lat];
    for (let k = 1; k <= segs; k++) { const t = k / segs, pt = [a[0] + dx * t + nx * lat, ha + (hb - ha) * t - Math.sin(t * Math.PI) * sag, a[1] + dz * t + nz * lat]; wire.push(...prev, ...pt); prev = pt; }
  };
  const used = new Map();
  for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < Math.min(sorted.length, i + 14); j++) {
    const a = sorted[i], b = sorted[j], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (d < 12 || d > 46 || (used.get(a) || 0) >= 2) continue;
    used.set(a, (used.get(a) || 0) + 1); used.set(b, (used.get(b) || 0) + 1);
    const sag = 0.35 + d * 0.025;
    run(a, b, 7.0, 7.0, sag, -0.7); run(a, b, 7.0, 7.0, sag * 1.1, 0); run(a, b, 6.8, 6.8, sag * 1.25, 0.7);
    if (rw() < 0.7) run(a, b, 6.2, 6.2 + (rw() - 0.5) * 0.8, sag * (1.6 + rw()), (rw() - 0.5) * 1.6, 5); // loose, tangled cable hanging below
    if (rw() < 0.4) run(a, b, 5.6, 5.9, sag * 2.2, (rw() - 0.5) * 2, 5);
  }
  // service drops from poles to the nearest roof edge
  const bgrid = new Map();
  for (const q of binfo) { const k = key(Math.floor(q.cx / 40), Math.floor(q.cz / 40)); if (!bgrid.has(k)) bgrid.set(k, []); bgrid.get(k).push(q); }
  for (const a of poles) {
    if (rw() > 0.6) continue;
    let best = null, bd = 16;
    const gi = Math.floor(a[0] / 40), gj = Math.floor(a[1] / 40);
    for (let i = gi - 1; i <= gi + 1; i++) for (let j = gj - 1; j <= gj + 1; j++) for (const q of bgrid.get(key(i, j)) || []) { const d = Math.hypot(q.cx - a[0], q.cz - a[1]); if (d < bd && q.h > 4) { bd = d; best = q; } }
    if (!best) continue;
    let e = best.p[0], ed = 1e9;
    for (const q of best.p) { const d = Math.hypot(q[0] - a[0], q[1] - a[1]); if (d < ed) { ed = d; e = q; } }
    run(a, [e[0], e[1]], 6.6, 4.5 + rw() * 1.5, 0.3 + rw() * 0.4, 0, 4);
  }
  if (wire.length) {
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x151517 })));
  }
  // transformer cans and cross-arm insulators on some poles
  instanced(new THREE.CylinderGeometry(0.28, 0.28, 0.75, 10).translate(0, 6.1, 0.42), std(0x6f7479, { roughness: 0.5, metalness: 0.5 }), poles.filter((q) => q[2] < 0.22), (d, [x, z, , yaw]) => { d.position.set(x, 0, z); d.rotation.set(0, yaw, 0); d.scale.set(1, 1, 1); }, null, false);
  instanced(mergeGeos([-0.85, -0.4, 0.4, 0.85].map((x) => new THREE.CylinderGeometry(0.03, 0.05, 0.16, 6).translate(x, 7.12, 0))), std(0x6a7a80, { roughness: 0.4 }), poles, (d, [x, z, , yaw]) => { d.position.set(x, 0, z); d.rotation.set(0, yaw + Math.PI / 2, 0); d.scale.set(1, 1, 1); }, null, false);

  /* street life: stalls, carts, flags, pigeon coops, beach cafes, boats (optional module) */
  await opts.progress?.(66);
  const slMod = await optional('./streetlife.js');
  let life = null;
  if (slMod) life = tryRun(() => slMod.buildStreetLife(THREE, { group, rnd, roads, walls, onRoad: onRoadQ, binfo, data, night, std, sea: data.sea, coast: data.coast, marks: data.marks, half: data.half }), null);

  /* clouds, flat and soft-lit */
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, fog: false, depthWrite: false });
  const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cloudMat, 90);
  for (let i = 0; i < 90; i++) {
    const a = (Math.floor(i / 5) / 18) * 6.283 + rnd() * 0.15;
    dummy.position.set(Math.cos(a) * 1250 + rnd() * 120, 230 + (Math.floor(i / 5) % 3) * 60 + rnd() * 25, Math.sin(a) * 1250 + rnd() * 120);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(55 + rnd() * 50, 12 + rnd() * 11, 40 + rnd() * 40);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  clouds.frustumCulled = false;
  clouds.visible = false; // the sky dome draws the clouds now

  /* places */
  const marks = [];
  for (const [id, [x, z]] of Object.entries(data.marks)) {
    const m = (pMod && tryRun(() => pMod.buildPlace(THREE, id), null)) || null;
    const own = buildLandmark(THREE, id);
    const obj = own.children.length ? own : m || own;
    obj.position.set(x, 0, z);
    obj.rotation.y = data.turn[id] || 0;
    obj.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    group.add(obj);
    const r = RADIUS[id] ?? 14;
    for (let k = 0; r && k < 16; k++) {
      const a = (k / 16) * 6.283, b = ((k + 1) / 16) * 6.283;
      walls.add(x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r);
    }
    let road = 1e9;
    for (const rd of roads) for (let i = 0; i + 1 < rd.pts.length; i++) {
      const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      road = Math.min(road, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    marks.push({ id, obj, x, z, reach: Math.max(Math.max(r, 30) + 35, road + 15) });
  }

  // Keep the skyline, but only submit nearby instances of small street and roof details.
  const batches = [], blocks = [];
  for (const m of group.children) {
    if (!m.isMesh) continue;
    if (m.isInstancedMesh && !m.userData.sl && m.count > 75) {
      batches.push({m, matrix:m.instanceMatrix.array.slice(), colors:m.instanceColor?.array.slice()});
    } else if (m.name.startsWith('sl_chunk_') || wallMats.includes(m.material) || m.material===roofMat) {
      m.geometry.computeBoundingSphere();
      blocks.push(m);
    }
  }
  let lastCell;
  function refresh(cam,tier) {
    const cell = [Math.floor(cam.x/48), Math.floor(cam.z/48), Math.floor(cam.y/80), tier].join(',');
    if (lastCell===cell) return;
    lastCell=cell;
    const range=[165,255,360,485][tier];
    for (const m of blocks) {
      const {center,radius}=m.geometry.boundingSphere;
      m.visible = Math.hypot(cam.x-center.x,cam.z-center.z) < radius+(m.userData.sl ? range : range*3+cam.y*2);
    }
    for (const {m,matrix,colors} of batches) {
      let n=0;
      for(let j=0;j<matrix.length;j+=16) {
        if ((matrix[j+12]-cam.x)**2+(matrix[j+14]-cam.z)**2 > range*range) continue;
        m.instanceMatrix.array.set(matrix.subarray(j,j+16),16*n);
        if(colors) m.instanceColor.array.set(colors.subarray(j/16*3,j/16*3+3),3*n);
        n++;
      }
      m.count=n;
      for(const a of [m.instanceMatrix,m.instanceColor]) if(a && n) {
        a.clearUpdateRanges(); a.addUpdateRange(0,n*a.itemSize); a.needsUpdate=true;
      }
    }
  }
  const rockBoats=harbour(marks, group);
  const breeze={value:0};
  for(const mat of [canopyMat,leafMat,palmMeshes[1].material]){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.windTime=breeze;
      shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 transformed=position;
        float phase=dot(instanceMatrix[3].xz,vec2(.11,.18));
        float w=sin(windTime*1.5+phase)+.35*sin(3.2*windTime+position.z+phase);
        transformed.x+=.018*max(position.y-1.,0.)*w;
      `);
    };
  }
  let requested=false;
  const clock = { t: 0 };
  return {
    group, walls, roads, marks, clouds, props,
    occluders:blocks.filter(m=>m.userData.roof || wallMats.includes(m.material)), half: data.half, night(on) {
      if(on>.35 && !requested){
        requested=true;
        sets.forEach((f,i)=>f.loadLights?.().then(tex=>{
          const m=wallMats[i];m.emissiveMap.dispose();m.emissiveMap=tex;
        }).catch(console.warn));
      }
      for (const m of night) m.emissiveIntensity = m === lampHead ? on * 4 : on;
      cloudMat.color.set(on > 0.6 ? 0x2a3550 : on > 0.2 ? 0xffe3cc : 0xffffff);
      cloudMat.opacity = on > 0.6 ? 0.5 : 0.92;
    },
    update(dt, cam, tier=1) {
      refresh(cam,tier);
      clock.t += dt;
      breeze.value=clock.t;rockBoats(clock.t,cam);
      wn.offset.set(clock.t * 0.012, clock.t * 0.007);
      wn.repeat.set(1 / 1.0, 1 / 1.0);
      wn2.offset.set(-clock.t * 0.009, clock.t * 0.015);
      foamTexture.offset.set(clock.t * 0.02, 0);
      foam.material.opacity = 0.65 + Math.sin(clock.t * 0.9) * 0.2;
      clouds.position.set(cam.x, 0, cam.z);
      life?.update?.(dt, cam, clock.t);
    },
  };
}

export function onRoad(roads, x, z, extra = 0) {
  for (const r of roads) {
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], h = r.w / 2 + extra;
      if (x < Math.min(ax, bx) - h || x > Math.max(ax, bx) + h || z < Math.min(az, bz) - h || z > Math.max(az, bz) + h) continue;
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < h) return r;
    }
  }
  return null;
}
