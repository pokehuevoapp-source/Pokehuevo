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
