// Pure game rules: no DOM and no storage, so tools/test.mjs can check them in Node.
export const MIN = 60000;
export const HATCH = 120;               // egg points: 1 per second, 2 per tap
export const GROW = [24 * 60, 48 * 60]; // well-cared minutes before each evolution
export const SHINY = 1 / 50, FAVORITE = .4;  // chances per egg
const DECAY = { food: 8, mood: 10, clean: 6, energy: 6 }; // points per hour while awake
const CAP = 14 * 24 * 60;               // longer absences change nothing: every stat is already 0

const clamp = v => Math.max(0, Math.min(100, v));

export const BIOMES = [
  ['bug', 'Bosque Verde', 'Bicho', 'tree', '#a8dca0', '#4f9a4a', '#2f6b34', '#e6f28a'],
  ['ghost', 'Pueblo Lavanda', 'Fantasma', 'tower', '#8f7fc4', '#5b4a8c', '#3c3163', '#e3d4ff'],
  ['rock', 'Ciudad Plateada', 'Roca', 'peak', '#c9d3d6', '#8b8f8a', '#6d6455', '#f0ead8'],
  ['water', 'Ciudad Celeste', 'Agua', 'sea', '#9fdcf2', '#3f93cf', '#e6d49a', '#ffffff'],
  ['electric', 'Central de Energía', 'Eléctrico', 'city', '#ffe38a', '#8a7a4a', '#5c5440', '#fff7a8'],
  ['poison', 'Ciudad Fucsia', 'Veneno', 'tree', '#e2a6d8', '#9a4f9c', '#6a3a70', '#c9f07a'],
  ['psychic', 'Ciudad Azafrán', 'Psíquico', 'city', '#ffc2d4', '#d9728f', '#a85670', '#fff0b8'],
  ['fire', 'Monte Ascuas', 'Fuego', 'volcano', '#ffb27a', '#a8412c', '#5e2a26', '#ffdf6b'],
  ['ice', 'Islas Espuma', 'Hielo', 'peak', '#cdeffa', '#8cc6e0', '#e8f7fc', '#ffffff'],
  ['ground', 'Ciudad Verde', 'Tierra', 'peak', '#f0d9a0', '#c08a4c', '#9c6a38', '#ffeec2'],
  ['normal', 'Ruta 1', 'Normal', 'tree', '#b5e3f7', '#74b85c', '#8fce6a', '#ffffff'],
  ['grass', 'Bosque Vetusto', 'Planta', 'tree', '#7fb89a', '#2f6f4c', '#24523a', '#cdf5a0'],
  ['flying', 'Ciudad Malva', 'Volador', 'cloud', '#a9cdf7', '#ffffff', '#86b87a', '#ffffff'],
  ['fighting', 'Ciudad Orquídea', 'Lucha', 'sea', '#ffcf9e', '#c9603f', '#b88a5a', '#ffe9c9'],
  ['dragon', 'Guarida Dragón', 'Dragón', 'peak', '#5b68c9', '#36408c', '#282c5e', '#9fe8ff'],
  ['steel', 'Ciudad Canal', 'Acero', 'city', '#c2d2de', '#7890a4', '#566878', '#f2fbff'],
  ['dark', 'Pueblo Crampón', 'Siniestro', 'city', '#6d4f78', '#3a2c48', '#261d30', '#ff7fb8'],
  ['fairy', 'Ciudad Romantis', 'Hada', 'tree', '#ffd3ec', '#e08fc0', '#8cc79a', '#fff6b0'],
].map(([type, name, label, scene, sky, far, ground, spark]) => ({ type, name, label, scene, sky, far, ground, spark }));

export const eggPool = (data, type) => data.starters.filter(i => data.mons[i].t.includes(type));

/** `fav` is the Pokémon the player asked for: it comes out 40% of the time if the biome has its type. */
export function newEgg(data, type, now, rnd = Math.random, fav = 0) {
  const pool = eggPool(data, type);
  const mon = pool.includes(fav) && rnd() < FAVORITE ? fav : pool[Math.floor(rnd() * pool.length)];
  return { id: `${now}-${Math.floor(rnd() * 1e6)}`, biome: type, mon, shiny: !!data.mons[mon].sh && rnd() > 1 - SHINY,
    born: 0, egg: 0, t: now, food: 80, mood: 80, clean: 100, energy: 90, asleep: false, grow: 0, stage: 0, train: 60, lv: 1, xp: 0 };
}

export const GIFT = 417; // the creator's favourite
/** The creator's egg: one for each player, once, when they already raise a Pokémon. Like the won ones, it does not use up an adoption. Returns true if given. */
export function gift(save, data, now, rnd = Math.random) {
  if (save.gift || !save.pets.some(p => p.born)) return false;
  save.gift = 1; if (save.pets.some(p => p.special)) return false;
  const m = data.mons[GIFT], e = newEgg(data, m.t[0], now, rnd); e.mon = GIFT; e.shiny = e.shiny && !!m.sh; e.won = e.special = true; save.pets.push(e); return true;
}

export const VISITOR = 225;
/** New Year 2027, by the phone's own clock: from midnight on 1 January to the end of the 6th. */
export const YEAR = [new Date(2027, 0, 1).getTime(), new Date(2027, 0, 7).getTime()];
/** One visit for each player, once they raise a Pokémon. `test` opens it at any time. */
export const yearOpen = (save, now, test = false) => save.pets.some(p => p.born) && (test || !save.year && now >= YEAR[0] && now < YEAR[1]);
/** What the visitor offers: only lines with shiny sprites, because the gift is always shiny. */
export const yearPool = (data, type) => eggPool(data, type).filter(id => data.mons[id].sh);
/** The chosen egg: exactly that Pokémon, always shiny. It waits in the list and does not use up an adoption. */
export function yearEgg(save, data, type, mon, now, test = false, rnd = Math.random) {
  if (!yearOpen(save, now, test) || !yearPool(data, type).includes(mon)) return null;
  const e = newEgg(data, type, now, rnd); e.mon = mon; e.shiny = e.won = e.year = true; save.pets.push(e); if (!test) save.year = 2027; return e;
}

/** Saves from before the Training Update: older stages start at a higher level. */
export function upgrade(p) { p.train ??= 60; p.lv ??= 1 + 9 * (p.stage || 0); p.xp ??= 0; return p; }

export const REST = 100; // energy per hour asleep
/** Bring a pet up to `now`. Returns true when an egg hatches in this call. */
export function advance(p, now) {
  if (now <= p.t) return false; // clock moved back: wait rather than undo progress
  if (!p.born) {
    p.egg += (now - p.t) / 1000; p.t = now;
    if (p.egg < HATCH) return false;
    p.born = now;
    return true;
  }
  let m = Math.floor((now - p.t) / MIN);
  p.t += m * MIN;
  for (m = Math.min(m, CAP); m > 0; m--) {
    const k = (p.asleep ? 0.4 : 1) / 60;
    for (const s of ['food', 'mood', 'clean']) p[s] = clamp(p[s] - DECAY[s] * k);
    p.energy = clamp(p.energy + (p.asleep ? REST : -DECAY.energy) / 60);
    p.train = clamp(p.train + (p.asleep ? 40 : 15) / 60);
    if (p.asleep && p.energy >= 100) p.asleep = false;
    if (Math.min(p.food, p.mood, p.clean, p.energy) >= 25) p.grow++;
  }
  return false;
}

export const isFinal = (p, data) => !!p.born && !data.mons[p.mon].e.length;
/** One egg to start with, and one more for each Pokémon raised to its final stage. Eggs won exploring do not count. */
export const canAdopt = (pets, data) => { const own = pets.filter(p => !p.won); return own.length <= own.filter(p => isFinal(p, data)).length; };
export const canEvolve = (p, data) => !!p.born && !p.asleep && data.mons[p.mon].e.length > 0 && p.grow >= GROW[Math.min(p.stage, 1)];

export function evolve(p, data, rnd = Math.random) {
  const e = data.mons[p.mon].e;
  p.mon = e[Math.floor(rnd() * e.length)];
  p.stage++; p.grow = 0; p.mood = 100;
}

/** Apply an action. `q` (0 to 1) is how well a minigame went. Returns a message when the pet refuses, otherwise ''. */
export function act(p, a, q = .4) {
  if (!p.born) { if (a === 'pet') p.egg += 2; return ''; }
  if (a === 'sleep') {
    if (!p.asleep && p.energy > 90) return 'No tiene sueño';
    p.asleep = !p.asleep; return '';
  }
  if (p.asleep) return 'Está durmiendo';
  if (a === 'feed') { if (p.food > 90) return 'Está lleno'; p.food = clamp(p.food + 30); p.clean = clamp(p.clean - 4); }
  if (a === 'play') { if (p.energy < 10) return 'Está agotado'; p.mood = clamp(p.mood + 15 + 25 * q); p.energy = clamp(p.energy - 8); }
  if (a === 'train') { if (p.energy < 12) return 'Está agotado'; if (p.train < 20) return 'Ahora no le apetece entrenar'; p.energy = clamp(p.energy - 12); p.train = clamp(p.train - 20); }
  if (a === 'trip') { if (p.energy < 40) return 'Necesita descansar antes de salir'; if (p.food < 20) return 'Tiene hambre. Dale de comer antes de salir'; p.energy = 0; }
  if (a === 'ball') { p.mood = clamp(p.mood + 8); p.energy = clamp(p.energy - 1); } // one throw and return outside the app
  if (a === 'wash') p.clean = 100;
  if (a === 'pet') p.mood = clamp(p.mood + 2);
  return '';
}

export function need(p) {
  if (!p.born || p.asleep) return '';
  if (p.food < 30) return 'Tengo hambre';
  if (p.energy < 25) return 'Tengo sueño';
  if (p.clean < 30) return 'Quiero un baño';
  if (p.mood < 30) return 'Juega conmigo';
  return '';
}

/** Replay what happened while the pet walked over other apps. */
export function replay(p, events) {
  for (const e of [...events].sort((a, b) => a.t - b.t)) { advance(p, e.t); act(p, e.a); }
}
