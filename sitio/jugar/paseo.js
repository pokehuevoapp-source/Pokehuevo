// The pet out for a walk: island, berries and ball. The download page and the promo clips use it; PetService.java is the Android twin.
import * as S from './scene.js';
const G = .0021, K = 2.4;
const ASK = { food: ['¡Tengo hambre!', 'tiene hambre'], play: ['¡Lánzame la pelota!', 'quiere jugar'], pet: ['¡Hazme caso!', 'quiere mimos'] };
const CSS = `.ps{position:absolute;left:0;top:0;touch-action:none;user-select:none;-webkit-user-select:none;will-change:transform}.ps canvas{display:block;image-rendering:pixelated}.ps-pet,.ps-item{cursor:grab}
.ps-say{background:#fff8e6;color:#2b2440;border:2px solid #5b4a8c;border-radius:10px;padding:5px 11px;font:700 14px/1.2 Nunito,system-ui,sans-serif;white-space:nowrap;pointer-events:none}
.ps-isla{background:#0b0910;color:#fff;overflow:hidden;font:700 14px/1.2 Nunito,system-ui,sans-serif;box-shadow:0 3px 12px #0005;cursor:pointer}
.ps-isla .bar{position:absolute;inset:0 12px auto;height:34px;display:flex;align-items:center;gap:8px;white-space:nowrap}.ps-isla .bar canvas{height:24px;width:auto;max-width:34px;object-fit:contain}.ps-isla .bar span{flex:1;overflow:hidden;text-align:center}
.ps-isla i{flex:none;width:26px;height:7px;border-radius:4px;background:#4a4458;overflow:hidden}.ps-isla i b{display:block;height:100%;background:#ff7a50}
.ps-isla .row{position:absolute;inset:40px 10px auto;display:grid;grid-template-columns:repeat(6,1fr);gap:4px}.ps-isla button{font:inherit;font-size:13px;min-height:58px;border:0;border-radius:14px;background:#2a2536;color:#fff;padding:7px 2px 5px;cursor:pointer}.ps-isla button canvas{height:26px;width:26px;margin:0 auto 3px;object-fit:contain}.ps-isla button:focus-visible{outline:3px solid #ffd23f;outline-offset:-3px}`;
const el = (root, cls, tag = 'div') => { const e = document.createElement(tag); e.className = cls; root.append(e); return e; };

export function paseo(root, { mon, food = 70, energy = 80, asleep = false, top = 10, bottom = 0, first = 15000, gap = 60000, high = .55, voice = false, onVoice = () => {}, onEvent = () => {}, onClose, onOpen }) {
  if (!document.getElementById('ps-css')) { const s = document.createElement('style'); s.id = 'ps-css'; s.textContent = CSS; document.head.append(s); }
  const pet = el(root, 'ps ps-pet'), pc = el(pet, '', 'canvas'), item = el(root, 'ps ps-item'), ic = el(item, '', 'canvas'), sayEl = el(root, 'ps ps-say'), isla = el(root, 'ps ps-isla');
  const c = pc.getContext('2d'); ic.width = ic.height = 10; ic.style.width = ic.style.height = '30px'; item.hidden = true; pet.setAttribute('role', 'img');
  isla.innerHTML = '<div class="bar"><canvas></canvas><span></span><i title="Comida"><b></b></i></div><div class="row"></div>';
  const face = isla.querySelector('.bar canvas'), label = isla.querySelector('span'), meter = isla.querySelector('b'), row = isla.querySelector('.row');
  let PW, PH, last = 0, open = 0, iw = 122, ih = 34, held = null, anim = '', until = 0, wish = '', wishEnd = 0, next = 0, walk = 0, dead = false, now = 0;
  let wall = 0, leaps = 0, climbTo = 0, rest = 0, leap = null, climbing = false; // climbers: -1 on the left edge, 1 on the right one
  const LEAP = 650, side = () => K * Math.max(...['idle', 'walk'].flatMap(k => mon.a[k].slice(1, 3))), letGo = () => { wall = 0; leap = null; };
  const grab = to => { wall = to; leaps = 1 + Math.floor(Math.random() * 3); climbTo = H() * (.3 + Math.random() * .4); rest = 0; };
  /** One step up or down the wall, or of the leap to the other one. False when the pet is on the ground. Same as climb() in PetService.java. */
  function climb(dt, w, h, half) {
    const box = side(), max = Math.max(0, h - box - top - 50); climbing = false;
    if (leap) {
      const k = Math.min(1, (now - leap.at) / LEAP), end = o.dir > 0 ? w - half : half;
      o.x = (leap.x + (end - leap.x) * k) / w; o.y = Math.min(max, leap.y + (leap.to - leap.y) * k + 4 * k * (1 - k) * 70); climbing = true;
      if (k >= 1) { leap = null; wall = o.dir; rest = now + 500; climbTo = leaps > 0 ? h * (.3 + Math.random() * .4) : 0; }
      return true;
    }
    if (!wall) return false;
    o.x = (wall > 0 ? w - box / 2 : box / 2) / w; o.y = Math.min(max, o.y); climbTo = Math.min(max, climbTo);
    if (now < rest) return true;
    const d = climbTo - o.y, s = dt * .055;
    if (Math.abs(d) > s) { climbing = true; o.y += Math.sign(d) * s; if (Math.abs(climbTo - o.y) <= s && climbTo > 0) { o.y = climbTo; rest = now + 400 + Math.random() * 1400; } return true; }
    o.dir = -wall;
    if (climbTo <= 0) { wall = 0; o.y = 0; walk = now + 2500; return false; }
    leaps--; leap = { x: o.dir > 0 ? half : w - half, y: o.y, to: Math.max(o.y * .75, h * .12), at: now }; wall = 0; return true;
  }
  const o = { x: .2, y: 0, dir: 1 }, it = { kind: '', x: 0, y: 0, vx: 0, vy: 0, go: false, carry: 0, idle: 0 };
  const W = () => root.clientWidth, H = () => root.clientHeight - bottom;
  function setMon(m) {
    mon = m; letGo(); const a = Object.values(m.a); PW = Math.max(...a.map(v => v[1])); PH = Math.max(...a.map(v => v[2])); pc.width = PW; pc.height = PH; pc.style.width = PW * K + 'px'; pc.style.height = PH * K + 'px';
    const i = m.a.idle; face.width = i[1]; face.height = i[2]; const im = S.sheet(m.f), go = () => S.drawMon(face.getContext('2d'), m, 'idle', 0, i[1] / 2, i[2]); im.complete && im.naturalWidth ? go() : im.addEventListener('load', go); pet.setAttribute('aria-label', m.n + ' de paseo');
  }
  setMon(mon);
  const act = (n, ms) => { anim = n; until = now + ms; };
  const done = e => { if (e === 'feed') food = Math.min(100, food + 30); act(e === 'feed' && mon.a.eat ? 'eat' : 'hop', 1100); wish = ''; next = now + gap * (.6 + Math.random() * .8); if (voice) onVoice(); onEvent(e); };
  function give(kind) {
    if (asleep) { told = 'Está durmiendo'; toldEnd = now + 2500; return; }
    if (it.kind === kind) { it.kind = ''; return; }
    Object.assign(it, { kind, x: W() / 2, y: H() - top - 70, vx: (Math.random() - .5) * .1, vy: 0, go: kind === 'feed', carry: 0, idle: now });
    const x = ic.getContext('2d'); x.clearRect(0, 0, 10, 10); S.icon(x, kind); item.setAttribute('aria-label', kind === 'feed' ? 'Baya' : 'Pelota');
  }
  for (const [icon, name, f] of [['feed', 'Comida', () => give('feed')], ['ball', 'Pelota', () => give('ball')], ['sleep', 'Dormir', () => nap()], ['door', 'Abrir', () => onOpen?.()], ['home', 'Guardar', () => onClose?.()]]) {
    const b = el(row, '', 'button'), k = el(b, '', 'canvas'); k.width = k.height = 10; S.icon(k.getContext('2d'), icon); b.append(name); b.type = 'button'; b.onclick = e => { e.stopPropagation(); open = 0; f(); };
  }
  const zb = row.children[2], zt = zb.lastChild, paintNap = () => { zt.data = asleep ? 'Despertar' : 'Dormir'; };
  /** Off to a corner, or back to playing. */
  function nap() { if (!asleep && energy > 90) { told = 'No tiene sueño'; toldEnd = now + 2500; return; } asleep = !asleep; wish = ''; it.kind = ''; next = now + gap; o.tx = undefined; if (asleep) { o.x = 1 - Math.min(.5, (PW * K / 2 + 8) / Math.max(1, W())); o.y = 0; } paintNap(); onEvent('sleep'); }
  let told = '', toldEnd = 0; paintNap();
  const vb = el(row, '', 'button'), vk = el(vb, '', 'canvas'), vt = document.createTextNode(''); vk.width = vk.height = 10; vb.append(vt); vb.type = 'button'; row.insertBefore(vb, row.children[2]);
  const paintVoice = () => { const x = vk.getContext('2d'); x.clearRect(0, 0, 10, 10); S.icon(x, voice ? 'voz' : 'mudo'); vt.textContent = voice ? 'Voz' : 'Sin voz'; }; paintVoice();
  vb.onclick = e => { e.stopPropagation(); voice = !voice; paintVoice(); if (voice) onVoice(); };
  isla.onclick = () => { open = open ? 0 : 1; };
  const drag = (e, start, move, end) => { e.onpointerdown = d => {
    d.preventDefault(); e.setPointerCapture(d.pointerId); const b = root.getBoundingClientRect(), p = q => [q.clientX - b.left, H() - (q.clientY - b.top)]; let s = p(d), moved = false, tr = [[...s, now]]; start(...s);
    e.onpointermove = q => { const v = p(q); if (Math.hypot(v[0] - s[0], v[1] - s[1]) > 7) moved = true; tr.push([...v, now]); if (tr.length > 6) tr.shift(); if (moved) move(...v); };
    e.onpointerup = e.onpointercancel = () => { e.onpointermove = e.onpointerup = e.onpointercancel = null; const a = tr[0], z = tr.at(-1), t = Math.max(16, z[2] - a[2]); end(moved, (z[0] - a[0]) / t, (z[1] - a[1]) / t); };
  }; };
  drag(pet, () => {}, (x, y) => { held = 'pet'; o.x = x / W(); o.y = Math.max(0, y - PH * K / 2); }, moved => { held = null; o.tx = undefined; if (moved && mon.climb && !asleep && !wish) { const e = PW * K / 2 + 12, x = o.x * W(); if (x < e || x > W() - e) grab(x < e ? -1 : 1); } if (!moved && !asleep) done(wish === 'food' ? 'feed' : 'pet'); });
  drag(item, () => { held = 'item'; it.go = false; it.carry = 0; }, (x, y) => { it.x = x; it.y = Math.max(0, y - 15); }, (moved, vx, vy) => {
    held = null; it.go = true; it.idle = now; const m = v => Math.max(-1.5, Math.min(1.5, v));
    if (moved) { it.vx = m(vx); it.vy = m(vy); } else { it.vx = (Math.random() < .5 ? -1 : 1) * .35; it.vy = .9; }
  });

  function step(t) {
    if (dead) return; now = t; const dt = Math.min(50, now - (last || now)); last = now; const w = W(), h = H(), ph = PH * K, half = Math.min(w / 2, PW * K / 2);
    if (!next) next = now + first; food = Math.max(0, food - dt / 450000 * (asleep ? .4 : 1)); energy = Math.max(0, Math.min(100, energy + dt * (asleep ? 100 : -6) / 3600000));
    if (asleep && energy >= 100) { asleep = false; paintNap(); }
    // Out here it asks for something every little while, not only when a bar is low.
    if (!wish && !asleep && now > next && !it.kind) { wish = food < 75 && Math.random() < .6 ? 'food' : Math.random() < .65 ? 'play' : 'pet'; wishEnd = now + 25000; if (voice) onVoice(); }
    if (wish && now > wishEnd) { wish = ''; next = now + gap; }
    if (it.kind && held !== 'item') {
      if (it.carry) {
        it.x = o.x * w + o.dir * 16; it.y = o.y + ph * .35;
        if (now > it.carry) { const T = 950, tx = w * (o.x > .5 ? .2 + Math.random() * .2 : .6 + Math.random() * .2); it.vx = (tx - it.x) / T; it.vy = G * T / 2 - it.y / T; it.carry = 0; it.go = false; it.idle = now; done('ball'); }
      } else {
        it.vy -= G * dt; it.x += it.vx * dt; it.y += it.vy * dt;
        if (it.y <= 0) { it.y = 0; it.vy = Math.abs(it.vy) > .16 ? -it.vy * .58 : 0; it.vx *= .82; }
        if (it.x < 15 || it.x > w - 15) { it.x = Math.max(15, Math.min(w - 15, it.x)); it.vx *= -.7; }
        if (it.y > h - 30) { it.y = h - 30; it.vy = -Math.abs(it.vy) * .5; }
        if (now - it.idle > 25000) it.kind = '';
      }
    }
    let moving = false; const chase = it.kind && it.go && !it.carry && held !== 'item' && held !== 'pet';
    if (asleep || chase || held === 'pet' || wish) letGo();
    if (held === 'pet') { /* follows the finger */ }
    else if (asleep) o.y = Math.max(0, o.y - dt * .5);
    else if (chase) {
      const dx = it.x - o.x * w, dy = (mon.fly ? Math.max(0, it.y - ph * .3) : 0) - o.y, d = Math.hypot(dx, dy), s = Math.min(d, dt * .21);
      if (Math.abs(dx) > 4) o.dir = Math.sign(dx);
      if (d > 1) { o.x += dx / d * s / w; o.y += dy / d * s; }
      moving = true; o.tx = undefined;
      if (Math.abs(dx) < 24 && Math.abs(it.y - o.y) < ph * .85) { if (it.kind === 'feed') { it.kind = ''; done('feed'); } else it.carry = now + 420; }
    } else if (mon.fly) moving = S.glide(o, now, dt, w, h * high, 62) && now > until;
    else if (mon.climb && climb(dt, w, h, half)) moving = climbing;
    else {
      o.y = Math.max(0, o.y - dt * .5);
      if (now < walk) { moving = true; o.x += o.dir * dt * .045 / w; } else if (Math.random() < dt / 3200) { walk = now + (mon.climb && Math.random() < .6 ? 15000 : 1200 + Math.random() * 3200); o.dir = Math.random() < .5 ? -1 : 1; }
      if (o.x * w < half || o.x * w > w - half) { if (mon.climb && now < walk && !wish) grab(o.x < .5 ? -1 : 1); o.dir = o.x < .5 ? 1 : -1; o.x = Math.max(half / w, Math.min(1 - half / w, o.x)); }
    }
    const name = asleep && held !== 'pet' ? 'sleep' : held === 'pet' && mon.a.hurt ? 'hurt' : now < until && !wall && !leap ? anim : moving ? 'walk' : 'idle';
    c.clearRect(0, 0, PW, PH); S.drawMon(c, mon, name, now * .06, PW / 2, PH, wall ? (climbTo < o.y ? -wall : wall) < 0 : name === 'walk' && o.dir < 0);
    const y = o.y + (mon.fly && !asleep && held !== 'pet' ? 3 + Math.sin(now / 430) * 3 : 0), px = o.x * w;
    // on a wall the feet, at the bottom centre of the picture, go to the edge
    pet.style.transformOrigin = '50% 100%'; pet.style.transform = wall ? `translate(${(wall > 0 ? w : 0) - PW * K / 2}px,${h - y - side() / 2 - ph}px) rotate(${wall * -90}deg)` : `translate(${px - PW * K / 2}px,${h - y - ph}px)`;
    item.hidden = !it.kind; if (it.kind) item.style.transform = `translate(${it.x - 15}px,${h - it.y - 30}px) rotate(${it.kind === 'ball' ? it.x * 3 : 0}deg)`;
    const zz = asleep && 'z'.repeat(1 + Math.floor(now / 600) % 3); sayEl.hidden = !(wish || zz) || held === 'pet'; if (!sayEl.hidden) { sayEl.textContent = zz || ASK[wish][0]; const sw = sayEl.offsetWidth; sayEl.style.transform = `translate(${Math.max(4, Math.min(w - sw - 4, px - sw / 2))}px,${Math.max(top + 44, h - y - ph - 34)}px)`; }
    if (now > toldEnd) told = ''; const tw = open ? Math.min(350, w - 20) : wish || told ? 250 : 122, th = open ? 108 : 34, e = 1 - Math.exp(-dt / 70); iw += (tw - iw) * e; ih += (th - ih) * e;
    isla.style.width = iw + 'px'; isla.style.height = ih + 'px'; isla.style.borderRadius = Math.min(26, ih / 2) + 'px'; isla.style.transform = `translate(${w / 2 - iw / 2}px,${top}px)`;
    row.style.visibility = open ? 'visible' : 'hidden'; row.style.opacity = Math.max(0, (ih - 70) / 38); label.textContent = open ? mon.n : told ? told : wish ? `${mon.n} ${ASK[wish][1]}` : ''; meter.style.width = food + '%';
  }
  return { step, setMon, state: () => ({ x: o.x * W(), y: o.y, ph: PH * K, wish, item: { ...it }, food, energy, asleep, open, wall, leaping: !!leap }), nap, ask: k => { wish = k; wishEnd = now + 25000; }, place: (x, y) => { o.x = x; o.y = y; o.tx = undefined; }, aim: (x, y) => { o.tx = x; o.ty = y; o.rest = 0; o.v ||= 0; }, stop() { dead = true; for (const e of [pet, item, sayEl, isla]) e.remove(); } };
}
