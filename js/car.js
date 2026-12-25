// Procedural vehicle builder + the hero car.
// The body is a LOFT: cross-section rings (superellipse lower body, tumblehome greenhouse) are skinned
// between stations along z with monotone cubic interpolation, so hood / screen / roof / tail flow as
// smooth surfaces. Wheel arches are cut by pushing skin vertices into a tunnel, lights / grille / stripes
// are patches cut out of the same skin. Everything is flat colours (no gradients, no gradient textures).
// Front is +Z, the car's left is +X. Nothing here imitates a real brand.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// monotone cubic interpolation (no overshoot between keyframes); xs ascending
export function pchip(xs, ys) {
  const n = xs.length, h = [], del = [], d = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; del[i] = (ys[i + 1] - ys[i]) / h[i]; }
  if (n === 2) { d[0] = d[1] = del[0]; } else {
    d[0] = del[0]; d[n - 1] = del[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (del[i - 1] * del[i] <= 0) d[i] = 0;
      else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; d[i] = (w1 + w2) / (w1 / del[i - 1] + w2 / del[i]); }
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] > x) hi = m; else lo = m; }
    const t = (x - xs[lo]) / h[lo], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[lo] + (t3 - 2 * t2 + t) * h[lo] * d[lo] + (-2 * t3 + 3 * t2) * ys[hi] + (t3 - t2) * h[lo] * d[hi];
  };
}

// merges transformed geometry into per-material buckets (non indexed, flat arrays)
class Collector {
  constructor(THREE, remap = {}) {
    this.T = THREE; this.remap = remap; this.b = {};
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  bucket(name) {
    if (name in this.remap) name = this.remap[name];
    if (!name) return null;
    return (this.b[name] ||= { p: [], n: [], uv: [] });
  }
  add(name, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const b = this.bucket(name);
    if (!b) { geo.dispose(); return; }
    this.e.set(rx, ry, rz); this.q.setFromEuler(this.e);
    this.m4.compose(this.v.set(x, y, z), this.q, this.s.set(sx, sy, sz));
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(this.m4);
    const pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv ? g.attributes.uv.array : null;
    for (let i = 0; i < pa.length; i++) { b.p.push(pa[i]); b.n.push(na[i]); }
    for (let i = 0; i < pa.length / 3; i++) b.uv.push(ua ? ua[i * 2] : 0, ua ? ua[i * 2 + 1] : 0);
    g.dispose(); if (g !== geo) geo.dispose();
  }
  vert(name, px, py, pz, nx, ny, nz, u = 0, v = 0) { const b = this.bucket(name); if (!b) return; b.p.push(px, py, pz); b.n.push(nx, ny, nz); b.uv.push(u, v); }
  geometries() {
    const out = {};
    for (const k in this.b) {
      const b = this.b[k]; if (!b.p.length) continue;
      const g = new this.T.BufferGeometry();
      g.setAttribute('position', new this.T.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new this.T.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new this.T.Float32BufferAttribute(b.uv, 2));
      out[k] = g;
    }
    return out;
  }
  get tris() { let t = 0; for (const k in this.b) t += this.b[k].p.length / 9; return t; }
}

// box with rounded edges and smooth normals
function rbox(T, w, h, d, r = 0.02, s = 2) {
  const g = new T.BoxGeometry(w, h, d, s, s, s), p = g.attributes.position, n = g.attributes.normal;
  const hx = Math.max(0, w / 2 - r), hy = Math.max(0, h / 2 - r), hz = Math.max(0, d / 2 - r);
  const v = new T.Vector3(), c = new T.Vector3(), dv = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    dv.copy(v).sub(c);
    if (dv.lengthSq() > 1e-12) { dv.setLength(r); n.setXYZ(i, dv.x / r, dv.y / r, dv.z / r); v.copy(c).add(dv); p.setXYZ(i, v.x, v.y, v.z); }
  }
  return g;
}

// ---------------------------------------------------------------- wheels
const wheelCache = new Map();
function wheelGeos(T, W, hi) {
  const key = [W.R, W.w, W.rimFrac, W.style, hi].join('|');
  if (wheelCache.has(key)) return wheelCache.get(key);
  const { R, w } = W, rimR = R * (W.rimFrac || 0.72), style = W.style || 'alloy5';
  const C = new Collector(T, hi ? {} : { disc: 'rimM', caliperR: null, caliperL: null });
  const seg = hi ? 36 : 16;
  const f = R - rimR;
  const tp = [[rimR - 0.01, -0.36 * w], [rimR + 0.012, -0.47 * w], [rimR + f * 0.35, -0.5 * w], [rimR + f * 0.82, -0.455 * w], [R - 0.012, -0.34 * w], [R, -0.2 * w]];
  const tps = [[rimR - 0.01, -0.36 * w], [rimR + f * 0.4, -0.5 * w], [R - 0.012, -0.34 * w], [R, -0.2 * w]];
  const prof = (hi ? tp : tps).concat((hi ? tp : tps).slice().reverse().map(([r, a]) => [r, -a])).map(([r, a]) => new T.Vector2(r, a));
  C.add('tyre', new T.LatheGeometry(prof, seg).rotateZ(-Math.PI / 2));
  const xo = w / 2 - 0.035;
  // rim lip
  C.add('rimM', new T.LatheGeometry([new T.Vector2(rimR - 0.045, xo - 0.03), new T.Vector2(rimR - 0.004, xo - 0.006), new T.Vector2(rimR + 0.006, xo - 0.03), new T.Vector2(rimR + 0.006, xo - 0.1)], seg).rotateZ(-Math.PI / 2));
  if (style === 'steel') {
    C.add('disc', new T.CircleGeometry(rimR - 0.012, seg).rotateY(Math.PI / 2), xo - 0.045);
    C.add('rimM', new T.LatheGeometry([new T.Vector2(0, 0.035), new T.Vector2(0.075, 0.035), new T.Vector2(0.09, 0.015), new T.Vector2(0.09, -0.02)], 14).rotateZ(-Math.PI / 2), xo - 0.035);
    if (hi) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; C.add('rimM', new T.CylinderGeometry(0.014, 0.014, 0.02, 8).rotateZ(-Math.PI / 2), xo - 0.032, Math.cos(a) * 0.055, Math.sin(a) * 0.055); }
  } else {
    const n = style === 'alloy10' ? 10 : 5, hub = 0.045;
    C.add('disc', new T.CircleGeometry(rimR - 0.02, seg).rotateY(Math.PI / 2), xo - 0.075);
    if (hi) C.add('disc', new T.RingGeometry(rimR * 0.42, rimR * 0.9, seg, 1).rotateY(Math.PI / 2), xo - 0.06);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, len = rimR - 0.035 - hub;
      const wd = style === 'alloy10' ? 0.03 : 0.058;
      const g = rbox(T, 0.026, len, wd, 0.008, hi ? 2 : 1).translate(xo - 0.022, hub + len / 2 - 0.004, 0);
      C.add('rimM', g, 0, 0, 0, a);
      if (style === 'alloy5' && hi) C.add('rimM', rbox(T, 0.022, len * 0.45, wd * 1.5, 0.008, 2).translate(xo - 0.022, rimR - 0.05, 0), 0, 0, 0, a);
    }
    C.add('rimM', new T.CylinderGeometry(0.055, 0.058, 0.04, 14).rotateZ(-Math.PI / 2), xo - 0.025);
    C.add('chrome', new T.CylinderGeometry(0.02, 0.02, 0.045, 8).rotateZ(-Math.PI / 2), xo - 0.005);
  }
  if (hi) for (const s of [1, -1]) {
    const g = rbox(T, 0.05, 0.11, 0.17, 0.016, 2);
    C.add(s > 0 ? 'caliperR' : 'caliperL', g, s * (xo - 0.095), Math.sin(0.5) * rimR * 0.72, -Math.cos(0.5) * rimR * 0.72, -0.5);
  }
  const out = { geos: C.geometries(), tris: C.tris };
  wheelCache.set(key, out);
  return out;
}

// ---------------------------------------------------------------- the lofted body
function stations(keyZ, step, refine, gap) {
  const z0 = keyZ[0], z1 = keyZ[keyZ.length - 1];
  const set = keyZ.slice();
  for (let z = z0; z < z1; z += step) set.push(z);
  for (const [zc, rad, st] of refine) for (let z = zc - rad; z <= zc + rad; z += st) if (z > z0 && z < z1) set.push(z);
  set.sort((a, b) => a - b);
  const out = [z0];
  for (const z of set) if (z - out[out.length - 1] >= gap && z1 - z >= gap) out.push(z);
  out.push(z1);
  return out;
}

export function buildKit(T, S, hi) {
  const C = new Collector(T, hi ? {} : { trim: 'liner', grille: 'liner', drl: 'head', interior: null, mirror: 'glass', chrome: 'rimM' });
  const NEXP = S.nexp || 3, NB = hi ? 19 : 11;
  const W = S.wheels, keys = S.body, kz = keys.map((k) => k[0]);
  const fHW = pchip(kz, keys.map((k) => k[1])), fYB = pchip(kz, keys.map((k) => k[2])), fYT = pchip(kz, keys.map((k) => k[3])), fTU = pchip(kz, keys.map((k) => k[4]));
  const zEnd = kz[kz.length - 1], zRear = kz[0];
  const bp = (z) => ({ hw: fHW(z), yb: fYB(z), yt: fYT(z), tu: fTU(z) });
  const xAt = (z, y) => { const q = bp(z), b = (q.yt - q.yb) / 2, v = (y - (q.yt + q.yb) / 2) / b; if (Math.abs(v) >= 1) return 0; return q.hw * Math.pow(1 - Math.pow(Math.abs(v), NEXP), 1 / NEXP) * (1 - q.tu * Math.pow((v + 1) / 2, 2)); };

  // ---- generic loft helpers
  const makeLoft = (zs, ringFn) => {
    const rings = zs.map(ringFn), M = rings[0].length, P = new Float32Array(zs.length * M * 3);
    for (let i = 0; i < zs.length; i++) for (let a = 0; a < M; a++) { const o = (i * M + a) * 3; P[o] = rings[i][a][0]; P[o + 1] = rings[i][a][1]; P[o + 2] = zs[i]; }
    return { zs, S: zs.length, M, P };
  };
  const finalize = (L) => {
    const { S: S_, M, P } = L, nv = S_ * M + 2, pos = new Float32Array(nv * 3);
    pos.set(P);
    for (let e = 0; e < 2; e++) {
      const i = e ? S_ - 1 : 0; let cx = 0, cy = 0;
      for (let a = 0; a < M; a++) { cx += P[(i * M + a) * 3]; cy += P[(i * M + a) * 3 + 1]; }
      const o = (S_ * M + e) * 3; pos[o] = cx / M; pos[o + 1] = cy / M; pos[o + 2] = L.zs[i];
    }
    const idx = [];
    for (let i = 0; i < S_ - 1; i++) for (let a = 0; a < M; a++) { const a1 = (a + 1) % M, A = i * M + a, B = i * M + a1, Cc = (i + 1) * M + a, D = (i + 1) * M + a1; idx.push(A, B, Cc, B, D, Cc); }
    L.cr = S_ * M; L.cf = S_ * M + 1;
    for (let a = 0; a < M; a++) { const a1 = (a + 1) % M; idx.push(L.cr, a1, a); idx.push(L.cf, (S_ - 1) * M + a, (S_ - 1) * M + a1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    L.pos = pos; L.N = g.attributes.normal.array; g.dispose();
  };
  const quads = (L, fn, skipLast) => {
    const { S: S_, M, pos, N } = L;
    for (let i = 0; i < S_ - 1; i++) for (let a = 0; a < (skipLast ? M - 1 : M); a++) {
      const a1 = (a + 1) % M, ids = [i * M + a, i * M + a1, (i + 1) * M + a, (i + 1) * M + a1];
      let cx = 0, cy = 0, cz = 0, nx = 0, ny = 0, nz = 0;
      for (const v of ids) { cx += pos[v * 3]; cy += pos[v * 3 + 1]; cz += pos[v * 3 + 2]; nx += N[v * 3]; ny += N[v * 3 + 1]; nz += N[v * 3 + 2]; }
      const nl = Math.hypot(nx, ny, nz) || 1;
      fn(ids, i, a, cx / 4, cy / 4, cz / 4, nx / nl, ny / nl, nz / nl);
    }
  };
  const emitQ = (L, name, ids, off, uvf) => {
    const { pos, N } = L;
    for (const t of [[0, 1, 2], [1, 3, 2]]) for (const j of t) {
      const v = ids[j], x = pos[v * 3] + N[v * 3] * off, y = pos[v * 3 + 1] + N[v * 3 + 1] * off, z = pos[v * 3 + 2] + N[v * 3 + 2] * off;
      const uv = uvf ? uvf(x, y, z) : [0, 0];
      C.vert(name, x, y, z, N[v * 3], N[v * 3 + 1], N[v * 3 + 2], uv[0], uv[1]);
    }
  };
  const emitCaps = (L, name, which) => {
    const { S: S_, M, pos, N } = L, put = (v) => C.vert(name, pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
    for (let a = 0; a < M; a++) {
      const a1 = (a + 1) % M;
      if (which !== 'front') { put(L.cr); put(a1); put(a); }
      if (which !== 'rear') { put(L.cf); put((S_ - 1) * M + a); put((S_ - 1) * M + a1); }
    }
  };

  // ---- lower body
  const ringBody = (z) => {
    const q = bp(z), ym = (q.yb + q.yt) / 2, b = (q.yt - q.yb) / 2, R = [];
    const pt = (k) => {
      const yv = Math.sin(Math.PI / 2 * (-1 + 2 * k / (NB - 1)));
      return [q.hw * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(yv), NEXP)), 1 / NEXP) * (1 - q.tu * Math.pow((yv + 1) / 2, 2)), ym + b * yv];
    };
    for (let k = 0; k < NB; k++) R.push(pt(k));
    for (let k = NB - 2; k >= 1; k--) { const p = pt(k); R.push([-p[0], p[1]]); }
    return R;
  };
  const zsB = stations(kz, hi ? 0.07 : 0.23, [[W.zf, 0.5, hi ? 0.035 : 0.12], [W.zr, 0.5, hi ? 0.035 : 0.12]], hi ? 0.014 : 0.04);
  const Lb = makeLoft(zsB, ringBody);
  finalize(Lb);
  const kB = (a) => (a < NB ? a : Lb.M - a); // ring point -> k (0 bottom .. NB-1 top)
  // wheel arches: triangles are clipped exactly against the arch circle (in the z-y plane); the cut edge is
  // continued inward as a dark tunnel so the wheel really sits in a recess
  const Ra = W.R + (hi ? 0.07 : 0.06), xin = W.tx - W.w / 2 - 0.045, arches = [W.zf, W.zr];
  const vtx = (id) => [Lb.pos[id * 3], Lb.pos[id * 3 + 1], Lb.pos[id * 3 + 2], Lb.N[id * 3], Lb.N[id * 3 + 1], Lb.N[id * 3 + 2]];
  const inArch = (v) => { for (const zw of arches) if (Math.hypot(v[2] - zw, v[1] - W.R) < Ra) return zw; return null; };
  const nearArch = (y, z) => arches.some((zw) => Math.hypot(z - zw, y - W.R) < Ra + 0.12);
  const lerpV = (a, b, t) => { const r = a.map((v, i) => v + (b[i] - v) * t), l = Math.hypot(r[3], r[4], r[5]) || 1; r[3] /= l; r[4] /= l; r[5] /= l; return r; };
  const cutAt = (a, b, zw) => {
    const ain = Math.hypot(a[2] - zw, a[1] - W.R) < Ra; let lo = 0, hi_ = 1;
    for (let i = 0; i < 22; i++) { const m = (lo + hi_) / 2; if ((Math.hypot(a[2] + (b[2] - a[2]) * m - zw, a[1] + (b[1] - a[1]) * m - W.R) < Ra) === ain) lo = m; else hi_ = m; }
    return lerpV(a, b, (lo + hi_) / 2);
  };
  const emitPoly = (name, poly) => { for (let i = 1; i < poly.length - 1; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) C.vert(name, v[0], v[1], v[2], v[3], v[4], v[5]); };
  const wall = (zw, A, B) => {
    const mk = (v, inner) => { const x = inner ? Math.sign(v[0]) * Math.min(Math.abs(v[0]), xin) : v[0], dz = v[2] - zw, dy = v[1] - W.R, l = Math.hypot(dz, dy) || 1; return [x, v[1], v[2], 0, -dy / l, -dz / l]; };
    const q = [mk(A, false), mk(B, false), mk(A, true), mk(B, true)];
    for (const t of [[0, 1, 2], [1, 3, 2], [0, 2, 1], [1, 2, 3]]) for (const j of t) C.vert('liner', q[j][0], q[j][1], q[j][2], q[j][3], q[j][4], q[j][5]);
  };
  const clipTri = (name, vs) => {
    const zws = vs.map(inArch);
    if (!zws[0] && !zws[1] && !zws[2]) { emitPoly(name, vs); return; }
    if (zws[0] && zws[1] && zws[2]) return;
    const zw = zws[0] || zws[1] || zws[2], poly = [], cuts = [];
    for (let i = 0; i < 3; i++) {
      const p = vs[i], q = vs[(i + 1) % 3], pin = !!zws[i], qin = !!zws[(i + 1) % 3];
      if (!pin) poly.push(p);
      if (pin !== qin) { const x = cutAt(p, q, zw); poly.push(x); cuts.push(x); }
    }
    emitPoly(name, poly);
    if (cuts.length === 2) wall(zw, cuts[0], cuts[1]);
  };
  quads(Lb, (ids, i, a, cx, cy, cz, nx, ny, nz) => {
    if (S.cabin && cz > S.cabin.z[0] && cz < S.cabin.z[1] && Math.abs(cx) < S.cabin.x && ny > 0.3) return;
    const kk = Math.min(kB(a), kB((a + 1) % Lb.M));
    if (kk === 0) return;
    let name = 'paint';
    if (kk <= 1) name = 'liner';
    else if ((cz > zEnd - (S.bumper || 0.5) || cz < zRear + (S.bumper || 0.5)) && kk <= (S.bumperK || 3)) name = 'trim';
    const A = vtx(ids[0]), B = vtx(ids[1]), Cc = vtx(ids[2]), D = vtx(ids[3]);
    clipTri(name, [A, B, Cc]); clipTri(name, [B, D, Cc]);
  });
  emitCaps(Lb, 'paint');
  // arch cladding: a dark band round every opening hides the grid-aligned cut edge
  {
    const Wb = hi ? 0.035 : 0.05, nA = hi ? 28 : 14, off = 0.006, e = 0.01;
    const X = (z, y) => xAt(z, y) + off;
    for (const zw of [W.zf, W.zr]) for (const sg of [1, -1]) C.add('liner', new T.CircleGeometry(Ra + 0.004, hi ? 30 : 14, -0.35, Math.PI + 0.7).rotateY(sg * Math.PI / 2), sg * (W.tx - W.w / 2 - 0.045), W.R, zw);
    for (const zw of [W.zf, W.zr]) for (const sg of [1, -1]) {
      const pt = (r, ph) => { const z = zw + r * Math.cos(ph), y = W.R + r * Math.sin(ph), x = X(z, y); const gy = (X(z, y + e) - X(z, y - e)) / (2 * e), gz = (X(z + e, y) - X(z - e, y)) / (2 * e); const l = Math.hypot(1, gy, gz); return [sg * x, y, z, sg / l, -gy / l, -gz / l]; };
      for (let i = 0; i < nA; i++) {
        const p0 = -0.3 + (Math.PI + 0.6) * i / nA, p1 = -0.3 + (Math.PI + 0.6) * (i + 1) / nA;
        const q = [pt(Ra - 0.002, p0), pt(Ra + Wb, p0), pt(Ra - 0.002, p1), pt(Ra + Wb, p1)];
        if (q.some((v) => v[1] < 0.12)) continue;
        for (const t of sg > 0 ? [[0, 2, 1], [1, 2, 3]] : [[0, 1, 2], [1, 3, 2]]) for (const j of t) C.vert('trim', q[j][0], q[j][1], q[j][2], q[j][3], q[j][4], q[j][5]);
      }
    }
  }
  const patch = (name, off, pred, uvf) => quads(Lb, (ids, i, a, cx, cy, cz, nx, ny, nz) => { if (!nearArch(cy, cz) && pred(cx, cy, cz, nx, ny, nz)) emitQ(Lb, name, ids, off, uvf); });
  const ell = (cx, cy, e) => Math.pow((Math.abs(cx) - e.x) / e.ax, 2) + Math.pow((cy - e.y) / e.ay, 2) < 1;
  // lights / grille are smooth separate meshes laid on the skin at the nose and tail
  const surfZ = (x, y, dir) => { for (let z = dir > 0 ? zEnd : zRear, n = 0; n < 400; z -= dir * 0.005, n++) if (Math.abs(x) < xAt(z, y) - 1e-4) return z; return dir > 0 ? zEnd : zRear; };
  const mB = new T.Matrix4(), vx = new T.Vector3(), vy = new T.Vector3(), vn = new T.Vector3(), vp = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const onSkin = (name, geo, x, y, dir, sx, sy, sz, push) => {
    const e = 0.02, z0 = surfZ(x, y, dir), fx = (surfZ(x + e, y, dir) - surfZ(x - e, y, dir)) / (2 * e), fy = (surfZ(x, y + e, dir) - surfZ(x, y - e, dir)) / (2 * e);
    vn.set(dir > 0 ? -fx : fx, dir > 0 ? -fy : fy, dir).normalize();
    vx.crossVectors(UP, vn).normalize(); vy.crossVectors(vn, vx).normalize();
    vp.set(x, y, z0).addScaledVector(vn, push - sz);
    mB.makeBasis(vx.clone().multiplyScalar(sx), vy.clone().multiplyScalar(sy), vn.clone().multiplyScalar(sz)).setPosition(vp);
    const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(mB);
    const b = C.bucket(name);
    if (b) { const pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv.array; for (let i = 0; i < pa.length; i++) { b.p.push(pa[i]); b.n.push(na[i]); } for (let i = 0; i < ua.length; i++) b.uv.push(ua[i]); }
    g.dispose();
  };
  const SPH = (n = 20) => new T.SphereGeometry(1, hi ? n : 9, hi ? Math.round(n * 0.6) : 5);
  if (S.head) {
    const h = S.head;
    for (const sg of [1, -1]) {
      if (hi) onSkin('trim', SPH(), sg * h.x, h.y, 1, h.rx + 0.015, h.ry + 0.012, 0.08, 0.022);
      onSkin('head', SPH(), sg * h.x, h.y, 1, h.rx, h.ry, 0.08, 0.04);
      if (h.drl && hi) onSkin('drl', SPH(), sg * h.x, h.y + h.ry * 0.55, 1, h.rx * 0.92, h.ry * 0.17, 0.08, 0.045);
      if (hi) onSkin('liner', SPH(12), sg * (h.x + h.rx * 0.15), h.y - h.ry * 0.15, 1, h.rx * 0.32, h.ry * 0.55, 0.07, 0.03);
    }
  }
  if (S.grille) {
    const g = S.grille;
    onSkin('grille', rbox(T, 1, 1, 1, 0.1, 2), 0, g.y, 1, g.gx, (g.y1 - g.y0) / 2, 0.05, 0.02);
  }
  if (S.tail) {
    const t = S.tail;
    for (const sg of [1, -1]) {
      if (hi) { onSkin('tail', SPH(), sg * (t.x + 0.04), t.y, -1, t.rx * 0.82, t.ry, 0.05, 0.016); onSkin('drl', SPH(12), sg * (t.x + 0.1), t.y + t.ry * 0.5, -1, t.rx * 0.3, t.ry * 0.12, 0.05, 0.02); }
      else onSkin('tail', SPH(), sg * t.x, t.y, -1, t.rx, t.ry, 0.05, 0.016);
    }
    if (t.bar) onSkin('tail', rbox(T, 1, 1, 1, 0.1, 2), 0, t.y, -1, t.bar, t.ry * 0.28, 0.04, 0.012);
  }
  if (S.fog && hi) {
    const f = S.fog;
    for (const sg of [1, -1]) { onSkin('liner', SPH(14), sg * f.x, f.y, 1, f.ax + 0.02, f.ay + 0.015, 0.05, 0.01); onSkin('drl', SPH(14), sg * f.x, f.y, 1, f.ax, f.ay, 0.05, 0.016); }
  }
  if (S.stripe) {
    const st = S.stripe;
    patch('stripe', 0.004, (cx, cy, cz, nx) => Math.abs(nx) > 0.55 && cy > st.y[0] && cy < st.y[1] && cz > st.z[0] && cz < st.z[1]);
  }
  if (S.lowerPaint2) { /* reserved */ }

  // ---- greenhouse
  const G = S.gh, gz = G.map((k) => k[0]), fYR = pchip(gz, G.map((k) => k[1])), fHR = pchip(gz, G.map((k) => k[2]));
  const ns = hi ? 5 : 2, nc = hi ? 4 : 3, nt = hi ? 5 : 3, NG = ns + 1 + nc + nt, crown = S.crown ?? 0.03;
  const ghAt = (z) => {
    const q = bp(z), hb = (S.hbf || 0.87) * q.hw, y0 = q.yt - 0.08;
    const yr = Math.max(fYR(z), y0 + 0.012), hr = hb * fHR(z), rc = Math.min(S.rc || 0.09, 0.42 * (yr - y0), hr * 0.5);
    return { hb, y0, yr, hr, rc };
  };
  const ringGh = (z) => {
    const { hb, y0, yr, hr, rc } = ghAt(z), half = [], bow = S.bow ?? 0.015;
    for (let i = 0; i <= ns; i++) { const s = i / ns; half.push([hb + (hr - hb) * s + bow * Math.sin(Math.PI * s), y0 + s * (yr - rc - y0)]); }
    for (let i = 1; i <= nc; i++) { const ph = i / nc * Math.PI / 2; half.push([hr - rc + rc * Math.cos(ph), yr - rc + rc * Math.sin(ph)]); }
    for (let i = 1; i <= nt; i++) { const t = i / nt; half.push([(hr - rc) * (1 - t), yr + crown * (1 - (1 - t) * (1 - t))]); }
    const R = half.slice();
    for (let k = NG - 2; k >= 0; k--) R.push([-half[k][0], half[k][1]]);
    return R;
  };
  const zsG = stations(gz, hi ? 0.08 : 0.22, [], hi ? 0.02 : 0.05);
  const Lg = makeLoft(zsG, ringGh);
  finalize(Lg);
  const inZ = (z, r) => r && z >= r[0] && z <= r[1];
  const kG = (a) => (a < NG ? a : 2 * NG - 2 - a);
  const cls = new Uint8Array(Lg.S * Lg.M); // 1 glass, 0 paint
  quads(Lg, (ids, i, a, cx, cy, cz, nx, ny, nz) => {
    const seg = Math.min(kG(a), kG(a + 1));
    let glass = 0;
    if (seg >= ns + nc) glass = inZ(cz, S.ws) || inZ(cz, S.rg) ? 1 : 0;
    else if (seg < ns && seg >= 1) glass = inZ(cz, S.side) && !(S.pill || []).some((r) => inZ(cz, r)) ? 1 : 0;
    if (S.glassExtra && S.glassExtra(cx, cy, cz, nx, ny, nz)) glass = 1;
    if (S.paintExtra && S.paintExtra(cx, cy, cz, nx, ny, nz)) glass = 0;
    cls[i * Lg.M + a] = glass;
  }, true);
  quads(Lg, (ids, i, a) => {
    if (cls[i * Lg.M + a]) {
      emitQ(Lg, 'glass', ids, -0.012);
      let edge = false;
      for (const [di, da] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, aa = (a + da + Lg.M) % Lg.M;
        if (ii >= 0 && ii < Lg.S - 1 && aa !== Lg.M - 1 && !cls[ii * Lg.M + aa]) edge = true;
      }
      if (edge) emitQ(Lg, 'liner', ids, -0.025);
    } else emitQ(Lg, 'paint', ids, 0);
  }, true);
  emitCaps(Lg, 'paint');

  // ---- bumper lip, plates, exhaust
  const plateG = (z, rear, y, w = 0.5, h = 0.115) => {
    C.add('liner', rbox(T, w + 0.03, h + 0.03, 0.012, 0.004), 0, y, z + (rear ? -0.004 : 0.004));
    C.add('plate', new T.PlaneGeometry(w, h).rotateY(rear ? Math.PI : 0), 0, y, z + (rear ? -0.011 : 0.011));
  };
  if (S.plate) { plateG(zRear, true, S.plate.yR, S.plate.w); plateG(zEnd, false, S.plate.yF, S.plate.w); }
  for (const ex of S.exhaust || []) {
    C.add('chrome', new T.CylinderGeometry(0.036, 0.04, 0.12, 14, 1, true).rotateX(Math.PI / 2), ex.x, ex.y, zRear + 0.03);
    C.add('liner', new T.CircleGeometry(0.034, 12).rotateY(Math.PI), ex.x, ex.y, zRear - 0.015);
  }

  // ---- lines, handles, mirrors
  const strip = (pts, wdir, wd, nrm) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], q = [[a, -1], [a, 1], [b, -1], [b, 1]].map(([p, s]) => [p[0] + wdir[0] * wd * s, p[1] + wdir[1] * wd * s, p[2] + wdir[2] * wd * s]);
      for (const t of [[0, 1, 2], [1, 3, 2], [0, 2, 1], [1, 2, 3]]) for (const j of t) C.vert('liner', q[j][0], q[j][1], q[j][2], nrm[0], nrm[1], nrm[2]);
    }
  };
  for (const sg of [1, -1]) {
    const L = S.lines;
    if (L) {
      for (const z of L.z) {
        const pts = []; for (let k = 0; k <= 6; k++) { const y = L.y0 + (L.y1 - L.y0) * k / 6; pts.push([sg * (xAt(z, y) + 0.004), y, z]); }
        strip(pts, [0, 0, 1], 0.006, [sg, 0, 0]);
      }
      if (L.sill) { const pts = []; for (let k = 0; k <= 12; k++) { const z = L.sill[0] + (L.sill[1] - L.sill[0]) * k / 12; pts.push([sg * (xAt(z, L.y0) + 0.004), L.y0, z]); } strip(pts, [0, 1, 0], 0.006, [sg, 0, 0]); }
    }
    for (const d of S.handles || []) C.add('chrome', rbox(T, 0.02, 0.028, 0.15, 0.008), sg * (xAt(d[0], d[1]) + 0.006), d[1], d[0]);
    if (S.mirror) {
      const m = S.mirror, x = sg * m.x;
      C.add('paint', rbox(T, 0.17, 0.1, 0.1, 0.035), x, m.y, m.z);
      C.add('trim', rbox(T, 0.09, 0.028, 0.04, 0.01), sg * (m.x - 0.1), m.y - 0.045, m.z + 0.02);
      C.add('mirror', rbox(T, 0.14, 0.078, 0.012, 0.004), x, m.y, m.z - 0.05);
    }
  }
  if (S.diffuser) C.add('trim', rbox(T, 0.9, 0.07, 0.07, 0.02), 0, S.diffuser, zRear + 0.02);

  // ---- roof gear, wipers, spoiler
  const roofY = (z, x = 0) => { const g = ghAt(z); const xc = Math.max(g.hr - g.rc, 1e-3); return g.yr + crown * (1 - Math.pow(Math.min(Math.abs(x) / xc, 1), 2)); };
  if (S.antenna) C.add('liner', new T.CylinderGeometry(0.004, 0.006, 0.16, 6), S.antenna[0], roofY(S.antenna[1], S.antenna[0]) + 0.07, S.antenna[1], -0.35);
  if (S.sign) {
    C.add('liner', rbox(T, 0.34, 0.03, 0.15, 0.01), 0, roofY(S.sign.z) + 0.012, S.sign.z);
    C.add('sign', rbox(T, 0.5, 0.15, 0.2, 0.045), 0, roofY(S.sign.z) + 0.1, S.sign.z);
  }
  if (S.wipers) {
    const z = S.wipers, sl = (roofY(z - 0.05) - roofY(z + 0.05)) / 0.1;
    for (const x of [-0.35, 0.18]) C.add('liner', rbox(T, 0.5, 0.01, 0.018, 0.004), x + 0.07, roofY(z, x) + 0.012, z, Math.atan(sl), 0, 0.05);
  }
  if (S.spoiler) {
    const sp = S.spoiler;
    C.add('paint', rbox(T, 1.3, 0.03, 0.16, 0.012), 0, sp.y, sp.z, 0.08);
    for (const sg of [1, -1]) C.add('paint', rbox(T, 0.03, 0.07, 0.13, 0.01), sg * 0.52, sp.y - 0.03, sp.z);
  }
  if (S.extras) S.extras(T, C, { rbox, xAt, ghAt, roofY, bp });

  // ---- interior (hero)
  if (S.interior && hi) {
    const I = S.interior;
    C.add('interior', rbox(T, 1.5, 0.05, 2.7, 0.01), 0, I.floor, I.zc);
    for (const sg of [1, -1]) C.add('interior', rbox(T, 0.05, 0.42, 2.3, 0.02), sg * 0.73, I.floor + 0.25, I.zc);
    C.add('interior', rbox(T, 1.46, 0.22, 0.5, 0.05), 0, I.dashY, I.dashZ);
    C.add('interior', rbox(T, 1.38, 0.14, 0.18, 0.04), 0, I.dashY + 0.12, I.dashZ + 0.14);
    C.add('interior', rbox(T, 0.3, 0.45, 0.5, 0.05), 0, I.floor + 0.24, I.dashZ - 0.5);
    C.add('trim', new T.TorusGeometry(0.17, 0.018, 8, 22), 0.36, I.dashY + 0.2, I.dashZ - 0.28, -1.05);
    for (const sg of [1, -1]) {
      C.add('interior', rbox(T, 0.5, 0.13, 0.55, 0.05), sg * 0.36, I.floor + 0.2, I.seatZ);
      C.add('interior', rbox(T, 0.48, 0.62, 0.12, 0.05), sg * 0.36, I.floor + 0.55, I.seatZ - 0.3, -0.2);
      C.add('interior', rbox(T, 0.22, 0.2, 0.09, 0.04), sg * 0.36, I.floor + 0.8, I.seatZ - 0.36, -0.2);
    }
    C.add('interior', rbox(T, 1.3, 0.12, 0.5, 0.05), 0, I.floor + 0.2, I.seatZ - 0.95);
    C.add('interior', rbox(T, 1.3, 0.5, 0.12, 0.05), 0, I.floor + 0.5, I.seatZ - 1.2, -0.3);
  }

  // ---- wheel kit
  const wk = wheelGeos(T, W, hi);
  return { body: C.geometries(), wheel: wk.geos, tris: C.tris + wk.tris * 4, bodyTris: C.tris, S, hi };
}

// ---------------------------------------------------------------- textures + materials
let TEX;
function textures(T) {
  if (TEX) return TEX;
  const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const grille = mk(128, 64, (g, w, h) => {
    g.fillStyle = '#0d0e10'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3d43'; g.lineWidth = 2;
    for (let x = -h; x < w + h; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
  });
  grille.wrapS = grille.wrapT = T.RepeatWrapping;
  const plate = mk(256, 64, (g, w, h) => {
    g.fillStyle = '#17171a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1efe6'; g.fillRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#1f7a3a'; g.fillRect(4, 4, 34, h - 8);
    g.fillStyle = '#17171a'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('٤ ٧ ٢ ١', 150, 34); g.font = 'bold 15px sans-serif'; g.fillStyle = '#f1efe6'; g.fillText('غزة', 21, 32);
  });
  const taxi = mk(128, 48, (g, w, h) => { g.fillStyle = '#fff3c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#17171a'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('تاكسي', w / 2, h / 2 + 2); });
  TEX = { grille, plate, taxi };
  return TEX;
}

// licence plates with Arabic-Indic digits: private (white, green wing) or commercial (yellow); cached per variant
const PLATES = new Map();
const AR = '٠١٢٣٤٥٦٧٨٩';
export function plateMaterial(T, commercial, n) {
  const key = (commercial ? 'y' : 'w') + (n | 0);
  let m = PLATES.get(key);
  if (m) return m;
  let sd = 977 + (n | 0) * 131 + (commercial ? 17 : 0);
  const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const digits = Array.from({ length: 4 }, () => AR[Math.floor(r() * 10)]).join(' ');
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#17171a'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = commercial ? '#f0c331' : '#f1efe6'; g.fillRect(4, 4, 248, 56);
  g.fillStyle = commercial ? '#17171a' : '#1f7a3a'; g.fillRect(4, 4, 34, 56);
  g.fillStyle = '#17171a'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(digits, 150, 34);
  g.font = 'bold 15px sans-serif'; g.fillStyle = commercial ? '#f0c331' : '#f1efe6'; g.fillText('غزة', 21, 32);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(90,80,60,${0.05 + r() * 0.12})`; g.fillRect(40 + r() * 210, 4 + r() * 54, 1 + r() * 2, 1 + r() * 2); } // road dust
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  m = new T.MeshStandardMaterial({ color: 0xffffff, map: t, roughness: 0.5 });
  m.shadowSide = T.DoubleSide;
  PLATES.set(key, m);
  return m;
}

let SHARED;
export function sharedMats(T) {
  if (SHARED) return SHARED;
  const tx = textures(T), S = (o) => new T.MeshStandardMaterial(o);
  SHARED = {
    glass: new T.MeshPhysicalMaterial({ color: 0x0b141a, roughness: 0.04, metalness: 0, envMapIntensity: 3, clearcoat: 1, clearcoatRoughness: 0.02 }),
    liner: S({ color: 0x0b0b0d, roughness: 0.92 }),
    trim: S({ color: 0x1b1c20, roughness: 0.55 }),
    chrome: S({ color: 0xe2e5ea, roughness: 0.12, metalness: 1, envMapIntensity: 1.4 }),
    rimM: S({ color: 0xcfd3d8, roughness: 0.26, metalness: 0.95, side: T.DoubleSide, envMapIntensity: 1.2 }),
    disc: S({ color: 0x5d6065, roughness: 0.45, metalness: 0.8, side: T.DoubleSide }),
    tyre: S({ color: 0x0e0e10, roughness: 0.93 }),
    caliperR: S({ color: 0xc2151b, roughness: 0.4 }),
    caliperL: S({ color: 0xc2151b, roughness: 0.4 }),
    interior: S({ color: 0x1d1e22, roughness: 0.85 }),
    grille: S({ color: 0xffffff, map: tx.grille, roughness: 0.5, metalness: 0.2 }),
    plate: S({ color: 0xffffff, map: tx.plate, roughness: 0.5 }),
    drl: S({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.3 }),
    sign: S({ color: 0xffffff, map: tx.taxi, emissive: 0xffffff, emissiveMap: tx.taxi, emissiveIntensity: 0.45, roughness: 0.4 }),
    head: S({ color: 0xc9d3dc, emissive: 0xfff2c4, emissiveIntensity: 0.25, roughness: 0.1, metalness: 0.3 }),
    tail: S({ color: 0x7a0c0c, emissive: 0xff1a10, emissiveIntensity: 0.3, roughness: 0.2 }),
  };
  for (const k in SHARED) SHARED[k].shadowSide = T.DoubleSide;
  return SHARED;
}

// dirt: 0 clean, 1 dusty, 2 old and sun-faded (flat colour shifts only, no textures)
export const paintMat = (T, color, dirt = 0) => {
  const c = new T.Color(color);
  if (dirt === 1) c.lerp(new T.Color(0xb7a98c), 0.2);
  else if (dirt === 2) { const l = (c.r + c.g + c.b) / 3; c.lerp(new T.Color(l, l, l), 0.28).lerp(new T.Color(0xcfc6b0), 0.1); }
  return new T.MeshPhysicalMaterial({ color: c, metalness: dirt === 2 ? 0.3 : 0.5, roughness: [0.3, 0.5, 0.6][dirt], clearcoat: [1, 0.45, 0.15][dirt], clearcoatRoughness: [0.08, 0.25, 0.4][dirt], envMapIntensity: 1.2, shadowSide: T.DoubleSide });
};

// ---------------------------------------------------------------- assembly
export function assemble(T, kit, mats) {
  const S = kit.S, W = S.wheels, group = new T.Group(), wheels = [], steer = [];
  for (const [name, geo] of Object.entries(kit.body)) {
    const m = mats[name]; if (!m) continue;
    const mesh = new T.Mesh(geo, m); mesh.castShadow = kit.hi || name === 'paint'; mesh.name = name; group.add(mesh);
  }
  for (const [sx, z, front] of [[1, W.zf, 1], [-1, W.zf, 1], [1, W.zr, 0], [-1, W.zr, 0]]) {
    const pivot = new T.Group(); pivot.position.set(sx * W.tx, W.R, z); group.add(pivot);
    const wheel = new T.Group(); pivot.add(wheel);
    const inner = new T.Group(); inner.rotation.y = sx > 0 ? 0 : Math.PI; wheel.add(inner);
    for (const [name, geo] of Object.entries(kit.wheel)) {
      const m = mats[name]; if (!m) continue;
      if (name === 'caliperR' || name === 'caliperL') { if ((name === 'caliperR') === (sx > 0)) { const c = new T.Mesh(geo, m); pivot.add(c); } continue; }
      const mesh = new T.Mesh(geo, m); mesh.castShadow = kit.hi || name === 'tyre'; inner.add(mesh);
    }
    wheels.push(wheel); if (front) steer.push(pivot);
  }
  return { group, wheels, steer };
}

// ---------------------------------------------------------------- the hero: sporty compact coupe / hatch
export const COUPE = {
  name: 'coupe', nexp: 4, rc: 0.1, crown: 0.035, hbf: 0.87, bow: 0.02, bumper: 0.55, bumperK: 2,
  body: [[-2.2, 0.66, 0.4, 0.74, 0], [-2.185, 0.77, 0.33, 0.8, 0], [-2.15, 0.83, 0.27, 0.85, 0.01], [-2.05, 0.88, 0.22, 0.92, 0.02], [-1.75, 0.905, 0.2, 0.98, 0.03], [-1.2, 0.915, 0.2, 0.97, 0.03], [-0.4, 0.915, 0.2, 0.95, 0.03], [0.4, 0.91, 0.2, 0.92, 0.03], [1.0, 0.9, 0.2, 0.87, 0.03], [1.7, 0.88, 0.2, 0.78, 0.02], [2.05, 0.85, 0.2, 0.7, 0.015], [2.15, 0.82, 0.22, 0.67, 0.01], [2.185, 0.76, 0.27, 0.64, 0], [2.2, 0.66, 0.32, 0.6, 0]],
  gh: [[-2.06, 0.87, 0.8], [-1.95, 1.0, 0.78], [-1.75, 1.12, 0.76], [-1.45, 1.24, 0.74], [-1.1, 1.33, 0.72], [-0.6, 1.385, 0.7], [-0.1, 1.36, 0.7], [0.25, 1.28, 0.72], [0.55, 1.14, 0.76], [0.8, 0.99, 0.82], [0.98, 0.9, 0.86], [1.05, 0.86, 0.88]],
  ws: [0.12, 1.0], rg: [-2.0, -1.2], side: [-1.7, 0.85], pill: [[-0.62, -0.52]],
  cabin: { z: [-1.9, 0.78], x: 0.72 },
  wheels: { R: 0.335, w: 0.235, tx: 0.775, zf: 1.32, zr: -1.3, rimFrac: 0.74, style: 'alloy10' },
  head: { x: 0.5, rx: 0.2, y: 0.555, ry: 0.052, drl: true },
  grille: { gx: 0.3, y: 0.52, y0: 0.47, y1: 0.575 },
  tail: { x: 0.54, rx: 0.36, y: 0.665, ry: 0.062, bar: 0.3 },
  fog: { x: 0.56, y: 0.35, ax: 0.07, ay: 0.03 },
  plate: { yR: 0.5, yF: 0.37, w: 0.5 },
  exhaust: [{ x: 0.5, y: 0.36 }, { x: -0.5, y: 0.36 }],
  diffuser: 0.4,
  lines: { z: [0.5, -0.5], y0: 0.34, y1: 0.86, sill: [0.5, -0.5] },
  handles: [[0.28, 0.84], [-0.36, 0.86]],
  mirror: { x: 0.98, y: 0.93, z: 0.62 },
  antenna: [0.0, -1.05], wipers: 0.9, spoiler: { y: 1.0, z: -2.05 },
  interior: { floor: 0.4, zc: -0.45, dashY: 0.74, dashZ: 0.56, seatZ: -0.15 },
};

const heroCache = new Map();
export function makeCar(THREE, color) {
  let kit = heroCache.get('coupe');
  if (!kit) { kit = buildKit(THREE, COUPE, true); heroCache.set('coupe', kit); }
  const sh = sharedMats(THREE), paint = paintMat(THREE, color);
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x7a0c0c, emissive: 0xff1a10, emissiveIntensity: 0.15, roughness: 0.2 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xc9d3dc, emissive: 0xfff2c4, emissiveIntensity: 0.2, roughness: 0.1, metalness: 0.3 });
  const { group, wheels, steer } = assemble(THREE, kit, { ...sh, paint, mirror: sh.glass, tail: brakeMat, head: headMat });
  group.userData.tris = kit.tris;
  return { group, wheels, steer, brakeMat, headMat };
}
