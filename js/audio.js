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

// build one seamless engine loop for a classic inline-6 / sporty 90s sedan at refRpm
function synthEngine(sr, refRpm, o) {
  const f0 = refRpm / 20; // inline-6 firing frequency = rpm/60 * 3
  const N = 2 * Math.max(1, Math.round(f0 * o.len / 2)); // firing cycles in the loop (even)
  const Ns = Math.round(N / f0 * sr);
  const fb = (N * sr / Ns) / 3; // engine order 1 (fundamental crank freq)
  const cyc = N / 3, r = rng(o.seed), harm = new Float32Array(Ns);
  for (let h = 1; h <= 96; h++) {
    const fr = h * fb;
    if (fr > 6200) break;
    // emphasize classic inline-6 3rd/6th/9th orders + warm chesty 140Hz & raspy 680Hz exhaust resonances
    const i6 = (h % 3 === 0) ? 1.55 : (h % 2 ? o.odd : 0.72);
    let w = i6 * Math.pow(h, -o.tilt) * Math.exp(-h / o.hc);
    w *= 1 + 1.8 * Math.exp(-(((fr - 140) / 75) ** 2)) + 1.2 * Math.exp(-(((fr - 320) / 130) ** 2)) + 1.0 * Math.exp(-(((fr - 720) / 280) ** 2));
    if (w < 0.004) continue;
    const ph = r() * TWO, dp = TWO * h * cyc / Ns;
    let c = Math.cos(ph), s = Math.sin(ph); const cd = Math.cos(dp), sd = Math.sin(dp);
    const mph = r() * TWO, mdp = TWO * (1 + Math.floor(r() * 5)) / Ns;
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

// Warm double-course Arabic oud synthesis (Karplus-Strong + wooden body resonance + subtle nylon pick)
function pluck(sr, f, dur = 2.4) {
  const mkString = (freq, seed, damp) => {
    const N = Math.max(2, Math.round(sr / freq));
    const d = new Float32Array(N);
    const out = new Float32Array(Math.round(sr * dur));
    const r = rng(seed);
    // warm rounded nylon pluck excitation (lowpassed burst, no harsh buzz)
    let lp = 0;
    for (let i = 0; i < N; i++) {
      const env = Math.sin(Math.PI * i / N);
      lp += 0.28 * ((r() * 2 - 1) - lp);
      d[i] = lp * (0.45 + 0.55 * env);
    }
    let prev = 0;
    for (let i = 0, p = 0; i < out.length; i++) {
      const q = (p + 1) % N;
      const v = (0.5 * (d[p] + d[q]) * 0.72 + prev * 0.28) * damp;
      prev = v;
      d[p] = v;
      out[i] = v;
      p = q;
    }
    return out;
  };
  // classic oud double-course pair (very slight detune for authentic richness)
  const s1 = mkString(f, Math.round(f * 7) + 1, 0.9968);
  const s2 = mkString(f * 1.0022, Math.round(f * 13) + 5, 0.9958);
  const out = new Float32Array(s1.length);
  const atk = Math.round(sr * 0.008);
  const fade = Math.round(sr * 0.14);
  for (let i = 0; i < out.length; i++) {
    let v = (s1[i] * 0.62 + s2[i] * 0.38);
    if (i < atk) v *= i / atk;
    if (i > out.length - fade) v *= (out.length - i) / fade;
    out[i] = v;
  }
  // gentle wooden body lowpass to eliminate any metallic ringing
  const warm = circLP(out, Math.min(2600, f * 5.2 + 550), sr);
  const pk = rmsOf(warm) || 1;
  const g = 0.22 / pk;
  for (let i = 0; i < warm.length; i++) warm[i] *= g;
  return warm;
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

const PREPARED_SR = 48000;
const LOAD_OPT = { len: 1, seed: 44, odd: 0.4, tilt: 0.7, hc: 22, jit: 0.2, rumble: 0.3, rumbleHz: 500, noise: 0.35 };
const yieldTask = () => new Promise((resolve) => setTimeout(resolve, 0));
function makeNoise(sr) {
  const r = rng(99), out = new Float32Array(sr * 3);
  for (let i = 0; i < out.length; i++) out[i] = r() * 2 - 1;
  return out;
}
const engineTasks = (sr) => [...LOOPS.map((l) => () => synthEngine(sr, l.ref, l.opt)), () => synthEngine(sr, 3000, LOAD_OPT)];

// This same module can prepare the deterministic samples in a dedicated worker.
if (typeof DedicatedWorkerGlobalScope !== 'undefined' && globalThis instanceof DedicatedWorkerGlobalScope) {
  const loops = engineTasks(PREPARED_SR).map((build) => build());
  const noise = makeNoise(PREPARED_SR);
  postMessage({ loops, noise, sr: PREPARED_SR }, [...loops.map((l) => l.data.buffer), noise.buffer]);
}

function workerSamples() {
  return new Promise((resolve, reject) => {
    const worker = new Worker(import.meta.url, { type: 'module', name: 'mishwar-engine-audio' });
    const finish = (callback, value) => { clearTimeout(timeout); worker.terminate(); callback(value); };
    const timeout = setTimeout(() => finish(reject, new Error('Audio sample preparation timed out')), 9000);
    worker.onmessage = ({ data }) => finish(resolve, data);
    worker.onerror = (e) => { e.preventDefault(); finish(reject, new Error('Audio sample worker could not start')); };
    worker.onmessageerror = () => finish(reject, new Error('Audio samples could not be transferred'));
  });
}

// No worker support should not disable sound or put all synthesis in one task.
async function fallbackSamples() {
  const loops = [];
  for (const build of engineTasks(PREPARED_SR)) { await yieldTask(); loops.push(build()); }
  await yieldTask();
  return { loops, noise: makeNoise(PREPARED_SR), sr: PREPARED_SR };
}

export class GameAudio {
  constructor() {
    this.c = null; this.vol = { master: 1, engine: 1, fx: 1, music: 1 }; this.muted = false; this.musicOn = false; this.time = 0;
    this.s = { rpm: IDLE, gear: 1, shift: 0, dir: 0, load: 0, shiftAge: 0 };
    this.skidIn = 0; this.lastT = 0; this.last = { bump: -9, thud: -9, horn: null };
  }

  // ---------- lifecycle ----------
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.c || (this._pendingContext ||= new AC());
    this._manualPause = false;
    if (c.state === 'running') return;
    // Request playback while the user gesture is still active, before fullscreen.
    c.resume().catch(() => {});
    // Also prime the audio output for Safari, without creating a sound in the menu.
    const source = c.createBufferSource();
    source.buffer = c.createBuffer(1, 1, c.sampleRate);
    source.connect(c.destination);
    source.start();
  }
  prepare() {
    // Warm samples while the city loads. Delay fallback until sound is needed.
    return this._samples ||= workerSamples().catch(() => null);
  }
  start() {
    // The gesture only unlocks audio. Driving never waits for samples or the graph.
    this.unlock();
    if (this.c || this._starting || !this._pendingContext) return;
    const c = this._pendingContext;
    this._starting = this.prepare().then((samples) => samples || fallbackSamples()).then(async (samples) => {
      // Give the menu-to-drive DOM update a paint before connecting the graph.
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      this._init(c, false, samples);
      if (this._manualPause || document.hidden) c.suspend().catch(() => {});
    }).catch((err) => {
      this.c = null;
      c.close().catch(() => {});
      console.warn('Game audio could not start', err);
    }).finally(() => { this._pendingContext = null; this._starting = null; });
  }
  resume() {
    this._manualPause = false;
    const c = this.c || this._pendingContext;
    if (c && c.state !== 'running') return c.resume().catch(() => {});
  }
  pause() {
    this._manualPause = true;
    const c = this.c || this._pendingContext;
    if (c && c.state === 'running') return c.suspend().catch(() => {});
  }

  _set(p, v, t, tc = 0.05) { p.setTargetAtTime(num(v), t, tc); }

  _init(c, offline = false, prepared = null) {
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
    this.master.gain.value = this.muted ? 0 : 0.9 * this.vol.master;
    this.engBus = gain(this.vol.engine); this.engBus.connect(this.master);
    this.fxBus = gain(this.vol.fx); this.fxBus.connect(this.master);

    // shared noise (3 s of white)
    const sr = prepared?.sr || this.sr;
    const nb = c.createBuffer(1, sr * 3, sr);
    nb.getChannelData(0).set(prepared?.noise || makeNoise(sr));
    this.noiseBuf = nb;
    const loopSrc = (buf, rate = 1) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0); return s; };

    // --- engine: three rpm loops + load layer ---
    const [idle, mid, top, ld] = prepared?.loops || engineTasks(this.sr).map((build) => build());
    const asBuffer = (loop) => {
      const b = c.createBuffer(1, loop.data.length, sr);
      b.getChannelData(0).set(loop.data);
      return b;
    };
    this.loops = [idle, mid, top].map((e) => ({ buf: asBuffer(e), ref: e.refRpm }));
    const lb = asBuffer(ld);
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

    // --- music bus (warm pear-wood oud body + lush Mediterranean courtyard echo) ---
    this.musicG = gain(0);
    const bodyLow = mk('peaking', 235, 1.4); bodyLow.gain.value = 5.5;
    const bodyMid = mk('peaking', 560, 1.2); bodyMid.gain.value = 2.8;
    const bodyLP = mk('lowpass', 2400, 0.7);
    const dly = c.createDelay(1); dly.delayTime.value = 0.34;
    const fb = gain(0.36), dlp = mk('lowpass', 1850);
    this.musicIn = gain(1);
    this.musicIn.connect(bodyLow); bodyLow.connect(bodyMid); bodyMid.connect(bodyLP); bodyLP.connect(this.musicG);
    this.musicG.connect(this.master);
    this.musicG.connect(dly); dly.connect(dlp); dlp.connect(fb); fb.connect(dly); dlp.connect(this.master);
    this.pluckCache = new Map();

    this.setTime(this.time);
    if (!offline) {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (this.c && this.c.state === 'running') this.c.suspend().catch?.(() => {});
        } else if (!this._manualPause && this.c && this.c.state !== 'running') {
          this.c.resume().catch?.(() => {});
        }
      });
      c.addEventListener?.('statechange', () => {
        if (!document.hidden && !this._manualPause && c.state === 'interrupted') {
          c.resume().catch?.(() => {});
        }
      });
      this._gullLoop();
      this._planeLoop();
    }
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
    // heat = recent high throttle (feeds pops), spool = turbo boost (amplified by manual turbo button)
    const turboBtn = clamp(num(opts.turbo), 0, 1);
    s.heat = (s.heat || 0) + (Math.max(thr, turboBtn) - (s.heat || 0)) * (1 - Math.exp(-dt / (thr > (s.heat || 0) ? 0.25 : 2.8)));
    const wantSpool = clamp(load * clamp((rpm - 1800) / 4200, 0, 1) * 0.75 + turboBtn * 0.65, 0, 1.35);
    s.spool = (s.spool || 0) + (wantSpool - (s.spool || 0)) * (1 - Math.exp(-dt / (wantSpool > (s.spool || 0) ? 0.18 : 0.42)));
    if (((s.prevThr || 0) > 0.55 && thr < 0.28) || ((s.prevTurbo || 0) > 0.4 && turboBtn < 0.1)) {
      if (s.spool > 0.28 && t - (s.lastBO || -9) > 0.35) { s.lastBO = t; this._blowoff(t, clamp(s.spool, 0.35, 1.3)); }
    }
    s.prevThr = thr;
    s.prevTurbo = turboBtn;
    // exhaust pops on deceleration
    if (thr < 0.12 && rpm > 3200 && s.heat > 0.22 && Math.random() < dt * (rpm - 3000) / 3600 * 11 * s.heat) this._pop(t, 0.55 + 0.45 * Math.random());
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
    set(this.engLP.frequency, 650 + rpm * 0.65 + load * 2100 + turboBtn * 900, 0.05);
    const gearF = gear >= 1 ? 1.2 - 0.055 * (gear - 1) : 1; // low gears louder
    set(this.eng.gain, (0.20 + 0.22 * load + 0.09 * (rpm / REDLINE) + 0.08 * turboBtn) * gearF * (shifting ? 0.58 : 1), 0.032);
    set(this.growlG.gain, (0.17 * load + 0.12 * turboBtn) * clamp((rpm - 2100) / 2800, 0, 1), 0.05);
    set(this.rasp.g.gain, (0.045 * load + 0.05 * turboBtn) * clamp((rpm - 4600) / 1600, 0, 1), 0.05);
    set(this.turboO.frequency, 1900 + s.spool * 4600, 0.06); set(this.turboG.gain, 0.032 * Math.pow(s.spool, 1.35), 0.06);
    set(this.turboN.g.gain, 0.065 * Math.pow(s.spool, 1.55), 0.06);
    set(this.turboN.fl.frequency, 2400 + s.spool * 2600, 0.08);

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
  // blow-off valve: crisp pressurized air whoosh + iconic "stu-tu-tu-tu" turbo flutter
  _blowoff(t, k = 0.75) {
    if (!this.c) return;
    const amp = clamp(k, 0.3, 1.35);
    // main compressed air release whoosh
    this._burst(t, 0.008, 0.26, 0.11 * amp, 'bandpass', 3200, 1.1);
    this._burst(t + 0.01, 0.01, 0.18, 0.08 * amp, 'highpass', 4500, 0.8);
    // classic rhythmic compressor surge flutter: stu-tu-tu-tu-tu!
    const pulses = amp > 0.7 ? 5 : 4;
    for (let i = 0; i < pulses; i++) {
      const pt = t + i * (0.056 + i * 0.004);
      const decay = Math.pow(0.7, i);
      this._burst(pt, 0.003, 0.042, 0.14 * amp * decay, 'bandpass', 2400 - i * 240, 2.2);
      this._tone('triangle', 2600 - i * 280, pt, 0.002, 0.04, 0.04 * amp * decay, 1500 - i * 160);
    }
  }
  // metallic gated manual shifter "snick-clack"
  _gateClick(t, pitch = 1, vol = 0.18) {
    this._burst(t, 0.001, 0.022, vol, 'bandpass', 2100 * pitch, 2.6);
    this._tone('sine', 420 * pitch, t, 0.001, 0.032, vol * 0.55, 190 * pitch);
    this._burst(t + 0.048, 0.001, 0.028, vol * 1.15, 'bandpass', 1750 * pitch, 2.8);
    this._tone('sine', 340 * pitch, t + 0.048, 0.001, 0.038, vol * 0.7, 130 * pitch);
  }
  // gear change event: dir 'up' | 'down' (visceral shift bark + gated clack + stututu + clutch lock)
  shift(dir) {
    if (!this.c) return;
    const t = this._now() + 0.005, hot = (this.s.heat || 0), sp = Math.max(0.42, this.s.spool || 0);
    if (dir === 'down') {
      // crisp rev-match throttle blip roar
      this._tone('sawtooth', 160, t + 0.01, 0.015, 0.13, 0.09, 320, this.engBus);
      this._burst(t + 0.01, 0.01, 0.13, 0.22, 'bandpass', 620, 1.0, this.engBus);
      // metallic gate clack
      this._gateClick(t, 0.88, 0.22);
      // deeper solid synchro + clutch lock clunk
      this._tone('sine', 96, t + 0.06, 0.003, 0.22, 0.45, 34);
      this._burst(t + 0.06, 0.002, 0.11, 0.22, 'lowpass', 640, 0.9);
      this._tone('triangle', 1480, t + 0.02, 0.01, 0.16, 0.028, 620);
      // rich multi-pop exhaust overrun burble
      const n = 3 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        this._pop(t + 0.09 + i * (0.048 + Math.random() * 0.045), 0.95 - i * 0.16);
      }
    } else {
      // upshift ignition-cut bark / exhaust brap
      this._burst(t, 0.002, 0.07, 0.28, 'bandpass', 480, 0.9, this.engBus);
      this._tone('sine', 145, t, 0.002, 0.09, 0.34, 62);
      // metallic gated shifter snick-clack
      this._gateClick(t + 0.015, 1.08, 0.2);
      // turbo blow-off flutter on throttle lift
      this._blowoff(t + 0.01, sp);
      // crisp gearbox whine chirp
      this._tone('triangle', 680, t + 0.02, 0.018, 0.15, 0.03, 1650);
      // solid clutch-in torque lock thump
      this._tone('sine', 112, t + 0.155, 0.003, 0.15, 0.42, 46);
      this._burst(t + 0.155, 0.002, 0.07, 0.18, 'lowpass', 880, 0.9);
      // gunshot exhaust pop when hot or boosting
      if (hot > 0.35 || sp > 0.55) {
        this._pop(t + 0.035, 1.1);
        this._pop(t + 0.095, 0.78);
        if (Math.random() < 0.65) this._pop(t + 0.15, 0.55);
      }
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
  // ---------- ambient Gaza sky aircraft: periodic reconnaissance drone ("zanana") & distant military jet ----------
  _planeLoop() {
    const schedule = (delayMs) => {
      setTimeout(() => {
        if (this.c && this.c.state === 'running' && !this.muted) {
          const kind = Math.random() < 0.68 ? 'drone' : 'jet';
          this.triggerPlane(kind);
        }
        schedule(32000 + Math.random() * 42000);
      }, delayMs);
    };
    // first authentic overhead reconnaissance flyover shortly after start
    schedule(12000 + Math.random() * 8000);
  }
  triggerPlane(kind = 'drone') {
    if (!this.c || this.offline) return;
    const c = this.c, t = c.currentTime + 0.05;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const dur = kind === 'drone' ? 24 : 9.5;
    if (this.onPlane) try { this.onPlane(kind, dur, dir); } catch { /* ignore */ }
    const pan = c.createStereoPanner();
    pan.pan.setValueAtTime(-dir * 0.78, t);
    pan.pan.linearRampToValueAtTime(dir * 0.78, t + dur);
    pan.connect(this.fxBus);

    if (kind === 'drone') {
      // Authentic high-altitude reconnaissance drone ("zanana") buzzing propeller hum:
      // dual slightly detuned fundamentals create the signature beating harmonic drone overhead.
      const g = this.gain(0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.052, t + dur * 0.28);
      g.gain.setValueAtTime(0.058, t + dur * 0.55);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      const bp = this.mk('bandpass', 285, 2.2);
      const bp2 = this.mk('bandpass', 570, 1.8);
      const lp = this.mk('lowpass', 920, 0.7);
      bp.connect(lp); bp2.connect(lp); lp.connect(g); g.connect(pan);
      const f0 = 136 + Math.random() * 14;
      [1, 1.008, 2.0, 2.015, 3.01].forEach((m, idx) => {
        const o = c.createOscillator();
        o.type = idx < 2 ? 'sawtooth' : 'triangle';
        o.frequency.setValueAtTime(f0 * m * 1.025, t);
        o.frequency.linearRampToValueAtTime(f0 * m * 0.96, t + dur);
        const og = this.gain(idx < 2 ? 0.32 : idx < 4 ? 0.16 : 0.08);
        o.connect(og); og.connect(idx < 2 ? bp : bp2);
        o.start(t); o.stop(t + dur + 0.1);
      });
      // subtle rotor chop amplitude modulation
      const lfo = c.createOscillator(), lg = this.gain(0.013);
      lfo.frequency.value = 17.5 + Math.random() * 2.5;
      lfo.connect(lg); lg.connect(g.gain);
      lfo.start(t); lfo.stop(t + dur + 0.1);
      // faint high-altitude air hiss
      const s = c.createBufferSource();
      s.buffer = this.noiseBuf; s.loop = true;
      const nbp = this.mk('bandpass', 620, 1.4), ng = this.gain(0.018);
      s.connect(nbp); nbp.connect(ng); ng.connect(g);
      s.start(t, Math.random()); s.stop(t + dur + 0.1);
    } else {
      // Distant military jet flyover: sweeping rumble + doppler whoosh
      const g = this.gain(0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + dur * 0.42);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const s = c.createBufferSource();
      s.buffer = this.noiseBuf; s.loop = true;
      const bp = this.mk('bandpass', 680, 0.8);
      bp.frequency.setValueAtTime(920, t);
      bp.frequency.exponentialRampToValueAtTime(210, t + dur);
      const rumble = this.mk('lowpass', 180, 1.2);
      const rg = this.gain(0.85);
      s.connect(bp); bp.connect(g);
      s.connect(rumble); rumble.connect(rg); rg.connect(g);
      g.connect(pan);
      s.start(t, Math.random()); s.stop(t + dur + 0.2);
      // distant turbine whine doppler
      const o = c.createOscillator(), og = this.gain(0);
      o.type = 'sine';
      o.frequency.setValueAtTime(420, t);
      o.frequency.exponentialRampToValueAtTime(165, t + dur);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime(0.012, t + dur * 0.42);
      og.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(og); og.connect(pan);
      o.start(t); o.stop(t + dur + 0.1);
    }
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

  // ---------- soulful Arabic oud music: composed Maqam Hijaz & Nahawand taqsim + gentle maqsum ----------
  toggleMusic() {
    this.musicOn = !this.musicOn;
    if (!this.c) return this.musicOn;
    const t = this.c.currentTime;
    this._set(this.musicG.gain, this.musicOn ? 0.52 * this.vol.music : 0, t, 0.3);
    clearInterval(this.musicTimer);
    if (this.musicOn) {
      this.m = { next: t + 0.1, step: 0, phrase: 0, mode: 0 };
      this.musicTimer = setInterval(() => this._musicTick(), 100);
    }
    return this.musicOn;
  }
  _pluckAt(m, t, vol) {
    let b = this.pluckCache.get(m);
    if (!b) { const d = pluck(this.sr, midi(m)); b = this.c.createBuffer(1, d.length, this.sr); b.getChannelData(0).set(d); this.pluckCache.set(m, b); }
    const s = this.c.createBufferSource(), g = this.gain(vol), lp = this.mk('lowpass', 2600);
    s.buffer = b; s.connect(lp); lp.connect(g); g.connect(this.musicIn || this.musicG); s.start(t);
  }
  _musicTick() {
    const m = this.m, c = this.c;
    if (!m || !c || !this.musicOn || c.state !== 'running') return;
    // Expressive D Hijaz & D Nahawand composed melodic phrases (16 eighth-note steps per phrase; null = rest)
    const HIJAZ = [
      // rising Hijaz opening
      [0, null, 1, 4, 5, null, 4, null, 7, null, 5, 4, 5, null, 4, null],
      // classic descending Hijaz cadence
      [8, null, 7, 5, 4, null, 1, null, 4, null, 1, 0, 0, null, null, null],
      // high expressive call
      [7, null, 8, 10, 12, null, 10, 8, 7, null, 5, 4, 5, null, null, null],
      // peaceful resolution
      [4, null, 5, 4, 1, null, 0, null, -2, null, 0, null, 0, null, null, null],
    ];
    const NAHAWAND = [
      // warm Nahawand motif
      [0, null, 2, 3, 5, null, 7, null, 5, null, 3, 2, 3, null, null, null],
      // lyrical descending answer
      [7, null, 8, 7, 5, null, 3, null, 5, null, 3, 2, 0, null, null, null],
      // soaring upper phrase
      [7, null, 10, 8, 7, null, 5, 3, 2, null, 3, 5, 3, null, null, null],
      // gentle landing on tonic
      [3, null, 2, 0, -2, null, 0, null, 0, null, null, null, null, null, null, null],
    ];
    const eighth = 60 / 82 / 2; // relaxed, nostalgic coastal tempo
    while (m.next < c.currentTime + 0.4) {
      const st = m.step % 16, t = m.next;
      if (st === 0) {
        if (m.phrase > 0 && m.phrase % 4 === 0) m.mode = 1 - m.mode;
        // Deep resonant bass oud drone (qarar) on D2 (50) and A2 (57)
        const bass = (m.phrase % 4 === 2) ? 55 : (m.phrase % 2 === 0 ? 50 : 57);
        this._pluckAt(bass, t, 0.34);
      }
      if (st === 8) {
        this._pluckAt(m.phrase % 2 === 0 ? 57 : 50, t, 0.2);
      }
      // Subtle warm frame drum (maqsum: Dum Tek - Tek Dum - Tek -)
      const pat = 'D T . T D . T .'.replace(/ /g, '')[st % 8];
      if (pat === 'D') {
        this._tone('sine', 128, t, 0.004, 0.26, 0.22, 54, this.musicG);
        this._burst(t, 0.003, 0.09, 0.045, 'lowpass', 420, 0.8, this.musicG);
      } else if (pat === 'T') {
        this._burst(t, 0.002, 0.055, 0.05, 'bandpass', 2100, 1.5, this.musicG);
      }
      // Play composed soulful oud phrase with subtle human velocity & occasional ornament
      const phrases = m.mode === 0 ? HIJAZ : NAHAWAND;
      const noteOff = phrases[m.phrase % phrases.length][st];
      if (noteOff !== null) {
        const pitch = 62 + noteOff; // D4 base
        const vel = 0.22 + (st % 4 === 0 ? 0.07 : 0) + (Math.random() - 0.5) * 0.03;
        if (st % 4 === 2 && Math.random() < 0.28) {
          this._pluckAt(pitch + 1, t - 0.048, vel * 0.42); // soft grace note
        }
        this._pluckAt(pitch, t, vel);
      }
      m.next += eighth;
      m.step++;
      if (m.step % 16 === 0) m.phrase++;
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
