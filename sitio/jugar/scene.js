// Drawing shared by the game and the download page.
export const from = { load: (img, f) => { img.src = new URL(`sprites/${f}.png`, import.meta.url).href; } };
/** The Pokémon's data with the shiny sheet when it is one. */
export const look = (m, shiny) => shiny && m.sh ? { ...m, f: m.f + 's' } : m;
const sheets = {};
export function sheet(f) {
  if (!sheets[f]) { const i = new Image(); from.load(i, f); sheets[f] = i; }
  return sheets[f];
}
export function drawMon(c, m, anim, tick, x, y, flip) {
  const im = sheet(m.f), a = m.a[anim] || m.a.idle;
  if (!im.complete || !im.naturalWidth) return a;
  const total = a[3].reduce((s, d) => s + d, 0);
  let t = tick % total, k = 0;
  while (t >= a[3][k]) t -= a[3][k++];
  c.save(); c.translate(Math.round(x), Math.round(y)); if (flip) c.scale(-1, 1);
  c.drawImage(im, k * a[1], a[0], a[1], a[2], -Math.round(a[1] / 2), -a[2], a[1], a[2]);
  c.restore(); return a;
}
/** Colours of an egg: its biome's, or the creator's own for the gift. */
export const eggLook = (p, b) => p.special ? { far: '#ffcf33', shell: '#eef7ff', shade: '#8ecbf0' } : p.year ? { far: '#7b4fb5', shell: '#e4f5b8', shade: '#a5cf62' } : b;
export function drawEgg(c, x, y, b, tilt = 0, crack = 0) {
  c.save(); c.translate(Math.round(x + tilt * 18), y); // shift, not rotate: keeps pixels whole
  for (let j = 0; j < 30; j++) {
    const v = (j - 17) / (j < 17 ? 17 : 13), w = Math.round(12 * Math.sqrt(Math.max(0, 1 - v * v)));
    if (!w) continue;
    c.fillStyle = '#2b2440'; c.fillRect(-w - 1, j - 30, w * 2 + 2, 1);
    c.fillStyle = b.shell || '#fff8e6'; c.fillRect(-w, j - 30, w * 2, 1);
    c.fillStyle = b.shade || '#e2d5bd'; c.fillRect(Math.round(w * .45), j - 30, w - Math.round(w * .45), 1);
  }
  c.fillStyle = b.far; for (const [i, j, s] of [[-7, -21, 5], [2, -26, 4], [3, -13, 6], [-6, -8, 4], [-1, -18, 2]]) { c.fillRect(i, j + 1, s, s - 2); c.fillRect(i + 1, j, s - 2, s); }
  c.fillStyle = '#2b2440'; for (let i = 0; i < crack * 22; i++) c.fillRect(i - 11, -17 + [0, 1, 2, 1, 0, -1][i % 6], 1, 2);
  c.restore();
}
export const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map(s => Math.round(((n >> s) & 255) * (1 - Math.abs(k)) + (k > 0 ? 255 * k : 0))).join()})`; }
export function backdrop(c, w, h, b) {
  const g = Math.round(h * .66), r = rnd(b.name.length * 977 + 5);
  for (let i = 0; i < 5; i++) { c.fillStyle = shade(b.sky, i * .09); c.fillRect(0, Math.floor(g * i / 5), w, Math.ceil(g / 5) + 1); }
  const tri = (x, y, half, col) => { c.fillStyle = col; for (let j = 0; j < half * 1.3; j++) { const q = Math.round(j / 1.3); c.fillRect(x - q, y + j, q * 2 + 1, 1); } };
  const cloud = (x, y, s, col) => { c.fillStyle = col; c.fillRect(x, y, s * 3, s); c.fillRect(x + s * .6, y - s * .7, s * 1.5, s); };
  for (let layer = 0; layer < 2; layer++) {
    const col = layer ? b.far : shade(b.far, .28);
    if (b.scene === 'cloud') for (let i = 0; i < 4; i++) cloud(Math.round(r() * w - 10), Math.round(g * (.25 + r() * .6)), 7 + layer * 3, layer ? '#fff' : shade(b.sky, .5));
    if (b.scene === 'sea' && layer) { c.fillStyle = b.far; c.fillRect(0, g - Math.round(h * .16), w, Math.round(h * .16)); c.fillStyle = shade(b.far, .4); for (let i = 0; i < 16; i++) c.fillRect(Math.round(r() * w), g - 2 - Math.round(r() * h * .14), 5, 1); }
    if (b.scene === 'peak') for (let i = 0; i < 4; i++) { const s = 16 + r() * h * .16, x = Math.round((i + r()) * w / 3.5); tri(x, Math.round(g - s * 1.3), s, col); if (layer) tri(x, Math.round(g - s * 1.3), s * .25, b.spark); }
    if (b.scene === 'volcano' && layer) { const s = w * .42, x = Math.round(w / 2); tri(x, Math.round(g - s * 1.3), s, col); c.fillStyle = b.sky; c.fillRect(x - 9, Math.round(g - s * 1.3), 18, 9); c.fillStyle = b.spark; c.fillRect(x - 9, Math.round(g - s * 1.3) + 9, 18, 3); c.fillRect(x + 2, Math.round(g - s * 1.3) + 9, 3, 18); }
    if (b.scene === 'city') for (let x = 0; x < w;) { const bw = 12 + Math.round(r() * 12), bh = Math.round(h * (.1 + r() * (layer ? .15 : .28))); c.fillStyle = col; c.fillRect(x, g - bh, bw - 2, bh); if (layer) { c.fillStyle = b.spark; for (let j = g - bh + 4; j < g - 4; j += 6) for (let i = x + 3; i < x + bw - 5; i += 5) if (r() > .4) c.fillRect(i, j, 2, 3); } x += bw; }
    if (b.scene === 'tower') { const x = Math.round(w * (layer ? .7 : .2)), tw = layer ? 24 : 14, th = Math.round(h * (layer ? .36 : .22)); c.fillStyle = col; c.fillRect(x - tw / 2, g - th, tw, th); tri(x, g - th - Math.round(tw * .85), tw * .66, shade(b.far, -.3)); c.fillStyle = b.spark; for (let j = g - th + 6; j < g - 6; j += 12) c.fillRect(x - 2, j, 4, 5); }
    if (b.scene === 'tree') for (let i = 0; i < 7; i++) { const x = Math.round((i + r() * .7) * w / 6.3), s = 9 + r() * 7 + (layer ? 0 : 5), y = g - Math.round(s * (layer ? 1.4 : 2.4)); c.fillStyle = shade(b.ground, -.35); c.fillRect(x - 1, y, 3, g - y); c.fillStyle = col; c.fillRect(Math.round(x - s * .7), Math.round(y - s), Math.round(s * 1.4), Math.round(s * 1.6)); c.fillRect(Math.round(x - s), Math.round(y - s * .6), Math.round(s * 2), Math.round(s * .9)); }
  }
  c.fillStyle = b.ground; c.fillRect(0, g, w, h - g); c.fillStyle = shade(b.ground, .22); c.fillRect(0, g, w, 2);
  c.fillStyle = shade(b.ground, -.16); for (let i = 0; i < w * (h - g) / 170; i++) c.fillRect(Math.round(r() * w), g + 5 + Math.round(r() * (h - g)), 4, 1);
}
const ICONS = {
  feed: ['....gg....', '...g......', '.rrrrrrr..', 'rrwrrrrrr.', 'rwrrrrrrr.', 'rrrrrrrrr.', 'rrrrrrrrr.', '.rrrrrrr..', '..rrrrr...', '..........'],
  play: ['..........', '..........', '.kkkkkkkk.', 'kkwkkkkrkk', 'kwwwkkrkkk', 'kkwkkkkkkk', 'kkkkkkkkkk', 'kkk....kkk', 'kk......kk', '..........'],
  wash: ['....b.....', '....b.....', '...bbb....', '..bbbbb...', '..bbbbb...', '.bbwbbbb..', '.bwbbbbb..', '.bbbbbbb..', '..bbbbb...', '..........'],
  sleep: ['...yyy....', '..yyy.....', '.yyy......', '.yyy......', '.yyy......', '.yyyy...y.', '..yyyyyyy.', '...yyyyy..', '..........', '..........'],
  ball: ['...rrrr...', '.rrrwwrrr.', '.rrwwwwrr.', 'yyrrwwrryy', 'yyyrrrryyy', 'yyyrrrryyy', 'yyrrwwrryy', '.rrwwwwrr.', '.rrrwwrrr.', '...rrrr...'],
  door: ['..wwwwww..', '..wbbbbw..', '..wbbbbw..', '..wbbbbw..', '..wbbbyw..', '..wbbbbw..', '..wbbbbw..', '..wbbbbw..', '..wwwwww..', '..........'],
  home: ['....rr....', '...rrrr...', '..rrrrrr..', '.rrrrrrrr.', '..wwwwww..', '..wwkkww..', '..wwkkww..', '..wwkkww..', '..........', '..........'],
  star: ['....y....', '....y....', '...yyy...', 'yyyywyyyy', '.yywwwyy.', '..yywyy..', '..yyyyy..', '.yyy.yyy.', '.y.....y.'],
  gym: ['..........', '.oo....oo.', '.oo....oo.', 'yoo....ooy', 'yookkkkooy', 'yookkkkooy', 'yoo....ooy', '.oo....oo.', '.oo....oo.', '..........'],
  trip: ['....kk....', '...kwwk...', '..kwrrwk..', '.kwwrrwwk.', 'kwwwrrwwwk', 'kwwwbbwwwk', '.kwwbbwwk.', '..kwbbwk..', '...kwwk...', '....kk....'],
  moves: ['......yy..', '.....yy...', '....yy....', '...yyyyy..', '..yyyyy...', '....yy....', '...yy.....', '..yy......', '..y.......', '..........'],
  shop: ['..........', '.rwrwrwrw.', '.rwrwrwrw.', 'rrwwrrwwrr', '.kkkkkkkk.', '.kbbk..kk.', '.kbbk..kk.', '.kkkk..kk.', '.kkkk..kk.', '..........'],
  coin: ['...kkkk...', '..kyyyyk..', '.kywyyyyk.', 'kywyyyoyyk', 'kywyyyoyyk', 'kyyyyyoyyk', 'kyyyyyoyyk', '.kyyooyyk.', '..kyyyyk..', '...kkkk...'],
  candy: ['..........', 'p.......p.', 'pp.ppp.pp.', '.ppwppppp.', '..pwpppp..', '..pppppp..', '.pppppppp.', 'pp.ppp.pp.', 'p.......p.', '..........'],
  vita: ['..........', '......rrr.', '.....rrrrr', '....rrrwrr', '...wrrrrrr', '..wwwrrrr.', '.wwwwwrr..', '.wwwwww...', '..wwww....', '..........'],
  glove: ['..........', '...rrrr...', '..rrwrrr..', '.rrwrrrrr.', '.rrrrrrrr.', '.rrrrrrrr.', '..rrrrrr..', '..wwwwww..', '..rrrrrr..', '..........'],
  vest: ['..........', '.ll....ll.', '.lll..lll.', '.llllllll.', '..lwllll..', '..lwllll..', '..llllll..', '..lkkkkl..', '..llllll..', '..........'],
  boots: ['..........', '..bbb.....', '..bbb.....', '..bbb.....', '..bbb.....', '..bbbb....', '..bbbbbb..', '..bbbbbbb.', '..kkkkkkk.', '..........'],
  egg: ['...kkkk...', '..kwwwwk..', '.kwwwwwwk.', '.kwggwwwk.', 'kwwggwwwwk', 'kwwwwwggwk', 'kwwwwwggwk', '.kwggwwwk.', '..kwwwwk..', '...kkkk...'],
  voz: ['.....w....', '....ww..w.', '..wwww...w', 'wwwwww.w.w', 'wwwwww.w.w', 'wwwwww.w.w', '..wwww...w', '....ww..w.', '.....w....', '..........'],
  mudo: ['.....w....', '....ww....', '..wwww.r.r', 'wwwwww.r.r', 'wwwwww..r.', 'wwwwww.r.r', '..wwww.r.r', '....ww....', '.....w....', '..........'],
  heart: ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
};
const INK = { g: '#3f8a3c', r: '#e4572e', w: '#fff', k: '#2b2440', b: '#3f93cf', y: '#d99a1c', o: '#ff8a4c', p: '#ff7fb8', l: '#9fb0bf' };
export const icon = (c, n, x = 0, y = 0) => ICONS[n].forEach((l, j) => [...l].forEach((k, i) => { if (INK[k]) { c.fillStyle = INK[k]; c.fillRect(x + i, y + j, 1, 1); } }));

/** Moves a flyer to random spots. o.x is a fraction of the width, o.y the height above the ground in pixels. Returns whether it is moving. */
export function glide(o, now, dt, w, top, speed = 17) {
  if (o.tx === undefined) { o.tx = .14 + Math.random() * .72; o.ty = top * (.15 + Math.random() * .85); o.rest = 0; o.v = 0; }
  const dx = (o.tx - o.x) * w, dy = o.ty - o.y, d = Math.hypot(dx, dy);
  if (d < 1.5) { if (!o.rest) o.rest = now + 500 + Math.random() * 2200; else if (now > o.rest) o.tx = undefined; return false; }
  o.v += (Math.min(speed, 5 + d * .8) - o.v) * Math.min(1, dt / 300);
  const step = Math.min(d, o.v * dt / 1000); o.x += dx / d * step / w; o.y += dy / d * step;
  if (Math.abs(dx) > 3) o.dir = Math.sign(dx);
  return true;
}
export const bob = (now, seed = 0) => Math.round(Math.sin(now / 430 + seed) * 2);
