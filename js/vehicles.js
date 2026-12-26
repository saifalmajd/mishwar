// everyday traffic for Gaza's streets: taxis, sedans, hatchbacks, vans, minibuses, pickups.
// Each kind is a lofted body (see car.js buildKit): geometry is built once per kind and shared between
// all instances; paint materials are cached per colour. Front is +Z, the vehicle's left is +X.
import { buildKit, assemble, sharedMats, paintMat, plateMaterial } from './car.js?v=graphics-1';

export const VEHICLE_KINDS = ['sedan', 'hatch', 'van', 'pickup', 'taxi', 'minibus'];

const SEDAN = {
  name: 'sedan', nexp: 4, rc: 0.09, crown: 0.03, bumper: 0.5, bumperK: 3,
  body: [[-2.25, 0.66, 0.42, 0.74, 0], [-2.235, 0.78, 0.34, 0.8, 0], [-2.2, 0.84, 0.27, 0.86, 0.01], [-2.1, 0.88, 0.22, 0.93, 0.02], [-1.8, 0.9, 0.2, 0.96, 0.03], [-0.8, 0.91, 0.2, 0.95, 0.03], [0.4, 0.91, 0.2, 0.93, 0.03], [1.0, 0.9, 0.2, 0.88, 0.03], [1.7, 0.88, 0.2, 0.8, 0.02], [2.05, 0.86, 0.2, 0.74, 0.015], [2.2, 0.82, 0.22, 0.7, 0.01], [2.235, 0.77, 0.27, 0.66, 0], [2.25, 0.67, 0.32, 0.62, 0]],
  gh: [[-1.78, 0.95, 0.8], [-1.65, 1.0, 0.78], [-1.4, 1.14, 0.76], [-1.1, 1.28, 0.74], [-0.8, 1.38, 0.72], [-0.3, 1.42, 0.72], [0.1, 1.39, 0.72], [0.4, 1.28, 0.74], [0.7, 1.1, 0.78], [0.95, 0.93, 0.84], [1.1, 0.86, 0.86]],
  ws: [0.15, 1.05], wipers: 0.95, rg: [-1.7, -1.0], side: [-1.45, 0.85], pill: [[-0.42, -0.3]],
  wheels: { R: 0.32, w: 0.205, tx: 0.77, zf: 1.4, zr: -1.3, rimFrac: 0.7, style: 'alloy5' },
  head: { x: 0.52, rx: 0.2, y: 0.585, ry: 0.052, drl: true },
  grille: { gx: 0.32, y: 0.5, y0: 0.45, y1: 0.55 },
  tail: { x: 0.52, rx: 0.34, y: 0.68, ry: 0.05 },
  plate: { yR: 0.52, yF: 0.34, w: 0.5 },
  lines: { z: [0.52, -0.35, -1.0], y0: 0.34, y1: 0.86, sill: [0.52, -1.0] },
  handles: [[-0.15, 0.82], [-0.8, 0.84]],
  mirror: { x: 0.99, y: 0.9, z: 0.7 },
  antenna: [0.5, -1.1], exhaust: [{ x: 0.5, y: 0.34 }],
};

const HATCH = {
  name: 'hatch', nexp: 4, rc: 0.09, crown: 0.03, bumper: 0.45, bumperK: 3,
  body: [[-1.95, 0.64, 0.42, 0.78, 0], [-1.935, 0.74, 0.35, 0.85, 0], [-1.9, 0.8, 0.28, 0.9, 0.01], [-1.8, 0.84, 0.22, 0.95, 0.02], [-1.5, 0.86, 0.2, 0.98, 0.03], [-0.3, 0.86, 0.2, 0.95, 0.03], [0.5, 0.86, 0.2, 0.9, 0.03], [1.1, 0.85, 0.2, 0.84, 0.03], [1.5, 0.83, 0.2, 0.78, 0.02], [1.8, 0.81, 0.2, 0.72, 0.015], [1.9, 0.78, 0.22, 0.69, 0.01], [1.935, 0.73, 0.27, 0.66, 0], [1.95, 0.64, 0.32, 0.62, 0]],
  gh: [[-1.88, 0.98, 0.84], [-1.8, 1.1, 0.82], [-1.65, 1.28, 0.8], [-1.35, 1.4, 0.78], [-0.7, 1.46, 0.76], [0, 1.45, 0.76], [0.35, 1.35, 0.78], [0.65, 1.18, 0.82], [0.9, 1.0, 0.86], [1.05, 0.9, 0.88]],
  ws: [0.1, 0.95], wipers: 0.85, rg: [-1.85, -1.4], side: [-1.62, 0.8], pill: [[-0.4, -0.3]],
  wheels: { R: 0.295, w: 0.185, tx: 0.74, zf: 1.15, zr: -1.12, rimFrac: 0.72, style: 'alloy5' },
  head: { x: 0.5, rx: 0.2, y: 0.585, ry: 0.052, drl: true },
  grille: { gx: 0.3, y: 0.49, y0: 0.44, y1: 0.54 },
  tail: { x: 0.5, rx: 0.3, y: 0.7, ry: 0.06 },
  plate: { yR: 0.55, yF: 0.34, w: 0.48 },
  lines: { z: [0.45, -0.3], y0: 0.34, y1: 0.86, sill: [0.45, -0.3] },
  handles: [[-0.1, 0.8]],
  mirror: { x: 0.95, y: 0.88, z: 0.62 },
  antenna: [0.0, -1.2], exhaust: [{ x: 0.45, y: 0.33 }],
};

const VAN = {
  name: 'van', nexp: 5, rc: 0.1, crown: 0.02, hbf: 0.9, bow: 0.01, bumper: 0.5, bumperK: 3,
  body: [[-2.4, 0.7, 0.4, 0.92, 0], [-2.385, 0.84, 0.32, 1.0, 0], [-2.35, 0.9, 0.26, 1.05, 0.01], [-2.25, 0.94, 0.22, 1.08, 0.01], [0, 0.95, 0.2, 1.08, 0.01], [1.3, 0.95, 0.2, 1.08, 0.01], [1.85, 0.93, 0.2, 1.0, 0.01], [2.1, 0.9, 0.22, 0.9, 0.01], [2.3, 0.84, 0.24, 0.8, 0.01], [2.385, 0.76, 0.28, 0.74, 0], [2.4, 0.66, 0.34, 0.7, 0]],
  gh: [[-2.38, 1.1, 0.94], [-2.36, 1.85, 0.94], [-2.3, 1.98, 0.94], [-2.0, 2.02, 0.94], [1.0, 2.02, 0.94], [1.35, 1.98, 0.93], [1.7, 1.65, 0.9], [2.0, 1.28, 0.88], [2.15, 1.0, 0.86], [2.25, 0.82, 0.86]],
  ws: [1.4, 2.3], wipers: 2.2, side: [1.15, 2.1],
  glassExtra: (cx, cy, cz, nx, ny, nz) => (nz < -0.7 && cy > 1.45 && cy < 1.8 && Math.abs(cx) < 0.7) || (Math.abs(nx) > 0.75 && cz > -0.3 && cz < 0.85 && cy > 1.35 && cy < 1.85),
  wheels: { R: 0.36, w: 0.215, tx: 0.8, zf: 1.5, zr: -1.45, rimFrac: 0.68, style: 'steel' },
  head: { x: 0.62, rx: 0.18, y: 0.6, ry: 0.065, drl: false },
  grille: { gx: 0.38, y: 0.5, y0: 0.44, y1: 0.56 },
  tail: { x: 0.78, rx: 0.12, y: 0.96, ry: 0.2 },
  plate: { yR: 0.62, yF: 0.34, w: 0.5 },
  lines: { z: [1.28, 0.45, -0.9], y0: 0.34, y1: 1.04, sill: [1.28, -0.9] },
  handles: [[1.18, 0.95], [0.5, 0.95]],
  mirror: { x: 1.08, y: 1.25, z: 2.02 },
  exhaust: [],
};

const PICKUP = {
  name: 'pickup', nexp: 4.5, rc: 0.1, crown: 0.025, bumper: 0.5, bumperK: 3,
  body: [[-2.6, 0.7, 0.5, 0.9, 0], [-2.585, 0.84, 0.42, 0.97, 0], [-2.55, 0.9, 0.35, 1.0, 0.01], [-2.45, 0.94, 0.3, 1.02, 0.01], [-0.5, 0.95, 0.28, 1.02, 0.01], [0.8, 0.95, 0.28, 1.0, 0.01], [1.4, 0.94, 0.28, 0.96, 0.01], [2.0, 0.92, 0.28, 0.9, 0.01], [2.4, 0.88, 0.28, 0.84, 0.01], [2.55, 0.84, 0.3, 0.8, 0], [2.585, 0.78, 0.34, 0.77, 0], [2.6, 0.7, 0.4, 0.73, 0]],
  gh: [[-0.55, 1.02, 0.92], [-0.5, 1.66, 0.92], [-0.4, 1.74, 0.93], [0.5, 1.78, 0.93], [0.9, 1.72, 0.9], [1.2, 1.5, 0.88], [1.45, 1.2, 0.86], [1.62, 1.03, 0.85], [1.7, 0.98, 0.85]],
  ws: [0.95, 1.7], wipers: 1.6, side: [-0.1, 1.35], pill: [[0.5, 0.6]],
  glassExtra: (cx, cy, cz, nx, ny, nz) => nz < -0.7 && cy > 1.3 && cy < 1.65 && Math.abs(cx) < 0.55,
  wheels: { R: 0.385, w: 0.24, tx: 0.8, zf: 1.65, zr: -1.5, rimFrac: 0.66, style: 'steel' },
  head: { x: 0.62, rx: 0.2, y: 0.62, ry: 0.06, drl: false },
  grille: { gx: 0.4, y: 0.52, y0: 0.46, y1: 0.58 },
  tail: { x: 0.8, rx: 0.1, y: 0.8, ry: 0.07 },
  plate: { yR: 0.6, yF: 0.34, w: 0.5 },
  lines: { z: [1.45, 0.52, -0.05], y0: 0.38, y1: 0.95, sill: [1.45, -0.05] },
  handles: [[0.6, 0.9], [-0.05, 0.9]],
  mirror: { x: 1.07, y: 1.3, z: 1.5 },
  exhaust: [{ x: 0.6, y: 0.4 }],
  extras(T, C, h) {
    C.add('liner', h.rbox(T, 1.72, 0.03, 2.0, 0.01), 0, 1.04, -1.55);
    for (const sg of [1, -1]) C.add('paint', h.rbox(T, 0.07, 0.5, 2.1, 0.02), sg * 0.915, 1.13, -1.55);
    C.add('paint', h.rbox(T, 1.9, 0.48, 0.07, 0.02), 0, 1.13, -2.58);
    C.add('paint', h.rbox(T, 1.9, 0.5, 0.08, 0.02), 0, 1.15, -0.52);
    C.add('trim', h.rbox(T, 1.9, 0.06, 0.09, 0.02), 0, 1.4, -2.58);
  },
};

const MINIBUS = {
  name: 'minibus', nexp: 5, rc: 0.12, crown: 0.02, hbf: 0.9, bow: 0.01, bumper: 0.5, bumperK: 3,
  body: [[-2.7, 0.76, 0.42, 1.1, 0], [-2.685, 0.9, 0.34, 1.16, 0], [-2.65, 0.96, 0.28, 1.2, 0.01], [-2.55, 0.99, 0.24, 1.22, 0.01], [1.5, 1.0, 0.22, 1.22, 0.01], [2.0, 0.99, 0.22, 1.15, 0.01], [2.35, 0.95, 0.24, 1.0, 0.01], [2.55, 0.9, 0.28, 0.88, 0.01], [2.685, 0.82, 0.33, 0.8, 0], [2.7, 0.72, 0.38, 0.76, 0]],
  gh: [[-2.68, 1.3, 0.95], [-2.66, 2.2, 0.95], [-2.6, 2.34, 0.95], [-2.3, 2.38, 0.95], [1.6, 2.38, 0.95], [1.95, 2.3, 0.94], [2.25, 1.8, 0.92], [2.45, 1.3, 0.9], [2.6, 0.88, 0.9]],
  ws: [1.95, 2.6], wipers: 2.5, side: [-2.5, 1.9], pill: [[-2.05, -1.93], [-1.1, -0.98], [-0.15, -0.03], [0.8, 0.92], [1.45, 1.55]],
  glassExtra: (cx, cy, cz, nx, ny, nz) => nz < -0.7 && cy > 1.5 && cy < 2.1 && Math.abs(cx) < 0.8,
  wheels: { R: 0.385, w: 0.23, tx: 0.85, zf: 1.7, zr: -1.55, rimFrac: 0.66, style: 'steel' },
  head: { x: 0.7, rx: 0.2, y: 0.62, ry: 0.065, drl: false },
  grille: { gx: 0.4, y: 0.5, y0: 0.44, y1: 0.56 },
  tail: { x: 0.82, rx: 0.12, y: 0.98, ry: 0.18 },
  plate: { yR: 0.6, yF: 0.34, w: 0.5 },
  stripe: { y: [0.95, 1.1], z: [-2.5, 2.3] },
  lines: { z: [2.0, 1.0], y0: 0.34, y1: 1.1 },
  mirror: { x: 1.14, y: 1.4, z: 2.4 },
  exhaust: [{ x: 0.55, y: 0.36 }],
  extras(T, C, h) {
    for (const z of [-0.8, 0.9]) C.add('paint', h.rbox(T, 0.7, 0.09, 0.55, 0.03), 0, h.roofY(z) + 0.03, z);
  },
};

const TAXI = {
  ...SEDAN, name: 'taxi',
  wheels: { ...SEDAN.wheels, style: 'steel', rimFrac: 0.68 },
  stripe: { y: [0.6, 0.7], z: [-0.85, 0.95] },
  sign: { z: -0.1 }, antenna: [0.55, -1.15],
};

const SPECS = { sedan: SEDAN, hatch: HATCH, van: VAN, pickup: PICKUP, taxi: TAXI, minibus: MINIBUS };

const kits = new Map(), paints = new Map(), extra = new Map(), cargoCache = new Map();
function paintFor(THREE, c, dirt) {
  const k = c + ':' + dirt;
  let m = paints.get(k);
  if (!m) { m = paintMat(THREE, c, dirt); paints.set(k, m); }
  return m;
}
function stripeFor(THREE, c) {
  let m = extra.get(c);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }); extra.set(c, m); }
  return m;
}

// the usual Gaza palette: lots of white and silver, old beige, some bright and some tired colours
const PAINTS = [0xe8e8e8, 0xe8e8e8, 0xe8e8e8, 0xc9cbce, 0xc9cbce, 0x1f4f82, 0xa6322a, 0x2b2b2e, 0x8d98a3, 0xb9b09a, 0xb9b09a, 0x3a6a52, 0x7a1f2b, 0xd8d1bd, 0x2d3d5c, 0x5d6b45, 0xc8a24a, 0x6b7a8a];
const TARPS = [0x2f6aa8, 0x3f7a4a, 0x8a3a2a, 0xc8a24a, 0x3a3d42];
const CRATES = [0xd9692a, 0x3a7ac0, 0xb8b6ae, 0x4a8a4a];
let rs = 1;
const rv = () => ((rs = (rs * 16807 + Math.floor(Math.random() * 977)) % 2147483647) / 2147483647);

// goods in the open bed of pickups: crates, a tarped load, blue water drums, watermelons
function cargo(THREE, kind, dirt) {
  const key = kind + ':' + dirt;
  let g = cargoCache.get(key);
  if (g) return g.clone();
  g = new THREE.Group();
  const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; g.add(o); return o; };
  const fy = 1.07;
  if (kind === 0) {
    const m = M(TARPS[dirt % TARPS.length], 0.95);
    add(new THREE.BoxGeometry(1.6, 0.6, 1.55), m, 0, fy + 0.3, -1.6);
    add(new THREE.BoxGeometry(1.2, 0.3, 1.1), m, 0.05, fy + 0.72, -1.6);
    for (const z of [-2.1, -1.55, -1.0]) add(new THREE.BoxGeometry(1.64, 0.64, 0.04), M(0x1c1c1e), 0, fy + 0.31, z);
  } else if (kind === 1) {
    const geo = new THREE.BoxGeometry(0.5, 0.3, 0.38);
    for (let i = 0; i < 9; i++) add(geo, M(CRATES[(i * 3 + dirt) % CRATES.length], 0.7), -0.52 + (i % 3) * 0.52, fy + 0.15 + Math.floor(i / 6) * 0.3, -2.3 + (Math.floor(i / 3) % 2) * 0.42 + (i > 5 ? 0.05 : 0));
    const sp = new THREE.SphereGeometry(0.2, 8, 6), mm = M(0x3f7a3a, 0.6);
    for (let i = 0; i < 8; i++) add(sp, mm, -0.55 + (i % 4) * 0.37, fy + 0.18, -1.35 - Math.floor(i / 4) * 0.4);
  } else {
    const geo = new THREE.CylinderGeometry(0.28, 0.28, 0.85, 12), m = M(0x2f6aa8, 0.5);
    for (let i = 0; i < 4; i++) add(geo, m, -0.45 + (i % 2) * 0.9, fy + 0.43, -2.0 + Math.floor(i / 2) * 0.75);
    add(new THREE.CylinderGeometry(0.29, 0.29, 0.06, 12), M(0x1a3a66), -0.45, fy + 0.88, -2.0);
  }
  cargoCache.set(key, g);
  return g.clone();
}

export function makeVehicle(THREE, kind, color) {
  const S = SPECS[kind] || SEDAN;
  let kit = kits.get(S.name);
  if (!kit) { kit = buildKit(THREE, S, false); kits.set(S.name, kit); }
  const dirt = rv() < 0.55 ? 0 : rv() < 0.6 ? 1 : 2;
  const private_ = kind === 'sedan' || kind === 'hatch';
  const base = private_ && rv() < 0.7 ? PAINTS[Math.floor(rv() * PAINTS.length)] : color;
  const paintC = kind === 'taxi' ? (rv() < 0.8 ? 0xf2b705 : 0xe9e4d4) : kind === 'minibus' ? 0xf4f4f0 : kind === 'van' && rv() < 0.5 ? PAINTS[Math.floor(rv() * 3)] : base;
  const sh = sharedMats(THREE);
  const tail = sh.tail.clone(), head = sh.head.clone();
  const commercial = kind !== 'sedan' && kind !== 'hatch';
  const mats = { ...sh, paint: paintFor(THREE, paintC, dirt), mirror: sh.glass, tail, head, plate: plateMaterial(THREE, commercial, Math.floor(rv() * 8)), stripe: stripeFor(THREE, kind === 'minibus' ? 0x2b6cb0 : 0x111113) };
  const { group, wheels } = assemble(THREE, kit, mats);
  if (kind === 'pickup' && rv() < 0.7) group.add(cargo(THREE, Math.floor(rv() * 3), Math.floor(rv() * 5)));
  group.userData.wheels = wheels;
  group.userData.tris = kit.tris;
  // per-vehicle lights: setBrake(true) lights the tail lamps, setNight(f) switches head lamps (0..1)
  group.userData.setBrake = (on) => { tail.emissiveIntensity = on ? 2.6 : 0.85; };
  group.userData.setNight = (f) => { head.emissiveIntensity = 0.85 + f * 2.4; tail.emissiveIntensity = Math.max(tail.emissiveIntensity, 0.85 + f * 0.7); };
  return group;
}

export function vehicleTriangles(THREE) {
  const out = {};
  for (const k of VEHICLE_KINDS) { const S = SPECS[k]; if (!kits.has(S.name)) kits.set(S.name, buildKit(THREE, S, false)); out[k] = kits.get(S.name).tris; }
  return out;
}
