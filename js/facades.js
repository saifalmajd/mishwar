// Gaza facade textures: 10 tiling wall sections, 8 m wide x 6.4 m high (two 3.2 m storeys).
// All drawing is in METRES (the canvas transform scales to pixels), flat fills only - no gradients.
export const FACADE_COUNT = 10;

const TW = 8, TH = 6.4, PX = 1024;
const PI = Math.PI;
const NAMES = [
  'cream_apartment', 'low_house', 'blue_block', 'old_stone', 'raw_frame',
  'big_block', 'peach_apartment', 'whitewash_blue_shutters', 'sand_stone_modern', 'grey_concrete'
];
const CURTAINS = ['#e8dfc8', '#d8c9a8', '#c9b79a', '#b7cbb0', '#e5d0c8', '#cfd8e0', '#a9835f', '#8a9db2', '#f0ece0'];
const SKIES = ['#8db6cf', '#7aa6c2', '#9cc0d4', '#85b0cc'];
const DEEPS = ['#3f627a', '#4b6f86', '#35566c', '#51768e'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- path builders (metre space) ----
const pRect = (x, y, w, h) => (c) => { c.beginPath(); c.rect(x, y, w, h); };
const pRound = (x, y, w, h) => (c) => {
  const r = w / 2;
  c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + r); c.arc(x + r, y + r, r, PI, 0); c.lineTo(x + w, y + h); c.closePath();
};
const pPointed = (x, y, w, h) => (c) => {
  const sy = y + 0.866 * w;
  c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, sy);
  c.arc(x + w, sy, w, PI, PI * 4 / 3); c.arc(x, sy, w, PI * 5 / 3, PI * 2);
  c.lineTo(x + w, y + h); c.closePath();
};

function newG(seed) {
  const rng = mulberry32(seed);
  const g = {};
  g.R = (a, b) => a + rng() * (b - a);
  g.RI = (a, b) => Math.floor(a + rng() * (b - a + 1));
  g.pick = (a) => a[Math.floor(rng() * a.length)];
  g.chance = (p) => rng() < p;
  const mk = () => {
    const cv = document.createElement('canvas');
    cv.width = PX; cv.height = PX;
    const x = cv.getContext('2d');
    x.setTransform(PX / TW, 0, 0, PX / TH, 0, 0);
    return [cv, x];
  };
  [g.mapCv, g.c] = mk();
  [g.emCv, g.e] = mk();
  g.e.fillStyle = '#000'; g.e.fillRect(0, 0, TW, TH);
  const c = g.c;
  const { R, pick } = g;

  // wrapped rectangle (tiles seamlessly)
  g.rect = (x, y, w, h, col, a) => {
    c.globalAlpha = a === undefined ? 1 : a; c.fillStyle = col;
    const xs = [0], ys = [0];
    if (x < 0) xs.push(TW); if (x + w > TW) xs.push(-TW);
    if (y < 0) ys.push(TH); if (y + h > TH) ys.push(-TH);
    for (const ox of xs) for (const oy of ys) c.fillRect(x + ox, y + oy, w, h);
    c.globalAlpha = 1;
  };
  g.poly = (pts, col, a) => {
    c.globalAlpha = a === undefined ? 1 : a; c.fillStyle = col;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); c.fill(); c.globalAlpha = 1;
  };
  g.fillPath = (pf, col, a) => { c.globalAlpha = a === undefined ? 1 : a; c.fillStyle = col; pf(c); c.fill(); c.globalAlpha = 1; };
  g.ell = (x, y, rx, ry, col, a, rot) => {
    c.globalAlpha = a === undefined ? 1 : a; c.fillStyle = col;
    c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, PI * 2); c.fill(); c.globalAlpha = 1;
  };
  g.line = (pts, col, lw, a) => {
    c.globalAlpha = a === undefined ? 1 : a; c.strokeStyle = col; c.lineWidth = lw;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke(); c.globalAlpha = 1;
  };
  g.speck = (n, cols, wr, hr, ar) => {
    for (let i = 0; i < n; i++)
      g.rect(R(0, TW), R(0, TH), R(wr[0], wr[1]), R(hr[0], hr[1]), pick(cols), R(ar[0], ar[1]));
  };

  // painted / rendered wall: base + patchy repaint tones
  g.base = (col, tones, npatch) => {
    g.rect(-0.1, -0.1, TW + 0.2, TH + 0.2, col);
    for (let i = 0; i < npatch; i++)
      g.rect(R(-1, TW), R(-1, TH), R(0.5, 2.6), R(0.4, 1.8), pick(tones), R(0.25, 0.55));
  };
  g.weather = (o) => {
    o = o || {};
    g.rect(-0.1, 5.8, TW + 0.2, 0.62, '#20190f', 0.16);
    g.rect(-0.1, 5.95, TW + 0.2, 0.47, '#20190f', 0.2);
    const sc = o.streakCols || ['#2a2218', '#000000', '#4a3a28', '#3a4a4a'];
    for (let i = 0; i < (o.streaks === undefined ? 55 : o.streaks); i++)
      { const sw = R(0.03, 0.2), sh = R(0.5, 2.8); g.ell(R(0, TW), R(0, TH - 1) + sh / 2, sw / 2, sh / 2, pick(sc), R(0.03, 0.08)); }
    const dc = o.dirtCols || ['#3a3024', '#2a251d', '#4a3b2a'];
    for (let i = 0; i < (o.dirt === undefined ? 320 : o.dirt); i++) {
      const h = R(0.04, 0.2);
      { const w = R(0.08, 0.5); g.ell(R(0, TW), TH - h - Math.pow(rng(), 2.4) * 1.3 + h / 2, w / 2, h * 0.7, pick(dc), R(0.05, 0.14)); }
    }
    for (let i = 0; i < (o.cracks === undefined ? 6 : o.cracks); i++) g.crack(R(0.3, 7.7), R(0.3, 5), R(0.4, 1.3));
    g.speck(o.grain === undefined ? 2600 : o.grain, ['#000000', '#ffffff', '#4a3a26', '#6b563c', '#2e2a22'], [0.008, 0.04], [0.008, 0.035], [0.04, 0.12]);
  };
  g.crack = (x, y, len) => {
    const pts = [[x, y]];
    let cx = x, cy = y;
    const n = g.RI(4, 8);
    for (let i = 0; i < n; i++) { cx += R(-0.08, 0.08); cy += len / n; pts.push([cx, cy]); }
    g.line(pts, '#2e261c', 0.009, 0.55);
  };

  // ---- openings ----
  // glass pane with flat reflection split, interior or curtains. pf = path builder.
  g.glass = (pf, x, y, w, h, o) => {
    o = o || {};
    c.save(); pf(c); c.clip();
    c.fillStyle = '#1b252b'; c.fillRect(x - 0.1, y - 0.1, w + 0.2, h + 0.2);
    const mode = o.mode || pick(['sky', 'sky', 'sky', 'dark']);
    if (mode === 'dark') {
      c.fillStyle = '#2c3b43'; c.fillRect(x, y, w, h * 0.16);
      c.fillStyle = pick(['#4a4034', '#3a4a42', '#52463a', '#5a3d36']);
      c.fillRect(x + w * R(0.08, 0.5), y + h * 0.6, w * R(0.25, 0.42), h * 0.4);
      c.globalAlpha = 0.22; c.fillStyle = pick(SKIES);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.45, y); c.lineTo(x, y + h * 0.5); c.closePath(); c.fill();
      c.globalAlpha = 1;
    } else {
      c.fillStyle = pick(SKIES); c.fillRect(x - 0.1, y - 0.1, w + 0.2, h + 0.2);
      c.fillStyle = pick(DEEPS);
      c.beginPath(); c.moveTo(x + w * R(0.25, 0.65), y + h + 0.1); c.lineTo(x + w + 0.1, y + h * R(0.15, 0.5));
      c.lineTo(x + w + 0.1, y + h + 0.1); c.closePath(); c.fill();
      c.globalAlpha = 0.5; c.fillStyle = '#e4eff4';
      const bx = x + w * R(0.1, 0.4);
      c.beginPath(); c.moveTo(bx, y); c.lineTo(bx + w * 0.16, y); c.lineTo(bx - w * 0.3, y + h); c.lineTo(bx - w * 0.46, y + h); c.closePath(); c.fill();
      c.globalAlpha = 1;
      c.fillStyle = '#4c6b7c'; // reflected skyline
      let sx = x;
      while (sx < x + w) { const bw = R(0.12, 0.3), bh = R(0.1, 0.35) * h; c.fillRect(sx, y + h - bh, bw, bh); sx += bw + R(0, 0.12); }
    }
    if (o.curtain) g.curtain(x, y, w, h, o.curtain);
    c.restore();
  };
  g.curtain = (x, y, w, h, cu) => {
    const drape = (x0, x1) => {
      c.fillStyle = cu.col; c.fillRect(x0, y, x1 - x0, h);
      for (let fx = x0 + 0.04; fx < x1 - 0.03; fx += 0.1) {
        c.globalAlpha = 0.14; c.fillStyle = '#000'; c.fillRect(fx, y, 0.028, h);
        c.globalAlpha = 0.2; c.fillStyle = '#fff'; c.fillRect(fx + 0.05, y, 0.016, h);
      }
      c.globalAlpha = 1;
    };
    if (cu.mode === 'closed') drape(x, x + w);
    else if (cu.mode === 'left') drape(x, x + w * cu.f);
    else if (cu.mode === 'right') drape(x + w * (1 - cu.f), x + w);
    else if (cu.mode === 'both') { drape(x, x + w * 0.3); drape(x + w * 0.7, x + w); }
    else if (cu.mode === 'blind') {
      const bh = h * cu.f; c.fillStyle = cu.col; c.fillRect(x, y, w, bh);
      c.fillStyle = '#000'; c.globalAlpha = 0.18;
      for (let sy = y + 0.04; sy < y + bh; sy += 0.07) c.fillRect(x, sy, w, 0.02);
      c.globalAlpha = 1; c.fillStyle = '#2d2d2d'; c.fillRect(x, y + bh - 0.03, w, 0.03);
    }
    c.fillStyle = '#2d2d2d'; c.fillRect(x, y, w, 0.03);
  };
  g.randCurtain = (pNone) => {
    if (rng() < (pNone === undefined ? 0.4 : pNone)) return null;
    const m = pick(['closed', 'left', 'right', 'both', 'blind', 'closed']);
    return { mode: m, f: R(0.3, 0.6), col: pick(CURTAINS) };
  };
  g.frameBox = (x, y, w, h, t, col) => {
    g.rect(x - t, y - t, w + 2 * t, h + 2 * t, col);
    g.rect(x - t, y - t, w + 2 * t, 0.014, '#ffffff', 0.4);
    g.rect(x - t, y + h + t - 0.016, w + 2 * t, 0.016, '#000000', 0.38);
    g.rect(x - t, y - t, 0.012, h + 2 * t, '#ffffff', 0.25);
    g.rect(x + w + t - 0.014, y - t, 0.014, h + 2 * t, '#000000', 0.28);
  };
  g.lit = (pf, p) => {
    if (rng() < (p === undefined ? 0.36 : p * 0.85)) {
      // each lit window has its own warmth and brightness; some are TV-blue, some cold white, some dim lamps behind curtains
      const k = rng();
      const col = k < 0.07 ? pick(['#3a62b8', '#4a72c8', '#2f528f', '#5a82d0']) : k < 0.16 ? pick(['#e8f0ff', '#cfe0ff']) : k < 0.3 ? pick(['#7a5a30', '#8a6a3a', '#6e4e2a']) : k < 0.5 ? pick(['#b88a46', '#c99a52', '#a67a3c']) : pick(['#ffcd78', '#ffd78c', '#ffc468', '#ffdda0', '#e8b060', '#f5c070']);
      g.e.fillStyle = col;
      pf(g.e); g.e.fill();
    }
  };
  // aluminium sliding window / door: frame, n panes overlapped sashes
  g.slide = (x, y, w, h, o) => {
    o = o || {};
    const t = o.t === undefined ? 0.05 : o.t, col = o.col || '#d9dbd6', n = o.panes || 2;
    g.frameBox(x, y, w, h, t, col);
    const pw = w / n;
    for (let i = 0; i < n; i++) {
      const px = x + i * pw, s = 0.045;
      const cur = (o.curtains === false) ? null : g.randCurtain(o.pNone);
      g.glass(pRect(px + s, y + s, pw - 2 * s, h - 2 * s), px + s, y + s, pw - 2 * s, h - 2 * s, { curtain: cur, mode: o.mode });
      if (i > 0) { g.rect(px - 0.025, y, 0.055, h, col); g.rect(px + 0.03, y, 0.012, h, '#000', 0.3); }
    }
    g.rect(x + w / 2 - 0.02, y + h * 0.5 - 0.1, 0.03, 0.2, '#333', 0.8);
    g.lit(pRect(x, y, w, h));
  };
  g.sill = (x, y, w, col, ext) => {
    ext = ext === undefined ? 0.08 : ext;
    g.rect(x - ext, y, w + 2 * ext, 0.075, col);
    g.rect(x - ext, y, w + 2 * ext, 0.014, '#ffffff', 0.45);
    g.rect(x - ext, y + 0.075, w + 2 * ext, 0.03, '#000000', 0.38);
    // damp stain below the sill
    for (let i = 0; i < 4; i++)
      g.rect(x + R(0.02, w - 0.1), y + 0.1, R(0.03, 0.12), R(0.2, 0.85), pick(['#2b2a24', '#33403c', '#000']), R(0.07, 0.15));
  };
  g.lintel = (x, y, w, col, hgt) => {
    hgt = hgt || 0.14;
    g.rect(x - 0.12, y - hgt, w + 0.24, hgt, col);
    g.rect(x - 0.12, y - hgt, w + 0.24, 0.014, '#fff', 0.4);
    g.rect(x - 0.12, y - 0.025, w + 0.24, 0.025, '#000', 0.35);
  };
  g.slab = (y, h, col, ext) => { // floor slab band across the full tile
    g.rect(-0.1, y, TW + 0.2, h, col);
    g.rect(-0.1, y, TW + 0.2, 0.016, '#ffffff', 0.4);
    g.rect(-0.1, y + h - 0.02, TW + 0.2, 0.02, '#000000', 0.3);
    g.rect(-0.1, y + h, TW + 0.2, 0.06, '#000000', 0.2);
    g.rect(-0.1, y + h + 0.06, TW + 0.2, 0.05, '#000000', 0.1);
  };
  g.pipe = (x, y0, y1, col, wd) => {
    wd = wd || 0.1;
    g.rect(x, y0, wd, y1 - y0, col);
    g.rect(x + wd * 0.2, y0, wd * 0.18, y1 - y0, '#fff', 0.4);
    g.rect(x + wd * 0.78, y0, wd * 0.22, y1 - y0, '#000', 0.28);
    for (let yy = y0 + 0.5; yy < y1 - 0.1; yy += 1.1) { g.rect(x - 0.02, yy, wd + 0.04, 0.045, col); g.rect(x - 0.02, yy + 0.045, wd + 0.04, 0.015, '#000', 0.35); }
  };
  g.ac = (x, y) => {
    g.rect(x, y, 0.74, 0.5, '#e4e4de');
    g.rect(x, y, 0.74, 0.05, '#ffffff', 0.7);
    g.rect(x, y + 0.45, 0.74, 0.05, '#000000', 0.25);
    g.rect(x + 0.05, y + 0.07, 0.4, 0.36, '#6c706a');
    for (let i = 0; i < 6; i++) g.rect(x + 0.05, y + 0.1 + i * 0.055, 0.4, 0.022, '#cfd1ca');
    g.rect(x + 0.52, y + 0.1, 0.16, 0.2, '#b7b9b2');
    g.rect(x + 0.56, y + 0.36, 0.05, 0.04, '#57d46a', 0.8);
    g.rect(x + 0.04, y + 0.5, 0.06, 0.08, '#444'); g.rect(x + 0.64, y + 0.5, 0.06, 0.08, '#444');
    g.rect(x + 0.3, y + 0.6, 0.05, R(0.5, 1.2), '#1a1a1a', 0.13);
    g.rect(x + 0.74, y + 0.18, 0.12, 0.03, '#d0d0c8');
  };
  g.dish = (x, y) => {
    g.rect(x - 0.025, y + 0.1, 0.05, 0.4, '#5d605a');
    g.ell(x, y, 0.3, 0.2, '#cfd1c8', 1, -0.5);
    g.ell(x + 0.03, y - 0.015, 0.22, 0.14, '#a6a89e', 1, -0.5);
    g.line([[x - 0.02, y + 0.05], [x + 0.18, y - 0.14]], '#444', 0.02);
    g.ell(x + 0.19, y - 0.15, 0.035, 0.03, '#333');
  };
  g.meter = (x, y) => {
    g.rect(x, y, 0.34, 0.44, '#9c9e98');
    g.rect(x + 0.04, y + 0.05, 0.26, 0.2, '#242a2a');
    g.rect(x + 0.07, y + 0.08, 0.2, 0.06, '#9fc6a0', 0.6);
    g.rect(x + 0.04, y + 0.3, 0.26, 0.08, '#d8d8cc');
    g.rect(x, y, 0.34, 0.015, '#fff', 0.4);
    g.rect(x + 0.15, y - 0.5, 0.025, 0.5, '#2a2a2a');
  };
  g.laundry = (x, y, w) => {
    g.line([[x, y], [x + w / 2, y + 0.05], [x + w, y]], '#222', 0.012, 0.85);
    const cols = ['#e8e4da', '#7d9db8', '#c25a4a', '#e5ddc8', '#6fa8a0', '#d9c26a', '#c9758c', '#3f5f8a'];
    let lx = x + 0.1;
    while (lx < x + w - 0.45) {
      const wd = R(0.28, 0.5), hg = R(0.3, 0.65), col = pick(cols);
      g.rect(lx, y + 0.02, wd, hg, col);
      g.rect(lx, y + 0.02 + hg - 0.04, wd, 0.04, '#000', 0.16);
      if (rng() < 0.5) { g.rect(lx - 0.1, y + 0.02, 0.1, 0.2, col); g.rect(lx + wd, y + 0.02, 0.1, 0.2, col); }
      g.rect(lx + 0.04, y - 0.01, 0.03, 0.06, '#c04a3a'); g.rect(lx + wd - 0.07, y - 0.01, 0.03, 0.06, '#e8d060');
      lx += wd + R(0.1, 0.24);
    }
  };
  g.pot = (x, y, flower) => { // y = bottom of pot
    g.poly([[x, y - 0.2], [x + 0.28, y - 0.2], [x + 0.23, y], [x + 0.05, y]], '#a45e40');
    g.rect(x - 0.01, y - 0.23, 0.3, 0.05, '#8c4c34');
    g.rect(x + 0.02, y - 0.2, 0.04, 0.2, '#fff', 0.15);
    const greens = ['#4a7a42', '#5d8f4e', '#3c6b38', '#6a9a50'];
    for (let i = 0; i < 7; i++) g.ell(x + 0.04 + i * 0.037, y - 0.3 - R(0, 0.14), R(0.04, 0.075), R(0.05, 0.09), pick(greens));
    if (flower) for (let i = 0; i < 4; i++) g.ell(x + R(0.04, 0.24), y - R(0.3, 0.46), 0.032, 0.036, flower);
  };
  g.shutter = (x, y, w, h, col, slat) => {
    g.rect(x, y, w, h, col);
    g.rect(x, y, 0.045, h, '#000', 0.22); g.rect(x + w - 0.045, y, 0.045, h, '#000', 0.22);
    g.rect(x, y, w, 0.045, '#000', 0.2); g.rect(x, y + h - 0.045, w, 0.045, '#000', 0.25);
    for (let sy = y + 0.1; sy < y + h - 0.1; sy += 0.075) {
      g.rect(x + 0.05, sy, w - 0.1, 0.022, '#000', 0.38);
      g.rect(x + 0.05, sy + 0.024, w - 0.1, 0.012, '#fff', 0.2);
    }
    g.rect(x, y, w, 0.014, '#fff', 0.3);
    if (slat) { g.rect(x + w - 0.1, y + h * 0.5 - 0.06, 0.04, 0.12, '#222'); }
  };
  g.grill = (x, y, w, h, col, step) => { // security grill: flat bars + diamonds
    step = step || 0.14;
    g.rect(x, y, w, 0.03, col); g.rect(x, y + h - 0.03, w, 0.03, col);
    g.rect(x, y, 0.03, h, col); g.rect(x + w - 0.03, y, 0.03, h, col);
    for (let gx = x + step; gx < x + w - 0.02; gx += step) { g.rect(gx, y, 0.022, h, col); g.rect(gx + 0.015, y, 0.008, h, '#000', 0.35); }
    for (let gy = y + h * 0.33; gy < y + h - 0.1; gy += h * 0.34) g.rect(x, gy, w, 0.025, col);
  };
  g.railing = (x, y, w, h, col, bar) => { // metal railing: top rail, bars, bottom rail
    bar = bar || 0.11;
    g.rect(x, y, w, 0.045, col); g.rect(x, y, w, 0.012, '#fff', 0.4);
    g.rect(x, y + h - 0.04, w, 0.04, col);
    for (let bx = x + 0.03; bx < x + w - 0.02; bx += bar) { g.rect(bx, y + 0.04, 0.025, h - 0.08, col); g.rect(bx + 0.017, y + 0.04, 0.008, h - 0.08, '#000', 0.3); }
  };
  g.wire = (y) => { // sagging cable that tiles (same y at both edges)
    c.strokeStyle = '#1f1f1f'; c.globalAlpha = 0.55; c.lineWidth = 0.009;
    c.beginPath(); c.moveTo(-0.1, y); c.quadraticCurveTo(TW / 2, y + R(0.2, 0.45), TW + 0.1, y); c.stroke(); c.globalAlpha = 1;
  };
  g.finish = (o) => g.weather(o);
  return g;
}

// ashlar courses of random-length blocks that tile in X. cols(rowIdx) -> palette
function ashlar(g, rowH, rows, cols, wmin, wmax, mortar) {
  const { R, pick } = g;
  g.rect(-0.1, -0.1, TW + 0.2, TH + 0.2, mortar);
  for (let r = 0; r < rows; r++) {
    const y = r * rowH, pal = cols(r);
    let x = r % 2 ? -R(0.2, 0.5) : 0;
    while (x < TW) {
      let w = R(wmin, wmax);
      if (TW - x - w < wmin * 0.6) w = TW - x + 0.4;
      const col = pick(pal);
      g.rect(x + 0.015, y + 0.015, w - 0.03, rowH - 0.03, col);
      g.rect(x + 0.015, y + 0.015, w - 0.03, 0.022, '#fff', 0.28);
      g.rect(x + 0.015, y + rowH - 0.05, w - 0.03, 0.035, '#000', 0.14);
      if (rng2(g) < 0.18) g.rect(x + R(0.05, w - 0.2), y + R(0.03, rowH - 0.1), R(0.06, 0.22), R(0.03, 0.08), pick(['#000', '#fff', '#6b563c']), R(0.06, 0.14));
      x += w;
    }
  }
}
function rng2(g) { return g.R(0, 1); }

function pointedSurround(g, x, y, w, h, t, light, dark) {
  // stone ring around a pointed arch window (x,y,w,h = opening), thickness t, with alternating voussoirs
  const c = g.c, sy = y + 0.866 * w;
  g.fillPath(pPointed(x - t, y - t * 1.1, w + 2 * t, h + t * 1.1), light);
  // jamb stones alternate
  for (let yy = sy, i = 0; yy < y + h; yy += 0.42, i++) {
    const hh = Math.min(0.42, y + h - yy);
    g.rect(x - t, yy, t, hh - 0.012, i % 2 ? dark : light);
    g.rect(x + w, yy, t, hh - 0.012, i % 2 ? dark : light);
    g.rect(x - t, yy + hh - 0.014, t, 0.014, '#000', 0.4); g.rect(x + w, yy + hh - 0.014, t, 0.014, '#000', 0.4);
  }
  // voussoirs on both arcs
  for (const side of [0, 1]) {
    const cx = side === 0 ? x + w : x, a0 = side === 0 ? PI : PI * 5 / 3, a1 = side === 0 ? PI * 4 / 3 : PI * 2;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const aa = a0 + (a1 - a0) * i / n, ab = a0 + (a1 - a0) * (i + 1) / n;
      const r1 = w - 0.01, r2 = w + t;
      g.poly([[cx + r1 * Math.cos(aa), sy + r1 * Math.sin(aa)], [cx + r2 * Math.cos(aa), sy + r2 * Math.sin(aa)],
        [cx + r2 * Math.cos(ab), sy + r2 * Math.sin(ab)], [cx + r1 * Math.cos(ab), sy + r1 * Math.sin(ab)]], (i + side) % 2 ? dark : light);
      g.line([[cx + r1 * Math.cos(aa), sy + r1 * Math.sin(aa)], [cx + r2 * Math.cos(aa), sy + r2 * Math.sin(aa)]], '#3a2c1a', 0.012, 0.6);
    }
  }
  // keystone
  g.poly([[x + w / 2 - 0.06, y - 0.002], [x + w / 2 + 0.06, y - 0.002], [x + w / 2 + 0.09, y - t * 1.1], [x + w / 2 - 0.09, y - t * 1.1]], dark);
  // drop shadow inside the reveal
  g.fillPath(pPointed(x, y, w, h), '#241a12');
}

// ============================================================ STYLES

function style0(g) { // cream_apartment : cream block, concrete frame, enclosed balconies
  const { R, pick, chance } = g;
  g.base('#e3d3a8', ['#e9dab3', '#d9c89b', '#e0cfa4', '#ece0c0', '#d4c293'], 46);
  g.rect(0, 5.8, TW, 0.6, '#9a875e', 0.22);
  // columns
  for (const cx of [0, 4]) {
    g.rect(cx - 0.2, -0.1, 0.4, TH + 0.2, '#a9a79f');
    g.rect(cx - 0.2, -0.1, 0.014, TH + 0.2, '#fff', 0.35); g.rect(cx + 0.19, -0.1, 0.02, TH + 0.2, '#000', 0.3);
    for (let i = 0; i < 6; i++) g.rect(cx - 0.15 + R(0, 0.25), R(0, TH), 0.04, 0.04, '#4d4b45', 0.6);
  }
  const bays = [2, 6];
  for (const f of [3.2, 6.4]) {
    for (let b = 0; b < 2; b++) {
      const cx = bays[b];
      const open = (f < 4 && b === 0) || (f > 4 && b === 1 && chance(0.7));
      const bw = 1.15;
      // projecting slab with shadow
      g.rect(cx - bw - 0.25, f - 0.14, 2 * bw + 0.5, 0.2, '#b8b6ad');
      g.rect(cx - bw - 0.25, f - 0.14, 2 * bw + 0.5, 0.016, '#fff', 0.5);
      g.rect(cx - bw - 0.25, f + 0.06, 2 * bw + 0.5, 0.07, '#000', 0.3);
      g.rect(cx - bw - 0.25, f + 0.13, 2 * bw + 0.5, 0.06, '#000', 0.14);
      if (open) {
        // open balcony: dark door behind, railing, laundry
        g.frameBox(cx - 0.5, f - 2.4, 1.0, 2.2, 0.05, '#cfd0c8');
        g.glass(pRect(cx - 0.5, f - 2.4, 1.0, 2.2), cx - 0.5, f - 2.4, 1.0, 2.2, { mode: 'dark', curtain: g.randCurtain(0.4) });
        g.lit(pRect(cx - 0.5, f - 2.4, 1.0, 2.2));
        g.railing(cx - bw - 0.15, f - 1.15, 2 * bw + 0.3, 1.0, '#3d4a4c', 0.12);
        if (chance(0.6)) g.laundry(cx - bw, f - 2.4, 2 * bw);
        g.pot(cx + 0.65, f - 0.14, '#d8506a');
      } else {
        const frame = pick(['#d8dad6', '#7b6a58', '#c3c6c2']);
        g.rect(cx - bw, f - 1.1, 2 * bw, 0.96, '#d2c294'); // solid parapet
        g.rect(cx - bw, f - 1.1, 2 * bw, 0.02, '#fff', 0.4);
        for (let k = 0; k < 4; k++) g.rect(cx - bw + 0.25 + k * 0.6, f - 1.1, 0.014, 0.96, '#000', 0.12);
        g.frameBox(cx - bw, f - 2.5, 2 * bw, 1.4, 0.06, frame);
        const pw = (2 * bw) / 3;
        for (let i = 0; i < 3; i++) {
          const px = cx - bw + i * pw;
          g.glass(pRect(px + 0.05, f - 2.45, pw - 0.1, 1.3), px + 0.05, f - 2.45, pw - 0.1, 1.3, { curtain: g.randCurtain(0.45) });
          if (i) { g.rect(px - 0.03, f - 2.5, 0.07, 1.4, frame); g.rect(px + 0.04, f - 2.5, 0.012, 1.4, '#000', 0.3); }
        }
        g.lit(pRect(cx - bw, f - 2.5, 2 * bw, 1.4));
        g.rect(cx - bw, f - 1.12, 2 * bw, 0.025, '#000', 0.3);
      }
      g.rect(cx - bw - 0.25, f - 2.62, 2 * bw + 0.5, 0.07, '#000', 0.12); // shadow of above slab
    }
    // small bathroom window between bays + AC
    g.frameBox(3.38, f - 2.0, 0.34, 0.5, 0.04, '#d8dad6');
    g.glass(pRect(3.38, f - 2.0, 0.34, 0.5), 3.38, f - 2.0, 0.34, 0.5, { mode: 'sky' });
    g.lit(pRect(3.38, f - 2.0, 0.34, 0.5), 0.2);
  }
  g.ac(7.1, 1.3); g.ac(3.05, 4.4);
  g.meter(0.5, 5.0); g.dish(7.5, 0.5);
  g.pipe(3.78, 0, TH, '#cfcfc6');
  g.slab(3.2 - 0.3, 0.1, '#bdb89d');
  g.wire(2.0);
  g.finish({});
}

function style1(g) { // low_house : white/yellow family house, shutters, iron balcony
  const { R, pick, chance } = g;
  g.base('#f3ecd0', ['#f7f1dc', '#ebe2c2', '#efe6c6', '#f1e8b8'], 42);
  g.rect(0, 5.7, TW, 0.7, '#8a7f60', 0.18);
  g.slab(-0.12, 0.24, '#d8cfb4'); g.slab(3.1, 0.2, '#d8cfb4');
  const shCol = ['#4c7a52', '#6b4a2e', '#3f6b8c'];
  function shuttered(cx, f, scol, balcony) {
    const w = 1.0, h = 1.5, y = f - 2.35;
    const sw = 0.52;
    g.lintel(cx - w / 2, y, w, '#d4cbb0', 0.16);
    g.shutter(cx - w / 2 - sw - 0.05, y - 0.02, sw, h + 0.04, scol, true);
    g.shutter(cx + w / 2 + 0.05, y - 0.02, sw, h + 0.04, scol, true);
    g.frameBox(cx - w / 2, y, w, h, 0.07, '#f4f2ea');
    g.rect(cx - w / 2, y, w, h, '#fff');
    for (const sx of [cx - w / 2, cx]) {
      g.glass(pRect(sx + 0.03, y + 0.03, w / 2 - 0.06, h - 0.06), sx + 0.03, y + 0.03, w / 2 - 0.06, h - 0.06, { curtain: g.randCurtain(0.5) });
    }
    g.rect(cx - 0.02, y, 0.04, h, '#f4f2ea'); g.rect(cx - w / 2, y + h * 0.4, w, 0.04, '#f4f2ea');
    g.lit(pRect(cx - w / 2, y, w, h));
    g.sill(cx - w / 2, y + h + 0.07, w, '#e0d8c0', 0.14);
    if (balcony === 'grill') g.grill(cx - w / 2 - 0.03, y - 0.03, w + 0.06, h + 0.06, '#f4f4f0', 0.16);
  }
  shuttered(1.5, 3.2, '#4c7a52', 'grill');
  shuttered(6.5, 3.2, '#6b4a2e', 'grill');
  shuttered(1.5, 6.4, '#6b4a2e', 'grill');
  shuttered(6.5, 6.4, '#3f6b8c', null);
  // upper balcony door + iron balcony (centre)
  { const cx = 4.0, f = 3.2;
    g.frameBox(cx - 0.45, f - 2.45, 0.9, 2.25, 0.06, '#3c5a44');
    g.glass(pRect(cx - 0.45, f - 2.45, 0.9, 2.25), cx - 0.45, f - 2.45, 0.9, 2.25, { curtain: g.randCurtain(0.3) });
    g.rect(cx - 0.02, f - 2.45, 0.04, 2.25, '#3c5a44');
    g.lit(pRect(cx - 0.45, f - 2.45, 0.9, 2.25), 0.5);
    g.rect(cx - 0.8, f - 0.12, 1.6, 0.2, '#cfc6aa'); g.rect(cx - 0.8, f + 0.08, 1.6, 0.07, '#000', 0.3);
    g.rect(cx - 0.8, f - 0.12, 1.6, 0.015, '#fff', 0.5);
    for (let bx = cx - 0.75; bx < cx + 0.78; bx += 0.1) g.rect(bx, f - 1.0, 0.022, 0.88, '#262c2e');
    g.rect(cx - 0.8, f - 1.02, 1.6, 0.045, '#262c2e'); g.rect(cx - 0.8, f - 0.34, 1.6, 0.03, '#262c2e');
    for (let bx = cx - 0.65; bx < cx + 0.7; bx += 0.2) { g.line([[bx, f - 0.35], [bx + 0.1, f - 0.7], [bx + 0.2, f - 0.35]], '#262c2e', 0.02); }
    g.pot(cx - 0.65, f - 1.02, '#e04f6a'); g.pot(cx + 0.38, f - 1.02, '#e8c34a');
    // lower door
    const f2 = 6.4;
    g.fillPath(pRect(cx - 0.55, f2 - 2.3, 1.1, 2.3), '#d4cbb0');
    g.rect(cx - 0.47, f2 - 2.22, 0.94, 2.22, '#5a3d28');
    for (let k = 0; k < 2; k++) { g.rect(cx - 0.4 + k * 0.45, f2 - 1.4, 0.38, 0.9, '#000', 0.2); g.rect(cx - 0.38 + k * 0.45, f2 - 1.38, 0.34, 0.86, '#6a4a32'); }
    g.rect(cx - 0.4, f2 - 2.15, 0.8, 0.5, '#2a3a40'); g.rect(cx - 0.4, f2 - 2.15, 0.35, 0.5, '#6f98b0');
    g.lit(pRect(cx - 0.4, f2 - 2.15, 0.8, 0.5), 0.25);
    g.rect(cx + 0.3, f2 - 1.1, 0.04, 0.12, '#d6b24a');
  }
  g.dish(7.4, 0.55); g.meter(7.35, 4.7); g.ac(2.6, 4.6);
  g.pipe(7.82, 0, TH, '#cfc9b4');
  g.wire(0.45);
  g.finish({ cracks: 9 });
}

function style2(g) { // blue_block : sky-blue mid-rise, white balcony slabs & railings
  const { R, pick, chance } = g;
  g.base('#8fc2d9', ['#9ccbdf', '#82b6d0', '#a6d2df', '#88bdd2'], 46);
  g.rect(0, 5.8, TW, 0.6, '#2b3a40', 0.2);
  for (const f of [3.2, 6.4]) {
    // doors/windows behind the balcony
    const slides = [[0.5, 1.7], [4.5, 1.7]];
    for (const [sx, sw] of slides) {
      g.slide(sx, f - 2.4, sw, 2.2, { panes: 2, col: pick(['#e8eae6', '#f3f3ee', '#9aa3a6']), t: 0.06 });
    }
    for (const sx of [2.9, 6.9]) {
      g.slide(sx, f - 1.9, 0.9, 1.1, { panes: 2, col: '#eef0ec', t: 0.05 });
      g.sill(sx, f - 0.72, 0.9, '#f0f0ea', 0.1);
    }
    // continuous balcony: slab + railing
    g.rect(-0.1, f - 0.13, TW + 0.2, 0.22, '#f4f4ee');
    g.rect(-0.1, f - 0.13, TW + 0.2, 0.016, '#fff', 0.6);
    g.rect(-0.1, f + 0.09, TW + 0.2, 0.08, '#000', 0.3); g.rect(-0.1, f + 0.17, TW + 0.2, 0.06, '#000', 0.14);
    g.railing(-0.1, f - 1.15, TW + 0.2, 1.02, '#f1f1ec', 0.115);
    g.rect(-0.1, f - 1.15, TW + 0.2, 0.05, '#fff'); g.rect(-0.1, f - 1.1, TW + 0.2, 0.015, '#000', 0.25);
    // privacy panel / plants
    g.rect(3.2, f - 1.1, 1.0, 0.95, '#e0e4de'); for (let px = 3.2; px < 4.2; px += 0.12) g.rect(px, f - 1.1, 0.03, 0.95, '#000', 0.1);
    g.pot(2.4, f - 0.13, pick(['#e04f6a', '#f0c040']));
    g.pot(6.2, f - 0.13, pick(['#e04f6a', '#d8d8d8']));
  }
  g.laundry(4.6, 1.0, 1.8); g.ac(7.2, 1.2);
  g.dish(0.3, 4.25);
  g.pipe(7.85, 0, TH, '#f2f2ee', 0.11);
  g.rect(0, 0.0, TW, 0.0, '#000');
  g.wire(5.0);
  g.finish({ streakCols: ['#26343a', '#000', '#3a3a30'] });
}

function style3(g) { // old_stone : Mamluk/Ottoman limestone, ablaq bands, pointed arches, mashrabiya
  const { R, pick, chance } = g;
  const ROWH = 0.4;
  ashlar(g, ROWH, 16, (r) => {
    const m = r % 3;
    if (m === 2) return ['#c9965c', '#bd8a50', '#d0a066', '#b4804a'];
    return ['#e6d6b0', '#dfcca2', '#ead9b8', '#d9c69a'];
  }, 0.6, 1.0, '#6c5a40');
  g.rect(0, 5.8, TW, 0.6, '#3d3020', 0.25);
  // string courses
  for (const y of [3.2, 0.0]) {
    g.rect(-0.1, y - 0.14, TW + 0.2, 0.06, '#f0e4c4'); g.rect(-0.1, y - 0.08, TW + 0.2, 0.05, '#7a6a4c');
    g.rect(-0.1, y - 0.03, TW + 0.2, 0.1, '#e8d9b4'); g.rect(-0.1, y + 0.07, TW + 0.2, 0.05, '#000', 0.4);
    for (let x = 0.1; x < TW; x += 0.3) g.rect(x, y + 0.12, 0.12, 0.09, '#cdb98e');
    g.rect(-0.1, y + 0.21, TW + 0.2, 0.04, '#000', 0.3);
  }
  const wins = [1.4, 6.6];
  for (const f of [3.2, 6.4]) {
    for (const cx of wins) {
      const w = 0.95, x = cx - w / 2, hgt = 1.9, y = f - 0.85 - hgt;
      pointedSurround(g, x, y, w, hgt, 0.15, '#f1e6c6', '#c99a60');
      const pf = pPointed(x + 0.07, y + 0.07, w - 0.14, hgt - 0.07);
      g.fillPath(pf, '#4a3020');
      g.glass(pPointed(x + 0.12, y + 0.12, w - 0.24, hgt - 0.12), x + 0.12, y + 0.12, w - 0.24, hgt - 0.12, { curtain: g.randCurtain(0.55) });
      // wooden mullion + transom
      g.rect(cx - 0.025, y + 0.4, 0.05, hgt - 0.4, '#4a3020'); g.rect(x + 0.1, y + hgt * 0.5, w - 0.2, 0.05, '#4a3020');
      g.lit(pPointed(x + 0.12, y + 0.12, w - 0.24, hgt - 0.12));
      g.rect(x - 0.2, f - 0.85, w + 0.4, 0.09, '#efe3c2'); g.rect(x - 0.2, f - 0.76, w + 0.4, 0.04, '#000', 0.4);
      g.rect(x - 0.1, f - 0.72, 0.12, 0.1, '#cdb98e'); g.rect(x + w - 0.02, f - 0.72, 0.12, 0.1, '#cdb98e');
      for (let i = 0; i < 3; i++) g.rect(x + R(0, w), f - 0.7, R(0.04, 0.1), R(0.3, 0.7), '#2a1f12', R(0.1, 0.2));
    }
  }
  // mashrabiya (upper centre) + arched door (lower centre)
  { const x0 = 3.0, w = 2.0, f = 3.2, y0 = f - 2.5, hh = 1.9;
    g.rect(x0 - 0.06, y0 - 0.1, w + 0.12, 0.12, '#4a3020'); g.rect(x0 - 0.06, y0 - 0.1, w + 0.12, 0.014, '#fff', 0.25);
    g.rect(x0, y0, w, hh, '#2a1b10');
    g.rect(x0 - 0.04, y0, 0.08, hh, '#5b3d26'); g.rect(x0 + w - 0.04, y0, 0.08, hh, '#5b3d26');
    for (let gx = x0 + 0.08; gx < x0 + w - 0.06; gx += 0.1) { g.rect(gx, y0 + 0.04, 0.032, hh - 0.08, '#9a6a3c'); g.rect(gx + 0.03, y0 + 0.04, 0.012, hh - 0.08, '#000', 0.35); }
    for (let gy = y0 + 0.08; gy < y0 + hh - 0.05; gy += 0.1) g.rect(x0 + 0.04, gy, w - 0.08, 0.03, '#b57c46');
    for (let gx = x0 + 0.14; gx < x0 + w - 0.1; gx += 0.2) for (let gy = y0 + 0.14; gy < y0 + hh - 0.1; gy += 0.2) g.rect(gx, gy, 0.05, 0.05, '#3a2616');
    g.rect(x0 + w * 0.5 - 0.03, y0, 0.06, hh, '#5b3d26');
    g.rect(x0 - 0.06, y0 + hh, w + 0.12, 0.09, '#5b3d26'); g.rect(x0 - 0.06, y0 + hh + 0.09, w + 0.12, 0.05, '#000', 0.4);
    for (const bx of [x0 + 0.1, x0 + w * 0.5 - 0.12, x0 + w - 0.4]) g.poly([[bx, y0 + hh + 0.09], [bx + 0.3, y0 + hh + 0.09], [bx + 0.15, y0 + hh + 0.4]], '#4a3020');
    g.lit(pRect(x0, y0, w, hh), 0.3);
    const dx = 3.4, dw = 1.2, f2 = 6.4, dh = 2.5;
    g.fillPath(pRound(dx - 0.18, f2 - dh - 0.18, dw + 0.36, dh + 0.18), '#f0e4c4');
    for (let i = 0; i < 7; i++) { const a = PI + (PI * (i + 0.5)) / 7; g.line([[dx + dw / 2 + (dw / 2) * Math.cos(a), f2 - dh + dw / 2 + (dw / 2) * Math.sin(a)], [dx + dw / 2 + (dw / 2 + 0.18) * Math.cos(a), f2 - dh + dw / 2 + (dw / 2 + 0.18) * Math.sin(a)]], '#5a4a30', 0.014, 0.8); }
    g.fillPath(pRound(dx, f2 - dh, dw, dh), '#3a2616');
    g.rect(dx + 0.08, f2 - 1.55, 0.5, 1.5, '#5b3d26'); g.rect(dx + 0.62, f2 - 1.55, 0.5, 1.5, '#5b3d26');
    for (const pxx of [dx + 0.08, dx + 0.62]) for (let k = 0; k < 3; k++) { g.rect(pxx + 0.07, f2 - 1.45 + k * 0.47, 0.36, 0.38, '#000', 0.28); g.rect(pxx + 0.09, f2 - 1.43 + k * 0.47, 0.32, 0.34, '#6f4a2c'); }
    g.rect(dx + 0.5, f2 - 1.0, 0.05, 0.14, '#c9a34a');
    g.fillPath(pRound(dx + 0.08, f2 - dh + 0.08, dw - 0.16, 0.9), '#3a2616');
    for (let k = 0; k < 5; k++) g.rect(dx + 0.2 + k * 0.18, f2 - dh + 0.4, 0.03, 0.55, '#8a5a30');
  }
  g.pipe(7.82, 0, TH, '#7a6a54');
  g.meter(0.3, 5.0);
  g.wire(2.7);
  g.finish({ streaks: 70, cracks: 5, dirtCols: ['#2c2418', '#3a2e20', '#1e1a12'], grain: 3400 });
}

function style4(g) { // raw_frame : unfinished concrete frame, orange brick infill
  const { R, pick, chance, RI } = g;
  g.rect(-0.1, -0.1, TW + 0.2, TH + 0.2, '#8d8a82');
  const bricks = ['#b9603f', '#a9502f', '#c46a45', '#9c4a2c', '#b05a3a', '#c97a50'];
  function infill(x0, x1, y0, y1, upTo) {
    g.rect(x0, y0, x1 - x0, y1 - y0, '#9d958a');
    const rows = Math.floor((y1 - y0) / 0.082);
    for (let r = 0; r < rows; r++) {
      const y = y1 - (r + 1) * 0.082;
      if (upTo !== undefined && r > upTo) continue;
      let x = x0 - (r % 2 ? 0.11 : 0);
      for (; x < x1; x += 0.222) {
        const bx = Math.max(x + 0.01, x0), bw = Math.min(x + 0.212, x1) - bx;
        if (bw > 0.02) g.rect(bx, y + 0.008, bw, 0.066, pick(bricks), R(0.8, 1));
      }
    }
  }
  const slabs = [3.2, 6.4];
  const cols = [0, 4];
  for (const f of slabs) {
    const yb = f - 3.2 + 0.2 + (f === 3.2 ? 0 : 0), yt = f - 0.2; // between slabs
    for (let b = 0; b < 2; b++) {
      const x0 = cols[b] + 0.22, x1 = cols[b] + 3.78;
      const y0 = f - 3.0, y1 = f - 0.2;
      const kind = (f === 3.2 && b === 0) ? 'open' : (f === 6.4 && b === 1) ? 'window' : (f === 3.2 && b === 1) ? 'window' : 'window2';
      if (kind === 'open') {
        g.rect(x0, y0, x1 - x0, y1 - y0, '#1f1c18');
        g.rect(x0, y0, x1 - x0, 0.3, '#2b2722');
        infill(x0, x1, y0 + 1.6, y1, 7); // half-built wall at bottom, jagged
        g.rect(x0 + 1.2, y1 - 0.9, 0.5, 0.82, '#1f1c18');
        g.rect(x0 + 0.6, y0 + 0.9, 0.04, 0.8, '#6b3a22'); // stray rebar
      } else {
        infill(x0, x1, y0, y1);
        const wx = x0 + R(0.5, 1.2), ww = pick([1.1, 1.3, 1.5]), wy = y1 - 2.2, wh = 1.4;
        g.rect(wx - 0.18, wy - 0.18, ww + 0.36, wh + 0.36, '#9d958a');
        g.rect(wx - 0.18, wy - 0.22, ww + 0.36, 0.18, '#8f8c84'); // concrete lintel
        g.rect(wx - 0.18, wy + wh, ww + 0.36, 0.1, '#a5a29a');
        g.slide(wx, wy, ww, wh, { panes: 2, col: pick(['#cfd1cd', '#6a5a48', '#e0e2de']), t: 0.05 });
        if (kind === 'window2') { g.grill(wx - 0.04, wy - 0.04, ww + 0.08, wh + 0.08, '#7a4a2a'); }
        // plaster patch over bricks
        const px = x1 - 1.4, pw = 1.3;
        g.rect(px, y0 + 0.3, pw, 1.0, '#a8a499', 0.95);
        g.rect(px, y0 + 0.3, pw, 0.02, '#fff', 0.3);
        g.rect(px + 0.2, y0 + 0.5, 0.06, 0.7, '#000', 0.08);
        if (chance(0.7)) g.ac(x0 + 0.1, y0 + 0.5);
      }
    }
  }
  // concrete frame
  for (const cx of cols) {
    g.rect(cx - 0.2, -0.1, 0.42, TH + 0.2, '#a09e97');
    g.rect(cx - 0.2, -0.1, 0.02, TH + 0.2, '#fff', 0.3); g.rect(cx + 0.2, -0.1, 0.02, TH + 0.2, '#000', 0.35);
    for (let y = 0.4; y < TH; y += 0.55) g.rect(cx - 0.2, y, 0.42, 0.012, '#000', 0.22);
    for (let i = 0; i < 12; i++) g.rect(cx - 0.15 + R(0, 0.3), R(0, TH), R(0.04, 0.08), R(0.03, 0.06), '#3a3834', 0.55);
  }
  for (const f of slabs) {
    g.rect(-0.1, f - 0.2, TW + 0.2, 0.4, '#a5a29a');
    g.rect(-0.1, f - 0.2, TW + 0.2, 0.02, '#fff', 0.35);
    g.rect(-0.1, f + 0.2, TW + 0.2, 0.06, '#000', 0.4); g.rect(-0.1, f + 0.26, TW + 0.2, 0.05, '#000', 0.16);
    for (let x = 0.4; x < TW; x += 0.7) g.rect(x, f - 0.2, 0.012, 0.4, '#000', 0.2);
    for (let i = 0; i < 18; i++) g.rect(R(0, TW), f - 0.15 + R(0, 0.3), 0.07, 0.07, '#4a4842', 0.6);
    for (let i = 0; i < 14; i++) g.rect(R(0, TW), f + 0.2, 0.025, R(0.1, 0.25), '#7a3a1f', 0.8); // rebar rust drips
  }
  g.rect(0, 5.8, TW, 0.6, '#2a2018', 0.2);
  g.laundry(4.4, 0.6, 1.6);
  g.pipe(7.7, 0.6, TH, '#2e5fa0', 0.12);
  g.finish({ streaks: 60, streakCols: ['#2a2218', '#4a3a28', '#7a4a2a', '#000'], cracks: 4, grain: 3000 });
}

function style5(g) { // big_block : grey-cream tower, sliding-glass enclosed balconies, AC units
  const { R, pick, chance } = g;
  g.base('#d6d0c0', ['#ddd7c8', '#cbc5b4', '#d3cdbd', '#dfdbcd'], 52);
  g.rect(0, 5.8, TW, 0.6, '#3a3830', 0.22);
  // piers
  for (const px of [0, 2, 4, 6]) {
    g.rect(px - 0.28, -0.1, 0.56, TH + 0.2, '#c3bdad');
    g.rect(px - 0.28, -0.1, 0.014, TH + 0.2, '#fff', 0.4); g.rect(px + 0.27, -0.1, 0.014, TH + 0.2, '#000', 0.3);
  }
  const acs = [];
  for (const f of [3.2, 6.4]) {
    for (let i = 0; i < 4; i++) {
      const cx = 1 + i * 2, w = 1.38;
      // balcony slab (projecting)
      g.rect(cx - 0.8, f - 0.14, 1.6, 0.2, '#b6b0a0');
      g.rect(cx - 0.8, f - 0.14, 1.6, 0.016, '#fff', 0.5);
      g.rect(cx - 0.8, f + 0.06, 1.6, 0.07, '#000', 0.32); g.rect(cx - 0.8, f + 0.13, 1.6, 0.05, '#000', 0.14);
      // parapet
      const par = pick(['#c3bdac', '#bdb7a4', '#cbc3ac']);
      g.rect(cx - w / 2, f - 1.0, w, 0.86, par);
      g.rect(cx - w / 2, f - 1.0, w, 0.016, '#fff', 0.4);
      for (let k = 1; k < 3; k++) g.rect(cx - w / 2 + k * w / 3, f - 1.0, 0.014, 0.86, '#000', 0.14);
      // sliding enclosure
      const col = pick(['#c7cbcb', '#e6e8e4', '#7a6a58', '#b0b5b4']);
      g.slide(cx - w / 2, f - 2.5, w, 1.5, { panes: 2, col, t: 0.06, pNone: 0.35 });
      g.rect(cx - 0.8, f - 2.62, 1.6, 0.06, '#000', 0.12);
      if (chance(0.3)) acs.push([cx + 0.2, f - 0.95]);
    }
    for (const px of [2, 6]) if (chance(0.7)) g.ac(px - 0.3, f - 2.1);
  }
  for (const a of acs) g.ac(a[0] - 0.37, a[1]);
  for (const f of [3.2, 6.4]) {
    g.rect(-0.1, f - 0.3, TW + 0.2, 0.12, '#bab4a4', 0.7);
  }
  g.dish(5.0, 0.4);
  g.pipe(3.0, 0, TH, '#bdb7a6', 0.09);
  g.laundry(4.9, 1.3, 1.0);
  g.finish({ streaks: 70 });
}

function style6(g) { // peach_apartment : faded peach, green shutters, ribbed balcony railings
  const { R, pick, chance } = g;
  g.base('#ebbaa2', ['#f0c6b0', '#e2ac94', '#e8b49c', '#f2cdb8', '#dca58c'], 46);
  g.rect(0, 5.8, TW, 0.6, '#5a3a2a', 0.2);
  g.slab(-0.1, 0.2, '#f1e3d0'); g.slab(3.1, 0.2, '#f1e3d0');
  function shuttWin(cx, f, scol) {
    const w = 1.1, h = 1.5, y = f - 2.3, sw = 0.52;
    g.rect(cx - w / 2 - 0.2, y - 0.18, w + 0.4, h + 0.18, '#f6ebd8'); // cream trim
    g.rect(cx - w / 2 - 0.2, y - 0.18, w + 0.4, 0.014, '#fff', 0.5);
    g.shutter(cx - w / 2 - sw - 0.22, y - 0.02, sw, h + 0.04, scol, true);
    g.shutter(cx + w / 2 + 0.22, y - 0.02, sw, h + 0.04, scol, true);
    g.slide(cx - w / 2, y, w, h, { panes: 2, col: '#eae6da', t: 0.05 });
    g.rect(cx - w / 2 - 0.2, y + h, w + 0.4, 0.1, '#f6ebd8'); g.rect(cx - w / 2 - 0.2, y + h + 0.1, w + 0.4, 0.04, '#000', 0.35);
    for (let i = 0; i < 3; i++) g.rect(cx - w / 2 + R(0, w - 0.1), y + h + 0.14, R(0.04, 0.1), R(0.3, 0.8), '#3a2a22', R(0.08, 0.16));
  }
  for (const f of [3.2, 6.4]) {
    const sc = pick(['#4f8a5c', '#3f7a52']);
    shuttWin(1.3, f, sc); shuttWin(6.7, f, sc);
    // central balcony with ribbed parapet
    const cx = 4.0;
    g.frameBox(cx - 0.5, f - 2.4, 1.0, 2.2, 0.06, '#3f7a52');
    g.glass(pRect(cx - 0.5, f - 2.4, 1.0, 2.2), cx - 0.5, f - 2.4, 1.0, 2.2, { curtain: g.randCurtain(0.4) });
    g.rect(cx - 0.02, f - 2.4, 0.04, 2.2, '#3f7a52');
    g.lit(pRect(cx - 0.5, f - 2.4, 1.0, 2.2), 0.45);
    g.rect(cx - 1.1, f - 0.14, 2.2, 0.22, '#f4e9d6'); g.rect(cx - 1.1, f - 0.14, 2.2, 0.016, '#fff', 0.6);
    g.rect(cx - 1.1, f + 0.08, 2.2, 0.08, '#000', 0.3); g.rect(cx - 1.1, f + 0.16, 2.2, 0.06, '#000', 0.14);
    g.rect(cx - 1.05, f - 1.08, 2.1, 0.92, '#efe0cb');
    for (let ry = f - 1.06; ry < f - 0.2; ry += 0.085) { g.rect(cx - 1.05, ry, 2.1, 0.04, '#fff', 0.45); g.rect(cx - 1.05, ry + 0.045, 2.1, 0.03, '#000', 0.32); }
    g.rect(cx - 1.09, f - 1.14, 2.18, 0.08, '#f7ecd9'); g.rect(cx - 1.09, f - 1.06, 2.18, 0.025, '#000', 0.3);
    g.rect(cx - 1.09, f - 1.14, 0.08, 1.0, '#f7ecd9'); g.rect(cx + 1.01, f - 1.14, 0.08, 1.0, '#f7ecd9');
    g.pot(cx - 0.85, f - 1.14, '#d8506a'); g.pot(cx + 0.6, f - 1.14, '#f0f0e8');
  }
  g.laundry(0.3, 1.45, 1.2); g.ac(2.7, 4.5); g.dish(7.5, 0.5); g.meter(7.5, 4.8);
  g.pipe(2.9, 0, TH, '#f0e0cc', 0.1);
  g.wire(1.0);
  g.finish({ streakCols: ['#4a2e22', '#3a2a22', '#000'], cracks: 8 });
}

function style7(g) { // whitewash_blue_shutters : white wall, blue wooden shutters, flower pots
  const { R, pick, chance } = g;
  g.base('#f0eee4', ['#f6f4ec', '#e6e3d6', '#ece9dc', '#f2f0e6'], 38);
  g.rect(0, 5.8, TW, 0.6, '#3a3830', 0.16);
  const BLUE = '#2f6fb3', BLUE2 = '#255c96';
  function archWin(cx, f) {
    const w = 1.0, x = cx - w / 2, hgt = 1.8, y = f - 0.85 - hgt;
    g.fillPath(pRound(x - 0.14, y - 0.14, w + 0.28, hgt + 0.14), '#e2e0d2');
    g.fillPath(pRound(x - 0.06, y - 0.06, w + 0.12, hgt + 0.06), BLUE);
    g.glass(pRound(x, y, w, hgt), x, y, w, hgt, { curtain: g.randCurtain(0.4) });
    g.rect(cx - 0.02, y + 0.5, 0.04, hgt - 0.5, BLUE); g.rect(x, y + hgt * 0.55, w, 0.04, BLUE);
    g.lit(pRound(x, y, w, hgt));
    g.rect(x - 0.18, f - 0.85, w + 0.36, 0.09, '#e6e3d4'); g.rect(x - 0.18, f - 0.76, w + 0.36, 0.04, '#000', 0.35);
    g.pot(x - 0.02, f - 0.85, '#e0405e'); g.pot(x + w - 0.26, f - 0.85, '#f08aa0');
  }
  function shutWin(cx, f) {
    const w = 1.0, h = 1.5, y = f - 2.35, sw = 0.5;
    g.rect(cx - w / 2 - 0.1, y - 0.1, w + 0.2, h + 0.1, '#ffffff'); g.rect(cx - w / 2 - 0.1, y - 0.1, w + 0.2, 0.014, '#000', 0.12);
    g.shutter(cx - w / 2 - sw - 0.12, y - 0.02, sw, h + 0.04, BLUE, true);
    g.shutter(cx + w / 2 + 0.12, y - 0.02, sw, h + 0.04, BLUE2, true);
    g.frameBox(cx - w / 2, y, w, h, 0.06, '#f8f8f4');
    for (const sx of [cx - w / 2, cx]) g.glass(pRect(sx + 0.03, y + 0.03, w / 2 - 0.06, h - 0.06), sx + 0.03, y + 0.03, w / 2 - 0.06, h - 0.06, { curtain: g.randCurtain(0.4) });
    g.rect(cx - 0.02, y, 0.04, h, '#f8f8f4'); g.rect(cx - w / 2, y + h * 0.42, w, 0.04, '#f8f8f4');
    g.lit(pRect(cx - w / 2, y, w, h));
    g.rect(cx - w / 2 - 0.16, y + h + 0.06, w + 0.32, 0.09, '#e6e3d4'); g.rect(cx - w / 2 - 0.16, y + h + 0.15, w + 0.32, 0.04, '#000', 0.35);
    g.pot(cx - 0.4, y + h + 0.06, pick(['#e0405e', '#f0f0f0', '#f5a030']));
    g.pot(cx + 0.12, y + h + 0.06, pick(['#e0405e', '#f08aa0']));
  }
  shutWin(1.5, 3.2); shutWin(6.5, 3.2); archWin(4.0, 3.2);
  shutWin(1.5, 6.4); shutWin(6.5, 6.4);
  // lower arched blue door
  { const dx = 3.5, dw = 1.0, f = 6.4, dh = 2.3;
    g.fillPath(pRound(dx - 0.14, f - dh - 0.14, dw + 0.28, dh + 0.14), '#e2e0d2');
    g.fillPath(pRound(dx, f - dh, dw, dh), BLUE);
    for (let k = 0; k < 4; k++) g.rect(dx + 0.1 + k * 0.2, f - 1.8, 0.015, 1.6, '#000', 0.3);
    g.rect(dx + 0.05, f - 1.0, dw - 0.1, 0.03, '#000', 0.3);
    g.fillPath(pRound(dx + 0.15, f - dh + 0.15, dw - 0.3, 0.7), '#233a4a');
    g.rect(dx + 0.7, f - 1.1, 0.05, 0.12, '#d6b24a');
  }
  // bougainvillea vine climbing the wall
  const vx = 7.0;
  for (let i = 0; i < 70; i++) {
    const y = 0.3 + R(0, 3.8), x = vx + R(-0.45, 0.35) + Math.sin(y * 1.5) * 0.18;
    g.ell(x, y, R(0.05, 0.1), R(0.05, 0.1), pick(['#3f7a3a', '#4f8a44', '#2f6a30']), R(0.8, 1));
  }
  for (let i = 0; i < 50; i++) {
    const y = 0.3 + R(0, 3.8), x = vx + R(-0.45, 0.35) + Math.sin(y * 1.5) * 0.18;
    g.ell(x, y, R(0.035, 0.06), R(0.035, 0.06), pick(['#c2306f', '#d84a8a', '#a82060']));
  }
  g.ac(2.9, 5.0); g.meter(5.9, 4.9); g.dish(0.4, 0.5);
  g.pipe(4.95, 0, TH, '#cfcdbf', 0.09);
  g.wire(0.9);
  g.finish({ streaks: 45, cracks: 8, dirtCols: ['#3a3226', '#2a251d', '#4a4030'] });
}

function style8(g) { // sand_stone_modern : sand stone cladding, arched large windows, geometric cornice
  const { R, pick, chance } = g;
  ashlar(g, 0.4, 16, () => ['#d6bf90', '#cdb384', '#dcc79a', '#d0b888', '#c8ad7e'], 0.75, 1.15, '#9a8458');
  g.rect(0, 5.8, TW, 0.6, '#4a3a20', 0.22);
  // geometric cornice bands
  for (const y of [3.2, 0.0]) {
    g.rect(-0.1, y - 0.25, TW + 0.2, 0.5, '#e8dab4');
    g.rect(-0.1, y - 0.25, TW + 0.2, 0.025, '#fff', 0.5); g.rect(-0.1, y + 0.25, TW + 0.2, 0.06, '#000', 0.35); g.rect(-0.1, y + 0.31, TW + 0.2, 0.05, '#000', 0.14);
    g.rect(-0.1, y - 0.2, TW + 0.2, 0.025, '#8a7448'); g.rect(-0.1, y + 0.175, TW + 0.2, 0.025, '#8a7448');
    for (let x = 0.0; x < TW; x += 0.4) {
      g.poly([[x + 0.2, y - 0.14], [x + 0.32, y], [x + 0.2, y + 0.14], [x + 0.08, y]], '#a98f5c');
      g.poly([[x + 0.2, y - 0.09], [x + 0.27, y], [x + 0.2, y + 0.09], [x + 0.13, y]], '#e8dab4');
      g.rect(x + 0.37, y - 0.1, 0.06, 0.2, '#8a7448');
    }
  }
  for (const f of [3.2, 6.4]) {
    for (const cx of [2.0, 6.0]) {
      const w = 1.7, x = cx - w / 2, hh = 2.15, y = f - 0.6 - hh; // opening
      const stone = '#eadfbf';
      g.fillPath(pRound(x - 0.18, y - 0.18, w + 0.36, hh + 0.18), stone);
      for (let i = 0; i < 9; i++) { const a = PI + (PI * (i + 0.5)) / 9, r = w / 2; g.line([[cx + r * Math.cos(a), y + r + r * Math.sin(a)], [cx + (r + 0.18) * Math.cos(a), y + r + (r + 0.18) * Math.sin(a)]], '#7a6840', 0.013, 0.7); }
            g.rect(x - 0.18, y + w / 2, 0.18, hh - w / 2, stone); g.rect(x + w, y + w / 2, 0.18, hh - w / 2, stone);
      for (let k = y + w / 2; k < y + hh; k += 0.4) { g.rect(x - 0.18, k, 0.18, 0.012, '#7a6840', 0.6); g.rect(x + w, k, 0.18, 0.012, '#7a6840', 0.6); }
      const fcol = '#4a3d33';
      g.fillPath(pRound(x, y, w, hh), fcol);
      g.glass(pRound(x + 0.06, y + 0.06, w - 0.12, hh - 0.06), x + 0.06, y + 0.06, w - 0.12, hh - 0.06, { curtain: g.randCurtain(0.5) });
      // transom + fanlight bars
      g.rect(x + 0.06, y + w / 2 + 0.1, w - 0.12, 0.05, fcol);
      g.rect(cx - 0.025, y + 0.06, 0.05, hh - 0.06, fcol);
      for (let i = 1; i < 4; i++) { const a = PI + (PI * i) / 4; g.line([[cx, y + w / 2 + 0.1], [cx + (w / 2 - 0.05) * Math.cos(a), y + w / 2 + (w / 2 - 0.05) * Math.sin(a) + 0.1]], fcol, 0.035); }
      g.lit(pRound(x + 0.06, y + 0.06, w - 0.12, hh - 0.06));
      g.rect(x - 0.28, f - 0.62, w + 0.56, 0.1, '#eadfbf'); g.rect(x - 0.28, f - 0.52, w + 0.56, 0.05, '#000', 0.38);
      for (let i = 0; i < 4; i++) g.rect(x + R(0, w), f - 0.46, R(0.04, 0.1), R(0.3, 0.7), '#2a1f12', R(0.1, 0.2));
      if (f === 6.4 && chance(0.6)) g.ac(cx + w / 2 + 0.3, y + 0.5);
    }
  }
  g.ac(3.65, 1.6); g.meter(3.8, 4.6); g.dish(7.6, 1.3);
  g.pipe(3.88, 0, TH, '#8a785a', 0.1);
  g.wire(1.9);
  g.finish({ streaks: 55, cracks: 5, dirtCols: ['#3a2e1c', '#2a2418', '#4a3a24'], grain: 3000 });
}

function style9(g) { // grey_concrete : weathered grey block, punched windows, rusty grills
  const { R, pick, chance, RI } = g;
  g.base('#a4a49c', ['#9a9a92', '#aeaea6', '#92928a', '#a8a8a0', '#8a8a84'], 60);
  // formwork panel joints
  for (let x = 0.0; x < TW; x += 2.0) g.rect(x, -0.1, 0.02, TH + 0.2, '#000', 0.28);
  for (let y = 0.8; y < TH; y += 1.6) g.rect(-0.1, y, TW + 0.2, 0.016, '#000', 0.2);
  for (let i = 0; i < 40; i++) g.rect(R(0, TW), R(0, TH), 0.05, 0.05, '#2a2a28', 0.55);
  // spalling patches with rusty rebar
  for (let i = 0; i < 4; i++) {
    const x = R(0.3, 7), y = R(0.2, 4.5), w = R(0.3, 0.8), h = R(0.2, 0.5);
    g.rect(x, y, w, h, '#6c6c66', 0.9); g.rect(x, y, w, 0.02, '#000', 0.4);
    g.rect(x + 0.05, y + h * 0.5, w - 0.1, 0.03, '#8a4a28');
  }
  for (const f of [3.2, 6.4]) {
    g.rect(-0.1, f - 0.14, TW + 0.2, 0.26, '#8e8e86'); g.rect(-0.1, f - 0.14, TW + 0.2, 0.016, '#fff', 0.3);
    g.rect(-0.1, f + 0.12, TW + 0.2, 0.07, '#000', 0.35); g.rect(-0.1, f + 0.19, TW + 0.2, 0.05, '#000', 0.14);
  }
  const rust = ['#8a4a28', '#a65a30', '#7a3c20'];
  for (const f of [3.2, 6.4]) {
    for (let i = 0; i < 4; i++) {
      const cx = 1 + i * 2, w = 1.0, h = 1.4, x = cx - w / 2, y = f - 2.3;
      g.rect(x - 0.1, y - 0.1, w + 0.2, h + 0.2, '#7c7c76'); // punched reveal
      g.rect(x - 0.1, y - 0.1, w + 0.2, 0.03, '#000', 0.5);
      const kind = (f === 3.2) ? [0, 1, 2, 0][i] : [1, 0, 2, 1][i];
      if (kind === 2) { // roller shutter half down
        g.frameBox(x, y, w, h, 0.05, '#6a5a48');
        g.glass(pRect(x, y, w, h), x, y, w, h, { curtain: g.randCurtain(0.5) });
        g.rect(x, y, w, h * 0.55, '#7b7b72');
        for (let sy = y + 0.04; sy < y + h * 0.55; sy += 0.075) { g.rect(x, sy, w, 0.025, '#000', 0.3); g.rect(x, sy + 0.027, w, 0.012, '#fff', 0.2); }
        g.rect(x, y + h * 0.55, w, 0.06, '#5a5a54');
      } else {
        g.slide(x, y, w, h, { panes: 2, col: pick(['#d6d8d4', '#6a5a48', '#4a4a48']), t: 0.05 });
        if (kind === 1) { g.grill(x - 0.04, y - 0.04, w + 0.08, h + 0.08, pick(rust), 0.15); }
      }
      g.rect(x - 0.1, y + h + 0.05, w + 0.2, 0.07, '#7c7c76'); g.rect(x - 0.1, y + h + 0.12, w + 0.2, 0.04, '#000', 0.4);
      // heavy damp stains under sill
      for (let k = 0; k < 7; k++) g.rect(x + R(-0.05, w), y + h + 0.16, R(0.04, 0.18), R(0.4, 1.0), pick(['#2a2c28', '#5a3a26', '#000']), R(0.08, 0.2));
      if (kind === 1) for (let k = 0; k < 4; k++) g.rect(x + R(0, w), y + h + 0.1, 0.04, R(0.3, 0.8), '#a0501e', 0.3); // rust runs
    }
  }
  g.ac(2.55, 2.6); g.ac(6.55, 5.8 - 0.0 - 0.05 - 0.55 + 0.0);
  g.laundry(3.1, 0.3, 1.6);
  g.dish(7.6, 2.8); g.meter(0.35, 4.95);
  g.pipe(3.95, 0, TH, '#6c6c66', 0.12);
  g.wire(2.65);
  g.finish({ streaks: 120, cracks: 12, streakCols: ['#16160f', '#000', '#2a2418', '#3a2a1e'], dirtCols: ['#2a2820', '#1e1c16', '#3a3226'], dirt: 420, grain: 3600 });
}

const STYLES = [style0, style1, style2, style3, style4, style5, style6, style7, style8, style9];

export function makeFacades(THREE) {
  const out = [];
  for (let i = 0; i < FACADE_COUNT; i++) {
    const g = newG(0x9E3779B9 + i * 7919);
    STYLES[i](g);
    const mk = (cv) => {
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 16; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      return t;
    };
    out.push({ name: NAMES[i], map: mk(g.mapCv), emissiveMap: mk(g.emCv) });
  }
  return out;
}
