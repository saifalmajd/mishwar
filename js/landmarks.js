// Gaza landmarks: procedural, flat-coloured, no gradients. Geometry is merged per landmark into two meshes
// (one with a stone-course texture, one plain), both vertex-coloured. +z faces the visitor.

/* ---------- extra marks: injected into data/gaza.json at load time (see README note in the report) ---------- */
// x,z are game metres (geo helper: x=(lon-lon0)*kx, z=-(lat-lat0)*111320 with lat0,lon0 = data.geo)
// lat/lon in the comment is the real approximate position; coordinates were nudged to the nearest free open spot.
export const EXTRA_MARKS = {
  qasr_basha: [1614, 1186], // 31.5029N 34.4655E (target was inside the footprint of old-city buildings; kept, clear 16 m)
  porphyrius: [1612, 985], // 31.5047N 34.4663E, nudged ~30 m west to open ground
  holy_family: [1556, 794], // approx Zeitoun quarter, exact position uncertain
  palestine_square: [11, 103], // 31.5122N 34.4488E, nudged 6 m
  unknown_soldier: [905, 573], // 31.5083N 34.4586E
  hammam_samra: [1661, 1314], // 31.5017N 34.4665E
  souq_zawiya: [1536, 1062], // old-city gold market, nudged to open ground
  qissariya: [1458, 1082], // covered market south-west of the Omari mosque
  rashid_arch: [-1630, -1098], // Al-Rashid coast road, beach arches, 31.5234N 34.4319E
  fishing_pier: [-1530, -1212] // old fishing pier west of the port
};
const EXTRA_TURN = { fishing_pier: 0.52, rashid_arch: 0 };

export function augmentData(d) {
  d.marks = d.marks || {};
  d.turn = d.turn || {};
  for (const [id, p] of Object.entries(EXTRA_MARKS)) {
    if (d.marks[id]) continue;
    d.marks[id] = p.slice();
    if (id in EXTRA_TURN) { d.turn[id] = EXTRA_TURN[id]; continue; }
    // face the nearest road, so the front of every landmark is seen from the street
    let best = 1e9, tx = 0, tz = 1;
    for (const r of d.roads || []) {
      const f = r[3];
      if (!f) continue;
      for (let i = 0; i + 3 < f.length; i += 2) {
        const ax = f[i], az = f[i + 1], dx = f[i + 2] - ax, dz = f[i + 3] - az;
        const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1)));
        const qx = ax + dx * t - p[0], qz = az + dz * t - p[1], q = qx * qx + qz * qz;
        if (q < best) { best = q; tx = qx; tz = qz; }
      }
    }
    d.turn[id] = Math.atan2(tx, tz);
  }
  return d;
}
/* ---------- textures (flat fills and speckle only) ---------- */
let STONE = null;
const TILE = 2.4; // metres covered by one texture tile
function stoneTex(THREE) {
  if (STONE) return STONE;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = '#f2ede1';
  g.fillRect(0, 0, 128, 128);
  let s = 77;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const shades = ['#f8f4e8', '#ece5d5', '#f1eadd', '#e6ddca'];
  for (let row = 0; row < 4; row++) {
    const off = (row % 2) * 32;
    for (let b = -1; b < 3; b++) {
      g.fillStyle = shades[(r() * 4) | 0];
      const x = b * 64 + off, y = row * 32;
      g.fillRect(x, y, 64, 32);
      const shade = g.createLinearGradient(0, y, 0, y + 32);
      shade.addColorStop(0, 'rgba(255,250,232,.25)');
      shade.addColorStop(.48, 'rgba(244,229,196,0)');
      shade.addColorStop(1, 'rgba(80,62,42,.12)');
      g.fillStyle = shade;
      g.fillRect(x, y, 64, 32);
    }
    g.fillStyle = '#c7bca7';
    g.fillRect(0, row * 32, 128, 1.6);
    for (let b = -1; b < 3; b++) g.fillRect(b * 64 + off, row * 32, 1.6, 32);
    g.fillStyle = 'rgba(255,250,235,.36)';
    g.fillRect(0, row * 32 + 1.6, 128, .65);
  }
  for (let i = 0; i < 460; i++) {
    g.fillStyle = r() < 0.54 ? 'rgba(138,117,90,.16)' : 'rgba(255,252,238,.27)';
    g.fillRect(r() * 128, r() * 128, .65 + r() * 1.7, .5 + r() * 1.3);
  }
  STONE = new THREE.CanvasTexture(c);
  STONE.wrapS = STONE.wrapT = THREE.RepeatWrapping;
  STONE.colorSpace = THREE.SRGBColorSpace;
  STONE.anisotropy = 4;
  return STONE;
}

function labelTexture(THREE, lines, bg, w = 512, h = 192, frame = '#e8e0c8') {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = frame;
  g.lineWidth = 6;
  g.strokeRect(9, 9, w - 18, h - 18);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach(([text, px, col], i) => {
    g.fillStyle = col || '#fff';
    g.font = `bold ${px}px 'Noto Naskh Arabic','Geeza Pro','Segoe UI',Tahoma,Arial,sans-serif`;
    g.fillText(text, w / 2, (h * (i + 0.5)) / n + 2, w - 40);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ---------- the kit: every piece is baked into one of two merged geometries ---------- */
function makeKit(THREE) {
  const lists = { tex: [], plain: [] };
  const Mst = [new THREE.Matrix4()];
  const tmpC = new THREE.Color();
  const extras = []; // label planes, own materials
  let mats = null;

  const raw = (geo0, color, tex, uv) => {
    const geo = geo0.index ? geo0.toNonIndexed() : geo0;
    geo.applyMatrix4(Mst[Mst.length - 1]);
    const n = geo.attributes.position.count;
    tmpC.set(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const u = geo.attributes.uv;
    if (tex && u && uv) {
      const o1 = Math.random(), o2 = Math.random();
      for (let i = 0; i < n; i++) { const k = uv.faces ? uv.faces[Math.floor(i / 6)] : uv; u.setXY(i, u.getX(i) * k[0] + o1, u.getY(i) * k[1] + o2); }
    }
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    (tex ? lists.tex : lists.plain).push(geo);
  };
  const place = (geo, c, x, y, z, ry, rx = 0, rz = 0) => {
    if (rx) geo.rotateX(rx);
    if (rz) geo.rotateZ(rz);
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    return geo;
  };

  const K = {
    // run fn with everything translated/rotated by (x,y,z,ry)
    at(x, y, z, ry, fn) {
      const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
      Mst.push(Mst[Mst.length - 1].clone().multiply(m));
      fn();
      Mst.pop();
    },
    box(w, h, d, c, x = 0, y = 0, z = 0, ry = 0, tex = true) {
      const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].map(([a, b]) => [a / TILE, b / TILE]);
      raw(place(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, ry), c, tex, { faces });
    },
    cyl(rt, rb, h, c, x = 0, y = 0, z = 0, seg = 12, tex = true, ry = 0) {
      const circ = ((rt + rb) * Math.PI) / TILE;
      raw(place(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y + h / 2, z, ry), c, tex, [circ / 1.0, h / TILE]);
    },
    cone(r, h, c, x = 0, y = 0, z = 0, seg = 12, ry = 0) {
      raw(place(new THREE.ConeGeometry(r, h, seg), c, x, y + h / 2, z, ry), c, false);
    },
    sphere(r, c, x = 0, y = 0, z = 0, seg = 10) {
      raw(place(new THREE.SphereGeometry(r, seg, seg - 2), c, x, y, z, 0), c, false);
    },
    dome(r, c, x = 0, y = 0, z = 0, sy = 1, seg = 16) {
      const g = new THREE.SphereGeometry(r, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      g.scale(1, sy, 1);
      raw(place(g, c, x, y, z, 0), c, false);
    },
    lathe(pts, c, x = 0, y = 0, z = 0, seg = 14) {
      raw(place(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), c, x, y, z, 0), c, false);
    },
    torus(R, r, c, x, y, z, rx = Math.PI / 2, arc = Math.PI * 2, ry = 0, seg = 16) {
      raw(place(new THREE.TorusGeometry(R, r, 5, seg, arc), c, x, y, z, ry, rx), c, false);
    },
    // flat arched panel (pointed Mamluk arch if pointed), optionally a ring with an opening
    arch(w, h, c, x, y, z, ry = 0, pointed = true, depth = 0.3, ring = 0) {
      const outline = (path, ww, hh, y0) => {
        const sp = pointed ? hh * 0.6 : hh - ww / 2;
        path.moveTo(-ww / 2, y0);
        path.lineTo(-ww / 2, sp);
        if (pointed) {
          path.bezierCurveTo(-ww / 2, sp + (hh - sp) * 0.55, -ww * 0.14, hh - (hh - sp) * 0.2, 0, hh);
          path.bezierCurveTo(ww * 0.14, hh - (hh - sp) * 0.2, ww / 2, sp + (hh - sp) * 0.55, ww / 2, sp);
        } else path.absarc(0, sp, ww / 2, Math.PI, 0, true);
        path.lineTo(ww / 2, y0);
        path.lineTo(-ww / 2, y0);
      };
      const s = new THREE.Shape();
      outline(s, w, h, ring ? -0.1 : 0);
      if (ring) { const hp = new THREE.Path(); outline(hp, w - ring * 2, h - ring, 0); s.holes.push(hp); }
      raw(place(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 }), c, x, y, z, ry), c, false);
    },
    // window: pale frame arch behind a dark arch
    win(w, h, x, y, z, ry = 0, dark = 0x3d2f22, frame = 0xf0e6cc, pointed = true) {
      K.at(x, y, z, ry, () => {
        K.arch(w + 0.55, h + 0.35, frame, 0, -0.1, 0, 0, pointed, 0.18);
        K.arch(w, h, dark, 0, 0, 0, 0, pointed, 0.26);
      });
    },
    // gabled roof, ridge along z
    gable(w, h, d, c, x, y, z, ry = 0) {
      const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
      const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
      g.translate(0, 0, -d / 2);
      raw(place(g, c, x, y, z, ry), c, false);
    },
    // row of merlons along a line
    merlons(x0, z0, x1, z1, y, c, step = 2.2, w = 1.1, h = 1, d = 0.8) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(L / step)), ry = Math.atan2(-(z1 - z0), x1 - x0);
      for (let i = 0; i <= n; i++) { const t = i / n; K.box(w, h, d, c, x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, ry); }
    },
    vault(r, len, c, x, y, z) {
      const sh = new THREE.Shape();
      sh.moveTo(-r, 0);
      sh.absarc(0, 0, r, Math.PI, 0, true);
      sh.lineTo(-r, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 12 });
      g.translate(0, 0, -len / 2);
      raw(place(g, c, x, y, z, 0), c, false);
    },
    tri(w, h, d, c, x, y, z) {
      const sh = new THREE.Shape([new THREE.Vector2(0, -h / 2), new THREE.Vector2(w, 0), new THREE.Vector2(0, h / 2)]);
      raw(place(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }), c, x, y, z, 0), c, false);
    },
    palm(x, z, h = 6) {
      const brown = 0x7a5a3a, green = 0x3f7a3a;
      K.cyl(0.16, 0.3, h, brown, x, 0, z, 6, false);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 + x;
        const g = new THREE.BoxGeometry(2.6, 0.05, 0.5);
        g.translate(1.3, 0, 0);
        g.rotateZ(i % 2 ? -0.35 : -0.15);
        g.rotateY(a);
        g.translate(x, h, z);
        raw(g, green, false);
      }
    },
    // a flat label plane with its own texture, keeps the current transform
    label(w, h, lines, bg, x, y, z, ry = 0, px = 1) {
      const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
      const full = Mst[Mst.length - 1].clone().multiply(m);
      extras.push({ w, h, lines, bg, full, px });
    },
    // little info plaque on a post, facing +z
    plaque(ar, en, x, z, ry = 0) {
      K.at(x, 0, z, ry, () => {
        K.box(0.14, 1.9, 0.14, 0x4a4036, -1, 0, 0, 0, false);
        K.box(0.14, 1.9, 0.14, 0x4a4036, 1, 0, 0, 0, false);
        K.box(2.7, 1.25, 0.1, 0x2d3b44, 0, 1.0, 0, 0, false);
        K.label(2.5, 1.05, [[ar, 78, '#fff'], [en, 44, '#f1d89a']], '#1d4b5f', 0, 1.1, 0.07);
      });
    },
    finish(root) {
      if (!mats) {
        mats = {
          tex: new THREE.MeshStandardMaterial({ map: stoneTex(THREE), vertexColors: true, roughness: 0.95, metalness: 0 }),
          plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 })
        };
      }
      for (const k of ['tex', 'plain']) {
        const L = lists[k];
        if (!L.length) continue;
        let n = 0;
        for (const g of L) n += g.attributes.position.count;
        const out = {};
        const geo = new THREE.BufferGeometry();
        for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
          const arr = new Float32Array(n * size);
          let o = 0;
          for (const g of L) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
          geo.setAttribute(name, new THREE.BufferAttribute(arr, size));
        }
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, mats[k]);
        mesh.castShadow = mesh.receiveShadow = true;
        root.add(mesh);
        for (const g of L) g.dispose();
      }
      for (const e of extras) {
        const t = labelTexture(THREE, e.lines, e.bg, 512, Math.round((512 * e.h) / e.w));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(e.w, e.h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, metalness: 0 }));
        m.applyMatrix4(e.full);
        root.add(m);
      }
    }
  };
  return K;
}

/* ---------- the landmarks ---------- */
const ST = 0xd9c39b, ST2 = 0xcdb68a, LT = 0xefe3c4, WHITE = 0xf3efe4, DK = 0x3d2f22, CAP = 0xb89a68, LEAD = 0x8d9a98, GOLD = 0xd9b23c, PAVE = 0xcfc3a4, RED = 0xb4402e, TILE_R = 0xb8553a;

function minaret(K, x, z, o = {}) {
  const { w = 5, h = 26, oct = 8, c = ST, top = LEAD, seg = 8 } = o;
  K.at(x, 0, z, 0, () => {
    K.box(w + 1.2, 1.4, w + 1.2, ST2, 0, 0, 0);
    K.box(w, h, w, c, 0, 1.4, 0);
    for (const y of [h * 0.33, h * 0.66]) K.box(w + 0.5, 0.45, w + 0.5, CAP, 0, y, 0);
    for (let f = 0; f < 4; f++) {
      const a = f * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a);
      for (const y of [3, h * 0.38, h * 0.7]) K.win(1.3, 4, nx * (w / 2) - nz * 0 + 0, y, nz * (w / 2), a, DK, LT);
    }
    K.box(w + 2.2, 0.5, w + 2.2, CAP, 0, h + 1.4, 0);
    // first balcony with a railing of tiny posts
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; K.box(0.2, 0.9, 0.2, CAP, Math.sin(a) * (w / 2 + 1), h + 1.9, Math.cos(a) * (w / 2 + 1)); }
    const y0 = h + 1.9;
    K.cyl(w * 0.5, w * 0.54, oct, c, 0, y0, 0, 8);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + Math.PI / 8; K.win(0.9, 3, Math.sin(a) * w * 0.5 * 0.93, y0 + 2.2, Math.cos(a) * w * 0.5 * 0.93, a, DK, LT); }
    K.cyl(w * 0.72, w * 0.5, 0.6, CAP, 0, y0 + oct, 0, 8);
    K.cyl(w * 0.38, w * 0.42, 4.2, c, 0, y0 + oct + 0.6, 0, 8);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + Math.PI / 8; K.box(0.35, 0.9, 0.2, DK, Math.sin(a) * w * 0.4, y0 + oct + 2.6, Math.cos(a) * w * 0.4, a, false); }
    const yt = y0 + oct + 4.8;
    K.lathe([[w * 0.46, 0], [w * 0.42, 0.7], [w * 0.28, 1.6], [w * 0.1, 2.5], [0, 3]], top, 0, yt, 0, seg);
    K.cyl(0.06, 0.06, 1.4, GOLD, 0, yt + 2.9, 0, 6, false);
    K.sphere(0.2, GOLD, 0, yt + 4.3, 0, 8);
  });
}

function domeOn(K, x, y, z, r, c = LEAD, drumH = 2, windows = 8) {
  K.cyl(r * 1.02, r * 1.08, drumH, ST, x, y, z, 12);
  for (let i = 0; i < windows; i++) { const a = (i / windows) * 6.283; K.win(r * 0.28, drumH * 0.6, x + Math.sin(a) * r * 1.02, y + drumH * 0.2, z + Math.cos(a) * r * 1.02, a, DK, LT, false); }
  K.cyl(r * 1.12, r * 1.12, 0.35, CAP, x, y + drumH, z, 12);
  K.dome(r, c, x, y + drumH + 0.35, z, 0.95);
  K.cyl(0.07, 0.07, r * 0.55, GOLD, x, y + drumH + 0.35 + r * 0.9, z, 6, false);
  K.sphere(r * 0.08, GOLD, x, y + drumH + 0.35 + r * 0.9 + r * 0.55, z, 8);
}

const BUILD = {
  omari_mosque(K) {
    K.box(46, 0.08, 50, PAVE, 0, 0, -0.5, 0, false);
    // prayer hall
    K.box(40, 11, 17, ST, 0, 0.3, -17);
    K.box(41.2, 0.7, 18.2, CAP, 0, 11.3, -17);
    for (let x = -19; x <= 19; x += 3.8) K.box(1.8, 1.1, 1, ST2, x, 12, -8.6);
    K.merlons(-20, -25.4, 20, -25.4, 12, ST2, 3.8, 1.8, 1.1, 1);
    for (let b = 0; b < 4; b++) K.box(40.4, 0.25, 17.4, ST2, 0, 2.2 + b * 2.6, -17);
    // Recesses and stone surrounds on the street elevation (interpretive).
    for(let x=-16;x<=16;x+=4){
      K.win(1.35,3.1,x,5.25,-25.72,Math.PI,0x423930,LT);
      K.box(1.94,.18,.5,ST2,x,5,-25.66);
      K.box(.55,10.6,.55,ST2,x+2,.3,-25.58);
    }
    // front portico: seven pointed arches in front of the hall
    for (let i = 0; i < 7; i++) {
      const x = -15 + i * 5;
      if (i !== 3) { K.win(2.6, 5.2, x, 0.3, -8.45, 0, DK, LT); K.win(1.6, 2.8, x, 6.3, -8.45, 0, DK, LT); }
      K.box(0.9, 7.2, 0.9, ST2, x + 2.5, 0.3, -7.6);
    }
    K.box(0.9, 7.2, 0.9, ST2, -17.5, 0.3, -7.6);
    K.box(40, 0.6, 1.4, CAP, 0, 7.5, -7.6);
    // crusader gothic portal
    K.arch(7.6, 10, LT, 0, 0.3, -8.5, 0, true, 0.5);
    K.arch(6.2, 9, ST2, 0, 0.3, -8.5, 0, true, 0.7);
    K.arch(4.8, 8, 0xe9dcc0, 0, 0.3, -8.5, 0, true, 0.9);
    K.arch(3.2, 6.6, DK, 0, 0.3, -8.5, 0, true, 1.0);
    for (const s of [-1, 1]) for (const rr of [2.8, 3.4, 4.0]) K.cyl(0.18, 0.18, 6.4, LT, s * rr, 0.3, -7.6, 8);
    // domes
    domeOn(K, 0, 12, -17, 5.2, LEAD, 2.8, 8);
    domeOn(K, -12, 12, -15, 2.6, LEAD, 1.6, 6);
    domeOn(K, 12, 12, -15, 2.6, LEAD, 1.6, 6);
    // courtyard arcades
    for (const s of [-1, 1]) {
      K.box(0.9, 6, 25, ST, s * 19.5, 0.3, 4);
      K.box(4.2, 0.6, 25, CAP, s * 17.7, 6, 4);
      for (let z = -5; z <= 15; z += 4) {
        K.box(0.9, 5.6, 0.9, ST, s * 15.8, 0.3, z);
        if (z < 15) K.win(2.6, 4.6, s * 15.8, 0.3, z + 2, -s * Math.PI / 2, DK, LT);
      }
      K.box(0.9, 5.6, 0.9, ST, s * 15.8, 0.3, 15);
      K.merlons(s * 19.5, -8, s * 19.5, 16, 6.6, ST2, 3, 0.9, 0.9, 1.4);
    }
    // entrance wall with a gate
    for (const s of [-1, 1]) { K.box(12, 8, 1.4, ST, s * 12.6, 0.3, 19); K.box(12.2, 0.5, 1.7, CAP, s * 12.6, 8.3, 19); K.merlons(s * 18.6, 19, s * 6.6, 19, 8.8, ST2, 2.4, 1.2, 0.9, 1); }
    K.box(8, 3, 1.5, ST, 0, 5.3, 19);
    K.arch(7.6, 8.6, LT, 0, 0.3, 19.7, 0, true, 0.3, 0.7);
    K.box(8.6, 0.6, 1.8, CAP, 0, 8.3, 19);
    // ablution fountain
    K.cyl(2.6, 2.8, 0.9, ST2, 0, 0.3, 3, 8);
    K.cyl(2.1, 2.1, 0.1, 0x6fb7c4, 0, 1.15, 3, 8, false);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; K.cyl(0.14, 0.14, 3.4, ST, Math.sin(a) * 2.2, 0.3, 3 + Math.cos(a) * 2.2, 6); }
    K.dome(2.6, LEAD, 0, 3.7, 3, 0.7, 12);
    // the minaret: square Mamluk shaft, an octagon above it, a cupola on top
    minaret(K, -14.5, 13, { w: 5.2, h: 27, oct: 8 });
    // old arches fragments of the crusader church on the east side
    for (let i = 0; i < 4; i++) K.win(1.8, 4.6, 20.1, 0.3, -22 + i * 4.2, Math.PI / 2, DK, LT);
    K.plaque('المسجد العمري الكبير', 'Great Omari Mosque', 9, 24);
  },

  katib_mosque(K) {
    K.box(26, 0.08, 28, PAVE, 0, 0, 0, 0, false);
    K.box(21, 8.6, 14, ST, 0, 0.3, -4);
    K.box(22.2, 0.6, 15.2, CAP, 0, 8.9, -4);
    K.merlons(-10.5, 3.4, 10.5, 3.4, 9.5, ST2, 3, 1.4, 0.9, 0.9);
    for (let b = 0; b < 3; b++) K.box(21.3, 0.25, 14.3, ST2, 0, 2.2 + b * 2.8, -4);
    // portico of five pointed arches
    for (let i = 0; i < 5; i++) { const x = -8 + i * 4; K.win(2.4, 5, x, 0.3, 3.05, 0, DK, LT); K.win(1.3, 2.4, x, 5.6, 3.05, 0, DK, LT); }
    for (let i = 0; i < 6; i++) K.box(0.8, 6.4, 0.8, ST2, -10 + i * 4, 0.3, 4.2);
    K.box(21, 0.6, 1.2, CAP, 0, 6.7, 4.2);
    K.box(21, 0.5, 0.8, ST2, 0, 7.2, 4.3);
    for (const x of [-4.5, 4.5]) domeOn(K, x, 9.5, -6, 3, LEAD, 1.4, 8);
    domeOn(K, 0, 9.5, -2, 3.4, LEAD, 1.6, 8);
    minaret(K, 13, -8, { w: 3.6, h: 17, oct: 6 });
    K.plaque('جامع كاتب ولاية', 'Katib Wilayah Mosque', 5, 9);
  },

  sayyid_hashim(K) {
    K.box(30, 0.08, 32, PAVE, 0, 0, 2, 0, false);
    // courses of cream and ochre stone, the old-city way
    for (let i = 0; i < 6; i++) K.box(24, 1.75, 22, i % 2 ? 0xe4c88e : 0xeee3c6, 0, 0.3 + i * 1.75, -1, 0, true);
    K.box(25.4, 0.8, 23.4, CAP, 0, 10.8, -1);
    for (let x = -11.5; x <= 11.5; x += 3.2) K.box(1.5, 0.9, 1, ST2, x, 11.6, 10.4);
    for (let i = 0; i < 5; i++) { const x = -9.6 + i * 4.8; K.win(1.9, 4.3, x, 1.6, 10.3, 0, DK, LT); K.win(1.5, 3.2, x, 6.4, 10.3, 0, DK, LT); }
    K.arch(5.2, 7.6, LT, 0, 0.3, 10.3, 0, true, 0.5);
    K.arch(3.4, 6.2, DK, 0, 0.3, 10.3, 0, true, 0.9);
    K.box(8, 0.7, 3.6, CAP, 0, 8.2, 11.4);
    domeOn(K, -2, 11.6, -1, 6, 0xeeeae0, 3.4, 12);
    for (const x of [6.8, 9.8]) domeOn(K, x, 11.6, -6, 1.9, LEAD, 1.2, 6);
    // ablution fountain and a short colonnade
    for (let i = 0; i < 6; i++) { K.cyl(0.35, 0.35, 3.4, ST, -9 + i * 1.6, 0.3, 14.8, 8); }
    K.box(8.6, 0.5, 1.4, CAP, -5, 3.7, 14.8);
    K.cyl(1.8, 2, 0.8, ST2, 6, 0.3, 14, 8);
    K.cyl(1.4, 1.4, 0.1, 0x6fb7c4, 6, 1.0, 14, 8, false);
    minaret(K, 15, 6, { w: 3.8, h: 18, oct: 6, top: 0x7c8b7f });
    K.plaque('مسجد السيد هاشم', 'Sayyid Hashim Mosque', -7, 20);
  },

  porphyrius(K) {
    const S = 0xcdbb94, S2 = 0xbba883;
    K.box(24, 0.08, 28, PAVE, 0, 0, 1, 0, false);
    // nave and aisles
    K.box(8, 9, 20, S, 0, 0.3, -2);
    for (const s of [-1, 1]) K.box(4.2, 5.4, 20, S2, s * 6.1, 0.3, -2);
    K.gable(8.6, 3.4, 20.6, TILE_R, 0, 9.3, -2);
    for (const s of [-1, 1]) {
      K.gable(4.6, 1.8, 20.6, TILE_R, s * 6.1, 5.7, -2);
    }
    for (let b = 0; b < 4; b++) K.box(8.1, 0.2, 20.2, S2, 0, 1.6 + b * 2.2, -2, 0, true);
    // apses
    for (const x of [-6.1, 0, 6.1]) { K.cyl(x ? 1.9 : 3.2, x ? 1.9 : 3.2, x ? 4.8 : 7.8, S, x, 0.3, -12.2, 10); K.dome(x ? 1.9 : 3.2, LEAD, x, x ? 5.1 : 8.1, -12.2, 0.7, 10); }
    // west front: gothic portal, rose window, cross
    K.arch(4.2, 6.2, LT, 0, 0.3, 8.0, 0, true, 0.4);
    K.arch(3.0, 5.2, DK, 0, 0.3, 8.0, 0, true, 0.7);
    for (const s of [-1, 1]) K.win(1.1, 3.2, s * 6.1, 1.6, 8.0, 0, DK, LT);
    K.torus(1.2, 0.25, LT, 0, 7.4, 8.1, 0, Math.PI * 2, 0, 14);
    K.cyl(1.0, 1.0, 0.2, DK, 0, 6.4, 8.1, 12, false);
    K.box(0.25, 1.6, 0.25, GOLD, 0, 12.7, -2 + 10.1, 0, false);
    K.box(0.9, 0.22, 0.25, GOLD, 0, 13.8, -2 + 10.1, 0, false);
    // side arched windows
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) K.win(1, 2.8, s * 8.25, 2, -9 + i * 4, s * Math.PI / 2, DK, LT);
    // bell tower
    K.box(5.4, 14, 5.4, S, 10.8, 0.3, 6);
    for (const y of [4, 8, 12]) K.box(5.8, 0.4, 5.8, S2, 10.8, y, 6);
    K.box(5.4, 5, 5.4, S, 10.8, 14.3, 6);
    for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2; K.win(1.8, 3.4, 10.8 + Math.sin(a) * 2.7, 15, 6 + Math.cos(a) * 2.7, a, DK, LT); K.win(0.9, 2.2, 10.8 + Math.sin(a) * 2.7, 6, 6 + Math.cos(a) * 2.7, a, DK, LT); }
    K.cone(4.2, 7, TILE_R, 10.8, 19.3, 6, 4, Math.PI / 4);
    K.box(0.25, 2, 0.25, GOLD, 10.8, 26.3, 6, 0, false);
    K.box(1, 0.22, 0.25, GOLD, 10.8, 27.3, 6, 0, false);
    // courtyard wall with iron gate pillars
    K.box(14, 2.4, 0.6, S, -6.5, 0, 14);
    K.box(1.1, 3.2, 1.1, S2, 0.8, 0, 14);
    K.box(1.1, 3.2, 1.1, S2, 4.2, 0, 14);
    K.box(12, 2.4, 0.6, S, 10.8, 0, 14);
    for (let i = 0; i < 6; i++) K.box(0.08, 1.8, 0.08, 0x333333, 1.4 + i * 0.5, 0.2, 14, 0, false);
    K.plaque('كنيسة القديس برفيريوس', 'Saint Porphyrius Church', -5, 17);
  },

  holy_family(K) {
    const C = 0xe9deca, C2 = 0xd6c8ae;
    K.box(30, 0.08, 30, PAVE, 0, 0, 0, 0, false);
    K.box(10, 10, 20, C, 0, 0.3, -2);
    K.box(5, 6, 20, C2, -7.5, 0.3, -2);
    K.box(5, 6, 20, C2, 7.5, 0.3, -2);
    K.gable(10.8, 4.2, 20.6, TILE_R, 0, 10.3, -2);
    for (const s of [-1, 1]) K.gable(5.4, 1.9, 20.6, TILE_R, s * 7.5, 6.3, -2);
    // front: big arched door, round window, cross
    K.arch(3.4, 5.4, 0x8a6a4a, 0, 0.3, 8.0, 0, false, 0.4);
    K.arch(5.0, 6.4, LT, 0, 0.3, 8.0, 0, false, 0.2, 0.6);
    K.torus(1.3, 0.28, LT, 0, 8, 8.2, 0, Math.PI * 2, 0, 14);
    K.cyl(1.1, 1.1, 0.15, 0x3a6ea5, 0, 6.9, 8.1, 14, false);
    for (const s of [-1, 1]) K.win(1.1, 3, s * 7.5, 1.2, 8.0, 0, DK, LT, false);
    K.box(0.35, 3, 0.35, WHITE, 0, 14.4, 8.1, 0, false);
    K.box(1.5, 0.35, 0.35, WHITE, 0, 16, 8.1, 0, false);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) K.win(1.1, 2.6, s * 10.05, 1.8, -8 + i * 4.4, s * Math.PI / 2, DK, LT, false);
    // bell tower
    K.box(4.6, 15, 4.6, C, -11, 0.3, 8);
    K.box(4.6, 3.6, 4.6, C2, -11, 15.3, 8);
    for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2; K.win(1.6, 2.8, -11 + Math.sin(a) * 2.3, 15.6, 8 + Math.cos(a) * 2.3, a, DK, LT, false); }
    K.cone(3.5, 5, TILE_R, -11, 18.9, 8, 4, Math.PI / 4);
    K.box(0.22, 2, 0.22, WHITE, -11, 23.9, 8, 0, false);
    K.box(0.9, 0.22, 0.22, WHITE, -11, 25, 8, 0, false);
    // Mary statue on a stand in the courtyard
    K.cyl(1, 1.2, 1.2, C2, 6, 0.3, 12, 8);
    K.cyl(0.35, 0.5, 1.8, 0x3a6ea5, 6, 1.5, 12, 8, false);
    K.sphere(0.35, WHITE, 6, 3.5, 12, 8);
    K.box(14, 1.6, 0.5, C2, 7, 0, 15);
    K.plaque('كنيسة العائلة المقدسة', 'Holy Family Church', -6, 18);
  },

  qasr_basha(K) {
    const S = 0xd8c08f, S2 = 0xc9ac75, BAND = 0x6b5a48;
    K.box(40, 0.08, 36, PAVE, 0, 0, 2, 0, false);
    // two-storey block with alternating light and dark courses (ablaq)
    for (let i = 0; i < 9; i++) K.box(32, 1.4, 24, i % 2 ? S2 : S, 0, 0.3 + i * 1.4, -4, 0, true);
    K.box(33.4, 0.8, 25.4, CAP, 0, 12.9, -4);
    K.merlons(-16, 8.2, 16, 8.2, 13.7, S2, 2.4, 1.3, 1.2, 1);
    K.merlons(-16, -16.2, 16, -16.2, 13.7, S2, 2.4, 1.3, 1.2, 1);
    K.merlons(-16.2, -16, -16.2, 8, 13.7, S2, 2.4, 1.3, 1.2, 1);
    K.merlons(16.2, -16, 16.2, 8, 13.7, S2, 2.4, 1.3, 1.2, 1);
    // corner towers
    for (const sx of [-1, 1]) {
      K.cyl(3, 3.2, 14, S, sx * 16.5, 0.3, 8.3, 10);
      K.cyl(3.5, 3.1, 0.8, CAP, sx * 16.5, 14.3, 8.3, 10);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; K.box(1.1, 1, 1, S2, sx * 16.5 + Math.sin(a) * 3.2, 15.1, 8.3 + Math.cos(a) * 3.2, a); }
    }
    // mamluk portal: a deep pointed recess with striped voussoirs
    K.arch(8.6, 11.5, 0xf0e6cc, 0, 0.3, 8.2, 0, true, 0.5);
    K.arch(7.4, 10.6, BAND, 0, 0.3, 8.2, 0, true, 0.7);
    K.arch(6.4, 9.8, 0xe3d3ac, 0, 0.3, 8.2, 0, true, 0.9);
    K.arch(4.4, 7.8, DK, 0, 0.3, 8.2, 0, true, 1.1);
    for (let i = 0; i < 7; i++) K.box(0.5, 0.35, 0.3, BAND, -2.8 + i * 0.95, 9.7 - Math.abs(i - 3) * 0.2, 9.3, 0, false);
    K.box(10, 0.5, 1.4, CAP, 0, 11.9, 8.7);
    // windows with arched lintels, two storeys
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = s * (6.8 + i * 4.2);
      K.win(1.5, 2.6, x, 1.8, 8.2, 0, DK, LT);
      K.win(1.5, 2.4, x, 7.0, 8.2, 0, DK, LT);
    }
    // courtyard behind the front block, with an arcade
    K.box(1, 6, 1, S, -10, 0.3, -17.5);
    for (let i = 0; i < 6; i++) { K.box(0.9, 5, 0.9, S2, -12.5 + i * 5, 0.3, 11); if (i < 5) K.win(3.2, 4, -10 + i * 5, 0.3, 11.2, 0, DK, LT); }
    K.box(26, 0.5, 1.2, CAP, 0, 5.3, 11);
    K.box(0.5, 1.2, 0.5, S2, -13, 5.8, 11);
    K.box(0.5, 1.2, 0.5, S2, 13, 5.8, 11);
    K.cyl(2, 2.2, 0.7, S2, 0, 0.3, 15, 8);
    K.cyl(1.6, 1.6, 0.1, 0x6fb7c4, 0, 0.95, 15, 8, false);
    K.palm(-17, 15, 6);
    K.palm(17, 15, 6.5);
    K.plaque('قصر الباشا · متحف غزة', "Qasr al-Basha (Pasha's Palace)", 8, 21);
  },

  palestine_square(K) {
    const ring = 0xd7ccb0;
    K.cyl(24, 24, 0.25, ring, 0, 0, 0, 36, false);
    K.cyl(16, 16, 0.3, 0xc9bda0, 0, 0.25, 0, 32, false);
    // fountain: stepped basins, water in flat blue, jets
    K.cyl(9, 9.4, 1.1, 0xb9ad92, 0, 0.3, 0, 28, false);
    K.cyl(8.2, 8.2, 0.1, 0x5fb0c4, 0, 1.3, 0, 28, false);
    K.cyl(4, 4.5, 1.2, 0xb9ad92, 0, 1.3, 0, 20, false);
    K.cyl(3.4, 3.4, 0.1, 0x5fb0c4, 0, 2.45, 0, 20, false);
    K.cyl(0.8, 1, 3, 0xb9ad92, 0, 2.45, 0, 10, false);
    K.cyl(2, 0.2, 0.6, 0x8fd0e0, 0, 5.2, 0, 12, false);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; K.cyl(0.08, 0.08, 1.8, 0x9fdcea, Math.sin(a) * 6, 1.3, Math.cos(a) * 6, 5, false); }
    // tall pylon with a clock and a flag pole
    K.at(-15, 0, -12, 0, () => {
      K.box(4.2, 1.2, 4.2, ST2, 0, 0, 0);
      K.cyl(1.2, 1.6, 30, 0xe8e2d2, 0, 1.2, 0, 4, true, Math.PI / 4);
      K.box(3.2, 3.2, 3.2, 0xe8e2d2, 0, 31.2, 0);
      for (let f = 0; f < 4; f++) {
        const a = f * Math.PI / 2;
        K.cyl(1.2, 1.2, 0.15, WHITE, Math.sin(a) * 1.65, 31.8, Math.cos(a) * 1.65, 18, false);
        K.at(Math.sin(a) * 1.7, 33.4, Math.cos(a) * 1.7, a, () => { K.box(0.1, 1.1, 0.12, 0x222222, 0, -0.55, 0.05, 0, false); K.box(0.7, 0.1, 0.12, 0x222222, 0.3, -0.05, 0.05, Math.PI / 2, false); K.box(0.1, 0.8, 0.12, 0x222222, 0, -0.1, 0.05, 0.8, false); });
      }
      K.cone(2.4, 2.5, 0x6a7b7a, 0, 34.4, 0, 4, Math.PI / 4);
      K.cyl(0.07, 0.07, 9, 0xbdbdbd, 0, 36.9, 0, 6, false);
      // a Palestinian flag, built from flat boxes
      K.box(3.2, 0.6, 0.06, 0x007a3d, 0.1, 44, 0, 0, false);
      K.box(3.2, 0.6, 0.06, WHITE, 0.1, 44.6, 0, 0, false);
      K.box(3.2, 0.6, 0.06, 0x111111, 0.1, 45.2, 0, 0, false);
      K.tri(1.6, 1.8, 0.1, 0xce1126, -1.5, 45.1, 0);
    });
    // benches, lamps, palms around the plaza
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283, x = Math.sin(a) * 21, z = Math.cos(a) * 21;
      if (i % 3 === 0) K.palm(x, z, 7 + (i % 2)); else if (i % 3 === 1) { K.cyl(0.08, 0.1, 4.6, 0x333333, x, 0, z, 6, false); K.sphere(0.35, 0xffe9a8, x, 4.8, z, 8); } else K.box(1.8, 0.45, 0.5, 0x6e5138, x, 0.3, z, a, false);
    }
    K.plaque('ميدان فلسطين', 'Palestine Square', 6, 26);
  },

  unknown_soldier(K) {
    const G = 0xb9b3a6;
    K.cyl(10, 10.4, 0.5, PAVE, 0, 0, 0, 24, false);
    for (let i = 0; i < 3; i++) K.box(9 - i * 2, 0.5, 9 - i * 2, G, 0, 0.5 + i * 0.5, 0);
    // a tall four-sided shaft with a pyramid top
    K.cyl(1.3, 2, 19, 0xd8d3c4, 0, 2, 0, 4, true, Math.PI / 4);
    K.cone(1.4, 3.6, 0xc7bfa6, 0, 21, 0, 4, Math.PI / 4);
    K.sphere(0.35, GOLD, 0, 24.8, 0, 8);
    for (const y of [6, 10.5, 15]) K.cyl(1.95, 1.95, 0.45, 0xa59f8e, 0, y, 0, 4, true, Math.PI / 4);
    for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2; K.at(0, 0, 0, a, () => K.arch(1.2, 3.2, 0x6e6a5e, 0, 2.6, 1.3, 0, false, 0.1)); }
    // eternal flame braziers at the corners
    for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      K.cyl(0.35, 0.5, 1.2, 0x44403a, x, 1.5, z, 8, false);
      K.cone(0.28, 0.9, 0xff9a2e, x, 2.7, z, 6);
    }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; K.box(0.5, 1, 0.5, G, Math.sin(a) * 9.5, 0.5, Math.cos(a) * 9.5, a); }
    K.plaque('نصب الجندي المجهول', 'Unknown Soldier Memorial', 5, 12);
  },

  hammam_samra(K) {
    const W = 0xe2cf9f, W2 = 0xc9a86b;
    K.box(30, 0.08, 24, PAVE, 0, 0, 0, 0, false);
    for (let i = 0; i < 4; i++) K.box(22, 1.6, 14, i % 2 ? W2 : W, 0, 0.3 + i * 1.6, -2);
    K.box(23.2, 0.5, 15.2, CAP, 0, 6.7, -2);
    // five domes with star-light holes
    const dome = (x, z, r, c) => {
      K.cyl(r * 1.04, r * 1.04, 0.9, W, x, 7.2, z, 12);
      K.dome(r, c, x, 8.1, z, 0.8, 14);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; K.cyl(0.18, 0.18, 0.12, DK, x + Math.sin(a) * r * 0.55, 8.1 + r * 0.8 * 0.83, z + Math.cos(a) * r * 0.55, 6, false); }
      K.cone(0.22, 0.6, GOLD, x, 8.1 + r * 0.8, z, 6);
    };
    dome(0, -2, 4.6, 0xd8d0bc);
    dome(-7.5, -4, 2.8, 0xcfc6ae);
    dome(7.5, -4, 2.8, 0xcfc6ae);
    dome(-7.2, 3, 2.4, 0xcfc6ae);
    dome(7.2, 3, 2.4, 0xcfc6ae);
    // portal and windows
    K.arch(4.4, 5.6, LT, 0, 0.3, 5.05, 0, true, 0.35);
    K.arch(3.0, 4.6, DK, 0, 0.3, 5.05, 0, true, 0.6);
    K.box(6.4, 0.5, 1.6, CAP, 0, 5.7, 5.4);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.win(1, 1.8, s * (5 + i * 3), 2.2, 5.05, 0, DK, LT);
    // chimney and an annex
    K.box(2, 9, 2, 0x9b6f55, -10.5, 0, -8);
    K.box(2.4, 0.5, 2.4, 0x7b5640, -10.5, 9, -8);
    K.box(8, 4, 8, W, 14, 0.3, 3);
    K.dome(3, 0xcfc6ae, 14, 4.3, 3, 0.7, 12);
    K.plaque('حمّام السمرة', 'Hammam al-Samra (Ottoman bath)', 7, 11);
  },

  souq_zawiya(K) {
    const S = 0xd9c39b;
    // a stone gate over the lane with a sign
    K.box(40, 0.08, 18, 0xbfb396, 0, 0, 0, 0, false);
    for (const s of [-1, 1]) { K.box(3.2, 8, 3.2, S, s * 4.6, 0.2, 0); K.box(3.8, 0.6, 3.8, CAP, s * 4.6, 8.2, 0); }
    K.box(12.4, 3.4, 3.2, S, 0, 6.2, 0);
    K.box(13.2, 0.6, 3.8, CAP, 0, 9.6, 0);
    K.merlons(-6, 0, 6, 0, 10.2, ST2, 2, 1.1, 0.9, 1);
    K.arch(6.4, 6.6, LT, 0, 0.2, 1.6, 0, true, 0.2, 0.55);
    K.arch(6.4, 6.6, LT, 0, 0.2, -1.8, 0, true, 0.2, 0.55);
    K.label(7, 1.9, [['سوق الزاوية', 80, '#3a2a10'], ['Souq al-Zawiya', 34, '#5a4520']], '#e4c566', 0, 8.0, 1.62);
    K.label(7, 1.9, [['سوق الزاوية', 80, '#3a2a10'], ['Souq al-Zawiya', 34, '#5a4520']], '#e4c566', 0, 8.0, -1.82, Math.PI);
    // striped awnings and little gold shops on both sides
    const stripes = [0xc8452f, 0xf0ead8, 0x1f6f78, 0xe0a526];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const z = -9 + i * 5.4 + 2.2;
      K.box(5, 4.6, 4.6, S, s * 11.5, 0.2, z);
      K.win(1.9, 2.6, s * 9.0, 0.5, z, -s * Math.PI / 2, 0x2b2218, LT, false);
      K.box(0.15, 0.1, 4, stripes[i % 4], s * 8.4, 3.5, z, 0, false);
      K.box(2, 0.1, 4.2, stripes[(i + s + 4) % 4], s * 7.6, 3.4, z, 0, false);
      for (let k = 0; k < 4; k++) K.box(0.25, 0.25, 0.25, GOLD, s * 8.9, 1.4 + (k % 2) * 0.5, z - 1.2 + k * 0.8, 0, false);
    }
    for (let i = 0; i < 6; i++) K.sphere(0.2, 0xffe08a, -2.5 + i * 1, 5, 0.1, 6);
    K.plaque('سوق الزاوية', 'Souq al-Zawiya', 9, 11);
  },

  qissariya(K) {
    const S = 0xdcc79f;
    K.box(22, 0.08, 40, 0xc4b89a, 0, 0, 0, 0, false);
    // long barrel-vaulted covered passage
    for (const s of [-1, 1]) {
      K.box(3, 6, 34, S, s * 6.5, 0.2, 0);
      for (let i = 0; i < 6; i++) K.win(2, 3.6, s * 4.95, 0.3, -14 + i * 5.6, -s * Math.PI / 2, 0x2b2218, LT);
    }
    K.vault(5.7, 34, 0xcbb78e, 0, 6.2, 0);
    for (let i = 0; i < 9; i++) K.torus(5.75, 0.22, CAP, 0, 6.2, -16 + i * 4, 0, Math.PI, 0, 16);
    // arched entrances at both ends
    for (const z of [17, -17]) {
      K.box(15, 3.5, 2.2, S, 0, 6.3, z);
      K.arch(9, 8.2, LT, 0, 0.2, z + 1.1 * Math.sign(z), 0, true, 0.2, 0.7);
      K.merlons(-7, z, 7, z, 9.8, ST2, 2.4, 1.3, 0.9, 1);
    }
    K.label(8, 1.7, [['القيسارية', 96, '#fff'], ['Al-Qissariya · Gold Market', 38, '#f1d89a']], '#6b3f2a', 0, 7.2, 18.35);
    for (let i = 0; i < 4; i++) K.box(1.6, 0.14, 4, [0xc8452f, 0x1f6f78, 0xe0a526, 0xf0ead8][i], 6.4 - 0, 3.5, -12 + i * 7.3, 0, false);
    K.plaque('القيسارية', 'Al-Qissariya · Gold Market', 9, 22);
  },

  rashid_arch(K) {
    K.box(76, 0.1, 16, 0xd2c6a6, 0, 0, 0, 0, false);
    // sea wall with a low parapet
    K.box(76, 1.1, 0.8, 0xbfb08c, 0, 0.35, -7.4);
    // four coloured beach arches, two each side of the big lettering
    const cols = [0xce1126, 0xf1f1f1, 0x1c7a3d, 0x111111];
    [-31, -20, 20, 31].forEach((x, i) => {
      K.arch(8, 7, cols[i], x, 0.1, 2.4, 0, false, 0.7, 0.9);
      K.arch(8, 7, cols[(i + 2) % 4], x, 0.1, 1.5, 0, false, 0.7, 0.9);
    });
    // the big GAZA lettering board
    K.box(0.4, 6.6, 0.4, 0x444444, -9.4, 0.1, 0);
    K.box(0.4, 6.6, 0.4, 0x444444, 9.4, 0.1, 0);
    K.label(19, 4.6, [['غزّة', 190, '#fff'], ['GAZA', 70, '#f4d584']], '#17607a', 0, 4.0, 0.25);
    K.label(19, 4.6, [['غزّة', 190, '#fff'], ['GAZA', 70, '#f4d584']], '#17607a', 0, 4.0, -0.25, Math.PI);
    K.box(19.4, 0.4, 0.5, 0x444444, 0, 1.6, 0);
    K.box(19.4, 0.4, 0.5, 0x444444, 0, 6.4, 0);
    for (let i = 0; i < 9; i++) { const x = -34 + i * 8.5; if (Math.abs(x) < 13) continue; K.palm(x, 5.5, 6 + (i % 3)); K.cyl(0.07, 0.09, 4.4, 0x333333, x + 4, 0.1, 4.5, 6, false); K.sphere(0.3, 0xffe9a8, x + 4, 4.8, 4.5, 8); K.box(2, 0.45, 0.55, 0x6e5138, x + 2, 0.4, -5, 0, false); }
    K.plaque('كورنيش غزة', 'Gaza seafront (Al-Rashid road)', 12, 8);
  },

  fishing_pier(K) {
    const wood = 0x8a6a46, wood2 = 0x6e5138;
    // a long timber and concrete pier running out to sea along -z
    K.box(5, 0.4, 7, 0xbfb396, 0, 0.3, 4, 0, false);
    for (let i = 0; i < 24; i++) K.box(4.4, 0.18, 1.1, i % 2 ? wood : wood2, 0, 0.55, 0.2 - i * 1.5, 0, false);
    for (let i = 0; i < 13; i++) for (const s of [-1, 1]) K.cyl(0.18, 0.2, 2.6, wood2, s * 2.3, -0.8, 0.2 - i * 2.9, 6, false);
    // railing
    for (let i = 0; i < 13; i++) for (const s of [-1, 1]) K.box(0.12, 1, 0.12, 0x444444, s * 2.25, 0.7, 0.2 - i * 2.9, 0, false);
    for (const s of [-1, 1]) K.box(0.1, 0.1, 36, 0x444444, s * 2.25, 1.6, -17.5, 0, false);
    // broken end: leaning planks and posts, half sunk
    for (let i = 0; i < 4; i++) K.box(3.8, 0.16, 1, wood2, (i - 1.5) * 0.5, 0.1 - i * 0.35, -37.5 - i * 1.4, 0, false);
    for (let i = 0; i < 5; i++) K.cyl(0.18, 0.2, 3 - i * 0.4, wood2, -2 + i, -1, -42 - (i % 2) * 2, 6, false);
    // bollards, a tin-roofed shed, fishing rods, and a couple of boats alongside
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) K.cyl(0.18, 0.22, 0.6, 0x2d3236, s * 1.9, 0.6, -2 - i * 5.5, 8, false);
    K.box(3.2, 2.4, 3, 0xe9e3d3, -1.4, 0.55, -10, 0, false);
    K.box(3.8, 0.12, 3.6, 0x4f7a8c, -1.4, 3, -10, 0, false);
    for (let i = 0; i < 5; i++) { const z = -14 - i * 3; K.cyl(0.03, 0.03, 3.2, 0x333333, 1.9, 0.9, z, 4, false, 0); K.box(0.04, 0.04, 1.8, 0x333333, 1.9, 3.9, z + 0.8, 0, false); }
    const hull = [0x1f6fb2, 0xc0392b, 0xe0a526, 0x2f9e78];
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1, z = -8 - i * 8;
      K.cone(1.3, 5, hull[i], s * 5.4, 0.1, z, 4, Math.PI / 4);
      K.box(1.6, 0.8, 3.2, 0xf2efe6, s * 5.4, 0.9, z + 0.2, 0, false);
      K.cyl(0.06, 0.06, 4, 0x6e5138, s * 5.4, 1.3, z - 1, 6, false);
    }
    K.cyl(0.14, 0.18, 4.8, 0x222222, 2.2, 0.4, -34, 6, false);
    K.sphere(0.35, 0xffe08a, 2.2, 5.2, -34, 8);
    K.plaque('رصيف الصيادين القديم', 'Old fishermen pier', 5, 8);
  }
};

const KEYS = new Set(Object.keys(BUILD));

export function buildLandmark(THREE, type) {
  if (!KEYS.has(type)) {
    const root = buildLegacy(THREE, type);
    if (type === 'gaza_port' && root.children.length) {
      const K = makeKit(THREE);
      K.plaque('ميناء غزة', 'Gaza fishing port', -10, 8);
      K.finish(root);
    }
    return root;
  }
  const root = new THREE.Group();
  const K = makeKit(THREE);
  BUILD[type](K);
  K.finish(root);
  return root;
}

/* ---------- legacy hand-built lowpoly (gaza_port) ---------- */
// hand-built low-poly versions of the places. +z faces the visitor
function buildLegacy(THREE, type) {
  const root = new THREE.Group();
  const mats = new Map();
  const mat = (c) => mats.get(c) || mats.set(c, new THREE.MeshLambertMaterial({ color: c })).get(c);
  const add = (geo, color, x = 0, y = 0, z = 0, ry = 0) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    root.add(m);
    return m;
  };
  // y is always the bottom of the piece
  const box = (w, h, d, c, x = 0, y = 0, z = 0, ry = 0) => add(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, ry);
  const cyl = (top, bottom, h, c, x = 0, y = 0, z = 0, seg = 12) => add(new THREE.CylinderGeometry(top, bottom, h, seg), c, x, y + h / 2, z);
  const roof = (w, h, d, c, x, y, z) => {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    return add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), c, x, y, z - d / 2);
  };
  const hip = (w, h, d, c, x, y, z) => {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, h, 4).rotateY(Math.PI / 4).scale(w, 1, d);
    return add(g, c, x, y + h / 2, z);
  };
  const arch = (w, h, c, x, y, z, ry = 0) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, h - w / 2);
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    s.lineTo(-w / 2, 0);
    return add(new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false, curveSegments: 8 }), c, x, y, z, ry);
  };
  const lathe = (pts, c, x, y, z, seg = 16) => add(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), c, x, y, z);
  const onion = (r, c, x, y, z) => {
    lathe([[0.8, 0], [1.05, 0.35], [1, 0.7], [0.7, 1.05], [0.3, 1.35], [0.06, 1.7], [0, 1.75]].map(([a, b]) => [a * r, b * r]), c, x, y, z);
    cyl(0.06 * r, 0.06 * r, r * 0.7, 0xd9b23c, x, y + r * 1.7, z, 6);
    add(new THREE.SphereGeometry(r * 0.13, 8, 6), 0xd9b23c, x, y + r * 2.4, z);
  };
  const crenels = (w, d, c, y) => {
    for (let x = -w / 2 + 1; x <= w / 2; x += 3.4) for (const z of [-d / 2, d / 2]) box(1.6, 1.8, 1.2, c, x, y, z);
    for (let z = -d / 2 + 2; z <= d / 2 - 1; z += 3.4) for (const x of [-w / 2, w / 2]) box(1.2, 1.8, 1.6, c, x, y, z);
  };

  const build = {
    omari_mosque() {
      const stone = 0xd9b98a, dark = 0x5b4632, cap = 0xb89466;
      for (const x of [-9, 0, 9]) {
        box(9, x ? 8 : 11, 26, stone, x, 0, -3);
        roof(9.6, x ? 2.6 : 3.6, 26.6, cap, x, x ? 8 : 11, -3);
        arch(3.4, x ? 5 : 6.4, dark, x, 0, 9.8);
      }
      add(new THREE.TorusGeometry(1.5, 0.3, 8, 20), cap, 0, 9, 10.1);
      // courtyard wall with an arcade
      for (let x = -16; x <= 16; x += 4) { box(1.1, 4.6, 1.1, stone, x, 0, 19); if (x < 16) add(new THREE.TorusGeometry(1.45, 0.45, 6, 12, Math.PI), stone, x + 2, 4.2, 19); }
      box(33.2, 0.9, 1.3, cap, 0, 6, 19);
      // the octagonal minaret
      box(7, 12, 7, stone, 17, 0, -10);
      cyl(3, 3.2, 16, stone, 17, 12, -10, 8);
      cyl(4, 3.2, 1.2, cap, 17, 28, -10, 8);
      cyl(2.3, 2.4, 9, stone, 17, 29, -10, 8);
      cyl(3.1, 2.4, 1, cap, 17, 38, -10, 8);
      cyl(1.6, 1.7, 5, stone, 17, 39, -10, 8);
      onion(1.9, 0x6c7a5a, 17, 44, -10);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; arch(0.9, 2.6, dark, 17 + Math.sin(a) * 2.95, 22, -10 + Math.cos(a) * 2.95, a); }
    },
    sayyid_hashim() {
      const cream = 0xe9dcc0, ochre = 0xc9a86b, dark = 0x3a2c20, cap = 0xb89466;
      // courses of cream and ochre stone, the old city way
      for (let i = 0; i < 6; i++) box(24, 1.7, 22, i % 2 ? ochre : cream, 0, i * 1.7, 0);
      box(25, 0.8, 23, cap, 0, 10.2, 0);
      cyl(5.6, 6, 4.4, cream, -2, 11, -1, 16);
      lathe([[5.8, 0], [5.4, 1.6], [4.2, 3.2], [2.2, 4.4], [0.4, 4.9], [0, 5]], 0xf1eee6, -2, 15.4, -1, 20);
      for (const x of [6.5, 9.5]) { cyl(1.8, 2, 2, cream, x, 11, -5, 10); lathe([[1.9, 0], [1.5, 0.8], [0.6, 1.5], [0, 1.7]], 0xf1eee6, x, 13, -5, 12); }
      for (let x = -9; x <= 9; x += 4.5) { arch(1.6, 3.6, dark, x, 1.6, 11.1); arch(1.3, 2.8, dark, x, 6.4, 11.1); }
      arch(4.4, 6.6, dark, 0, 0, 11.2);
      box(7, 0.7, 2.6, cap, 0, 7, 12.2);
      // the minaret: a square stone shaft, an octagonal stage, a balcony and a cap
      box(5, 17, 5, cream, 15, 0, 7);
      for (let i = 0; i < 8; i++) box(5.2, 0.5, 5.2, ochre, 15, 1.2 + i * 2, 7);
      box(5.8, 0.8, 5.8, cap, 15, 17, 7);
      cyl(2.3, 2.5, 7, cream, 15, 17.8, 7, 8);
      cyl(3.2, 2.7, 0.8, cap, 15, 24.8, 7, 8);
      cyl(1.7, 1.8, 4, cream, 15, 25.6, 7, 8);
      onion(1.5, 0x6c7a5a, 15, 29.6, 7);
      // a small courtyard wall
      box(24, 3, 0.8, cream, 0, 0, 16);
      for (let x = -11; x <= 11; x += 3.5) box(1.4, 0.8, 1.1, cap, x, 3, 16);
    },
    katib_mosque() {
      const cream = 0xe6d9bb, dark = 0x3a2c20, cap = 0xb89466;
      box(20, 8, 16, cream, 0, 0, 0);
      box(21, 0.7, 17, cap, 0, 8, 0);
      for (const x of [-5.5, 0, 5.5]) { cyl(2.6, 2.8, 1.6, cream, x, 8.7, -1, 12); lathe([[2.7, 0], [2.2, 1], [1.1, 1.9], [0, 2.2]], 0xf1eee6, x, 10.3, -1, 14); }
      for (let x = -7; x <= 7; x += 3.5) { arch(1.5, 3.2, dark, x, 1.8, 8.1); arch(1.2, 2.4, dark, x, 5.2, 8.1); }
      for (const x of [-3, 0, 3]) arch(2.2, 3.4, dark, x, 0, 8.7);
      box(10, 0.5, 2, cap, 0, 4, 9.2);
      cyl(1.2, 1.5, 15, cream, 12, 0, -3, 12);
      cyl(1.9, 1.6, 0.7, cap, 12, 15, -3, 12);
      cyl(1, 1.1, 4.5, cream, 12, 15.7, -3, 12);
      add(new THREE.ConeGeometry(1.4, 2.8, 12), 0x6c7a5a, 12, 20.2 + 1.4, -3);
    },
    gaza_port() {
      const rock = 0x8f877b, deck = 0xc7bba6;
      box(70, 1.2, 8, deck, 0, 0, 1);
      for (const x of [-32, 32]) box(5, 1.1, 46, deck, x, 0, -24);
      for (let i = 0; i < 70; i++) {
        const side = i % 2 ? 1 : -1, t = Math.floor(i / 2) / 34;
        add(new THREE.DodecahedronGeometry(2.2 + (i % 3) * 0.6), rock, side * (36 - t * t * 8), 0.3, -2 - t * 48, i);
      }
      const hull = [0x1f6fb2, 0xc0392b, 0xf2efe6, 0x2f9e78, 0xe0a526];
      for (let i = 0; i < 12; i++) {
        const start=root.children.length;
        const x = -24 + (i % 6) * 9.6 + (i > 5 ? 3 : 0), z = -11 - (i > 5 ? 17 : 0) - (i % 3) * 1.6, c = hull[i % hull.length];
        const s = new THREE.Shape([[-1.5, -3], [1.5, -3], [1.6, 1.4], [0, 4.2], [-1.6, 1.4]].map(([a, b]) => new THREE.Vector2(a, b)));
        add(new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false }).rotateX(Math.PI / 2), c, x, 1.3, z, (i % 5) * 0.14 - 0.3);
        box(1.8, 1.2, 2, 0xf2efe6, x, 1.3, z - 0.8);
        cyl(0.09, 0.09, 4.5, 0x6e5138, x, 1.3, z + 1, 6);
        box(1.86,.52,1.5,0x345768,x,1.79,z-.62);
        box(2.12,.15,2.25,c,x,2.5,z-.8);
        const boat=new THREE.Group();
        boat.name='moored';
        boat.position.set(x,0,z);
        for(const m of root.children.slice(start)){m.position.sub(boat.position);boat.add(m);}
        root.add(boat);
      }
      cyl(1.6, 2.2, 14, 0xf2efe6, 30, 1, -47);
      cyl(1.9, 1.9, 2.4, 0xc0392b, 30, 8, -47);
      cyl(2.2, 2.2, 0.5, 0x3a3d42, 30, 15, -47);
      cyl(1.1, 1.1, 2, 0xffe08a, 30, 15.5, -47);
      add(new THREE.ConeGeometry(1.8, 1.8, 12), 0xc0392b, 30, 18.4, -47);
    },
  };
  build[type]?.();
  return root;
}
