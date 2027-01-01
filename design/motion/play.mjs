// What every part of a motion looks like at any moment. The page here plays with it, and the motion check asks it what the app should look like.
//   look(spread(motion.tracks, names), 120, color)  gives { window: { left: 590, opacity: 1 }, ... }
//  Times are milliseconds after the press or the event. Below 0 is only the hand that presses.
export const EASE = { arrive: [0.2, 0.8, 0.2, 1], leave: [0.4, 0, 1, 1], move: [0.3, 0, 0.2, 1], press: [0, 0, 0.58, 1], sheet: [0.32, 0.72, 0, 1], steady: [0, 0, 1, 1] };
const bez = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
export const curve = (name, p) => {
  const [x1, y1, x2, y2] = EASE[name];
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  let lo = 0, hi = 1, s = p;
  for (let i = 0; i < 24; i += 1) { if (bez(x1, x2, s) < p) lo = s; else hi = s; s = (lo + hi) / 2; }
  return bez(y1, y2, s);
};
const rgb = (c) => { const m = /^#(..)(..)(..)(..)?$/.exec(c); return m ? [1, 2, 3].map((i) => parseInt(m[i], 16)).concat(m[4] ? parseInt(m[4], 16) / 255 : 1) : c.match(/[\d.]+/g).map(Number); };
const mix = (a, b, k) => {
  if (typeof a === 'number') return a + (b - a) * k;
  if (/^(#|rgb)/.test(a) && /^(#|rgb)/.test(b)) { const A = rgb(a), B = rgb(b); const v = A.map((x, i) => x + (B[i] - x) * k); return `rgba(${v.slice(0, 3).map(Math.round).join(',')},${(v[3] ?? 1).toFixed(3)})`; }
  return k < 0.5 ? a : b;
};
/** 'word*' with each: 30 is every part named word0, word1 and so on, 30 ms apart in the order of their numbers, wherever they stand. */
export const spread = (tracks, names) => tracks.flatMap((t) => {
  if (!t.el.endsWith('*')) return [t];
  const hits = names.filter((n) => n.startsWith(t.el.slice(0, -1)) && /^\d+$/.test(n.slice(t.el.length - 1)));
  return hits.map((el) => ({ ...t, el, at: t.at + Number(el.slice(t.el.length - 1)) * (t.each ?? 0) }));
});
/** What each part looks like at a moment: { part: { opacity, x, y, ... } }. color turns '$ink' (a name in tokens.css) or { dark, light } into a color. */
export const look = (tracks, ms, color) => {
  const groups = new Map();
  for (const t of tracks) { const k = `${t.el}|${t.prop}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  const out = {};
  for (const [k, list] of groups) {
    const [el, prop] = k.split('|');
    list.sort((a, b) => a.at - b.at);
    const now = list.filter((t) => t.at <= ms).at(-1);
    const c = (v) => (typeof v === 'object' || (typeof v === 'string' && v[0] === '$') ? color(v) : v);
    const v = now ? mix(c(now.from), c(now.to), now.for ? curve(now.ease, (ms - now.at) / now.for) : 1) : c(list[0].from);
    (out[el] ??= {})[prop] = list[0].as ? list[0].as.replace('#', v.toFixed(list[0].digits ?? 0)) : v;
  }
  return out;
};
/** From those values to style. */
export const styleOf = (v) => {
  const s = {};
  const tf = [];
  if ('x' in v || 'y' in v) tf.push(`translate(${(v.x ?? 0).toFixed(2)}px, ${(v.y ?? 0).toFixed(2)}px)`);
  if ('turn' in v) tf.push(`rotate(${v.turn.toFixed(2)}deg)`);
  if ('scale' in v || 'sx' in v || 'sy' in v) tf.push(`scale(${Math.max(0.0001, (v.scale ?? 1) * (v.sx ?? 1)).toFixed(4)}, ${Math.max(0.0001, (v.scale ?? 1) * (v.sy ?? 1)).toFixed(4)})`);
  if (tf.length) s.transform = tf.join(' ');
  if ('opacity' in v) s.opacity = v.opacity;
  if ('w' in v) s.width = v.w;
  if ('h' in v) s.height = v.h;
  if ('left' in v) s.left = v.left;
  if ('top' in v) s.top = v.top;
  if ('corner' in v) s.borderRadius = v.corner;
  if ('fill' in v) s.background = v.fill;
  if ('ink' in v) s.color = v.ink;
  if ('line' in v) s.borderColor = v.line;
  if ('show' in v) s.display = v.show >= 0.5 ? 'flex' : 'none';
  return s;
};
