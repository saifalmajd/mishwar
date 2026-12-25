// Pedestrians for the Gaza City driving game.
// makePeople(THREE, scene, graph, opts) -> { update(dt, px, pz, speed, night, vx, vz), bump(x,z,vx,vz,r) -> bool,
//   collide(x, z, radius, vx, vz, speed) -> number struck, setDensity(n), setTrafficProbe(fn), count, dispose(), meshes }
// ~22 InstancedMesh (flat colours + vertex-colour details, smooth-shaded, no gradients, no textures).
// Each person is a small articulated rig (hips, knees, shoulders, elbows, neck) so the walk cycle is a real gait.

export function makePeople(THREE, scene, graph, opts = {}) {
  const N = opts.count || 130;
  const CAP = Math.max(N, opts.max || 240);
  const FCAP = 40;
  const CAPL = CAP - FCAP;
  const CELL = 120;
  const FAR2 = 160 * 160;
  const rand = Math.random;
  const rnd = (a, b) => a + rand() * (b - a);
  const pick = (arr) => arr[(rand() * arr.length) | 0];
  const TWO_PI = Math.PI * 2;

  let active = Math.min(N, CAP), AL = 0, AF = 0, NV = 0;
  const layout = () => {
    AF = Math.min(Math.floor(active * 0.14), FCAP);
    AL = Math.min(active - AF, CAPL);
    NV = Math.min(Math.floor(AL * 0.05), 10);
    if (AL - NV < AF) NV = Math.max(0, AL - AF);
  };
  layout();
  let trafficProbe = null;

  // ---------------------------------------------------------------- spatial grid
  const grid = new Map();
  const ckey = (ix, iz) => (ix + 8192) * 16384 + (iz + 8192);
  for (let i = 0; i < graph.length; i++) {
    const n = graph[i];
    if (!n.out || !n.out.length) continue;
    const k = ckey(Math.floor(n.x / CELL), Math.floor(n.z / CELL));
    let c = grid.get(k);
    if (!c) { c = []; grid.set(k, c); }
    c.push(n);
  }
  const cand = new Array(512);
  let candN = 0, candFrame = -1, frameNo = 0;
  function gather(px, pz) {
    candN = 0;
    const cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL);
    for (let ix = cx - 2; ix <= cx + 2; ix++) {
      for (let iz = cz - 2; iz <= cz + 2; iz++) {
        const c = grid.get(ckey(ix, iz));
        if (!c) continue;
        for (let j = 0; j < c.length; j++) cand[candN++] = c[j];
      }
    }
  }

  // ---------------------------------------------------------------- geometry (all built once, shared)
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const geos = [];
  // merge parts [{g, c}] into one non-indexed geometry with position/normal/colour
  function merged(parts) {
    const pos = [], nor = [], col = [];
    for (const { g, c = [1, 1, 1] } of parts) {
      const q = g.index ? g.toNonIndexed() : g;
      if (!q.attributes.normal) q.computeVertexNormals();
      const P = q.attributes.position.array, Nn = q.attributes.normal.array;
      for (let i = 0; i < P.length; i++) { pos.push(P[i]); nor.push(Nn[i]); }
      for (let i = 0; i < P.length / 3; i++) col.push(c[0], c[1], c[2]);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geos.push(out);
    return out;
  }
  const sph = (r, ws = 12, hs = 9) => new THREE.SphereGeometry(r, ws, hs);
  const cyl = (rt, rb, h, s = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
  const T = (g, x, y, z) => g.translate(x, y, z);
  const S3 = (g, x, y, z) => g.scale(x, y, z);

  const L1 = 0.46, L2 = 0.44, HIP = 0.93, UA = 0.28, FA = 0.26, SH = 1.43;
  const gHead = merged([
    { g: S3(sph(0.105, 16, 12), 0.95, 1.18, 1.05) },
    { g: T(cyl(0.046, 0.05, 0.13, 8), 0, -0.14, -0.005) },
    { g: T(S3(sph(0.021, 6, 5), 1, 1, 1.1), 0, -0.018, 0.108) },
    { g: T(S3(sph(0.02, 6, 5), 0.6, 1, 1), 0.098, -0.01, -0.005) },
    { g: T(S3(sph(0.02, 6, 5), 0.6, 1, 1), -0.098, -0.01, -0.005) },
    { g: T(S3(sph(0.0115, 6, 5), 1, 1, 0.6), 0.04, 0.03, 0.097), c: [0.07, 0.06, 0.06] },
    { g: T(S3(sph(0.0115, 6, 5), 1, 1, 0.6), -0.04, 0.03, 0.097), c: [0.07, 0.06, 0.06] },
    { g: T(S3(sph(0.014, 6, 4), 2.2, 0.4, 0.6), 0.042, 0.052, 0.094), c: [0.18, 0.14, 0.12] },
    { g: T(S3(sph(0.014, 6, 4), 2.2, 0.4, 0.6), -0.042, 0.052, 0.094), c: [0.18, 0.14, 0.12] },
    { g: T(S3(sph(0.016, 6, 4), 2.4, 0.5, 0.6), 0, -0.065, 0.098), c: [0.62, 0.36, 0.34] },
  ]);
  const gHW = merged([{ g: sph(0.105, 14, 10) }]);
  const gDrape = merged([{ g: T(cyl(0.118, 0.2, 0.4, 14, true), 0, -0.2, 0) }]);
  const gBeard = merged([{ g: sph(0.075, 10, 8) }]);
  const gTorso = merged([{ g: T(S3(new THREE.CapsuleGeometry(0.16, 0.34, 6, 14), 1.1, 1, 0.7), 0, 1.15, 0) }, { g: T(S3(sph(0.11, 12, 8), 1.75, 0.8, 1.0), 0, 1.4, 0) }]);
  const gSkirt = merged([{ g: T(cyl(0.185, 0.27, 1, 18, true), 0, -0.5, 0) }]);
  const gUArm = merged([{ g: T(new THREE.CapsuleGeometry(0.043, UA - 0.086, 4, 8), 0, -UA / 2, 0) }]);
  const gFArm = merged([{ g: T(cyl(0.039, 0.03, FA, 8), 0, -FA / 2, 0) }, { g: sph(0.039, 8, 6) }]);
  const gHand = merged([{ g: T(S3(sph(0.036, 8, 6), 1, 1.25, 0.8), 0, -0.02, 0.005) }]);
  const gThigh = merged([{ g: T(cyl(0.074, 0.054, L1, 10), 0, -L1 / 2, 0) }, { g: sph(0.074, 10, 7) }, { g: T(sph(0.054, 8, 6), 0, -L1, 0) }]);
  const gShin = merged([
    { g: T(cyl(0.052, 0.036, L2, 9), 0, -L2 / 2, 0) },
    { g: T(S3(sph(0.058, 10, 7), 1, 0.7, 2.2), 0, -L2 - 0.005, 0.045), c: [0.14, 0.13, 0.13] },
    { g: T(cyl(0.04, 0.04, 0.04, 8), 0, -L2 + 0.02, 0), c: [0.9, 0.9, 0.9] },
  ]);
  const gBag = merged([
    { g: T(new THREE.BoxGeometry(0.27, 0.36, 0.12), 0, 0, 0) },
    { g: T(new THREE.BoxGeometry(0.2, 0.16, 0.05), 0, -0.07, -0.08), c: [0.75, 0.75, 0.75] },
    { g: T(new THREE.BoxGeometry(0.03, 0.3, 0.14), 0.09, 0.02, 0.01), c: [0.3, 0.3, 0.3] },
    { g: T(new THREE.BoxGeometry(0.03, 0.3, 0.14), -0.09, 0.02, 0.01), c: [0.3, 0.3, 0.3] },
  ]);
  const gCane = merged([
    { g: T(cyl(0.013, 0.011, 1, 6), 0, 0.5, 0) },
    { g: T(S3(sph(0.022, 6, 5), 1, 1, 2.2), 0, 1.0, 0.012) },
  ]);
  const gStall = merged([
    { g: T(new THREE.BoxGeometry(1.7, 0.07, 0.75), 0, 0.82, 0), c: [0.55, 0.4, 0.26] },
    { g: T(new THREE.BoxGeometry(0.06, 0.82, 0.06), 0.8, 0.41, 0.33), c: [0.4, 0.3, 0.2] },
    { g: T(new THREE.BoxGeometry(0.06, 0.82, 0.06), -0.8, 0.41, 0.33), c: [0.4, 0.3, 0.2] },
    { g: T(new THREE.BoxGeometry(0.06, 0.82, 0.06), 0.8, 0.41, -0.33), c: [0.4, 0.3, 0.2] },
    { g: T(new THREE.BoxGeometry(0.06, 0.82, 0.06), -0.8, 0.41, -0.33), c: [0.4, 0.3, 0.2] },
    { g: T(new THREE.BoxGeometry(1.5, 0.3, 0.1), 0, 0.5, 0.37), c: [0.62, 0.48, 0.32] },
    { g: T(new THREE.BoxGeometry(0.06, 1.35, 0.06), 0.82, 1.5, -0.34), c: [0.45, 0.45, 0.47] },
    { g: T(new THREE.BoxGeometry(0.06, 1.35, 0.06), -0.82, 1.5, -0.34), c: [0.45, 0.45, 0.47] },
    // produce: tomatoes, oranges, cucumbers, aubergines, lemons
    { g: T(S3(sph(0.16, 8, 6), 1.2, 0.6, 1), -0.62, 0.93, 0.02), c: [0.82, 0.16, 0.1] },
    { g: T(S3(sph(0.16, 8, 6), 1.2, 0.6, 1), -0.2, 0.93, 0.02), c: [0.95, 0.55, 0.1] },
    { g: T(S3(sph(0.16, 8, 6), 1.2, 0.6, 1), 0.22, 0.93, 0.02), c: [0.35, 0.6, 0.2] },
    { g: T(S3(sph(0.16, 8, 6), 1.2, 0.6, 1), 0.64, 0.93, 0.02), c: [0.9, 0.82, 0.2] },
    { g: T(new THREE.BoxGeometry(0.4, 0.1, 0.34), -0.42, 0.88, 0.02), c: [0.55, 0.42, 0.28] },
    { g: T(new THREE.BoxGeometry(0.4, 0.1, 0.34), 0.43, 0.88, 0.02), c: [0.55, 0.42, 0.28] },
  ]);
  const gAwn = merged([{ g: T(new THREE.BoxGeometry(2.1, 0.05, 1.25).rotateX(-0.16), 0, 2.2, -0.12) }, { g: T(new THREE.BoxGeometry(2.1, 0.22, 0.03), 0, 2.02, 0.5), c: [0.9, 0.9, 0.9] }]);

  const MAXST = 12;
  function mk(geo, count = CAP, shadow = false) {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.castShadow = shadow; m.receiveShadow = false; m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    scene.add(m);
    return m;
  }
  const mHead = mk(gHead, CAP, true), mHW = mk(gHW, CAP, true), mDrape = mk(gDrape, CAP, true), mBeard = mk(gBeard);
  const mTorso = mk(gTorso, CAP, true), mSkirt = mk(gSkirt, CAP, true);
  const mUL = mk(gUArm), mUR = mk(gUArm), mFL = mk(gFArm), mFR = mk(gFArm), mHL = mk(gHand), mHR = mk(gHand);
  const mTL = mk(gThigh, CAP, true), mTR = mk(gThigh, CAP, true), mSL = mk(gShin, CAP, true), mSR = mk(gShin, CAP, true);
  const mBag = mk(gBag), mCane = mk(gCane);
  const mStall = mk(gStall, MAXST, true), mAwn = mk(gAwn, MAXST, true);
  const meshes = [mHead, mHW, mDrape, mBeard, mTorso, mSkirt, mUL, mUR, mFL, mFR, mHL, mHR, mTL, mTR, mSL, mSR, mBag, mCane, mStall, mAwn];
  const personMeshes = meshes.slice(0, 18);

  // scratch (no allocations in update)
  const _P = new THREE.Matrix4(), _U = new THREE.Matrix4(), _N = new THREE.Matrix4(), _H = new THREE.Matrix4(), _L = new THREE.Matrix4(), _M = new THREE.Matrix4();
  const _Z = new THREE.Matrix4().makeScale(0, 0, 0), _tr = new THREE.Matrix4();
  const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _one = new THREE.Vector3(1, 1, 1);
  const _c = new THREE.Color();

  // limb rotated about X by rx (positive = swings backwards, -z), head-turn about Y by ry
  function put(mesh, i, par, x, y, z, rx, sx, sy, sz, ry = 0) {
    _p.set(x, y, z);
    const hx = rx * 0.5, hy = ry * 0.5, sxn = Math.sin(hx), cxn = Math.cos(hx), syn = Math.sin(hy), cyn = Math.cos(hy);
    _q.set(cyn * sxn, syn * cxn, -syn * sxn, cyn * cxn);
    _s.set(sx, sy, sz);
    _L.compose(_p, _q, _s);
    _M.multiplyMatrices(par, _L);
    mesh.setMatrixAt(i, _M);
  }

  // ---------------------------------------------------------------- palettes (flat colours)
  const SKIN = [0xf1cfb0, 0xe6bc94, 0xd8a77c, 0xc7926a, 0xb47d55, 0x93613f];
  const HAIR = [0x14100d, 0x1d1712, 0x2a1d14, 0x3a281b, 0x4f3523, 0x6d4a2c];
  const GREY = [0xb9b6b0, 0xd9d6d0, 0xefeeea];
  const SHIRT = [0xf1efe8, 0x7ea5c8, 0x9aa0a6, 0xcdbf9d, 0x6b7b4a, 0x2f3d59, 0x7a2e2e, 0x1e1e20, 0xb9c8d2, 0x4d6a5a, 0xd8d2c0, 0xc9a24b, 0x8c4b3a, 0x3b7a8c, 0xe3b7a0, 0x5f6f8a, 0xa9b58a];
  const JEANS = [0x2f4670, 0x3c5a8a, 0x1d2b4a, 0x6b7f9e, 0x1c1c1e, 0xa89570, 0x5b5f66, 0x55583f, 0x2a3550, 0x3b3a36];
  const THOBE = [0xeeeae0, 0xd9ccaa, 0x8f908a, 0x4a3a2e, 0x25282c, 0xf4f2ec, 0xc9b99a, 0x6c7a8a, 0xe6dfcb];
  const KEFF = [0xf0efe9, 0xf0efe9, 0xf0efe9, 0xb0302a, 0x25252a, 0xd8d4c8, 0xc8c2b4];
  const CAPC = [0x1f2a44, 0x1c1c1e, 0x2f6b3a, 0xe8e6de, 0xa5322d, 0x7b7f86, 0x3b5a8a];
  const TAQ = [0xf2f0ea, 0xf2f0ea, 0xe3dfd2, 0xd9d3c0];
  const ABAYA = [0x1c1c1e, 0x1c1c1e, 0x1c1c1e, 0x1f2a44, 0x3d3d42, 0x5a4636, 0x4f5b3a, 0x6d2236, 0x1f5a5a, 0xb8a58a, 0x5a3463, 0x2e3e5c, 0x2f4a3a, 0x7d9ab8, 0xb98a94, 0x8b7355];
  const HIJAB = [0xf0eee8, 0xd98ca3, 0x7fb0d6, 0x8fc9a8, 0x1c1c1e, 0x8a2d3c, 0xd6a640, 0xa896cf, 0x1f5a5a, 0x9a9a9e, 0xe0735a, 0x2e3e5c, 0xd8c4a4, 0xb6a6d8, 0x2f8a63, 0xb8323a, 0x3ca7b0, 0x7a8a4a, 0xf0eee8];
  const KIDTOP = [0xd94f4f, 0x4f8fd9, 0xe3b23c, 0x58b368, 0xe8e6de, 0xe98ab0, 0x8a6fd1, 0xf08a3c, 0x45b5b0];
  const BAGC = [0xd94f4f, 0x2f6bd9, 0xe3b23c, 0x2f9a58, 0x8a4fd1, 0xe9609a, 0x333840, 0x8a6a3a];
  const CANEC = [0x4a3426, 0x2a2a2c, 0xa6a39b, 0x6e5238];
  const AWN = [0xc8452f, 0x1f6f78, 0xe0a526, 0x3b6ea5, 0x4c7a3f, 0xe8e4d6, 0x8a3a8a];

  // ---------------------------------------------------------------- people
  const people = [];
  for (let i = 0; i < CAP; i++) {
    people.push({
      i, leader: -1, hasF: -1, kind: 'man', child: false, vendor: false, vi: -1, old: false,
      hidden: true, state: 0, timer: 0, nextStop: rnd(5, 40), kt: 0, kvx: 0, kvz: 0, dodge: 0, ex: 0, spin: 0,
      fox: 0, foz: 0, a: null, b: null, t: 0, L: 1, dx: 0, dz: 1, w: 8, side: 1, off: 4, fs: 1,
      tc: -1, willCross: false, cross: 0, latK: 4, cxw: 0, czw: 0, wait: 0, vx: 0, vz: 0,
      speed: 1.3, px: 0, pz: 0, yaw: 0, faceYaw: 0, phase: rnd(0, 6.28), amp: 0, rate: 6, gest: 0, idle: 0,
      sy: 1, sw: 1, tw: 1, td: 1, headS: 1, legA: 0.4, armA: 0.45, knee: 0.95, stoop: 0, skirtSY: 0, skirtR: 1,
      hy: 1.6, hz: 0, hsx: 1, hsy: 1, hsz: 1, drape: 0, dsx: 1, dsy: 1, beard: 0, cane: 0, bag: 0, bagY: 1.2,
      shortSleeve: false, stride: 1.4, pose: 0,
    });
  }
  for (let k = 0; k < FCAP; k++) { people[CAPL + k].leader = k; people[k].hasF = CAPL + k; }

  let colorsDirty = true;
  const setC = (m, i, hex) => { _c.setHex(hex); m.setColorAt(i, _c); };

  function dress(p) {
    const i = p.i;
    let skin = pick(SKIN), hair = pick(HAIR), top, bottom, skirt = -1, hwCol = hair, hwType = 'hair', drapeCol = 0, sleeve = -1;
    p.tw = 1; p.td = 1; p.headS = 1; p.skirtSY = 0; p.skirtR = 1; p.legA = 0.4; p.armA = 0.42; p.knee = 0.95; p.stoop = 0;
    p.drape = 0; p.dsx = 1; p.dsy = 1; p.beard = 0; p.cane = 0; p.bag = 0; p.old = false; p.shortSleeve = false; p.idle = 0;
    const kidKind = p.child;
    if (kidKind) p.kind = rand() < 0.5 ? 'boy' : 'girl';
    else p.kind = rand() < 0.52 ? 'man' : 'woman';
    const kind = p.kind;
    const elder = !kidKind && rand() < 0.09;
    let beardCol = hair;
    if (kind === 'man') {
      const r = rand();
      p.sy = rnd(0.96, 1.07); p.sw = rnd(0.95, 1.1); p.tw = rnd(0.95, 1.18); p.td = rnd(0.95, 1.3);
      if (r < 0.17) { top = pick(THOBE); bottom = top; skirt = top; p.skirtSY = 0.9; p.skirtR = 0.9; p.legA = 0.3; p.armA = 0.34; p.knee = 0.6; }
      else if (r < 0.40) { top = pick(SHIRT); bottom = pick(JEANS); p.shortSleeve = true; }
      else { top = pick(SHIRT); bottom = pick(JEANS); }
      const h = rand();
      if (h < 0.11) { hwType = 'keff'; hwCol = pick(KEFF); p.drape = rand() < 0.5 ? 1 : 0; drapeCol = hwCol; p.dsx = 0.82; p.dsy = 0.45; }
      else if (h < 0.27) { hwType = 'cap'; hwCol = pick(CAPC); }
      else if (h < 0.37 && skirt >= 0) { hwType = 'taq'; hwCol = pick(TAQ); }
      else if (h < 0.42) hwCol = 0x6f6b66;
      if (rand() < 0.3) p.beard = 1;
      if (elder) {
        p.old = true; p.sy *= 0.97; hair = hwCol = pick(GREY); beardCol = pick(GREY); p.beard = rand() < 0.55 ? 1 : 0;
        if (hwType === 'cap' || hwType === 'hair') { hwType = rand() < 0.5 ? 'keff' : 'hair'; if (hwType === 'keff') { hwCol = pick(KEFF); p.drape = 0; } }
        if (skirt < 0 && rand() < 0.5) { top = pick(THOBE); bottom = top; skirt = top; p.skirtSY = 0.9; p.skirtR = 0.9; p.legA = 0.3; p.knee = 0.6; p.shortSleeve = false; }
      }
    } else if (kind === 'woman') {
      p.sy = rnd(0.93, 1.02); p.sw = rnd(0.92, 1.08); p.tw = rnd(0.8, 0.95); p.td = rnd(0.85, 1.05);
      const r = rand();
      if (r < 0.38) { top = pick(ABAYA); bottom = top; skirt = top; p.skirtSY = 0.9; p.skirtR = 1; p.legA = 0.3; p.armA = 0.3; p.knee = 0.6; }
      else if (r < 0.62) { top = pick(ABAYA); skirt = top; bottom = pick(JEANS); p.skirtSY = 0.62; p.skirtR = 0.95; p.legA = 0.37; p.armA = 0.36; p.knee = 0.85; }
      else if (r < 0.8) { top = pick(SHIRT); skirt = pick(ABAYA); bottom = skirt; p.skirtSY = 0.88; p.skirtR = 1.0; p.legA = 0.32; p.armA = 0.34; p.knee = 0.65; }
      else if (r < 0.88) { top = pick(SHIRT); bottom = pick(JEANS); }
      else { top = 0x1c1c1e; bottom = top; skirt = top; p.skirtSY = 0.9; p.legA = 0.3; p.armA = 0.3; p.knee = 0.6; }
      const covered = r < 0.88;
      if (r >= 0.88 && r < 0.92) { hwType = 'niqab'; hwCol = 0x1c1c1e; skin = 0x161616; }
      else if (covered || rand() < 0.8) { hwType = 'hijab'; hwCol = rand() < 0.35 ? top : pick(HIJAB); drapeCol = hwCol; p.drape = 1; p.dsx = 1; p.dsy = 1; }
      else { hwType = 'hairF'; drapeCol = hair; p.drape = 1; p.dsx = 0.8; p.dsy = 0.8; }
      if (hwType === 'niqab') { p.drape = 1; drapeCol = 0x1c1c1e; }
      if (elder) { p.old = true; p.sy *= 0.95; if (hwType === 'hairF') { hwType = 'hijab'; hwCol = pick(HIJAB); drapeCol = hwCol; } }
    } else if (kind === 'boy') {
      const age = rand(); // 0 = toddler, 1 = teen
      p.sy = 0.52 + age * 0.3; p.sw = rnd(0.95, 1.06) * (0.85 + age * 0.15); p.headS = 1.24 - age * 0.12; p.tw = 0.9; p.td = 0.95;
      if (age > 0.3 && rand() < 0.6) { top = 0xb9d3ea; bottom = 0x2a3550; if (rand() < 0.4) top = 0xf2f0ea; }
      else { top = pick(KIDTOP); bottom = pick(JEANS); }
      if (rand() < 0.65) p.bag = 1;
      if (rand() < 0.18) { hwType = 'cap'; hwCol = pick(CAPC); }
      p.legA = 0.46; p.armA = 0.5;
    } else {
      const age = rand();
      p.sy = 0.52 + age * 0.3; p.sw = rnd(0.95, 1.05) * (0.85 + age * 0.15); p.headS = 1.24 - age * 0.12; p.tw = 0.88; p.td = 0.95;
      if (age > 0.3 && rand() < 0.6) { top = 0x2a4a85; skirt = top; bottom = 0xf0eee8; p.skirtSY = 0.78; p.skirtR = 0.9; hwType = 'hijab'; hwCol = 0xf0eee8; drapeCol = hwCol; p.drape = 1; p.dsx = 0.85; p.dsy = 0.7; }
      else {
        top = pick(KIDTOP); skirt = top; bottom = pick(HIJAB); p.skirtSY = 0.5; p.skirtR = 0.85;
        if (rand() < 0.4) { hwType = 'hijab'; hwCol = pick(HIJAB); drapeCol = hwCol; p.drape = 1; p.dsx = 0.85; p.dsy = 0.7; } else { hwType = 'hairF'; drapeCol = hair; p.drape = 1; p.dsx = 0.6; p.dsy = 0.55; }
      }
      if (rand() < 0.65) p.bag = 1;
      p.legA = 0.46; p.armA = 0.5;
    }
    if (!kidKind && !p.bag && rand() < (kind === 'woman' ? 0.28 : 0.1)) p.bag = 2;
    if (p.old) {
      p.stoop = 0.13; p.legA *= 0.62; p.armA *= 0.55; p.knee *= 0.6;
      if (rand() < 0.65) { p.cane = 1; p.bag = 0; }
    }
    p.pose = 0;
    p.idle = rand() < 0.45 ? 1 : 0; // phone while waiting
    p.stride = Math.max(0.4, 4 * 0.9 * p.sy * Math.sin(p.legA));
    p.speed = p.old ? rnd(0.72, 1.0) : kidKind ? rnd(1.05, 1.5) : rnd(1.15, 1.55);
    // headwear shape (head centre y=1.6)
    switch (hwType) {
      case 'keff': p.hy = 1.612; p.hz = -0.03; p.hsx = 1.3; p.hsy = 1.1; p.hsz = 1.32; break;
      case 'cap': p.hy = 1.665; p.hz = 0.0; p.hsx = 1.12; p.hsy = 0.52; p.hsz = 1.2; break;
      case 'taq': p.hy = 1.678; p.hz = -0.005; p.hsx = 0.98; p.hsy = 0.42; p.hsz = 1.0; break;
      case 'hijab': p.hy = 1.57; p.hz = -0.06; p.hsx = 1.38; p.hsy = 1.72; p.hsz = 1.52; break;
      case 'niqab': p.hy = 1.6; p.hz = 0.0; p.hsx = 1.12; p.hsy = 1.4; p.hsz = 1.3; break;
      case 'hairF': p.hy = 1.63; p.hz = -0.035; p.hsx = 1.1; p.hsy = 1.2; p.hsz = 1.12; break;
      default: p.hy = 1.655; p.hz = -0.028; p.hsx = 1.08; p.hsy = 0.82; p.hsz = 1.12; break;
    }
    if (hwType === 'hair' && p.old) p.hsy = 0.7;
    if (sleeve < 0) sleeve = top;
    setC(mHead, i, skin); setC(mHW, i, hwCol); setC(mDrape, i, drapeCol || hwCol); setC(mBeard, i, beardCol);
    setC(mTorso, i, top);
    setC(mSkirt, i, skirt >= 0 ? skirt : top);
    setC(mUL, i, top); setC(mUR, i, top);
    const fa = p.shortSleeve ? skin : sleeve;
    setC(mFL, i, fa); setC(mFR, i, fa);
    setC(mHL, i, skin); setC(mHR, i, skin);
    setC(mTL, i, bottom); setC(mTR, i, bottom); setC(mSL, i, bottom); setC(mSR, i, bottom);
    setC(mBag, i, pick(BAGC)); setC(mCane, i, pick(CANEC));
    colorsDirty = true;
  }

  // ---------------------------------------------------------------- walking graph logic
  function setEdge(p, a, b, w) {
    p.a = a; p.b = b; p.w = w || 8;
    const dx = b.x - a.x, dz = b.z - a.z;
    let L = Math.sqrt(dx * dx + dz * dz);
    if (L < 0.01) L = 0.01;
    p.L = L; p.dx = dx / L; p.dz = dz / L;
    p.off = p.side * (p.w * 0.5 + 1.2);
    p.fs = p.off < 0 ? 1 : -1;
    p.latK = p.w * 0.5 + 0.55;
    // painted crossings sit 4.5 m + half-width before a junction (see world.js)
    const can = b.out && b.out.length >= 3 && p.w >= 7 && L >= p.w + 22;
    p.tc = can ? L - (p.w * 0.5 + 4.5) : -1;
    p.willCross = can && rand() < 0.4;
    p.cross = 0;
  }
  function pickNext(p) {
    const b = p.b, a = p.a, out = b.out;
    let n = 0;
    if (out) for (let k = 0; k < out.length; k++) if (out[k].to !== a) n++;
    if (n === 0) { setEdge(p, b, a, p.w); return; }
    let r = (rand() * n) | 0;
    for (let k = 0; k < out.length; k++) {
      if (out[k].to !== a) {
        if (r-- === 0) { setEdge(p, b, out[k].to, out[k].w); return; }
      }
    }
  }

  let viewX = 0, viewZ = 0; // camera forward on the ground; nobody may appear inside the view cone
  const stallOK = [];
  function setStall(p) {
    const v = p.vi;
    if (v < 0 || v >= MAXST) return;
    const sg = p.off < 0 ? -1 : 1;
    // the stall stands between the vendor and the road
    const lx = p.a.x + p.dx * p.t - p.dz * (p.off - sg * 0.0), lz = p.a.z + p.dz * p.t + p.dx * (p.off - sg * 0.0);
    _p.set(lx, 0, lz);
    _q.setFromAxisAngle(_Y, Math.atan2(p.dx, p.dz));
    _s.set(1, 1, 1);
    _M.compose(_p, _q, _s);
    mStall.setMatrixAt(v, _M); mAwn.setMatrixAt(v, _M);
    setC(mAwn, v, pick(AWN));
    stallOK[v] = true;
    mStall.instanceMatrix.needsUpdate = true; mAwn.instanceMatrix.needsUpdate = true;
    mAwn.instanceColor.needsUpdate = true;
  }
  const _Y = new THREE.Vector3(0, 1, 0);
  function hideStall(p) {
    const v = p.vi;
    if (v < 0 || v >= MAXST) return;
    mStall.setMatrixAt(v, _Z); mAwn.setMatrixAt(v, _Z);
    mStall.instanceMatrix.needsUpdate = true; mAwn.instanceMatrix.needsUpdate = true;
  }

  function place(p, plx, plz, minR, maxR) {
    if (candFrame !== frameNo) { gather(plx, plz); candFrame = frameNo; }
    if (candN === 0) return false;
    for (let tries = 0; tries < 18; tries++) {
      const a = cand[(rand() * candN) | 0];
      const e = a.out[(rand() * a.out.length) | 0];
      if (!e || !e.to) continue;
      const w = e.w || 8;
      if (w < 9 && rand() < 0.45) continue;
      p.side = rand() < 0.5 ? 1 : -1;
      setEdge(p, a, e.to, w);
      p.t = rand() * p.L;
      if (p.vendor) p.t = clampT(p);
      const x = a.x + p.dx * p.t - p.dz * p.off, z = a.z + p.dz * p.t + p.dx * p.off;
      const d = Math.hypot(x - plx, z - plz);
      if (d < minR || d > maxR) continue;
      if (inited && d < 230 && ((x - plx) * viewX + (z - plz) * viewZ) / (d || 1) > 0.18) continue;
      p.px = x; p.pz = z; p.yaw = Math.atan2(p.dx, p.dz); p.faceYaw = p.yaw;
      p.state = 0; p.timer = 0; p.nextStop = rnd(4, 40);
      p.dodge = 0; p.ex = 0; p.amp = 0; p.rate = 6; p.hidden = false; p.gest = 0; p.spin = 0;
      dress(p);
      if (p.vendor) {
        const sg = p.off < 0 ? -1 : 1;
        // vendor stands on the building side of the stall, looking at the road
        p.off += sg * 0.8; p.vx = a.x + p.dx * p.t - p.dz * p.off; p.vz = a.z + p.dz * p.t + p.dx * p.off;
        p.px = p.vx; p.pz = p.vz;
        p.faceYaw = Math.atan2(sg * p.dz, -sg * p.dx); p.yaw = p.faceYaw; p.state = 1; p.timer = 1e9;
        p.off -= sg * 0.8;
        setStall(p);
      } else if (rand() < 0.06 && p.hasF < 0) { p.state = 1; p.timer = rnd(3, 8); }
      else if (p.hasF >= 0 && p.hasF - CAPL < AF && rand() < 0.08) { p.state = 1; p.timer = 1e9; }
      return true;
    }
    return false;
  }
  function clampT(p) { return Math.min(Math.max(p.t, 3), Math.max(3, p.L - 3)); }

  function followerTarget(f, l, out) {
    const sy = Math.sin(l.yaw), cy = Math.cos(l.yaw);
    const ox = f.fox * l.fs;
    out.x = l.px + cy * ox + sy * f.foz;
    out.z = l.pz - sy * ox + cy * f.foz;
  }
  const _t = { x: 0, z: 0 };

  function snapFollower(f, l) {
    f.hidden = false; f.state = 0; f.dodge = 0; f.amp = 0; f.rate = 6; f.gest = 0; f.spin = 0;
    f.faceYaw = l.yaw;
    f.child = !!(f.leader >= 0 && f.i - CAPL < Math.ceil(AF * 0.6));
    dress(f);
    if (f.child) { f.fox = rnd(0.5, 0.65); f.foz = rnd(-0.25, 0.1); }
    else { f.fox = rnd(0.25, 0.5); f.foz = -rnd(0.8, 1.0); }
    f.speed = l.speed;
    followerTarget(f, l, _t);
    f.px = _t.x; f.pz = _t.z; f.yaw = l.yaw;
    if (l.state === 1) { f.state = 1; }
  }

  function hide(p) {
    p.hidden = true;
    for (let m = 0; m < personMeshes.length; m++) personMeshes[m].setMatrixAt(p.i, _Z);
    if (p.vendor) hideStall(p);
  }
  for (let i = 0; i < CAP; i++) hide(people[i]);

  let inited = false;
  let aliveCount = 0;
  function angStep(cur, target, k) {
    let d = target - cur;
    d -= TWO_PI * Math.floor((d + Math.PI) / TWO_PI);
    return cur + d * k;
  }
  const sm = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  const FALL = 0.5, LIE = 3.4, UP = 0.9;

  // ---------------------------------------------------------------- per-frame update
  function update(dt, plx, plz, plSpeed, night, vx = 0, vz = 0) {
    viewX = vx; viewZ = vz;
    if (!(dt > 0)) return;
    if (dt > 0.1) dt = 0.1;
    frameNo++;
    clockT += dt;
    let budget = inited ? 4 : 1e9;
    const minR = inited ? 45 : 8;

    // which slots are in use right now
    for (let i = AL; i < CAPL; i++) if (!people[i].hidden) hide(people[i]);
    for (let k = 0; k < FCAP; k++) { const f = people[CAPL + k]; if (!f.hidden && (k >= AF || k >= AL)) hide(f); }

    // respawns (leaders first so followers can snap)
    for (let i = 0; i < AL; i++) {
      const p = people[i];
      p.vendor = i >= AL - NV;
      p.vi = p.vendor ? i - (AL - NV) : -1;
      let need = p.hidden;
      if (!need) {
        const dx = p.px - plx, dz = p.pz - plz;
        need = dx * dx + dz * dz > FAR2;
      }
      if (!need || budget <= 0) continue;
      budget--;
      if (p.vendor && !p.hidden) hideStall(p);
      if (place(p, plx, plz, minR, 125)) {
        if (p.hasF >= 0 && p.hasF - CAPL < AF) snapFollower(people[p.hasF], p);
      } else if (!p.hidden) {
        hide(p);
        if (p.hasF >= 0) hide(people[p.hasF]);
      }
    }
    inited = true;

    let alive = 0;
    const TW = TWO_PI;
    for (let i = 0; i < CAP; i++) {
      const p = people[i];
      if (p.hidden) continue;
      alive++;
      const isF = p.leader >= 0;
      const l = isF ? people[p.leader] : null;
      if (isF && l.hidden) { hide(p); continue; }

      let tx = p.px, tz = p.pz;
      if (p.vendor) {
        tx = p.vx; tz = p.vz;
      } else if (!isF) {
        // ---- state / progression
        if (p.state === 0) {
          p.nextStop -= dt;
          if (p.nextStop <= 0) {
            p.nextStop = rnd(15, 45);
            if (rand() < 0.5) {
              p.state = 1; p.timer = rnd(3, 8);
              const sg = p.off < 0 ? -1 : 1;
              p.faceYaw = Math.atan2(sg * p.dz, -sg * p.dx);
            }
          }
        } else if (p.state === 1) {
          p.timer -= dt;
          if (p.timer <= 0) p.state = 0;
        }
        if (p.dodge > 0) p.dodge -= dt;
        if (p.state === 0) {
          p.t += p.speed * dt * (p.dodge > 0 ? 1.7 : 1);
          if (p.willCross && p.t >= p.tc && p.tc > 0) { p.t = p.tc; p.state = 3; p.wait = 0; p.willCross = false; p.cross = 0; p.cxw = p.a.x + p.dx * p.t; p.czw = p.a.z + p.dz * p.t; }
          else if (p.t >= p.L) {
            const over = p.t - p.L;
            pickNext(p);
            p.t = Math.min(over, p.L * 0.9);
            if (rand() < 0.1 && p.state === 0) { p.state = 1; p.timer = rnd(3, 7); const sg = p.off < 0 ? -1 : 1; p.faceYaw = Math.atan2(sg * p.dz, -sg * p.dx); }
          }
        } else if (p.state === 3) {
          // waiting at the kerb until the road is clear
          p.wait += dt;
          const sg = p.off < 0 ? -1 : 1;
          p.faceYaw = Math.atan2(sg * p.dz, -sg * p.dx);
          const dxp = plx - p.cxw, dzp = plz - p.czw;
          let busy = dxp * dxp + dzp * dzp < 26 * 26 && plSpeed > 2.5;
          if (!busy && trafficProbe) busy = !!trafficProbe(p.cxw, p.czw);
          if (p.wait > 1.4 && (!busy || p.wait > 14)) { p.state = 4; p.cross = 0; }
        } else if (p.state === 4) {
          p.cross += (1.45 * dt) / (2 * p.latK);
          p.dodge = 0;
          if (p.cross >= 1) {
            p.state = 0; p.cross = 0; p.side = -p.side; p.off = -p.off; p.fs = -p.fs; p.tc = -1;
          }
        }
        const exT = p.dodge > 0 ? 1.4 : 0;
        p.ex += (exT - p.ex) * Math.min(1, dt * 5);
        const sg = p.off < 0 ? -1 : 1;
        let lat;
        if (p.state === 3) lat = sg * p.latK;
        else if (p.state === 4) lat = sg * p.latK * (1 - 2 * p.cross);
        else lat = p.off + sg * p.ex;
        tx = p.a.x + p.dx * p.t - p.dz * lat;
        tz = p.a.z + p.dz * p.t + p.dx * lat;
      } else {
        followerTarget(p, l, _t);
        tx = _t.x; tz = _t.z;
        p.state = l.state === 1 ? 1 : (p.state === 2 ? 2 : 0);
      }

      // ---- visual motion
      let moved = 0, kt = 0;
      if (p.state === 2) {
        p.kt += dt; kt = p.kt;
        p.px += p.kvx * dt; p.pz += p.kvz * dt;
        const dec = Math.exp(-2.8 * dt);
        p.kvx *= dec; p.kvz *= dec;
        if (p.kt > FALL + LIE + UP) {
          p.state = p.vendor ? 1 : (p.cross > 0 ? 4 : 0); p.rate = 0.7; p.amp = 0; p.kt = 0; p.gest = 0;
          if (!isF && !p.vendor) { p.nextStop = rnd(8, 30); }
        }
      } else {
        if (p.rate < 6) p.rate = Math.min(6, p.rate + dt * 2.5);
        const k = 1 - Math.exp(-p.rate * dt);
        const ox = p.px, oz = p.pz;
        { let sx = (tx - p.px) * k, sz = (tz - p.pz) * k; const sl = Math.hypot(sx, sz), cap = (p.dodge > 0 ? 3.2 : 2.2) * dt; if (sl > cap) { sx *= cap / sl; sz *= cap / sl; } p.px += sx; p.pz += sz; }
        const mx = p.px - ox, mz = p.pz - oz;
        moved = Math.sqrt(mx * mx + mz * mz);
        let ty;
        if (isF) {
          if (l.state === 1 && Math.abs(l.px - p.px) + Math.abs(l.pz - p.pz) < 2.5) ty = Math.atan2(l.px - p.px, l.pz - p.pz);
          else ty = l.yaw;
          if (l.state === 1) l.faceYaw = Math.atan2(p.px - l.px, p.pz - l.pz);
        } else if (p.state === 1 || p.state === 3) ty = p.faceYaw;
        else if (p.state === 4) { const sg = p.off < 0 ? -1 : 1; ty = Math.atan2(sg * p.dz, -sg * p.dx); }
        else ty = Math.atan2(p.dx, p.dz);
        p.yaw = angStep(p.yaw, ty, 1 - Math.exp(-8 * dt));
        const vs = moved / dt;
        const ampT = vs > 0.15 ? Math.min(1, vs / 1.25) : 0;
        p.amp += (ampT - p.amp) * Math.min(1, dt * 8);
        p.phase += (moved / p.stride) * TW;
      }

      // ---- pose (angles are forward-positive; put() takes the negative)
      const sY = p.sy, sW = p.sw, tt = clockT + i * 1.7;
      let lean = p.stoop + 0.035 * p.amp, yoff = 0, twist = 0, sway = 0, look = 0, pitch = 0;
      let t1L, t2L, t1R, t2R, a1L, a2L, a1R, a2R;
      if (p.state === 2) {
        const m = kt < FALL ? sm(kt / FALL) : kt < FALL + LIE ? 1 : 1 - sm((kt - FALL - LIE) / UP);
        const fl = kt < 1.3 ? 1 - kt / 1.3 : 0;
        lean = -1.5 * m;
        yoff = 0.115 * m * sY + (kt < 0.35 ? 0.22 * Math.sin((kt / 0.35) * Math.PI) * sY : 0);
        a1L = 1.7 * fl * (1 + 0.3 * Math.sin(kt * 15)) + 0.5 * m; a2L = a1L + 0.4;
        a1R = 1.5 * fl * (1 + 0.3 * Math.sin(kt * 14 + 2)) - 0.2 * m; a2R = a1R + 0.3;
        t1L = 0.45 * fl * Math.sin(kt * 13) + 0.15 * m; t1R = -0.35 * fl * Math.sin(kt * 12 + 1) - 0.1 * m;
        t2L = t1L - 0.2 * m; t2R = t1R - 0.7 * m;
        look = 0.5 * m * Math.sin(kt * 3);
      } else {
        const s = Math.sin(p.phase), c = Math.cos(p.phase), amp = p.amp;
        const A = p.legA * amp, Aa = p.armA * amp;
        t1L = A * s; t1R = -A * s;
        t2L = t1L - p.knee * amp * Math.max(0, c) * 0.9 - 0.08 * amp * Math.max(0, -c);
        t2R = t1R - p.knee * amp * Math.max(0, -c) * 0.9 - 0.08 * amp * Math.max(0, c);
        a1L = -Aa * s + 0.05; a1R = Aa * s + 0.05;
        a2L = a1L + 0.15 + 0.9 * Math.max(0, a1L) + 0.12 * (1 - amp); a2R = a1R + 0.15 + 0.9 * Math.max(0, a1R) + 0.12 * (1 - amp);
        twist = 0.07 * amp * s;
        sway = 0.012 * amp * Math.sin(p.phase) + (1 - amp) * 0.008 * Math.sin(tt * 0.5);
        pitch = 0.02 * amp * Math.cos(2 * p.phase);
        // standing: weight shift, gestures, phone, vendors, canes
        const standing = 1 - amp;
        let gT = 0;
        if (p.vendor) gT = 3;
        else if (p.state === 1 && (p.hasF >= 0 || isF)) gT = 2;
        else if (p.state === 1 && p.idle === 1) gT = 1;
        p.gest += ((gT ? 1 : 0) - p.gest) * Math.min(1, dt * 4);
        if (standing > 0.2 && p.gest > 0.02) {
          const g = p.gest * standing;
          if (gT === 1) { a1R += (0.55 - a1R) * g; a2R += (2.0 - a2R) * g; pitch += 0.28 * g; look += 0 ; }
          else if (gT === 2) {
            a1R += (0.95 + 0.3 * Math.sin(tt * 3.1) - a1R) * g; a2R += (1.1 + 0.45 * Math.sin(tt * 4.3 + 1) - a2R) * g;
            a1L += (0.3 + 0.15 * Math.sin(tt * 2.3) - a1L) * g * 0.7; a2L += (0.7 - a2L) * g * 0.7;
            pitch += 0.05 * Math.sin(tt * 2.6) * g; look += 0.25 * Math.sin(tt * 0.9) * g; twist += 0.1 * Math.sin(tt * 1.4) * g;
          } else if (gT === 3) {
            const wv = Math.sin(tt * 0.4) > 0.8;
            a1R += ((wv ? 2.3 + 0.3 * Math.sin(tt * 9) : 0.65 + 0.1 * Math.sin(tt * 1.2)) - a1R) * g; a2R += ((wv ? 2.6 : 0.9) - a2R) * g;
            a1L += (0.55 + 0.1 * Math.sin(tt * 1.7) - a1L) * g; a2L += (0.8 - a2L) * g;
            look += 0.35 * Math.sin(tt * 0.7) * g;
          }
        }
        if (p.state === 3) look = 0.9 * Math.sin(p.wait * 2.1 + i);
        if (p.cane) { a1R = -0.05 + 0.18 * Math.sin(p.phase) * amp; a2R = a1R + 0.25; }
      }
      if (p.state !== 2) {
        const eL = L1 * Math.cos(t1L) + L2 * Math.cos(t2L), eR = L1 * Math.cos(t1R) + L2 * Math.cos(t2R);
        yoff = (Math.max(eL, eR) - (L1 + L2)) * sY;
      }

      // person matrix
      const hy = p.yaw * 0.5, hl = lean * 0.5;
      _q.set(0, Math.sin(hy), 0, Math.cos(hy));
      _qb.set(Math.sin(hl), 0, 0, Math.cos(hl));
      _q.multiply(_qb);
      _p.set(p.px, yoff, p.pz);
      _s.set(sW, sY, sW);
      _P.compose(_p, _q, _s);
      // upper body: hip sway + counter-rotation
      _p.set(sway, 0, 0);
      _qb.set(0, Math.sin(twist * 0.5), 0, Math.cos(twist * 0.5));
      _L.compose(_p, _qb, _one);
      _U.multiplyMatrices(_P, _L);
      // head frame (turns about the neck)
      _p.set(0, 1.5, 0);
      { const hx = pitch * 0.5, hyy = look * 0.5; _q.set(Math.cos(hyy) * Math.sin(hx), Math.sin(hyy) * Math.cos(hx), -Math.sin(hyy) * Math.sin(hx), Math.cos(hyy) * Math.cos(hx)); }
      _L.compose(_p, _q, _one);
      _tr.makeTranslation(0, -1.5, 0);
      _N.multiplyMatrices(_U, _L);
      _H.multiplyMatrices(_N, _tr);

      const i3 = p.i, tw = p.tw, hs = p.headS;
      put(mHead, i3, _H, 0, 1.6, 0.005, 0, hs, hs, hs);
      put(mHW, i3, _H, 0, p.hy, p.hz, 0, p.hsx * hs, p.hsy * hs, p.hsz * hs);
      if (p.drape) put(mDrape, i3, _H, 0, 1.53, -0.02, 0, p.dsx * hs, p.dsy, p.dsx * hs * 0.9);
      else mDrape.setMatrixAt(i3, _Z);
      if (p.beard) put(mBeard, i3, _H, 0, 1.545, 0.045, 0, 1.0 * hs, 0.9 * hs, 0.85 * hs);
      else mBeard.setMatrixAt(i3, _Z);
      put(mTorso, i3, _U, 0, 0, 0, 0, tw, 1, p.td);
      if (p.skirtSY > 0) put(mSkirt, i3, _P, 0, HIP + 0.07, 0, -(t1L - t1R) * 0.1, p.skirtR, p.skirtSY, p.skirtR * 0.88);
      else mSkirt.setMatrixAt(i3, _Z);

      // arms: shoulder -> elbow -> hand
      const sx = 0.17 * tw + 0.05;
      put(mUL, i3, _U, -sx, SH, 0, -a1L, 1, 1, 1);
      put(mUR, i3, _U, sx, SH, 0, -a1R, 1, 1, 1);
      let ey = SH - UA * Math.cos(a1L), ez = UA * Math.sin(a1L);
      put(mFL, i3, _U, -sx, ey, ez, -a2L, 1, 1, 1);
      put(mHL, i3, _U, -sx, ey - FA * Math.cos(a2L), ez + FA * Math.sin(a2L), -a2L, 1, 1, 1);
      ey = SH - UA * Math.cos(a1R); ez = UA * Math.sin(a1R);
      put(mFR, i3, _U, sx, ey, ez, -a2R, 1, 1, 1);
      const hyR = ey - FA * Math.cos(a2R), hzR = ez + FA * Math.sin(a2R);
      put(mHR, i3, _U, sx, hyR, hzR, -a2R, 1, 1, 1);
      // legs
      put(mTL, i3, _P, -0.09, HIP, 0, -t1L, 1, 1, 1);
      put(mTR, i3, _P, 0.09, HIP, 0, -t1R, 1, 1, 1);
      put(mSL, i3, _P, -0.09, HIP - L1 * Math.cos(t1L), L1 * Math.sin(t1L), -t2L, 1, 1, 1);
      put(mSR, i3, _P, 0.09, HIP - L1 * Math.cos(t1R), L1 * Math.sin(t1R), -t2R, 1, 1, 1);
      // bag / cane
      if (p.bag === 1) put(mBag, i3, _U, 0, 1.2, -0.17, 0, 1, 1, 1);
      else if (p.bag === 2) put(mBag, i3, _U, -sx - 0.05, 0.98 + 0.01 * Math.sin(p.phase * 2), 0.02, 0, 0.8, 0.55, 1.4);
      else mBag.setMatrixAt(i3, _Z);
      if (p.cane) put(mCane, i3, _U, sx + 0.02, 0, hzR + 0.03, 0, 1, Math.max(0.6, hyR - 0.02), 1);
      else mCane.setMatrixAt(i3, _Z);
    }
    aliveCount = alive;
    for (let m = 0; m < personMeshes.length; m++) {
      personMeshes[m].instanceMatrix.needsUpdate = true;
      if (colorsDirty) personMeshes[m].instanceColor.needsUpdate = true;
    }
    colorsDirty = false;
  }
  let clockT = 0;

  // ---------------------------------------------------------------- car interaction
  function strike(p, nx, nz, speed) {
    const sp = Math.min(2.5 + speed * 0.45, 9);
    p.state = 2; p.kt = 0; p.kvx = nx * sp; p.kvz = nz * sp;
    p.yaw = Math.atan2(-nx, -nz); // faces the car, falls backwards away from it
  }
  // cx,cz: centre of the car's front; returns how many people were knocked down this call
  function collide(cx, cz, radius, vx, vz, speed) {
    if (speed === undefined) speed = Math.hypot(vx, vz);
    if (speed < 1.6) return 0;
    const ux = vx / (Math.hypot(vx, vz) || 1), uz = vz / (Math.hypot(vx, vz) || 1);
    const hitR = radius + 0.35, hitR2 = hitR * hitR;
    let n = 0;
    for (let i = 0; i < CAP; i++) {
      const p = people[i];
      if (p.hidden || p.state === 2) continue;
      const rx = p.px - cx, rz = p.pz - cz;
      const d2 = rx * rx + rz * rz;
      if (d2 > 144) continue;
      if (d2 < hitR2) {
        const d = Math.sqrt(d2) || 0.01;
        let nx = rx / d, nz = rz / d;
        nx = nx * 0.6 + ux * 0.4; nz = nz * 0.6 + uz * 0.4;
        const nl = Math.sqrt(nx * nx + nz * nz) || 1; nx /= nl; nz /= nl;
        strike(p, nx, nz, speed);
        n++;
        continue;
      }
      if (speed > 8 && p.leader < 0 && !p.vendor) {
        const along = rx * ux + rz * uz;
        if (along > 0) {
          const lat = Math.abs(rx * uz - rz * ux);
          if (lat < 3.5) p.dodge = 1.2;
        }
      }
    }
    return n;
  }
  const bump = (cx, cz, vx, vz, radius) => collide(cx, cz, radius, vx, vz, Math.hypot(vx, vz)) > 0;

  function setDensity(n) {
    // n <= 4: a multiplier of the default 130 people (the settings slider); otherwise an absolute head count
    n = +n || 0;
    const v = Math.max(0, Math.min(CAP, Math.round(n <= 4 ? n * (opts.base || 130) : n)));
    if (v === active) return;
    active = v; layout();
    for (let i = 0; i < CAP; i++) hide(people[i]);
    inited = false; // re-seed everyone straight away (a settings change, not gameplay)
  }
  const setTrafficProbe = (fn) => { trafficProbe = typeof fn === 'function' ? fn : null; };

  function dispose() {
    for (const m of meshes) { scene.remove(m); m.dispose(); }
    for (const g of geos) g.dispose();
    mat.dispose();
  }

  // counts per behaviour, handy for debugging
  function stats() {
    const o = { alive: 0, walking: 0, standing: 0, waiting: 0, crossing: 0, down: 0, vendors: 0, kids: 0, elders: 0 };
    for (const p of people) {
      if (p.hidden) continue;
      o.alive++;
      if (p.vendor) o.vendors++;
      else if (p.state === 0) o.walking++; else if (p.state === 1) o.standing++; else if (p.state === 3) o.waiting++; else if (p.state === 4) o.crossing++; else if (p.state === 2) o.down++;
      if (p.child) o.kids++;
      if (p.old) o.elders++;
    }
    return o;
  }

  return {
    update, bump, collide, setDensity, setTrafficProbe, stats, dispose,
    // position [x, z, yaw] of the first person in a state ('waiting' | 'crossing' | 'down' | 'vendor' | 'elder' | 'child'), or null
    find(what) {
      for (const p of people) {
        if (p.hidden) continue;
        const ok = what === 'vendor' ? p.vendor : what === 'elder' ? p.old : what === 'child' ? p.child : p.state === { waiting: 3, crossing: 4, down: 2, standing: 1 }[what] && !p.vendor;
        if (ok) return [p.px, p.pz, p.yaw];
      }
      return null;
    },
    get count() { return aliveCount; },
    get density() { return active; },
    get meshes() { return meshes; },
  };
}
