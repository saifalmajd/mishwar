// UI layer for mishwar: persisted settings, settings sheet, menu, onboarding, hints, toasts, pause and removal screens.
// No gradients anywhere: flat colours and surface steps only.
import { t, has, lang, digits, pick, setLang } from './i18n.js';
import { RADIO_STATIONS } from './radio.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const isTouch = () => matchMedia('(pointer:coarse)').matches;


/* ---------------------------------------------------------------- settings store */
const SKEY = 'mishwar.settings.v3';
export const GFX = [
  { shadows: true, ao: false, shadowMap: 1024, pr: 1 },
  { shadows: true, ao: false, shadowMap: 2048, pr: 1.25 },
  { shadows: true, ao: true, shadowMap: 4096, pr: 1.75 },
  { shadows: true, ao: true, shadowMap: 4096, pr: 2.5 },
];
const defaultGfx = isTouch() ? 0 : 3;
export const DEFAULTS = {
  gfx: defaultGfx, shadows: GFX[defaultGfx].shadows, ao: GFX[defaultGfx].ao,
  master: 1, engine: 1, fx: 1, music: 0.8,
  radio: 'off', radioVolume: 0.5,
  gearbox: isTouch() ? 'auto' : 'manual', steer: 1, shake: true, keysHint: true,
  units: 'kmh', minimap: true, speedo: 'dial',
  traffic: 1, peds: 1, time: 0,
};
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const saved = load(SKEY, {});
const data = { ...DEFAULTS, ...saved };
// Earlier builds shared the music and radio slider. Keep any custom shared level.
if (!Number.isFinite(saved.radioVolume) && Number.isFinite(saved.music) && saved.music >= 0 && saved.music <= 1 && saved.music !== DEFAULTS.music) data.radioVolume = saved.music;
const subs = new Set();
export const settings = {
  get: (k) => data[k],
  all: () => data,
  set(k, v) { if (data[k] === v) return; data[k] = v; save(SKEY, data); subs.forEach((f) => f(k, v)); },
  // changing the tier resets shadows and AO to what that tier means
  setGfx(i) { data.gfx = i; data.shadows = GFX[i].shadows; data.ao = GFX[i].ao; save(SKEY, data); for (const k of ['gfx', 'shadows', 'ao']) subs.forEach((f) => f(k, data[k])); },
  reset() { for (const k in DEFAULTS) data[k] = DEFAULTS[k]; save(SKEY, data); for (const k in DEFAULTS) subs.forEach((f) => f(k, data[k])); },
  on(f) { subs.add(f); },
};

/* ---------------------------------------------------------------- icons (flat line art) */
const IC = {
  pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4l13 8-13 8z"/>',
  cruise: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M3 12h7M14 12h7M12 14v7"/>',
  job: '<path d="M4 15l1.6-5.2A2 2 0 0 1 7.5 8.4h9a2 2 0 0 1 1.9 1.4L20 15M3 15h18v4H3zM9.5 5h5v3.4h-5z"/><circle cx="7.5" cy="17" r=".6"/><circle cx="16.5" cy="17" r=".6"/>',
  time: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>',
  photo: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  camera: '<path d="M3 7h12v10H3zM15 10.5l6-3.5v10l-6-3.5"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  close: '<path d="M5 5l14 14M19 5L5 19"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17.2h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M5 13l3-4 5-1 3 5 4 1M13 8l-3 8-5 5m6-8 5 4 1 5"/>',
  fly: '<path d="M3 11 21 3l-8 18-2-8zM11 13 21 3"/>',
  roam: '<circle cx="12" cy="12" r="9"/><path d="M15.7 8.3l-2.1 5.3-5.3 2.1 2.1-5.3z"/>',
  scenic: '<path d="M3 19h18M6 19a6 6 0 0 1 12 0M12 5v3M4.6 10.2l2 1.8M19.4 10.2l-2 1.8"/>',
  places: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  restart: '<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.2h4.2"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  walker: '<circle cx="12" cy="4.6" r="1.8"/><path d="M12 8v6M9 21l3-7 3 7M8 11l4-2.4 4 2.4"/>',
  heart: '<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.7A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/>',
  horn: '<path d="M4 9h4l10-5v16L8 15H4zM8 15l1.5 5.5"/>',
  nav: '<path d="M12 3.5l6.5 16-6.5-3.8-6.5 3.8z"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', up: '<path d="M5 15l7-7 7 7"/>', down: '<path d="M5 9l7 7 7-7"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  gfx: '<rect x="3" y="5" width="18" height="12" rx="1"/><path d="M8 21h8M12 17v4"/>',
  ctrl: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M3 12h7M14 12h7M12 14v7"/>',
  hud: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 15h18M8 15v5"/>',
  world: '<path d="M3 20h18M5 20V9l5-3v14M10 20V4l9 4v12M14 12h2M14 16h2"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.2h.01"/>',
  github: '<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 10-12h-7z"/>',
  gas: '<path d="M12 19V5M6 11l6-6 6 6"/><path d="M7 20h10"/>',
  brake: '<rect x="6" y="4" width="12" height="16" rx="3"/><path d="M9 9h6M9 13h6"/>',
  rotate: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 18h.01M3 12a9 9 0 0 1 9-9l-2 2M21 12a9 9 0 0 1-9 9l2-2"/>',
};
export const icon = (n, s = 24) => `<svg data-i="${n}" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
const paintIcons = (root = document) => { for (const e of root.querySelectorAll('[data-ic]')) e.innerHTML = icon(e.dataset.ic, +e.dataset.s || 24); };

/* ---------------------------------------------------------------- controls */
function mkSeg(key, opts, get, set) {
  const w = el('div', 'seg'); w.setAttribute('role', 'radiogroup');
  const draw = () => { for (const b of w.children) { const on = String(b.dataset.v) === String(get()); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); } };
  for (const [v, label] of opts) { const b = el('button', null, label); b.type = 'button'; b.dataset.v = v; b.setAttribute('role', 'radio'); b.onclick = () => { set(v); draw(); }; w.append(b); }
  draw();
  return w;
}
function mkSwitch(get, set) {
  // always drawn left-to-right (knob right = on) in both languages, with the word on the track, so the state never depends on reading direction
  const b = el('button', 'switch'); b.type = 'button'; b.setAttribute('role', 'switch'); b.dir = 'ltr';
  const tx = el('span', 'sw-t'), kn = el('i'); b.append(tx, kn);
  const draw = () => { const on = !!get(); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); tx.textContent = t(on ? 'on2' : 'off2'); };
  b.onclick = () => { set(!get()); draw(); };
  draw();
  return b;
}
function mkSlider(get, set, { min = 0, max = 1, step = 0.05, fmt = (v) => digits(Math.round(v * 100)) + '%' } = {}) {
  const w = el('div', 'slider'); w.tabIndex = 0; w.setAttribute('role', 'slider'); w.setAttribute('aria-valuemin', min); w.setAttribute('aria-valuemax', max);
  const trk = el('div', 'trk'), fill = el('div', 'fill'), thumb = el('div', 'thumb'), out = el('output');
  trk.append(fill, thumb); w.append(trk, out);
  const draw = () => { const v = get(), p = ((v - min) / (max - min)) * 100; fill.style.width = p + '%'; thumb.style.insetInlineStart = p + '%'; out.textContent = fmt(v); w.setAttribute('aria-valuenow', v); };
  const snap = (v) => clamp(Math.round(v / step) * step, min, max);
  const fromX = (x) => { const r = trk.getBoundingClientRect(); let q = (x - r.left) / r.width; if (getComputedStyle(w).direction === 'rtl') q = 1 - q; return snap(min + clamp(q, 0, 1) * (max - min)); };
  let down = false;
  w.addEventListener('pointerdown', (e) => { down = true; w.setPointerCapture(e.pointerId); set(fromX(e.clientX)); draw(); e.preventDefault(); });
  w.addEventListener('pointermove', (e) => { if (down) { set(fromX(e.clientX)); draw(); } });
  for (const ev of ['pointerup', 'pointercancel']) w.addEventListener(ev, () => { down = false; });
  w.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!d) return;
    const rtl = getComputedStyle(w).direction === 'rtl';
    set(snap(get() + (e.key.includes('Left') || e.key.includes('Right') ? (rtl ? -d : d) : d) * step)); draw(); e.preventDefault();
  });
  draw();
  return w;
}

/* ---------------------------------------------------------------- the UI */
export function initUI(ctx) {
  const root = document.body;
  const S = () => ctx.S();
  const kt = (k) => (isTouch() && has(k + 'T_') ? t(k + 'T_') : t(k));
  const hintText = (k) => (isTouch() && has(k + 'T') ? t(k + 'T') : t(k));
  paintIcons();

  /* ----- toasts and banner ----- */
  const toasts = el('div'); toasts.id = 'toasts'; toasts.setAttribute('aria-live', 'polite');
  const banner = el('div'); banner.id = 'banner'; banner.hidden = true; banner.setAttribute('role', 'alert');
  root.append(toasts, banner);
  function toast(text, { kind = 'info', ms = 4200, ic } = {}) {
    while (toasts.children.length >= 3) toasts.firstChild.remove();
    const d = el('div', 'toast ' + kind);
    if (ic) { const i = el('span', 'ti'); i.innerHTML = icon(ic); d.append(i); }
    d.append(el('span', 'tx', text));
    toasts.append(d);
    setTimeout(() => d.classList.add('out'), ms);
    setTimeout(() => d.remove(), ms + 400);
  }
  let bannerT;
  function showBanner(title, sub, ms = 4200) {
    banner.replaceChildren(el('b', null, title), el('span', null, sub || ''));
    banner.hidden = false; banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop');
    clearTimeout(bannerT); bannerT = setTimeout(() => (banner.hidden = true), ms);
  }

  /* ----- one-time hints that fade ----- */
  const seen = new Set(load('mishwar.hints', []));
  function hint(id, text) {
    if (seen.has(id)) return false;
    seen.add(id); save('mishwar.hints', [...seen]);
    toast(text, { kind: 'hint', ms: 5200, ic: 'info' });
    return true;
  }
  let still = 0, played = 0, highRevT = 0, lastRedlineT = -99;

  /* ----- modal plumbing ----- */
  const modals = [];
  const modalOpen = () => modals.some((m) => !m.hidden);
  function mkModal(id, cls) { const m = el('div', 'modal ' + (cls || '')); m.id = id; m.hidden = true; root.append(m); modals.push(m); return m; }
  function show(m, focusSel) { m.hidden = false; requestAnimationFrame(() => { m.classList.add('open'); $(focusSel || 'button', m)?.focus({ preventScroll: true }); }); }
  function hide(m) { m.classList.remove('open'); m.hidden = true; }

  /* ----- pause ----- */
  const pause = mkModal('pause', 'scrim');
  function buildPause() {
    const p = el('div', 'panel pause-panel');
    p.append(el('h2', null, t('paused')));
    const list = el('div', 'plist');
    const add = (ic, label, fn, cls) => { const b = el('button', 'pbtn ' + (cls || '')); b.type = 'button'; const i = el('span', 'pi'); i.innerHTML = icon(ic); b.append(i, el('span', null, label)); b.onclick = fn; list.append(b); return b; };
    add('play', t('resume'), () => ctx.actions.resume(), 'pri');
    add('settings', t('settings'), () => openSettings());
    add('help', t('howto'), () => runTutorial());
    add('restart', t('restart'), () => { ctx.actions.resume(); ctx.restart(); });
    add('home', t('toMenu'), () => { hidePause(); ctx.actions.menu(); });
    p.append(list);
    pause.replaceChildren(p);
  }
  function showPause() { buildPause(); show(pause, '.pri'); }
  function hidePause() { hide(pause); }
  pause.addEventListener('click', (e) => { if (e.target === pause) ctx.actions.resume(); });

  /* ----- settings sheet ----- */
  const sheet = mkModal('settings', 'scrim sheetwrap');
  let tab = 'general';
  const SECTIONS = [['actions', 'tabActions', 'more'], ['radio', 'tabRadio', 'music'], ['general', 'tabGeneral', 'globe'], ['gfx', 'tabGfx', 'gfx'], ['sound', 'tabSound', 'sound'], ['controls', 'tabControls', 'ctrl'], ['hud', 'tabHud', 'hud'], ['world', 'tabWorld', 'world'], ['about', 'tabAbout', 'info']];
  const row = (label, desc, control, wide) => {
    const r = el('div', 'srow' + (wide ? ' wide' : '')), l = el('div', 'sl');
    l.append(el('b', null, label));
    if (desc) l.append(el('small', null, desc));
    if (['slider', 'switch', 'radiogroup'].includes(control.getAttribute('role'))) control.setAttribute('aria-label', label);
    r.append(l, control);
    return r;
  };
  const S_ = (k) => settings.get(k);
  const seg = (k, opts, after) => mkSeg(k, opts, () => S_(k), (v) => { settings.set(k, typeof DEFAULTS[k] === 'number' ? +v : v); after?.(); });
  const sw = (k) => mkSwitch(() => S_(k), (v) => settings.set(k, v));
  const sl = (k, o) => mkSlider(() => S_(k), (v) => settings.set(k, v), o);
  const btn = (label, fn, cls) => { const b = el('button', 'btn ' + (cls || ''), label); b.type = 'button'; b.onclick = fn; return b; };
  const paintRadioStatus = (node, st, station) => {
    const key = { playing: 'radioStatusPlaying', loading: 'radioStatusLoading', error: 'radioStatusError' }[st] || 'radioStatusIdle';
    node.textContent = station && station.id !== 'off' ? `${lang === 'ar' ? station.ar : station.name} · ${t(key)}` : t(key);
    node.dataset.st = st || 'idle';
  };
  const sections = {
    actions: () => {
      const grid = el('div', 'plist');
      const addAct = (ic, label, fn, active) => {
        const b = el('button', 'pbtn' + (active ? ' pri' : ''));
        b.type = 'button';
        const i = el('span', 'pi'); i.innerHTML = icon(ic);
        b.append(i, el('span', null, label));
        b.onclick = () => { fn(); renderSection(); };
        grid.append(b);
      };
      addAct('camera', t('btnCamera'), () => { closeSettings(); ctx.actions.camera(); });
      addAct('time', t('time'), () => { ctx.actions.time(); });
      addAct('cruise', t('btnCruise'), () => { closeSettings(); ctx.actions.cruise(); }, S()?.cruise);
      addAct('job', t('btnJob'), () => { closeSettings(); ctx.actions.job(); }, $('#jobBtn')?.classList.contains('on'));
      addAct('map', t('btnMap'), () => { closeSettings(); ctx.actions.map(); });
      addAct('photo', t('btnPhoto'), () => { closeSettings(); $('#photoBtn')?.click(); });
      addAct('places', t('btnPassport'), () => { closeSettings(); ctx.passport(); });
      addAct('horn', t('btnHorn'), () => { ctx.actions.horn(); });
      addAct('music', t('btnSynthMusic'), () => { ctx.actions.music(); }, S()?.musicOn);
      addAct('mute', t('btnMute'), () => { ctx.actions.mute(); });
      addAct('restart', t('restart'), () => { closeSettings(); ctx.restart(); });
      return [grid];
    },
    radio: () => {
      const statusEl = el('div', 'radio-status');
      statusEl.setAttribute('role', 'status');
      paintRadioStatus(statusEl, ctx.radio?.status, ctx.radio?.current());
      const list = el('div', 'plist');
      for (const st of RADIO_STATIONS) {
        const active = S_('radio') === st.id;
        const b = el('button', 'pbtn' + (active ? ' pri' : ''));
        b.type = 'button'; b.setAttribute('aria-pressed', active);
        const i = el('span', 'pi'); i.innerHTML = icon(st.id === 'off' ? 'mute' : 'music');
        const tx = el('span', 'pt');
        tx.append(el('b', null, lang === 'ar' ? st.ar : st.name));
        if (st.url) tx.append(el('small', null, lang === 'ar' ? st.name : st.ar));
        b.append(i, tx);
        b.onclick = () => {
          settings.set('radio', st.id);
          ctx.radio?.play(st.id);
          paintRadioStatus(statusEl, ctx.radio?.status, st);
          for (const option of list.children) {
            option.classList.toggle('pri', option === b);
            option.setAttribute('aria-pressed', option === b);
          }
        };
        list.append(b);
      }
      return [
        row(t('lblRadio'), t('descRadio'), statusEl, true),
        row(t('lblRadioVol'), null, sl('radioVolume')),
        list,
      ];
    },
    general: () => [
      row(t('lblLang'), null, mkSeg('lang', [['ar', 'العربية'], ['en', 'English']], () => lang, (v) => { if (v !== lang) ctx.setLang(v); })),
      row(t('lblUnits'), null, seg('units', [['kmh', t('unitKmh')], ['mph', t('unitMph')]])),
      row(t('lblTutorial'), t('descTutorial'), btn(t('btnTutorial'), () => { closeSettings(); runTutorial(); }, 'pri')),
      row(t('lblWelcome'), null, btn(t('btnWelcome'), () => { closeSettings(); showWelcome(); })),
    ],
    gfx: () => [
      row(t('lblGfx'), t('descGfx'), seg('gfx', [0, 1, 2, 3].map((i) => [i, t('gfx' + i)]), () => { settings.setGfx(S_('gfx')); renderSection(); }), true),
      row(t('lblShadows'), t('descShadows'), sw('shadows')),
      row(t('lblAO'), t('descAO'), sw('ao')),
    ],
    sound: () => [
      row(t('lblMaster'), null, sl('master')),
      row(t('lblEngine'), null, sl('engine')),
      row(t('lblFx'), null, sl('fx')),
      row(t('lblMusic'), t('descMusic'), sl('music')),
    ],
    controls: () => [
      row(t('lblGearbox'), t('descGearbox'), seg('gearbox', [['manual', t('manual')], ['auto', t('auto')]]), true),
      row(t('lblSteer'), t('descSteer'), sl('steer', { min: 0.5, max: 1.5, step: 0.05 })),
      row(t('lblShake'), t('descShake'), sw('shake')),
      row(t('lblKeys'), t('descKeys'), sw('keysHint')),
    ],
    hud: () => [
      row(t('lblMinimap'), null, sw('minimap')),
      row(t('lblSpeedo'), null, seg('speedo', [['dial', t('speedoDial')], ['digital', t('speedoDigital')]])),
      row(t('lblUnits'), null, seg('units', [['kmh', t('unitKmh')], ['mph', t('unitMph')]])),
    ],
    world: () => [
      row(t('lblTraffic'), null, sl('traffic', { min: 0, max: 1, step: 0.1 })),
      row(t('lblPeds'), S()?.people?.setDensity ? null : t('descPedsReload'), sl('peds', { min: 0.2, max: 1.5, step: 0.1 })),
      row(t('lblTime'), t('descTime'), seg('time', [[0, t('time0')], [1, t('time1')], [2, t('time2')]], () => ctx.applyTime?.()), true),
    ],
    about: () => {
      const a = el('div', 'about');
      const osm = el('a', null, t('creditsLink')); osm.href = 'https://www.openstreetmap.org/copyright'; osm.target = '_blank'; osm.rel = 'noopener';
      const gh = el('a', null, 'GitHub · @saifalmajd'); gh.href = 'https://github.com/saifalmajd'; gh.target = '_blank'; gh.rel = 'noopener';
      const li = el('a', null, `LinkedIn · ${t('creatorName')}`); li.href = 'https://www.linkedin.com/in/saif-almajd/'; li.target = '_blank'; li.rel = 'noopener';
      const repo = el('a', null, 'github.com/saifalmajd/mishwar'); repo.href = 'https://github.com/saifalmajd/mishwar'; repo.target = '_blank'; repo.rel = 'noopener';
      const links = el('p', 'about-links'); links.append(gh, document.createTextNode('  ·  '), li);
      a.append(
        el('h3', null, t('lblAbout')), el('p', null, t('aboutText')),
        el('h3', null, t('lblCreator')), el('p', null, t('creatorName')), links,
        el('h3', null, t('lblContribute')), el('p', null, t('contributeText')), repo,
        el('h3', null, t('lblCredits')), el('p', null, t('creditsFull')), osm
      );
      return [a, btn(t('setReset'), () => { settings.reset(); renderSection(); }, 'danger')];
    },
  };
  function renderSection() {
    const body = $('.sbody', sheet);
    if (!body) return;
    body.replaceChildren(...sections[tab]());
    for (const b of $('.stabs', sheet).children) b.classList.toggle('on', b.dataset.tab === tab);
    body.scrollTop = 0;
  }
  function buildSettings() {
    const w = el('aside', 'sheet'); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    const head = el('header', 'shead');
    const x = el('button', 'ib'); x.type = 'button'; x.innerHTML = icon('close'); x.setAttribute('aria-label', t('close')); x.onclick = closeSettings;
    head.append(el('h2', null, t('setTitle')), x);
    const tabs = el('nav', 'stabs');
    for (const [id, key, ic] of SECTIONS) { const b = el('button'); b.type = 'button'; b.dataset.tab = id; const i = el('span'); i.innerHTML = icon(ic); b.append(i, el('span', 'tl', t(key))); b.onclick = () => { tab = id; renderSection(); }; tabs.append(b); }
    const body = el('div', 'sbody');
    w.append(head, tabs, body);
    sheet.replaceChildren(w);
    renderSection();
  }
  let settingsFrom = null;
  function openSettings() { settingsFrom = !pause.hidden ? 'pause' : null; buildSettings(); show(sheet, '.stabs .on'); }
  function closeSettings() { hide(sheet); }
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSettings(); });
  // Live-update radio status inside Settings while the sheet is open
  ctx.radio?.onStatus?.((st, station) => {
    const node = !sheet.hidden && $('.radio-status', sheet);
    if (!node) return;
    paintRadioStatus(node, st, station);
  });

  /* ----- optional fullscreen, once per browser on first play ----- */
  const fullKey = 'mishwar.fullscreenOffered.v1';
  const fullPrompt = el('dialog');
  fullPrompt.id = 'first-play-fullscreen';
  fullPrompt.setAttribute('aria-labelledby', 'first-play-fullscreen-title');
  fullPrompt.setAttribute('aria-describedby', 'first-play-fullscreen-copy');
  root.append(fullPrompt);
  let fullOffered = !!load(fullKey, false);
  function firstPlay(play) {
    if (fullPrompt.open) return;
    const target = document.documentElement;
    const alreadyFull = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const request = document.fullscreenEnabled === true ? target.requestFullscreen :
      document.webkitFullscreenEnabled === true ? target.webkitRequestFullscreen : null;
    if (fullOffered || alreadyFull || typeof request !== 'function' || typeof fullPrompt.showModal !== 'function') {
      if (alreadyFull && !fullOffered) { fullOffered = true; save(fullKey, true); }
      play();
      return;
    }
    const heading = el('h2', null, t('fullscreenTitle'));
    heading.id = 'first-play-fullscreen-title';
    const copy = el('p', null, t('fullscreenBody'));
    copy.id = 'first-play-fullscreen-copy';
    const choices = el('div', 'rm-btns');
    const finish = (goFull) => {
      fullPrompt.close();
      if (goFull) {
        ctx.unlockAudio?.();
        try { Promise.resolve(request.call(target)).catch(() => {}); } catch { /* Play still starts. */ }
      }
      play();
    };
    const go = btn(t('fullscreenAccept'), () => finish(true), 'pri');
    const skip = btn(t('fullscreenSkip'), () => finish(false), 'ghost');
    skip.autofocus = true;
    choices.append(go, skip);
    fullPrompt.replaceChildren(heading, copy, choices);
    fullPrompt.oncancel = (e) => { e.preventDefault(); finish(false); };
    try { fullPrompt.showModal(); }
    catch { play(); return; }
    fullOffered = true;
    save(fullKey, true);
  }

  /* ----- welcome card (first run) ----- */
  const welcome = mkModal('welcome', 'solid');
  function showWelcome() {
    const p = el('div', 'panel wel-panel');
    const star = el('div', 'khatam'); star.innerHTML = '<svg viewBox="0 0 100 100" width="40" height="40" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M20 20h60v60H20zM50 3.4L96.6 50 50 96.6 3.4 50zM50 33a17 17 0 1 0 0 34 17 17 0 0 0 0-34z"/></svg>';
    const facts = el('ul', 'facts');
    for (const n of [1, 2, 3]) { const li = el('li'); li.append(el('b', null, t('fact' + n + 'T')), el('span', null, t('fact' + n))); facts.append(li); }
    const row_ = el('div', 'rm-btns');
    const go = el('button', 'btn pri big', t('welStart')); go.onclick = () => { hide(welcome); markOnboarded(); firstPlay(() => { ctx.begin('roam'); startTutorial(); }); };
    const sk = el('button', 'btn ghost big', t('welSkip')); sk.onclick = () => { hide(welcome); markOnboarded(); };
    row_.append(go, sk);
    p.append(star, el('h2', null, t('welTitle')), facts, row_);
    welcome.replaceChildren(p);
    show(welcome, '.pri');
  }
  const markOnboarded = () => save('mishwar.onboarded', 1);
  const maybeOnboard = () => { if (!load('mishwar.onboarded', 0)) showWelcome(); };

  /* ----- tutorial ----- */
  const tutor = el('div'); tutor.id = 'tutor'; tutor.hidden = true; tutor.setAttribute('role', 'dialog'); root.append(tutor);
  const STEPS = [
    { id: 'steer', ic: 'cruise', spot: '#touch [data-key=left],#touch [data-key=right],#keybar', done: (c) => c.steerT > 0.7 },
    { id: 'throttle', ic: 'play', spot: '#touch [data-key=up],#touch [data-key=down],#keybar', done: (c) => c.fast && (c.keys.down || c.keys.brake) },
    { id: 'gears', ic: 'settings', spot: '#speedo,#touch [data-key=sup],#touch [data-key=sdn]', done: (c) => c.evt.has('shift') || c.evt.has('gearbox') },
    { id: 'view', ic: 'camera', spot: '[data-act=camera],[data-act=horn]', done: (c) => c.evt.has('camera') && c.evt.has('horn') },
    { id: 'work', ic: 'job', spot: '[data-act=job],[data-act=cruise]', done: (c) => c.evt.has('job') || c.evt.has('cruise') },
    { id: 'map', ic: 'map', spot: '#mini', done: (c) => c.evt.has('map') },
  ];
  const tu = { on: false, i: 0, evt: new Set(), steerT: 0, fast: false, ok: 0, doneAt: 0 };
  function spot(sel) { for (const e of document.querySelectorAll('.spot')) e.classList.remove('spot'); if (sel) for (const e of document.querySelectorAll(sel)) e.classList.add('spot'); }
  function drawTutor() {
    const st = STEPS[tu.i], n = tu.i + 1;
    const p = tutor;
    p.replaceChildren();
    const top = el('div', 'tu-top');
    top.append(el('b', null, t('tut' + n + 'T')), el('span', 'tu-n', t('tutStep', digits(n), digits(STEPS.length))));
    const dots = el('div', 'dots');
    STEPS.forEach((_, k) => { const d = el('button', 'dot' + (k === tu.i ? ' on' : k < tu.i ? ' done' : '')); d.type = 'button'; d.setAttribute('aria-label', digits(k + 1)); d.onclick = () => goStep(k); dots.append(d); });
    const msg = el('p', null, kt('tut' + n));
    if (tu.ok) msg.append(' ', el('em', null, t('tutDone')));
    const row_ = el('div', 'tu-btns');
    const skip = el('button', 'btn ghost sm', t('tutSkip')); skip.onclick = endTutorial;
    const back = el('button', 'btn sm', t('tutBack')); back.onclick = () => goStep(tu.i - 1); back.disabled = tu.i === 0;
    const last = tu.i === STEPS.length - 1;
    const next = el('button', 'btn pri sm', last ? t('tutFinish') : t('tutNext')); next.onclick = () => (last ? endTutorial(true) : goStep(tu.i + 1));
    row_.append(skip, back, next);
    p.append(top, msg, dots, row_);
  }
  function goStep(i) {
    tu.i = clamp(i, 0, STEPS.length - 1); tu.ok = 0; tu.steerT = 0; tu.fast = false; tu.evt.clear();
    drawTutor(); spot(STEPS[tu.i].spot);
  }
  function startTutorial() {
    tu.on = true; tutor.hidden = false; document.body.classList.add('tutoring');
    goStep(0);
  }
  function endTutorial(finished) {
    tu.on = false; tutor.hidden = true; document.body.classList.remove('tutoring'); spot(null);
    markOnboarded();
    if (finished === true) toast(t('tutReady'), { kind: 'ok', ic: 'check' });
  }
  function tutorTick(dt, info) {
    if (!tu.on) return;
    if (info.keys.left || info.keys.right) tu.steerT += dt;
    if (info.kmh > 25) tu.fast = true;
    if (!tu.ok && STEPS[tu.i].done({ ...tu, keys: info.keys })) { tu.ok = 1; tu.doneAt = performance.now(); drawTutor(); }
    else if (tu.ok === 1 && performance.now() - tu.doneAt > 1500 && tu.i < STEPS.length - 1) goStep(tu.i + 1);
  }
  const runTutorial = () => { ctx.ensurePlaying(); hidePause(); startTutorial(); };
  const notify = (e) => { if (tu.on) tu.evt.add(e); };

  /* ----- per-frame: hints and tutorial progress ----- */
  function tick(dt, info) {
    tutorTick(dt, info);
    played += dt;
    still = info.kmh < 2 ? still + dt : 0;
    if (tu.on || modalOpen()) return;
    const inHighRev = !info.auto && info.gas && info.rpm > 6200 && info.gear < 6;
    if (inHighRev) {
      highRevT += dt;
      if (info.rpm > 6350) hint('redline', hintText('hintRedline'));
      if (highRevT > 2.5 && played - lastRedlineT > 14) {
        lastRedlineT = played;
        highRevT = 0;
        toast(hintText('hintRedlineAuto'), { kind: 'hint', ms: 5800, ic: 'info' });
      }
    } else {
      highRevT = Math.max(0, highRevT - dt * 2);
    }
    if (!inHighRev && !info.auto && info.gas && info.gear > 1 && info.rpm < 1700 && info.kmh > 8) hint('lug', hintText('hintLug'));
    else if (!inHighRev && still > 25 && !info.job) { hint('stuck', hintText('hintStuck')); still = 0; }
    else if (!inHighRev && played > 90) hint('map', hintText('hintMap'));
  }

  /* ----- main menu ----- */
  const known = (S_) => (S_?.world?.marks || []).filter((m) => ctx.PLACES.places[m.id]);
  function buildMenu() {
    const S_ = S(), cards = $('#modes'), touch = isTouch();
    const expanded = cards.querySelector('.mode-more')?.open ?? false;
    cards.replaceChildren();
    const brand = $('#menu .brand'), creator = $('#menu .creator-card'), credit = $('#menu .credit');
    if (creator && brand && credit) {
      if (touch && creator.parentElement !== brand) brand.append(creator);
      if (!touch && creator.parentElement === brand) credit.before(creator);
      const avatar = creator.querySelector('img');
      if (avatar) {
        avatar.alt = touch ? (lang === 'ar' ? 'سيف المجد' : 'SaifAlmajd') : '';
        if (touch) avatar.loading = 'eager';
      }
    }
    let group = cards;
    const card = (ic, name, sub, fn, extra) => {
      const b = el('button', 'mode'); b.type = 'button';
      const i = el('span', 'mi'); i.innerHTML = icon(ic);
      const tx = el('span', 'mt'), hd = el('span', 'mh'); hd.append(el('b', null, name));
      if (extra) { const c = el('span', 'mc', extra[0]); c.setAttribute('aria-label', extra[1]); hd.append(c); }
      tx.append(hd, el('small', null, sub));
      b.append(i, tx);
      b.onclick = fn; group.append(b); return b;
    };
    const marks = known(S_), found = marks.filter((m) => S_.found.has(m.id)).length, total = marks.length;
    const name = (en,ar)=>lang==='ar'?ar:en;
    card('roam',name('Drive','قيادة'),t('modeRoamSub'),()=>firstPlay(() => ctx.begin('roam')));
    if (touch) {
      const more = el('details', 'mode-more'); more.open = expanded;
      group = el('div', 'mode-choices');
      more.append(el('summary', null, name('More ways to play', 'طرق لعب أخرى')), group);
      cards.append(more);
    }
    card('walk',name('Walk','مشي'),name('Explore at street level','تجوّل بين الأزقة'),()=>firstPlay(() => ctx.travel('walk')));
    card('fly',name('Free Fly','طيران حر'),name('See the city from above','شاهد المدينة من الأعلى'),()=>firstPlay(() => ctx.travel('fly')));
    card('scenic',name('Guided Tour','جولة بصحبة دليل'),name('From the port to the old town','من الميناء إلى البلدة القديمة'),()=>firstPlay(() => ctx.travel('tour')));
    card('job', t('modeTaxi'), t('modeTaxiSub'), () => firstPlay(() => ctx.begin('taxi')));
    card('scenic', t('modeScenic'), t('modeScenicSub'), () => openPicker('scenic'));
    card('places', t('modePlaces'), t('modePlacesSub'), () => ctx.passport(), [t('tutStep', digits(found), digits(total)), t('placesProgress', digits(found), digits(total))]);
    const lb = $('#langBtn [data-t]'); if (lb) lb.textContent = t('lang'); else $('#langBtn').textContent = t('lang');
  }
  const picker = mkModal('picker', 'scrim');
  function openPicker(kind) {
    const P = ctx.PLACES, S_ = S();
    const p = el('div', 'panel picker-panel');
    const head = el('header', 'phead');
    const bk = el('button', 'ib'); bk.type = 'button'; bk.innerHTML = icon('close'); bk.setAttribute('aria-label', t('back')); bk.onclick = () => hide(picker);
    head.append(el('h2', null, t(kind === 'scenic' ? 'scenicPick' : 'placesPick')), bk);
    const list = el('div', 'plist');
    if (kind === 'scenic') {
      for (const r of P.routes) {
        const b = el('button', 'pbtn'); b.type = 'button';
        const i = el('span', 'pi'); i.innerHTML = icon('scenic');
        const tx = el('span', 'pt'); tx.append(el('b', null, pick(r).name), el('small', null, pick(r).blurb));
        b.append(i, tx); b.onclick = () => { hide(picker); firstPlay(() => ctx.begin(r.id)); }; list.append(b);
      }
    } else {
      for (const m of known(S_)) {
        const pl = pick(P.places[m.id]), ok = S_.found.has(m.id);
        const b = el('button', 'pbtn' + (ok ? ' found' : '')); b.type = 'button';
        const i = el('span', 'pi'); i.innerHTML = icon(ok ? 'check' : 'places');
        const tx = el('span', 'pt'); tx.append(el('b', null, pl.name)); if (ok) tx.append(el('small', null, pl.fact));
        b.append(i, tx); b.onclick = () => { hide(picker); firstPlay(() => ctx.goToPlace(m.id)); }; list.append(b);
      }
    }
    p.append(head, list);
    picker.replaceChildren(p);
    show(picker, '.pbtn');
  }
  function openRadio() {
    const p = el('div', 'panel picker-panel');
    const head = el('header', 'phead');
    const bk = el('button', 'ib'); bk.type = 'button'; bk.innerHTML = icon('close'); bk.setAttribute('aria-label', t('close')); bk.onclick = () => hide(picker);
    head.append(el('h2', null, t('lblRadio')), bk);
    const list = el('div', 'plist');
    const cur = ctx.radio?.stationId || S_('radio') || 'off';
    for (const st of RADIO_STATIONS) {
      const active = cur === st.id;
      const b = el('button', 'pbtn' + (active ? ' pri' : '')); b.type = 'button';
      const i = el('span', 'pi'); i.innerHTML = icon(st.id === 'off' ? 'mute' : 'music');
      const tx = el('span', 'pt');
      tx.append(el('b', null, lang === 'ar' ? st.ar : st.name));
      if (st.url) tx.append(el('small', null, lang === 'ar' ? st.name : st.ar));
      else tx.append(el('small', null, t('radioStop')));
      b.append(i, tx);
      b.onclick = () => {
        if (st.id === 'off') {
          ctx.actions.radioStop();
        } else {
          if (S()?.musicOn) ctx.actions.music();
          settings.set('radio', st.id);
          ctx.radio?.play(st.id);
        }
        hide(picker);
      };
      list.append(b);
    }
    p.append(head, list);
    picker.replaceChildren(p);
    show(picker, '.pbtn.pri, .pbtn');
  }
  picker.addEventListener('click', (e) => { if (e.target === picker) hide(picker); });

  /* ----- keyboard: Esc closes the top modal ----- */
  addEventListener('keydown', (e) => {
    if (fullPrompt.open) { e.stopImmediatePropagation(); return; }
    if (e.code !== 'Escape') return;
    for (const m of [welcome, picker, sheet]) if (!m.hidden) { e.stopImmediatePropagation(); e.preventDefault(); if (m === welcome) { hide(welcome); markOnboarded(); } else hide(m); return; }

  }, true);

  // keep strings in step with the language
  function refresh() {
    paintIcons();
    buildMenu();

    if (!sheet.hidden) buildSettings();
    if (!pause.hidden) buildPause();
    if (!welcome.hidden) showWelcome();
    if (!picker.hidden) hide(picker);
    if (tu.on) drawTutor();
  }


  return { toast, hint, banner: showBanner, tick, notify, showPause, hidePause, openSettings, closeSettings, openRadio, startTutorial, runTutorial, endTutorial, showWelcome, maybeOnboard, buildMenu, refresh, modalOpen, isTutorial: () => tu.on, hide };
}
