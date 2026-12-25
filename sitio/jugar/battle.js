// Battle rules: pure and repeatable. Both phones replay the same seed and moves and reach the same result.
import { BIOMES } from './logic.js';
const label = Object.fromEntries(BIOMES.map(b => [b.type, b.label.toLowerCase()]));
export const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const moves = m => { const a = m.t[0], b = m.t[1] || a; return [
  { n: 'Golpe rápido', t: 'normal', pow: 38, acc: 1, fast: 1 }, { n: `Ataque ${label[a]}`, t: a, pow: 60, acc: .95 }, { n: `Furia ${label[b]}`, t: b, pow: 92, acc: .7 }, { n: 'Cubrirse', guard: 1 }]; };
/** What goes into the ring. Good care helps a little; the stage helps more. */
export function fighter(p, data) {
  const care = (p.food + p.mood + p.clean + p.energy) / 400, kg = Math.min(200, data.mons[p.mon].kg);
  return { mon: p.mon, shiny: !!p.shiny, hp: Math.round(230 + 40 * p.stage + kg / 6), atk: Math.round(48 + 9 * p.stage + 8 * care), spd: Math.round(60 + 12 * p.stage + 10 * care - kg / 8) };
}
export const effect = (data, t, m) => m.t.reduce((k, d) => k * (data.eff[t]?.[d] ?? 1), 1);
/** f: [fighter, fighter]; played: [[move numbers], [move numbers]]. -1 gives up. */
export function replay(data, seed, f, played) {
  const r = rng(seed), hp = [f[0].hp, f[1].hp], log = [], kit = f.map(x => moves(data.mons[x.mon])); let winner = -1, round = 0;
  for (; winner < 0 && round < Math.min(played[0].length, played[1].length); round++) {
    const pick = [played[0][round], played[1][round]], quit = pick.indexOf(-1); if (quit >= 0) { winner = 1 - quit; log.push({ round, who: quit, text: 'se retira' }); break; }
    const mv = pick.map((k, i) => kit[i][Math.max(0, Math.min(3, k | 0))]), coin = r(), speed = i => f[i].spd + (mv[i].fast ? 1000 : 0);
    const first = speed(0) === speed(1) ? (coin < .5 ? 0 : 1) : speed(0) > speed(1) ? 0 : 1;
    for (const i of [first, 1 - first]) {
      const m = mv[i], luck = r(), roll = r(); if (winner >= 0) break;
      if (m.guard) { log.push({ round, who: i, move: m.n, text: 'se cubre' }); continue; }
      if (luck > m.acc) { log.push({ round, who: i, move: m.n, text: 'falla' }); continue; }
      const e = effect(data, m.t, data.mons[f[1 - i].mon]), own = data.mons[f[i].mon].t.includes(m.t) ? 1.2 : 1;
      const dmg = Math.round(m.pow * f[i].atk / 70 * e * own * (.9 + roll * .2) * (mv[1 - i].guard ? .3 : 1)); hp[1 - i] = Math.max(0, hp[1 - i] - dmg);
      log.push({ round, who: i, move: m.n, dmg, e, text: e === 0 ? 'no le afecta' : e > 1 ? '¡es muy eficaz!' : e < 1 ? 'no es muy eficaz' : '' });
      if (!hp[1 - i]) winner = i;
    }
    if (winner < 0 && round === 29) { winner = hp[0] / f[0].hp >= hp[1] / f[1].hp ? 0 : 1; log.push({ round, who: winner, text: 'gana por resistencia' }); }
  }
  return { hp, winner, round, log };
}
/** The practice rival: usually picks what hurts most. */
export function rival(data, me, foe, r = Math.random) {
  if (r() < .15) return 3; const k = moves(data.mons[me.mon]).map(m => m.guard ? 0 : m.pow * m.acc * effect(data, m.t, data.mons[foe.mon]) * (data.mons[me.mon].t.includes(m.t) ? 1.2 : 1) * (.7 + r() * .6)); return k.indexOf(Math.max(...k));
}
