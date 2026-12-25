// Street life for Gaza City before the war: Palestinian and solidarity flags everywhere (balconies, rooftops,
// poles, bunting), rooftop pigeon coops, dishes, laundry, street markets, knafeh / falafel / sugarcane / tea /
// watermelon / pottery / soap stalls, cats, cafes, donkey carts, tuk-tuks, the beach with cafes, nets and fishing
// boats, olive and fig trees, prickly pear, bougainvillea, shopfronts with Arabic signs, Ramadan lanterns and bunting.
// All flat colours, no gradients.
// Everything static is merged into a few vertex-coloured chunks; animated bits are instanced.

import { frontage } from './neighbourhood.js';
export function buildStreetLife(THREE, ctx) {
  if (typeof window !== 'undefined' && window.__NOSL) return null;
  const { group, rnd, roads, walls, binfo, data, night } = ctx;
  const childStart = group.children.length;
  const marks = data.marks || {}, coastLines = data.coast || [], seaPolys = data.sea || [];
  const TAU = Math.PI * 2, PI = Math.PI;
  const R = (a, b) => a + (b - a) * rnd(), pick = (a) => a[(rnd() * a.length) | 0], chance = (p) => rnd() < p;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const updaters = [];
  const stats = {}, sites = { market: [], beach: [], cart: [], coop: [], shop: [], cafe: [], boat: [], flag: [], tuk: [], bike: [], bg: [], tree: [], pot: [], port: null, bunting: [], gstall: [], cat: [], balcony: [], lantern: [], net: [] };
  const count = (k, n = 1) => { stats[k] = (stats[k] || 0) + n; };
  const tc = () => { let n = 0; for (const b of chunks.values()) n += b.n; return n / 3; };
  const chunks = new Map();
  const safe = (name, fn) => { const t0 = tc(); try { fn(); stats['tris_' + name] = Math.round(tc() - t0); } catch (e) { console.warn('[streetlife] ' + name + ': ' + (e && e.message)); } };
  const SY = 0.22; // pavement height
  const turnPort = (data.turn && data.turn.gaza_port) || 0;

  /* ---------- tiny geometry kit: transform unit prototypes into vertex-coloured chunks ---------- */
  const _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  const hexC = new Map();
  const hc = (h) => { if (typeof h !== 'number') return h; let c = hexC.get(h); if (!c) hexC.set(h, (c = new THREE.Color(h))); return c; };
  const jit = (h, k = 0.14) => { const c = hc(h), f = 1 - k / 2 + rnd() * k; return _c.setRGB(Math.min(1, c.r * f), Math.min(1, c.g * f), Math.min(1, c.b * f)); };
  const shade = (h, f) => { const c = hc(h); return _c.setRGB(Math.min(1, c.r * f), Math.min(1, c.g * f), Math.min(1, c.b * f)); };
  const PR = (g) => { const n = g.index ? g.toNonIndexed() : g; return { p: n.attributes.position.array, n: n.attributes.normal.array, c: n.attributes.position.count }; };
  const PRS = (g) => { const o = PR(g), n = new Float32Array(o.p.length); for (let i = 0; i < o.p.length; i += 3) { const l = 1 / (Math.hypot(o.p[i], o.p[i + 1], o.p[i + 2]) || 1); n[i] = o.p[i] * l; n[i + 1] = o.p[i + 1] * l; n[i + 2] = o.p[i + 2] * l; } return { p: o.p, n, c: o.c }; };
  const P = {
    box: PR(new THREE.BoxGeometry(1, 1, 1)), cyl: PR(new THREE.CylinderGeometry(0.5, 0.5, 1, 8)), cyl5: PR(new THREE.CylinderGeometry(0.5, 0.5, 1, 5)),
    cone: PR(new THREE.CylinderGeometry(0, 0.5, 1, 8)), s0: PRS(new THREE.IcosahedronGeometry(0.5, 0)), s1: PR(new THREE.IcosahedronGeometry(0.5, 1)),
    arc: PR(new THREE.TorusGeometry(0.5, 0.09, 4, 14, PI * 1.55)), bowl: PR(new THREE.SphereGeometry(0.5, 8, 3, 0, TAU, 0, PI / 2)), ring: PR(new THREE.TorusGeometry(0.5, 0.045, 4, 14)),
  };
  class MB {
    constructor() { this.n = 0; this.cap = 2048; this.pos = new Float32Array(this.cap * 3); this.nor = new Float32Array(this.cap * 3); this.col = new Float32Array(this.cap * 3); }
    ensure(k) {
      if (this.n + k <= this.cap) return;
      let c = this.cap; while (c < this.n + k) c *= 2;
      const g = (A) => { const a = new Float32Array(c * 3); a.set(A.subarray(0, this.n * 3)); return a; };
      this.pos = g(this.pos); this.nor = g(this.nor); this.col = g(this.col); this.cap = c;
    }
    put(pr, M, color, colArr) {
      const k = pr.c; this.ensure(k); _nm.getNormalMatrix(M);
      const e = M.elements, ne = _nm.elements, p = pr.p, nn = pr.n, P0 = this.pos, N0 = this.nor, C0 = this.col;
      let o = this.n * 3;
      for (let i = 0, j = 0; i < k; i++, o += 3, j += 3) {
        const x = p[j], y = p[j + 1], z = p[j + 2];
        P0[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; P0[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P0[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const ax = nn[j], ay = nn[j + 1], az = nn[j + 2];
        const nx = ne[0] * ax + ne[3] * ay + ne[6] * az, ny = ne[1] * ax + ne[4] * ay + ne[7] * az, nz = ne[2] * ax + ne[5] * ay + ne[8] * az, l = 1 / (Math.hypot(nx, ny, nz) || 1);
        N0[o] = nx * l; N0[o + 1] = ny * l; N0[o + 2] = nz * l;
        if (colArr) { C0[o] = colArr[j]; C0[o + 1] = colArr[j + 1]; C0[o + 2] = colArr[j + 2]; } else { C0[o] = color.r; C0[o + 1] = color.g; C0[o + 2] = color.b; }
      }
      this.n += k;
    }
    append(src, F) { this.put({ p: src.pos, n: src.nor, c: src.n }, F || _m.identity(), null, src.col); }
    tri(F, a, b, c, color) {
      this.ensure(3);
      const pts = [a, b, c].map((q) => { _v.set(q[0], q[1], q[2]); if (F) _v.applyMatrix4(F); return [_v.x, _v.y, _v.z]; });
      const ux = pts[1][0] - pts[0][0], uy = pts[1][1] - pts[0][1], uz = pts[1][2] - pts[0][2], vx = pts[2][0] - pts[0][0], vy = pts[2][1] - pts[0][1], vz = pts[2][2] - pts[0][2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
      const col = hc(color);
      for (let i = 0; i < 3; i++) { const o = (this.n + i) * 3; this.pos[o] = pts[i][0]; this.pos[o + 1] = pts[i][1]; this.pos[o + 2] = pts[i][2]; this.nor[o] = nx; this.nor[o + 1] = ny; this.nor[o + 2] = nz; this.col[o] = col.r; this.col[o + 1] = col.g; this.col[o + 2] = col.b; }
      this.n += 3;
    }
    quad(F, a, b, c, d, color) { this.tri(F, a, b, c, color); this.tri(F, a, c, d, color); }
    geometry(release) {
      const g = new THREE.BufferGeometry();
      if (release) {
        const nn = new Int8Array(this.n * 3); for (let i = 0; i < nn.length; i++) nn[i] = Math.round(this.nor[i] * 127);
        g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.n * 3), 3));
        g.computeBoundingSphere(); for (const k in g.attributes) g.attributes[k].onUpload(function () { this.array = null; });
        this.pos = this.nor = this.col = null; this.n = 0; return g;
      }
      g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.n * 3), 3));
      g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.n * 3), 3));
      g.computeBoundingSphere();
      return g;
    }
  }
  const part = (b, pr, F, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) => {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz)); if (F) _m.premultiply(F); b.put(pr, _m, hc(color));
  };
  const K = (pr) => (b, F, x, y, z, sx, sy, sz, c, rx, ry, rz) => part(b, pr, F, x, y, z, sx, sy, sz, c, rx, ry, rz);
  const box = K(P.box), cyl = K(P.cyl), cyl5 = K(P.cyl5), cone = K(P.cone), sph = K(P.s0), sph1 = K(P.s1), bowl = K(P.bowl), ring = K(P.ring);
  const frame = (x, y, z, yaw = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, yaw, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
  const sub = (F, x, y, z, yaw = 0, rx = 0, rz = 0) => (F ? new THREE.Matrix4().multiplyMatrices(F, frame(x, y, z, yaw, rx, rz)) : frame(x, y, z, yaw, rx, rz));
  const seg3 = (b, F, p, q, th, color) => {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz) || 0.001;
    part(b, P.box, F, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, th, th, L, color, -Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
  };
  const CH = 1600;
  const B = (x, z) => { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let b = chunks.get(k); if (!b) chunks.set(k, (b = new MB())); return b; };

  /* ---------- palettes ---------- */
  const WOOD = 0x8a6a45, WOODL = 0xb89466, GREY = 0xa9adb0;
  const SKIN = [0xd9a47e, 0xc68b5e, 0xe5b894, 0xb27850], SHIRTS = [0x3a6ea5, 0xb85c38, 0xe8e2d0, 0x5b7a4a, 0x7a3b3b, 0x2d2d33, 0xc9b458, 0x8da6b8], PANTS = [0x2d2f3a, 0x4a4036, 0x6a6a64, 0x1f2a44];
  const AWN = [[0xc8452f, 0xf3ead6], [0x1f6f78, 0xf3ead6], [0xe0a526, 0xf3ead6], [0x3b6ea5, 0xf3ead6], [0x4c7a3f, 0xf3ead6], [0xd9602c, 0xf6e7b8], [0x8a3a6a, 0xf3ead6]];
  const FRUIT = [0xf08a1c, 0xf2d325, 0xd63a2a, 0x7bb441, 0x4a2260, 0x4f9a3a, 0xb8956a, 0xe9552f];
  const PLASTIC = [0xf1f1ec, 0xc83a32, 0x2f7d4a, 0x2f64b0, 0xe8e8e0, 0xd9a21b];
  const CLOTHES = [0xe85d75, 0x3a86c8, 0xf2c94c, 0xffffff, 0x59b36b, 0xb04bd0, 0xf28c38, 0xe8e4d6, 0x2a3f6f, 0xd33f3f];
  const PASTEL = [0x8e9aa3, 0xa9c2a0, 0xd9b8a0, 0xc9d3dc, 0x9cc3d8, 0xc7b79a, 0x7f9a8c, 0xb7bfc6, 0xd6c27a, 0x8fb0b5];

  /* ---------- spatial helpers ---------- */
  const pip = (p, x, z) => { let o = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) o = !o; return o; };
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const edgeD = (p, x, z) => { let m = 1e9; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; m = Math.min(m, segD(x, z, a[0], a[1], c[0], c[1])); } return m; };
  const CELL = 40, ck = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
  const BG = new Map();
  const cellsOf = (x0, z0, x1, z1, fn) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) fn(i + ',' + j); };
  binfo.forEach((b, i) => {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const [x, z] of b.p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    b.bb = [x0, z0, x1, z1];
    cellsOf(x0 - 3, z0 - 3, x1 + 3, z1 + 3, (k) => { let a = BG.get(k); if (!a) BG.set(k, (a = [])); a.push(i); });
  });
  const bldAt = (x, z, pad = 0) => {
    const a = BG.get(ck(x, z)); if (!a) return null;
    for (const i of a) { const b = binfo[i], bb = b.bb; if (x < bb[0] - pad || x > bb[2] + pad || z < bb[1] - pad || z > bb[3] + pad) continue; if (pip(b.p, x, z) || (pad && edgeD(b.p, x, z) < pad)) return b; }
    return null;
  };
  const RG = new Map();
  for (const r of roads) for (let i = 0; i + 1 < r.pts.length; i++) {
    const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], pad = r.w / 2 + 6, s = { r, ax, az, bx, bz };
    cellsOf(Math.min(ax, bx) - pad, Math.min(az, bz) - pad, Math.max(ax, bx) + pad, Math.max(az, bz) + pad, (k) => { let a = RG.get(k); if (!a) RG.set(k, (a = [])); a.push(s); });
  }
  const roadAt = (x, z) => { // nearest road edge gap (distance beyond the carriageway)
    const a = RG.get(ck(x, z)); if (!a) return null; let best = null, bg = 1e9;
    for (const s of a) { const d = segD(x, z, s.ax, s.az, s.bx, s.bz), g = d - s.r.w / 2; if (g < bg) { bg = g; best = s; } }
    return best ? { gap: bg, road: best.r, s: best } : null;
  };
  const prep = (arr) => arr.map((s) => { const p = []; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i + 1 < s.length; i += 2) { p.push([s[i], s[i + 1]]); x0 = Math.min(x0, s[i]); x1 = Math.max(x1, s[i]); z0 = Math.min(z0, s[i + 1]); z1 = Math.max(z1, s[i + 1]); } return { p, bb: [x0, z0, x1, z1] }; });
  const seaP = prep(seaPolys), waterP = prep(data.water || []);
  const inSea = (x, z) => { for (const s of seaP) if (x >= s.bb[0] && x <= s.bb[2] && z >= s.bb[1] && z <= s.bb[3] && pip(s.p, x, z)) return true; for (const s of waterP) if (x >= s.bb[0] && x <= s.bb[2] && z >= s.bb[1] && z <= s.bb[3] && pip(s.p, x, z)) return true; return false; };
  const parkP = prep(data.parks || []);
  const inPark = (x, z) => { for (const s of parkP) if (x >= s.bb[0] && x <= s.bb[2] && z >= s.bb[1] && z <= s.bb[3] && pip(s.p, x, z)) return true; return false; };
  const free = (x, z, r = 1.2, roadGap = 0.5) => {
    const rd = roadAt(x, z); if (rd && rd.gap < roadGap) return false;
    if (bldAt(x, z, r * 0.8)) return false;
    if (walls.push({ x, z }, r)) return false;
    return !inSea(x, z);
  };
  const walkRoad = (r, step, fn) => {
    let carry = typeof step === 'function' ? step() * rnd() : step * rnd();
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / L, tz = (bz - az) / L;
      while (carry < L) { fn(ax + tx * carry, az + tz * carry, tx, tz, i); carry += typeof step === 'function' ? step() : step; }
      carry -= L;
    }
  };
  const roadLen = (r) => { let L = 0; for (let i = 0; i + 1 < r.pts.length; i++) L += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]); return L; };
  const rayWall = (x, z, dx, dz, maxD) => { // distance to the first wall segment along a ray, or -1
    let best = -1;
    for (const [ax, az, bx, bz] of walls.near(x, z)) {
      const ex = bx - ax, ez = bz - az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue;
      const t = ((ax - x) * ez - (az - z) * ex) / den, u = ((ax - x) * dz - (az - z) * dx) / den;
      if (t > 0.3 && t < maxD && u >= 0 && u <= 1 && (best < 0 || t < best)) best = t;
    }
    return best;
  };
  const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

  /* every wall edge that faces a street (for shops, cafes, bikes, plants) */
  const edges = [], edgesW = [];
  safe('edges', () => {
    for (const b of binfo) {
      const p = b.p;
      for (let i = 0; i < p.length; i++) {
        const [ax, az] = p[i], [cx, cz] = p[(i + 1) % p.length], L = Math.hypot(cx - ax, cz - az); if (L < 3.5) continue;
        const tx = (cx - ax) / L, tz = (cz - az) / L; let nx = tz, nz = -tx; const mx = (ax + cx) / 2, mz = (az + cz) / 2;
        if (pip(p, mx + nx * 0.3, mz + nz * 0.3)) { nx = -nx; nz = -nz; }
        const rd = roadAt(mx + nx * 0.6, mz + nz * 0.6);
        if (rd && rd.gap > 0.2 && rd.gap < 3.8) edges.push({ b, ax, az, cx, cz, L, tx, tz, nx, nz, mx, mz, gap: rd.gap, road: rd.road, yaw: Math.atan2(nx, nz) });
        else if (rd && rd.gap >= 3.8 && rd.gap < 26 && b.h >= 5 && !bldAt(mx + nx * 2.5, mz + nz * 2.5, 0)) edgesW.push({ b, ax, az, cx, cz, L, tx, tz, nx, nz, mx, mz, gap: rd.gap, road: rd.road, yaw: Math.atan2(nx, nz), wide: true });
      }
    }
    stats.edges = edges.length;
    updaters.push(frontage(group,edges));
  });
  const onEdge = (e, t, off) => [e.ax + e.tx * t + e.nx * off, e.az + e.tz * t + e.nz * off];

  /* ---------- figures and produce ---------- */
  const person = (b, F, x, y, z, yaw, o = {}) => {
    const G = sub(F, x, y, z, yaw), skin = pick(SKIN), woman = o.woman ?? chance(0.18), shirt = o.shirt ?? pick(woman ? [0x7a3b5a, 0x2f5f6a, 0x5b4a8a, 0x8a5a3a, 0x3a4a3a, 0x222228] : SHIRTS), pants = o.pants ?? pick(PANTS);
    let ty = 1.15, hy = 1.63;
    if (woman) {
      if (o.sit) { ty = 0.98; hy = 1.46; box(b, G, 0, 0.5, 0.22, 0.4, 0.14, 0.5, shirt); box(b, G, 0, 0.25, 0.5, 0.36, 0.5, 0.16, shirt); }
      else cyl(b, G, 0, 0.5, 0, 0.5, 1.0, 0.36, shirt);
      cyl(b, G, 0, ty + 0.05, 0, 0.42, 0.62, 0.3, shirt);
      const hij = pick([0xf2efe6, 0x2a2a2e, 0xb04a6a, 0x2f6f8a, 0xd9c27a, 0x5b7a4a]);
      sph(b, G, 0, hy, 0, 0.3, 0.32, 0.29, hij); box(b, G, 0, hy - 0.3, -0.02, 0.36, 0.34, 0.2, hij); sph(b, G, 0, hy - 0.02, 0.1, 0.17, 0.2, 0.12, skin);
    } else {
      if (o.sit) { box(b, G, -0.1, 0.5, 0.24, 0.16, 0.16, 0.5, pants); box(b, G, 0.1, 0.5, 0.24, 0.16, 0.16, 0.5, pants); box(b, G, -0.1, 0.25, 0.5, 0.15, 0.5, 0.15, pants); box(b, G, 0.1, 0.25, 0.5, 0.15, 0.5, 0.15, pants); ty = 0.98; hy = 1.46; }
      else { box(b, G, -0.1, 0.42, 0, 0.17, 0.85, 0.2, pants); box(b, G, 0.1, 0.42, 0, 0.17, 0.85, 0.2, pants); }
      for (const sx of [-0.1, 0.1]) box(b, G, sx, o.sit ? 0.04 : 0.04, o.sit ? 0.62 : 0.05, 0.16, 0.08, 0.28, 0x2a2622);
      box(b, G, 0, ty, 0, 0.44, 0.62, 0.27, shirt); box(b, G, 0, ty + 0.3, 0, 0.5, 0.08, 0.3, shade(shirt, 0.92));
      sph(b, G, 0, hy, 0, 0.25, 0.28, 0.25, skin);
      const h = rnd();
      if (h < 0.28) { sph(b, G, 0, hy + 0.06, -0.01, 0.29, 0.26, 0.29, 0xf2efe6); box(b, G, 0, hy + 0.06, 0.0, 0.3, 0.05, 0.3, 0x1a1a1a); box(b, G, 0, hy - 0.2, -0.1, 0.34, 0.3, 0.1, 0xf2efe6); } // keffiyeh
      else if (h < 0.5) box(b, G, 0, hy + 0.13, 0, 0.27, 0.08, 0.28, 0xefece4);
      else if (h < 0.65) box(b, G, 0, hy + 0.13, 0, 0.27, 0.07, 0.28, 0x2a2a2e);
      else sph(b, G, 0, hy + 0.1, -0.02, 0.27, 0.14, 0.27, 0x2a2420);
    }
    box(b, G, -0.28, ty - 0.02, 0.08, 0.11, 0.55, 0.12, shirt, -0.5); box(b, G, 0.28, ty - 0.02, 0.08, 0.11, 0.55, 0.12, shirt, -0.5);
    sph(b, G, -0.28, ty - 0.29, 0.21, 0.1, 0.1, 0.1, skin); sph(b, G, 0.28, ty - 0.29, 0.21, 0.1, 0.1, 0.1, skin);
  };
  const heap = (b, F, x, y, z, r, color, n, d) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, rr = Math.sqrt(rnd()) * d; sph(b, F, x + Math.cos(a) * rr, y + r * 0.5 + (1 - rr / (d || 1)) * r * 1.1, z + Math.sin(a) * rr, r * 2, r * 2, r * 2, jit(color, 0.18)); } };
  const crate = (b, F, x, y, z, w, d, colr, fill) => { box(b, F, x, y + 0.09, z, w, 0.18, d, colr); if (fill != null) heap(b, F, x, y + 0.14, z, 0.08, fill, 4, Math.min(w, d) * 0.3); };

  /* occupied discs so stalls, cafes, shops and plants never overlap each other */
  const OC = new Map(), OCS = 8;
  const occHit = (x, z, r) => { for (let i = Math.floor((x - r - 3) / OCS); i <= Math.floor((x + r + 3) / OCS); i++) for (let j = Math.floor((z - r - 3) / OCS); j <= Math.floor((z + r + 3) / OCS); j++) { const a = OC.get(i + ',' + j); if (a) for (const o of a) if (Math.hypot(o[0] - x, o[1] - z) < o[2] + r) return true; } return false; };
  const claim = (x, z, r) => { if (occHit(x, z, r)) return false; const k = Math.floor(x / OCS) + ',' + Math.floor(z / OCS); let a = OC.get(k); if (!a) OC.set(k, (a = [])); a.push([x, z, r]); return true; };

  /* flat-coloured static flag (vertex colours, gently rippled) for bunting, boats and small details */
  const FBLK = 0x141414, FWHT = 0xf4f4f0, FGRN = 0x007a3d, FRED = 0xce1126;
  const vflag = (bd, ox, oy, oz, ux, uz, w, h, ph = 0, wv = 0.04, NCOL = 2) => {
    const nx = -uz, nz = ux, P3 = (u, v, zo = 0) => { const wave = Math.sin(u * 5 + ph) * wv * u + zo; return [ox + ux * u * w + nx * wave, oy - v * h - u * u * 0.03 * w, oz + uz * u * w + nz * wave]; };
    const cols = [FBLK, FWHT, FGRN];
    for (let r = 0; r < 3; r++) for (let c = 0; c < NCOL; c++) { const u0 = c / NCOL, u1 = (c + 1) / NCOL, v0 = r / 3, v1 = (r + 1) / 3; bd.quad(null, P3(u0, v0), P3(u1, v0), P3(u1, v1), P3(u0, v1), cols[r]); }
    for (const zo of [0.01, -0.01]) for (let c = 0; c < 2; c++) { const u0 = c * 0.125, u1 = (c + 1) * 0.125, h0 = 0.5 * (1 - u0 / 0.25), h1 = 0.5 * (1 - u1 / 0.25); bd.quad(null, P3(u0, 0.5 - h0, zo), P3(u1, 0.5 - h1, zo), P3(u1, 0.5 + h1, zo), P3(u0, 0.5 + h0, zo), FRED); }
  };
  const CATC = [0xe08a3a, 0x2b2b2e, 0x8d8d90, 0xf0ede6, 0x7a5a3a, 0xc9b79a];
  const cat = (b, x, y, z, yaw, pose) => {
    const G = frame(x, y, z, yaw), c = pick(CATC), c2 = chance(0.4) ? 0xf0ede6 : shade(c, 0.85);
    if (pose === 0) { // loaf
      sph(b, G, 0, 0.11, 0, 0.2, 0.2, 0.34, c); sph(b, G, 0, 0.2, 0.2, 0.15, 0.14, 0.14, c); box(b, G, 0, 0.1, -0.2, 0.05, 0.05, 0.22, c, 0, 0, 0);
    } else if (pose === 1) { // sitting
      sph(b, G, 0, 0.14, 0, 0.18, 0.28, 0.2, c); sph(b, G, 0, 0.32, 0.05, 0.14, 0.13, 0.13, c); box(b, G, 0.02, 0.03, -0.12, 0.05, 0.05, 0.28, c, 0, 0.3, 0);
    } else { // walking
      box(b, G, 0, 0.19, 0, 0.12, 0.13, 0.36, c); sph(b, G, 0, 0.24, 0.24, 0.12, 0.12, 0.12, c); box(b, G, 0, 0.3, -0.26, 0.04, 0.04, 0.3, c, 0.7);
      for (const sx of [-0.04, 0.04]) for (const sz of [-0.12, 0.12]) box(b, G, sx, 0.07, sz, 0.035, 0.14, 0.035, c2);
    }
    for (const sx of [-0.045, 0.045]) cone(b, G, sx, pose === 1 ? 0.41 : pose === 0 ? 0.29 : 0.31, pose === 0 ? 0.2 : pose === 1 ? 0.05 : 0.24, 0.05, 0.08, 0.04, c);
    box(b, G, 0, pose === 1 ? 0.3 : pose === 0 ? 0.2 : 0.22, pose === 1 ? 0.12 : pose === 0 ? 0.28 : 0.31, 0.06, 0.03, 0.04, 0xe8a09a);
  };
  const basket = (b, F, x, y, z, fishy = true) => {
    cyl(b, F, x, y + 0.15, z, 0.6, 0.3, 0.6, pick([0xb48a4e, 0xa5783d, 0xc99a5a])); for (const k of [0.1, 0.22]) ring(b, F, x, y + k, z, 0.62, 0.62, 3.2, 0x8a6a35, PI / 2);
    if (fishy) for (let i = 0; i < 7; i++) sph(b, F, x + R(-0.18, 0.18), y + 0.3 + R(0, 0.08), z + R(-0.18, 0.18), 0.28, 0.07, 0.09, pick([0xb9c4cc, 0x9fb0bd, 0xd8dde0, 0xc77b5a, 0xe3a83a]), 0, R(0, TAU), R(-0.3, 0.3));
  };
  const net = (b, F, x, z, w, hgt) => { // net hung on two poles to dry
    for (const sx of [-w / 2, w / 2]) cyl5(b, F, x + sx, hgt / 2, z, 0.08, hgt + 0.2, 0.08, WOOD);
    box(b, F, x, hgt, z, w, 0.04, 0.04, 0x6b5a3a); const col = pick([0x3f6277, 0x5a7d4a, 0x7a6a3a, 0x4a6a7d]);
    const rows = 5, cols = 9; for (let r = 0; r < rows; r++) box(b, F, x, hgt - 0.1 - r * 0.24, z, w * 0.96, 0.016, 0.016, col);
    for (let c = 0; c < cols; c++) box(b, F, x - w * 0.48 + (c * w * 0.96) / (cols - 1), hgt - 0.1 - (rows - 1) * 0.12, z, 0.016, (rows - 1) * 0.24, 0.016, col);
    for (let c = 0; c < 6; c++) sph(b, F, x - w * 0.45 + (c * w * 0.9) / 5, hgt - 0.05, z, 0.1, 0.1, 0.1, 0xf08a1c);
    sph(b, F, x, hgt - 1.25, z, 0.5, 0.18, 0.3, col);
  };

  /* ---------- 1. rooftop life ---------- */
  /* dynamic cloth flags: one indexed mesh, atlas of 16 flat-drawn flags (Palestine + countries that stand with it) */
  const flags = [];
  const pickFlag = (pf) => (chance(pf) ? 1 + ((rnd() * 14) | 0) : 0);
  const addFlag = (x, y, z, ux, uz, w, h, o = {}) => { flags.push({ x, y, z, ux, uz, nx: -uz, nz: ux, w, h, cell: o.cell ?? pickFlag(o.fg ?? 0.1), vert: !!o.vert, A: o.A ?? 0.1, ph: R(0, 6), sp: R(3.4, 4.8), dr: o.dr ?? 0.05, rod: o.rod }); };
  const flocks = [];
  safe('roofs', () => {
    const cand = binfo.filter((b) => b.ar > 60 && b.h < 60 && b.p.length >= 3);
    const M = Math.max(1, cand.length), pr = (cap, base) => Math.min(base, (cap / M) * 1.15);
    const pc = pr(240, 0.2), pd = pr(500, 0.45), pa = pr(250, 0.3), pl = pr(150, 0.12), pf = pr(230, 0.3), pu = 0.6;
    let nC = 0, nD = 0, nA = 0, nL = 0, nF = 0, nR = 0;
    const spot = (b, m = 1.2) => { const bb = b.bb; for (let k = 0; k < 12; k++) { const x = R(bb[0], bb[2]), z = R(bb[1], bb[3]); if (pip(b.p, x, z) && edgeD(b.p, x, z) >= m) return [x, z]; } return null; };
    const pigeon = (bd, F, x, y, z, yaw) => {
      const G = sub(F, x, y, z, yaw), c = pick([0xa7b0b8, 0xf2f2ee, 0x707982, 0xb9a89a, 0x8e98a3]);
      sph(bd, G, 0, 0.1, 0, 0.17, 0.15, 0.34, c); sph(bd, G, 0, 0.2, 0.17, 0.1, 0.1, 0.1, c); box(bd, G, 0, 0.1, -0.22, 0.1, 0.015, 0.16, shade(c, 0.8), 0.15);
    };
    const coop = (bd, x, y, z, yaw) => {
      const F = frame(x, y, z, yaw), body = pick([0xf2efe6, 0x2f6fb5, 0x3f8f5f, 0xe8e0c8, 0x7a9fc9, 0xc9a45c]), roofC = pick([0x2f6fb5, 0x3a7a4f, 0xc0392b, 0xf2efe6, 0x6b7a85]);
      for (const sx of [-0.9, 0.9]) for (const sz of [-0.65, 0.65]) box(bd, F, sx, 0.2, sz, 0.12, 0.4, 0.12, WOOD);
      box(bd, F, 0, 0.42, 0, 2.1, 0.1, 1.6, WOODL);
      box(bd, F, 0, 1.2, -0.72, 2.0, 1.6, 0.08, body); box(bd, F, -0.96, 1.15, 0, 0.08, 1.5, 1.5, body); box(bd, F, 0.96, 1.15, 0, 0.08, 1.5, 1.5, body);
      box(bd, F, 0, 0.7, 0.72, 2.0, 0.45, 0.06, shade(body, 0.92)); box(bd, F, -0.35, 0.78, 0.76, 0.55, 0.28, 0.03, 0x4a3a2a);
      for (let i = 0; i < 4; i++) box(bd, F, -0.9 + i * 0.6, 1.25, 0.74, 0.04, 0.75, 0.04, 0x555a60);
      box(bd, F, 0, 1.62, 0.74, 2.0, 0.05, 0.05, shade(body, 0.85)); box(bd, F, 0, 0.94, 0.74, 2.0, 0.04, 0.05, shade(body, 0.85)); box(bd, F, 0, 1.28, 0.74, 2.0, 0.025, 0.025, 0x555a60);
      box(bd, F, 0, 1.98, 0.04, 2.35, 0.07, 1.95, roofC, 0.17); box(bd, F, 0, 1.9, 0.85, 2.3, 0.1, 0.05, shade(roofC, 0.8), 0.17);
      box(bd, F, 0.4, 0.5, 1.06, 1.1, 0.04, 0.5, WOODL, -0.35); // landing board
      for (let k = 0; k < 2 + ((rnd() * 3) | 0); k++) pigeon(bd, F, R(-0.85, 0.85), 2.0, R(-0.6, 0.55), R(0, TAU));
      if (chance(0.5)) pigeon(bd, F, R(-0.6, 0.6), 0.5, 1.0, R(0, TAU));
    };
    const dish = (bd, x, y, z) => {
      const D = R(0.6, 1.1), F = frame(x, y + 0.85, z, PI / 4 + R(-0.35, 0.35), 0.95), col = pick([0xf0f0ec, 0xf0f0ec, 0xc9ccd0, 0xe3dccd, 0x9aa3ad]);
      cyl5(bd, frame(x, y + 0.42, z, 0), 0, 0, 0, 0.07, 0.85, 0.07, GREY);
      bowl(bd, F, 0, 0, 0, D, D * 0.45, D, col); box(bd, F, 0, D * 0.34, 0, 0.03, D * 0.68, 0.03, 0x3a3d42); box(bd, F, 0, D * 0.68, 0, 0.08, 0.1, 0.08, 0x3a3d42);
    };
    const antenna = (bd, x, y, z, yaw) => {
      const F = frame(x, y, z, yaw);
      cyl5(bd, F, 0, 1.2, 0, 0.04, 2.4, 0.04, GREY); box(bd, F, 0, 2.4, 0.1, 0.025, 0.025, 1.3, GREY);
      for (let i = 0; i < 5; i++) box(bd, F, 0, 2.4, -0.45 + i * 0.28, 1.0 - i * 0.12, 0.015, 0.015, 0xc8ccd0);
      box(bd, F, 0, 0.12, 0, 0.5, 0.06, 0.5, 0x8a8d90);
    };
    const laundry = (bd, p, q, y, sag, poles) => {
      const n = 4, pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([p[0] + (q[0] - p[0]) * t, y - Math.sin(t * PI) * sag, p[1] + (q[1] - p[1]) * t]); }
      for (let i = 0; i < n; i++) seg3(bd, null, pts[i], pts[i + 1], 0.012, 0x2a2a2e);
      if (poles) for (const e of [p, q]) cyl5(bd, null, e[0], y / 2 - 0.0, e[1], 0.05, y, 0.05, 0x8a8d90);
      const items = 4 + ((rnd() * 5) | 0), dx = q[0] - p[0], dz = q[1] - p[1], yaw = Math.atan2(dx, dz) + PI / 2;
      for (let i = 0; i < items; i++) {
        const t = (i + 0.5 + R(-0.2, 0.2)) / items, ix = p[0] + dx * t, iz = p[1] + dz * t, iy = y - Math.sin(t * PI) * sag, kind = (rnd() * 5) | 0, w = [0.42, 0.32, 0.5, 0.9, 0.26][kind], h = [0.6, 0.8, 0.8, 1.0, 0.42][kind];
        box(bd, null, ix, iy - h / 2 - 0.02, iz, 0.02, h, w, pick(CLOTHES), 0, yaw - PI / 2 + PI / 2 * 0, 0);
        _m.identity();
      }
    };
    for (const b of cand) {
      const bd = B(b.cx, b.cz), y = b.h;
      if (nC < 240 && chance(pc)) { const s = spot(b, 1.8); if (s) { coop(bd, s[0], y, s[1], R(0, TAU)); sites.coop.push([s[0], y, s[1]]); nC++; } }
      if (nD < 500 && chance(pd)) for (let k = 0; k < 1 + ((rnd() * 2.2) | 0); k++) { const s = spot(b, 1.3); if (s) { dish(bd, s[0], y, s[1]); nD++; } }
      if (nA < 250 && chance(pa)) { const s = spot(b, 1.3); if (s) { antenna(bd, s[0], y, s[1], R(0, TAU)); nA++; } }
      if (nL < 150 && chance(pl)) { const s = spot(b, 1.5); if (s) { const a = R(0, TAU), len = R(3, 5), e = [s[0] + Math.cos(a) * len, s[1] + Math.sin(a) * len]; if (pip(b.p, e[0], e[1]) && edgeD(b.p, e[0], e[1]) > 1.2) { laundry(bd, s, e, y + 1.9, 0.12, true); nL++; } } }
      if (nF < 230 && chance(pf)) for (let k = 0; k < (chance(0.3) ? 2 : 1); k++) {
        const s = spot(b, 1.5); if (!s) continue;
        const big = b.h > 9 && chance(0.45), ph = big ? R(5, 7) : R(3.2, 4), w = big ? R(3, 4.4) : R(1.7, 2.6), rdd = roadAt(s[0], s[1]);
        let a = R(0, TAU); if (rdd) a = Math.atan2(rdd.s.bz - rdd.s.az, rdd.s.bx - rdd.s.ax) + (chance(0.5) ? 0 : PI);
        cyl5(bd, null, s[0], y + ph / 2, s[1], 0.06, ph, 0.06, 0xb9bcbf); sph(bd, null, s[0], y + ph + 0.03, s[1], 0.12, 0.12, 0.12, 0xd9b04a);
        addFlag(s[0], y + ph - 0.04, s[1], Math.cos(a), Math.sin(a), w, w / 1.75, { fg: 0.1, A: 0.13 }); nF++; sites.flag.push([s[0], y + ph, s[1]]);
      }
      if (b.style === 4 && nR < 60 && chance(pu)) {
        nR++;
        const vs = b.p.slice(0, 6);
        for (const v of vs) {
          const dx = b.cx - v[0], dz = b.cz - v[1], l = Math.hypot(dx, dz) || 1, x = v[0] + (dx / l) * 0.7, z = v[1] + (dz / l) * 0.7, F = frame(x, y, z, R(0, TAU));
          box(bd, F, 0, 0.45, 0, 0.3, 0.9, 0.3, 0x9b978f);
          for (let k = 0; k < 4; k++) box(bd, F, Math.cos(k * 1.57) * 0.1, 1.2, Math.sin(k * 1.57) * 0.1, 0.025, 1.5, 0.025, 0x7a4a32, R(-0.08, 0.08), 0, R(-0.08, 0.08));
        }
      }
      // roof stuff is rooted at roof level; flocks circle a few coop roofs
    }
    // pigeon flocks above some coops
    const cs = sites.coop.filter(() => chance(0.1)).slice(0, 7);
    for (const [x, y, z] of cs) flocks.push({ x, y: y + R(9, 15), z, rad: R(13, 24), w: R(0.35, 0.6) * (chance(0.5) ? 1 : -1), ph: R(0, TAU), n: 7 });
    count('coops', nC); count('dishes', nD); count('antennas', nA); count('roofLaundry', nL); count('roofFlags', nF); count('rebarBuildings', nR);
  });

  /* alley laundry lines and festival bunting across streets */
  const bulbs = new MB(), glowB = new MB(); // glowB: flat additive light panels (night only, invisible by day)
  safe('acrossStreets', () => {
    let nLine = 0, nBun = 0, nLan = 0;
    const lenTot = roads.filter((r) => r.w < 14).reduce((a, r) => a + roadLen(r), 0) || 1;
    const pL = clamp((110 * 70) / lenTot, 0.05, 0.6), pB = clamp((320 * 90) / lenTot, 0.05, 0.85);
    for (const r of roads) {
      if (r.w >= 14) continue;
      walkRoad(r, () => R(28, 80), (x, z, tx, tz) => {
        const nx = -tz, nz = tx, mode = rnd();
        if (mode > pL + pB) return;
        const dl = rayWall(x, z, -nx, -nz, r.w / 2 + 9), dr = rayWall(x, z, nx, nz, r.w / 2 + 9);
        if (dl < 0 || dr < 0 || dl + dr > 22) return;
        const A = [x - nx * (dl - 0.15), z - nz * (dl - 0.15)], Bp = [x + nx * (dr - 0.15), z + nz * (dr - 0.15)];
        const bl = bldAt(x - nx * (dl + 0.5), z - nz * (dl + 0.5)), br = bldAt(x + nx * (dr + 0.5), z + nz * (dr + 0.5));
        if (!bl || !br) return;
        const hMin = Math.min(bl.h, br.h), bd = B(x, z);
        if (mode < pL && r.w <= 8) {
          if (nLine >= 110 || hMin < 7) return;
          const y = R(4.0, Math.min(5.6, hMin - 1.4)), n = 4, pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([A[0] + (Bp[0] - A[0]) * t, y - Math.sin(t * PI) * 0.35, A[1] + (Bp[1] - A[1]) * t]); }
          for (let i = 0; i < n; i++) seg3(bd, null, pts[i], pts[i + 1], 0.012, 0x2a2a2e);
          for (const e of [A, Bp]) box(bd, null, e[0], y - 0.1, e[1], 0.14, 0.2, 0.14, 0x6b6258);
          const items = 3 + ((rnd() * 5) | 0), dx = Bp[0] - A[0], dz = Bp[1] - A[1], yaw = Math.atan2(dx, dz);
          for (let i = 0; i < items; i++) { const t = (i + 0.7) / (items + 0.4), iy = y - Math.sin(t * PI) * 0.35, kind = (rnd() * 4) | 0, w = [0.42, 0.32, 0.5, 0.8][kind], h = [0.6, 0.8, 0.8, 1.0][kind]; box(bd, null, A[0] + dx * t, iy - h / 2, A[1] + dz * t, 0.02, h, w, pick(CLOTHES), 0, yaw, 0); }
          nLine++; count('alleyLaundry');
        } else if (mode >= pL && nBun < 360 && hMin > 6.5 && r.w >= 5) {
          const y = clamp(hMin - 2.2, 5.0, 6.3), len = dist2(A[0], A[1], Bp[0], Bp[1]), dx = Bp[0] - A[0], dz = Bp[1] - A[1], sag = 0.45 + len * 0.02, ux = dx / len, uz = dz / len;
          const P3 = (t) => [A[0] + dx * t, y - Math.sin(t * PI) * sag, A[1] + dz * t];
          for (let i = 0; i < 8; i++) seg3(bd, null, P3(i / 8), P3((i + 1) / 8), 0.015, 0x2a2a2e);
          const kindR = rnd(), lantern = kindR > 0.8 && nLan < 26;
          if (kindR < 0.62) { // strung Palestinian flags
            const n = Math.max(5, Math.floor(len / 1.15)), ph = R(0, 6);
            for (let i = 0; i < n; i++) { const t0 = (i + 0.08) / n, p0 = P3(t0); vflag(bd, p0[0], p0[1] - 0.02, p0[2], ux, uz, (len / n) * 0.82, 0.42, ph + i, 0.035, 2); }
          } else if (kindR < 0.62) { // pennants in the Palestinian colours
            const n = Math.max(6, Math.floor(len / 0.62)), cols = [0x141414, 0xf4f4f0, 0x007a3d, 0xce1126], off = (rnd() * 4) | 0;
            for (let i = 0; i < n; i++) { const p = P3((i + 0.5) / n); bd.tri(null, [p[0] - ux * 0.22, p[1], p[2] - uz * 0.22], [p[0] + ux * 0.22, p[1], p[2] + uz * 0.22], [p[0], p[1] - 0.55, p[2]], cols[(i + off) % 4]); }
          } else if (!lantern) { // festival pennants with bulbs
            const n = Math.max(6, Math.floor(len / 0.62)), cols = [0xd23b3b, 0xf1c232, 0x2f9e5f, 0x2f64b0, 0xf4f0e6, 0xd9602c, 0x8a3a8a], off = (rnd() * cols.length) | 0, lit = chance(0.45);
            for (let i = 0; i < n; i++) {
              const p = P3((i + 0.5) / n), c = cols[(i + off) % cols.length];
              bd.tri(null, [p[0] - ux * 0.22, p[1], p[2] - uz * 0.22], [p[0] + ux * 0.22, p[1], p[2] + uz * 0.22], [p[0], p[1] - 0.55, p[2]], c);
              if (lit && i % 2 === 0) { _m.compose(_v.set(p[0], p[1] - 0.05, p[2]), _q.identity(), _s.set(0.1, 0.1, 0.1)); bulbs.put(P.s0, _m, hc(0xffffff)); }
            }
          } else { // Ramadan: fawanees lanterns and crescents
            const n = Math.max(4, Math.floor(len / 1.7)), LC = [0xc0392b, 0x1f7a4a, 0xd9a21b, 0x2f64b0, 0x8a3a8a];
            for (let i = 0; i < n; i++) {
              const p = P3((i + 0.5) / n);
              if (i % 3 === 2) { // crescent and star in glowing gold
                _m.compose(_v.set(p[0], p[1] - 0.45, p[2]), _q.setFromEuler(_e.set(0, Math.atan2(ux, uz) + PI / 2, 0.5)), _s.set(0.55, 0.55, 0.55)); bulbs.put(P.arc, _m, hc(0xffc83a));
                _m.compose(_v.set(p[0] + ux * 0.05, p[1] - 0.45, p[2] + uz * 0.05), _q.setFromEuler(_e.set(0, Math.atan2(ux, uz) + PI / 2, 0)), _s.set(0.12, 0.12, 0.05)); bulbs.put(P.s0, _m, hc(0xffd84a));
                seg3(bd, null, p, [p[0], p[1] - 0.2, p[2]], 0.012, 0x2a2a2e);
              } else {
                const c = LC[(rnd() * LC.length) | 0], ly = p[1] - 0.55;
                seg3(bd, null, p, [p[0], ly + 0.45, p[2]], 0.012, 0x2a2a2e); cone(bd, null, p[0], ly + 0.38, p[2], 0.3, 0.16, 0.3, c); sph(bd, null, p[0], ly + 0.47, p[2], 0.07, 0.07, 0.07, 0xd9b04a);
                for (const [qx, qz] of [[0.1, 0.1], [-0.1, 0.1], [0.1, -0.1], [-0.1, -0.1]]) box(bd, null, p[0] + qx, ly + 0.15, p[2] + qz, 0.025, 0.4, 0.025, 0xd9b04a);
                cone(bd, null, p[0], ly - 0.12, p[2], 0.26, 0.14, 0.26, c, PI);
                _m.compose(_v.set(p[0], ly + 0.15, p[2]), _q.identity(), _s.set(0.2, 0.34, 0.2)); bulbs.put(P.cyl, _m, hc(0xffb840));
              }
            }
            nLan++; sites.lantern.push([x, y, z, tx, tz]);
          }
          nBun++; count('bunting'); sites.bunting.push([x, y, z, tx, tz]);
        }
      });
    }
  });

  /* ---------- street flags on poles ---------- */
  safe('streetFlags', () => {
    const rs = roads.filter((r) => r.w >= 6), tot = rs.reduce((a, r) => a + roadLen(r), 0) || 1, p = clamp((1500 * 45) / tot, 0.2, 0.95);
    let n = 0;
    for (const r of rs) walkRoad(r, () => R(28, 60), (x, z, tx, tz) => {
      if (n >= 1500 || !chance(p)) return;
      const side = chance(0.5) ? 1 : -1, off = r.w / 2 + 1.9, px = x - tz * off * side, pz = z + tx * off * side;
      if (!free(px, pz, 0.8, 1.2)) return;
      cyl5(B(px, pz), null, px, 3.8 + SY, pz, 0.1, 7.6, 0.1, 0x9aa0a6);
      const big = chance(0.4), w = big ? 3.2 : 2.3; sph(B(px, pz), null, px, 7.65 + SY, pz, 0.2, 0.2, 0.2, 0xd9b04a);
      addFlag(px, 7.5 + SY, pz, tz * side, -tx * side, w, w / 1.7, { fg: 0.12, A: 0.14 });
      if (chance(0.7)) { const w2 = R(1.3, 1.7), y2 = R(4.4, 5.2) + SY; seg3(B(px, pz), null, [px, y2, pz], [px - tz * side * (w2 + 0.1), y2 + 0.04, pz + tx * side * (w2 + 0.1)], 0.035, 0x9aa0a6); addFlag(px, y2, pz, -tz * side, tx * side, w2, w2 / 1.62, { fg: 0.12, A: 0.1 }); n++; }
      n++; sites.flag.push([px, 7, pz]);
    });
    count('streetFlags', n);
  });

  /* ---------- 2. markets, cafes ---------- */
  const fishMark = marks.fish_market;
  const stall = (b, x, z, yaw, kind) => {
    const F = frame(x, SY, z, yaw), [c1, c2] = kind === 'fish' ? [0x2f6fb5, 0xf3ead6] : pick(AWN);
    for (const sx of [-1.3, 1.3]) { box(b, F, sx, 1.15, 0.85, 0.07, 2.3, 0.07, WOOD); box(b, F, sx, 1.35, -0.85, 0.07, 2.7, 0.07, WOOD); }
    for (let k = 0; k < 7; k++) { box(b, F, -1.2 + k * 0.4, 2.5, 0, 0.4, 0.035, 2.3, k % 2 ? c2 : c1, 0.2); box(b, F, -1.2 + k * 0.4, 2.2, 1.13, 0.4, k % 2 ? 0.18 : 0.26, 0.03, k % 2 ? c2 : c1, 0.1); }
    box(b, F, 0, 0.8, 0.3, 2.5, 0.07, 0.95, kind === 'fish' ? 0xdfe6ea : WOODL);
    for (const sx of [-1.15, 1.15]) for (const sz of [-0.1, 0.65]) box(b, F, sx, 0.4, sz, 0.06, 0.8, 0.06, WOOD);
    box(b, F, 0, 0.25, 0.3, 2.2, 0.05, 0.8, WOOD);
    if (kind === 'fish') {
      for (let k = 0; k < 3; k++) {
        const cx = -0.8 + k * 0.8; box(b, F, cx, 0.9, 0.3, 0.72, 0.16, 0.6, pick([0xf2f2ee, 0x7fb6d6, 0xf2f2ee])); box(b, F, cx, 0.99, 0.3, 0.62, 0.03, 0.5, 0xdbeef6);
        for (let f = 0; f < 5; f++) sph(b, F, cx + R(-0.25, 0.25), 1.04, 0.3 + R(-0.18, 0.18), 0.3, 0.07, 0.08, pick([0xb9c4cc, 0x9fb0bd, 0xd8dde0, 0xc77b5a]), 0, R(0, TAU), 0);
      }
      for (let k = 0; k < 3; k++) sph(b, F, -0.9 + k * 0.9, 2.05, 0.95, 0.07, 0.3, 0.05, 0xb9c4cc);
      basket(b, F, -1.75, 0, 0.5); basket(b, F, 1.75, 0, 0.7); basket(b, F, 1.65, 0.3, 0.7);
    } else {
      for (let k = 0; k < 4; k++) crate(b, F, -0.9 + k * 0.6, 0.84, 0.3, 0.5, 0.4, WOOD, pick(FRUIT));
      for (let k = 0; k < 2; k++) crate(b, F, 1.7 - k * 3.4, 0, 0.55, 0.55, 0.4, WOOD, pick(FRUIT));
      const wx = chance(0.5) ? 1.9 : -1.9; for (const [dx, dz] of [[0, 0], [0.34, 0], [-0.34, 0], [0.17, 0.0], [-0.17, 0], [0, 0.1]]) sph(b, F, wx + dx * 0.9, 0.17 + (dz ? 0.24 : 0), -0.2 + (dz ? 0 : 0.05), 0.34, 0.34, 0.34, jit(0x3d7a3a, 0.25));
      box(b, F, 0.0, 0.3, -0.62, 0.55, 0.3, 0.4, WOOD); box(b, F, 0.0, 0.6, -0.62, 0.55, 0.3, 0.4, WOODL);
      for (let k = 0; k < 3; k++) { const hx = -0.8 + k * 0.8; box(b, F, hx, 2.12, 1.0, 0.02, 0.1, 0.02, 0x333333); for (let t = 0; t < 4; t++) sph(b, F, hx + (t - 1.5) * 0.06, 1.95 - t * 0.02, 1.0 + (t % 2) * 0.03, 0.07, 0.26, 0.07, kind === 'veg' ? 0xd23f2f : 0xf2d325, 0, 0, (t - 1.5) * 0.18); }
    }
    if (chance(0.75)) person(b, F, R(-0.6, 0.6), 0, -0.4, R(-0.2, 0.2), { sit: false });
    for (const bx of [-0.7, 0.7]) { _m.compose(_v.set(bx, 2.0, 1.12), _q.identity(), _s.set(0.24, 0.24, 0.24)); _m.premultiply(F); bulbs.put(P.s0, _m, hc(0xffffff)); }
    return F;
  };
  const handcart = (b, x, z, yaw) => {
    const F = frame(x, SY, z, yaw);
    box(b, F, 0, 0.78, 0, 0.95, 0.1, 1.7, WOODL);
    for (const sx of [-0.47, 0.47]) box(b, F, sx, 0.95, 0, 0.04, 0.25, 1.7, WOOD); box(b, F, 0, 0.95, 0.85, 0.95, 0.25, 0.04, WOOD); box(b, F, 0, 0.95, -0.85, 0.95, 0.25, 0.04, WOOD);
    for (const sx of [-0.55, 0.55]) { cyl(b, F, sx, 0.4, 0.15, 0.8, 0.07, 0.8, 0x1d1d1f, 0, 0, PI / 2); cyl(b, F, sx, 0.4, 0.15, 0.3, 0.09, 0.3, 0xb8bcc0, 0, 0, PI / 2); }
    for (const sx of [-0.35, 0.35]) box(b, F, sx, 0.8, -1.4, 0.05, 0.05, 1.2, WOOD, 0.1);
    box(b, F, 0, 0.35, -0.95, 0.7, 0.05, 0.06, WOOD);
    const kind = (rnd() * 3) | 0;
    if (kind === 0) { for (let k = 0; k < 6; k++) sph(b, F, R(-0.25, 0.25), 1.15 + (k > 3 ? 0.25 : 0), R(-0.6, 0.6), 0.34, 0.34, 0.34, jit(0x3d7a3a, 0.25)); }
    else heap(b, F, 0, 0.88, 0, 0.1, pick(FRUIT), 11, 0.4);
    if (chance(0.4)) { cyl(b, F, 0.45, 1.5, 0.7, 0.04, 1.6, 0.04, 0xcfcfcf); cone(b, F, 0.45, 2.3, 0.7, 2.0, 0.45, 2.0, pick([0xe0a526, 0xc8452f, 0x3b6ea5, 0xf0ead8])); }
  };
  const cafeSet = (b, x, z, yaw, parasol, y0 = SY) => {
    const F = frame(x, y0, z, yaw);
    cyl(b, F, 0, 0.72, 0, 0.72, 0.04, 0.72, pick([0xf1f1ec, 0xe3d9c0, 0x8a6a45])); cyl5(b, F, 0, 0.36, 0, 0.06, 0.72, 0.06, 0xdadad4); cyl(b, F, 0, 0.02, 0, 0.45, 0.03, 0.45, 0xdadad4);
    const cc = pick(PLASTIC), n = 2 + ((rnd() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R(-0.3, 0.3), G = sub(F, Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72, a + PI);
      if(i<2 && chance(.58))person(b,G,0,0,0,0,{sit:true});
      box(b, G, 0, 0.45, 0, 0.42, 0.04, 0.42, cc); box(b, G, 0, 0.68, -0.2, 0.42, 0.42, 0.04, cc);
      for (const sx of [-0.18, 0.18]) for (const sz of [-0.18, 0.18]) box(b, G, sx, 0.22, sz, 0.035, 0.45, 0.035, shade(cc, 0.8));
    }
    if (parasol) {
      const [c1, c2] = pick(AWN), G = sub(F, 0, 0, 0), top = 2.35, r = 1.25;
      cyl5(b, G, 0, top / 2, 0, 0.05, top, 0.05, 0xdadad4);
      for (let k = 0; k < 8; k++) { const a0 = (k / 8) * TAU, a1 = ((k + 1) / 8) * TAU; b.tri(G, [0, top + 0.35, 0], [Math.sin(a0) * r, top, Math.cos(a0) * r], [Math.sin(a1) * r, top, Math.cos(a1) * r], k % 2 ? c2 : c1); }
    }
  };
  const runMarkets = () => safe('markets', () => {
    const el = roads.filter((r) => r.w < 12 && r.w >= 4.5), tot = el.reduce((a, r) => a + roadLen(r), 0) || 1, pM = clamp((38 * 90) / tot, 0.05, 0.6);
    let nS = 0, nCart = 0, nSite = 0;
    const parkedCarts = [];
    for (const r of el) walkRoad(r, () => R(60, 120), (x, z, tx, tz) => {
      const nearFish = fishMark && dist2(x, z, fishMark[0], fishMark[1]) < 170;
      if (nS >= 85 || !chance(nearFish ? 0.8 : pM)) return;
      const side = chance(0.5) ? 1 : -1, off = r.w / 2 + 1.1, yaw = Math.atan2(-(-tz) * side, -(tx) * side), kinds = nearFish ? ['fish', 'fish', 'veg'] : ['fruit', 'veg', 'fruit'];
      let placed = 0;
      for (let i = 0; i < 4; i++) {
        const px = x + tx * i * 3.3 - tz * off * side, pz = z + tz * i * 3.3 + tx * off * side;
        if (!free(px, pz, 1.5, 0.6) || !free(px + tx * 1.3, pz + tz * 1.3, 0.6, 0.4) || !free(px - tx * 1.3, pz - tz * 1.3, 0.6, 0.4) || !claim(px, pz, 1.8)) continue;
        stall(B(px, pz), px, pz, yaw, pick(kinds)); nS++; placed++;
        if (placed === 1) sites.market.push([px, pz, yaw]);
      }
      if (!placed) return; nSite++;
      const cx = x + tx * 14.5 - tz * (r.w / 2 + 0.9) * side, cz = z + tz * 14.5 + tx * (r.w / 2 + 0.9) * side;
      if (free(cx, cz, 1.2, 0.2) && chance(0.7) && claim(cx, cz, 1.3)) { handcart(B(cx, cz), cx, cz, Math.atan2(tx, tz)); nCart++; }
      if (chance(0.25)) parkedCarts.push([x - tx * 5 - tz * (r.w / 2 + 0.9) * side, z - tz * 5 + tx * (r.w / 2 + 0.9) * side, Math.atan2(tx, tz)]);
    });
    sites.parkedCarts = parkedCarts;
    count('stalls', nS); count('marketSites', nSite); count('handcarts', nCart);
    // sidewalk fruit stands and cafes against the walls
    let nF = 0, nCaf = 0, nSets = 0;
    for (const e of edges) {
      if (e.b.h < 4) continue;
      if (nF < 60 && e.gap > 1.4 && chance(0.028)) {
        const [x, z] = onEdge(e, e.L * R(0.3, 0.7), 0.65);
        if (free(x, z, 0.6, 0.6) && claim(x, z, 1.3)) {
          const b = B(x, z), F = frame(x, SY, z, e.yaw);
          box(b, F, 0, 0.3, -0.15, 1.7, 0.6, 0.6, WOOD); box(b, F, 0, 0.55, 0.15, 1.7, 0.1, 0.55, WOODL, -0.25);
          for (let k = 0; k < 3; k++) heap(b, F, -0.55 + k * 0.55, 0.64, 0.1, 0.085, pick(FRUIT), 6, 0.2);
          sph(b, F, 1.2, 0.17, 0.2, 0.34, 0.34, 0.34, 0x3d7a3a); sph(b, F, 1.45, 0.17, 0.1, 0.34, 0.34, 0.34, 0x4a8a44);
          nF++;
        }
      }
      if (nCaf < 70 && e.L > 6 && e.gap > 1.7 && chance(0.055)) {
        let did = 0; const m = 2 + ((rnd() * 3) | 0), t0 = R(1.2, Math.max(1.3, e.L - 1.2 - m * 2.4));
        for (let k = 0; k < m; k++) {
          const [x, z] = onEdge(e, t0 + k * 2.4, R(1.15, 1.5));
          if (!free(x, z, 0.8, 0.5) || !claim(x, z, 1.0)) continue;
          cafeSet(B(x, z), x, z, R(0, TAU), chance(0.55)); did++;
        }
        if (did) { nCaf++; nSets += did; sites.cafe.push([e.mx + e.nx * 1.3, e.mz + e.nz * 1.3]); }
      }
    }
    count('fruitStands', nF); count('cafeSites', nCaf); count('cafeSets', nSets);
  });

  /* ---------- 6. shopfronts with Arabic signs ---------- */
  const WORDS = ['سوبرماركت', 'مخبز', 'صيدلية', 'حلويات', 'خضار', 'فلافل', 'أسماك', 'ملابس', 'كهربائيات', 'مكتبة', 'كافيه', 'مثلجات', 'عصير', 'مطعم', 'كنافة', 'بوظة', 'سمك', 'بطيخ', 'فخار', 'صابون', 'حلاقة', 'قهوة', 'شاي', 'زيتون', 'فراولة'];
  const WI = (w) => WORDS.indexOf(w);
  const SIGNC = [[0x1f6a46, 0xffffff], [0x9b2d2d, 0xffffff], [0x1f4f86, 0xffffff], [0xf0c43a, 0x1a1a1a], [0xf1e6cc, 0x1f5a3a], [0x1d6f78, 0xffffff], [0xf5f5f0, 0x1f3f6b]];
  const sigPos = [], sigUv = [], sigNor = [];
  let atlas = null, sigMat = null;
  const COLS = 4, ROWS = 13;
  safe('atlas', () => {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = ROWS * 64; const g = cv.getContext('2d');
    WORDS.forEach((w, i) => {
      for (let v = 0; v < 2; v++) {
        const cell = i * 2 + v, cx = (cell % COLS) * 256, cy = Math.floor(cell / COLS) * 64, [bg, fg] = SIGNC[(i + v * 3) % SIGNC.length];
        g.fillStyle = '#' + bg.toString(16).padStart(6, '0'); g.fillRect(cx, cy, 256, 64);
        g.strokeStyle = '#' + fg.toString(16).padStart(6, '0'); g.lineWidth = 3; g.strokeRect(cx + 5, cy + 5, 246, 54); g.fillStyle = '#' + fg.toString(16).padStart(6, '0'); g.fillRect(cx + 12, cy + 11, 6, 6); g.fillRect(cx + 238, cy + 11, 6, 6); g.fillRect(cx + 12, cy + 47, 6, 6); g.fillRect(cx + 238, cy + 47, 6, 6);
        g.fillStyle = '#' + fg.toString(16).padStart(6, '0'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
        let fs = 40; g.font = `bold ${fs}px "Geeza Pro","Segoe UI",Tahoma,Arial,sans-serif`;
        while (g.measureText(w).width > 220 && fs > 18) { fs -= 2; g.font = `bold ${fs}px "Geeza Pro","Segoe UI",Tahoma,Arial,sans-serif`; }
        g.fillText(w, cx + 128, cy + 35);
      }
    });
    atlas = new THREE.CanvasTexture(cv); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4; atlas.generateMipmaps = true;
    sigMat = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.6, metalness: 0, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0, side: THREE.DoubleSide });
    night.push(sigMat);
  });
  const signQuad = (F, w, h, cell, y0, zOff) => {
    const cx = cell % COLS, cy = Math.floor(cell / COLS), u0 = cx / COLS, u1 = (cx + 1) / COLS, v1 = 1 - cy / ROWS, v0 = 1 - (cy + 1) / ROWS;
    const P4 = [[-w / 2, y0, zOff], [w / 2, y0, zOff], [w / 2, y0 + h, zOff], [-w / 2, y0 + h, zOff]].map((q) => { _v.set(q[0], q[1], q[2]).applyMatrix4(F); return [_v.x, _v.y, _v.z]; });
    _v.set(0, 0, 1).transformDirection(F); const n = [_v.x, _v.y, _v.z], uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { sigPos.push(...P4[i]); sigUv.push(...uv[i]); sigNor.push(...n); }
  };
  safe('shops', () => {
    let n = 0, nOpen = 0, nTank = 0, nAwn = 0, nSF = 0;
    const cap = 460, pS = clamp((cap / Math.max(1, edges.length)) * 1.6, 0.03, 0.45);
    for (const e of edges) {
      if (n >= cap) break;
      if (e.b.h < 4.5 || e.L < 4.5 || (e.L > 7.5 && e.L < 10.5) || !chance(pS)) continue;
      const w = Math.min(2.6, e.L - 1.5);
      let t = e.L / 2; if (e.L > 7.5) t = chance(0.5) ? 1.1 + w / 2 : e.L - 1.1 - w / 2;
      const [x, z] = onEdge(e, t, 0.1), rd = roadAt(x + e.nx * 0.8, z + e.nz * 0.8);
      if (!rd || rd.gap < 0.2) continue;
      if (!claim(x + e.nx * 0.7, z + e.nz * 0.7, w / 2 + 0.8)) continue;
      e.shop = true;
      const bd = B(x, z), F = frame(x, SY, z, e.yaw), pastel = pick(PASTEL), open = chance(0.35), word = (rnd() * WORDS.length) | 0, cell = word * 2 + ((rnd() * 2) | 0);
      box(bd, F, -(w / 2 + 0.07), 1.3, 0.07, 0.12, 2.6, 0.14, 0x6b6258); box(bd, F, w / 2 + 0.07, 1.3, 0.07, 0.12, 2.6, 0.14, 0x6b6258);
      box(bd, F, 0, 2.7, 0.12, w + 0.3, 0.38, 0.3, shade(pastel, 0.8)); // roller housing
      if (open) {
        box(bd, F, 0, 1.15, 0.02, w, 2.3, 0.06, 0x2a2522); box(bd, F, 0, 2.28, 0.09, w, 0.42, 0.06, pastel);
        for (let k = 0; k < 2; k++) for (let j = 0; j < Math.floor(w / 0.55); j++) box(bd, F, -w / 2 + 0.3 + j * 0.55, 0.8 + k * 0.6, 0.14, 0.32, 0.3, 0.18, pick([0xd9602c, 0xf2d325, 0x3a86c8, 0xeee8d8, 0xb04bd0, 0x59b36b]));
        box(bd, F, 0, 0.45, 0.35, w * 0.9, 0.9, 0.5, WOOD); box(bd, F, 0, 0.92, 0.35, w * 0.95, 0.05, 0.56, WOODL); nOpen++;
        for (let j = 0; j < Math.floor(w / 0.7); j++) cyl5(bd, F, -w / 2 + 0.4 + j * 0.7, 2.05, 0.2, 0.03, 0.4, 0.03, 0x9aa0a6); // hanging goods
      } else {
        box(bd, F, 0, 1.28, 0.06, w, 2.5, 0.1, pastel);
        for (let k = 0; k < 6; k++) box(bd, F, 0, 0.3 + k * 0.4, 0.115, w - 0.04, 0.04, 0.04, shade(pastel, 0.8));
        box(bd, F, w * 0.3, 0.9, 0.14, 0.06, 0.25, 0.04, 0x333333); box(bd, F, 0, 0.08, 0.13, w, 0.16, 0.05, shade(pastel, 0.65));
      }
      { // night: warm shop light spilling onto the pavement, TV-blue or white in a few
        const kk = rnd(), gc = kk < 0.1 ? 0x5a86e8 : kk < 0.18 ? 0xcfe0ff : pick([0xffc070, 0xffd890, 0xffb860, 0xf5c880]);
        if (open || chance(0.45)) { box(glowB, F, 0, 1.3, 0.2, w * 0.86, open ? 1.5 : 1.0, 0.02, gc); box(glowB, F, 0, 0.03, 1.15, w + 1.0, 0.012, 2.3, shade(gc, 0.45)); }
      }
      box(bd, F, 0, 3.12, 0.1, w + 0.38, 0.62, 0.1, 0x2a2a2e);
      if (atlas) signQuad(F, w + 0.3, 0.55, cell, 2.86, 0.165);
      // striped canvas awning over some shopfronts (kept inside the claimed frontage)
      if (w > 1.8 && chance(0.38)) {
        const [c1, c2] = pick(AWN), m = Math.max(4, Math.floor((w + 0.4) / 0.32));
        for (let k = 0; k < m; k++) { const sx = -(w + 0.4) / 2 + (k + 0.5) * ((w + 0.4) / m); box(bd, F, sx, 2.55, 0.62, (w + 0.4) / m, 0.035, 1.2, k % 2 ? c2 : c1, 0.38); box(bd, F, sx, 2.22, 1.17, (w + 0.4) / m, k % 2 ? 0.14 : 0.2, 0.03, k % 2 ? c2 : c1); }
        for (const sx of [-1, 1]) seg3(bd, F, [sx * (w / 2 + 0.2), 2.62, 0.1], [sx * (w / 2 + 0.2), 2.2, 1.15], 0.03, 0x555a60);
        nAwn++;
      }
      if (chance(0.3)) { const sx = chance(0.5) ? 1 : -1, tx2 = sx * (w / 2 + 0.75); cyl(bd, F, tx2, 0.55, 0.45, 0.85, 1.1, 0.85, pick([0x2e6db5, 0x1f1f22, 0xe8e8e0])); cyl(bd, F, tx2, 1.12, 0.45, 0.3, 0.06, 0.3, 0x2a2a2e); nTank++; }
      if (chance(0.25)) { const sx = chance(0.5) ? 1 : -1; crate(bd, F, sx * (w / 2 + 0.7), 0, 0.5, 0.5, 0.4, pick([0x2f6fb5, 0xd9602c, 0xf1f1ec]), pick(FRUIT)); }
      if (chance(0.15) && w > 2) { box(bd, F, -w / 2 - 0.45, 0.4, 0.5, 0.08, 0.8, 0.5, 0xd9d4c8); }
      // a Palestinian flag on a bracket above the sign
      if (chance(0.8)) {
        const ux = e.nz, uz = -e.nx, side = chance(0.5) ? 1 : -1, bx = x + e.tx * side * (w / 2 + 0.05), bz = z + e.tz * side * (w / 2 + 0.05);
        seg3(bd, null, [bx, SY + 3.35, bz], [bx + e.nx * 0.85, SY + 3.8, bz + e.nz * 0.85], 0.035, 0xb9bcbf);
        addFlag(bx + e.nx * 0.85, SY + 3.8, bz + e.nz * 0.85, ux, uz, 1.35, 0.82, { fg: 0.15, A: 0.08, dr: 0.04 }); nSF++;
      }
      n++; sites.shop.push([x, z, e.yaw]);
    }
    count('shopfronts', n); count('openShops', nOpen); count('doorTanks', nTank); count('shopAwnings', nAwn); count('shopFlags', nSF);
  });
  runMarkets();

  /* ---------- 6b. famous Gaza street food and crafts: knafeh, falafel/ful, sugarcane juice, tea and coffee, watermelon,
     strawberries, pottery, olive oil and soap, ice cream; plus street cats ---------- */
  const booth = (b, F, c1, c2, top) => {
    for (const sx of [-1.3, 1.3]) { box(b, F, sx, 1.15, 0.85, 0.07, 2.3, 0.07, WOOD); box(b, F, sx, 1.35, -0.85, 0.07, 2.7, 0.07, WOOD); sph(b, F, sx, 2.33, 0.85, 0.1, 0.1, 0.1, shade(WOOD, 0.8)); }
    for (let k = 0; k < 7; k++) { box(b, F, -1.2 + k * 0.4, 2.5, 0, 0.4, 0.035, 2.3, k % 2 ? c2 : c1, 0.2); box(b, F, -1.2 + k * 0.4, 2.2, 1.13, 0.4, k % 2 ? 0.14 : 0.24, 0.03, k % 2 ? c2 : c1, 0.1); }
    box(b, F, 0, 0.8, 0.3, 2.5, 0.07, 0.95, top ?? WOODL);
    for (const sx of [-1.15, 1.15]) for (const sz of [-0.1, 0.65]) box(b, F, sx, 0.4, sz, 0.06, 0.8, 0.06, WOOD);
    box(b, F, 0, 0.25, 0.3, 2.2, 0.05, 0.8, WOOD);
    for (const bx of [-0.7, 0.7]) { _m.compose(_v.set(bx, 2.0, 1.12), _q.identity(), _s.set(0.2, 0.2, 0.2)); _m.premultiply(F); bulbs.put(P.s0, _m, hc(0xffffff)); }
  };
  const dallah = (b, F, x, y, z, s, col) => { cone(b, F, x, y + 0.2 * s, z, 0.34 * s, 0.4 * s, 0.34 * s, col); cyl(b, F, x, y + 0.46 * s, z, 0.1 * s, 0.14 * s, 0.1 * s, col); sph(b, F, x, y + 0.56 * s, z, 0.14 * s, 0.1 * s, 0.14 * s, shade(col, 0.85)); box(b, F, x + 0.2 * s, y + 0.32 * s, z, 0.24 * s, 0.04 * s, 0.04 * s, col, 0, 0, 0.7); ring(b, F, x - 0.17 * s, y + 0.3 * s, z, 0.28 * s, 0.28 * s, 1, shade(col, 0.8)); };
  const melon = (b, F, x, y, z, s) => { const k = rnd(), c = k < 0.4 ? 0x2f6a2c : k < 0.75 ? 0x4f9a3a : 0x3f8a36; sph1(b, F, x, y, z, 0.5 * s, 0.44 * s, 0.46 * s, jit(c, 0.1), 0, R(0, TAU), 0); for (let k = 0; k < 3; k++) sph(b, F, x + R(-0.15, 0.15) * s, y + R(-0.05, 0.1) * s, z + R(-0.12, 0.12) * s, 0.2 * s, 0.1 * s, 0.2 * s, shade(c, 0.62)); };
  const pot = (b, F, x, y, z, s, c) => { sph1(b, F, x, y + 0.3 * s, z, 0.55 * s, 0.6 * s, 0.55 * s, c); cyl(b, F, x, y + 0.64 * s, z, 0.26 * s, 0.14 * s, 0.26 * s, c); cyl(b, F, x, y + 0.72 * s, z, 0.32 * s, 0.04 * s, 0.32 * s, shade(c, 0.85)); for (const sx of [-1, 1]) ring(b, F, x + sx * 0.28 * s, y + 0.55 * s, z, 0.2 * s, 0.2 * s, 1, shade(c, 0.8)); };
  const TERRA = [0xb5653a, 0xa65a34, 0xc9784a, 0xd08a58];
  const GK = ['knafeh', 'falafel', 'juice', 'tea', 'melon', 'pottery', 'soap', 'strawberry', 'boza'];
  const GW = { knafeh: 'كنافة', falafel: 'فلافل', juice: 'عصير', melon: 'بطيخ', pottery: 'فخار', strawberry: 'فراولة', boza: 'بوظة' };
  const gstall = (b, x, z, yaw, kind) => {
    const F = frame(x, SY, z, yaw);
    const palette = { knafeh: [0xd9602c, 0xf6e7b8], falafel: [0x1f6f78, 0xf3ead6], juice: [0x4c7a3f, 0xf3ead6], tea: [0x7a4a2c, 0xf3ead6], melon: [0x2f7d4a, 0xf3ead6], pottery: [0xb5653a, 0xf3ead6], soap: [0x3b6ea5, 0xf3ead6], strawberry: [0xc8452f, 0xf3ead6], boza: [0x3b6ea5, 0xf3ead6] }[kind];
    booth(b, F, palette[0], palette[1], kind === 'knafeh' ? 0xf4f0e6 : WOODL);
    if (kind === 'knafeh') {
      box(b, F, 0, 0.55, 0.8, 2.5, 0.5, 0.03, 0xf4f0e6);
      for (const sx of [-0.6, 0.6]) { cyl(b, F, sx, 0.86, 0.3, 1.0, 0.03, 1.0, 0xcfd3d6); cyl(b, F, sx, 0.9, 0.3, 0.88, 0.07, 0.88, 0xe58a2b); for (let k = 0; k < 6; k++) box(b, F, sx, 0.945, 0.3, 0.015, 0.012, 0.88, 0xa85a12, 0, (k * PI) / 6, 0); for (let k = 0; k < 8; k++) sph(b, F, sx + R(-0.3, 0.3), 0.96, 0.3 + R(-0.3, 0.3), 0.06, 0.04, 0.06, 0x8fb83a); }
      box(b, F, 0, 0.86, 0.32, 0.6, 0.05, 0.5, 0xcfd3d6); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) box(b, F, -0.2 + i * 0.13, 0.92, 0.32 - 0.14 + j * 0.14, 0.11, 0.07, 0.11, (i + j) % 2 ? 0xd9a233 : 0xc98a22);
      for (let k = 0; k < 3; k++) { const y = 1.0 + k * 0.45; box(b, F, 0, y, -0.78, 2.3, 0.04, 0.4, WOODL); for (let i = 0; i < 6; i++) box(b, F, -0.95 + i * 0.38, y + 0.07, -0.78, 0.3, 0.09, 0.3, pick([0xe58a2b, 0xd9a233, 0xf0d9a0, 0xa85a12, 0xe9b24a])); }
      cyl(b, F, 1.05, 1.0, 0.0, 0.22, 0.3, 0.22, 0xc9972f); // syrup pot
    } else if (kind === 'falafel') {
      cyl(b, F, -0.6, 1.17, 0.3, 0.74, 0.7, 0.74, 0xb87333); cyl(b, F, -0.6, 1.53, 0.3, 0.8, 0.05, 0.8, 0x8a4f22); cyl(b, F, -0.6, 1.5, 0.3, 0.64, 0.02, 0.64, 0x7a4a22);
      for (const sx of [-0.98, -0.22]) ring(b, F, sx, 1.35, 0.3, 0.2, 0.2, 1, 0x6b3c1a, 0, PI / 2, 0);
      cyl(b, F, 0.55, 0.92, 0.3, 0.8, 0.07, 0.8, 0x2a2a2e); bowl(b, F, 0.55, 0.93, 0.3, 0.9, 0.38, 0.9, 0x2a2a2e, PI); cyl(b, F, 0.55, 1.02, 0.3, 0.7, 0.03, 0.7, 0xc9872a);
      for (let k = 0; k < 9; k++) sph(b, F, 0.55 + R(-0.25, 0.25), 1.07, 0.3 + R(-0.25, 0.25), 0.13, 0.12, 0.13, jit(0xb8741a, 0.2));
      cyl(b, F, 0.55, 0.4, 0.55, 0.32, 0.7, 0.32, 0xd9602c); box(b, F, 0.0, 0.55, 0.6, 0.4, 0.04, 0.3, 0xe8c98a); cyl(b, F, 0.0, 0.92, 0.4, 0.42, 0.11, 0.42, 0xe8c98a);
      for (let k = 0; k < 3; k++) cyl(b, F, -0.1 + k * 0.1, 1.03, 0.62, 0.09, 0.14, 0.09, 0x6b8f2a);
      for (let k = 0; k < 4; k++) { cyl(b, F, 0.9, 0.9 + k * 0.045, 0.7, 0.34, 0.04, 0.34, 0xf1efe8); }
      cyl5(b, F, -1.25, 1.9, 0.5, 0.03, 0.4, 0.03, 0x9aa0a6); sph(b, F, -1.25, 1.65, 0.5, 0.14, 0.14, 0.05, 0xc9872a);
    } else if (kind === 'juice') {
      cyl(b, F, -0.9, 0.35, 0.55, 0.5, 0.7, 0.5, 0x3f6fb5);
      for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU, rr = R(0.05, 0.16); cyl(b, F, -0.9 + Math.cos(a) * rr, 1.35, 0.55 + Math.sin(a) * rr, 0.07, 1.9, 0.07, jit(0x9ab34a, 0.15), Math.sin(a) * 0.09, 0, -Math.cos(a) * 0.09); for (const yy of [0.9, 1.4]) ring(b, F, -0.9 + Math.cos(a) * rr, yy, 0.55 + Math.sin(a) * rr, 0.09, 0.09, 1.2, 0x6b8a2a, PI / 2); }
      box(b, F, 0.35, 1.2, 0.22, 0.55, 0.78, 0.45, 0xc0392b); box(b, F, 0.35, 1.65, 0.22, 0.6, 0.1, 0.5, 0x7a8087); for (const sx of [-0.12, 0.12]) cyl(b, F, 0.35 + sx, 1.55, 0.45, 0.14, 0.4, 0.14, 0xb8bcc0, 0, 0, PI / 2);
      box(b, F, 0.35, 0.95, 0.6, 0.3, 0.04, 0.2, 0xcfd3d6); cyl(b, F, 0.35, 1.0, 0.6, 0.14, 0.14, 0.14, 0xe0d03a);
      for (let k = 0; k < 8; k++) cyl(b, F, -0.2 + (k % 4) * 0.13 + 0.5, 0.9, 0.6 - (k >> 2) * 0.14 + 0.1, 0.09, 0.12, 0.09, 0xeef0e6);
      heap(b, F, 1.0, 0.9, 0.4, 0.075, 0xf08a1c, 11, 0.22); heap(b, F, 1.05, 0.9, 0.0, 0.07, 0xb22a2a, 6, 0.14);
    } else if (kind === 'tea') {
      cyl(b, F, -0.5, 0.97, 0.4, 0.55, 0.24, 0.55, 0x2a2a2e); sph(b, F, -0.5, 1.1, 0.4, 0.42, 0.1, 0.42, 0xe0501c);
      dallah(b, F, -0.5, 1.1, 0.4, 1.0, 0xc9972f); dallah(b, F, 0.1, 0.84, 0.25, 0.85, 0xb08a2a); dallah(b, F, 0.55, 0.84, 0.35, 0.7, 0xd9b04a);
      sph(b, F, 1.0, 1.02, 0.35, 0.34, 0.3, 0.34, 0x2f64b0); cyl(b, F, 1.0, 1.2, 0.35, 0.14, 0.08, 0.14, 0x2f64b0);
      box(b, F, 0.1, 0.86, 0.65, 0.7, 0.03, 0.3, 0xcfd3d6); for (let k = 0; k < 7; k++) cyl(b, F, -0.18 + (k % 4) * 0.12, 0.92, 0.6 + (k >> 2) * 0.1, 0.055, 0.08, 0.055, k % 2 ? 0xc8741a : 0xf2e8c8);
      for (const sx of [-1.7, 1.75]) { cyl(b, F, sx, 0.2, 1.0, 0.4, 0.4, 0.4, pick(PLASTIC)); }
      cyl(b, F, 1.7, 0.2, 0.2, 0.4, 0.4, 0.4, pick(PLASTIC));
    } else if (kind === 'melon') {
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) melon(b, F, -0.9 + i * 0.6, 0.26, -0.3 + j * 0.55, 1);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) melon(b, F, -0.6 + i * 0.6, 0.66, -0.0 + j * 0.55 - 0.1, 0.95);
      melon(b, F, -0.3, 1.02, 0.15, 0.9);
      box(b, F, 1.0, 0.5, 0.2, 0.7, 0.04, 0.5, WOODL); box(b, F, 1.0, 0.25, 0.2, 0.65, 0.5, 0.45, WOOD);
      bowl(b, F, 1.0, 0.56, 0.2, 0.55, 0.3, 0.55, 0xd8283a); bowl(b, F, 1.0, 0.54, 0.2, 0.6, 0.32, 0.6, 0x4f9a3a); for (let k = 0; k < 5; k++) sph(b, F, 1.0 + R(-0.15, 0.15), 0.72, 0.2 + R(-0.15, 0.15), 0.04, 0.02, 0.05, 0x1a1a1a);
      box(b, F, 0.9, 0.85, 0.55, 0.3, 0.06, 0.12, 0xd8283a, 0, 0, 0.3); box(b, F, 0.82, 0.8, 0.58, 0.3, 0.025, 0.12, 0x4f9a3a, 0, 0, 0.3);
    } else if (kind === 'pottery') {
      for (let k = 0; k < 3; k++) pot(b, F, -0.9 + k * 0.55, 0, -0.35 + (k % 2) * 0.1, 1.3 - k * 0.15, pick(TERRA));
      for (let k = 0; k < 5; k++) pot(b, F, -0.9 + k * 0.45, 0.84, 0.3 + R(-0.1, 0.1), R(0.5, 0.7), pick([...TERRA, 0x2f6fb5, 0xe3dccd]));
      for (let k = 0; k < 3; k++) { cyl(b, F, 0.85 + k * 0.12, 0.2 + k * 0.01, 0.4, 0.7, 0.05, 0.7, k % 2 ? 0xf1efe8 : 0x2f6fb5, PI / 2 - 0.2, 0, 0); cyl(b, F, 0.85 + k * 0.12, 0.2 + k * 0.01, 0.405, 0.4, 0.06, 0.4, k % 2 ? 0x2f6fb5 : 0xe0a526, PI / 2 - 0.2, 0, 0); }
      for (let k = 0; k < 2; k++) { box(b, F, 0, 1.2 + k * 0.5, -0.78, 2.3, 0.04, 0.35, WOODL); for (let i = 0; i < 6; i++) pot(b, F, -0.95 + i * 0.38, 1.22 + k * 0.5, -0.78, 0.4, pick(TERRA)); }
    } else if (kind === 'soap') {
      box(b, F, 0, 0.55, 0.8, 2.5, 0.5, 0.03, 0xe9dcc0);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4 - r; c++) box(b, F, -0.75 + c * 0.24 + r * 0.12, 0.92 + r * 0.19, 0.4, 0.22, 0.17, 0.2, (c + r) % 2 ? 0xe9dcc0 : 0x8da35a);
      for (let c = 0; c < 4; c++) { box(b, F, 0.35 + c * 0.2, 1.0, 0.3, 0.17, 0.3, 0.12, pick([0xe0d070, 0xc9b04a, 0xd9d4b8])); box(b, F, 0.35 + c * 0.2, 1.17, 0.3, 0.08, 0.04, 0.08, 0x3a7a2f); }
      for (let k = 0; k < 3; k++) { const y = 1.0 + k * 0.42; box(b, F, 0, y, -0.78, 2.3, 0.04, 0.35, WOODL); for (let i = 0; i < 9; i++) { cyl(b, F, -1.0 + i * 0.25, y + 0.2, -0.78, 0.1, 0.34, 0.1, pick([0x7a9a2a, 0x93ad3a, 0xb59b2a, 0x6a8a28])); cyl(b, F, -1.0 + i * 0.25, y + 0.4, -0.78, 0.06, 0.07, 0.06, 0x2a2a2e); } }
    } else if (kind === 'strawberry') {
      box(b, F, 0, 0.55, 0.8, 2.5, 0.5, 0.03, 0xf4f0e6);
      for (let k = 0; k < 4; k++) { const x0 = -0.9 + k * 0.6; box(b, F, x0, 0.88, 0.32, 0.5, 0.1, 0.4, pick([0xf1efe8, 0xc8452f])); heap(b, F, x0, 0.93, 0.32, 0.055, 0xd0192b, 14, 0.17); for (let q = 0; q < 4; q++) sph(b, F, x0 + R(-0.15, 0.15), 1.0, 0.32 + R(-0.12, 0.12), 0.05, 0.03, 0.05, 0x3a8a2f); }
      for (let k = 0; k < 3; k++) { box(b, F, -0.6 + k * 0.6, 0.12, 0.3, 0.55, 0.22, 0.4, 0xf1efe8); box(b, F, -0.6 + k * 0.6, 0.3, 0.3, 0.5, 0.14, 0.38, 0xc8452f); heap(b, F, -0.6 + k * 0.6, 0.33, 0.3, 0.05, 0xd0192b, 8, 0.15); }
      box(b, F, 1.0, 0.95, 0.4, 0.45, 0.2, 0.35, 0xf1efe8); heap(b, F, 1.0, 1.0, 0.4, 0.07, 0xe9552f, 8, 0.15);
    } else if (kind === 'boza') {
      box(b, F, 0, 0.5, 0.35, 1.5, 1.0, 0.85, 0xf4f0e6); box(b, F, 0, 0.52, 0.775, 1.5, 0.22, 0.03, 0x3b6ea5); box(b, F, 0, 1.03, 0.35, 1.6, 0.06, 0.95, 0xcfd3d6);
      for (let k = 0; k < 3; k++) { const x0 = -0.45 + k * 0.45; cyl(b, F, x0, 1.14, 0.35, 0.36, 0.2, 0.36, 0xcfd3d6); cyl(b, F, x0, 1.26, 0.35, 0.3, 0.05, 0.3, [0xf4f0e6, 0xe9a8b8, 0xf0d9a0][k]); sph(b, F, x0, 1.28, 0.35, 0.26, 0.1, 0.26, [0xf4f0e6, 0xe9a8b8, 0xf0d9a0][k]); }
      for (let k = 0; k < 5; k++) cone(b, F, 0.95, 0.9 + k * 0.01, 0.1 + k * 0.1, 0.1, 0.26, 0.1, 0xe0b060, -1.2);
      box(b, F, -1.0, 0.45, 0.3, 0.5, 0.9, 0.5, 0xf4f0e6); cyl(b, F, -1.0, 0.95, 0.3, 0.38, 0.1, 0.38, 0xcfd3d6);
    }
    if (atlas) { const word = kind === 'tea' ? (chance(0.5) ? 'قهوة' : 'شاي') : kind === 'soap' ? (chance(0.5) ? 'صابون' : 'زيتون') : GW[kind]; signQuad(F, 1.9, 0.4, WI(word) * 2 + ((rnd() * 2) | 0), 1.84, 1.16); box(b, F, 0, 2.26, 1.14, 2.0, 0.04, 0.03, 0x2a2a2e); box(b, F, 0, 1.82, 1.14, 2.0, 0.04, 0.03, 0x2a2a2e); }
    if (chance(0.8)) person(b, F, R(-0.5, 0.5), 0, -0.45, R(-0.15, 0.15), { sit: false });
  };
  safe('gaza', () => {
    const el = roads.filter((r) => r.w < 14 && r.w >= 4.5), tot = el.reduce((a, r) => a + roadLen(r), 0) || 1, pG = clamp((95 * 70) / tot, 0.06, 0.8);
    const wts = ['knafeh', 'knafeh', 'falafel', 'falafel', 'juice', 'tea', 'tea', 'melon', 'melon', 'pottery', 'soap', 'strawberry', 'strawberry', 'boza'];
    const kinds = {}; let nG = 0, nCat = 0;
    const put = (px, pz, yaw, k) => { gstall(B(px, pz), px, pz, yaw, k); nG++; kinds[k] = (kinds[k] || 0) + 1; sites.gstall.push([px, pz, yaw, k]); if (chance(0.3) && nCat < 80) { cat(B(px, pz), px + 1.6, SY, pz + R(-0.4, 0.4), R(0, TAU), (rnd() * 3) | 0); nCat++; sites.cat.push([px, pz]); } };
    for (const r of el) walkRoad(r, () => R(40, 90), (x, z, tx, tz) => {
      if (nG >= 90 || !chance(pG)) return;
      const side = chance(0.5) ? 1 : -1, off = r.w / 2 + 1.25, px = x - tz * off * side, pz = z + tx * off * side, yaw = Math.atan2(tz * side, -tx * side);
      const nearFish = fishMark && dist2(px, pz, fishMark[0], fishMark[1]) < 140;
      if (!free(px, pz, 1.6, 0.7) || !free(px + tx * 1.3, pz + tz * 1.3, 0.6, 0.5) || !free(px - tx * 1.3, pz - tz * 1.3, 0.6, 0.5) || !claim(px, pz, 1.9)) return;
      put(px, pz, yaw, pick(nearFish ? [...wts, 'melon', 'strawberry'] : wts));
    });
    // against walls on wide pavements
    for (const e of edges) {
      if (nG >= 90) break;
      if (e.gap < 2.2 || e.L < 5 || e.b.h < 3.5 || !chance(0.012)) continue;
      const [x, z] = onEdge(e, e.L * R(0.3, 0.7), 1.2);
      if (!free(x, z, 1.5, 0.5) || !free(x + e.nx * 1.3, z + e.nz * 1.3, 0.3, 0.3) || !claim(x, z, 1.8)) continue;
      put(x, z, e.yaw, pick(wts));
    }
    // street cats on pavements, doorsteps and rooftops
    for (const e of edges) { if (nCat >= 80) break; if (e.gap > 0.9 && chance(0.012)) { const [x, z] = onEdge(e, e.L * R(0.1, 0.9), R(0.3, 0.9)); if (free(x, z, 0.3, 0.3) && claim(x, z, 0.4)) { cat(B(x, z), x, SY, z, R(0, TAU), (rnd() * 3) | 0); nCat++; sites.cat.push([x, z]); } } }
    for (let k = 0; k < 600 && nCat < 105; k++) { const b2 = pick(binfo); if (b2.h > 30 || b2.ar < 50) continue; const x = b2.cx + R(-3, 3), z = b2.cz + R(-3, 3); if (!pip(b2.p, x, z) || edgeD(b2.p, x, z) < 1) continue; cat(B(x, z), x, b2.h, z, R(0, TAU), (rnd() * 2) | 0); nCat++; sites.cat.push([x, z, b2.h]); }
    count('gazaStalls', nG); stats.gazaKinds = kinds; count('cats', nCat);
  });

  /* ---------- 6c. balcony and facade flags: ~75% Palestine, ~25% countries that stand with Palestine ----------
     Dense on purpose: almost every street-facing wall near a road carries 1-4 flags between the shop sign line and the 3rd floor.
     60% are blades that stick out of the wall (they face the driver head-on), the rest hang over balcony rails. */
  safe('balconies', () => {
    const cand = edges.concat(edgesW).filter((e) => e.b.h >= 4.2 && e.L >= 3.4);
    let nB = 0, nBan = 0, nFor = 0;
    for (const e of cand) {
      if (!chance(e.wide ? (e.L > 12 ? (e.gap < 16 ? 0.6 : 0.4) : e.gap < 12 ? 0.25 : 0.1) : e.L > 6 ? 0.92 : 0.6)) continue;
      const floors = Math.max(1, e.b.floors || Math.round(e.b.h / 3.1)), fh = clamp(e.b.h / floors, 2.8, 3.6), kMax = Math.min(2, floors - 1);
      const bd = B(e.mx, e.mz), ux = e.nz, uz = -e.nx, dir = ux * e.tx + uz * e.tz;
      if (e.b.h >= 12 && nBan < 90 && chance(0.06)) { // giant banner hung from the roof edge
        const w = Math.min(R(4, 6.5), e.b.h - 4), h = R(1.8, 2.8), t = R(0.5, Math.max(0.6, e.L - h - 0.5)), [x, z] = onEdge(e, dir > 0 ? t : t + h, 0.34), top = e.b.h - 0.35;
        if (!bldAt(x + e.nx * 0.3, z + e.nz * 0.3, 0) && e.L > h + 1) { const F = frame(x, top, z, e.yaw); box(bd, F, dir > 0 ? h / 2 : -h / 2, 0.02, 0, h + 0.2, 0.05, 0.06, 0x7a7770); addFlag(x, top, z, ux, uz, w, h, { vert: true, cell: chance(0.88) ? 0 : pickFlag(1), A: 0.05, dr: 0 }); nBan++; nB++; continue; }
      }
      const n = e.wide ? 1 + (e.L > 14 ? 1 : 0) : 1 + (e.L > 9 ? 1 : 0) + (e.L > 18 ? 1 : 0) + (e.L > 30 ? 1 : 0), used = [];
      for (let q = 0; q < n; q++) {
        const mode = rnd(), blade = e.wide || mode < 0.6, rail = !blade && mode < 0.86, w = e.wide ? R(2.2, 3.0) : blade ? R(1.55, 2.3) : R(1.7, 2.5), span = blade ? 0.3 : w;
        if (e.L < span + 0.9) continue;
        const t = R(0.45, e.L - span - 0.45), k = e.shop ? Math.max(0, (rnd() * (kMax + 1)) | 0) : (rnd() * (kMax + 1)) | 0;
        if (used.some((u) => u.k === k && t < u.t1 + 0.6 && t + span > u.t0 - 0.6)) continue;
        const [mx, mz] = onEdge(e, t + span / 2, 0.5); if (bldAt(mx, mz, 0) || inSea(mx, mz)) continue;
        const y = k === 0 ? SY + R(3.5, 4.0) : fh * k + R(1.1, 1.8), cell = pickFlag(0.25), h = w / 1.62;
        if (blade) { // rod out of the wall, cloth hangs from it, plane perpendicular to the wall
          const [wx, wz] = onEdge(e, t, 0.05), [ex, ez] = onEdge(e, t, w + 0.25);
          if (bldAt(ex, ez, 0)) continue;
                    const [fx, fz] = onEdge(e, t, 0.14);
          addFlag(fx, y - 0.03, fz, e.nx, e.nz, w, h, { cell, A: 0.12, dr: 0.05, rod: [wx, y, wz, ex, y, ez] });
        } else if (rail) {
          const [x, z] = onEdge(e, dir > 0 ? t + span : t, 0.38), F = frame(mx, y, mz, e.yaw); box(bd, F, 0, 0.02, 0, w + 0.15, 0.04, 0.05, 0x7a7770);
          addFlag(x, y, z, ux, uz, w, h, { cell, A: 0.05, dr: 0.03 });
        } else { // draped vertically over the rail
          const [bx, bz] = onEdge(e, dir > 0 ? t + 0.9 : t, 0.38); const F = frame(mx, y, mz, e.yaw); box(bd, F, 0, 0.02, 0, 1.0, 0.04, 0.05, 0x7a7770);
          addFlag(bx, y, bz, ux, uz, w * 0.8, 1.0, { vert: true, cell, A: 0.05, dr: 0 });
        }
        if (cell > 0 && cell < 15) nFor++;
        used.push({ k, t0: t, t1: t + span }); nB++; if (sites.balcony.length < 600) sites.balcony.push([e.ax + e.tx * t, y, e.az + e.tz * t, e.nx, e.nz]);
      }
    }
    count('balconyFlags', nB); count('balconyForeign', nFor); count('roofBanners', nBan);
  });

  /* ---------- 3. tuk-tuks and bicycles ---------- */
  safe('tuktuks', () => {
    let nT = 0, nB = 0;
    const tuk = (b, x, z, yaw) => {
      const F = frame(x, SY, z, yaw), col = pick([0x2f61a8, 0xb5352b, 0x2f7d4a, 0xe0a526, 0x2a8fa8]);
      cyl(b, F, 0, 0.3, 1.25, 0.6, 0.1, 0.6, 0x1d1d1f, 0, 0, PI / 2); cyl(b, F, 0, 0.3, 1.25, 0.22, 0.12, 0.22, 0xb8bcc0, 0, 0, PI / 2);
      box(b, F, 0, 0.55, 1.2, 0.08, 0.6, 0.08, 0x9aa0a6, 0.3); box(b, F, 0, 0.98, 1.0, 0.7, 0.04, 0.05, 0x2a2a2e); sph(b, F, 0, 0.88, 1.25, 0.2, 0.2, 0.2, 0xfff2c0);
      box(b, F, 0, 0.5, 0.45, 0.45, 0.45, 0.8, col); box(b, F, 0, 0.82, 0.55, 0.4, 0.2, 0.5, shade(col, 0.9)); box(b, F, 0, 0.75, -0.15, 0.4, 0.08, 0.6, 0x1f1f22);
      box(b, F, 0, 0.62, -0.95, 1.4, 0.08, 1.3, WOODL); box(b, F, -0.7, 0.8, -0.95, 0.05, 0.3, 1.3, col); box(b, F, 0.7, 0.8, -0.95, 0.05, 0.3, 1.3, col); box(b, F, 0, 0.8, -1.6, 1.4, 0.3, 0.05, col);
      for (const sx of [-0.78, 0.78]) { cyl(b, F, sx, 0.3, -1.0, 0.6, 0.12, 0.6, 0x1d1d1f, 0, 0, PI / 2); cyl(b, F, sx, 0.3, -1.0, 0.24, 0.14, 0.24, 0xb8bcc0, 0, 0, PI / 2); }
      const load = (rnd() * 3) | 0;
      if (load === 0) for (let k = 0; k < 3; k++) cyl(b, F, -0.35 + k * 0.35, 0.92, -0.95, 0.3, 0.5, 0.3, 0xd9822b);
      else if (load === 1) { for (let k = 0; k < 4; k++) box(b, F, R(-0.4, 0.4), 0.9, -0.95 + R(-0.4, 0.4), 0.45, 0.25, 0.6, 0xd8cdb0); }
      else { crate(b, F, -0.3, 0.66, -0.95, 0.55, 0.4, WOOD, pick(FRUIT)); crate(b, F, 0.3, 0.66, -0.95, 0.55, 0.4, WOOD, pick(FRUIT)); }
      if (chance(0.4)) { for (const sx of [-0.65, 0.65]) for (const sz of [-0.4, -1.5]) cyl5(b, F, sx, 1.4, sz, 0.04, 1.6, 0.04, 0x6b6b70); box(b, F, 0, 2.2, -0.95, 1.6, 0.04, 1.5, pick([0x2c6fb5, 0xe07a1f, 0x3b8a5a, 0xf2efe6])); }
    };
    const bike = (b, x, z, yaw, lean) => {
      const F = frame(x, SY, z, yaw, lean), col = pick([0xc0392b, 0x2f64b0, 0x2f7d4a, 0x222428, 0xe0a526]);
      for (const wx of [-0.46, 0.46]) ring(b, F, wx, 0.33, 0, 0.66, 0.66, 1, 0x1d1d1f);
      const pts = { r: [-0.46, 0.33, 0], f: [0.46, 0.33, 0], bb: [-0.05, 0.3, 0], s: [-0.2, 0.84, 0], h: [0.36, 0.82, 0] };
      seg3(b, F, pts.r, pts.bb, 0.025, col); seg3(b, F, pts.bb, pts.s, 0.03, col); seg3(b, F, pts.s, pts.h, 0.03, col); seg3(b, F, pts.bb, pts.h, 0.03, col); seg3(b, F, pts.h, pts.f, 0.025, 0x9aa0a6); seg3(b, F, pts.s, pts.r, 0.02, col);
      box(b, F, 0.37, 0.88, 0, 0.04, 0.04, 0.5, 0x222428); box(b, F, -0.22, 0.88, 0, 0.22, 0.04, 0.09, 0x222428);
    };
    const spots = edges.filter((e) => e.L > 5 && e.gap > 1.6);
    for (const e of spots) {
      if (nT < 14 && chance(0.012)) { const [x, z] = onEdge(e, e.L * R(0.3, 0.7), 1.0); if (free(x, z, 1.0, 0.5) && claim(x, z, 1.9)) { tuk(B(x, z), x, z, Math.atan2(e.tx, e.tz) + (chance(0.5) ? 0 : PI)); nT++; sites.tuk.push([x, z, e.yaw]); } }
      if (nB < 70 && chance(0.035)) {
        const [x, z] = onEdge(e, e.L * R(0.15, 0.85), 0.4);
        if (free(x, z, 0.4, 0.3) && claim(x, z, 0.6)) { const yaw = Math.atan2(-e.tz, e.tx), zx = Math.sin(yaw), zz = Math.cos(yaw), s = zx * e.nx + zz * e.nz > 0 ? -1 : 1; bike(B(x, z), x, z, yaw, 0.3 * s); nB++; sites.bike.push([x, z, e.yaw]); }
      }
    }
    count('tuktuks', nT); count('bicycles', nB);
  });

  /* ---------- 5. greenery ---------- */
  safe('greenery', () => {
    const olive = (b, x, z, s) => {
      const F = frame(x, 0, z, R(0, TAU)), g = [0x72875a, 0x84976c, 0x667d50, 0x93a47c, 0x56693f];
      cyl(b, F, 0, 0.7 * s, 0, 0.42 * s, 1.4 * s, 0.42 * s, 0x6d6252, 0.1, 0, -0.1); cyl(b, F, 0.25 * s, 1.2 * s, 0.05, 0.28 * s, 1.2 * s, 0.28 * s, 0x75695a, 0, 0, -0.55); cyl(b, F, -0.25 * s, 1.15 * s, -0.1, 0.25 * s, 1.1 * s, 0.25 * s, 0x6d6252, 0.2, 0, 0.55);
      sph(b, F, 0, 0.15, 0, 0.7 * s, 0.4 * s, 0.7 * s, 0x6d6252);
      const n = 15;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU * 1.7 + R(-0.4, 0.4), rr = R(0.2, 1.9) * s, w = (i < 2 ? R(1.9, 2.4) : R(0.9, 1.6)) * s; (i < 2 ? sph1 : sph)(b, F, Math.cos(a) * rr, (1.9 + R(0, 1.5) + (1.9 - rr / s) * 0.25) * s, Math.sin(a) * rr, w, w * R(0.45, 0.65), w * R(0.8, 1.1), jit(i % 4 === 0 ? g[3] : pick(g), 0.14), R(-0.3, 0.3), R(0, TAU), R(-0.3, 0.3)); }
    };
    const fig = (b, x, z, s) => {
      const F = frame(x, 0, z, R(0, TAU)), g = [0x3f6e33, 0x4d7d3a, 0x35602c, 0x58883e];
      cyl(b, F, 0, 1.1 * s, 0, 0.8 * s, 2.2 * s, 0.8 * s, 0x7a6a58); cyl(b, F, 0.5 * s, 2.4 * s, 0, 0.35 * s, 1.5 * s, 0.35 * s, 0x7a6a58, 0, 0, -0.9); cyl(b, F, -0.5 * s, 2.4 * s, 0.1, 0.35 * s, 1.5 * s, 0.35 * s, 0x7a6a58, 0, 0, 0.9);
      const n = 7;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(-0.3, 0.3), rr = (i ? R(1.4, 2.8) : 0) * s, w = R(3.2, 4.8) * s; sph1(b, F, Math.cos(a) * rr, (4.4 + R(-0.5, 0.9)) * s, Math.sin(a) * rr, w, w * R(0.6, 0.8), w, jit(pick(g), 0.12)); }
    };
    let nO = 0, nF = 0;
    const el = roads.filter((r) => r.w >= 5), tot = el.reduce((a, r) => a + roadLen(r), 0) || 1, pT = clamp((110 * 55) / tot, 0.03, 0.5);
    for (const r of el) walkRoad(r, () => R(30, 80), (x, z, tx, tz) => {
      if (!chance(pT * 1.3) || nO + nF >= 130) return;
      const side = chance(0.5) ? 1 : -1, off = r.w / 2 + 3.6, px = x - tz * off * side, pz = z + tx * off * side;
      if (!free(px, pz, 2.4, 2.2)) return;
      if (chance(0.3) && nF < 50) { fig(B(px, pz), px, pz, R(0.85, 1.15)); nF++; } else if (nO < 160) { olive(B(px, pz), px, pz, R(0.85, 1.25)); nO++; sites.tree.push([px, pz]); }
    });
    // in the gaps between buildings
    for (let k = 0; k < 4000 && (nO < 160 || nF < 50); k++) {
      const b = pick(binfo), a = R(0, TAU), d = Math.sqrt(b.ar) * 0.5 + R(4, 12), x = b.cx + Math.cos(a) * d, z = b.cz + Math.sin(a) * d;
      if (!free(x, z, 2.6, 2.6)) continue;
      if (nF < 50 && chance(0.25)) { fig(B(x, z), x, z, R(0.85, 1.15)); nF++; } else if (nO < 160) { olive(B(x, z), x, z, R(0.8, 1.25)); nO++; }
    }
    count('oliveTrees', nO); count('figTrees', nF);
    // prickly pear
    let nC = 0;
    const sabr = (b, x, z, s) => {
      const F = frame(x, 0, z, R(0, TAU)), g = [0x5f9248, 0x6ea352, 0x7ab05a, 0x4f8040], n = 9 + ((rnd() * 5) | 0);
      for (let i = 0; i < n; i++) {
        const tier = i < 4 ? 0 : i < 8 ? 1 : 2, a = R(0, TAU), rr = tier ? R(0.1, 0.5) * s : R(0.2, 0.6) * s, y = (0.3 + tier * 0.55) * s, w = R(0.4, 0.55) * s, c = jit(pick(g), 0.16);
        sph(b, F, Math.cos(a) * rr, y + R(0, 0.12), Math.sin(a) * rr, w, w * 1.35, 0.1 * s, c, R(-0.4, 0.4), a, R(-0.6, 0.6));
        if (tier && chance(0.8)) sph(b, F, Math.cos(a) * rr * 1.1, y + w * 0.7, Math.sin(a) * rr * 1.1, 0.12 * s, 0.14 * s, 0.12 * s, pick([0xc2282e, 0xd0382d, 0xe56b1f, 0xc2282e]));
      }
    };
    for (let k = 0; k < 4000 && nC < 80; k++) {
      const b = pick(binfo), a = R(0, TAU), d = Math.sqrt(b.ar) * 0.5 + R(1.5, 7), x = b.cx + Math.cos(a) * d, z = b.cz + Math.sin(a) * d;
      if (!free(x, z, 1.4, 1.6)) continue; sabr(B(x, z), x, z, R(0.9, 1.5)); nC++;
    }
    count('pricklyPear', nC);
    // bougainvillea, pots, hedges
    let nBg = 0, nP = 0, nH = 0;
    const pink = [0xc2185b, 0xd81b8a, 0xe0409c, 0xf06292, 0xb0166b, 0xf28c28];
    for (const e of edges) {
      if (e.gap > 0.9 && nBg < 90 && chance(0.06)) {
        const w = R(2, 5), t0 = R(0.4, Math.max(0.5, e.L - w - 0.4)), [x, z] = onEdge(e, t0 + w / 2, 0.2);
        if (!bldAt(x, z, 0) && !inSea(x, z) && claim(x, z, w / 2 + 0.2)) {
          const b = B(x, z), F = frame(x, SY, z, e.yaw), hi = R(2.4, 4.0), nm = 2 + Math.floor(w / 1.3), G1 = jit(0x3f7a3a, 0.2);
          for (let i = 0; i < nm; i++) { const mx = -w / 2 + (i + 0.5) * (w / nm) + R(-0.2, 0.2), sz = R(1.0, 1.5); sph1(b, F, mx, 0.4, R(0.25, 0.4), sz, sz * 0.7, sz * 0.8, jit(0x3f7a3a, 0.25)); for (let k = 0; k < 9; k++) { const a = R(0, TAU), ph = R(0.2, 1.3); sph(b, F, mx + Math.cos(a) * sz * 0.42 * Math.cos(ph), 0.4 + Math.sin(ph) * sz * 0.38, 0.3 + Math.sin(a) * sz * 0.38 * Math.cos(ph) + 0.15, R(0.22, 0.34), R(0.2, 0.3), R(0.2, 0.3), jit(pick(pink), 0.15)); } }
          const nv = 1 + Math.floor(w / 1.6);
          for (let v = 0; v < nv; v++) { const vx = R(-w / 2, w / 2), top = R(0.5, 1) * hi; for (let h = 0.9; h < top; h += R(0.28, 0.45)) { const g = chance(0.4); sph(b, F, vx + R(-0.25, 0.25), h, R(0.04, 0.18), g ? 0.2 : R(0.24, 0.36), g ? 0.18 : R(0.2, 0.3), 0.2, g ? G1 : jit(pick(pink), 0.15)); } }
          nBg++; sites.bg.push([x, z, e.yaw]);
        }
      }
      if (e.gap > 1.0 && nP < 150 && chance(0.05)) {
        const [x, z] = onEdge(e, e.L * R(0.1, 0.9), 0.35);
        if (free(x, z, 0.3, 0.4) && claim(x, z, 0.45)) {
          const b = B(x, z), F = frame(x, SY, z, e.yaw), s = R(0.8, 1.3);
          cyl(b, F, 0, 0.18 * s, 0, 0.4 * s, 0.36 * s, 0.4 * s, pick([0xb5653a, 0xa65a34, 0xc9784a, 0xe3dccd, 0x2f6fb5])); sph(b, F, 0, 0.55 * s, 0, 0.55 * s, 0.5 * s, 0.55 * s, jit(0x4d8a3a, 0.2));
          for (let i = 0; i < 4; i++) sph(b, F, R(-0.2, 0.2) * s, 0.65 * s + R(0, 0.15), R(-0.2, 0.2) * s, 0.1, 0.1, 0.1, pick([0xd23b3b, 0xf1c232, 0xf06292, 0xffffff]));
          nP++;
        }
      }
      if (e.gap > 1.6 && e.L > 6 && nH < 60 && chance(0.03)) {
        const w = R(2.5, Math.min(5, e.L - 1)), [x, z] = onEdge(e, e.L / 2, 0.5);
        if (free(x, z, 0.5, 0.8) && claim(x, z, w / 2 + 0.3)) { const b = B(x, z), F = frame(x, SY, z, e.yaw); box(b, F, 0, 0.3, 0, w, 0.6, 0.55, 0x4f7f3a); for (let i = 0; i < Math.floor(w / 0.6); i++) sph(b, F, -w / 2 + 0.3 + i * 0.6, 0.62, 0, 0.7, 0.45, 0.6, jit(0x5b8f43, 0.2)); nH++; }
      }
    }
    count('bougainvillea', nBg); count('pots', nP); count('hedges', nH);
    // vine pergolas
    let nV = 0;
    for (let k = 0; k < 3000 && nV < 20; k++) {
      const b = pick(binfo), a = R(0, TAU), d = Math.sqrt(b.ar) * 0.5 + R(4, 10), x = b.cx + Math.cos(a) * d, z = b.cz + Math.sin(a) * d;
      if (!free(x, z, 3.4, 2.5)) continue;
      const bd = B(x, z), F = frame(x, 0, z, R(0, TAU));
      for (const sx of [-1.5, 1.5]) for (const sz of [-1.5, 1.5]) cyl5(bd, F, sx, 1.3, sz, 0.12, 2.6, 0.12, WOOD);
      for (const sx of [-1.5, 1.5]) box(bd, F, sx, 2.65, 0, 0.1, 0.1, 3.3, WOOD);
      for (let i = 0; i < 5; i++) box(bd, F, 0, 2.72, -1.4 + i * 0.7, 3.3, 0.06, 0.08, WOODL);
      for (let i = 0; i < 9; i++) sph(bd, F, R(-1.5, 1.5), 2.85 + R(0, 0.2), R(-1.5, 1.5), R(0.8, 1.3), 0.35, R(0.8, 1.3), jit(pick([0x4d8a3a, 0x5a9a42, 0x3f7a35]), 0.15));
      for (let i = 0; i < 7; i++) sph(bd, F, R(-1.3, 1.3), 2.5, R(-1.3, 1.3), 0.12, 0.2, 0.12, 0x5a2a6b);
      cyl(bd, F, 0, 0.72, 0, 0.8, 0.04, 0.8, 0xf1f1ec); cyl5(bd, F, 0, 0.36, 0, 0.06, 0.72, 0.06, 0xdadad4);
      for (let i = 0; i < 3; i++) { const aa = i * 2.1, G = sub(F, Math.sin(aa) * 0.7, 0, Math.cos(aa) * 0.7, aa + PI); box(bd, G, 0, 0.45, 0, 0.42, 0.04, 0.42, 0xc83a32); box(bd, G, 0, 0.68, -0.2, 0.42, 0.42, 0.04, 0xc83a32); }
      nV++;
    }
    count('pergolas', nV);
  });

  /* ---------- 4. beach and sea ---------- */
  const boatSrc = [];
  const makeBoat = (hullC, bandC, tarpC, netC, motorC) => {
    const m = new MB(), NS = 9, rings = [];
    const bwF = (t) => Math.max(0.04, 1.05 * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.4))));
    const kyF = (t) => -0.3 + 0.62 * Math.pow(t, 3), gyF = (t) => 0.55 + 0.5 * Math.pow(t, 2.2);
    for (let i = 0; i < NS; i++) {
      const t = i / (NS - 1), z = -3.5 + 7 * t, bw = bwF(t), ky = kyF(t), gy = gyF(t), kw = 0.12 * bw + 0.02, cw = 0.82 * bw, cy = ky + 0.45 * (gy - ky);
      rings.push([[-bw, gy, z], [-cw, cy, z], [-kw, ky, z], [kw, ky, z], [cw, cy, z], [bw, gy, z]]);
    }
    const inner = rings.map((r) => r.map((p, j) => [p[0] * 0.9, p[1] + (j === 0 || j === 5 ? -0.02 : 0.07), p[2]]));
    const under = 0x7a2f26;
    for (let i = 0; i < NS - 1; i++) for (let j = 0; j < 5; j++) {
      const a = rings[i], b2 = rings[i + 1], c = j === 0 || j === 4 ? hullC : under;
      m.quad(null, a[j], b2[j], b2[j + 1], a[j + 1], c);
      m.quad(null, inner[i][j], inner[i + 1][j], inner[i + 1][j + 1], inner[i][j + 1], 0xe5d6b4);
    }
    for (let i = 0; i < NS - 1; i++) for (const [j, k] of [[0, 0], [5, 5]]) m.quad(null, rings[i][j], rings[i + 1][j], inner[i + 1][k], inner[i][k], bandC);
    const r0 = rings[0]; m.tri(null, r0[0], r0[5], r0[4], hullC); m.tri(null, r0[0], r0[4], r0[1], hullC); m.tri(null, r0[1], r0[4], r0[3], under); m.tri(null, r0[1], r0[3], r0[2], under);
    for (const [z, t] of [[-1.4, 0.2], [0.1, 0.5], [1.5, 0.78]]) box(m, null, 0, 0.42 + 0.1 * t, z, bwF(t) * 1.75, 0.05, 0.26, WOODL);
    box(m, null, 0, -0.1, -1.3, 0.7, 0.04, 4.2, 0xb89a6a); box(m, null, 0, 0.8, 2.85, 0.9, 0.04, 1.0, WOODL);
    // outboard motor
    box(m, null, 0, 0.62, -3.7, 0.34, 0.42, 0.34, motorC); box(m, null, 0, 0.2, -3.8, 0.12, 0.8, 0.16, 0x7a8087); box(m, null, 0, -0.18, -3.78, 0.26, 0.1, 0.1, 0x7a8087); box(m, null, 0.0, 0.85, -3.55, 0.05, 0.05, 0.6, 0x222428, 0.0);
    // net heap, floats, crates
    for (let i = 0; i < 8; i++) sph(m, null, R(-0.5, 0.5), 0.2 + R(0, 0.3), -2.3 + R(-0.6, 0.6), R(0.5, 0.85), R(0.3, 0.5), R(0.5, 0.8), jit(netC, 0.25));
    for (let i = 0; i < 7; i++) sph(m, null, R(-0.5, 0.5), 0.5 + R(0, 0.25), -2.3 + R(-0.6, 0.6), 0.13, 0.13, 0.13, 0xf08a1c);
    box(m, null, 0.25, 0.3, 0.9, 0.42, 0.3, 0.36, 0xeeeeea); box(m, null, -0.25, 0.3, 0.9, 0.42, 0.3, 0.36, 0x7fb6d6); box(m, null, 0, 0.42, 2.1, 0.4, 0.26, 0.32, 0xeeeeea);
    if (tarpC != null) { for (const s of [-1, 1]) box(m, null, s * 0.5, 1.2, -0.9, 0.9, 0.04, 2.0, tarpC, 0, 0, -s * 0.55); for (const sz of [-1.9, 0.1]) cyl5(m, null, 0, 0.9, sz, 0.05, 0.9, 0.05, WOOD); }
    else cyl5(m, null, 0, 1.4, 1.6, 0.06, 2.6, 0.06, WOOD);
    if (tarpC != null) { cyl5(m, null, 0, 1.75, 2.5, 0.04, 1.9, 0.04, WOOD); vflag(m, 0.02, 2.65, 2.5, 0, -1, 1.1, 0.62, R(0, 6), 0.06, 3); }
    else vflag(m, 0.02, 2.65, 1.6, 0, -1, 1.1, 0.62, R(0, 6), 0.06, 3);
    return m;
  };
  const BOATC = [[0x1f5fa8, 0xf2efe6, 0x2c6fb5, 0x4a6a7d, 0x222428], [0xf2efe6, 0x1f5fa8, 0xe07a1f, 0x6d8f5a, 0xc0392b], [0xc0392b, 0xf2efe6, null, 0x4a6a7d, 0x222428], [0x2f9e78, 0xf2efe6, 0x2c6fb5, 0xd0a14a, 0x222428], [0xe0a526, 0x1f5fa8, null, 0x6d8f5a, 0xc0392b], [0x2a6f97, 0xe9d8a6, 0x3b8a5a, 0x4a6a7d, 0x222428]];
  safe('boatSrc', () => { for (const c of BOATC) boatSrc.push(makeBoat(...c)); });
  const floaters = []; // {x,z,yaw,ph,v,k}
  const nearestCoast = (x, z) => {
    let best = null, bd = 1e9;
    for (const line of coastLines) for (let i = 0; i + 3 < line.length; i += 2) {
      const ax = line[i], az = line[i + 1], bx = line[i + 2], bz = line[i + 3], d = segD(x, z, ax, az, bx, bz);
      if (d < bd) { bd = d; const L = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / L, tz = (bz - az) / L; best = { d, tx, tz, nx: -tz, nz: tx }; }
    }
    return best;
  };
  const beachBoat = (b, x, z, yaw, vi) => { const F = frame(x, 0.38, z, yaw, R(-0.06, 0.02), R(-0.08, 0.08)); b.append(boatSrc[vi % boatSrc.length], F); };
  const netPatch = (b, x, z) => { const F = frame(x, 0.03, z, R(0, TAU)); box(b, F, 0, 0.05, 0, R(1, 1.8), 0.1, R(0.8, 1.4), pick([0x3f6277, 0x5a7d4a, 0x7a6a3a]), 0, 0, R(-0.05, 0.05)); for (let i = 0; i < 5; i++) sph(b, F, R(-0.8, 0.8), 0.15, R(-0.6, 0.6), 0.14, 0.14, 0.14, 0xf08a1c); };
  const beachCafe = (x, z, yaw, deck) => {
    const yb = deck ? 0.1 : 0.03, b = B(x, z), F = frame(x, yb, z, yaw), [c1, c2] = [0x2f6fb5, 0xf3ead6];
    if (deck) { const D = frame(x, 0, z, yaw); for (let k = 0; k < 14; k++) box(b, D, -7.5 + k * 1.15 + 0.575, 0.05, 5.0, 1.1, 0.1, 16.5, k % 2 ? 0xa9855a : 0xb48f62); box(b, D, 0, 0.03, 5.0, 16.4, 0.06, 16.8, 0x7a6040); }
    for (const sx of [-2.1, 2.1]) { cyl5(b, F, sx, 1.1, 1.4, 0.12, 2.2, 0.12, 0xb89466); cyl5(b, F, sx, 1.3, -1.4, 0.12, 2.6, 0.12, 0xb89466); }
    box(b, F, 0, 1.2, -1.45, 4.2, 2.4, 0.08, 0xd2b27a); box(b, F, -2.1, 1.2, 0, 0.08, 2.4, 2.8, 0xd2b27a);
    box(b, F, 0, 2.45, 0, 4.9, 0.2, 3.7, 0xc9a45c, 0.1); box(b, F, 0, 2.35, 0.0, 4.7, 0.12, 3.5, 0x9c7a3e, 0.1);
    for (let i = 0; i < 7; i++) { _m.compose(_v.set(-2.4 + i * 0.8, 2.05, 3.0), _q.identity(), _s.set(0.14, 0.14, 0.14)); _m.premultiply(F); bulbs.put(P.s0, _m, hc(0xffffff)); }
    for (let i = 0; i < 12; i++) box(b, F, -2.2 + i * 0.4, 2.2, 1.88, 0.18, 0.4, 0.04, 0xb8934a, 0.1);
    for (const sx of [-2.3, 2.3]) { cyl5(b, F, sx, 3.05, -1.2, 0.05, 1.9, 0.05, 0xb9bcbf); _v.set(sx, 3.95, -1.2).applyMatrix4(F); addFlag(_v.x, _v.y, _v.z, Math.cos(yaw) * Math.sign(sx), -Math.sin(yaw) * Math.sign(sx), 1.6, 0.9, { fg: 0.2, A: 0.14 }); }
    for (let k = 0; k < 9; k++) { box(b, F, -2.0 + k * 0.5, 2.5, 2.35, 0.5, 0.035, 1.5, k % 2 ? c2 : c1, 0.28); box(b, F, -2.0 + k * 0.5, 2.1, 3.05, 0.5, k % 2 ? 0.16 : 0.26, 0.03, k % 2 ? c2 : c1); }
    cyl5(b, F, -2.1, 1.2, 2.9, 0.08, 2.4, 0.08, 0xb89466); cyl5(b, F, 2.1, 1.2, 2.9, 0.08, 2.4, 0.08, 0xb89466);
    box(b, F, 0, 0.55, -0.5, 3.4, 1.1, 0.6, 0x8a5a33); box(b, F, 0, 1.12, -0.5, 3.5, 0.06, 0.7, 0xf1efe6);
    box(b, F, 1.2, 1.7, -1.3, 0.7, 1.4, 0.6, 0xeeeeea); box(b, F, -0.6, 1.9, -1.38, 1.8, 0.05, 0.25, WOOD);
    for (let k = 0; k < 6; k++) cyl5(b, F, -1.3 + k * 0.28, 2.05, -1.38, 0.08, 0.22, 0.08, pick([0xd23b3b, 0x2f9e5f, 0xf1c232, 0x2f64b0]));
    for (let k = 0; k < 4; k++) { cyl(b, F, -1.2 + k * 0.8, 0.35, 0.3, 0.3, 0.06, 0.3, 0xc83a32); cyl5(b, F, -1.2 + k * 0.8, 0.17, 0.3, 0.06, 0.34, 0.06, 0x9aa0a6); }
    if (atlas) { const cell = 10 * 2 + ((rnd() * 2) | 0); box(b, F, 0, 2.95, 2.25, 2.4, 0.6, 0.1, 0x2a2a2e, 0.28); signQuad(F, 2.3, 0.5, cell, 2.9, 2.33); }
    const rows = deck ? 2 : 2 + ((rnd() * 2) | 0);
    for (let r = 0; r < rows; r++) for (let c = -2; c <= 2; c++) if (chance(0.85)) {
      const lx = c * 2.7 + R(-0.2, 0.2), lz = 5.2 + r * 3.1 + R(-0.2, 0.2); _v.set(lx, 0, lz).applyMatrix4(F);
      if (bldAt(_v.x, _v.z, 0.5) || inSea(_v.x, _v.z)) continue;
      cafeSet(b, _v.x, _v.z, yaw + R(0, TAU), chance(0.7), yb);
    }
    for (let c = -2; c <= 2; c++) { const lx = c * 3.1, lz = 5.2 + rows * 3.1 + 0.6; _v.set(lx, 0, lz).applyMatrix4(F); if (inSea(_v.x, _v.z)) continue; const sg = sub(F, lx, 0, lz, R(-0.2, 0.2)), col = pick([0x2f6fb5, 0xf1f1ec, 0xd9602c]); box(b, sg, 0, 0.3, 0, 0.7, 0.07, 1.0, col); box(b, sg, 0, 0.55, -0.7, 0.7, 0.07, 0.8, col, -0.7); for (const sx of [-0.3, 0.3]) for (const sz of [-0.4, 0.4]) box(b, sg, sx, 0.15, sz, 0.04, 0.3, 0.04, 0xdadad4); }
  };
  const kiosk = (x, z, yaw) => {
    const b = B(x, z), F = frame(x, 0.03, z, yaw), col = pick([0xf2efe6, 0x7ab6d6, 0xf0c43a, 0xe8a09a]), [c1, c2] = pick(AWN);
    box(b, F, 0, 1.2, 0, 2.4, 2.4, 2.2, col); box(b, F, 0, 2.5, 0, 2.6, 0.14, 2.4, shade(col, 0.8)); box(b, F, 0, 1.45, 1.11, 1.6, 0.9, 0.05, 0x2a2522); box(b, F, 0, 1.0, 1.25, 1.8, 0.08, 0.4, WOODL);
    for (let k = 0; k < 6; k++) box(b, F, -1.0 + k * 0.4, 2.0, 1.55, 0.4, 0.035, 1.1, k % 2 ? c2 : c1, 0.3);
    if (atlas) signQuad(F, 1.9, 0.48, (11 + ((rnd() * 3) | 0)) * 2, 2.0, 1.12);
    cyl5(b, F, 1.0, 3.05, -0.8, 0.04, 1.2, 0.04, 0xb9bcbf); _v.set(1.0, 3.6, -0.8).applyMatrix4(F); addFlag(_v.x, _v.y, _v.z, Math.cos(yaw), -Math.sin(yaw), 1.1, 0.62, { fg: 0.1, A: 0.1 });
  };
  safe('beach', () => {
    let nCafe = 0, nKiosk = 0, nBeached = 0, nNets = 0, siteI = 0;
    for (const line of coastLines) {
      let carry = R(10, 40);
      for (let i = 0; i + 3 < line.length; i += 2) {
        const ax = line[i], az = line[i + 1], bx = line[i + 2], bz = line[i + 3], L = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx;
        while (carry < L) {
          const px = ax + tx * carry, pz = az + tz * carry; carry += R(48, 90);
          const kind = siteI++ % 4; // cafe, boats, cafe+kiosk, boats
          const d = kind % 2 === 0 ? 13 : R(5, 8), x = px - nx * d, z = pz - nz * d;
          if (bldAt(x, z, 3) || inSea(x, z)) continue;
          if (Object.values(marks).some((m) => dist2(x, z, m[0], m[1]) < 48)) continue;
          const park = inPark(x, z) || inPark(px - nx * 4, pz - nz * 4) || inPark(x - tx * 6, z - tz * 6) || inPark(x + tx * 6, z + tz * 6);
          if (park && kind % 2) continue;
          const rd = roadAt(x, z); if (rd && rd.gap < 2) continue;
          const yawSea = Math.atan2(nx, nz);
          if (kind % 2 === 0) {
            beachCafe(x, z, yawSea, park); nCafe++; sites.beach.push([x, z, yawSea, 'cafe']);
            if (kind === 2) { const kx = x - tx * 8 - nx * 1, kz = z - tz * 8 - nz * 1; if (!park && !bldAt(kx, kz, 2) && !inSea(kx, kz)) { kiosk(kx, kz, yawSea); nKiosk++; } }
          } else {
            const n = 3 + ((rnd() * 3) | 0), b = B(x, z);
            for (let k = 0; k < n; k++) { const bxp = x + tx * (k - n / 2) * 3.6, bzp = z + tz * (k - n / 2) * 3.6; if (bldAt(bxp, bzp, 2)) continue; beachBoat(b, bxp, bzp, yawSea + R(-0.2, 0.2), (rnd() * 6) | 0); nBeached++; }
            for (let k = 0; k < 3; k++) { const nx2 = x + tx * R(-8, 8) - nx * R(2.5, 5.5), nz2 = z + tz * R(-8, 8) - nz * R(2.5, 5.5); if (!bldAt(nx2, nz2, 2)) { netPatch(b, nx2, nz2); nNets++; } }
            const gx = x - nx * 3.5 + tx * 7, gz = z - nz * 3.5 + tz * 7; // fisherman mending a net, crates and barrels
            person(b, frame(gx, 0.03, gz, 0), 0, 0, 0, R(0, TAU), { sit: true }); heap(b, null, gx + 0.5, 0.1, gz + 0.3, 0.1, 0x4a6a7d, 8, 0.45);
            for (let k = 0; k < 3; k++) crate(b, null, gx + 2 + k * 0.6, 0.03, gz + R(-0.2, 0.2), 0.55, 0.4, pick([0xeeeeea, 0x2f6fb5, 0xd9602c]), null);
            cyl(b, null, gx - 2, 0.5, gz, 0.55, 0.9, 0.55, 0x2b5fa5); cyl(b, null, gx - 2.7, 0.5, gz + 0.3, 0.55, 0.9, 0.55, 0x2f7d4a);
            for (let k = 0; k < 2; k++) { const nx3 = x + tx * (k ? 11 : -11) - nx * 2.5, nz3 = z + tz * (k ? 11 : -11) - nz * 2.5; if (!bldAt(nx3, nz3, 2) && !inSea(nx3, nz3)) { net(b, frame(nx3, 0.03, nz3, yawSea + PI / 2), 0, 0, R(2.2, 3.2), 2.2); sites.net.push([nx3, nz3]); } }
            for (let k = 0; k < 4; k++) basket(b, frame(gx + 1, 0.03, gz + 1.5, R(0, TAU)), k * 0.7 - 1, 0, R(-0.3, 0.3), chance(0.7));
            if (chance(0.7)) cat(b, gx + 2.5, 0.03, gz + 1.2, R(0, TAU), (rnd() * 3) | 0);
            sites.boat.push([x, z, yawSea]);
          }
          // some boats floating just offshore
          for (let k = 0; k < (kind % 2 ? 2 : 1); k++) { const fx = px + nx * R(14, 70) + tx * R(-25, 25), fz = pz + nz * R(14, 70) + tz * R(-25, 25); if (inSea(fx, fz)) floaters.push({ x: fx, z: fz, yaw: R(0, TAU), ph: R(0, TAU), v: (rnd() * 6) | 0, amp: R(0.5, 1) }); }
        }
        carry -= L;
      }
    }
    count('beachCafes', nCafe); count('kiosks', nKiosk); count('beachedBoats', nBeached); count('nets', nNets);
  });
  /* ---------- seafront scatter: beached boats, nets, fishermen, wrack lines and floating boats all along the shore ---------- */
  safe('shore', () => {
    let nCl = 0, nB = 0, nF = 0;
    for (const line of coastLines) {
      let carry = R(6, 25);
      for (let i = 0; i + 3 < line.length && nCl < 110; i += 2) {
        const ax = line[i], az = line[i + 1], bx = line[i + 2], bz = line[i + 3], L = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx;
        while (carry < L && nCl < 110) {
          const px = ax + tx * carry, pz = az + tz * carry; carry += R(22, 38);
          if (Object.values(marks).some((m) => dist2(px, pz, m[0], m[1]) < 40)) continue;
          const d0 = R(3, 9), cx = px - nx * d0, cz = pz - nz * d0, yawSea = Math.atan2(nx, nz);
          if (bldAt(cx, cz, 3) || inSea(cx, cz)) continue;
          const rd = roadAt(cx, cz); if (rd && rd.gap < 2) continue;
          const b = B(cx, cz), kind = rnd();
          if (kind < 0.6) { // a few boats pulled up on the sand, with a net and a fisherman
            const n = 1 + (chance(0.4) ? 1 : 0);
            for (let k = 0; k < n; k++) { const bxp = cx + tx * (k - n / 2) * 4.2, bzp = cz + tz * (k - n / 2) * 4.2; if (bldAt(bxp, bzp, 2) || inSea(bxp, bzp)) continue; beachBoat(b, bxp, bzp, yawSea + R(-0.35, 0.35), (rnd() * 6) | 0); nB++; }
            netPatch(b, cx + tx * R(-5, 5) - nx * R(1, 3), cz + tz * R(-5, 5) - nz * R(1, 3));
            if (chance(0.6)) { const gx = cx - nx * 2.8 + tx * 3, gz = cz - nz * 2.8 + tz * 3; if (!inSea(gx, gz)) { person(b, frame(gx, 0.03, gz, 0), 0, 0, 0, R(0, TAU), { sit: chance(0.7) }); crate(b, null, gx + 0.9, 0.03, gz, 0.55, 0.4, pick([0xeeeeea, 0x2f6fb5, 0xd9602c]), null); } }
          } else if (kind < 0.85) { // drying nets on poles, baskets of fish, barrels
            if (!bldAt(cx, cz, 2)) { net(b, frame(cx, 0.03, cz, yawSea + PI / 2), 0, 0, R(2.4, 3.6), 2.2); for (let k = 0; k < 3; k++) basket(b, frame(cx + 1.5, 0.03, cz + 1, R(0, TAU)), k * 0.7 - 1, 0, R(-0.3, 0.3), chance(0.7)); cyl(b, null, cx - 1.8, 0.5, cz + 0.5, 0.55, 0.9, 0.55, pick([0x2b5fa5, 0x2f7d4a, 0xc0392b])); }
          } else { // driftwood, tyres and dark seaweed lines at the tide mark
            for (let k = 0; k < 4; k++) { const wx = px - nx * R(1, 5) + tx * R(-6, 6), wz = pz - nz * R(1, 5) + tz * R(-6, 6); if (!inSea(wx, wz)) box(b, frame(wx, 0.03, wz, yawSea + R(-1, 1)), 0, 0.02, 0, R(1.5, 4.5), 0.03, R(0.2, 0.5), pick([0x3a3226, 0x4a4030, 0x5a4a30])); }
            for (let k = 0; k < 3; k++) { const wx = cx + tx * R(-5, 5) - nx * R(0, 3), wz = cz + tz * R(-5, 5) - nz * R(0, 3); if (!inSea(wx, wz)) cyl(b, null, wx, 0.12, wz, 0.65, 0.22, 0.65, 0x1f1f21); }
          }
          for (let k = 0; k < 2; k++) { const fx = px + nx * R(8, 55) + tx * R(-12, 12), fz = pz + nz * R(8, 55) + tz * R(-12, 12); if (inSea(fx, fz) && floaters.length < 900) { floaters.push({ x: fx, z: fz, yaw: R(0, TAU), ph: R(0, TAU), v: (rnd() * 6) | 0, amp: 0.8 }); nF++; } }
          nCl++;
        }
        carry -= L;
      }
    }
    // the same life on the sand beside coast roads, where a driver can actually see it
    const csegs = []; for (const line of coastLines) for (let i = 0; i + 3 < line.length; i += 2) { const ax = line[i], az = line[i + 1], bx = line[i + 2], bz = line[i + 3], L = Math.hypot(bx - ax, bz - az) || 1; csegs.push([ax, az, bx, bz, (bx - ax) / L, (bz - az) / L]); }
    const coastNear = (x, z) => { let bd = 1e9, bs = null; for (const sg of csegs) { if (Math.abs(sg[0] - x) > 220 && Math.abs(sg[2] - x) > 220) continue; const d = segD(x, z, sg[0], sg[1], sg[2], sg[3]); if (d < bd) { bd = d; bs = sg; } } return bs ? { d: bd, tx: bs[4], tz: bs[5], nx: -bs[5], nz: bs[4] } : null; };
    let nRoadSide = 0;
    if (csegs.length) for (const r of roads) {
      if (r.w < 5 || nRoadSide >= 110) continue;
      const mx0 = r.pts[0][0], mz0 = r.pts[0][1]; if (!coastNear(mx0, mz0) && r.pts.length < 2) continue;
      walkRoad(r, () => R(14, 30), (x, z, tx, tz) => {
        if (nRoadSide >= 110) return;
        const side = chance(0.5) ? 1 : -1, off = r.w / 2 + R(6, 20), cx = x - tz * side * off, cz = z + tx * side * off;
        const cn = coastNear(cx, cz); if (!cn || cn.d < 7 || cn.d > 140) return;
        if (bldAt(cx, cz, 3) || inSea(cx, cz) || inPark(cx, cz)) return;
        const rd = roadAt(cx, cz); if (rd && rd.gap < 3) return;
        const b = B(cx, cz), yawSea = Math.atan2(cn.nx, cn.nz), kind = rnd(), tx2 = cn.tx, tz2 = cn.tz;
        if (kind < 0.6) {
          const n = 1 + (chance(0.4) ? 1 : 0);
          for (let k = 0; k < n; k++) { const bxp = cx + tx2 * (k - n / 2) * 4.2, bzp = cz + tz2 * (k - n / 2) * 4.2; if (bldAt(bxp, bzp, 2) || inSea(bxp, bzp)) continue; beachBoat(b, bxp, bzp, yawSea + R(-0.5, 0.5), (rnd() * 6) | 0); nB++; }
          netPatch(b, cx + R(-4, 4), cz + R(-4, 4)); const gx = cx + tx2 * 3 - cn.nx * 2, gz = cz + tz2 * 3 - cn.nz * 2; person(b, frame(gx, 0.03, gz, 0), 0, 0, 0, R(0, TAU), { sit: chance(0.7) });
        } else if (kind < 0.85) { net(b, frame(cx, 0.03, cz, yawSea + PI / 2), 0, 0, R(2.4, 3.6), 2.2); for (let k = 0; k < 3; k++) basket(b, frame(cx + 1.5, 0.03, cz + 1, R(0, TAU)), k * 0.7 - 1, 0, R(-0.3, 0.3), chance(0.7)); cyl(b, null, cx - 1.8, 0.5, cz + 0.5, 0.55, 0.9, 0.55, pick([0x2b5fa5, 0x2f7d4a, 0xc0392b])); }
        else { for (let k = 0; k < 3; k++) cyl(b, null, cx + R(-4, 4), 0.12, cz + R(-4, 4), 0.65, 0.22, 0.65, 0x1f1f21); for (let k = 0; k < 3; k++) box(b, frame(cx + R(-5, 5), 0.03, cz + R(-5, 5), R(0, 3)), 0, 0.04, 0, R(1.5, 3.5), 0.1, R(0.2, 0.4), 0x6a5a3a); }
        nRoadSide++; sites.shore = sites.shore || []; sites.shore.push([cx, cz]);
      });
    }
    count('shoreRoadside', nRoadSide);
    count('shoreClusters', nCl); count('shoreBoats', nB); count('shoreFloaters', nF);
  });
  safe('port', () => {
    const pm = marks.gaza_port; if (!pm) return;
    const c = Math.cos(turnPort), s = Math.sin(turnPort), W = (lx, lz) => [pm[0] + lx * c + lz * s, pm[1] - lx * s + lz * c];
    sites.port = [pm[0], pm[1], turnPort];
    const b = B(pm[0], pm[1]);
    // on the quay: crates, nets, barrels, fishermen
    for (let i = 0; i < 26; i++) {
      const lx = R(-30, 30), lz = R(-1.6, 4.2), [x, z] = W(lx, lz), F = frame(x, 1.2, z, -turnPort + R(-0.3, 0.3)), k = (rnd() * 4) | 0;
      if (k === 0) { crate(b, F, 0, 0, 0, 0.55, 0.4, pick([0xeeeeea, 0x2f6fb5, 0xd9602c]), pick([0xb9c4cc, null])); crate(b, F, 0, 0.18, 0, 0.55, 0.4, pick([0xeeeeea, 0x2f6fb5]), null); }
      else if (k === 1) { box(b, F, 0, 0.18, 0, R(1.2, 2.2), 0.36, R(1, 1.6), pick([0x3f6277, 0x5a7d4a, 0x7a6a3a])); for (let q = 0; q < 6; q++) sph(b, F, R(-0.9, 0.9), 0.4, R(-0.6, 0.6), 0.15, 0.15, 0.15, 0xf08a1c); }
      else if (k === 2) { cyl(b, F, 0, 0.45, 0, 0.55, 0.9, 0.55, pick([0x2b5fa5, 0x2f7d4a, 0xc0392b])); }
      else person(b, F, 0, 0, 0, R(0, TAU), { sit: chance(0.5) });
      count('portProps');
    }
    for (let lx = -33; lx <= 33; lx += 6.6) { const [x, z] = W(lx, 3.7); cyl5(b, null, x, 4.2, z, 0.07, 6, 0.07, 0xb9bcbf); sph(b, null, x, 7.25, z, 0.14, 0.14, 0.14, 0xd9b04a); addFlag(x, 7.15, z, c, -s, Math.abs(lx) < 2 ? 3.4 : 2.2, Math.abs(lx) < 2 ? 2.0 : 1.3, { cell: Math.abs(lx) < 2 ? 0 : undefined, fg: 0.1, A: 0.15 }); count('portFlags'); }
    // a small wooden pier with posts and ropes
    for (const px0 of [0]) {
      const [x, z] = W(px0, -6.5), F = frame(x, 0, z, -turnPort);
      box(b, F, 0, 0.85, 0, 1.8, 0.08, 7.2, WOODL);
      for (let k = 0; k < 4; k++) for (const sx of [-1, 1]) { cyl(b, F, sx * 0.95, 0.9, -3 + k * 2, 0.16, 1.8, 0.16, 0x5b4630); cyl(b, F, sx * 0.95, 1.82, -3 + k * 2, 0.2, 0.06, 0.2, 0x3c2f20); }
      for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) seg3(b, F, [sx * 0.95, 1.7, -3 + k * 2], [sx * 0.95, 1.55, -1 + k * 2], 0.04, 0xc9b78a);
    }
    // moored boats outside the breakwaters and offshore
    const spots = [];
    for (let k = 0; k < 6; k++) { const sd = k % 2 ? 1 : -1; spots.push(W(sd * (39 + R(0, 3)), -8 - Math.floor(k / 2) * 11 - R(0, 3))); }
    for (let k = 0; k < 8; k++) spots.push(W(R(-45, 45), -R(58, 95)));
    for (const [x, z] of spots) if (inSea(x, z)) floaters.push({ x, z, yaw: R(0, TAU), ph: R(0, TAU), v: (rnd() * 6) | 0, amp: 0.8, port: true });
  });

  /* ---------- 3b. donkey carts (animated) ---------- */
  const carts = [];
  let cartBody = null, cartLegs = null, cartWheels = null;
  safe('donkeys', () => {
    const el = roads.filter((r) => r.w >= 5 && r.w <= 16 && roadLen(r) > 150), om = marks.omari_mosque || [0, 0];
    el.sort((a, b) => dist2(a.pts[0][0], a.pts[0][1], om[0], om[1]) - dist2(b.pts[0][0], b.pts[0][1], om[0], om[1]));
    const pool = el.slice(0, 25); const moving = [];
    while (moving.length < 5 && pool.length) moving.push(pool.splice((rnd() * pool.length) | 0, 1)[0]);
    const body = new MB();
    const DONK = [0x8d8a85, 0x6b4a32, 0x7a7168, 0x5a4a3c];
    const build = (kind) => {
      const F = null, dc = pick(DONK), col = pick([0xb5352b, 0x2f61a8, 0x2f7d4a]);
      const D = { dc };
      // donkey (+z forward), centred at z = 2.0
      sph1(body, F, 0, 0.98, 2.0, 0.5, 0.52, 1.35, dc); sph1(body, F, 0, 0.85, 2.0, 0.42, 0.34, 1.1, 0xd8d2c6);
      box(body, F, 0, 1.18, 2.7, 0.22, 0.5, 0.26, dc, -0.55); sph1(body, F, 0, 1.42, 2.95, 0.24, 0.26, 0.5, dc); sph1(body, F, 0, 1.34, 3.17, 0.17, 0.17, 0.22, 0xd8d2c6);
      for (const sx of [-0.09, 0.09]) box(body, F, sx, 1.7, 2.82, 0.07, 0.36, 0.05, dc, -0.1, 0, sx * 3);
      box(body, F, 0, 1.12, 2.55, 0.04, 0.22, 0.08, 0x3a342e, -0.5); box(body, F, 0, 0.95, 1.2, 0.07, 0.07, 0.5, dc, 0.7); box(body, F, 0, 1.12, 2.55, 0.5, 0.12, 0.14, col);
      box(body, F, 0, 1.08, 2.15, 0.56, 0.06, 0.1, col);
      // shafts and cart
      for (const sx of [-0.4, 0.4]) { box(body, F, sx, 0.95, 0.5, 0.05, 0.05, 3.0, WOOD); }
      box(body, F, 0, 0.8, -0.8, 1.15, 0.1, 1.9, WOODL);
      for (const sx of [-0.56, 0.56]) box(body, F, sx, 0.95, -0.8, 0.05, 0.22, 1.9, WOOD); box(body, F, 0, 0.95, -1.75, 1.15, 0.22, 0.05, WOOD);
      box(body, F, 0, 0.78, -0.8, 1.4, 0.05, 0.1, 0x4a3a2a);
      const load = (rnd() * 3) | 0;
      if (load === 0) { for (let k = 0; k < 9; k++) sph(body, F, R(-0.35, 0.35), 1.05 + (k > 5 ? 0.3 : 0), -1.2 + R(-0.5, 0.5) + (k > 5 ? 0.3 : 0), 0.38, 0.38, 0.38, jit(0x3d7a3a, 0.25)); }
      else if (load === 1) { for (let k = 0; k < 4; k++) crate(body, F, (k % 2 - 0.5) * 0.55, 0.85 + Math.floor(k / 2) * 0.18, -1.2 + (k % 2 ? 0.1 : -0.1) - Math.floor(k / 2) * 0.1, 0.52, 0.45, WOOD, pick(FRUIT)); }
      else { for (let k = 0; k < 5; k++) sph1(body, F, R(-0.3, 0.3), 1.1 + (k > 2 ? 0.25 : 0), -1.0 - (k % 3) * 0.4, 0.6, 0.35, 0.5, 0xd8cdb0); }
      person(body, null, 0.15, 0.55, -0.15, R(-0.2, 0.2), { sit: true });
      return D;
    };
    const legG = new MB(); // leg: pivot at the top
    box(legG, null, 0, -0.34, 0, 0.1, 0.68, 0.1, 0xffffff); box(legG, null, 0, -0.74, 0, 0.12, 0.1, 0.13, 0x333333);
    const wheelG = new MB();
    cyl(wheelG, null, 0, 0, 0, 0.86, 0.1, 0.86, 0x1d1d1f, 0, 0, PI / 2); cyl(wheelG, null, 0, 0, 0, 0.3, 0.14, 0.3, 0xb8bcc0, 0, 0, PI / 2);
    for (let k = 0; k < 3; k++) box(wheelG, null, 0, 0, 0, 0.12, 0.7, 0.04, 0x8a6a45, k * 1.047);
    const entries = [];
    const mk = (r, parked, px, pz, pyaw) => { const D = build(); entries.push({ D, r, parked, px, pz, pyaw }); };
    // we need one body mesh per cart cluster because the cart load differs; merge all into one geometry per cart
    // keep it cheap: one shared body geometry (the first one), others reuse it with a different colour tint
    const dummyCount = moving.length + Math.min(3, (sites.parkedCarts || []).length);
    // build a single body geometry
    mk(null, true, 0, 0, 0);
    const bodyGeo = body.geometry(), legGeo = legG.geometry(), wheelGeo = wheelG.geometry();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
    const total = dummyCount * 1;
    cartBody = new THREE.InstancedMesh(bodyGeo, mat, total); cartLegs = new THREE.InstancedMesh(legGeo, mat, total * 4); cartWheels = new THREE.InstancedMesh(wheelGeo, mat, total * 2);
    cartBody.frustumCulled = cartLegs.frustumCulled = cartWheels.frustumCulled = false;
    const tint = new THREE.Color();
    let ci = 0;
    const addCart = (route, parked, px, pz, pyaw) => {
      const dc = pick(DONK); tint.setHex(0xffffff);
      for (let k = 0; k < 4; k++) cartLegs.setColorAt(ci * 4 + k, tint.setHex(dc));
      carts.push({ i: ci, route, parked, x: px, z: pz, yaw: pyaw || 0, s: R(0, 100), pol: null });
      if (route) { const pts = route.pts; let acc = 0; const cum = [0]; for (let j = 0; j + 1 < pts.length; j++) { acc += Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]); cum.push(acc); } carts[carts.length - 1].cum = cum; carts[carts.length - 1].total = acc;  carts[carts.length - 1].dir = chance(0.5) ? 1 : -1; carts[carts.length - 1].offK = chance(0.5) ? 1 : -1; carts[carts.length - 1].win = Math.min(acc, R(160, 260)); carts[carts.length - 1].s0 = R(0, acc - carts[carts.length - 1].win); }
      ci++;
    };
    for (const r of moving) addCart(r, false);
    const pk = (sites.parkedCarts || []).slice(0, 3); for (const [x, z, y] of pk) addCart(null, true, x, z, y + PI);
    while (ci < total) addCart(null, true, 0, -9999, 0);
    for (let k = 0; k < carts.length; k++) { cartBody.setColorAt(k, tint.setHex(0xffffff)); }
    cartBody.instanceColor && (cartBody.instanceColor.needsUpdate = true); cartLegs.instanceColor && (cartLegs.instanceColor.needsUpdate = true);
    for (const m of [cartBody, cartLegs, cartWheels]) group.add(m);
    count('donkeyCarts', carts.filter((c) => c.route || c.x !== 0).length); sites.cart = carts.filter((c) => c.route).map((c) => c.route.pts[0]);
    const O = new THREE.Object3D(), Fm = new THREE.Matrix4(), Mm = new THREE.Matrix4(), Rm = new THREE.Matrix4();
    const place = (c, s, step) => {
      if (c.parked) { if (c.z < -9000) { Fm.makeScale(0, 0, 0); } else Fm.compose(_v.set(c.x, 0.15 + SY - 0.15, c.z), _q.setFromAxisAngle(_s.set(0, 1, 0), c.yaw), _s.set(1, 1, 1)); }
      else { // ping-pong along the route window with a smooth stop and turn on the spot at each end (no teleport)
        const ang = ((s + c.s) / c.win) * PI, m = (c.win / 2) * (1 - Math.cos(ang)), vel = Math.sin(ang), dirSm = clamp(vel / 0.3, -1, 1);
        c.vel = Math.abs(vel); c.roll = (c.roll || 0) + Math.abs(m - (c.lastM ?? m)) / 0.43; c.lastM = m;
        const pos = c.s0 + m, sOn = clamp(pos, 0, c.total - 0.01), cum = c.cum;
        let j = 0; while (j + 2 < cum.length && sOn > cum[j + 1]) j++;
        const a = c.route.pts[j], b = c.route.pts[j + 1], sl = cum[j + 1] - cum[j] || 1, t = clamp((sOn - cum[j]) / sl, 0, 1), tx = (b[0] - a[0]) / sl, tz = (b[1] - a[1]) / sl;
        const off = (c.route.w / 2 - 1.25) * c.offK * dirSm, px = a[0] + (b[0] - a[0]) * t - tz * off, pz = a[1] + (b[1] - a[1]) * t + tx * off;
        Fm.compose(_v.set(px, 0.16, pz), _q.setFromAxisAngle(_s.set(0, 1, 0), Math.atan2(tx, tz) + (1 - dirSm) * 0.5 * PI), _s.set(1, 1, 1));
      }
      c.F = Fm.clone();
    };
    let tt = 0;
    const animate = (dt, cam) => {
      tt += dt;
      for (const c of carts) {
        if (c.parked && c.F) continue;
        const dist = tt * 1.0; place(c, dist);
        const F = c.F, vel = c.parked ? 0 : c.vel, ph = c.parked ? 0 : (c.roll || 0) * 1.5, bob = c.parked ? 0 : Math.sin(ph * 2) * 0.015 * vel;
        Mm.makeTranslation(0, bob, 0).premultiply(F); cartBody.setMatrixAt(c.i, Mm);
        const legs = [[-0.17, 2.45, 0], [0.17, 2.45, 1], [-0.17, 1.55, 1], [0.17, 1.55, 0]];
        for (let k = 0; k < 4; k++) { const sw = c.parked ? 0 : Math.sin(ph + legs[k][2] * PI) * 0.5 * vel; Rm.makeRotationX(sw); Mm.makeTranslation(legs[k][0], 0.82 + bob, legs[k][1]).multiply(Rm).premultiply(F); cartLegs.setMatrixAt(c.i * 4 + k, Mm); }
        for (let k = 0; k < 2; k++) { Rm.makeRotationX(c.parked ? 0 : c.roll || 0); Mm.makeTranslation(k ? 0.66 : -0.66, 0.43, -0.9).multiply(Rm).premultiply(F); cartWheels.setMatrixAt(c.i * 2 + k, Mm); }
      }
      cartBody.instanceMatrix.needsUpdate = cartLegs.instanceMatrix.needsUpdate = cartWheels.instanceMatrix.needsUpdate = true;
    };
    animate(0, null);
    let acc = 0; updaters.push((dt, cam) => { acc += dt; if (acc < 0.033) return; animate(acc, cam); acc = 0; });
  });

  // A game of catch on clear ground in the parks.
  for(const park of parkP) {
    const [x0,z0,x1,z1]=park.bb;
    const x=(x0+x1)/2,z=(z0+z1)/2;
    if(!inPark(x,z)||!free(x,z,4,5)||!free(x-2,z,2,4)||!free(x+2,z,2,4))continue;
    for(const s of [-1,1]) {
      const f=frame(x+s*2,.07,z,-s*PI/2).scale(new THREE.Vector3(.73,.73,.73));
      person(B(x,z),f,0,0,0,0,{shirt:s<0?0xc55037:0x287a87});
    }
    const ball=new THREE.Mesh(new THREE.SphereGeometry(.135,10,7),new THREE.MeshStandardMaterial({color:0xe09339}));
    group.add(ball);
    updaters.push((dt,cam,t)=>{
      const u=Math.abs((t*.84)%2-1);
      ball.position.set(x+3.46*(u-.5),.72+4.4*u*(1-u),z);
    });
    count('catch');
  }

  /* ---------- build the static chunks ---------- */
  const mainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
  let tris = 0;
  safe('chunks', () => {
    for (const [k, b] of chunks) {
      if (!b.n) continue;
      const nTri = b.n / 3, g = b.geometry(true), m = new THREE.Mesh(g, mainMat); m.matrixAutoUpdate = false; m.castShadow = false; m.receiveShadow = true; m.name = 'sl_chunk_' + k; group.add(m); tris += nTri;
    }
    stats.staticTris = tris; stats.chunks = chunks.size; chunks.clear();
  });
  safe('signsMesh', () => {
    if (!sigPos.length || !sigMat) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(sigPos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(sigNor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(sigUv, 2)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, sigMat); m.matrixAutoUpdate = false; group.add(m); count('signQuads', sigPos.length / 18);
  });
  safe('glow', () => {
    if (!glowB.n) return;
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    Object.defineProperty(mat, 'emissiveIntensity', { get() { return this.opacity; }, set(v) { this.opacity = Math.min(0.85, v * 0.75); this.visible = v > 0.02; }, configurable: true });
    mat.visible = false; night.push(mat);
    const m = new THREE.Mesh(glowB.geometry(), mat); m.frustumCulled = false; m.renderOrder = 4; group.add(m);
  });
  safe('bulbs', () => {
    if (!bulbs.n) return;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xfff2d0, roughness: 0.5, emissive: 0xffd98a, emissiveIntensity: 0 }); night.push(mat);
    group.add(new THREE.Mesh(bulbs.geometry(), mat));
  });

  /* ---------- flags (dynamic cloth, one draw call, atlas of flat-drawn flags) ---------- */
  const drawFlag = (g, id, ox, oy) => {
    const W = 256, H = 128, TAU2 = Math.PI * 2;
    const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(ox + x, oy + y, w, h); };
    const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(ox + x, oy + y) : g.moveTo(ox + x, oy + y))); g.closePath(); g.fill(); };
    const circ = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(ox + x, oy + y, r, 0, TAU2); g.fill(); };
    const clipR = (x, y, w, h, fn) => { g.save(); g.beginPath(); g.rect(ox + x, oy + y, w, h); g.clip(); fn(); g.restore(); };
    const star = (cx, cy, ro, ri, n, rot, c) => { const pts = []; for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, r = i % 2 ? ri : ro; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } poly(pts, c); };
    const tri3 = (c1, c2, c3) => { rect(0, 0, W, 43, c1); rect(0, 43, W, 42, c2); rect(0, 85, W, 43, c3); };
    clipR(0, 0, W, H, () => {
      switch (id) {
        case 0: case 15: tri3('#141414', '#f4f4f0', '#007a3d'); poly([[0, 0], [64, 64], [0, 128]], '#ce1126'); break;
        case 1: rect(0, 0, W, H, '#e30a17'); circ(96, 64, 36, '#ffffff'); circ(107, 64, 29, '#e30a17'); star(150, 64, 19, 7.6, 5, Math.PI, '#ffffff'); break;
        case 2: for (let i = 0; i < 14; i++) rect(0, (i * H) / 14, W, H / 14 + 0.6, i % 2 ? '#ffffff' : '#cc0001'); rect(0, 0, 128, 73, '#010066'); circ(50, 36.5, 22, '#ffcc00'); circ(58, 36.5, 18, '#010066'); star(86, 36.5, 17, 7.5, 14, -Math.PI / 2, '#ffcc00'); break;
        case 3:
          rect(0, 0, W, 64, '#e03c31'); rect(0, 64, W, 64, '#001489');
          g.lineJoin = 'miter'; g.lineCap = 'butt';
          for (const [lw, col] of [[40, '#ffffff'], [24, '#007749']]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(ox - 30, oy - 20); g.lineTo(ox + 96, oy + 64); g.lineTo(ox + W + 5, oy + 64); g.moveTo(ox - 30, oy + 148); g.lineTo(ox + 96, oy + 64); g.stroke(); }
          poly([[0, 14.4], [0, 113.6], [74, 64]], '#ffb81c'); poly([[0, 22], [0, 106], [63, 64]], '#000000'); break;
        case 4: rect(0, 0, 86, H, '#169b62'); rect(85, 0, 86, H, '#ffffff'); rect(170, 0, 86, H, '#ff883e'); break;
        case 5:
          rect(0, 0, W, 32, '#aa151b'); rect(0, 32, W, 64, '#f1bf00'); rect(0, 96, W, 32, '#aa151b');
          rect(62, 49, 6, 30, '#e8e2d0'); rect(96, 49, 6, 30, '#e8e2d0'); rect(60, 47, 10, 3, '#aa151b'); rect(94, 47, 10, 3, '#aa151b'); rect(76, 44, 12, 7, '#c9a227');
          poly([[72, 52], [92, 52], [92, 67], [82, 80], [72, 67]], '#aa151b'); rect(72, 52, 10, 13, '#f8f0c8'); rect(82, 65, 10, 2, '#f8f0c8'); break;
        case 6: tri3('#000000', '#ffffff', '#007a3d'); poly([[0, 0], [128, 64], [0, 128]], '#ce1126'); star(40, 64, 16, 6.5, 7, -Math.PI / 2, '#ffffff'); break;
        case 7:
          rect(0, 0, 128, H, '#006233'); rect(128, 0, 128, H, '#ffffff'); circ(128, 64, 36, '#d21034');
          clipR(0, 0, 128, H, () => circ(140, 64, 29, '#006233')); clipR(128, 0, 128, H, () => circ(140, 64, 29, '#ffffff'));
          star(143, 64, 18, 7.2, 5, Math.PI, '#d21034'); break;
        case 8: rect(0, 0, W, H, '#c1272d'); g.strokeStyle = '#006233'; g.lineWidth = 5; g.lineJoin = 'miter'; g.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k * 4 * Math.PI) / 5; g.lineTo(ox + 128 + Math.cos(a) * 37, oy + 66 + Math.sin(a) * 37); } g.closePath(); g.stroke(); break;
        case 9: rect(0, 0, W, 64, '#e70013'); rect(0, 64, W, 64, '#ffffff'); break;
        case 10: rect(0, 0, W, H, '#01411c'); rect(0, 0, 64, H, '#ffffff'); circ(158, 64, 38, '#ffffff'); circ(172, 55, 32, '#01411c'); star(187, 47, 14, 5.6, 5, -Math.PI / 2 + 0.6, '#ffffff'); break;
        case 11: tri3('#ce1126', '#ffffff', '#000000'); break;
        case 12: { rect(0, 0, W, H, '#8d1b3d'); const pts = [[0, 0]], th = H / 9; for (let k = 0; k < 9; k++) { pts.push([60, k * th]); pts.push([84, k * th + th / 2]); } pts.push([60, H], [0, H]); poly(pts, '#ffffff'); break; }
        case 13: tri3('#ce1126', '#ffffff', '#000000'); poly([[124, 56], [132, 56], [132, 74], [124, 74]], '#c09300'); circ(128, 51, 4.5, '#c09300'); poly([[124, 58], [106, 50], [104, 62], [108, 72], [124, 70]], '#c09300'); poly([[132, 58], [150, 50], [152, 62], [148, 72], [132, 70]], '#c09300'); rect(125, 62, 6, 2, '#ce1126'); rect(125, 64, 6, 2, '#ffffff'); rect(125, 66, 6, 2, '#000000'); break;
        case 14: rect(0, 0, W, H, '#009b3a'); poly([[128, 8], [246, 64], [128, 120], [10, 64]], '#ffdf00'); circ(128, 64, 36, '#002776'); clipR(92, 28, 72, 72, () => { g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.moveTo(ox + 90, oy + 62); g.quadraticCurveTo(ox + 125, oy + 92, ox + 166, oy + 46); g.stroke(); }); break;
        default: break;
      }
    });
  };
  safe('flagMesh', () => {
    if (!flags.length) return;
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d');
    for (let id = 0; id < 16; id++) drawFlag(g, id, (id % 4) * 256, Math.floor(id / 4) * 128);
    g.fillStyle = '#9a9ea2'; g.fillRect(768, 384, 256, 128); // cell 15 doubles as the metal of the staffs
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    const NC = 5, V = (NC + 1) * 2, CS = 90, cells = new Map();
    for (const f of flags) { const k = Math.floor(f.x / CS) + ',' + Math.floor(f.z / CS); let c = cells.get(k); if (!c) cells.set(k, (c = { list: [], cx: (Math.floor(f.x / CS) + 0.5) * CS, cz: (Math.floor(f.z / CS) + 0.5) * CS })); c.list.push(f); }
    const upd = (c, t, gust) => {
      const pos = c.pos;
      for (let i = 0; i < c.list.length; i++) {
        const f = c.list[i], A = f.A * gust;
        for (let cc = 0; cc <= NC; cc++) {
          const u = cc / NC, w0 = Math.sin(t * f.sp + u * 6.2 + f.ph) * A * (0.2 + 0.8 * u);
          for (let r = 0; r < 2; r++) {
            const wv = w0 + (r ? Math.sin(t * f.sp * 0.7 + u * 4 + f.ph + 1.7) * A * 0.3 * u : 0), o = (i * V + cc * 2 + r) * 3;
            if (f.vert) { const T = (1 - r) * f.h; pos[o] = f.x + f.ux * T + f.nx * wv; pos[o + 1] = f.y - u * f.w; pos[o + 2] = f.z + f.uz * T + f.nz * wv; }
            else { const L = u * f.w; pos[o] = f.x + f.ux * L + f.nx * wv; pos[o + 1] = f.y - r * f.h - u * u * f.dr * f.w; pos[o + 2] = f.z + f.uz * L + f.nz * wv; }
          }
        }
      }
      c.pa.needsUpdate = true;
    };
    for (const c of cells.values()) {
      const N = c.list.length, NR = c.list.filter((f) => f.rod).length, pos = new Float32Array((N * V + NR * 4) * 3), nor = new Float32Array((N * V + NR * 4) * 3), uv = new Float32Array((N * V + NR * 4) * 2), idx = new Uint16Array(N * NC * 6 + NR * 6); let ri = 0;
      c.list.forEach((f, i) => {
        const cx = f.cell % 4, cy = (f.cell / 4) | 0, u0 = (cx * 256 + 2) / 1024, u1 = ((cx + 1) * 256 - 2) / 1024, vt = 1 - (cy * 128 + 2) / 512, vb = 1 - ((cy + 1) * 128 - 2) / 512;
        for (let k2 = 0; k2 <= NC; k2++) for (let r = 0; r < 2; r++) { const k = i * V + k2 * 2 + r; uv[k * 2] = u0 + (u1 - u0) * (k2 / NC); uv[k * 2 + 1] = r ? vb : vt; nor[k * 3] = f.nx; nor[k * 3 + 1] = 0; nor[k * 3 + 2] = f.nz; }
        for (let k2 = 0; k2 < NC; k2++) { const a = i * V + k2 * 2, o = (i * NC + k2) * 6; idx.set([a, a + 1, a + 3, a, a + 3, a + 2], o); }
        if (f.rod) { // staff: a thin vertical quad written once
          const [x0, y0, z0, x1, y1, z1] = f.rod, a = N * V + ri * 4, th = 0.045;
          const P4 = [[x0, y0 + th, z0], [x1, y1 + th, z1], [x1, y1 - th, z1], [x0, y0 - th, z0]];
          P4.forEach((q, j) => { pos.set(q, (a + j) * 3); nor.set([0, 1, 0], (a + j) * 3); uv.set([0.9, 0.2], (a + j) * 2); });
          idx.set([a, a + 1, a + 2, a, a + 2, a + 3], N * NC * 6 + ri * 6); ri++;
        }
      });
      const geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3); pa.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', pa); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
      c.pos = pos; c.pa = pa; upd(c, 0, 1); geo.computeBoundingSphere(); geo.boundingSphere.radius += 3;
      c.mesh = new THREE.Mesh(geo, mat); group.add(c.mesh);
    }
    const arr = [...cells.values()]; let fr = 0;
    updaters.push((dt, cam, t) => {
      if (++fr % 2) return; const gust = 0.8 + 0.2 * Math.sin(t * 0.37) + 0.1 * Math.sin(t * 1.3);
      for (const c of arr) if (Math.abs(c.cx - cam.x) < 130 && Math.abs(c.cz - cam.z) < 130) upd(c, t, gust);
    });
    count('flags', flags.length); count('flagCells', arr.length); count('foreignFlags', flags.filter((f) => f.cell > 0 && f.cell < 15).length);
  });

  /* ---------- floating boats and pigeon flocks (instanced, animated) ---------- */
  safe('floaters', () => {
    if (!floaters.length || !boatSrc.length) return;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide }), groups = new Map();
    for (const f of floaters) { const v = f.v % boatSrc.length; if (!groups.has(v)) groups.set(v, []); groups.get(v).push(f); }
    const O = new THREE.Object3D(), metas = [];
    for (const [v, list] of groups) {
      const im = new THREE.InstancedMesh(boatSrc[v].geometry(), mat, list.length); im.frustumCulled = false; group.add(im); metas.push({ im, list });
    }
    const upd = (t) => {
      for (const { im, list } of metas) {
        list.forEach((f, i) => { O.position.set(f.x, 0.14 + Math.sin(t * 0.9 + f.ph) * 0.06 * f.amp, f.z); O.rotation.set(Math.sin(t * 0.7 + f.ph * 2) * 0.03, f.yaw + Math.sin(t * 0.13 + f.ph) * 0.12, Math.sin(t * 1.1 + f.ph) * 0.05 * f.amp, 'YXZ'); O.updateMatrix(); im.setMatrixAt(i, O.matrix); });
        im.instanceMatrix.needsUpdate = true;
      }
    };
    upd(0); let fr = 0; updaters.push((dt, cam, t) => { if (++fr % 2) return; upd(t); });
    count('floatingBoats', floaters.length);
  });
  safe('pigeons', () => {
    if (!flocks.length) return;
    const bm = new MB();
    sph(bm, null, 0, 0, 0, 0.16, 0.13, 0.34, 0xe4e8ea); sph(bm, null, 0, 0.05, 0.19, 0.1, 0.1, 0.1, 0xe4e8ea); box(bm, null, 0, 0, -0.2, 0.1, 0.015, 0.16, 0xc9cfd3);
    box(bm, null, -0.2, 0.04, 0, 0.3, 0.012, 0.18, 0xc0c7cc, 0, 0, 0.35); box(bm, null, 0.2, 0.04, 0, 0.3, 0.012, 0.18, 0xc0c7cc, 0, 0, -0.35);
    const total = flocks.reduce((a, f) => a + f.n, 0), im = new THREE.InstancedMesh(bm.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), total);
    im.frustumCulled = false; const c = new THREE.Color();
    let k = 0; for (const f of flocks) { f.birds = []; for (let i = 0; i < f.n; i++) { f.birds.push({ o: R(-0.5, 0.5), r: R(-2.5, 2.5), y: R(-1.5, 1.5), fl: R(0, TAU) }); im.setColorAt(k++, c.setScalar(R(0.6, 1))); } }
    group.add(im);
    const O = new THREE.Object3D(); let fr = 0;
    updaters.push((dt, cam, t) => {
      if (++fr % 2) return; let idx = 0;
      for (const f of flocks) for (const b of f.birds) {
        const th = f.ph + t * f.w + b.o, rr = f.rad + b.r, s = Math.sign(f.w);
        O.position.set(f.x + Math.cos(th) * rr, f.y + b.y + Math.sin(t * 0.8 + b.fl) * 0.5, f.z + Math.sin(th) * rr);
        O.rotation.set(0, Math.atan2(-Math.sin(th) * s, Math.cos(th) * s), -0.45 * s + Math.sin(t * 9 + b.fl) * 0.25, 'YXZ'); O.scale.setScalar(1.25); O.updateMatrix(); im.setMatrixAt(idx++, O.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    });
    count('flyingPigeons', total);
  });

  /* ---------- wrap up ---------- */
  for (let i = childStart; i < group.children.length; i++) group.children[i].userData.sl = true;
  stats.drawCalls = group.children.length - childStart;
  if (typeof window !== 'undefined') window.__SL = { stats, sites, flags: flags.length, flagList: flags };
  const dead = new Set();
  const api = {
    update(dt, camPos, time) {
      for (let i = 0; i < updaters.length; i++) {
        if (dead.has(i)) continue;
        try { updaters[i](dt, camPos, time); } catch (e) { dead.add(i); console.warn('[streetlife] updater disabled: ' + (e && e.message)); }
      }
    },
  };
  if (typeof window !== 'undefined') window.__SL.api = api;
  return api;
}
