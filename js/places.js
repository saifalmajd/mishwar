export const PLACE_TYPES = ['sayyid_hashim','katib_mosque','fish_market','garden_gate'];

const SEEDS = {
  sayyid_hashim: 0x12345678,
  katib_mosque: 0x87654321,
  fish_market: 0x2468ACE0,
  garden_gate: 0x13579BDF
};

function createRNG(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mat(THREE, hex, roughness = 0.8, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness, metalness, flatShading: true });
}

function add(THREE, group, geo, material, o = {}) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  mesh.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function mtx(THREE, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  return m;
}

export function buildPlace(THREE, type) {
  const group = new THREE.Group();
  const rng = createRNG(SEEDS[type] || 0);

  if (type === 'sayyid_hashim') {
    const cream = mat(THREE, 0xe8e0d0);
    const ochre = mat(THREE, 0xc9a86b);
    const white = mat(THREE, 0xf5f5f5);
    const dark = mat(THREE, 0x1b2a33);
    const stone = mat(THREE, 0xa89b8c);
    const iron = mat(THREE, 0x555555);
    const box = new THREE.BoxGeometry(1, 1, 1);

    const bh = 3.5;
    for (let i = 0; i < 4; i++) {
      add(THREE, group, box, i % 2 === 0 ? cream : ochre, { x: 0, y: bh * (i + 0.5), z: 0, sx: 22, sy: bh, sz: 28 });
    }
    add(THREE, group, box, ochre, { x: 0, y: 14.4, z: 0, sx: 24, sy: 0.8, sz: 30 });

    add(THREE, group, box, dark, { x: 0, y: 3.5, z: 14.05, sx: 4, sy: 7, sz: 1.1 });
    add(THREE, group, box, stone, { x: 0, y: 9.5, z: 15.0, sx: 6, sy: 1.2, sz: 2.2 });

    const ws = new THREE.Shape();
    ws.moveTo(-0.7, -1.6);
    ws.lineTo(0.7, -1.6);
    ws.lineTo(0.7, 0.6);
    ws.lineTo(0, 1.6);
    ws.lineTo(-0.7, 0.6);
    ws.closePath();
    const wgeo = new THREE.ExtrudeGeometry(ws, { depth: 0.6, bevelEnabled: false });

    const lower = new THREE.InstancedMesh(wgeo, dark, 3);
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);
    [-7, 0, 7].forEach((x, i) => lower.setMatrixAt(i, mtx(THREE, x, 2.6, 13.9)));
    lower.instanceMatrix.needsUpdate = true;

    const upper = new THREE.InstancedMesh(wgeo, dark, 3);
    upper.castShadow = true;
    upper.receiveShadow = true;
    group.add(upper);
    [-7, 0, 7].forEach((x, i) => upper.setMatrixAt(i, mtx(THREE, x, 7.6, 13.9)));
    upper.instanceMatrix.needsUpdate = true;

    const drumGeo = new THREE.CylinderGeometry(4, 4, 2, 16);
    const domeGeo = new THREE.SphereGeometry(4, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    add(THREE, group, drumGeo, cream, { x: 0, y: 15, z: 0 });
    add(THREE, group, domeGeo, white, { x: 0, y: 16, z: 0, sy: 0.45 });

    for (const sx of [-6, 6]) {
      add(THREE, group, drumGeo, cream, { x: sx, y: 14.75, z: -2, sx: 0.5, sy: 1, sz: 0.5 });
      add(THREE, group, domeGeo, white, { x: sx, y: 15.55, z: -2, sx: 0.5, sy: 0.45, sz: 0.5 });
    }

    add(THREE, group, box, stone, { x: 8.5, y: 5, z: 8.5, sx: 2.5, sy: 10, sz: 2.5 });
    add(THREE, group, new THREE.CylinderGeometry(1.2, 1.2, 5, 8), stone, { x: 8.5, y: 12.5, z: 8.5 });
    add(THREE, group, new THREE.CylinderGeometry(1.35, 1.35, 0.4, 8), iron, { x: 8.5, y: 15.2, z: 8.5 });
    add(THREE, group, new THREE.CylinderGeometry(0.6, 0, 2, 8), stone, { x: 8.5, y: 16.5, z: 8.5 });

    add(THREE, group, box, cream, { x: 0, y: 1.5, z: -14, sx: 20, sy: 3, sz: 1 });
    add(THREE, group, box, cream, { x: -10, y: 1.5, z: -10, sx: 1, sy: 3, sz: 8 });
    add(THREE, group, box, cream, { x: 10, y: 1.5, z: -10, sx: 1, sy: 3, sz: 8 });

    const colGeo = new THREE.CylinderGeometry(0.4, 0.4, 3, 12);
    const cols = new THREE.InstancedMesh(colGeo, stone, 5);
    cols.castShadow = true;
    cols.receiveShadow = true;
    group.add(cols);
    for (let i = 0; i < 5; i++) cols.setMatrixAt(i, mtx(THREE, -9.5, 1.5, -13 + i * 1.5));
    cols.instanceMatrix.needsUpdate = true;
    add(THREE, group, box, stone, { x: -9.5, y: 3.2, z: -10, sx: 0.4, sy: 0.6, sz: 8 });

    return group;
  }

  if (type === 'katib_mosque') {
    const cream = mat(THREE, 0xe8e0d0);
    const white = mat(THREE, 0xf5f5f5);
    const dark = mat(THREE, 0x1b2a33);
    const iron = mat(THREE, 0x555555);
    const stone = mat(THREE, 0xa89b8c);
    const box = new THREE.BoxGeometry(1, 1, 1);

    add(THREE, group, box, cream, { x: 0, y: 5, z: 0, sx: 18, sy: 10, sz: 20 });
    add(THREE, group, box, cream, { x: 0, y: 10.3, z: 0, sx: 20, sy: 0.6, sz: 22 });

    const drumGeo = new THREE.CylinderGeometry(1.5, 1.5, 1, 12);
    const domeGeo = new THREE.SphereGeometry(1.5, 12, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    for (const dx of [-6, 0, 6]) {
      add(THREE, group, drumGeo, white, { x: dx, y: 10.8, z: -4 });
      add(THREE, group, domeGeo, white, { x: dx, y: 11.5, z: -4, sy: 0.4 });
    }

    add(THREE, group, new THREE.CylinderGeometry(1, 1, 8, 16), cream, { x: 7, y: 4, z: 7 });
    add(THREE, group, new THREE.CylinderGeometry(1.1, 1.1, 0.3, 16), iron, { x: 7, y: 8.2, z: 7 });
    add(THREE, group, new THREE.CylinderGeometry(0.7, 0, 1.5, 16), stone, { x: 7, y: 9.2, z: 7 });

    const ws = new THREE.Shape();
    ws.moveTo(-0.6, -1.2);
    ws.lineTo(0.6, -1.2);
    ws.lineTo(0.6, 0.4);
    ws.lineTo(0, 1.2);
    ws.lineTo(-0.6, 0.4);
    ws.closePath();
    const wgeo = new THREE.ExtrudeGeometry(ws, { depth: 0.6, bevelEnabled: false });

    const lower = new THREE.InstancedMesh(wgeo, dark, 3);
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);
    [-6, 0, 6].forEach((x, i) => lower.setMatrixAt(i, mtx(THREE, x, 1.8, 9.95)));
    lower.instanceMatrix.needsUpdate = true;

    const upper = new THREE.InstancedMesh(wgeo, dark, 2);
    upper.castShadow = true;
    upper.receiveShadow = true;
    group.add(upper);
    [-4, 4].forEach((x, i) => upper.setMatrixAt(i, mtx(THREE, x, 5.0, 9.95)));
    upper.instanceMatrix.needsUpdate = true;

    const colGeo = new THREE.CylinderGeometry(0.35, 0.35, 4, 12);
    [-1.4, 0, 1.4].forEach(x => add(THREE, group, colGeo, cream, { x, y: 2, z: 10.4 }));
    add(THREE, group, box, cream, { x: 0, y: 4.2, z: 11.0, sx: 5, sy: 0.5, sz: 1.5 });

    return group;
  }

  if (type === 'fish_market') {
    const greyBlue = mat(THREE, 0x8fa3ad);
    const concrete = mat(THREE, 0xb9c0c0);
    const blueBox = mat(THREE, 0x3a6ea5);
    const whiteBox = mat(THREE, 0xe8eef2);
    const redAwning = mat(THREE, 0xc0392b);
    const iron = mat(THREE, 0x444444);
    const box = new THREE.BoxGeometry(1, 1, 1);

    add(THREE, group, box, greyBlue, { x: 0, y: 4.2, z: -1, sx: 32, sy: 0.8, sz: 14 });

    const ridgeGeo = new THREE.BoxGeometry(0.4, 0.3, 14);
    const ridges = new THREE.InstancedMesh(ridgeGeo, iron, 10);
    ridges.castShadow = true;
    ridges.receiveShadow = true;
    group.add(ridges);
    for (let i = 0; i < 10; i++) ridges.setMatrixAt(i, mtx(THREE, -14 + i * 3.2, 4.6, -1));
    ridges.instanceMatrix.needsUpdate = true;

    const postGeo = new THREE.CylinderGeometry(0.25, 0.25, 4, 12);
    const posts = new THREE.InstancedMesh(postGeo, iron, 16);
    posts.castShadow = true;
    posts.receiveShadow = true;
    group.add(posts);
    let p = 0;
    for (let i = 0; i < 8; i++) {
      const x = -12 + i * 3.2;
      posts.setMatrixAt(p++, mtx(THREE, x, 2, -8));
      posts.setMatrixAt(p++, mtx(THREE, x, 2, 6));
    }
    posts.instanceMatrix.needsUpdate = true;

    const counterTops = [
      [-8, 1, -5], [-4, 1, -5], [0, 1, -5], [4, 1, -5],
      [-8, 1, 3], [4, 1, 3]
    ];
    counterTops.forEach(([x, y, z]) => add(THREE, group, box, concrete, { x, y, z, sx: 4, sy: 0.8, sz: 1 }));

    const crateGeo = new THREE.BoxGeometry(0.6, 0.4, 0.5);
    const blueCrates = new THREE.InstancedMesh(crateGeo, blueBox, 8);
    blueCrates.castShadow = true;
    blueCrates.receiveShadow = true;
    group.add(blueCrates);
    const whiteCrates = new THREE.InstancedMesh(crateGeo, whiteBox, 8);
    whiteCrates.castShadow = true;
    whiteCrates.receiveShadow = true;
    group.add(whiteCrates);

    const spots = [];
    for (let i = 0; i < 16; i++) {
      const [cx, cy, cz] = counterTops[i % counterTops.length];
      spots.push([cx + (rng() - 0.5) * 2.5, cy + 0.4, cz + (rng() - 0.5) * 0.6]);
    }
    spots.forEach(([x, y, z], i) => {
      const m = mtx(THREE, x, y, z);
      if (i < 8) blueCrates.setMatrixAt(i, m);
      else whiteCrates.setMatrixAt(i - 8, m);
    });
    blueCrates.instanceMatrix.needsUpdate = true;
    whiteCrates.instanceMatrix.needsUpdate = true;

    [-6, 6].forEach(sx => {
      add(THREE, group, box, redAwning, { x: sx, y: 3.2, z: 6.5, sx: 2, sy: 0.4, sz: 2 });
      add(THREE, group, box, whiteBox, { x: sx, y: 3.4, z: 7.5, sx: 2, sy: 0.4, sz: 0.2 });
      [sx - 0.8, sx + 0.8].forEach(px => add(THREE, group, new THREE.CylinderGeometry(0.12, 0.12, 3, 8), iron, { x: px, y: 1.7, z: 6.5 }));
    });

    for (let i = 0; i < 3; i++) {
      add(THREE, group, box, whiteBox, { x: -10 + i * 5, y: 0.3, z: 4, sx: 1, sy: 0.6, sz: 0.8 });
    }

    return group;
  }

  if (type === 'garden_gate') {
    const stone = mat(THREE, 0xa89b8c);
    const lantern = mat(THREE, 0xffd166);
    const iron = mat(THREE, 0x444444);
    const trunkMat = mat(THREE, 0x7a5a3a);
    const frondMat = mat(THREE, 0x2d5a27);
    const box = new THREE.BoxGeometry(1, 1, 1);

    [-3, 3].forEach(px => {
      add(THREE, group, box, stone, { x: px, y: 1.5, z: 0, sx: 1, sy: 3, sz: 1 });
      add(THREE, group, box, lantern, { x: px, y: 3.25, z: 0, sx: 0.5, sy: 0.5, sz: 0.5 });
      add(THREE, group, new THREE.CylinderGeometry(0.3, 0, 0.4, 8), lantern, { x: px, y: 3.6, z: 0 });
    });

    const barGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8);
    const bars = new THREE.InstancedMesh(barGeo, iron, 10);
    bars.castShadow = true;
    bars.receiveShadow = true;
    group.add(bars);
    for (let i = 0; i < 10; i++) bars.setMatrixAt(i, mtx(THREE, -2.5 + i * (5 / 9), 1.25, 0.1));
    bars.instanceMatrix.needsUpdate = true;

    [0.4, 2.1].forEach(y => add(THREE, group, box, iron, { x: 0, y, z: 0.1, sx: 5, sy: 0.1, sz: 0.1 }));

    const wallGeo = new THREE.BoxGeometry(4, 1, 0.5);
    add(THREE, group, wallGeo, stone, { x: -5.5, y: 0.5, z: -1, ry: 0.25 });
    add(THREE, group, wallGeo, stone, { x: 5.5, y: 0.5, z: -1, ry: -0.25 });

    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.45, 3.5, 8);
    const frondGeo = new THREE.ConeGeometry(0.8, 1.2, 8);
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, 12);
    fronds.castShadow = true;
    fronds.receiveShadow = true;
    group.add(fronds);

    let fi = 0;
    [-6, 6].forEach(px => {
      add(THREE, group, trunkGeo, trunkMat, { x: px, y: 1.75, z: -4 });
      for (let j = 0; j < 6; j++) {
        const angle = j * (Math.PI / 3);
        const x = px + Math.cos(angle) * 0.6;
        const z = -4 + Math.sin(angle) * 0.6;
        const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 4.8, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + 0.3, angle, 0, 'YXZ')), new THREE.Vector3(1, 0.35, 1));
        fronds.setMatrixAt(fi++, m);
      }
    });
    fronds.instanceMatrix.needsUpdate = true;

    return group;
  }

  return group;
}
