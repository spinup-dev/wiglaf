// Moves the sample in each of the three ways that our own code will use. It knows nothing of the check: no held clock, no play.mjs.
import type { Move, Way } from './sample.ts';

export type Curve = readonly number[];
/** One change of one part. `wait` is counted from the moment the movement begins. */
export type Change = Move & { wait: number; isFirst: boolean; as?: string; digits?: number };

type Style = { css: string; unit: string };
/** A place, a turn and a size are numbers of their own here, so each can have its own time. TRANSFORM puts them together. */
export const STYLES: Record<string, Style> = {
  opacity: { css: 'opacity', unit: '' },
  x: { css: '--sample-x', unit: 'px' },
  y: { css: '--sample-y', unit: 'px' },
  turn: { css: '--sample-turn', unit: 'deg' },
  scale: { css: '--sample-scale', unit: '' },
  sx: { css: '--sample-sx', unit: '' },
  sy: { css: '--sample-sy', unit: '' },
  w: { css: 'width', unit: 'px' },
  h: { css: 'height', unit: 'px' },
  left: { css: 'left', unit: 'px' },
  top: { css: 'top', unit: 'px' },
  corner: { css: 'border-radius', unit: 'px' },
  fill: { css: 'background-color', unit: '' },
  ink: { css: 'color', unit: '' },
  line: { css: 'border-color', unit: '' },
};
export const TRANSFORM =
  'translate(var(--sample-x), var(--sample-y)) rotate(var(--sample-turn)) scale(calc(var(--sample-scale) * var(--sample-sx)), calc(var(--sample-scale) * var(--sample-sy)))';
const KINDS = { px: ['<length>', '0px'], deg: ['<angle>', '0deg'], '': ['<number>', '1'] } as const;
/** Only a property that the browser knows the kind of can move bit by bit. */
export const registerNumbers = (): void => {
  for (const { css, unit } of Object.values(STYLES)) {
    if (!css.startsWith('--')) continue;
    const [syntax, initialValue] = KINDS[unit as keyof typeof KINDS];
    CSS.registerProperty({ name: css, syntax, inherits: false, initialValue });
  }
};

/** The name that a style has in JavaScript. */
export const camel = (css: string): string =>
  css.startsWith('--') ? css : css.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
const styleOf = (prop: string): Style => {
  const style = STYLES[prop];
  if (!style) throw new Error(`the sample can't move "${prop}"`);
  return style;
};
/** '$ink' is a name in tokens.css. */
export const written = (prop: string, value: unknown): string =>
  typeof value === 'string' ? value.replace(/^\$(.+)$/, 'var(--$1)') : `${value}${styleOf(prop).unit}`;
export const textAt = ({ as = '#', digits = 0 }: Change, value: number): string =>
  as.replace('#', value.toFixed(digits));

const partOf = (el: string): HTMLElement => {
  const part = document.querySelector<HTMLElement>(`[data-own="${el}"]`);
  if (!part) throw new Error(`the sample drew no "${el}"`);
  return part;
};
const after = (wait: number, run: () => void): void => {
  if (wait <= 0) run();
  else setTimeout(run, wait);
};
const bezier = (curve: Curve): string => `cubic-bezier(${curve.join(', ')})`;

// The first way: CSS transitions.
const moving = new WeakMap<HTMLElement, Map<string, string>>();
const transition = (change: Change, curve: Curve): void => {
  const part = partOf(change.el);
  const { css } = styleOf(change.prop);
  const all = moving.get(part) ?? new Map<string, string>();
  moving.set(part, all);
  const write = (): void => {
    part.style.transition = [...all.values()].join(', ');
  };
  all.delete(css);
  write();
  part.style.setProperty(css, written(change.prop, change.from));
  // Reading it makes the browser take note of where the way begins.
  getComputedStyle(part).getPropertyValue(css);
  all.set(css, `${css} ${change.for}ms ${bezier(curve)}`);
  write();
  part.style.setProperty(css, written(change.prop, change.to));
};

// The second way: Web Animations, which is also what Motion uses.
const animate = (change: Change, curve: Curve): void => {
  const { prop, from, to, wait, isFirst } = change;
  partOf(change.el).animate(
    { [camel(styleOf(prop).css)]: [written(prop, from), written(prop, to)] },
    { duration: change.for, delay: wait, easing: bezier(curve), fill: isFirst ? 'both' : 'forwards' },
  );
};

// The third way: a frame at a time.
const along = ([x1 = 0, y1 = 0, x2 = 1, y2 = 1]: Curve, share: number): number => {
  if (share <= 0 || share >= 1) return Math.min(1, Math.max(0, share));
  const at = (a: number, b: number, t: number): number => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let [low, high] = [0, 1];
  for (let i = 0; i < 30; i += 1) {
    const middle = (low + high) / 2;
    if (at(x1, x2, middle) < share) low = middle;
    else high = middle;
  }
  return at(y1, y2, low);
};
const colorOf = (css: string): number[] => {
  const probe = document.createElement('i');
  probe.style.color = css;
  document.body.append(probe);
  const numbers = getComputedStyle(probe).color.match(/[\d.]+/g) ?? [];
  probe.remove();
  return numbers.slice(0, 3).map(Number);
};
type Frame = (share: number) => void;
const frameOf = (change: Change): Frame => {
  const { el, prop, from, to } = change;
  const part = partOf(el);
  const between = (a: number, b: number, share: number): number => a + (b - a) * share;
  if (prop === 'text')
    return (share) => {
      part.textContent = textAt(change, between(Number(from), Number(to), share));
    };
  const { css, unit } = styleOf(prop);
  if (typeof from === 'number')
    return (share) => part.style.setProperty(css, `${between(from, Number(to), share)}${unit}`);
  const [one, two] = [colorOf(written(prop, from)), colorOf(written(prop, to))];
  return (share) => part.style.setProperty(css, `rgb(${one.map((v, i) => between(v, two[i] ?? 0, share)).join(', ')})`);
};
/** Nothing before its time, and the whole way after it. */
const shareAt = (change: Change, curve: Curve, ms: number): number | undefined => {
  const gone = ms - change.wait;
  if (gone < 0) return undefined;
  return change.for ? along(curve, gone / change.for) : 1;
};
const frames = (changes: Change[], curveOf: (change: Change) => Curve): void => {
  const began = performance.now();
  const end = Math.max(0, ...changes.map((change) => change.wait + change.for));
  const all = changes.map((change) => ({ change, curve: curveOf(change), draw: frameOf(change) }));
  const step = (now: number): void => {
    const ms = now - began;
    for (const { change, curve, draw } of all) {
      const share = shareAt(change, curve, ms);
      if (share !== undefined) draw(share);
    }
    if (ms < end) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

/** Starts everything. A text has no transition, so it always goes frame by frame. Something that comes has to be there before it can move. */
export const begin = (changes: Change[], way: Way, curves: Record<string, Curve>): void => {
  const curveOf = ({ ease }: Change): Curve => {
    const curve = curves[ease];
    if (!curve) throw new Error(`motion.json has no curve "${ease}"`);
    return curve;
  };
  for (const { el, to, wait } of changes.filter((change) => change.prop === 'show'))
    after(wait, () => {
      partOf(el).style.display = to ? 'flex' : 'none';
    });
  const rest = changes.filter((change) => change.prop !== 'show');
  const byFrame = rest.filter((change) => way === 'frames' || change.prop === 'text');
  if (byFrame.length) frames(byFrame, curveOf);
  for (const change of rest.filter((one) => !byFrame.includes(one))) {
    if (way === 'animations') animate(change, curveOf(change));
    else after(change.wait, () => transition(change, curveOf(change)));
  }
};
