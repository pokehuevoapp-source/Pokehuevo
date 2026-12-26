import * as L from './logic.js';
import { GAMES, GYM, action, pairs, echo, gym } from './games.js';
import * as T from './train.js';
import * as X from './explore.js';
import * as S from './scene.js';
import * as cloud from './cloud.js';
import * as snd from './sound.js';
import { APK_URL, ONLINE, TEST_YEAR } from './config.js';

const $ = id => document.getElementById(id);
const native = window.Android; // present only inside the Android app
const KEY = 'pokehuevo';
const data = await (await fetch('data.json')).json();
const NEWS = '1.11'; // the version whose news page was last read
const blank = () => ({ v: 1, uid: '', device: '', pets: [], active: '', updated: 0, coins: 0, candy: 0, vita: 0, gear: {}, news: NEWS });
let save = blank(), user = null, guest = false;
/** Fills in what older saves do not have. Without `news` it was made before the Training Update. */
const modern = s => { const o = { ...blank(), news: s.pets?.length ? '' : NEWS, ...s }; o.pets.forEach(L.upgrade); return o; };
try { save = modern(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode: play without storage */ }
const pet = () => save.pets.find(p => p.id === save.active);
const biome = t => L.BIOMES.find(b => b.type === t);

// The game lives on the phone. The cloud gets a copy on big moments (birth, evolution, new egg) and otherwise
// at most every half hour, when leaving. That keeps 1000 players inside Firebase's free 20,000 writes a day.
const GAP = 30 * 60000;
let timer = 0, sent = 0;
function upload(force) {
  clearTimeout(timer); timer = 0;
  if (!user || save.uid !== user.uid || save.updated <= sent || (!force && Date.now() - sent < GAP)) return;
  const before = sent; sent = save.updated;
  cloud.store(user.uid, save).catch(() => { sent = before; });
}
let ready = null;
/** Loads Firebase the first time something needs it. */
const connect = () => ready ||= cloud.init(onUser).catch(e => { ready = null; throw e; });
function persist(soon) {
  save.updated = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same as above */ }
  if (soon && user) { clearTimeout(timer); timer = setTimeout(() => upload(true), 4000); }
}

const sheet = S.sheet, drawEgg = S.drawEgg, backdrop = S.backdrop, icon = S.icon;
const drawMon = (c, id, ...rest) => S.drawMon(c, data.mons[id], ...rest);

/* ---------- screens ---------- */
const views = ['start', 'login', 'biomes', 'play', 'menu', 'games', 'arcade', 'offer', 'fav', 'online', 'extra', 'trip'];
function show(v) {
  if (v === 'login') connect().catch(() => { $('lmsg').textContent = 'No hay conexión. Puedes jugar sin cuenta y entrar más tarde.'; });
  for (const x of views) $(x).hidden = !(x === v || ((v === 'menu' || v === 'offer') && x === 'play' && pet())); if (v === 'biomes') $('back').hidden = !save.pets.length; }
function route() {
  $('msg').hidden = true;
  if (!save.device) return show('start');
  if (cloud.enabled && !user && !guest && !save.pets.length) return show('login');
  if (!pet()) return show('biomes');
  if (L.gift(save, data, Date.now())) persist(true);
  if (save.news !== NEWS) return extra(X.news, () => { save.news = NEWS; persist(); route(); }); // stays until the player closes it, even if the account connects meanwhile
  if (!later && L.yearOpen(save, Date.now(), TEST_YEAR)) return year();
  show('play'); hud();
}
let later = false, endYear = null; // put off until the next time the game opens
function year() {
  endYear?.(); show('trip'); const leave = why => { later = true; const p = pet(); if (why === 'done') { fx.x = .5; fx.y = 0; fx.tx = undefined; p.t = Date.now(); syncOverlay(); } route(); };
  endYear = X.year({ data, root: $('trip'), leave, next: () => { show('extra'); $('extra').scrollTop = 0; X.yearPick({ data, box: $('extra').firstChild, save: () => save, persist, leave }, TEST_YEAR); } });
}
/** Opens one of the screens in explore.js. */
function extra(f, leave = route) { show('extra'); $('extra').scrollTop = 0; f({ data, box: $('extra').firstChild, save: () => save, pet, persist, leave }); }
let sayT;
function say(t) { $('msg').textContent = t; $('msg').hidden = false; clearTimeout(sayT); sayT = setTimeout(() => { $('msg').hidden = true; }, 2600); }

document.querySelectorAll('[data-dev]').forEach(b => { b.onclick = () => { save.device = b.dataset.dev; persist(); route(); }; });
for (const b of L.BIOMES) {
  const e = document.createElement('button'); e.innerHTML = `<canvas width="100" height="58"></canvas><span>${b.name}<small>${b.label}</small></span>`;
  backdrop(e.firstChild.getContext('2d'), 100, 58, b);
  e.dataset.type = b.type;
  e.onclick = () => { if (!L.canAdopt(save.pets, data)) return route(); const p = L.newEgg(data, b.type, Date.now(), Math.random, save.fav); delete save.fav; save.pets.push(p); save.active = p.id; persist(true); syncOverlay(); route(); say('Toca el huevo para darle calor'); };
  $('grid').append(e);
}
icon($('star').getContext('2d'), 'star');
drawEgg($('egg0').getContext('2d'), 22, 38, biome('ghost'));

const BARS = [['food', 'Comida', '#e4572e'], ['mood', 'Ánimo', '#e0a020'], ['clean', 'Limpieza', '#3f93cf'], ['energy', 'Energía', '#7a5bbf']], WIDE = [['train', 'Ganas de entrenar', '#e07a1f'], ['grow', '', '#4f9a4a']];
$('bars').innerHTML = BARS.map(([k, n, c]) => `<div class="bar" data-k="${k}">${n}<i><b style="background:${c}"></b></i></div>`).join('') + WIDE.map(([k, n, c]) => `<div class="bar" data-k="${k}"><span${k === 'grow' ? ' id="glabel"' : ''}>${n}</span><i><b style="background:${c}"></b></i></div>`).join('');
const ACTS = [['feed', 'Comer'], ['play', 'Jugar'], ['wash', 'Bañar'], ['sleep', 'Dormir'], ['gym', 'Entrenar'], ['trip', 'Explorar'], ['moves', 'Ataques'], ['shop', 'Tienda']];
const OPEN = { play: () => pickGame(), gym: () => pickGame(true), trip: () => explore(), moves: () => extra(X.moves), shop: () => extra(X.shop) };
for (const [a, n] of ACTS) {
  const e = document.createElement('button'); e.id = 'a-' + a; e.innerHTML = `<canvas width="10" height="10"></canvas><span>${n}</span>`; icon(e.firstChild.getContext('2d'), a);
  e.onclick = () => OPEN[a] ? OPEN[a]() : doAct(a); $('acts').append(e);
}
const evo = document.createElement('button'); evo.className = 'go all'; evo.textContent = '¡Quiere evolucionar!'; evo.hidden = true; $('acts').prepend(evo);

function hud() {
  const p = pet(); if (!p) return; snd.calm(p.asleep);
  const m = data.mons[p.mon], egg = !p.born;
  $('name').textContent = egg ? p.special ? 'Huevo del creador' : 'Huevo de ' + (p.won ? m.n : biome(p.biome).name) : `${m.n} Nv ${p.lv}`; $('star').hidden = egg || !p.shiny;
  const last = !egg && !m.e.length, goal = L.GROW[Math.min(p.stage, 1)];
  document.querySelectorAll('.bar').forEach(b => {
    const g = b.dataset.k === 'grow'; b.hidden = egg && !g;
    b.querySelector('b').style.width = Math.min(100, egg ? p.egg / L.HATCH * 100 : g ? (last ? 100 : p.grow / goal * 100) : p[b.dataset.k]) + '%';
  });
  $('glabel').textContent = egg ? 'Calor' : last ? 'Etapa final' : 'Crecimiento';
  for (const [a] of ACTS) $('a-' + a).hidden = egg;
  $('a-sleep').lastChild.textContent = p.asleep ? 'Despertar' : 'Dormir'; const left = Math.ceil((100 - p.energy) / L.REST * 60);
  document.querySelector('[data-k=energy]').firstChild.data = p.asleep ? `Descansa: ${left} min` : 'Energía';
  evo.hidden = !L.canEvolve(p, data);
}
const fx = { anim: '', until: 0, x: .5, y: 0, dir: 1, walk: 0, drag: null, hearts: [], flash: 0, poke: 0 };
const play = (n, ms) => { fx.anim = n; fx.until = performance.now() + ms; };
const voice = (p, v) => p?.born && snd.speak(p.mon, data.mons[p.mon], v);
function hatched(p) { setTimeout(() => voice(p), 500); fx.flash = performance.now(); say(p.shiny ? `¡Ha nacido ${data.mons[p.mon].n} shiny!` : `¡Ha nacido ${data.mons[p.mon].n}!`); persist(true); syncOverlay(); }
function doAct(a, q) {
  const p = pet(); if (!p) return;
  if (L.advance(p, Date.now())) return hatched(p), hud();
  const no = L.act(p, a, q);
  if (no) say(no);
  else if (a === 'feed') { voice(p, .16); play(data.mons[p.mon].a.eat ? 'eat' : 'hop', 1500); }
  else if (a === 'play' || a === 'pet') { play('hop', 900); if (p.born) { fx.hearts.push(performance.now()); voice(p); } fx.poke = performance.now(); }
  else if (a === 'wash') say('¡Reluciente!');
  else if (a === 'train') play('hop', 900);
  if (L.advance(p, Date.now())) hatched(p);
  hud(); persist(); if (a === 'feed' || a === 'sleep') syncOverlay();
}
evo.onclick = () => { const p = pet(), was = data.mons[p.mon].n; if (!L.canEvolve(p, data)) return; L.evolve(p, data); fx.flash = performance.now(); setTimeout(() => voice(p), 400); say(`¡${was} ha evolucionado a ${data.mons[p.mon].n}!`); hud(); persist(true); syncOverlay(); if (L.isFinal(p, data)) setTimeout(offer, 2200); };

/* ---------- minigames ---------- */
let quit = () => {};
function pickGame(train) {
  const p = pet(), no = p.asleep ? 'Está durmiendo' : p.energy < (train ? 12 : 10) ? 'Está agotado' : train && p.train < 20 ? 'Ahora no le apetece entrenar' : ''; if (no) return say(no);
  $('games').style.background = train ? '#3f5a94' : ''; $('gtitle').textContent = train ? 'Gimnasio' : 'Minijuegos'; $('ghint').textContent = train ? 'Cuanto mejor lo hagas, más experiencia gana.' : 'Cuanto mejor lo hagas, más se anima tu Pokémon.';
  $('glist').replaceChildren(...(train ? GYM : GAMES).map(g => {
    const e = document.createElement('button'), b = document.createElement('b'), s = document.createElement('small'), r = save.best?.[g.id];
    b.textContent = g.name; s.textContent = g.text + (r ? ` Récord: ${r}.` : ''); e.append(b, s); e.onclick = () => runGame(g); return e;
  }));
  show('games');
}
function runGame(g) {
  const p = pet(), label = t => { if ($('glab').textContent !== t) $('glab').textContent = t; };
  quit(); show('arcade'); $('gend').hidden = true; const cards = g.id === 'pairs' || g.id === 'echo'; $('gcv').hidden = cards; $('cards').hidden = !cards;
  const train = GYM.includes(g), done = n => {
    const old = save.best?.[g.id], rec = n > 0 && (!old || (g.low ? n < old : n > old));
    if (rec) save.best = { ...save.best, [g.id]: n };
    let more = ''; doAct(train ? 'train' : 'play', g.quality(n));
    if (train) { const xp = Math.round((8 + 30 * g.quality(n)) * (1 + p.lv * .06)), up = T.gain(p, xp, data); more = ` Gana ${xp} de experiencia. ${X.levelled(up, data.mons[p.mon].n, p.lv)}`; hud(); persist(!!up.up); }
    $('gres').textContent = g.low ? `${n} intentos` : `${n} ${g.unit}`;
    $('gtxt').textContent = rec ? '¡Nuevo récord!' : `Récord: ${save.best?.[g.id] || 0}`; $('gtxt').textContent += (train && !rec ? '.' : '') + more; $('gend').hidden = false; $('gagain').disabled = pet().energy < 12 || (train && pet().train < 20);
  };
  $('gagain').onclick = () => runGame(g);
  if (cards) {
    const all = L.eggPool(data, p.biome).sort(() => Math.random() - .5).slice(0, g.id === 'echo' ? 4 : 6); $('cards').classList.toggle('four', g.id === 'echo');
    quit = (g.id === 'echo' ? echo : pairs)($('cards'), label, all, (k, id) => { const x = k.getContext('2d'), im = sheet(data.mons[id].f), go = () => drawMon(x, id, 'idle', 0, 24, 46); if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go); }, id => data.mons[id].n, done, id => snd.speak(id, data.mons[id]));
  } else quit = (train ? gym : action)(g.id, $('gcv'), label, { fly: !!data.mons[p.mon].fly, beep: snd.beep, mon: (c, a, t, x, y, f) => S.drawMon(c, S.look(data.mons[p.mon], p.shiny), a, t, x, y, f), icon, bg: (c, w, h) => backdrop(c, w, h, biome(p.biome)) }, done);
}
$('gquit').onclick = () => { quit(); route(); }; $('gdone').onclick = route; $('gback').onclick = route;

let endTrip = null;
function explore() {
  const p = pet(); if (p.asleep) return say('Está durmiendo'); const no = L.act({ ...p }, 'trip'); if (no) return say(no);
  native?.stopPet(); show('trip');
  endTrip = X.trip({ data, root: $('trip'), save: () => save, pet, persist, leave: t => { endTrip?.(); endTrip = null; route(); if (t) say(t); } });
}

/* ---------- scene ---------- */
const FLOOR = .7;
const cv = $('scene'), c = cv.getContext('2d'); let bg, bgKey = '';
const still = matchMedia('(prefers-reduced-motion: reduce)');
function frame(now) {
  requestAnimationFrame(frame);
  const p = pet(); if ($('play').hidden || !p || !cv.clientWidth) return;
  const w = cv.clientWidth > cv.clientHeight ? Math.round(170 * cv.clientWidth / cv.clientHeight) : 120, h = Math.round(w * cv.clientHeight / cv.clientWidth), b = biome(p.biome);
  if (bgKey !== b.type + w + h) { bgKey = b.type + w + h; cv.width = w; cv.height = h; bg = document.createElement('canvas'); bg.width = w; bg.height = h; backdrop(bg.getContext('2d'), w, h, b); }
  c.drawImage(bg, 0, 0);
  const floor = Math.round(h * FLOOR), tick = still.matches ? 0 : now * .06;
  c.fillStyle = b.spark; const r = S.rnd(41);
  for (let i = 0; i < 12; i++) { const s = r(), y = (r() * h * .66 + tick * (.12 + s * .1)) % (h * .66); c.globalAlpha = .7; c.fillRect(Math.round(s * w + Math.sin(y / 9 + i) * 4), Math.round(['fire', 'ghost', 'psychic'].includes(b.type) ? h * .66 - y : y), 1 + (i % 3 === 0), 1 + (i % 3 === 0)); }
  c.globalAlpha = 1;
  const flash = now - fx.flash < 900 && fx.flash;
  if (!p.born) {
    c.fillStyle = '#0003'; c.fillRect(w / 2 - 11, floor - 2, 22, 4);
    const wob = now - fx.poke < 350 ? Math.sin((now - fx.poke) / 35) * .16 : Math.sin(now / 700) > .93 && !still.matches ? Math.sin(now / 45) * .08 : 0;
    drawEgg(c, w / 2, floor, S.eggLook(p, b), wob, p.egg / L.HATCH);
  } else {
    const flyer = !!data.mons[p.mon].fly, free = !fx.drag && !p.asleep && !still.matches; let gliding = false;
    if (flyer && free) gliding = S.glide(fx, now, Math.min(60, now - (fx.last || now)), w, h * .27); fx.last = now;
    const busy = now < fx.until, anim = p.asleep ? 'sleep' : fx.drag ? (data.mons[p.mon].a.hurt ? 'hurt' : 'idle') : busy ? fx.anim : (flyer ? gliding : fx.walk > now) ? 'walk' : 'idle';
    if (!flyer && free && !busy) {
      if (fx.walk > now) { fx.x += fx.dir * .0016; if (fx.x < .18 || fx.x > .82) { fx.dir = fx.x < .5 ? 1 : -1; fx.x = Math.max(.18, Math.min(.82, fx.x)); } }
      else if (Math.random() < .006) { fx.walk = now + 1200 + Math.random() * 2200; fx.dir = Math.random() < .5 ? -1 : 1; }
    }
    if (!fx.drag && fx.y > 0 && (!flyer || p.asleep)) fx.y = Math.max(0, fx.y - 4);
    if (flyer && still.matches && !p.asleep && !fx.drag) fx.y = h * .1;
    const x = fx.x * w, y = Math.round(floor - fx.y - (flyer && free ? S.bob(now) : 0)), sh = Math.max(5, 10 - Math.round(fx.y / 9));
    c.fillStyle = '#0003'; c.fillRect(Math.round(x - sh), floor - 2, sh * 2, 4);
    if (p.shiny && !still.matches) for (let i = 0; i < 3; i++) { const t = (now / 1500 + i / 3) % 1; if (t < .3) { c.fillStyle = '#fff7a8'; const sx = Math.round(x + Math.sin(i * 2.4 + Math.floor(now / 1500 + i / 3)) * 15), sy = Math.round(y - 8 - ((i * 13 + Math.floor(now / 1500) * 7) % 24)); c.fillRect(sx - 1, sy, 3, 1); c.fillRect(sx, sy - 1, 1, 3); } }
    const a = S.drawMon(c, S.look(data.mons[p.mon], p.shiny), anim, tick || 0, x, y, anim === 'walk' && fx.dir < 0);
    if (p.clean < 30) { c.fillStyle = '#6b4a2a'; for (const [i, j] of [[-9, -6], [6, -12], [1, -4]]) c.fillRect(Math.round(x + i), y + j, 3, 2); }
    if (p.asleep) { c.fillStyle = '#1a1440'; c.globalAlpha = .4; c.fillRect(0, 0, w, h); c.globalAlpha = 1; c.fillStyle = '#fff'; c.font = '10px monospace'; c.fillText('z', x + 10, y - a[2] - (now / 90 % 12)); }
    fx.hearts = fx.hearts.filter(t => now - t < 900); for (const t of fx.hearts) icon(c, 'heart', Math.round(x + 8), Math.round(y - a[2] - (now - t) / 70));
  }
  if (flash) { c.globalAlpha = 1 - (now - fx.flash) / 900; c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.globalAlpha = 1; }
}
let down = null;
const onPet = (px, py) => { const up = (FLOOR * cv.clientHeight - py) / cv.clientHeight * cv.height - fx.y; return Math.abs(px / cv.clientWidth - fx.x) < .2 && up > -14 && up < 52; };
cv.onpointerdown = e => { down = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = e => {
  const p = pet(); if (!down || !p?.born || p.asleep) return;
  if (!fx.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) return;
  const near = onPet(down.x, down.y);
  if (!fx.drag && !near) return;
  fx.drag = true; fx.x = Math.max(.1, Math.min(.9, e.clientX / cv.clientWidth)); fx.y = Math.max(0, (FLOOR - e.clientY / cv.clientHeight) * cv.height - 12);
};
cv.onpointerup = cv.onpointercancel = e => {
  const p = pet(), tap = down && !fx.drag; if (fx.drag) fx.tx = undefined; fx.drag = null; down = null;
  if (e.type === 'pointerup' && tap && p && !p.asleep && (p.born ? onPet(e.clientX, e.clientY) : e.clientY / cv.clientHeight > .45)) doAct('pet');
};

/* ---------- Android overlay ---------- */
function syncOverlay() {
  const p = pet(); if (!native || !p) return;
  if (!p.born) return native.stopPet();
  if (!native.isWalking()) return;
  startOverlay();
}
function startOverlay() {
  const p = pet(), m = S.look(data.mons[p.mon], p.shiny), b = biome(p.biome);
  native.startPet(JSON.stringify({ name: m.n, sheet: `sprites/${m.f}.png`, anims: m.a, food: p.food, energy: p.energy, asleep: !!p.asleep, t: p.t, fly: !!m.fly, climb: !!m.climb, voice: snd.packed(p.mon, data.mons[p.mon]), color: b.far }));
}
function pullEvents() {
  if (!native) return; const p = pet(), ev = JSON.parse(native.takeEvents() || '[]');
  if (p && ev.length) { L.replay(p, ev); persist(); }
}

/* ---------- menu ---------- */
const sound = () => { save.sound ||= { music: true, voice: true }; snd.set('music', save.sound.music); snd.set('voice', save.sound.voice); $('smusic').textContent = `Música: ${save.sound.music ? 'sí' : 'no'}`; $('svoice').textContent = `Voces y efectos: ${save.sound.voice ? 'sí' : 'no'}`; };
$('smusic').onclick = () => { save.sound.music = !save.sound.music; sound(); persist(); }; $('svoice').onclick = () => { save.sound.voice = !save.sound.voice; sound(); voice(pet()); persist(); };
let live = null;
$('goonline').onclick = async () => {
  if (!user) return show('login');
  $('obox').replaceChildren(); show('online'); const { online } = await import('./online.js');
  live = online({ box: $('obox'), data, save: () => save, pet, persist, leave: () => { live?.close(); live = null; syncOverlay(); route(); } });
};
function menu() {
  sound(); $('goonline').hidden = !ONLINE || !cloud.enabled; $('soon').hidden = ONLINE;
  const free = L.canAdopt(save.pets, data); $('more').disabled = !free; $('morehint').hidden = free;
  $('who').textContent = user ? `Cuenta: ${user.email || user.displayName}` : save.uid ? 'Tienes cuenta, pero ahora no hay conexión. Puedes seguir jugando.' : 'Juegas sin cuenta: la partida está solo en este móvil.';
  $('del').hidden = !user; $('del').textContent = 'Borrar mi cuenta'; $('delhint').hidden = true;
  $('account').textContent = user ? 'Cerrar sesión' : cloud.enabled ? 'Entrar o crear cuenta' : 'Cuentas: aún sin activar'; $('account').disabled = !cloud.enabled;
  const d = $('devbox'), p = pet(); d.replaceChildren();
  const btn = (t, f) => { const e = document.createElement('button'); e.textContent = t; e.onclick = f; d.append(e); };
  const note = t => { const e = document.createElement('p'); e.textContent = t; d.append(e); };
  if (save.device === 'android') {
    if (native) {
      if (!native.canOverlay()) {
        btn('Dar permiso para salir a la pantalla', () => native.askOverlay());
        if (native.openAppInfo) {
          note('¿Sale en gris o dice «Ajuste restringido»? Abre los ajustes de la app, toca los tres puntos ⋮ de arriba y «Permitir ajustes restringidos». Luego vuelve y dale el permiso.');
          btn('Abrir los ajustes de la app', () => native.openAppInfo());
        }
      }
      else if (native.isWalking()) btn('Guardar al Pokémon', () => { native.stopPet(); menu(); });
      else btn('Sacar a pasear por la pantalla', () => { if (!p?.born) { show('play'); return say('Primero tiene que nacer'); } startOverlay(); menu(); });
    } else if (APK_URL) { const e = document.createElement('a'); e.className = 'btn go'; e.href = APK_URL; e.textContent = 'Descargar la app de Android'; d.append(e); }
    else note('En la app de Android tu Pokémon podrá salir a pasear por la pantalla.');
  } else note('En iPhone, abre esta web en Safari, toca Compartir y luego «Añadir a pantalla de inicio».');
  $('box').replaceChildren(...save.pets.map(q => {
    const e = document.createElement('button'), k = document.createElement('canvas'), s = document.createElement('span'); k.width = k.height = 48;
    s.textContent = q.born ? data.mons[q.mon].n + (q.shiny ? ' shiny' : '') + ` Nv ${q.lv}` : q.special ? 'Huevo del creador' : q.won ? `Huevo de ${data.mons[q.mon].n}` : 'Huevo'; e.append(k, s); if (q.id === save.active) e.style.background = '#ffe28a';
    const x = k.getContext('2d'), m = S.look(data.mons[q.mon], q.shiny), im = sheet(m.f), go = () => { S.drawMon(x, m, 'idle', 0, 24, 46); if (q.shiny) icon(x, 'star', 2, 2); };
    if (!q.born) drawEgg(x, 24, 42, S.eggLook(q, biome(q.biome))); else if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go);
    e.onclick = () => { if (q.id !== save.active) { if (p) L.advance(p, Date.now()); q.t = Date.now(); save.active = q.id; fx.x = .5; fx.y = 0; fx.tx = undefined; persist(true); syncOverlay(); } route(); };
    return e;
  }));
  show('menu');
}
$('open').onclick = menu; $('close').onclick = route; $('back').onclick = route;
$('more').onclick = () => { const p = pet(); if (p) L.advance(p, Date.now()); offer(); };

/* ---------- adoption ---------- */
function offer() {
  if (!pet() || !L.canAdopt(save.pets, data)) return;
  const p = pet(); $('otext').textContent = L.isFinal(p, data) ? `${data.mons[p.mon].n} ha llegado a su etapa final y se queda contigo. Puedes adoptar uno nuevo.` : 'Puedes adoptar uno nuevo.';
  show('offer');
}
function favorite(id) {
  if (id) save.fav = id; else delete save.fav; persist();
  const m = data.mons[id], near = [];
  document.querySelectorAll('#grid button').forEach(e => { const on = !!m && m.t.includes(e.dataset.type); e.classList.toggle('near', on); e.style.order = on ? -1 : 0; if (on) near.push(biome(e.dataset.type).name); });
  $('bhint').textContent = m ? `Tu favorito es ${m.n}. Tienes un 40 % de posibilidades en ${near.join(' o ')}.` : 'El huevo será de su tipo. Lo que hay dentro es sorpresa.';
  show('biomes'); $('biomes').scrollTop = 0;
}
$('ofav').onclick = () => {
  if (!$('flist').childElementCount) {
    const seen = new IntersectionObserver(es => es.forEach(({ isIntersecting, target: e }) => { if (!isIntersecting) return; seen.unobserve(e); const m = data.mons[e.dataset.id], im = sheet(m.f), go = () => S.drawMon(e.firstChild.getContext('2d'), m, 'idle', 0, 24, 46); if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go); }), { root: $('fav'), rootMargin: '200px' });
    for (const id of data.starters) { const e = document.createElement('button'), k = document.createElement('canvas'); k.width = k.height = 48; e.append(k, data.mons[id].n); e.dataset.id = id; e.onclick = () => favorite(id); $('flist').append(e); seen.observe(e); }
  }
  $('fq').value = ''; $('fq').oninput(); show('fav');
};
const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
$('fq').oninput = () => { const q = plain($('fq').value.trim()); let n = 0; for (const e of $('flist').children) { e.hidden = !plain(e.textContent).includes(q); n += !e.hidden; } $('fnone').hidden = n > 0; };
$('oany').onclick = () => favorite(0); $('onot').onclick = route; $('fback').onclick = offer;
$('swap').onclick = () => { save.device = ''; route(); };
$('account').onclick = async () => {
  if (!user) return show('login');
  try { await cloud.store(user.uid, save); } catch { show('play'); return say('Sin conexión: no cierro sesión para no perder nada'); }
  native?.stopPet(); const device = save.device; save = { ...blank(), device }; await cloud.signOut(); persist(); route();
};
$('del').onclick = async () => {
  if ($('delhint').hidden) { $('delhint').textContent = 'Se borrarán tu cuenta y tu partida, y no se pueden recuperar.'; $('delhint').hidden = false; $('del').textContent = 'Sí, borrar para siempre'; return; }
  const device = save.device, owner = user; clearTimeout(timer); user = null; // stops a pending save from bringing the data back
  try { await cloud.remove(); } catch (e) { user = owner; persist(true); $('delhint').textContent = cloud.explain(e); return; }
  native?.stopPet(); save = { ...blank(), device }; persist(); route();
};
$('names').textContent = data.credits.map(([n]) => n).join(', ');

/* ---------- accounts ---------- */
const busy = async (f, done) => {
  $('lmsg').textContent = 'Un momento…';
  try { await connect(); await f(); $('lmsg').textContent = done || ''; } catch (e) { $('lmsg').textContent = cloud.explain(e); }
};
$('google').onclick = () => busy(cloud.google, native ? 'Termina en el navegador y vuelve aquí.' : '');
$('form').onsubmit = e => { e.preventDefault(); busy(() => cloud.signIn($('mail').value.trim(), $('pass').value)); };
$('up').onclick = () => busy(() => cloud.signUp($('mail').value.trim(), $('pass').value));
$('lost').onclick = () => busy(() => cloud.recover($('mail').value.trim()), 'Si ese correo tiene cuenta, te llegará un mensaje para cambiar la contraseña.');
$('guest').onclick = () => { guest = true; route(); };
async function onUser(u) {
  user = null;
  if (!u) { if ($('login').hidden) route(); return; } // connecting must not close the sign-in form
  let remote;
  try { remote = await cloud.load(u.uid); } catch { return say('Sin conexión: sigues con la partida de este móvil'); }
  if (save.uid === u.uid) { if (remote && remote.updated > save.updated) save = { ...modern(remote), device: save.device }; }
  else if (save.uid) save = { ...modern(remote || blank()), device: save.device }; // another person's save: never mix
  else if (remote) { // guest progress joins the account instead of replacing it
    const ids = new Set(remote.pets.map(p => p.id));
    remote = modern(remote); const gear = { ...save.gear }; for (const [k, v] of Object.entries(remote.gear)) gear[k] = Math.max(v, gear[k] || 0);
    save = { ...remote, best: { ...save.best, ...remote.best }, coins: remote.coins + save.coins, candy: remote.candy + save.candy, vita: remote.vita + save.vita, gear, device: save.device, pets: [...remote.pets, ...save.pets.filter(p => !ids.has(p.id) && !(p.special && remote.gift) && !(p.year && remote.year))] };
  }
  const same = save.uid === u.uid; save.uid = u.uid; user = u; sent = remote?.updated || 0;
  if (same) { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* no storage */ } upload(!remote); } else persist(true);
  $('pass').value = ''; route();
}

/* ---------- loop ---------- */
function step() { pullEvents(); cloud.finishGoogle().catch(e => { if ($('login').hidden) say(cloud.explain(e)); else $('lmsg').textContent = cloud.explain(e); }); const p = pet(); if (!p) return; if (L.advance(p, Date.now())) hatched(p); hud(); const n = L.need(p); if (n && $('msg').hidden) say(n); }
setInterval(() => { if (!document.hidden) step(); }, 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (pet()) { const due = !!timer; persist(); upload(due); } } else { step(); if (native && !$('menu').hidden) menu(); } });
sound(); snd.listen(true); route(); step(); requestAnimationFrame(frame);
const pending = () => { try { return !!localStorage.getItem('pokehuevo-login'); } catch { return false; } };
if (save.uid || (native && pending())) connect().catch(() => {});
addEventListener('online', () => { if (save.uid && !user) connect().catch(() => {}); });
if (!native && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
