// A mockup or a part, as the classes that build it. So nobody reads colors off a picture, or guesses a size.
//   node build/look.mjs                       every screen and every part, by name
//   node build/look.mjs Tasks                 the whole screen
//   node build/look.mjs Tasks --part header   only the boxes with that name (design/screens.json lists them)
//   node build/look.mjs Button                every state of a part. On the phone: Button --phone
//   node build/look.mjs Button yes.hover      one state
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { json, ROOT, text } from './lib.mjs';

const args = process.argv.slice(2);
const flag = (name) => { const at = args.indexOf(name); return at < 0 ? undefined : args.splice(at, args[at + 1] && !args[at + 1].startsWith('--') && name === '--part' ? 2 : 1)[1] ?? true; };
const onPhone = flag('--phone'); const onlyPart = flag('--part');
const [name, state] = args;
const { screens } = json('design/screens.json'); const { parts } = json('design/parts.json'); const tokens = json('design/tokens.json');

// ---------------------------------------------------------------- names for values
const css = text('design/tokens.css');
const block = (start) => css.split(start)[1].split('}')[0];
const short = (v) => { const x = v.trim().toUpperCase().replace(/\s/g, ''); return /^#[0-9A-F]{3}$/.test(x) ? `#${[...x.slice(1)].map((c) => c + c).join('')}` : x; };
const named = new Map(); const oneOf = { dark: new Map(), light: new Map() };
{
  const read = (b) => new Map([...b.matchAll(/--([\w-]+): ([^;]+);/g)].map((m) => [m[1], short(m[2])]));
  const light = read(block(":root, [data-theme='light'] {")); const dark = read(block("[data-theme='dark'] {"));
  for (const [token, value] of light) { const key = `${dark.get(token)}|${value}`; if (!named.has(key)) named.set(key, token); if (!oneOf.dark.has(dark.get(token))) oneOf.dark.set(dark.get(token), token); if (!oneOf.light.has(value)) oneOf.light.set(value, token); }
}
/** The same place in both themes gives one name. What has none is a picture's own color. */
const color = (d, l) => {
  const both = named.get(`${short(d)}|${short(l)}`); if (both) return both;
  const [onDark, onLight] = [oneOf.dark.get(short(d)), oneOf.light.get(short(l))];
  return onDark && onLight ? `${onLight}(on dark: ${onDark})` : short(d) === short(l) ? `[${d}]` : `[${d} on dark, ${l} on light]`;
};
const CORNER = { 4: 'mark', 6: 'chip', 8: 'button', 10: 'tile', 12: 'panel', 16: 'pane', 20: 'sheet' };
const WEIGHT = { 400: 'font-normal', 500: 'font-medium', 600: 'font-semibold', 700: 'font-bold' };
const styles = Object.entries(tokens.type).filter(([, v]) => Array.isArray(v)).map(([n, [size, weight]]) => ({ n: n.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), size, weight }));

// ---------------------------------------------------------------- reading the page
const ENDS_ITSELF = new Set(['img', 'br', 'meta', 'link']);
const parse = (html) => {
  const root = { tag: 'root', attrs: {}, kids: [] }; const open = [root];
  for (const m of html.matchAll(/<(\/)?(\w+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*>|([^<]+)/g)) {
    const [, close, tag, rest, words] = m; const top = open.at(-1);
    if (words) { if (words.trim()) top.kids.push(words.trim()); continue; }
    if (close) { open.pop(); continue; }
    const node = { tag, attrs: Object.fromEntries([...rest.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] ?? ''])), kids: [] };
    top.kids.push(node); if (!ENDS_ITSELF.has(tag)) open.push(node);
  }
  return root;
};
const styleOf = (node) => Object.fromEntries((node.attrs.style ?? '').split(/;\s*/).filter(Boolean).map((p) => { const at = p.indexOf(':'); return [p.slice(0, at).trim(), p.slice(at + 1).trim()]; }));

// ---------------------------------------------------------------- from styles to classes
const n = (v) => { const x = Number.parseFloat(v); return v.endsWith('%') ? (x === 100 ? 'full' : `[${v}]`) : /^-?[\d.]+(px)?$/.test(v) ? (Number.isInteger(x) ? String(x) : `[${x}px]`) : `[${v}]`; };
/** Tailwind writes the minus in front: -ms-6. */
const below = (name) => (name.includes('--') ? `-${name.replace('--', '-')}` : name);
const box = (prefix, v) => {
  const [t, r = t, b = t, l = r] = v.split(/\s+/); const p = (side, x) => (Number.parseFloat(x) ? [below(`${prefix}${side}-${n(x)}`)] : []);
  if (t === r && r === b && b === l) return p('', t);
  return t === b && r === l ? [...p('y', t), ...p('x', r)] : [...p('t', t), ...p('e', r), ...p('b', b), ...p('s', l)];
};
const COLORS = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g;
const paint = (d, l) => { const a = d.match(COLORS) ?? []; const b = (l ?? d).match(COLORS) ?? []; return a.map((x, i) => color(x, b[i] ?? x)); };
const LINE = { 1: '', 2: '-2', 3: '-3', [tokens.lines.picked]: '-picked' };
const border = (side, d, l) => {
  const width = Number.parseFloat(d); if (!width || d.includes('transparent')) return width ? [`border${side} border-transparent`] : [];
  return [`border${side}${LINE[width] ?? `-[${width}px]`}`, ...(d.includes('dashed') ? ['border-dashed'] : []), ...paint(d, l).map((c) => `border-${c}`)];
};
const ALIGN = { 'flex-start': 'start', 'flex-end': 'end', center: 'center', 'space-between': 'between', 'space-around': 'around', stretch: 'stretch', baseline: 'baseline' };
const SIDE = { top: 't', bottom: 'b', left: 's', right: 'e' };
const writing = (d) => {
  const size = Number.parseFloat(d['font-size']); const weight = Number(d['font-weight'] ?? 400);
  if (!size) return d['font-weight'] ? [WEIGHT[weight]] : [];
  const close = styles.filter((s) => s.size === size); const exact = close.find((s) => s.weight === weight) ?? close[0];
  return exact ? [`text-${exact.n}`, ...(exact.weight === weight ? [] : [WEIGHT[weight]])] : [`text-[${size}px]`, WEIGHT[weight]];
};
const RULES = {
  'flex-direction': (d) => (d === 'column' ? ['flex-col'] : []), 'flex-wrap': () => ['flex-wrap'],
  'align-items': (d) => [`items-${ALIGN[d]}`], 'justify-content': (d) => [`justify-${ALIGN[d]}`], 'align-self': (d) => [`self-${ALIGN[d]}`],
  flex: (d) => [d.startsWith('1') ? 'flex-1' : `flex-[${d}]`], gap: (d) => (Number.parseFloat(d) ? [`gap-${n(d)}`] : []),
  width: (d) => [`w-${n(d)}`], height: (d) => [`h-${n(d)}`], 'min-width': (d) => [d === '0' || d === '0px' ? 'min-w-0' : `min-w-${n(d)}`], 'min-height': (d) => [`min-h-${n(d)}`], 'max-width': (d) => [`max-w-${n(d)}`],
  padding: (d) => box('p', d), margin: (d) => box('m', d), position: (d) => (d === 'absolute' ? ['absolute'] : []), overflow: (d) => (d === 'hidden' ? ['overflow-hidden'] : []),
  background: (d, l) => (d === 'transparent' ? [] : /gradient/.test(d) ? [`bg-gradient(${paint(d, l).join(' to ')})`] : paint(d, l).map((c) => `bg-${c}`)),
  color: (d, l) => (d === 'inherit' ? [] : paint(d, l).map((c) => `text-${c}`)),
  'border-radius': (d, _, all) => { const r = d.split(' ').map(Number.parseFloat); const isRound = r.length === 1 && r[0] >= Number.parseFloat(all?.height ?? 1e9) / 2; if (isRound) return ['rounded-full']; return r.length > 1 ? [`corners(${r.map((x) => CORNER[x] ?? x).join(' ')})`] : [r[0] >= 21 || !CORNER[r[0]] ? (r[0] ? 'rounded-full' : '') : `rounded-${CORNER[r[0]]}`].filter(Boolean); },
  'box-shadow': (d, l) => (d === 'none' ? [] : [/0 0 0 2px/.test(d) ? 'focus-ring' : `shadow-${{ shadow: 'rest', lift: 'lift' }[named.get(`${short(d)}|${short(l ?? d)}`)] ?? 'own'}`]),
  'font-family': (d) => (/Mono/.test(d) ? ['font-mono'] : []), 'line-height': (d) => [`leading-${Math.round(Number(d) * 100)}`], 'text-align': (d) => [`text-${d}`], 'white-space': (d) => [`whitespace-${d}`],
  opacity: (d) => [`opacity-${Math.round(Number(d) * 100)}`], transform: (d) => [`transform(${d})`],
};
const ROUND = /^padding-|^margin-/;
const classes = (dark, light) => Object.entries(dark).flatMap(([key, d]) => {
  const l = light[key]; if (RULES[key]) return RULES[key](d, l, dark);
  if (ROUND.test(key)) { const [kind, side] = key.split('-'); return Number.parseFloat(d) ? [below(`${kind[0]}${SIDE[side]}-${n(d)}`)] : []; }
  if (/^border(-(top|bottom|left|right))?$/.test(key)) return border(key === 'border' ? '' : `-${SIDE[key.split('-')[1]]}`, d, l);
  return ['top', 'bottom', 'left', 'right'].includes(key) ? [below(`${{ left: 'start', right: 'end' }[key] ?? key}-${n(d)}`)] : [];
}).concat(writing(dark));

// ---------------------------------------------------------------- printing
const picture = (node, light, s) => {
  const { attrs } = node; const size = `${attrs.width}x${attrs.height}`;
  if (attrs['data-icon']) return `<Icon means="${attrs['data-icon']}" size=${attrs.width} text-${color(attrs['data-ink'], light.attrs['data-ink'] ?? attrs['data-ink'])}>`;
  if (attrs['data-figure']) return `<Figure ${attrs['data-figure']}  size=${attrs.width}>`;
  return `<picture ${size}>${s['border-radius'] ? ` ${RULES['border-radius'](s['border-radius'], '', s)}` : ''}`;
};
const print = (node, light, depth, out) => {
  const pad = '  '.repeat(depth);
  if (typeof node === 'string') { out.push(`${pad}"${node.replaceAll('&amp;', '&').replaceAll('&lt;', '<')}"`); return; }
  const s = styleOf(node); if (node.tag === 'img') { out.push(pad + picture(node, light, s)); return; }
  const label = [node.attrs['data-state'] && `state=${node.attrs['data-state']}`, node.attrs['data-part'] && `part=${node.attrs['data-part']}`, node.attrs.href && `to=${node.attrs.href.replace('.html', '')}`].filter(Boolean).join(' ');
  const cls = classes(s, styleOf(light)).join(' ');
  if ('data-picture' in node.attrs) { out.push(`${pad}${label ? `[${label}] ` : ''}${cls.replace(/\S*\[#[^\]]*\]/g, '').trim()}  <- a picture of something else: ${node.attrs['data-part'] === 'app' ? 'the icon that service gives out' : 'a recorded image, not ours to build'}`); return; }
  if (node.attrs['data-part'] === 'system') { out.push(`${pad}[part=system]  <- the phone draws this itself`); return; }
  const only = node.kids.length === 1 && typeof node.kids[0] === 'string';
  out.push(`${pad}${label ? `[${label}] ` : ''}${cls || 'box'}${only ? `  "${node.kids[0].replaceAll('&amp;', '&').replaceAll('&lt;', '<')}"` : ''}`);
  if (!only) node.kids.forEach((kid, i) => print(kid, typeof light.kids?.[i] === 'object' ? light.kids[i] : node.kids[i], depth + 1, out));
};
const pairs = (a, b, test, found = []) => { if (typeof a !== 'object') return found; if (test(a)) { found.push([a, b]); return found; } a.kids.forEach((kid, i) => pairs(kid, b.kids?.[i] ?? kid, test, found)); return found; };
const page = (folder, file) => ['dark', 'light'].map((theme) => parse(text(`design/${folder}/${theme}/${file}.html`).split('<body>')[1].split('</body>')[0]));
const show = (couples) => { const out = []; for (const [d, l] of couples) { print(d, l, 0, out); out.push(''); } return out.join('\n'); };
const HOW = 'Every box is: flex relative shrink-0. Numbers are px. The classes are those of @app/tokens/web.css.\n"bg-x(on dark: y)" is bg-x dark:bg-y. A value in [ ] has no name: it belongs to a picture, or ask.\n';

const screen = screens.find((x) => x.id === name); const part = parts.find((x) => x.name === name);
if (!name) console.log(`Screens: ${screens.map((x) => x.id).join(' ')}\n\nParts: ${parts.map((x) => x.name).join(' ')}`);
else if (screen) {
  const [d, l] = page(`screens/${screen.on}`, name);
  const couples = onlyPart ? pairs(d, l, (x) => x.attrs['data-part'] === onlyPart) : [[d.kids[0], l.kids[0]]];
  console.log(couples.length ? `${name}: ${screen.title}, at ${screen.route}\n${HOW}\n${show(couples)}` : `${name} has no part ${onlyPart}. It has: ${Object.keys(screen.parts).join(', ')}`);
} else if (part) {
  const on = onPhone || !part.on.includes('web') ? 'phone' : 'web'; if (!existsSync(join(ROOT, `design/parts/${on}/dark/${name}.html`))) { console.log(`${name} isn't on the ${on}. ${part.instead ? `Instead: ${part.instead}` : ''}`); process.exit(1); }
  const couples = pairs(...page(`parts/${on}`, name), (x) => x.attrs['data-state'] && (!state || x.attrs['data-state'] === state));
  console.log(`${name}, on the ${on}: ${part.what}\nProps: ${Object.entries(part.props).map(([k, v]) => `${k}: ${v}`).join('; ')}\nStates: ${part.states.join(', ')}\nPicture: design/parts/${on}/{dark,light}/${name}.png\n${HOW}\n${couples.length ? show(couples) : `There's no state ${state}.`}`);
} else { console.log(`There's no screen or part ${name}. node build/look.mjs lists them.`); process.exit(1); }
