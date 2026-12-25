// The download page: a playable first screen, live examples and the pet walking over the page.
import * as S from './jugar/scene.js';
import * as L from './jugar/logic.js';
import { paseo } from './jugar/paseo.js';
import * as snd from './jugar/sound.js';

const $ = id => document.getElementById(id), data = await (await fetch('jugar/data.json')).json(), M = data.mons;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, any = a => a[Math.floor(Math.random() * a.length)];
document.querySelectorAll('canvas[data-i]').forEach(e => S.icon(e.getContext('2d'), e.dataset.i));

/* ---------- first screen ---------- */
const cv = $('stage'), c = cv.getContext('2d');
let b = L.BIOMES[1], bg, key = '', crowd = [], egg = null, born = null, flash = -1e9, poke = -1e9, W = 0, H = 0, last = 0, seen = true;
const line = i => [+i, ...M[i].e.flatMap(line)];
function choose(biome, jump) {
  b = biome; key = ''; born = null; egg = { heat: 0 }; flash = performance.now();
  const r = document.documentElement.style, n = parseInt(b.sky.slice(1), 16), lum = ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11);
  for (const k of ['sky', 'far', 'ground', 'spark']) r.setProperty('--' + k, b.far === '#ffffff' && k === 'far' ? '#4a6fa8' : b[k]);
  // White text needs a darker band than some biomes have.
  if (b.far !== '#ffffff') { let f = parseInt(b.far.slice(1), 16), p = [f >> 16, f >> 8 & 255, f & 255]; while (p[0] * .3 + p[1] * .59 + p[2] * .11 > 105) p = p.map(v => v * .92); r.setProperty('--far', `rgb(${p.map(Math.round)})`); }
  r.setProperty('--on', lum > 125 ? '#2b2440' : '#fff');
  const pool = L.eggPool(data, b.type).flatMap(line).filter(i => M[i].t.includes(b.type)), fly = pool.filter(i => M[i].fly), walk = pool.filter(i => !M[i].fly), pick = [];
  for (const [from, k] of [[fly, innerWidth > 700 ? 2 : 1], [walk, 2]]) for (let i = 0; i < k && from.length; i++) pick.push(from.splice(Math.floor(Math.random() * from.length), 1)[0]);
  crowd = pick.map((i, k) => ({ id: i, m: M[i], x: [.12, .84, .72, .28][k] + Math.random() * .06, y: 0, dir: Math.random() < .5 ? -1 : 1, lane: k % 2, seed: k * 2, walk: 0, hop: 0 }));
  document.querySelectorAll('#tira button').forEach(e => e.setAttribute('aria-pressed', e.dataset.t === b.type));
  tip('Toca el huevo para abrirlo', [['Dar calor al huevo', warm, 1]]); evoline(); if (jump) $('hero').scrollIntoView();
}
function tip(text, buttons) { $('tipt').textContent = text; $('tipb').replaceChildren(...buttons.map(([t, f, go]) => { const e = document.createElement('button'); e.className = 'btn' + (go ? ' go' : ''); e.textContent = t; e.onclick = f; return e; })); }
function warm() {
  if (!egg) return; egg.heat++; poke = performance.now();
  if (egg.heat < 7) return void ($('tipt').textContent = egg.heat < 4 ? 'Sigue, que se mueve' : '¡Se está abriendo!');
  const e = L.newEgg(data, b.type, Date.now()), m = S.look(M[e.mon], e.shiny); egg = null; flash = performance.now();
  born = { m, id: e.mon, shiny: e.shiny, x: .5, y: 0, dir: 1, lane: .5, seed: 1, walk: 0, hop: flash + 900 }; crowd.push(born); snd.speak(e.mon, m);
  tip(`¡Te ha tocado ${m.n}${e.shiny ? ' shiny' : ''}!`, [['Soltarlo por la página', () => { crowd = crowd.filter(o => o !== born); release(m, e.mon); }, 1], ['Otro huevo', () => choose(b)]]); evoline(e.mon);
}
function frame(now) {
  requestAnimationFrame(frame); if (!seen || document.hidden || !cv.clientWidth) { last = now; return; }
  const wide = cv.clientWidth > 700; W = wide ? Math.round(190 * cv.clientWidth / cv.clientHeight) : 130; H = Math.round(W * cv.clientHeight / cv.clientWidth);
  const k = b.type + W + 'x' + H; if (k !== key) { key = k; cv.width = W; cv.height = H; bg = document.createElement('canvas'); bg.width = W; bg.height = H; S.backdrop(bg.getContext('2d'), W, H, b); }
  const dt = Math.min(50, now - last); last = now; c.drawImage(bg, 0, 0); const base = H * .7, r = S.rnd(41), t = still ? 0 : now * .06;
  c.fillStyle = b.spark; c.globalAlpha = .7; for (let i = 0; i < W / 9; i++) { const q = r(), y = (r() * H * .66 + t * (.12 + q * .1)) % (H * .66); c.fillRect(Math.round(q * W + Math.sin(y / 9 + i) * 4), Math.round(['fire', 'ghost', 'psychic'].includes(b.type) ? H * .66 - y : y), i % 3 ? 1 : 2, i % 3 ? 1 : 2); } c.globalAlpha = 1;
  const paint = o => {
    const floor = Math.round(base + o.lane * H * .09), hop = now < o.hop; let go = false;
    if (!still) {
      if (o.m.fly) go = S.glide(o, now, dt, W, H * (wide ? .42 : .2), 15);
      else if (now < o.walk) { go = true; o.x += o.dir * dt * .011 / W; if (o.x < .06 || o.x > .94) { o.dir = o.x < .5 ? 1 : -1; o.x = Math.max(.06, Math.min(.94, o.x)); } }
      else if (Math.random() < dt / 2600) { o.walk = now + 1000 + Math.random() * 3000; o.dir = Math.random() < .5 ? -1 : 1; }
    } else if (o.m.fly) o.y = 20;
    const x = o.x * W, y = floor - o.y - (o.m.fly && !still ? S.bob(now, o.seed) : 0), s = Math.max(5, 10 - Math.round(o.y / 11));
    c.fillStyle = '#0003'; c.fillRect(Math.round(x - s), floor - 2, s * 2, 3);
    const a = S.drawMon(c, o.m, hop ? 'hop' : go ? 'walk' : 'idle', t + o.seed * 9, x, y, go && !hop && o.dir < 0); o.box = [x, y - a[2] / 2, Math.max(a[1], a[2]) / 2 + 5];
    if (o.shiny) S.icon(c, 'star', Math.round(x + a[1] / 2), Math.round(y - a[2] - 4));
  };
  [...crowd].sort((p, q) => p.lane - q.lane).forEach(paint);
  if (egg) { const y = Math.round(base + H * .07); c.fillStyle = '#0003'; c.fillRect(Math.round(W / 2 - 11), y - 2, 22, 4); S.drawEgg(c, W / 2, y, b, now - poke < 350 ? Math.sin((now - poke) / 35) * .16 : !still && Math.sin(now / 700) > .9 ? Math.sin(now / 45) * .08 : 0, egg.heat / 7); }
  if (now - flash < 700) { c.globalAlpha = 1 - (now - flash) / 700; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
cv.onclick = e => {
  const x = e.offsetX / cv.clientWidth * W, y = e.offsetY / cv.clientHeight * H, hit = crowd.find(o => o.box && Math.hypot(o.box[0] - x, o.box[1] - y) < o.box[2]);
  if (egg && Math.abs(x - W / 2) < 18 && y > H * .6 && y < H * .82) warm(); else if (hit) { hit.hop = performance.now() + 900; snd.speak(hit.id, hit.m); }
};
new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(cv);

/* ---------- biome strip ---------- */
for (const x of L.BIOMES) {
  const e = document.createElement('button'); e.dataset.t = x.type; e.innerHTML = `<canvas class="pix" width="100" height="58"></canvas><span>${x.name}<small>${x.label}</small></span>`;
  S.backdrop(e.firstChild.getContext('2d'), 100, 58, x); e.onclick = () => choose(x, true); $('tira').append(e);
}

/* ---------- small live portraits ---------- */
const lively = new Set();
function portrait(m, size, scale = 2.6, star) {
  const k = document.createElement('canvas'); k.className = 'pix'; k.width = k.height = size; k.style.width = size * scale + 'px'; const x = k.getContext('2d');
  lively.add({ k, draw(now) { x.clearRect(0, 0, size, size); S.drawMon(x, m, 'idle', still ? 0 : now * .06, size / 2, size - 3 - (m.fly && !still ? 3 + S.bob(now, size) : 0)); if (star) S.icon(x, 'star', size - 11, 2); } });
  return k;
}
function evoline(id) {
  const start = id || any(L.eggPool(data, b.type).filter(i => M[i].e.some(j => M[j].e.length)).concat(L.eggPool(data, b.type)[0])), box = $('linea'); box.replaceChildren(); let i = start, n = 0;
  while (i) { const f = document.createElement('figure'), t = document.createElement('figcaption'); t.textContent = M[i].n; f.append(portrait(M[i], 46, 2.4), t); box.append(f); i = M[i].e[0]; if (i) { const a = document.createElement('b'); a.textContent = n++ ? '48 h' : '24 h'; box.append(a); } }
}
for (const i of [92, 4, 147, 129].map(i => M[i]?.sh ? i : 1)) for (const s of [0, 1]) { const f = document.createElement('figure'); f.style.margin = 0; f.append(portrait(S.look(M[i], s), 44, 2.6, s), s ? 'Shiny' : M[i].n); $('shiny').append(f); }
setInterval(() => { const now = performance.now(); for (const o of lively) if (!o.k.isConnected) lively.delete(o); else { const r = o.k.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) o.draw(now); } }, 50);

/* ---------- clips play only on screen ---------- */
const clips = new IntersectionObserver(es => es.forEach(e => { e.isIntersecting ? e.target.play().catch(() => { e.target.controls = true; }) : e.target.pause(); }), { threshold: .3 });
document.querySelectorAll('#juegos video').forEach(v => { if (still) v.controls = true; else clips.observe(v); });

/* ---------- the walk ---------- */
const d = new Date(), hm = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); $('reloj').textContent = $('reloj2').textContent = hm;
document.querySelector('.apps').innerHTML = ['#e4572e', '#e0a020', '#4f9a4a', '#a85670', '#3f93cf', '#2b2440', '#625a78', '#1f9e78'].map(x => `<i style="background:${x}"></i>`).join('');
const walkers = new Set(), phone = paseo($('movil'), { mon: M[25] || M[172], food: 55, top: 8, bottom: 6, first: 2500, gap: 14000, high: .45, onOpen: () => $('hero').scrollIntoView(), onClose: () => phone.place(.5, 0) }); walkers.add(phone);
let loose = null, phoneOn = false; new IntersectionObserver(e => { phoneOn = e[0].isIntersecting; }).observe($('movil'));
function recall() { if (!loose) return; walkers.delete(loose); loose.stop(); loose = null; $('suelto').hidden = true; $('suelta').textContent = 'Soltarlo por esta página'; if (!egg) tip('¿Abrimos otro?', [['Otro huevo', () => choose(b), 1]]); }
function release(m, id) {
  recall(); $('suelto').hidden = false; loose = paseo($('suelto'), { mon: m, food: 60, top: 70, first: 6000, gap: 30000, voice: true, onVoice: () => snd.speak(id, m), onClose: recall, onOpen: () => $('hero').scrollIntoView() }); loose.place(.5, innerHeight * .2); walkers.add(loose);
  $('suelta').textContent = 'Guardarlo'; tip(`${m.n} anda suelto. Toca la isla de arriba.`, [['Otro huevo', () => choose(b), 1]]);
}
$('suelta').onclick = () => { if (loose) recall(); else { const m = born?.m || M[92]; crowd = crowd.filter(o => o !== born); release(m, born?.id || 92); } };
(function go(now) { requestAnimationFrame(go); if (phoneOn) phone.step(now); loose?.step(now); })(performance.now());

/* ---------- install ---------- */
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const tab = i => { for (const [t, p, on] of [['ta', 'pa', !i], ['ti', 'pi', i]]) { $(t).setAttribute('aria-selected', on); $(t).tabIndex = on ? 0 : -1; $(p).hidden = !on; } };
$('ta').onclick = () => tab(false); $('ti').onclick = () => tab(true); $('tabs').onkeydown = e => { if (/Arrow(Left|Right)/.test(e.key)) { const i = $('pi').hidden; tab(i); $(i ? 'ti' : 'ta').focus(); } }; tab(ios);
if (ios) { $('b1').classList.remove('go'); $('b2').classList.add('go'); $('b1').before($('b2')); }
if (/^https?:$/.test(location.protocol) && window.qrcode && !/claude/.test(location.hostname)) { const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname); q.make(); $('qrs').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } else $('qr').hidden = true;

// Android asks several questions during the install: show what to tap before the file arrives.
const aviso = $('aviso');
if (aviso.showModal) for (const e of document.querySelectorAll('[data-apk]')) e.addEventListener('click', ev => { ev.preventDefault(); aviso.showModal(); aviso.scrollTop = 0; });
$('bajar').onclick = () => setTimeout(() => aviso.close(), 400); $('nobajar').onclick = () => aviso.close();

choose(b); requestAnimationFrame(frame);
