// Five minigames. Each reports a score and q (0 to 1), which decides how much the pet cheers up.
export const GAMES = [
  ['berries', 'Lluvia de bayas', 'Arrastra a tu Pokémon para coger bayas. Esquiva las rocas.', 'bayas', n => n / 25],
  ['jump', 'Salta rocas', 'Toca para saltar. Cada vez va más rápido.', 'saltos', n => n / 15],
  ['pairs', 'Parejas', 'Encuentra las seis parejas en los menos intentos posibles.', 'intentos', n => (20 - n) / 12],
  ['echo', 'Eco', 'Escucha a los cuatro Pokémon y repite el orden.', 'rondas', n => n / 8],
  ['pop', 'Asoma y toca', 'Toca las bayas que asoman antes de que se escondan. Las rocas no.', 'puntos', n => n / 25],
].map(([id, name, text, unit, q]) => ({ id, name, text, unit, low: id === 'pairs', quality: n => Math.max(0, Math.min(1, q(n))) }));

const W = 120, TIME = 25000;

/** kit: { mon(c, anim, tick, x, y, flip), icon(c, name, x, y), bg(c, w, h) }. Returns a function that stops the game. */
export function action(id, cv, label, kit, done) {
  if (id === 'pop') return pop(cv, label, kit, done);
  const H = Math.round(W * cv.clientHeight / cv.clientWidth), floor = Math.round(H * .8), c = cv.getContext('2d');
  cv.width = W; cv.height = H;
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H; kit.bg(bg.getContext('2d'), W, H);
  let raf, last = 0, t = 0, score = 0, next = 600, over = false, flash = 0;
  let x = id === 'jump' ? 28 : 60, to = 60, y = 0, vy = 0, dir = 1; const things = [];
  const rock = (px, py) => { c.fillStyle = '#2b2440'; c.fillRect(px - 6, py - 9, 12, 9); c.fillStyle = '#8b8494'; c.fillRect(px - 5, py - 8, 10, 7); c.fillStyle = '#b9b2c2'; c.fillRect(px - 4, py - 8, 5, 2); };
  const at = e => { to = Math.max(12, Math.min(W - 12, e.clientX / cv.clientWidth * W)); };
  cv.onpointerdown = e => { if (id === 'jump') { if (y === 0) vy = 215; } else at(e); };
  cv.onpointermove = e => { if (id === 'berries' && (e.buttons || e.pointerType === 'touch')) at(e); };
  const end = () => { over = true; cancelAnimationFrame(raf); cv.onpointerdown = cv.onpointermove = null; done(score); };
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(50, now - (last || now)) / 1000; last = now; t += dt * 1000; flash -= dt;
    const speed = id === 'jump' ? 62 + t / 420 : 62 + t / 500;
    if (t > next) {
      if (id === 'jump') { things.push({ x: W + 10 }); next = t + (105 + Math.random() * 75) / speed * 1000; }
      else { things.push({ x: 10 + Math.random() * (W - 20), y: -8, bad: Math.random() < .25 }); next = t + 520 - t / 100; }
    }
    if (id === 'jump') { vy -= 620 * dt; y = Math.max(0, y + vy * dt); if (y === 0) vy = 0; }
    else { const d = to - x; if (Math.abs(d) > .6) dir = Math.sign(d); x += Math.sign(d) * Math.min(Math.abs(d), 190 * dt); }
    for (const o of things) {
      if (id === 'jump') {
        o.x -= speed * dt;
        if (!o.gone && o.x < x - 14) { o.gone = true; score++; }
        if (Math.abs(o.x - x) < 11 && y < 7) return end();
      } else {
        o.y += speed * dt;
        if (!o.gone && Math.abs(o.x - x) < 15 && o.y > floor - 26 && o.y < floor + 4) { o.gone = true; score = Math.max(0, score + (o.bad ? -3 : 1)); if (o.bad) flash = .25; }
      }
    }
    while (things[0] && (id === 'jump' ? things[0].x < -12 : things[0].gone || things[0].y > floor + 6)) things.shift();
    c.drawImage(bg, 0, 0);
    for (const o of things) if (id === 'jump') rock(Math.round(o.x), floor); else if (!o.gone) { if (o.bad) rock(Math.round(o.x), Math.round(o.y)); else kit.icon(c, 'feed', Math.round(o.x - 5), Math.round(o.y - 9)); }
    c.fillStyle = '#0003'; c.fillRect(Math.round(x - 10), floor - 2, 20, 4);
    const still = id === 'berries' && Math.abs(to - x) < 1;
    const lift = kit.fly && y === 0 ? 5 + Math.round(Math.sin(t / 300) * 2) : y;
    kit.mon(c, y > 0 ? 'hop' : flash > 0 ? 'hurt' : still ? 'idle' : 'walk', t * .06, x, floor - lift, id === 'berries' && !still && dir < 0);
    label(id === 'jump' ? `Saltos: ${score}` : `Bayas: ${score} · ${Math.max(0, Math.ceil((TIME - t) / 1000))} s`);
    if (id === 'berries' && t >= TIME) end();
  }
  raf = requestAnimationFrame(frame);
  return () => { if (!over) { over = true; cancelAnimationFrame(raf); cv.onpointerdown = cv.onpointermove = null; } };
}

/** draw(canvas, monId) paints one card. names(monId) gives its label. */
export function pairs(box, label, ids, draw, names, done) {
  const deck = [...ids, ...ids]; let open = [], tries = 0, left = ids.length, stop = false;
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  label('Intentos: 0');
  box.replaceChildren(...deck.map((id, n) => {
    const e = document.createElement('button'), k = document.createElement('canvas'); k.width = k.height = 48; e.append(k); e.dataset.mon = id;
    const face = up => { e.classList.toggle('up', up); e.setAttribute('aria-label', up ? names(id) : `Carta ${n + 1}`); }; face(false); draw(k, id);
    e.onclick = () => {
      if (stop || open.length === 2 || e.classList.contains('up')) return;
      face(true); open.push({ id, face });
      if (open.length < 2) return;
      label(`Intentos: ${++tries}`);
      if (open[0].id === open[1].id) { open = []; if (!--left) setTimeout(() => { if (!stop) done(tries); }, 500); }
      else setTimeout(() => { open.forEach(o => o.face(false)); open = []; }, 700);
    };
    return e;
  }));
  return () => { stop = true; };
}

/** Repeat the order in which the four called. */
export function echo(box, label, ids, draw, names, done, call) {
  const seq = []; let at = 0, busy = true, stop = false; const wait = ms => new Promise(r => setTimeout(r, ms));
  const cards = ids.slice(0, 4).map(id => { const e = document.createElement('button'), k = document.createElement('canvas'); k.width = k.height = 48; draw(k, id); e.append(k); e.dataset.mon = id; e.setAttribute('aria-label', names(id)); return e; }); box.replaceChildren(...cards);
  const light = async (i, ms = 420) => { cards[i].classList.add('lit'); call(+cards[i].dataset.mon); await wait(ms); cards[i].classList.remove('lit'); };
  async function round() { busy = true; seq.push(Math.floor(Math.random() * 4)); label(`Ronda ${seq.length}: escucha`); await wait(700); for (const i of seq) { if (stop) return; await light(i); await wait(180); } at = 0; busy = false; if (!stop) label(`Ronda ${seq.length}: te toca`); }
  cards.forEach((e, i) => { e.onclick = () => { if (busy || stop) return; light(i, 260); if (i !== seq[at]) { busy = true; stop = true; setTimeout(() => done(seq.length - 1), 500); } else if (++at === seq.length) { busy = true; setTimeout(() => !stop && round(), 500); } }; });
  round(); return () => { stop = true; };
}

function pop(cv, label, kit, done) {
  const H = Math.round(W * cv.clientHeight / cv.clientWidth), c = cv.getContext('2d'), top = Math.round(H * .26), gap = Math.round(H * .17); cv.width = W; cv.height = H;
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H; kit.bg(bg.getContext('2d'), W, H);
  const holes = Array.from({ length: 12 }, (_, i) => ({ x: 22 + (i % 3) * 38, y: top + 22 + Math.floor(i / 3) * gap, until: 0, from: 0, bad: false })); let raf, last = 0, t = 0, score = 0, next = 500, over = false;
  const stop = () => { over = true; cancelAnimationFrame(raf); cv.onpointerdown = null; };
  cv.onpointerdown = e => { const x = e.clientX / cv.clientWidth * W, y = e.clientY / cv.clientHeight * H, h = holes.find(o => o.until > t && Math.abs(o.x - x) < 17 && y > o.y - 24 && y < o.y + 10); if (!h) return; h.until = 0; score = Math.max(0, score + (h.bad ? -3 : 1)); kit.beep(h.bad ? 130 : 620, 90); };
  function frame(now) {
    raf = requestAnimationFrame(frame); t += Math.min(50, now - (last || now)); last = now;
    if (t > next) { const free = holes.filter(o => o.until < t); if (free.length) { const o = free[Math.floor(Math.random() * free.length)]; o.from = t; o.until = t + Math.max(620, 1250 - t / 40); o.bad = Math.random() < .24; } next = t + Math.max(330, 760 - t / 55); }
    c.drawImage(bg, 0, 0); c.fillStyle = '#2b244088'; c.fillRect(0, top - 8, W, gap * 4 + 6);
    for (const o of holes) { c.fillStyle = '#17141f'; c.fillRect(o.x - 13, o.y - 2, 26, 7); c.fillRect(o.x - 10, o.y - 4, 20, 11); if (o.until > t) { const up = Math.min(1, (t - o.from) / 110, (o.until - t) / 110), y = Math.round(o.y + 2 - up * 14); c.save(); c.beginPath(); c.rect(o.x - 14, o.y - 30, 28, 33); c.clip(); if (o.bad) { c.fillStyle = '#2b2440'; c.fillRect(o.x - 8, y, 16, 14); c.fillStyle = '#8b8494'; c.fillRect(o.x - 7, y + 1, 14, 12); c.fillStyle = '#b9b2c2'; c.fillRect(o.x - 5, y + 2, 6, 3); } else { c.translate(o.x - 9, y - 5); c.scale(2, 2); kit.icon(c, 'feed'); } c.restore(); } }
    label(`Puntos: ${score} · ${Math.max(0, Math.ceil((TIME - t) / 1000))} s`); if (t >= TIME) { stop(); done(score); }
  }
  raf = requestAnimationFrame(frame); return () => { if (!over) stop(); };
}

/* ---------- gym: each game reports a score and q (0 to 1), like the minigames ---------- */
export const GYM = [
  ['lift', 'Pesas', 'Toca cuando la marca esté en la zona verde. Doce levantadas.', 'levantadas', n => n / 11],
  ['run', 'Cinta', 'Toca para mantener el ritmo dentro de la zona verde.', 'metros', n => n / 170],
  ['bag', 'Saco', 'Toca el lado que se enciende, antes de que se apague.', 'golpes', n => n / 24],
].map(([id, name, text, unit, q]) => ({ id, name, text, unit, quality: n => Math.max(0, Math.min(1, q(n))) }));

export function gym(id, cv, label, kit, done) {
  const H = Math.round(W * cv.clientHeight / cv.clientWidth), floor = Math.round(H * .74), c = cv.getContext('2d'), R = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }; cv.width = W; cv.height = H;
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H; { const x = bg.getContext('2d'), P = (a, b, w, h, f) => { x.fillStyle = f; x.fillRect(a, b, w, h); };
    P(0, 0, W, H, '#5a6fa8'); for (let y = 0; y < floor; y += 12) for (let i = 0; i < W; i += 24) P(i + (y / 12 % 2) * 12, y, 23, 11, '#647ab5'); P(0, floor - 16, W, 2, '#46578a');
    for (const i of [10, 48, 86]) { P(i, floor - 74, 25, 34, '#2b2440'); P(i + 2, floor - 72, 21, 30, '#b9dcf2'); P(i + 5, floor - 69, 3, 24, '#e3f3fc'); }
    P(0, floor - 4, W, H - floor + 4, '#c08a4c'); for (let y = floor; y < H; y += 9) P(0, y, W, 1, '#a87440'); P(0, floor - 4, W, 2, '#dba96a'); }
  const LONG = 20000, zone = [.4, .6]; let raf, last = 0, t = 0, score = 0, over = false, tries = 0, up = 0, good = 0, speed = .3, side = 1, lit = 700, until = 0, swing = 0, struck = 0, bad = 0;
  const mark = () => (1 + Math.sin(t / (430 - tries * 14))) / 2, stop = () => { over = true; cancelAnimationFrame(raf); cv.onpointerdown = null; }, end = () => { stop(); done(Math.floor(score)); };
  cv.onpointerdown = e => {
    if (id === 'lift') { if (up > t) return; const m = mark(), ok = m > zone[0] && m < zone[1]; tries++; up = t + 520; good = ok ? 1 : 0; if (ok) score++; kit.beep(ok ? 640 : 140, 90); }
    if (id === 'run') { speed = Math.min(1, speed + .085); kit.beep(260 + speed * 300, 40); }
    if (id === 'bag') { const right = e.clientX > cv.clientWidth / 2 ? 1 : -1; if (until > t && right === side) { score++; struck = t; swing = -side; until = 0; lit = t + Math.max(160, 420 - t / 60); kit.beep(520, 70); } else { score = Math.max(0, score - 1); bad = t; kit.beep(130, 90); } }
  };
  function bell(x, y) { R(x - 26, y - 1, 52, 3, '#2b2440'); R(x - 26, y, 52, 1, '#b9b2c2'); for (const k of [-1, 1]) { R(x + k * 21 - 2, y - 9, 5, 19, '#2b2440'); R(x + k * 21 - 1, y - 8, 3, 17, '#e4572e'); R(x + k * 26 - 2, y - 6, 4, 13, '#2b2440'); R(x + k * 26 - 1, y - 5, 2, 11, '#ffd23f'); } }
  function meter(v, a, b) { const x = 14, w = W - 28, y = floor + 26; R(x - 2, y - 2, w + 4, 12, '#2b2440'); R(x, y, w, 8, '#7a5236'); R(x + w * a, y, w * (b - a), 8, '#6fce5f'); R(x + w * v - 2, y - 4, 4, 16, '#fff'); }
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = Math.min(50, now - (last || now)); last = now; t += dt; c.drawImage(bg, 0, 0); const float = kit.fly ? 4 : 0;
    if (id === 'lift') {
      const k = up > t ? Math.sin(Math.PI * (1 - (up - t) / 520)) : 0; R(50, floor - 2, 20, 4, '#0003'); kit.mon(c, k > .2 ? (good ? 'hop' : 'hurt') : 'idle', t * .06, 60, floor - float); bell(60, floor - 9 - k * (good ? 40 : 9)); meter(mark(), ...zone); label(`Pesas: ${score} · ${12 - tries}`); if (tries >= 12 && up <= t) return end();
    }
    if (id === 'run') {
      speed = Math.max(0, speed - dt * .00034); const ok = speed > .55 && speed < .82; if (ok) score += dt * .009; R(22, floor - 6, 76, 10, '#2b2440'); R(24, floor - 4, 72, 3, '#5b5470'); for (let i = 0; i < 8; i++) R(24 + ((i * 9 - t * speed * .08) % 72 + 72) % 72, floor - 4, 3, 3, '#8b8494'); R(94, floor - 40, 4, 36, '#2b2440'); R(88, floor - 46, 14, 9, '#2b2440'); R(90, floor - 44, 10, 5, ok ? '#6fce5f' : '#e4572e');
      kit.mon(c, speed > .08 ? 'walk' : 'idle', t * (.02 + speed * .14), 56, floor - 6 - float); meter(speed, .55, .82); label(`${Math.floor(score)} m · ${Math.max(0, Math.ceil((LONG - t) / 1000))} s`);
    }
    if (id === 'bag') {
      if (t > lit && !until) { side = Math.random() < .5 ? -1 : 1; until = t + Math.max(520, 1050 - t / 38); } if (until && t > until) { until = 0; lit = t + 260; } swing *= Math.pow(.996, dt); const sx = 60 + Math.round(Math.sin((t - struck) / 90) * swing * 9);
      R(59, 0, 2, floor - 78, '#2b2440'); R(sx - 12, floor - 78, 24, 48, '#2b2440'); R(sx - 10, floor - 76, 20, 44, '#d1495b'); R(sx - 10, floor - 58, 20, 5, '#f3d6c0'); R(sx - 8, floor - 74, 4, 38, '#e8788a');
      for (const k of [-1, 1]) { const on = until > t && k === side, x = 60 + k * 38; R(x - 15, floor - 70, 30, 30, '#2b2440'); R(x - 13, floor - 68, 26, 26, on ? '#ffd23f' : '#46578a'); if (on) kit.icon(c, 'glove', x - 5, floor - 60); }
      kit.mon(c, t - struck < 260 && struck ? 'hop' : t - bad < 260 && bad ? 'hurt' : 'idle', t * .06, 60, floor + 14 - float); label(`Golpes: ${score} · ${Math.max(0, Math.ceil((LONG - t) / 1000))} s`);
    }
    if (id !== 'lift' && t >= LONG) end();
  }
  raf = requestAnimationFrame(frame); return () => { if (!over) stop(); };
}
