// Live online Arabic & Palestinian radio player for mishwar.
// Streams come from public HTTPS Icecast/Shoutcast endpoints (verified via radio-browser.info).

export const RADIO_STATIONS = [
  { id: 'off', name: 'Off', ar: 'متوقف', url: null },
  { id: 'quran', name: 'Quran Radio', ar: 'إذاعة القرآن الكريم', url: 'https://live.atyaf.co/listen/shabab/stream' },
  { id: 'gaza', name: 'Gaza Radio 106.3 FM', ar: 'راديو غزة ١٠٦.٣', url: 'https://c2.radioboss.fm:8961/stream' },
  { id: 'ajyal', name: 'Ajyal Palestine', ar: 'أجيال فلسطين', url: 'https://streamer.mada.ps:8208/ajyal' },
  { id: 'raya', name: 'Raya FM', ar: 'راية إف إم', url: 'https://rstream.hadara.ps/proxy/raya/stream' },
  { id: 'alhara', name: 'Radio alHara', ar: 'راديو الحارة', url: 'https://stream.radioalhara.net/ra' },
  { id: 'fairuz', name: 'Fairuz', ar: 'فيروز', url: 'https://stream.zeno.fm/xkhnk4vee18uv' },
  { id: 'omkalthom', name: 'Umm Kulthum', ar: 'أم كلثوم', url: 'https://stream.zeno.fm/zsgrfxg71s8uv' },
  { id: 'tarab', name: 'Sawt El Ghad · Tarab', ar: 'صوت الغد · طرب', url: 'https://sawtelghad.org:7007/;' },
];

export class LiveRadio {
  constructor() {
    this.el = new Audio();
    this.el.preload = 'none';
    this.stationId = 'off';
    this.volume = 0.5;
    this.muted = false;
    this.status = 'idle'; // idle | loading | playing | error
    this.listeners = new Set();
    this._seq = 0;

    const emit = (st) => {
      this.status = st;
      this.listeners.forEach((fn) => { try { fn(st, this.current()); } catch { /* ignore */ } });
    };
    this.el.addEventListener('playing', () => {
      if (this.stationId !== 'off') emit('playing');
    });
    this.el.addEventListener('waiting', () => {
      if (this.stationId !== 'off' && this.status !== 'idle') emit('loading');
    });
    this.el.addEventListener('error', () => {
      if (this.stationId !== 'off' && this.el.getAttribute('src')) emit('error');
    });
    this.el.addEventListener('pause', () => {
      if (this.stationId === 'off') emit('idle');
    });
  }

  onStatus(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  current() { return RADIO_STATIONS.find((s) => s.id === this.stationId) || RADIO_STATIONS[0]; }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));
    this.el.volume = this.muted ? 0 : this.volume;
  }

  setMuted(m) {
    this.muted = !!m;
    this.el.muted = this.muted;
    this.el.volume = this.muted ? 0 : this.volume;
  }

  play(id) {
    const seq = ++this._seq;
    this.stationId = id || 'off';
    const st = this.current();
    if (!st || !st.url) {
      this.stop();
      return st;
    }
    try {
      this.el.pause();
      this.el.src = st.url;
      this.el.volume = this.muted ? 0 : this.volume;
      this.el.muted = this.muted;
      this.status = 'loading';
      this.listeners.forEach((fn) => { try { fn('loading', st); } catch { /* ignore */ } });
      const p = this.el.play();
      if (p && p.catch) p.catch((err) => {
        // Ignore stale rejections or aborts caused by rapidly switching channels
        if (seq !== this._seq || err?.name === 'AbortError' || this.stationId === 'off') return;
        this.status = 'error';
        this.listeners.forEach((fn) => { try { fn('error', st); } catch { /* ignore */ } });
      });
    } catch {
      if (seq !== this._seq) return st;
      this.status = 'error';
      this.listeners.forEach((fn) => { try { fn('error', st); } catch { /* ignore */ } });
    }
    return st;
  }

  next() {
    const idx = RADIO_STATIONS.findIndex((s) => s.id === this.stationId);
    const nextSt = RADIO_STATIONS[(idx + 1) % RADIO_STATIONS.length];
    return this.play(nextSt.id);
  }

  pause() {
    if (this.stationId === 'off') return;
    try { this.el.pause(); } catch { /* ignore */ }
  }

  resume() {
    if (this.stationId === 'off') return;
    try {
      this.el.volume = this.muted ? 0 : this.volume;
      this.el.muted = this.muted;
      const p = this.el.play();
      if (p && p.catch) p.catch(() => { /* user gesture may be required */ });
    } catch { /* ignore */ }
  }

  stop() {
    this._seq++;
    this.stationId = 'off';
    try {
      this.el.pause();
      this.el.removeAttribute('src');
      this.el.load();
    } catch { /* ignore */ }
    this.status = 'idle';
    this.listeners.forEach((fn) => { try { fn('idle', RADIO_STATIONS[0]); } catch { /* ignore */ } });
  }
}

