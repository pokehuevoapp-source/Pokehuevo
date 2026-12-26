// Training rules: levels, moves, fights, won eggs, coins and shop. Pure, so tools/test.mjs can check them in Node.
import { eggPool, newEgg } from './logic.js';
import { effect } from './battle.js';
export const TOP = 50, EGG_CHANCE = .5, MAX_EGGS = 150;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Every name and effect is our own. Per type: quick, special, strong.
const OWN = {
  normal: ['Toque y corro', 'Bostezo gigante', 'Cabezón', 'lose', 'Puede perder un turno'],
  fire: ['Cerillazo', 'Sofoco', 'Barbacoa total', 'burn', 'Quema tres turnos'],
  water: ['Salpicón', 'Remojón', 'Olón', 'atkdown', 'Le baja el ataque'],
  grass: ['Hojazo', 'Raíz glotona', 'Tronco va', 'drain', 'Te cura la mitad del daño'],
  electric: ['Calambrín', 'Enchufe suelto', 'Apagón', 'lose', 'Puede dejarlo sin turno'],
  ice: ['Cubitazo', 'Pies fríos', 'Nevera abierta', 'slow', 'Le baja la velocidad'],
  fighting: ['Codazo limpio', 'Segundo asalto', 'Mamporro', 'brave', 'Pega más con poca vida'],
  poison: ['Escupitajo', 'Mal trago', 'Sopa caducada', 'poison', 'Veneno que va a más'],
  ground: ['Puñado de tierra', 'Barrizal', 'Socavón', 'blind', 'Le baja la puntería'],
  flying: ['Aletazo suelto', 'Corriente de aire', 'Caída libre', 'dodge', 'Esquivas mejor un turno'],
  psychic: ['Idea fija', 'Mareo mental', 'Dolor de cabeza', 'dizzy', 'Puede golpearse solo'],
  bug: ['Pellizquito', 'Telaraña pegajosa', 'Plaga', 'stick', 'No puede cubrirse'],
  rock: ['Chinazo', 'Piel de piedra', 'Pedrusco', 'defup', 'Sube tu defensa'],
  ghost: ['Susto', 'Mano fría', 'Pesadilla larga', 'pierce', 'Ignora la defensa'],
  dragon: ['Rugido corto', 'Escama viva', 'Furia antigua', 'atkup', 'Sube tu ataque'],
  dark: ['Zancadilla', 'Bolsillo roto', 'Golpe sucio', 'strip', 'Anula sus mejoras'],
  steel: ['Tuercazo', 'Chapa y pintura', 'Yunque', 'plate', 'Más defensa, quita efectos malos'],
  fairy: ['Purpurina', 'Beso de buenas noches', 'Hechizo gordo', 'lose', 'Puede dormirlo un turno'],
};
export const MOVES = {
  cover: { n: 'Cubrirse', self: 'cover', text: 'Recibes mucho menos daño' },
  warm: { n: 'Calentar', self: 'atkup', text: 'Sube tu ataque' },
  snack: { n: 'Merienda', self: 'snack', text: 'Cura un tercio, una vez' },
  breathe: { n: 'Respirar hondo', self: 'clean', text: 'Quita los efectos malos' },
};
for (const [t, [a, b, c, fx, text]] of Object.entries(OWN)) Object.assign(MOVES, {
  [t + 1]: { n: a, t, pow: 13, acc: 1, fast: 1, text: 'Pega primero' }, [t + 2]: { n: b, t, pow: 17, acc: .95, fx, text }, [t + 3]: { n: c, t, pow: 28, acc: .75, text: 'Mucho daño, puede fallar' } });

/** [level, move] in the order they are learnt. One-type Pokémon use Normal as the second type, and Normal ones Fighting. */
export function learnset(m) {
  const a = m.t[0], b = m.t[1] || (a === 'normal' ? 'fighting' : 'normal');
  return [[1, a + 1], [1, 'cover'], [5, 'warm'], [8, a + 2], [10, b + 1], [12, 'snack'], [16, a + 3], [18, b + 2], [20, 'breathe'], [24, b + 3]];
}
export const known = (p, data) => learnset(data.mons[p.mon]).filter(([l]) => l <= p.lv).map(([, k]) => k);
/** The four it carries. Moves it can no longer know (after evolving to another type) are replaced. */
export function kit(p, data) {
  const all = known(p, data), mine = (p.moves || []).filter(k => all.includes(k)).slice(0, 4);
  for (const k of [...all].sort((x, y) => !!MOVES[y].t - !!MOVES[x].t)) if (mine.length < 4 && !mine.includes(k)) mine.push(k);
  return mine.length ? mine : all.slice(0, 4);
}

export const need = lv => 20 + lv * 12;
/** Adds experience. Returns { up: levels gained, learnt: [move keys] }. */
export function gain(p, n, data) {
  const had = known(p, data), from = p.lv; p.xp += Math.max(0, Math.round(n));
  while (p.lv < TOP && p.xp >= need(p.lv)) { p.xp -= need(p.lv); p.lv++; }
  if (p.lv >= TOP) p.xp = 0;
  return { up: p.lv - from, learnt: known(p, data).filter(k => !had.includes(k)) };
}

export const GEAR = [['glove', 'Guantes de goma', 'Más ataque'], ['vest', 'Peto de lata', 'Más defensa'], ['boots', 'Botas ligeras', 'Más velocidad']];
export const TREATS = { candy: 50, vita: 50 }, GEAR_MAX = 3; // treats are used up, gear stays
export const price = lv => 80 * (lv + 1);
export function buy(save, what) {
  const lv = save.gear?.[what] || 0, cost = TREATS[what] || price(lv);
  if (!TREATS[what] && lv >= GEAR_MAX) return 'Ya lo tienes al máximo';
  if ((save.coins || 0) < cost) return 'No tienes monedas suficientes';
  save.coins -= cost;
  if (TREATS[what]) save[what] = (save[what] || 0) + 1; else save.gear = { ...save.gear, [what]: lv + 1 };
  return '';
}
/** The vitamin takes the tiredness away at once and wakes the Pokémon up. Returns '' or why it was not used. */
export function vitamin(save, p) {
  if (!save.vita) return 'No te quedan vitaminas'; if (p.energy > 90) return 'No está cansado';
  save.vita--; p.energy = 100; p.asleep = false; return '';
}
export const candyXp = p => 30 + p.lv * 8;

export function fighter(p, data, gear = {}) {
  const m = data.mons[p.mon], kg = Math.min(200, m.kg), care = ((p.food ?? 70) + (p.mood ?? 70) + (p.clean ?? 70)) / 300, g = k => 1 + .08 * (gear[k] || 0);
  return { mon: p.mon, shiny: !!p.shiny, lv: p.lv, moves: kit(p, data), hp: Math.round(44 + p.lv * 5 + p.stage * 12 + kg / 10),
    atk: (24 + p.lv * 2 + p.stage * 5 + care * 4) * g('glove'), def: (24 + p.lv * 2 + p.stage * 5 + kg / 25) * g('vest'), spd: (24 + p.lv * 2 + (m.fly ? 8 : 0) - kg / 20) * g('boots') };
}
export const begin = (a, b) => ({ f: [a, b], hp: [a.hp, b.hp], s: [0, 1].map(() => ({ atk: 1, def: 1, spd: 1, acc: 1, burn: 0, poison: 0, lose: 0, dizzy: 0, stick: 0, dodge: 0, snack: 0 })), winner: -1, round: 0 });
/** Plays one round and returns what happened: [{ who, text, hp, hit?, e? }]. `hp` is both lives after that moment. */
export function round(st, pick, data, rnd = Math.random) {
  const log = [], { f, s } = st, say = (who, text, more = {}) => log.push({ who, text, hp: [...st.hp], ...more }), name = i => data.mons[f[i].mon].n;
  const mv = pick.map(k => MOVES[k]), cover = [false, false], hurt = (i, n) => { st.hp[i] = Math.max(0, st.hp[i] - Math.max(1, Math.round(n))); if (!st.hp[i] && st.winner < 0) st.winner = 1 - i; };
  const speed = i => f[i].spd * s[i].spd + (mv[i].self === 'cover' ? 2000 : mv[i].fast ? 1000 : 0), d = speed(0) - speed(1), first = d ? (d > 0 ? 0 : 1) : rnd() < .5 ? 0 : 1;
  const dodge = s.map(x => x.dodge); s.forEach(x => { x.dodge = 0; });
  for (const i of [first, 1 - first]) {
    if (st.winner >= 0) break; const me = s[i], foe = s[1 - i], m = mv[i];
    if (me.lose) { me.lose = 0; say(i, `${name(i)} no puede moverse.`); continue; }
    if (me.dizzy) { me.dizzy = 0; if (rnd() < .4) { hurt(i, f[i].hp * .08); say(i, `${name(i)} está mareado y se golpea.`, { hit: i }); continue; } }
    if (m.self) {
      if (m.self === 'cover') { if (me.stick) say(i, `${name(i)} está pegado y no puede cubrirse.`); else { cover[i] = true; say(i, `${name(i)} se cubre.`); } }
      if (m.self === 'atkup') { me.atk = Math.min(2, me.atk * 1.25); say(i, `${name(i)} usa ${m.n}. Sube su ataque.`); }
      if (m.self === 'snack') { if (me.snack) say(i, `A ${name(i)} no le queda merienda.`); else { me.snack = 1; st.hp[i] = Math.min(f[i].hp, st.hp[i] + Math.round(f[i].hp / 3)); say(i, `${name(i)} merienda y recupera vida.`); } }
      if (m.self === 'clean') { wipe(me); say(i, `${name(i)} respira hondo. Fuera efectos malos.`); }
      continue;
    }
    if (rnd() > m.acc * me.acc * (dodge[1 - i] ? .6 : 1)) { say(i, `${name(i)} usa ${m.n}, pero falla.`); continue; }
    const own = data.mons[f[i].mon].t.includes(m.t) ? 1.2 : 1, e = effect(data, m.t, data.mons[f[1 - i].mon]);
    if (!e) { say(i, `${name(i)} usa ${m.n}. No le afecta.`, { e }); continue; }
    const def = m.fx === 'pierce' ? 24 : f[1 - i].def * foe.def, brave = m.fx === 'brave' && st.hp[i] < f[i].hp / 3 ? 1.7 : 1;
    const n = Math.max(1, Math.round(m.pow * (.55 + f[i].lv * .062) * (m.fx === 'pierce' ? f[i].atk * me.atk / (f[1 - i].def * .8) : f[i].atk * me.atk / def) * own * Math.min(2, e) * brave * (.9 + rnd() * .2) * (cover[1 - i] ? .3 : 1)));
    hurt(1 - i, n); let tail = e > 1 ? ' ¡Es muy eficaz!' : e < 1 ? ' No es muy eficaz.' : '';
    if (m.fx === 'drain') { st.hp[i] = Math.min(f[i].hp, st.hp[i] + Math.round(n / 2)); tail += ' Recupera vida.'; }
    if (m.fx === 'defup') { me.def = Math.min(2, me.def * 1.2); tail += ' Sube su defensa.'; }
    if (m.fx === 'atkup') { me.atk = Math.min(2, me.atk * 1.2); tail += ' Sube su ataque.'; }
    if (m.fx === 'plate') { me.def = Math.min(2, me.def * 1.15); wipe(me); tail += ' Sube su defensa.'; }
    if (m.fx === 'dodge') me.dodge = 1;
    if (st.winner < 0) {
      if (m.fx === 'lose' && rnd() < .3) { foe.lose = 1; tail += ' Lo deja sin turno.'; }
      if (m.fx === 'burn' && !foe.burn) { foe.burn = 3; tail += ' Lo quema.'; }
      if (m.fx === 'poison' && !foe.poison) { foe.poison = 1; tail += ' Lo envenena.'; }
      if (m.fx === 'atkdown') { foe.atk = Math.max(.5, foe.atk * .85); tail += ' Le baja el ataque.'; }
      if (m.fx === 'slow') { foe.spd = Math.max(.5, foe.spd * .75); tail += ' Lo frena.'; }
      if (m.fx === 'blind') { foe.acc = Math.max(.6, foe.acc * .88); tail += ' Le baja la puntería.'; }
      if (m.fx === 'dizzy') { foe.dizzy = 1; tail += ' Lo marea.'; }
      if (m.fx === 'stick') { foe.stick = 3; tail += ' Lo deja pegado.'; }
      if (m.fx === 'strip') { for (const k of ['atk', 'def', 'spd']) foe[k] = Math.min(1, foe[k]); }
    }
    say(i, `${name(i)} usa ${m.n}.${tail}`, { hit: 1 - i, e });
  }
  for (const i of [first, 1 - first]) {
    if (st.winner >= 0) break; if (s[i].stick) s[i].stick--;
    if (s[i].burn) { s[i].burn--; hurt(i, f[i].hp * .05); say(i, `A ${name(i)} le duele la quemadura.`, { hit: i }); }
    if (st.winner < 0 && s[i].poison) { hurt(i, f[i].hp * Math.min(.12, .025 * s[i].poison++)); say(i, `El veneno daña a ${name(i)}.`, { hit: i }); }
  }
  if (++st.round >= 40 && st.winner < 0) { st.winner = st.hp[0] / f[0].hp >= st.hp[1] / f[1].hp ? 0 : 1; say(st.winner, `${name(st.winner)} gana por resistencia.`); }
  return log;
}
function wipe(x) { Object.assign(x, { burn: 0, poison: 0, lose: 0, dizzy: 0, stick: 0, atk: Math.max(1, x.atk), spd: Math.max(1, x.spd), acc: 1 }); }
/** What the wild one does: usually its best hit, sometimes something else. */
export function think(st, data, rnd = Math.random) {
  const me = st.f[1], ks = me.moves; if (st.hp[1] < me.hp * .4 && ks.includes('snack') && !st.s[1].snack) return 'snack';
  if (rnd() < .22) return ks[Math.floor(rnd() * ks.length)];
  const v = ks.map(k => { const m = MOVES[k]; return m.t ? m.pow * m.acc * effect(data, m.t, data.mons[st.f[0].mon]) * (.7 + rnd() * .6) : 0; }); return ks[v.indexOf(Math.max(...v))];
}

/** A wild one of this biome near the player's level. `base` is the first stage: the one its egg gives. */
export function wild(p, type, data, rnd = Math.random) {
  const pool = eggPool(data, type), base = pool[Math.floor(rnd() * pool.length)], lv = clamp(p.lv - 2 + Math.floor(rnd() * 3), 1, TOP); let mon = base, stage = 0;
  for (const min of [14, 30]) { const e = data.mons[mon].e; if (lv >= min && e.length && rnd() < .7) { mon = e[Math.floor(rnd() * e.length)]; stage++; } }
  return { mon, base, stage, lv, shiny: false, food: 60, mood: 60, clean: 60 };
}
export const prize = (foe, rnd = Math.random) => ({ xp: 14 + foe.lv * 7 + foe.stage * 8, coins: 8 + Math.floor(rnd() * 9) + Math.floor(foe.lv / 2) });
/** Half of the wins give an egg of that species. It waits in the list and does not use up an adoption. */
export function eggOf(foe, data, now, rnd = Math.random) {
  const e = newEgg(data, data.mons[foe.base].t[0], now, rnd); e.mon = foe.base; e.shiny = e.shiny && !!data.mons[foe.base].sh; e.won = true; return e;
}
