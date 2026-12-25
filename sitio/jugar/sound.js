// Every Pokémon's own little voice, made from its number, size and type, plus the background music. All original.
export const RATE = 22050;
const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Samples of the voice: heavy ones sound low, and each type has its own grain. */
export function cry(id, m) {
  const r = seeded(id * 7919), base = 980 * Math.pow(Math.max(1, m.kg), -.17) * (.88 + r() * .26), t0 = m.t[0], parts = 2 + Math.floor(r() * 3), out = [];
  const rough = { ghost: .22, dark: .18, rock: .3, ground: .24, steel: .15, dragon: .2, fire: .16, poison: .14 }[t0] || .05, vib = { ghost: 9, psychic: 7, water: 11, ice: 13, fairy: 12 }[t0] || 5, duty = { electric: .12, bug: .16, steel: .2, flying: .3 }[t0] || .25 + r() * .25;
  for (let p = 0; p < parts; p++) {
    const n = Math.floor(RATE * (.07 + r() * .13)), f0 = base * (.75 + r() * .7), f1 = f0 * (.6 + r() * .9), amp = .65 + r() * .35; let ph = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n, f = (f0 + (f1 - f0) * k) * (1 + .035 * Math.sin(2 * Math.PI * vib * i / RATE)); ph = (ph + f / RATE) % 1;
      const sq = ph < duty ? 1 : -1, tri = 4 * Math.abs(ph - .5) - 1, env = Math.min(1, i / 90) * Math.min(1, (n - i) / 260) * (1 - k * .35);
      out.push((sq * .34 + tri * .5 + (r() * 2 - 1) * rough) * env * amp);
    }
    for (let i = Math.floor(RATE * .015); i > 0; i--) out.push(0);
  }
  return Float32Array.from(out, v => Math.max(-1, Math.min(1, v * .8)));
}
/** The same voice as 8-bit audio in base64, for the Android overlay. */
export const packed = (id, m) => btoa(String.fromCharCode(...cry(id, m).map(v => Math.round(v * 120 + 128))));

let ctx, music, gain; const on = { music: true, voice: true }, cache = {};
const start = () => { if (!ctx && globalThis.AudioContext) { ctx = new AudioContext(); gain = ctx.createGain(); gain.gain.value = .16; gain.connect(ctx.destination); } if (ctx?.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {}); return ctx; };
const buffer = s => { const b = ctx.createBuffer(1, s.length, RATE); b.copyToChannel(s, 0); return b; };
export function speak(id, m, vol = .22) {
  if (!on.voice || !start()) return; const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol; s.buffer = cache[id] ||= buffer(cry(id, m)); s.connect(g).connect(ctx.destination); s.start();
}
export function beep(f, ms = 120, vol = .12) {
  if (!on.voice || !start()) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.linearRampToValueAtTime(0, t + ms / 1000); o.connect(g).connect(ctx.destination); o.start(); o.stop(t + ms / 1000);
}
async function play() {
  if (!on.music || music || !start()) return; music = ctx.createBufferSource(); const mine = music;
  try { const b = await ctx.decodeAudioData(await (await fetch(new URL('musica.wav', import.meta.url))).arrayBuffer()); if (music !== mine) return; mine.buffer = b; mine.loop = true; mine.connect(gain); mine.start(); } catch { music = null; }
}
export function set(k, v) { on[k] = v; if (k !== 'music') return; if (v) play(); else { try { music?.stop(); } catch { /* not started yet */ } music = null; } }
/** Quieter while the pet sleeps. */
export const calm = v => { if (gain) gain.gain.setTargetAtTime(v ? .05 : .16, ctx.currentTime, .6); };
/** Browsers only allow sound after a touch. */
export function listen(withMusic) { addEventListener('pointerdown', () => { start(); if (withMusic) play(); }, { capture: true }); document.addEventListener('visibilitychange', () => { if (document.hidden) ctx?.suspend(); else if (ctx) ctx.resume().catch(() => {}); }); }
