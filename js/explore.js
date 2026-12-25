import * as T from 'three';
import { lang, pick } from './i18n.js';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const tr = (en, ar) => (lang === 'ar' ? ar : en);
const $ = (s) => document.querySelector(s);
const clamp = T.MathUtils.clamp;
const modes = ['drive', 'walk', 'fly', 'tour'];
const stops = [
  'gaza_port',
  'fish_market',
  'palestine_square',
  'omari_mosque',
  'qissariya',
  'porphyrius',
  'qasr_basha',
  'hammam_samra',
];
const V = T.Vector3;

export function explorer({ S, camera, places, keys, road, ui, snapCamera, stamp }) {
  const view = $('#view'),
    menu = $('#travel'),
    panel = $('#journal');
  const marks = S.world.marks,
    mark = (id) => marks.find((m) => m.id === id);
  const pointers = new Map(),
    ray = new T.Raycaster();
  let mode = 'drive',
    yaw = 0,
    pitch = 0,
    height = 2,
    orbit = 0,
    zoom = 62,
    flight,
    hover,
    stop = 0,
    elapsed = 0,
    lastTap,
    held = false;
  const active = () => S.playing && !S.paused && !book.open && $('#bigmap').hidden && !ui.modalOpen();
  const names = () => [
    tr('Drive', 'قيادة'),
    tr('Walk', 'مشي'),
    tr('Free Fly', 'طيران حر'),
    tr('Guided Tour', 'جولة بصحبة دليل'),
  ];
  const book = $('#passport'),
    query = book.querySelector('input');
  function openBook() {
    for (const k in keys) keys[k] = false;
    query.value = '';
    book.querySelector('h2').textContent = tr('Passport', 'جواز الرحلة') + ' · ' + S.found.size + ' / ' + marks.length;
    query.placeholder = tr('Find a place in English or Arabic', 'ابحث بالعربية أو الإنجليزية');
    query.ariaLabel = query.placeholder;
    query.oninput();
    book.showModal();
    query.focus();
  }
  $('#book').onclick = openBook;
  book.querySelector('button').onclick = () => book.close();
  const normalize = (s) =>
    s
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/[\s\u064b-\u065f·'-]/g, '');
  query.oninput = () => {
    const list = book.querySelector('.leaves');
    list.replaceChildren();
    for (const m of marks) {
      const p = places[m.id];
      if (!normalize(p.name + p.ar.name).includes(normalize(query.value))) continue;
      const b = document.createElement('button');
      b.className = 'pbtn';
      const seal = document.createElement('i');
      seal.textContent = String(marks.indexOf(m) + 1).padStart(2, '0');
      if (S.found.has(m.id)) seal.className = 'stamped';
      b.append(seal, pick(p).name);
      b.onclick = () => {
        book.close();
        change('fly');
        go(m);
      };
      list.append(b);
    }
    if (!list.children.length) list.textContent = tr('No matching places', 'لا توجد نتائج');
  };
  query.onkeydown = (e) => {
    if (e.key === 'Enter') book.querySelector('.leaves button')?.click();
  };
  function labels() {
    $('#book').title = $('#book').ariaLabel = tr('Search passport · B', 'ابحث في جواز الرحلة · B');
    if (!panel.hidden && panel.dataset.id) show(mark(panel.dataset.id));
    $('#passport .dismiss').ariaLabel = $('#photo .dismiss').ariaLabel = tr('Close', 'إغلاق');
    menu.replaceChildren(...names().map((n, i) => new Option(n, modes[i])));
    menu.value = mode;
    menu.ariaLabel = tr('Travel mode', 'طريقة التنقّل');
    $('#travelHint').textContent = tr('Drag to look · Double-click to fly', 'اسحب للنظر · انقر مرتين للطيران');
    $('#skip').textContent = tr('Skip intro', 'تخطَّ المقدمة');
    $('#touch [data-key=up]').setAttribute('aria-label', mode === 'drive' ? tr('Go', 'انطلق') : '↑');
    $('#touch [data-key=down]').setAttribute('aria-label', mode === 'drive' ? tr('Brake', 'فرامل') : '↓');
  }
  function change(next, reset = false) {
    if (!reset && mode === next && next !== 'tour') return;
    if (!reset && mode !== 'drive' && (next === 'walk' || next === 'drive')) road(S.x, S.z);
    const prev = mode;
    mode = next;
    menu.blur();
    flight = null;
    orbit = 0;
    pitch = 0;
    zoom = 62;
    S.reveal = null;
    for (const k in keys) keys[k] = false;
    highlight(null);
    if (mode !== 'drive') {
      ui.endTutorial();
      S.cruise = false;
      $('#cruiseBtn').classList.remove('on');
      S.v.x = S.v.z = 0;
      S.lamp.intensity = 0;
    }
    if (mode === 'drive' && !reset) {
      S.cam = 0;
      snapCamera();
    }
    if (mode === 'fly' && prev !== 'fly') {
      const dir = camera.getWorldDirection(new V());
      S.x = camera.position.x;
      S.z = camera.position.z;
      S.h = Math.atan2(dir.x, dir.z);
      height = Math.max(2, camera.position.y);
      pitch = Math.asin(dir.y);
    }
    yaw = S.h;
    panel.hidden = true;
    $('#card').hidden = true;
    document.body.dataset.travel = mode;
    labels();
    if (mode === 'tour') {
      const dir = camera.getWorldDirection(new V());
      S.h = Math.atan2(dir.x, dir.z);
      pitch = Math.asin(dir.y);
      visit(0);
    }
  }
  menu.onchange = () => change(menu.value);
  function visit(i) {
    stop = (i + stops.length) % stops.length;
    held = false;
    go(mark(stops[stop]));
  }
  function go(m) {
    if (mode !== 'tour') change('fly');
    const a = m.obj.rotation.y,
      size = m.id === 'gaza_port' ? 85 : m.id === 'omari_mosque' ? 59 : 38;
    const to = new V(m.x + Math.sin(a) * size, size * 0.86, m.z + Math.cos(a) * size);
    // Raise the shot if an intervening roof would hide the destination.
    const sight = new T.Raycaster(),
      target = new V(m.x, 7, m.z);
    const roofs = S.world.group.children.filter((o) => o.userData.roof);
    for (let i = 0; i < 5; i++) {
      sight.set(to, target.clone().sub(to).normalize());
      sight.far = to.distanceTo(target) - 6;
      if (!sight.intersectObjects(roofs, false).length) break;
      to.y += 10;
      to.x = (to.x + m.x) / 2;
      to.z = (to.z + m.z) / 2;
    }
    fly(to, new V(m.x, 8, m.z), m);
  }
  function fly(to, target, m) {
    const from = camera.position.clone(),
      d = from.distanceTo(to);
    const end = target.clone().sub(to).normalize();
    const h = Math.atan2(end.x, end.z);
    yaw = S.h;
    flight = {
      from,
      to,
      m,
      t: 0,
      d,
      yaw,
      pitch,
      delta: Math.atan2(Math.sin(h - yaw), Math.cos(h - yaw)),
      tilt: Math.asin(end.y),
    };
    elapsed = 0;
    panel.hidden = true;
  }
  function show(m) {
    const p = places[m.id];
    panel.dataset.id = m.id;
    panel.innerHTML = '<button class="dismiss">×</button><h2></h2><small></small><p></p><footer></footer>';
    panel.querySelector('h2').textContent = pick(p).name;
    panel.querySelector('small').textContent = lang === 'ar' ? p.name : p.ar.name;
    panel.querySelector('p').textContent = pick(p).fact;
    const footer = panel.querySelector('footer');
    if (p.story) {
      const story = document.createElement('p');
      story.className = 'story';
      story.textContent = pick(p).story;
      footer.before(story);
    }
    const source = document.createElement('a');
    source.href = p.source;
    source.target = '_blank';
    source.rel = 'noopener';
    source.textContent = tr('Source', 'المصدر') + ' · ' + new URL(p.source).hostname.replace('www.', '');
    const note = document.createElement('small');
    note.textContent = tr('Approximate model and location', 'المجسّم والموقع تقريبيّان');
    footer.before(source, document.createElement('br'), note);
    const translation = document.createElement('details');
    const title = document.createElement('summary');
    title.textContent = tr('العربية', 'English');
    const other = document.createElement('p');
    other.dir = lang === 'ar' ? 'ltr' : 'rtl';
    other.textContent = lang === 'ar' ? p.fact : p.ar.fact;
    translation.append(title, other);
    source.before(translation);
    const close = panel.querySelector('button');
    close.ariaLabel = tr('Close', 'إغلاق');
    close.onclick = () => {
      if (mode === 'tour') change('fly');
      panel.hidden = true;
    };
    if (mode === 'tour') {
      const bar = panel.querySelector('footer');
      for (const [label, fn] of [
        [tr('Previous', 'السابق'), () => visit(stop - 1)],
        [
          tr('Hold', 'توقّف'),
          (e) => {
            held = !held;
            e.target.textContent = held ? tr('Continue', 'متابعة') : tr('Hold', 'توقّف');
          },
        ],
        [tr('Next', 'التالي'), () => visit(stop + 1)],
      ]) {
        const b = document.createElement('button');
        b.textContent = label;
        b.onclick = fn;
        bar.append(b);
      }
      bar.append(' ' + (stop + 1) + ' / ' + stops.length);
    }
    panel.hidden = false;
    panel.scrollTop = 0;
  }
  function update(dt) {
    if (flight) {
      const f = flight;
      f.t += dt;
      const t = reduced.matches ? 1 : clamp(f.t / Math.min(5, 1.1 + f.d / 550), 0, 1);
      const u = t * t * (3 - 2 * t),
        lift = Math.sin(u * Math.PI);
      const p = new V().lerpVectors(f.from, f.to, u);
      height = p.y + lift * Math.min(300, f.d * 0.27);
      S.x = p.x;
      S.z = p.z;
      yaw = f.yaw + u * f.delta;
      pitch = T.MathUtils.lerp(f.pitch, f.tilt, u) - lift * 0.45;
      if (t === 1) {
        flight = null;
        if (f.m) {
          stamp(f.m);
          show(f.m);
        }
      }
    } else if (mode === 'tour') {
      if (!held && !panel.querySelector('details[open]')) {
        elapsed += dt;
        if (elapsed > 15) {
          if (stop + 1 < stops.length) visit(stop + 1);
          else {
            change('fly');
            show(mark(stops[stop]));
          }
        }
      }
    } else {
      const step = dt * (mode === 'walk' ? 3 : Math.max(10, height * 0.75));
      move(((keys.up || 0) - (keys.down || 0)) * step, ((keys.right || 0) - (keys.left || 0)) * step);
      if (mode === 'walk') height = 1.68;
      else height = clamp(height + ((keys.rise || keys.sup || 0) - (keys.lower || keys.sdn || 0)) * step, 1.7, 480);
      if (height < 45) for (const m of marks) if (Math.hypot(m.x - S.x, m.z - S.z) < m.reach) stamp(m);
    }
    S.h = yaw;
    camera.position.set(S.x, height, S.z);
    camera.lookAt(
      S.x + Math.sin(yaw) * Math.cos(pitch),
      height + Math.sin(pitch),
      S.z + Math.cos(yaw) * Math.cos(pitch),
    );
    setFov(zoom);
  }
  function move(f, r) {
    if (mode === 'fly') {
      height = clamp(height + f * Math.sin(pitch), 1.7, 480);
      f *= Math.cos(pitch);
    }
    S.x += Math.sin(yaw) * f - Math.cos(yaw) * r;
    S.z += Math.cos(yaw) * f + Math.sin(yaw) * r;
    if (mode === 'walk') S.world.walls.push(S, 0.36);
    S.x = clamp(S.x, -S.world.half[0] - 180, S.world.half[0] + 180);
    S.z = clamp(S.z, -S.world.half[1] - 180, S.world.half[1] + 180);
  }
  function setFov(v) {
    if (camera.fov !== v) {
      camera.fov = v;
      camera.updateProjectionMatrix();
    }
  }
  function orbitCar(p, l, dt = 0, moving = false) {
    // When the player stops dragging and drives forward/steers, smoothly return to the default chase camera
    if (moving && pointers.size === 0 && (Math.abs(orbit) > 0.002 || Math.abs(pitch) > 0.002)) {
      const k = Math.exp(-Math.max(0, dt) * 4.5);
      orbit *= k;
      pitch *= k;
      if (Math.abs(orbit) < 0.003) orbit = 0;
      if (Math.abs(pitch) < 0.003) pitch = 0;
    }
    if (orbit || pitch) {
      const radius = Math.max(4, p.distanceTo(new V(S.x, 1, S.z)));
      p.set(
        S.x - Math.sin(S.h + orbit) * radius * Math.cos(pitch),
        1 + radius * Math.sin(0.28 - pitch),
        S.z - Math.cos(S.h + orbit) * radius * Math.cos(pitch),
      );
      l.set(S.x, 1, S.z);
    }
  }
  function rotate(dx, dy) {
    if (mode === 'tour') change('fly');
    flight = null;
    S.reveal = null;
    if (mode === 'drive') {
      if (S.cam === 1) S.cam = 0;
      orbit += dx * 0.005;
      pitch = clamp(pitch + dy * 0.004, -1, 0.19);
    } else {
      yaw += dx * 0.005;
      pitch = clamp(pitch - dy * 0.004, -1.54, 1.54);
    }
  }
  function pan(dx, dy) {
    change('fly');
    flight = null;
    const scale = Math.max(6, height) / innerHeight;
    const y = height;
    move(dy * scale, -dx * scale);
    height = y;
  }
  const pointerRay = (x, y) => ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera);
  function travel(x, y) {
    pointerRay(x, y);
    const p = ray.ray.at(clamp(-camera.position.y / Math.min(-0.01, ray.ray.direction.y), 10, 800), new V());
    p.x = clamp(p.x, -1950, 1950);
    p.z = clamp(p.z, -1810, 1810);
    change('fly');
    fly(new V(p.x - Math.sin(yaw) * 18, 19, p.z - Math.cos(yaw) * 18), p.setY(0));
  }
  function point(x, y) {
    pointerRay(x, y);
    let best = null,
      dist = 550;
    for (const m of marks) {
      if (Math.hypot(m.x - camera.position.x, m.z - camera.position.z) > 600) continue;
      const hit = ray.intersectObject(m.obj, true)[0];
      if (hit && hit.distance < dist) {
        best = m;
        dist = hit.distance;
      }
    }
    if (best) {
      // Do not pick a tower through a nearer apartment block.
      ray.far = dist - 0.15;
      if (ray.intersectObjects(S.world.occluders, false).length) best = null;
      ray.far = Infinity;
    }
    highlight(best, x, y);
    return best;
  }
  function highlight(m, x, y) {
    const el = $('#hoverName');
    el.hidden = !m;
    if (hover !== m) {
      hover?.outline?.removeFromParent();
      hover = m;
      if (m) {
        if (!m.outline) {
          const g = m.obj.clone();
          g.position.set(0, 0, 0);
          g.rotation.set(0, 0, 0);
          const mat = new T.MeshBasicMaterial({
            color: 0xffdc92,
            side: T.BackSide,
            transparent: true,
            opacity: 0.57,
            depthWrite: false,
          });
          mat.onBeforeCompile = (s) => {
            s.vertexShader = s.vertexShader.replace(
              '#include <begin_vertex>',
              'vec3 transformed=position+normal*0.23;',
            );
          };
          g.traverse((o) => {
            if (o.isMesh) {
              o.material = mat;
              o.castShadow = false;
              o.raycast = () => {};
            }
          });
          m.outline = g;
        }
        m.obj.add(m.outline);
      }
    }
    if (m) {
      el.textContent = pick(places[m.id]).name;
      el.style.left = clamp(x + 14, 6, innerWidth - el.offsetWidth - 8) + 'px';
      el.style.top = Math.min(y + 16, innerHeight - 60) + 'px';
    }
  }
  view.oncontextmenu = (e) => e.preventDefault();
  view.onwheel = (e) => {
    if (active()) {
      e.preventDefault();
      zoom = clamp(zoom + e.deltaY * 0.04, 24, 94);
    }
  };
  view.onpointerdown = (e) => {
    if (!active()) return;
    view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, drag: false });
    if (pointers.size > 1) for (const v of pointers.values()) v.drag = true;
  };
  view.onpointermove = (e) => {
    if (!active()) return;
    const v = pointers.get(e.pointerId),
      x = e.clientX,
      y = e.clientY;
    if (!v) {
      if (e.pointerType === 'mouse' && $('#photo').hidden) point(x, y);
      return;
    }
    const dx = x - v.x,
      dy = y - v.y;
    if (!v.drag && Math.hypot(dx, dy) < 4) return;
    highlight(null);
    v.drag = true;
    const b = [...pointers.values()].find((o) => o !== v);
    if (b) {
      zoom = clamp(zoom + (Math.hypot(v.x - b.x, v.y - b.y) - Math.hypot(x - b.x, y - b.y)) * 0.18, 24, 94);
      pan(dx / 2, dy / 2);
    } else if (e.buttons === 2) pan(dx, dy);
    else rotate(dx, dy);
    v.x = x;
    v.y = y;
  };
  view.onpointerleave = () => highlight(null);
  view.onpointercancel = (e) => pointers.delete(e.pointerId);
  view.onpointerup = (e) => {
    const v = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!active() || !v || v.drag || e.button !== 0) return;
    if (!$('#photo').hidden) return;
    const { x, y } = v,
      m = point(x, y),
      now = performance.now();
    highlight(null);
    if (m) {
      change('fly');
      go(m);
    } else if (lastTap && now - lastTap.t < 370 && Math.hypot(x - lastTap.x, y - lastTap.y) < 30) travel(x, y);
    lastTap = { x, y, t: now };
  };
  function key(e) {
    if (e.ctrlKey || e.metaKey || !active()) return false;
    const c = e.code;
    if (c === 'KeyB') openBook();
    else if (/^Digit[1-4]$/.test(c)) change(modes[+c.at(-1) - 1]);
    else if (c === 'Enter' && e.target === document.body) {
      const m = point(innerWidth / 2, innerHeight / 2);
      highlight(null);
      if (m) {
        change('fly');
        go(m);
      } else travel(innerWidth / 2, innerHeight / 2);
    } else if (['Equal', 'Minus'].includes(c)) zoom = clamp(zoom + (c === 'Equal' ? -4 : 4), 24, 94);
    else if (c === 'Escape' && !panel.hidden) panel.querySelector('button').click();
    else if (c.startsWith('Arrow') && (mode !== 'drive' || e.shiftKey)) {
      const dx = (c === 'ArrowRight') - (c === 'ArrowLeft'),
        dy = (c === 'ArrowDown') - (c === 'ArrowUp');
      if (mode === 'tour' && dx) visit(stop + dx);
      else if (e.shiftKey && mode !== 'drive') pan(dx * 60, dy * 60);
      else rotate(-dx * 18, (mode === 'drive' ? -dy : dy) * 18);
    } else if (mode !== 'drive' && ['KeyQ', 'KeyE'].includes(c)) keys[c === 'KeyE' ? 'rise' : 'lower'] = true;
    else if (mode !== 'drive' && ['KeyJ', 'KeyF', 'KeyC', 'KeyR', 'KeyV', 'KeyH'].includes(c)) return true;
    else return false;
    e.preventDefault();
    return true;
  }
  addEventListener('keyup', (e) => {
    if (e.code === 'KeyE') keys.rise = false;
    if (e.code === 'KeyQ') keys.lower = false;
  });
  return {
    openBook,
    change,
    labels,
    key,
    update,
    orbitCar,
    go,
    show,
    get mode() {
      return mode;
    },
    get zoom() {
      return zoom;
    },
    set zoom(v) {
      zoom = v;
    },
  };
}
