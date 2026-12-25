// Game audio: everything is synthesised (no sample files).
// Engine = pre-rendered loopable buffers (summed engine orders + jitter + exhaust + intake),
// crossfaded by rpm, driven by a small rpm/gearbox simulation. Plus tyres, wind, impacts, horn, ambience, music.

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const num = (x, d = 0) => (Number.isFinite(x) ? x : d);
const TWO = Math.PI * 2;
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// small seeded random so loops are the same every run
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// one-pole lowpass over a loop, run twice round so the seam is continuous
function circLP(x, cutoff, sr) {
  const a = 1 - Math.exp(-TWO * cutoff / sr), out = new Float32Array(x.length);
  let y = 0;
  for (let p = 0; p < 2; p++) for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); if (p) out[i] = y; }
  return out;
}
const rmsOf = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / x.length) || 1e-9; };

// build one seamless engine loop for a 4-cylinder at refRpm (firing freq = rpm/60*2)
function synthEngine(sr, refRpm, o) {
  const f0 = refRpm / 30;
  const N = 2 * Math.max(1, Math.round(f0 * o.len / 2)); // firing cycles in the loop (even)
  const Ns = Math.round(N / f0 * sr);
  const fb = (N * sr / Ns) / 2; // engine order 1 (half the firing frequency)
  const cyc = N / 2, r = rng(o.seed), harm = new Float32Array(Ns);
  for (let h = 1; h <= 90; h++) {
    const fr = h * fb;
    if (fr > 6000) break;
    let w = (h % 2 ? o.odd : 1) * Math.pow(h, -o.tilt) * Math.exp(-h / o.hc);
    w *= 1 + 1.6 * Math.exp(-(((fr - 180) / 90) ** 2)) + 0.9 * Math.exp(-(((fr - 700) / 280) ** 2)); // body/exhaust resonances
    if (w < 0.004) continue;
    const ph = r() * TWO, dp = TWO * h * cyc / Ns; // integer cycles per loop => seamless
    let c = Math.cos(ph), s = Math.sin(ph); const cd = Math.cos(dp), sd = Math.sin(dp);
    const mph = r() * TWO, mdp = TWO * (1 + Math.floor(r() * 5)) / Ns; // slow wobble of each order
    let mc = Math.cos(mph), ms = Math.sin(mph); const mcd = Math.cos(mdp), msd = Math.sin(mdp);
    for (let i = 0; i < Ns; i++) {
      harm[i] += w * s * (1 + 0.14 * ms);
      const t = c * cd - s * sd; s = s * cd + c * sd; c = t;
      const u = mc * mcd - ms * msd; ms = ms * mcd + mc * msd; mc = u;
    }
  }
  // per-firing amplitude jitter (smooth, wraps) breaks the pure-tone feel
  const jit = Array.from({ length: N }, () => 1 + (r() - 0.5) * o.jit);
  const white = new Float32Array(Ns).map(() => r() * 2 - 1);
  const rumble = circLP(white, o.rumbleHz, sr);
  const lp2 = circLP(white, 1800, sr);
  const rr = rmsOf(rumble), hr = rmsOf(harm), ir = rmsOf(white.map((v, i) => v - lp2[i]));
  const out = new Float32Array(Ns);
  for (let i = 0; i < Ns; i++) {
    const pos = i / Ns * N, n = Math.floor(pos), f = pos - n, k = f * f * (3 - 2 * f);
    const j = jit[n] + (jit[(n + 1) % N] - jit[n]) * k;
    const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(TWO * pos + 1), 2);
    out[i] = (harm[i] / hr * j + rumble[i] / rr * o.rumble * pulse + (white[i] - lp2[i]) / ir * o.noise * (0.5 + 0.5 * pulse));
  }
  const g = 0.18 / rmsOf(out);
  for (let i = 0; i < Ns; i++) out[i] *= g;
  return { data: out, refRpm: fb * 60 };
}

// Karplus-Strong pluck (oud-like)
function pluck(sr, f, dur = 1.6) {
  const N = Math.max(2, Math.round(sr / f)), d = new Float32Array(N), out = new Float32Array(Math.round(sr * dur)), r = rng(Math.round(f * 7));
  let lp = 0;
  for (let i = 0; i < N; i++) { lp += 0.6 * ((r() * 2 - 1) - lp); d[i] = lp; }
  for (let i = 0, p = 0; i < out.length; i++) {
    const q = (p + 1) % N;
    const v = 0.5 * (d[p] + d[q]) * 0.9965;
    d[p] = v; out[i] = v; p = q;
  }
  const fade = Math.round(sr * 0.05);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

// tiny radix-2 FFT magnitude (for debug stats)
function fftMag(x) {
  const n = x.length, re = Float64Array.from(x), im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -TWO / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(a * k), wi = Math.sin(a * k), u = i + k, v = u + len / 2;
      const xr = re[v] * wr - im[v] * wi, xi = re[v] * wi + im[v] * wr;
      re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi;
    }
  }
  return Float64Array.from({ length: n / 2 }, (_, i) => Math.hypot(re[i], im[i]));
}

// gearbox: rpm per m/s of road speed in each gear (index 1..5)
const GEAR_K = [0, 500, 295, 203, 151, 112];
const IDLE = 850, REDLINE = 6500;
const LOOPS = [
  { ref: 1300, opt: { len: 1.2, seed: 11, odd: 0.28, tilt: 0.9, hc: 9, jit: 0.16, rumble: 0.9, rumbleHz: 240, noise: 0.05 } },
  { ref: 3000, opt: { len: 1.0, seed: 22, odd: 0.2, tilt: 0.85, hc: 15, jit: 0.1, rumble: 0.55, rumbleHz: 320, noise: 0.12 } },
  { ref: 6000, opt: { len: 0.8, seed: 33, odd: 0.14, tilt: 0.8, hc: 24, jit: 0.07, rumble: 0.35, rumbleHz: 420, noise: 0.2 } },
];

export class GameAudio {
  constructor() {
    this.c = null; this.vol = { master: 1, engine: 1, fx: 1, music: 1 }; this.muted = false; this.musicOn = false; this.time = 0;
    this.s = { rpm: IDLE, gear: 1, shift: 0, dir: 0, load: 0, shiftAge: 0 };
    this.skidIn = 0; this.lastT = 0; this.last = { bump: -9, thud: -9, horn: null };
  }

  // ---------- lifecycle ----------
  start() {
    if (this.c) return this.resume();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this._init(new AC()); } catch (e) { console.warn('audio init failed', e); this.c = null; return; }
    this.resume();
    // iOS unlock: play a silent buffer inside the gesture
    try { const b = this.c.createBuffer(1, 1, 22050), s = this.c.createBufferSource(); s.buffer = b; s.connect(this.c.destination); s.start(0); } catch (e) { /* ignore */ }
  }
  resume() { if (this.c && this.c.state !== 'running') return this.c.resume(); }
  pause() { if (this.c && this.c.state === 'running') return this.c.suspend(); }

  _set(p, v, t, tc = 0.05) { p.setTargetAtTime(num(v), t, tc); }

  _init(c, offline = false) {
    this.c = c; this.offline = offline; this.sr = c.sampleRate;
    const mk = (type, f = 1000, q = 1) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
    this.mk = mk; this.gain = gain;

    // master chain: gain -> gentle compressor -> soft clip (tanh, can never exceed 0.76) -> out
    this.master = gain(0.9);
    const comp = c.createDynamicsCompressor();
    Object.assign(comp.threshold, { value: -14 }); Object.assign(comp.knee, { value: 14 }); Object.assign(comp.ratio, { value: 3 });
    Object.assign(comp.attack, { value: 0.006 }); Object.assign(comp.release, { value: 0.25 });
    const clip = c.createWaveShaper();
    clip.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1)));
    this.master.connect(comp); comp.connect(clip); clip.connect(c.destination);
    this.vol = this.vol || { master: 1, engine: 1, fx: 1, music: 1 };
    this.master.gain.value = 0.9 * this.vol.master;
    this.engBus = gain(this.vol.engine); this.engBus.connect(this.master);
    this.fxBus = gain(this.vol.fx); this.fxBus.connect(this.master);

    // shared noise (3 s of white)
    const nb = c.createBuffer(1, this.sr * 3, this.sr), nd = nb.getChannelData(0), r = rng(99);
    for (let i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;
    this.noiseBuf = nb;
    const loopSrc = (buf, rate = 1) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0); return s; };

    // --- engine: three rpm loops + load layer ---
    this.loops = LOOPS.map((l) => {
      const e = synthEngine(this.sr, l.ref, l.opt), b = c.createBuffer(1, e.data.length, this.sr);
      b.getChannelData(0).set(e.data);
      return { buf: b, ref: e.refRpm };
    });
    const ld = synthEngine(this.sr, 3000, { len: 1, seed: 44, odd: 0.4, tilt: 0.7, hc: 22, jit: 0.2, rumble: 0.3, rumbleHz: 500, noise: 0.35 });
    const lb = c.createBuffer(1, ld.data.length, this.sr); lb.getChannelData(0).set(ld.data);
    this.loadRef = ld.refRpm;
    this.eng = gain(0.3);
    this.engLP = mk('lowpass', 2500, 0.7);
    this.cut = gain(1); // rev-limiter fuel cut gate
    this.engLP.connect(this.eng); this.eng.connect(this.cut); this.cut.connect(this.engBus);
    // growl: soft asymmetric distortion on a parallel send (even harmonics), opens with load
    const drive = gain(1.3), shaper = c.createWaveShaper(), f0 = Math.tanh(0);
    shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1; return Math.tanh(2.2 * (x + 0.35 * x * x)) - f0; });
    this.growlG = gain(0);
    this.engLP.connect(drive); drive.connect(shaper); 
    const gh = mk('highpass', 70); shaper.connect(gh); gh.connect(mk('lowpass', 5000)).connect(this.growlG); this.growlG.connect(this.cut);
    this.engSrc = this.loops.map((l) => { const g = gain(0), s = loopSrc(l.buf); s.connect(g); g.connect(this.engLP); return { s, g }; });
    // turbo whistle + whoosh, and top-end rasp
    this.turboG = gain(0); this.turboO = c.createOscillator(); this.turboO.frequency.value = 2000; this.turboO.connect(this.turboG); this.turboO.start(0); this.turboG.connect(this.engBus);
    this.loadG = gain(0); this.loadSrc = loopSrc(lb); this.loadSrc.connect(this.loadG); this.loadG.connect(this.engLP);
    // drivetrain whine
    this.whineG = gain(0);
    this.whine = [1, 2.01].map((m, i) => { const o = c.createOscillator(); o.frequency.value = 300 * m; const g = gain(i ? 0.25 : 1); o.connect(g); g.connect(this.whineG); o.start(0); return o; });
    this.whineG.connect(this.engBus);

    // --- tyres, wind: filtered noise ---
    const noiseChain = (type, f, q, dest) => { const s = loopSrc(nb); s.loopStart = 0; const fl = mk(type, f, q); const g = gain(0); s.connect(fl); fl.connect(g); g.connect(dest); return { s, fl, g }; };
    this.roll = noiseChain('bandpass', 400, 0.6, this.fxBus);
    this.roll.s.playbackRate.value = 0.8;
    this.wind = noiseChain('bandpass', 700, 0.5, this.fxBus);
    this.wind.s.playbackRate.value = 1.1;
    this.turboN = noiseChain('bandpass', 3200, 1.5, this.fxBus);
    this.rasp = noiseChain('bandpass', 2600, 0.8, this.cut);
    this.squealN = noiseChain('bandpass', 2300, 9, this.fxBus);
    this.squealG = gain(0); this.squealG.connect(this.fxBus);
    this.squealO = c.createOscillator(); this.squealO.frequency.value = 1450;
    const vib = c.createOscillator(), vg = gain(70); vib.frequency.value = 6.5; vib.connect(vg); vg.connect(this.squealO.frequency); vib.start(0);
    this.squealO.connect(this.squealG); this.squealO.start(0);
    // wall scrape
    this.scr = noiseChain('bandpass', 2200, 4, this.fxBus);
    this.scr.s.playbackRate.value = 0.9;
    const sl = c.createOscillator(), sg = gain(0.5); sl.frequency.value = 43; sl.connect(sg);
    const trem = gain(0.5); sg.connect(trem.gain); this.scr.g.disconnect(); this.scr.g.connect(trem); trem.connect(this.fxBus); sl.start(0);

    // --- ambience ---
    this.space={};
    for(const k of ['sea','traffic','market','birds']){
      const pan=c.createStereoPanner(),level=gain(0);
      pan.connect(level);level.connect(this.fxBus);this.space[k]={pan,level};
    }
    this.market=noiseChain('bandpass',690,1.5,this.space.market.pan);
    this.market.g.gain.value=.08;
    this.amb = { city: noiseChain('lowpass', 170, 0.7, this.space.traffic.pan), sea: noiseChain('bandpass', 520, 0.6, this.fxBus), cricket: null };
    const wl = c.createOscillator(), wg = gain(0.5); wl.frequency.value = 0.13; wl.connect(wg);
    const seaMod = gain(0.5); wg.connect(seaMod.gain); this.amb.sea.g.disconnect(); this.amb.sea.g.connect(seaMod); seaMod.connect(this.space.sea.pan); wl.start(0);
    const co = c.createOscillator(); co.frequency.value = 4300;
    const cf = mk('bandpass', 4300, 6);
    const g1 = gain(0), l1 = c.createOscillator(), l1g = gain(0.5); l1.frequency.value = 31; l1.connect(l1g); l1g.connect(g1.gain);
    const g2 = gain(0), l2 = c.createOscillator(), l2g = gain(0.5); l2.frequency.value = 2.3; l2.type = 'square'; l2.connect(l2g); l2g.connect(g2.gain);
    g1.gain.value = 0.5; g2.gain.value = 0.5;
    const cg = gain(0); co.connect(g1); g1.connect(g2); g2.connect(cf); cf.connect(cg); cg.connect(this.fxBus);
    co.start(0); l1.start(0); l2.start(0); this.amb.cricket = { g: cg };

    // --- music bus ---
    this.musicG = gain(0);
    const dly = c.createDelay(1); dly.delayTime.value = 0.27; const fb = gain(0.32), dlp = mk('lowpass', 2200);
    this.musicG.connect(this.master); this.musicG.connect(dly); dly.connect(dlp); dlp.connect(fb); fb.connect(dly); dlp.connect(this.master);
    this.pluckCache = new Map();

    this.setTime(this.time);
    if (!offline) { document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); }); this._gullLoop(); }
  }

  // ---------- per frame ----------
  update(speedMs, throttle01, opts = {}) {
    if (!this.c || this.offline) return;
    const now = performance.now() / 1000, dt = clamp(now - (this.lastT || now - 0.016), 0.001, 0.1);
    this.lastT = now;
    this._frame(dt, speedMs, throttle01, opts || {}, this.c.currentTime);
  }

  // rpm + gearbox simulation, returns state (also used by debug render)
  _sim(dt, v, thr) {
    const s = this.s;
    if (s.shift > 0) { s.shift -= dt; s.shiftAge += dt; if (s.shift <= 0) { s.shift = 0; s.dir = 0; } }
    else {
      const wheel = v * GEAR_K[s.gear];
      if (s.gear < 5 && wheel > 3300 + thr * 3000 && (thr > 0.15 || wheel > 4800)) { s.gear++; s.shift = 0.28; s.dir = 1; s.shiftAge = 0; }
      else if (s.gear > 1 && wheel < 1200 + thr * 450) { s.gear--; s.shift = 0.22; s.dir = -1; s.shiftAge = 0; }
    }
    const clutch = s.shift > 0;
    let target = v * GEAR_K[s.gear];
    if (clutch && s.dir > 0) target *= 0.94; // extra dip on upshift
    if (clutch && s.dir < 0 && s.shiftAge < 0.12) target += 450; // blip on downshift
    const free = IDLE + thr * 2800 * clamp(1 - v / 8, 0, 1); // clutch slip / revving at standstill
    target = clamp(Math.max(target, free), IDLE, REDLINE + 150);
    const tau = target > s.rpm ? (thr > 0.5 ? 0.05 : 0.11) : 0.14;
    s.rpm += (target - s.rpm) * (1 - Math.exp(-dt / tau));
    const wantLoad = clutch ? 0 : thr;
    s.load += (wantLoad - s.load) * (1 - Math.exp(-dt / 0.08));
    return s;
  }

  _frame(dt, speedMs, throttle01, opts, t) {
    const v = clamp(num(speedMs), 0, 80), thr = clamp(num(throttle01), 0, 1);
    const skid = clamp(Math.max(num(opts.skid), this.skidIn), 0, 1);
    const ext = Number.isFinite(opts.rpm);
    let s, shifting, gear;
    if (ext) { // game drives rpm/gear: follow smoothly
      s = this.s; s.rpm += (clamp(opts.rpm, 500, 7600) - s.rpm) * (1 - Math.exp(-dt / 0.025));
      shifting = !!opts.shifting; gear = clamp(Math.round(num(opts.gear)), 0, 6);
      s.load += ((shifting ? 0 : thr) - s.load) * (1 - Math.exp(-dt / 0.07));
    } else { s = this._sim(dt, v, thr); shifting = s.shift > 0; gear = s.gear; }
    const rpm = s.rpm, load = s.load, vn = v / 50;
    const set = (p, x, tc) => this._set(p, x, t, tc);
    if (this.offline) this._clock = t;
    // heat = recent high throttle (feeds pops), spool = turbo boost
    s.heat = (s.heat || 0) + (thr - (s.heat || 0)) * (1 - Math.exp(-dt / (thr > (s.heat || 0) ? 0.3 : 3)));
    s.spool = (s.spool || 0) + (load * clamp((rpm - 2000) / 4500, 0, 1) - (s.spool || 0)) * (1 - Math.exp(-dt / (load > 0.2 ? 0.3 : 0.5)));
    if ((s.prevThr || 0) > 0.6 && thr < 0.25 && s.spool > 0.3 && t - (s.lastBO || -9) > 0.5) { s.lastBO = t; this._blowoff(t, s.spool); }
    s.prevThr = thr;
    // exhaust pops on deceleration
    if (thr < 0.12 && rpm > 3500 && s.heat > 0.25 && Math.random() < dt * (rpm - 3300) / 3700 * 9 * s.heat) this._pop(t, 0.5 + 0.5 * Math.random());
    // rev limiter: fuel-cut stutter ~12 Hz
    if (opts.limiter) {
      if (!this.limOn) { this.limOn = true; this.limNext = t; }
      while (this.limNext < t + 0.1) {
        this.cut.gain.setTargetAtTime(0.2, this.limNext, 0.004); this.cut.gain.setTargetAtTime(1, this.limNext + 0.042, 0.004);
        if (Math.random() < 0.5) this._pop(this.limNext, 0.4);
        this.limNext += 1 / 12;
      }
    } else if (this.limOn) { this.limOn = false; this.cut.gain.cancelScheduledValues(t); this.cut.gain.setTargetAtTime(1, t, 0.01); }

    // crossfade between the three loops (equal power) with limited playback rates
    const x1 = clamp((rpm - 1850) / 200, 0, 1), x2 = clamp((rpm - 3700) / 1050, 0, 1);
    const w = [Math.cos(x1 * Math.PI / 2), Math.sin(x1 * Math.PI / 2) * Math.cos(x2 * Math.PI / 2), Math.sin(x2 * Math.PI / 2)];
    this.engSrc.forEach((e, i) => {
      set(e.g.gain, w[i], 0.03);
      set(e.s.playbackRate, clamp(rpm / this.loops[i].ref, 0.6, 1.6), 0.02);
    });
    // load layer: more throttle = louder, brighter
    set(this.loadG.gain, load * 0.3, 0.05);
    set(this.loadSrc.playbackRate, clamp(rpm / this.loadRef, 0.6, 1.6), 0.02);
    set(this.engLP.frequency, 600 + rpm * 0.6 + load * 1900, 0.05);
    const gearF = gear >= 1 ? 1.16 - 0.065 * (gear - 1) : 1; // low gears louder
    set(this.eng.gain, (0.18 + 0.2 * load + 0.07 * (rpm / REDLINE)) * gearF * (shifting ? 0.75 : 1), 0.04);
    set(this.growlG.gain, 0.13 * load * clamp((rpm - 2500) / 3000, 0, 1), 0.06);
    set(this.rasp.g.gain, 0.03 * load * clamp((rpm - 5200) / 1500, 0, 1), 0.06);
    set(this.turboO.frequency, 1700 + s.spool * 3800, 0.08); set(this.turboG.gain, 0.014 * Math.pow(s.spool, 1.6), 0.08);
    set(this.turboN.g.gain, 0.03 * Math.pow(s.spool, 2), 0.08);

    // drivetrain whine, tyres, wind
    set(this.whine[0].frequency, 250 + v * 38, 0.05); set(this.whine[1].frequency, 2 * (250 + v * 38), 0.05);
    set(this.whineG.gain, 0.0016 * Math.min(v, 45) * (0.4 + 0.6 * load) + 0.0008 * Math.min(v, 45), 0.1);
    set(this.roll.g.gain, 0.2 * Math.pow(vn, 0.9) * (1 + skid * 0.5), 0.1);
    set(this.roll.fl.frequency, 200 + v * 10, 0.1);
    set(this.wind.g.gain, 0.2 * vn * vn + 0.01 * vn, 0.12);
    set(this.wind.fl.frequency, 500 + v * 24, 0.12);
    // tyre squeal
    const sq = skid > 0.08 ? Math.pow(skid, 1.3) * clamp(v / 8, 0, 1) : 0;
    set(this.squealN.g.gain, 0.1 * sq, 0.05); set(this.squealG.gain, 0.05 * sq, 0.05);
    set(this.squealO.frequency, 1300 + 400 * skid + v * 5, 0.1);
    set(this.squealN.fl.frequency, 2000 + 800 * skid, 0.1);

    this.trace = { rpm, gear, load, spool: s.spool };
    return this.trace;
  }

  _now() { return this._clock != null ? this._clock : this.c.currentTime; }

  // short exhaust pop: filtered noise crack + low thump
  _pop(t, k = 1) {
    if (!this.c) return;
    this._burst(t, 0.001, 0.03 + 0.03 * Math.random(), 0.17 * k, 'bandpass', 450 + Math.random() * 900, 1.1);
    this._tone('sine', 120, t, 0.002, 0.07, 0.2 * k, 55);
    if (Math.random() < 0.4) this._burst(t + 0.03, 0.001, 0.02, 0.08 * k, 'highpass', 1800, 0.7);
  }
  // blow-off valve: air whoosh + descending flutter
  _blowoff(t, k = 0.6) {
    if (!this.c) return;
    this._burst(t, 0.01, 0.28, 0.07 + 0.07 * k, 'bandpass', 3000, 0.9);
    const o = this.c.createOscillator(), g = this.gain(), am = this.c.createOscillator(), ag = this.gain(0.5);
    o.frequency.setValueAtTime(3200, t); o.frequency.exponentialRampToValueAtTime(1300, t + 0.35);
    am.frequency.value = 22; am.connect(ag); ag.connect(g.gain); g.gain.value = 0.5 * 0.03 * k; // flutter via AM
    g.gain.setValueAtTime(0.03 * k, t); g.gain.exponentialRampToValueAtTime(0.0002, t + 0.38);
    o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + 0.4); am.start(t); am.stop(t + 0.4);
  }
  // gear change event: dir 'up' | 'down'
  shift(dir) {
    if (!this.c) return;
    const t = this._now() + 0.01, hot = (this.s.heat || 0), sp = this.s.spool || 0;
    if (dir === 'down') {
      this._tone('sine', 85, t, 0.003, 0.22, 0.4, 36);                     // deeper clunk
      this._burst(t, 0.002, 0.1, 0.18, 'lowpass', 600, 0.8);
      this._tone('triangle', 1500, t, 0.01, 0.14, 0.02, 700);              // whirr, falling
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) this._pop(t + 0.06 + i * (0.05 + Math.random() * 0.06), 0.8 - i * 0.2); // burble
    } else {
      this._tone('sine', 110, t + 0.18, 0.003, 0.14, 0.3, 50);             // clutch-in thunk
      this._burst(t + 0.18, 0.002, 0.06, 0.12, 'lowpass', 900, 0.8);
      this._tone('triangle', 600, t + 0.02, 0.02, 0.16, 0.022, 1500);      // gearbox whirr chirp
      this._blowoff(t, Math.max(0.35, sp));                                // throttle-cut pffft
      if (hot > 0.5) { this._pop(t + 0.05, 1); this._pop(t + 0.11, 0.7); if (Math.random() < 0.6) this._pop(t + 0.17, 0.5); }
    }
  }
  badShift() {
    if (!this.c) return;
    const t = this._now() + 0.01;
    this._tone('sine', 100, t, 0.002, 0.15, 0.3, 50);
    for (let i = 0; i < 9; i++) this._burst(t + i * 0.03, 0.002, 0.03, 0.1, 'bandpass', 1300 + (i % 3) * 400, 3);
    this._tone('sawtooth', 140, t, 0.01, 0.3, 0.03); this._tone('sawtooth', 203, t, 0.01, 0.3, 0.025);
  }
  limiterHit() { if (this.c) this._pop(this._now() + 0.005, 0.9); }

  skid(level01) { this.skidIn = clamp(num(level01), 0, 1); }

  scrape(level01) {
    if (!this.c || this.offline) return;
    const l = clamp(num(level01), 0, 1), t = this.c.currentTime;
    this._set(this.scr.g.gain, l > 0.02 ? 0.1 + 0.2 * l : 0, t, 0.04);
    this._set(this.scr.fl.frequency, 1500 + 2200 * l + 300 * Math.sin(t * 13), t, 0.03);
  }

  // ---------- one-shots ----------
  _env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  _tone(type, f, t, a, d, vol, f2, dest) {
    const c = this.c, o = c.createOscillator(), g = this.gain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    this._env(g, t, a, vol, d); o.connect(g); g.connect(dest || this.fxBus); o.start(t); o.stop(t + a + d + 0.05);
  }
  _burst(t, a, d, vol, type, f, q, dest) {
    const c = this.c, s = c.createBufferSource(), fl = this.mk(type, f, q), g = this.gain();
    s.buffer = this.noiseBuf; this._env(g, t, a, vol, d);
    s.connect(fl); fl.connect(g); g.connect(dest || this.fxBus); s.start(t, Math.random() * 2, a + d + 0.05);
  }

  bump(strength01) {
    if (!this.c) return;
    const s = clamp(num(strength01), 0, 1), t = this.c.currentTime;
    if (t - this.last.bump < 0.06) return; this.last.bump = t;
    this._tone('sine', 120, t, 0.004, 0.28 + 0.2 * s, 0.35 + 0.35 * s, 42);     // low thump
    this._burst(t, 0.003, 0.18 + 0.15 * s, 0.3 * s + 0.08, 'lowpass', 700 + 900 * s, 0.7);    // body noise
    if (s > 0.25) this._burst(t, 0.002, 0.1, 0.22 * s, 'bandpass', 2400, 1.2);  // crunch
    if (s > 0.5) [820, 1330, 2190, 3100].forEach((f, i) => this._tone('sine', f * (1 + 0.03 * i), t, 0.002, 0.35 + 0.1 * i, 0.05 * s / (1 + i * 0.5)));   // metal ring
    if (s > 0.75) for (let i = 0; i < 7; i++) { const tt = t + 0.02 + Math.random() * 0.25; this._tone('sine', 3500 + Math.random() * 4500, tt, 0.001, 0.05 + Math.random() * 0.08, 0.04); }  // glass
  }

  thud(kind) {
    if (!this.c) return;
    const t = this.c.currentTime;
    if (t - this.last.thud < 0.04) return; this.last.thud = t;
    if (kind === 'metal') { this._tone('sine', 160, t, 0.002, 0.12, 0.25, 70); [640, 1010, 1730].forEach((f, i) => this._tone('sine', f, t, 0.001, 0.3 - i * 0.06, 0.07)); this._burst(t, 0.001, 0.04, 0.12, 'highpass', 3000, 0.7); }
    else if (kind === 'wood') { this._tone('sine', 230, t, 0.002, 0.1, 0.3, 120); this._burst(t, 0.001, 0.06, 0.18, 'bandpass', 700, 2); }
    else if (kind === 'plastic') { this._tone('triangle', 520, t, 0.002, 0.08, 0.16, 300); this._burst(t, 0.001, 0.05, 0.13, 'bandpass', 1400, 1.5); }
    else { this._tone('sine', 150, t, 0.002, 0.09, 0.22, 80); this._burst(t, 0.001, 0.05, 0.1, 'lowpass', 900, 0.7); }
  }

  horn() {
    if (!this.c) return;
    const c = this.c, t = c.currentTime;
    if (this.last.horn) { const h = this.last.horn; h.gain.cancelScheduledValues(t); h.gain.setTargetAtTime(0, t, 0.01); }
    const wave = c.createPeriodicWave(new Float32Array(10), Float32Array.from([0, 1, 0.55, 0.4, 0.22, 0.16, 0.1, 0.06, 0.04, 0.02]));
    const g = this.gain(), bp = this.mk('peaking', 1100, 0.8), lp = this.mk('lowpass', 3800);
    bp.gain.value = 7;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.26, t + 0.025); g.gain.setValueAtTime(0.26, t + 0.44); g.gain.linearRampToValueAtTime(0, t + 0.52);
    [[415, 0], [415, 5], [523, -4], [523, 3]].forEach(([f, d]) => {
      const o = c.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = f; o.detune.value = d;
      const og = this.gain(0.5); o.connect(og); og.connect(bp); o.start(t); o.stop(t + 0.56);
    });
    bp.connect(lp); lp.connect(g); g.connect(this.fxBus); this.last.horn = g;
  }

  chime() {
    if (!this.c) return;
    const t = this.c.currentTime;
    [[784, 0], [1175, 0.13]].forEach(([f, dt]) => {
      this._tone('sine', f, t + dt, 0.004, 0.9, 0.16);
      this._tone('sine', f * 2.01, t + dt, 0.003, 0.4, 0.04);
      this._tone('sine', f * 3.97, t + dt, 0.002, 0.15, 0.015);
    });
  }

  // ---------- ambience ----------
  spatial(camera,S,driving,coast) {
    if(!this.space)return;
    const t=this.c.currentTime, pos=camera.position, right=camera.matrixWorld.elements;
    const near=(key,points,range)=>{
      let best=Infinity,pan=0;
      for(const [x,z] of points){
        const dx=x-pos.x,dz=z-pos.z,d=Math.hypot(dx,dz,pos.y);
        if(d<best){best=d;pan=(dx*right[0]+dz*right[2])/Math.max(1,d);}
      }
      this._set(this.space[key].pan.pan,clamp(pan,-1,1),t,.18);
      this._set(this.space[key].level.gain,1/(1+(best/range)**2),t,.25);
    };
    this.shore ||= Array.from({length:coast.length/2},(_,i)=>coast.slice(2*i,2*i+2));
    near('sea',this.shore,180);
    near('birds',this.shore,410);
    near('market',S.world.marks.filter(m=>['qissariya','fish_market','souq_zawiya'].includes(m.id)).map(m=>[m.x,m.z]),70);
    near('traffic',S.traffic.filter(v=>!v.off&&!v.parked).map(v=>[v.g.position.x,v.g.position.z]),65);
    this._set(this.engBus.gain,driving?this.vol.engine:0,t,.15);
  }
  setTime(i) {
    this.time = clamp(Math.round(num(i)), 0, 2);
    if (!this.c) return;
    const t = this.c.currentTime, d = this.time, a = this.amb;
    this._set(a.city.g.gain, [0.05, 0.04, 0.018][d], t, 0.6);
    this._set(a.sea.g.gain, [0.08, 0.1, 0.06][d], t, 0.6);
    this._set(a.cricket.g.gain, [0, 0.01, 0.02][d], t, 1.2);
  }
  _gullLoop() {
    const next = () => {
      setTimeout(() => { if (this.c && this.c.state === 'running' && !this.muted && this.time < 2 && Math.random() < (this.time ? 0.4 : 0.9)) this._gull(); next(); }, 5000 + Math.random() * 11000);
    };
    next();
  }
  _gull() {
    const t = this.c.currentTime + 0.05, n = 2 + Math.floor(Math.random() * 3), bp = this.mk('bandpass', 2200, 1.5); bp.connect(this.space.birds.pan);
    for (let i = 0; i < n; i++) {
      const o = this.c.createOscillator(), g = this.gain(), tt = t + i * 0.3, f = 1700 + Math.random() * 300;
      o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.8, tt); o.frequency.linearRampToValueAtTime(f * 1.15, tt + 0.07); o.frequency.exponentialRampToValueAtTime(f * 0.7, tt + 0.28);
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.012, tt + 0.04); g.gain.linearRampToValueAtTime(0, tt + 0.28);
      o.connect(g); g.connect(bp); o.start(tt); o.stop(tt + 0.3);
    }
  }

  // volumes are 0..1 multipliers: master, engine, fx (everything but engine and music), music
  setVolumes(v = {}) {
    this.vol = Object.assign(this.vol || { master: 1, engine: 1, fx: 1, music: 1 }, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clamp(num(x), 0, 1.5)])));
    if (!this.c) return;
    const t = this.c.currentTime;
    this._set(this.master.gain, this.muted ? 0 : 0.9 * this.vol.master, t, 0.05);
    this._set(this.engBus.gain, this.vol.engine, t, 0.05);
    this._set(this.fxBus.gain, this.vol.fx, t, 0.05);
    this._set(this.musicG.gain, this.musicOn ? 0.4 * this.vol.music : 0, t, 0.1);
  }

  setStation() { /* radio stations are not synthesised here */ }

  toggleMute() {
    this.muted = !this.muted;
    if (this.c) this._set(this.master.gain, this.muted ? 0 : 0.9 * this.vol.master, this.c.currentTime, 0.05);
    return this.muted;
  }

  // ---------- generative music: hijaz / nahawand, plucked oud, frame drum ----------
  toggleMusic() {
    this.musicOn = !this.musicOn;
    if (!this.c) return this.musicOn;
    const t = this.c.currentTime;
    this._set(this.musicG.gain, this.musicOn ? 0.4 * this.vol.music : 0, t, 0.3);
    clearInterval(this.musicTimer);
    if (this.musicOn) {
      this.m = { next: t + 0.1, step: 0, deg: 3, scale: [0, 1, 4, 5, 7, 8, 10, 12, 13, 16], bar: 0 };
      this.musicTimer = setInterval(() => this._musicTick(), 100);
    }
    return this.musicOn;
  }
  _pluckAt(m, t, vol) {
    let b = this.pluckCache.get(m);
    if (!b) { const d = pluck(this.sr, midi(m)); b = this.c.createBuffer(1, d.length, this.sr); b.getChannelData(0).set(d); this.pluckCache.set(m, b); }
    const s = this.c.createBufferSource(), g = this.gain(vol), lp = this.mk('lowpass', 3200); s.buffer = b; s.connect(lp); lp.connect(g); g.connect(this.musicG); s.start(t);
  }
  _musicTick() {
    const m = this.m, c = this.c;
    if (!m || !c) return;
    const eighth = 60 / 90 / 2;
    while (m.next < c.currentTime + 0.35) {
      const st = m.step % 16, t = m.next;
      if (st === 0) { // new bar: switch maqam now and then (hijaz or nahawand), keep drone on the tonic
        if (m.bar++ % 4 === 0) m.scale = Math.random() < 0.6 ? [0, 1, 4, 5, 7, 8, 10, 12, 13, 16] : [0, 2, 3, 5, 7, 8, 11, 12, 14, 15];
        this._pluckAt(50, t, 0.5);
      }
      // frame drum, maqsum pattern: dum tak . tak dum . tak .
      const p = 'DT.T D.T.'.replace(' ', '')[st % 8];
      if (p === 'D') { this._tone('sine', 150, t, 0.003, 0.22, 0.35, 62, this.musicG); this._burst(t, 0.002, 0.08, 0.08, 'lowpass', 500, 0.7, this.musicG); }
      if (p === 'T') this._burst(t, 0.001, 0.06, 0.1, 'bandpass', 2400, 1.3, this.musicG);
      // melody: random walk on the scale, resolves to the tonic at the end of a phrase
      if (st % 2 === 0 || Math.random() < 0.3) {
        if (st === 15 || (st === 14 && Math.random() < 0.5)) m.deg += Math.sign(2 - m.deg);
        else m.deg = clamp(m.deg + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)], 0, 8);
        if (Math.random() < 0.72 || st === 0) {
          const n = 57 + m.scale[m.deg];
          if (Math.random() < 0.18) this._pluckAt(n + 1, t - 0.06, 0.12); // grace note
          this._pluckAt(n, t, 0.28);
        }
      }
      m.next += eighth; m.step++;
    }
  }

  // ---------- debug: render the same graph offline and measure ----------
  // scenario 'accel': 0->120 km/h full throttle for 20 s, then lift off with a skid blip
  async _debugRender(seconds = 24, scenario = 'accel') {
    const sr = this.sr || 44100, off = new OfflineAudioContext(1, Math.ceil(seconds * sr), sr);
    const g = new GameAudio(); g._init(off, true);
    // 'engine' keeps only the engine layers, 'rest' mutes the engine (to see what else is in the mix)
    if (scenario === 'engine') [g.roll.g, g.wind.g, g.whineG, g.squealN.g, g.squealG].forEach((n) => n.disconnect());
    if (scenario === 'rest') [g.eng].forEach((n) => n.disconnect());
    const dt = 1 / 60, trace = [], ev = [];
    // manual scenario: 1->6 with clutch gaps, a limiter bounce in gear 3, then decel with pops
    const T = [2.5, 4, 5.5, 7, 9], cutAt = 8.5; let gear = 1, sh = -9, rpm = 900;
    const man = (t, gg, evs) => {
      const fullThr = t < 13 ? 1 : 0, shifting = t - sh < 0.25;
      if (gear < 6 && gear - 1 < T.length && t >= T[gear - 1] && !shifting) { sh = t; gear++; gg._clock = t; gg.shift('up'); evs.push({ t: +t.toFixed(2), ev: 'shift up -> ' + gear }); rpm *= 0.62; }
      const sv = t < 13 ? 8 + 4.5 * t : 66 - 6 * (t - 13);
      const limiter = t > 7.2 && t < 8.3;
      if (!shifting) rpm += (limiter ? 6900 - rpm : fullThr ? 1250 : -700) * (1 / 60) * (limiter ? 8 : 1);
      rpm = clamp(rpm, 850, 7000);
      return { v: Math.min(sv, 50), thr: fullThr, o: { rpm, gear, limiter, shifting } };
    };
    for (let i = 0; i * dt < seconds; i++) {
      const t = i * dt; let v, thr, skid = 0;
      if (scenario === 'manual') {
        const r = man(t, g, ev); v = r.v; thr = r.thr; const st = g._frame(dt, v, thr, r.o, t);
        if (i % 15 === 0) trace.push({ t: +t.toFixed(2), v: +v.toFixed(1), rpm: Math.round(st.rpm), gear: st.gear, spool: +st.spool.toFixed(2) });
        continue;
      }
      if (scenario !== 'idle') { if (t < 20) { v = 34 * (1 - Math.exp(-t / 8)); thr = 1; } else { v = 31 * Math.exp(-(t - 20) / 6); thr = 0; if (t > 21 && t < 22) skid = 0.7; } }
      else { v = 20; thr = 0.4; }
      const st = g._frame(dt, v, thr, { skid }, t);
      if (i % 15 === 0) trace.push({ t: +t.toFixed(2), v: +v.toFixed(1), rpm: Math.round(st.rpm), gear: st.gear });
    }
    const buf = await off.startRendering(), x = buf.getChannelData(0), per = [];
    let nan = 0, peak = 0;
    for (let i = 0; i < x.length; i++) { if (!Number.isFinite(x[i])) nan++; else peak = Math.max(peak, Math.abs(x[i])); }
    const win = new Float32Array(8192).map((_, i) => 0.5 - 0.5 * Math.cos(TWO * i / 8192));
    for (let s = 0; s < Math.floor(seconds); s++) {
      const seg = x.subarray(s * sr, (s + 1) * sr);
      let p = 0, e = 0; for (const v of seg) { p = Math.max(p, Math.abs(v)); e += v * v; }
      const mag = fftMag(Float32Array.from({ length: 8192 }, (_, i) => (x[s * sr + Math.floor(sr / 2) - 4096 + i] || 0) * win[i]));
      let sm = 0, sw = 0; mag.forEach((m, k) => { sm += m * k * sr / 8192; sw += m; });
      per.push({ s, peak: +p.toFixed(3), rmsDb: +(10 * Math.log10(e / seg.length + 1e-12)).toFixed(1), centroid: Math.round(sm / (sw || 1)) });
    }
    const loops = g.loops.map((l) => { const d = l.buf.getChannelData(0); let df = 0; for (let i = 1; i < d.length; i++) df += (d[i] - d[i - 1]) ** 2; return { ref: Math.round(l.ref), len: d.length, seamStep: +Math.abs(d[0] - d[d.length - 1]).toFixed(4), typicalStep: +Math.sqrt(df / d.length).toFixed(4), peak: +Math.max(...d.map(Math.abs)).toFixed(3) }; });
    return { peak: +peak.toFixed(3), nan, per, trace, loops, ev };
  }
}
