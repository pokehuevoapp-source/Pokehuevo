// Friends, visits, trades and battles. Off until config.js says ONLINE = true. Reads the cloud only on this screen.
import * as S from './scene.js';
import * as L from './logic.js';
import * as B from './battle.js';
import * as snd from './sound.js';
import * as cloud from './cloud.js';

const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const btn = (text, f, cls) => { const e = el('button', text, cls); e.type = 'button'; e.onclick = f; return e; };
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', pick = n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => ABC[v % ABC.length]).join('');

/** kit: { box, data, save(), pet(), persist(), leave(), user() } */
export function online(kit) {
  const { box, data } = kit, M = data.mons; let S_, db, uid, me = null, stop = () => {}, raf = 0;
  const ref = (c, i) => S_.doc(db, c, i), mine = async c => (await S_.getDocs(S_.query(S_.collection(db, c), S_.where('both', 'array-contains', uid)))).docs.map(d => ({ id: d.id, ...d.data() }));
  const other = d => d.both.find(x => x !== uid), sure = p => p?.born && M[p.mon];
  const screen = (title, ...nodes) => { stop(); stop = () => {}; cancelAnimationFrame(raf); box.replaceChildren(el('h1', title), ...nodes); box.parentElement.scrollTop = 0; };
  const note = t => { const e = el('p', t); e.setAttribute('role', 'status'); return e; };
  const guard = f => async (...a) => { try { await f(...a); } catch (e) { console.warn(e); screen('Sin conexión', note('No se ha podido completar. Comprueba tu conexión e inténtalo otra vez.'), btn('Reintentar', home, 'go'), btn('Volver al juego', kit.leave)); } };
  const face = (p, px = 72) => { const k = el('canvas'); k.width = k.height = 48; k.className = 'face'; k.style.width = k.style.height = px + 'px'; const m = S.look(M[p.mon], p.shiny), im = S.sheet(m.f), go = () => { S.drawMon(k.getContext('2d'), m, 'idle', 0, 24, 46); if (p.shiny) S.icon(k.getContext('2d'), 'star', 2, 2); }; im.complete && im.naturalWidth ? go() : im.addEventListener('load', go); return k; };
  const card = (top, ...btns) => { const c = el('div', '', 'card'), r = el('div', '', 'row'); r.append(...btns); c.append(...[top].flat(), r); return c; };

  async function profile() {
    const d = await S_.getDoc(ref('players', uid)), p = kit.pet(), show = sure(p) ? { mon: p.mon, shiny: !!p.shiny, biome: p.biome } : null;
    if (d.exists()) { me = d.data(); if (show && JSON.stringify([show.mon, show.shiny, show.biome]) !== JSON.stringify([me.show?.mon, me.show?.shiny, me.show?.biome])) { me = { ...me, show }; await S_.setDoc(ref('players', uid), me); } return true; }
    const name = el('input'); name.maxLength = 14; name.placeholder = 'Tu nombre'; name.setAttribute('aria-label', 'Tu nombre'); const msg = note('');
    screen('¿Cómo te llamas?', note('Tus amigos verán este nombre, no tu correo.'), name, msg, btn('Continuar', guard(async () => {
      const n = name.value.trim(); if (n.length < 2) { msg.textContent = 'Escribe al menos 2 letras.'; return; }
      const code = pick(7); await S_.setDoc(ref('codes', code), { uid }); me = { name: n, code, show }; await S_.setDoc(ref('players', uid), me); await home();
    }), 'go'), btn('Volver al juego', kit.leave)); return false;
  }

  const home = guard(async () => {
    screen('Online', note('Conectando…')); ({ S: S_, db, uid } = cloud.fs()); if (!await profile()) return;
    const [links, fights, trades] = await Promise.all([mine('links'), mine('battles'), mine('trades')]);
    for (const t of trades) if (t.state === 'ok') await settle(t);
    const pals = await Promise.all(links.filter(l => l.ok || l.by !== uid).map(async l => ({ l, id: other(l), ...((await S_.getDoc(ref('players', other(l)))).data() || { name: 'Jugador' }) }))), name = i => pals.find(p => p.id === i)?.name || 'Tu amigo';
    const code = el('input'); code.placeholder = 'Código de tu amigo'; code.setAttribute('aria-label', 'Código de tu amigo'); code.maxLength = 7; code.autocapitalize = 'characters'; const msg = note('');
    const add = guard(async () => {
      const c = code.value.trim().toUpperCase(), d = /^[A-Z2-9]{7}$/.test(c) && await S_.getDoc(ref('codes', c)); if (!d || !d.exists()) { msg.textContent = 'Ese código no existe.'; return; }
      const them = d.data().uid; if (them === uid) { msg.textContent = 'Ese es tu propio código.'; return; } if (links.some(l => other(l) === them)) { msg.textContent = 'Ya está en tu lista o pendiente.'; return; }
      const both = [uid, them].sort(); await S_.setDoc(ref('links', both.join('_')), { both, by: uid, ok: false }); msg.textContent = 'Solicitud enviada.'; code.value = '';
    });
    const list = [];
    for (const p of pals.filter(p => !p.l.ok)) list.push(card(el('b', `${p.name} quiere ser tu amigo`), btn('Aceptar', guard(async () => { await S_.updateDoc(ref('links', p.l.id), { ok: true }); await home(); }), 'go'), btn('Rechazar', guard(async () => { await S_.deleteDoc(ref('links', p.l.id)); await home(); }))));
    for (const f of fights) if (f.state === 'on' ? !(f.seen || []).includes(uid) : true) list.push(f.state === 'asked' && f.by === uid ? card(el('b', `Esperando a ${name(other(f))}`), btn('Cancelar reto', guard(async () => { await S_.deleteDoc(ref('battles', f.id)); await home(); })))
      : card(el('b', f.state === 'asked' ? `${name(other(f))} te reta` : `Combate con ${name(other(f))}`), btn(f.state === 'asked' ? 'Aceptar' : 'Seguir', guard(() => accept(f, name(other(f)))), 'go'), ...(f.state === 'asked' ? [btn('Rechazar', guard(async () => { await S_.deleteDoc(ref('battles', f.id)); await home(); }))] : [])));
    for (const t of trades.filter(t => t.state !== 'ok')) list.push(offerCard(t, name(other(t)), trades));
    for (const p of pals.filter(p => p.l.ok)) { const top = [el('b', p.name)]; if (p.show && M[p.show.mon]) top.unshift(face(p.show)); list.push(card(top, btn('Visitar', () => visit(p), 'go'), btn('Combatir', guard(() => challenge(p, fights))), btn('Intercambiar', () => choose('¿Qué Pokémon ofreces?', trades, x => newTrade(p, x))), btn('Quitar', () => forget(p)))); }
    if (!pals.length) list.push(note('Aún no tienes amigos aquí. Pásales tu código.'));
    const mineCode = el('p', me.code, 'code');
    screen('Online', note(`Hola, ${me.name}. Tu código es:`), mineCode, btn('Copiar código', async e => { try { await navigator.clipboard.writeText(me.code); e.target.textContent = 'Copiado'; } catch { e.target.textContent = 'Mantén pulsado el código para copiarlo'; } }), code, btn('Añadir amigo', add, 'go'), msg, ...list, btn('Combate de práctica', practice), btn('Actualizar', home), btn('Volver al juego', kit.leave));
  });

  function forget(p) { screen(`¿Quitar a ${p.name}?`, note('Dejaréis de veros en la lista de amigos.'), btn('Sí, quitar', guard(async () => { await S_.deleteDoc(ref('links', p.l.id)); await home(); }), 'go'), btn('Volver', home)); }

  /* ---------- visits ---------- */
  function visit(p) {
    const cv = el('canvas', '', 'visit'), b = L.BIOMES.find(x => x.type === p.show?.biome) || L.BIOMES[10], c = cv.getContext('2d'); cv.width = 150; cv.height = 190; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Tu Pokémon de visita en ${b.name}`);
    const bg = el('canvas'); bg.width = 150; bg.height = 190; S.backdrop(bg.getContext('2d'), 150, 190, b); const mineP = kit.pet(), crowd = [p.show, sure(mineP) ? mineP : null].filter(x => x && M[x.mon]).map((x, i) => ({ id: x.mon, m: S.look(M[x.mon], x.shiny), x: i ? .1 : .7, y: 0, dir: i ? 1 : -1, walk: 0, hop: 0 }));
    screen(b.name, note(crowd.length < 2 ? `Estás en el bioma de ${p.name}.` : `${crowd[1].m.n} visita a ${crowd[0].m.n} en el bioma de ${p.name}.`), cv, note('Tócalos para que se saluden.'), btn('Volver', home, 'go'));
    cv.onclick = () => { const t = performance.now(); crowd.forEach((o, i) => { o.hop = t + 900 + i * 350; setTimeout(() => snd.speak(o.id, o.m), i * 450); }); };
    let last = 0; const frame = now => { raf = requestAnimationFrame(frame); const dt = Math.min(50, now - last); last = now; c.drawImage(bg, 0, 0); crowd.forEach((o, i) => { let go = false; if (o.m.fly) go = S.glide(o, now, dt, 150, 60); else if (now < o.walk) { go = true; o.x += o.dir * dt * .00009; if (o.x < .1 || o.x > .9) o.dir = o.x < .5 ? 1 : -1; } else if (Math.random() < dt / 1800) { o.walk = now + 1500 + Math.random() * 2000; const t = crowd[1 - i]; o.dir = t ? Math.sign(t.x - o.x) || 1 : 1; } c.fillStyle = '#0003'; c.fillRect(Math.round(o.x * 150 - 9), 146 + i * 9, 18, 3); S.drawMon(c, o.m, now < o.hop ? 'hop' : go ? 'walk' : 'idle', now * .06, o.x * 150, 148 + i * 9 - o.y, go && now >= o.hop && o.dir < 0); }); }; raf = requestAnimationFrame(frame);
  }

  /* ---------- trades: each side puts in a Pokémon, the first one confirms, and each phone collects its own ---------- */
  function choose(title, trades, then) {
    const busy = new Set(trades.map(t => t.p?.[uid]?.id)), list = el('div', '', 'pets');
    for (const p of kit.save().pets.filter(p => sure(p) && !busy.has(p.id))) { const b = btn('', () => guard(then)(p)); b.append(face(p), M[p.mon].n); list.append(b); }
    screen(title, list.childElementCount ? list : note('No tienes ningún Pokémon libre para intercambiar.'), btn('Volver', home));
  }
  const pack = ({ id, mon, shiny, stage, grow, food, mood, clean, energy, biome }) => ({ id, mon, shiny: !!shiny, stage, grow, food, mood, clean, energy, biome });
  async function newTrade(p, x) { const both = [uid, p.id].sort(); await S_.setDoc(ref('trades', pick(16)), { both, link: both.join('_'), by: uid, state: 'asked', p: { [uid]: pack(x) }, done: [] }); await home(); }
  function offerCard(t, name, trades) {
    const their = t.p?.[other(t)], own = t.p?.[uid], drop = btn('Cancelar', guard(async () => { await S_.deleteDoc(ref('trades', t.id)); await home(); })), top = [el('b', `Intercambio con ${name}`)], show = x => x && M[x.mon] ? [face(x), el('span', M[x.mon].n + (x.shiny ? ' shiny' : ''))] : [];
    if (t.state === 'asked' && t.by !== uid) return card([...top, el('span', 'Te ofrece:'), ...show(their)], btn('Elegir el mío', () => choose('¿Qué das a cambio?', trades, async x => { await S_.updateDoc(ref('trades', t.id), { ['p.' + uid]: pack(x), state: 'offered' }); await home(); }), 'go'), drop);
    if (t.state === 'offered' && t.by === uid) return card([...top, el('span', 'Das:'), ...show(own), el('span', 'Recibes:'), ...show(their)], btn('Confirmar', guard(async () => { await S_.updateDoc(ref('trades', t.id), { state: 'ok' }); await settle({ ...t, state: 'ok' }); await home(); }), 'go'), drop);
    return card([...top, el('span', 'Esperando a tu amigo.')], drop);
  }
  async function settle(t) {
    if (t.done.includes(uid)) return; const save = kit.save(), mineId = t.p[uid].id, x = t.p[other(t)], id = `${t.id}-${uid.slice(0, 6)}`;
    // If this phone already collected it but could not say so, only the notice is sent again.
    if (!save.pets.some(p => p.id === id)) {
      const n = v => Math.max(0, Math.min(100, +v || 0)); if (!M[x.mon]) return; const got = { id, biome: L.BIOMES.some(b => b.type === x.biome) ? x.biome : M[x.mon].t[0], mon: x.mon, shiny: !!x.shiny && !!M[x.mon].sh, born: Date.now(), egg: L.HATCH, t: Date.now(), food: n(x.food), mood: n(x.mood), clean: n(x.clean), energy: n(x.energy), asleep: false, grow: Math.max(0, +x.grow || 0), stage: Math.max(0, Math.min(2, x.stage | 0)) }; L.upgrade(got);
      const i = save.pets.findIndex(p => p.id === mineId); if (i < 0) save.pets.push(got); else save.pets[i] = got; if (save.active === mineId || !save.active) save.active = id; kit.persist(true);
    }
    if (t.done.length) await S_.deleteDoc(ref('trades', t.id)); else await S_.updateDoc(ref('trades', t.id), { done: S_.arrayUnion(uid) });
  }

  /* ---------- battles ---------- */
  async function challenge(p, fights) {
    const own = kit.pet(); if (!sure(own)) return void screen('Aún no', note('Tu Pokémon tiene que haber nacido para combatir.'), btn('Volver', home));
    if (fights.some(f => other(f) === p.id)) return void screen('Ya hay un reto', note(`Tienes un combate pendiente con ${p.name}.`), btn('Volver', home));
    const both = [uid, p.id].sort(); await S_.setDoc(ref('battles', pick(16)), { both, link: both.join('_'), by: uid, state: 'asked', seed: crypto.getRandomValues(new Uint32Array(1))[0] >>> 1, f: { [uid]: B.fighter(own, data) }, m: { [both[0]]: [], [both[1]]: [] }, seen: [] }); await home();
  }
  async function accept(f, name) {
    if (f.state === 'asked') { const own = kit.pet(); if (!sure(own)) return void screen('Aún no', note('Tu Pokémon tiene que haber nacido para combatir.'), btn('Volver', home)); await S_.updateDoc(ref('battles', f.id), { ['f.' + uid]: B.fighter(own, data), state: 'on' }); }
    const a = arena(name, k => S_.updateDoc(ref('battles', f.id), { ['m.' + uid]: k }), async () => { try { const d = await S_.getDoc(ref('battles', f.id)); if (d.exists()) await ((d.data().seen || []).length ? S_.deleteDoc(ref('battles', f.id)) : S_.updateDoc(ref('battles', f.id), { seen: S_.arrayUnion(uid) })); } catch { /* cleaned up next time */ } });
    stop = S_.onSnapshot(ref('battles', f.id), d => { if (d.exists()) { const x = d.data(), t = other(x); if (x.f[uid] && x.f[t]) a.update(x.seed, x.both[0] === uid ? [x.f[uid], x.f[t]] : [x.f[t], x.f[uid]], x.both.map(i => x.m[i]), x.both.indexOf(uid)); } }, () => {});
  }
  function practice() {
    const own = kit.pet(); if (!sure(own)) return screen('Aún no', note('Tu Pokémon tiene que haber nacido para combatir.'), btn('Volver', home));
    const same = Object.keys(M).filter(i => L.eggPool(data, M[i].t[0]).length), foe = { mon: +same[Math.floor(Math.random() * same.length)], stage: own.stage, food: 75, mood: 75, clean: 75, energy: 75 }, f = [B.fighter(own, data), B.fighter(foe, data)], seed = Math.floor(Math.random() * 1e9), m = [[], []];
    const a = arena('Rival de práctica', k => { m[0] = k; if (k.at(-1) >= 0) m[1].push(B.rival(data, f[1], f[0])); else m[1].push(0); a.update(seed, f, m, 0); }, () => {}); a.update(seed, f, m, 0);
  }
  function arena(name, send, finish) {
    const cv = el('canvas', '', 'visit'), c = cv.getContext('2d'), said = note(''), row = el('div', '', 'pets'), bars = el('div', '', 'hp'), quit = btn('Retirarse', () => act(-1)); cv.width = 150; cv.height = 120; let st = null, side = 0, f = null, sent = [], shown = 0, hop = [0, 0], hit = [0, 0], hp = null, over = false, q = [], busy = false;
    screen('Combate', bars, cv, said, row, quit); const b = L.BIOMES.find(x => x.type === kit.pet()?.biome) || L.BIOMES[0], bg = el('canvas'); bg.width = 150; bg.height = 120; S.backdrop(bg.getContext('2d'), 150, 120, b);
    const act = k => { if (over || busy) return; sent = [...sent, k]; lock('Esperando al rival…'); Promise.resolve(send(sent)).catch(() => { sent = sent.slice(0, -1); lock(''); said.textContent = 'Sin conexión. Prueba otra vez.'; }); };
    const lock = t => { row.querySelectorAll('button').forEach(e => { e.disabled = !!t; }); if (t) said.textContent = t; };
    const paintBars = () => bars.replaceChildren(...[side, 1 - side].map(i => { const d = el('div'), t = el('b', i === side ? M[f[i].mon].n : `${M[f[i].mon].n} de ${name}`), o = el('i'), v = el('b'); v.style.width = Math.max(0, hp[i] / f[i].hp * 100) + '%'; o.append(v); d.append(t, o); return d; }));
    const frame = now => { raf = requestAnimationFrame(frame); if (!f) return; c.drawImage(bg, 0, 0); [[1 - side, 108, 88], [side, 42, 104]].forEach(([i, x, y]) => { const m = S.look(M[f[i].mon], f[i].shiny), h = now - hit[i] < 380; if (hp[i] <= 0 && !busy) return; S.drawMon(c, m, h ? 'hurt' : now - hop[i] < 500 ? 'hop' : 'idle', now * .06, x + (h ? Math.sin(now / 18) * 3 : 0), y - (m.fly ? 8 + S.bob(now, i) : 0), i !== side); }); }; raf = requestAnimationFrame(frame);
    async function tell() {
      if (busy) return; busy = true; lock('');
      while (q.length) { const e = q.shift(), who = M[f[e.who].mon].n; said.textContent = e.move ? `${who} usa ${e.move}. ${e.dmg !== undefined ? e.text : who + ' ' + e.text + '.'}` : `${who} ${e.text}.`; hop[e.who] = performance.now(); snd.speak(f[e.who].mon, M[f[e.who].mon]); await new Promise(r => setTimeout(r, 450)); if (e.dmg) { hit[1 - e.who] = performance.now(); hp[1 - e.who] = Math.max(0, hp[1 - e.who] - e.dmg); paintBars(); snd.beep(e.e > 1 ? 180 : 130, 140); } await new Promise(r => setTimeout(r, 1000)); if (!cv.isConnected) return; }
      busy = false; if (st.winner >= 0) { over = true; row.replaceChildren(); quit.hidden = true; said.textContent = st.winner === side ? '¡Has ganado!' : 'Has perdido. ¡A por la revancha!'; const p = kit.pet(); if (p) { L.act(p, 'pet'); kit.persist(); } box.append(btn('Terminar', async () => { await finish(); home(); }, 'go')); } else if (sent.length > st.round) lock('Esperando al rival…'); else said.textContent = 'Elige qué hace.';
    }
    return { update(seed, fs, m, i) {
      if (over) return; side = i; const first = !f; f = fs; if (first) { hp = f.map(x => x.hp); paintBars(); B.moves(M[f[side].mon]).forEach((v, k) => { const e = btn(v.n, () => act(k)); e.append(el('small', v.guard ? 'Recibes menos daño' : `Fuerza ${v.pow} · ${Math.round(v.acc * 100)} %`)); row.append(e); }); said.textContent = 'Elige qué hace.'; }
      if (m[side].length > sent.length) sent = [...m[side]]; st = B.replay(data, seed, f, m); q.push(...st.log.slice(shown)); shown = st.log.length; if (q.length || st.winner >= 0) tell(); else if (sent.length > st.round) lock('Esperando al rival…');
    } };
  }
  home(); return { close() { stop(); cancelAnimationFrame(raf); box.replaceChildren(); } };
}
