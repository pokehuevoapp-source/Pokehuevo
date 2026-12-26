// Screens of the Training Update: exploring, moves, shop and the news page. The rules are in train.js.
import * as S from './scene.js';
import * as L from './logic.js';
import * as T from './train.js';
import * as snd from './sound.js';

const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const btn = (text, f, cls) => { const e = el('button', text, cls); e.type = 'button'; e.onclick = f; return e; };
const pic = (n, px = 40) => { const k = el('canvas', '', 'px'); k.width = k.height = 10; k.style.width = k.style.height = px + 'px'; S.icon(k.getContext('2d'), n); return k; };
const kindOf = m => m.t ? L.BIOMES.find(b => b.type === m.t).label : 'Para todos';
export const detail = m => m.t ? `${kindOf(m)} · fuerza ${m.pow} · ${Math.round(m.acc * 100)} %. ${m.text}.` : `${m.text}.`;

/** kit: { data, box, save(), pet(), persist(soon), leave(message) } */
export function moves({ data, box, pet, persist, leave }) {
  const p = pet(), all = T.known(p, data); let mine = T.kit(p, data); const next = T.learnset(data.mons[p.mon]).find(([l]) => l > p.lv);
  const list = el('div', '', 'stack'), msg = el('p'); msg.setAttribute('role', 'status');
  const paint = () => list.replaceChildren(...all.map(k => {
    const m = T.MOVES[k], on = mine.includes(k), e = btn('', () => {
      if (on) { if (mine.length === 1) { msg.textContent = 'Tiene que llevar al menos uno.'; return; } mine = mine.filter(x => x !== k); }
      else { if (mine.length === 4) { msg.textContent = 'Ya lleva cuatro. Quita uno antes.'; return; } mine = [...mine, k]; }
      msg.textContent = `Lleva ${mine.length} de 4.`; p.moves = mine; persist(); paint();
    }, on ? 'on' : ''); e.setAttribute('aria-pressed', on); e.append(el('b', (on ? '✓ ' : '') + m.n), el('small', detail(m))); return e; }));
  paint(); msg.textContent = `Lleva ${mine.length} de 4.`;
  box.replaceChildren(el('h1', 'Ataques'), el('p', `${data.mons[p.mon].n}, nivel ${p.lv}. Elige los cuatro que usará al explorar.`), msg, list, el('p', next ? `Aprenderá ${T.MOVES[next[1]].n} en el nivel ${next[0]}.` : 'Ya los conoce todos.'), btn('Volver', () => leave(), 'go'));
}

export function shop({ data, box, save, pet, persist, leave }, note = '') {
  const s = save(), p = pet(), again = t => shop({ data, box, save, pet, persist, leave }, t);
  const card = (icon, name, text, ...b) => { const c = el('div', '', 'item'), d = el('div'); d.append(el('b', name), el('small', text)); c.append(secret(pic(icon), icon, name), d, ...b); return c; };
  // hidden, for testing: three quick taps on a treat's picture give one for free
  const secret = (k, what, name) => { let n = 0, last = 0; if (T.TREATS[what]) k.onclick = e => { n = e.timeStamp - last < 700 ? n + 1 : 1; last = e.timeStamp; if (n < 3) return; s[what] = (s[what] || 0) + 1; snd.beep(1200, 90); persist(); again(`+1 ${name}`); }; return k; };
  const pay = (what, cost, name) => { const b = btn(String(cost), () => { const no = T.buy(s, what); if (!no) { snd.beep(880, 90); persist(); } again(no || `Has comprado: ${name}.`); }, 'pay'); b.prepend(pic('coin', 20)); b.setAttribute('aria-label', `Comprar ${name} por ${cost} monedas`); b.disabled = (s.coins || 0) < cost; return b; };
  const purse = el('p', '', 'purse'); purse.append(pic('coin', 26), el('b', String(s.coins || 0)));
  const give = btn(`Dar (${s.candy || 0})`, () => { s.candy--; const n = T.candyXp(p), g = T.gain(p, n, data); snd.speak(p.mon, data.mons[p.mon]); persist(); again(levelled(g, data.mons[p.mon].n, p.lv) || `${data.mons[p.mon].n} gana ${n} de experiencia.`); }); give.disabled = !s.candy || !p.born || p.lv >= T.TOP;
  const cure = btn(`Dar (${s.vita || 0})`, () => { const no = T.vitamin(s, p); if (!no) { snd.speak(p.mon, data.mons[p.mon]); persist(); } again(no || `${data.mons[p.mon].n} ya no está cansado.`); }); cure.disabled = !s.vita || !p.born;
  const msg = el('p', note || 'Las monedas se encuentran explorando.'); msg.setAttribute('role', 'status');
  box.replaceChildren(el('h1', 'Tienda'), purse, msg, card('candy', 'Dulce de fuerza', 'Da experiencia', pay('candy', T.TREATS.candy, 'Dulce de fuerza'), give),
    card('vita', 'Vitamina revitalizante', 'Quita el cansancio', pay('vita', T.TREATS.vita, 'Vitamina revitalizante'), cure),
    ...T.GEAR.map(([id, n, t]) => { const lv = s.gear?.[id] || 0; return card(id, n, `${t}. Nivel ${lv} de ${T.GEAR_MAX}`, ...(lv < T.GEAR_MAX ? [pay(id, T.price(lv), n)] : [])); }),
    el('p', 'El equipo sirve para todos tus Pokémon.'), btn('Volver', () => leave(), 'go'));
}
export const levelled = (g, name, lv) => g.up ? `¡${name} sube al nivel ${lv}!` + (g.learnt.length ? ` Aprende ${g.learnt.map(k => T.MOVES[k].n).join(' y ')}.` : '') : '';

export function news({ box, leave }) {
  const gift = ['egg', 'Huevo del creador', 'Un regalo: un huevo celeste y amarillo con su Pokémon favorito. Te espera en el menú, en «Tus Pokémon».'];
  const row = (i, t, d) => { const c = el('div', '', 'item'), x = el('div'); x.append(el('b', t), el('small', d)); c.append(pic(i), x); return c; };
  box.replaceChildren(el('h1', 'Novedades'), row('star', 'Año Nuevo', 'Del 1 al 6 de enero de 2027 hay una visita con doce huevos: elige el Pokémon que quieras y nacerá shiny, al 100 %.'), row('trip', 'Pachirisu trepa', 'En Android, fuera de la app: sube por los bordes de la pantalla y salta de un lado a otro.'), el('h1', 'Training Update'),  row('gym', 'Gimnasio', 'Pesas, cinta y saco. Mira sus ganas de entrenar.'), row('trip', 'Explorar', 'Camina por un bioma al azar, combate y sube de nivel.'), row('egg', 'Huevos de rivales', 'Si ganas, la mitad de las veces te llevas un huevo de su especie. Te espera en el menú.'),
    row('coin', 'Tienda', 'Gasta las monedas que encuentres en dulces y equipo.'), row('vita', 'Vitamina revitalizante', 'En la tienda, por 50 monedas. Quita el cansancio al momento.'), row('sleep', 'Dormir', 'Descansa en una hora como mucho. En Android, también en una esquina de la pantalla.'),
    row('moves', '58 ataques', 'Aprende más al subir de nivel y elige cuáles lleva.'), row(...gift), btn('¡Vamos!', () => leave(), 'go'));
}

const FIGHTS = 3;
/** A walk with three meetings. Everything won is saved at once, so closing the game loses nothing. Returns a function that stops it. */
export function trip({ data, root, save, pet, persist, leave }) {
  const p = pet(), M = data.mons, me = S.look(M[p.mon], p.shiny), b = L.BIOMES[Math.floor(Math.random() * L.BIOMES.length)], mine = T.fighter(p, data, save().gear);
  const no = L.act(p, 'trip'); if (no) { leave(no); return () => {}; } persist();
  const cv = root.querySelector('canvas'), box = root.querySelector('.panel'), c = cv.getContext('2d'); let raf = 0, gone = false, W = 150, H = 200, bg, last = 0, far = 0, mode = 'walk', foe = null, foeX = 1.3, st = null, hp = [0, 0], hop = [0, 0], hit = [0, 0], out = [0, 0], find = null, wake = null, early = false;
  const loot = { xp: 0, coins: 0, eggs: [], candy: 0, wins: 0 };
  const wait = ms => new Promise(r => { wake = r; setTimeout(r, ms); }), alive = () => { if (gone) throw new Error('gone'); };
  const bar = i => { const d = el('div'), o = el('i'), v = el('b'); v.style.width = hp[i] / st.f[i].hp * 100 + '%'; o.append(v); d.append(el('b', `${M[st.f[i].mon].n} Nv ${st.f[i].lv}`), o); return d; };
  const bars = el('div', '', 'hp'), said = el('p'), row = el('div', '', 'pets'); said.setAttribute('role', 'status');
  const paint = () => bars.replaceChildren(bar(0), bar(1)), tell = t => { said.textContent = t; };
  const ask = nodes => new Promise(r => row.replaceChildren(...nodes(r)));

  function size() { if (!cv.clientWidth) return; W = 150; H = Math.round(W * cv.clientHeight / cv.clientWidth); cv.width = W; cv.height = H; bg = el('canvas'); bg.width = W * 2; bg.height = H; const x = bg.getContext('2d'); S.backdrop(x, W, H, b); x.save(); x.translate(W * 2, 0); x.scale(-1, 1); const one = el('canvas'); one.width = W; one.height = H; S.backdrop(one.getContext('2d'), W, H, b); x.drawImage(one, 0, 0); x.restore(); } // the second half is a mirror, so the walk has no seam
  function frame(now) {
    raf = requestAnimationFrame(frame); if (!bg || cv.width !== W) size(); if (!bg) return; const dt = Math.min(50, now - (last || now)); last = now; if (mode === 'walk') far += dt * .03;
    const off = Math.floor(far) % (W * 2), floor = Math.round(H * .84); c.drawImage(bg, -off, 0); c.drawImage(bg, W * 2 - off, 0);
    const lift = (m, i) => m.fly ? 8 + S.bob(now, i) : 0, shake = i => now - hit[i] < 380 ? Math.sin(now / 18) * 3 : 0, shadow = x => { c.fillStyle = '#0003'; c.fillRect(Math.round(x - 10), floor - 2, 20, 4); };
    if (find) { find.y += (find.to - find.y) * Math.min(1, dt / 160); S.icon(c, find.icon, Math.round(W * .32 + 12), Math.round(floor - find.y)); }
    const x = W * (mode === 'walk' ? .32 : .28); if (!out[0]) { shadow(x); S.drawMon(c, me, now - hit[0] < 380 ? 'hurt' : now - hop[0] < 500 ? 'hop' : mode === 'walk' ? 'walk' : 'idle', now * .06, x + shake(0), floor - lift(me, 0)); }
    if (foe) { const m = M[foe.mon]; foeX += (.74 - foeX) * Math.min(1, dt / 220); if (!out[1]) { shadow(foeX * W); S.drawMon(c, m, now - hit[1] < 380 ? 'hurt' : now - hop[1] < 500 ? 'hop' : 'idle', now * .06, foeX * W + shake(1), floor - lift(m, 1), true); } }
  }

  async function fight() {
    foe = T.wild(p, b.type, data); foeX = 1.3; mode = 'fight'; out = [0, 0]; const rival = foe; snd.speak(foe.mon, M[foe.mon]);
    st = T.begin(mine, T.fighter(foe, data)); hp = [...st.hp]; bars.hidden = false; paint(); tell(`¡Un ${M[foe.mon].n} salvaje!`); row.replaceChildren(); await wait(1100); alive();
    while (st.winner < 0) {
      tell('Elige qué hace.'); const k = await ask(ok => mine.moves.map(k => { const m = T.MOVES[k], e = btn(m.n, () => ok(k)); e.append(el('small', m.t ? kindOf(m) : m.text)); return e; })); alive(); row.querySelectorAll('button').forEach(e => { e.disabled = true; });
      for (const e of T.round(st, [k, T.think(st, data)], data)) { tell(e.text); if (e.hit !== undefined) { hop[e.who] = performance.now(); hit[e.hit] = performance.now(); snd.beep(e.e > 1 ? 180 : 130, 130); } hp = e.hp; paint(); await wait(1150); alive(); }
    }
    if (st.winner) { out[0] = 1; foe = null; bars.hidden = true; const n = Math.round(T.prize(rival).xp / 3); loot.xp += n; T.gain(p, n, data); return false; } // losing teaches a little too
    out[1] = 1; const w = T.prize(rival), s = save(); loot.wins++; loot.xp += w.xp; loot.coins += w.coins; s.coins = (s.coins || 0) + w.coins;
    const g = T.gain(p, w.xp, data); let egg = false;
    if (Math.random() < T.EGG_CHANCE && s.pets.filter(q => q.won && !q.born).length < T.MAX_EGGS) { const e = T.eggOf(rival, data, Date.now()); s.pets.push(e); loot.eggs.push(e.mon); egg = true; }
    persist(true); snd.beep(700, 90); setTimeout(() => snd.beep(1040, 160), 110); tell(`¡Has ganado! ${w.xp} de experiencia y ${w.coins} monedas.`); row.replaceChildren(); await wait(1700); alive();
    if (egg) { find = { icon: 'egg', y: 0, to: 26 }; tell(`${M[rival.mon].n} te regala un huevo de ${M[rival.base].n}.`); await wait(2000); alive(); find = null; }
    if (g.up) { Object.assign(mine, T.fighter(p, data, s.gear)); tell(levelled(g, M[p.mon].n, p.lv)); await wait(1900); alive(); }
    foe = null; bars.hidden = true; return true;
  }

  function end(lost) {
    mode = 'end'; bars.hidden = true; persist(true); const list = [`Combates ganados: ${loot.wins}`, `Experiencia: ${loot.xp}`, `Monedas: ${loot.coins}`]; if (loot.candy) list.push(`Dulces de fuerza: ${loot.candy}`); list.push(loot.eggs.length ? `Huevos: ${loot.eggs.map(i => M[i].n).join(', ')}` : 'Huevos: ninguno');
    const u = el('ul'); u.append(...list.map(t => el('li', t))); if (loot.eggs.length) u.append(el('li', 'Los huevos te esperan en el menú, en «Tus Pokémon».'));
    tell(lost ? `${M[p.mon].n} no puede más y vuelve a casa.` : `${M[p.mon].n} vuelve a casa cansado.`); row.replaceChildren(); box.append(u, btn('Volver a casa', () => leave('Está agotado. Ponlo a dormir.'), 'go'));
  }
  (async () => {
    box.replaceChildren(el('h1', b.name), bars, said, row); bars.hidden = true; raf = requestAnimationFrame(frame);
    for (let i = 0; i < FIGHTS; i++) {
      mode = 'walk'; tell(`Explorando ${b.name}…`); row.replaceChildren(btn('Volver a casa', () => { mode = 'end'; early = true; wake?.(); })); await wait(1900 + Math.random() * 1400); alive(); if (early) break;
      if (Math.random() < .6) { const s = save(), sweet = Math.random() < .18, n = 5 + Math.floor(Math.random() * 11); if (sweet) { s.candy = (s.candy || 0) + 1; loot.candy++; } else { s.coins = (s.coins || 0) + n; loot.coins += n; } persist(); find = { icon: sweet ? 'candy' : 'coin', y: 0, to: 30 }; snd.beep(1200, 70); tell(sweet ? '¡Ha encontrado un dulce de fuerza!' : `¡Ha encontrado ${n} monedas!`); await wait(1500); find = null; alive(); if (early) break; }
      if (!await fight()) return end(true);
    }
    end(false);
  })().catch(e => { if (!gone) { console.warn(e); leave(''); } });
  return () => { gone = true; cancelAnimationFrame(raf); wake?.(); };
}

/* ---------- New Year: the visitor brings twelve eggs, one for each chime ---------- */
const EGG12 = { year: true };
/** Plays the visit. `next` runs when an egg is touched, `leave` when the player puts it off. Returns a function that stops it. */
export function year({ data, root, next, leave }) {
  const cv = root.querySelector('canvas'), box = root.querySelector('.panel'), c = cv.getContext('2d'), bird = data.mons[L.VISITOR], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, t0 = 0, H = 200, bg, n = 0, gone = false; const W = 120, STEP = still ? 60 : 620, sky = { name: 'año nuevo', scene: 'city', sky: '#2a2458', far: '#1c1840', ground: '#e8f1fb', spark: '#fff' };
  const said = el('p', 'Suenan las doce…'), row = el('div'); said.setAttribute('role', 'status');
  const at = i => [18 + (i % 4) * 28, H - 89 + Math.floor(i / 4) * 36], pick = () => { if (n < 12 || gone) return; stop(); snd.beep(990, 160); next(); };
  const stop = () => { gone = true; cancelAnimationFrame(raf); cv.onpointerdown = null; root.classList.remove('tall'); };
  function drop() {
    n++; snd.beep(n < 12 ? 660 : 990, 260); said.textContent = n < 12 ? `Campanada ${n}…` : '¡Feliz 2027! Doce huevos, uno para ti. Toca el que quieras.';
    if (n === 12) { snd.speak(L.VISITOR, bird); row.append(btn('Coger un huevo', pick, 'go')); }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame); if (!cv.clientWidth) return; const h = Math.round(W * cv.clientHeight / cv.clientWidth);
    if (!bg || H !== h || cv.width !== W) { H = h; cv.width = W; cv.height = H; bg = el('canvas'); bg.width = W; bg.height = H; S.backdrop(bg.getContext('2d'), W, H, sky); }
    t0 ||= now; const t = now - t0 - 700; c.drawImage(bg, 0, 0); if (n < 12 && t > n * STEP) drop();
    const r = S.rnd(31); for (let i = 0; i < 26; i++) { const x = r() * W, y = (r() * H + (still ? 0 : now * (.006 + r() * .012))) % H; c.fillStyle = '#ffffffcc'; c.fillRect(Math.round(x), Math.round(y), 1, 1); }
    if (n === 12 && !still) for (let k = 0; k < 3; k++) { const q = (now / 1500 + k / 3) % 1, x = 22 + ((k * 41 + Math.floor(now / 1500 + k / 3) * 29) % 78), y = 14 + (k * 13) % 26; c.fillStyle = ['#ffd23f', '#ff7fb8', '#8ecbf0'][k]; for (let a = 0; a < 10; a++) c.fillRect(Math.round(x + Math.cos(a * Math.PI / 5) * q * 13), Math.round(y + Math.sin(a * Math.PI / 5) * q * 13), q < .8 ? 2 : 1, q < .8 ? 2 : 1); }
    for (let i = 0; i < n; i++) { const [x, y] = at(i), age = Math.max(0, t - i * STEP), k = Math.min(1, age / 300); S.drawEgg(c, x, Math.round(y - (1 - k * k) * 30), S.eggLook(EGG12), n === 12 && Math.floor(now / 500) % 12 === i ? Math.sin(now / 40) * .06 : 0); }
    // the visitor flies over each egg as it lets go of it, then away
    const f = Math.max(0, t / STEP), i = Math.min(11, Math.floor(f)), a = at(i), b = i < 11 ? at(i + 1) : [W + 50, 10], q = f < 11 ? f - i : Math.min(1, (f - 11) / 3), x0 = f <= 0 ? (t + 700) / 700 * at(0)[0] - 30 * (1 - (t + 700) / 700) : a[0] + (b[0] - a[0]) * q, y0 = f <= 0 ? at(0)[1] : a[1] + (b[1] - a[1]) * q;
    if (q < 1 && !still) S.drawMon(c, bird, 'walk', now * .06, x0, y0 - 30 + Math.sin(now / 160) * 2, i < 11 && at(i + 1)[0] < a[0]);
  }
  root.classList.add('tall'); cv.onpointerdown = pick; box.replaceChildren(el('h1', 'Noche de Año Nuevo'), said, row, btn('Ahora no', () => { stop(); leave(); })); raf = requestAnimationFrame(frame); return stop;
}

/** After touching an egg: the biome, and then any Pokémon of its type. */
export function yearPick({ data, box, save, persist, leave }, test) {
  const again = f => { f(); box.parentNode.scrollTop = 0; };
  const biomes = () => box.replaceChildren(el('h1', '¿De qué bioma?'), el('p', 'Después eliges el Pokémon que quieras de ese tipo. Será shiny.'), (() => { const g = el('div', '', 'pets'); g.append(...L.BIOMES.map(b => { const e = btn('', () => again(() => list(b))), k = el('canvas', '', 'px scenic'); k.width = 60; k.height = 40; S.backdrop(k.getContext('2d'), 60, 40, b); e.append(k, el('b', b.name), el('small', b.label)); return e; })); return g; })(), btn('Ahora no', () => leave('later')));
  const list = b => { const g = el('div', '', 'pets three'); g.append(...L.yearPool(data, b.type).map(id => { const m = data.mons[id], e = btn('', () => again(() => sure(b, id))), k = el('canvas', '', 'px'); k.width = k.height = 48; const look = S.look(m, true), im = S.sheet(look.f), go = () => S.drawMon(k.getContext('2d'), look, 'idle', 0, 24, 46); if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go); e.append(k, m.n); return e; })); box.replaceChildren(el('h1', b.name), el('p', 'Elige el que quieras. Nacerá ese mismo, y shiny seguro.'), btn('Otro bioma', () => again(biomes)), g); };
  const sure = (b, id) => { const k = el('canvas', '', 'px'); k.width = k.height = 48; k.style.cssText = 'width:192px;height:192px;margin:auto'; S.drawEgg(k.getContext('2d'), 24, 42, S.eggLook(EGG12)); box.replaceChildren(el('h1', `¿${data.mons[id].n}?`), k, el('p', 'Nacerá shiny, seguro. Solo puedes elegir una vez.'), btn('¡Este!', () => { const e = L.yearEgg(save(), data, b.type, id, Date.now(), test); if (e) { save().active = e.id; persist(true); } leave(e ? 'done' : 'later'); }, 'go'), btn('Volver', () => again(() => list(b)))); };
  biomes();
}
