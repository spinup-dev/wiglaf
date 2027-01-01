// A11-4: every text pair keeps 4.5 to 1, large text 3 to 1. Worked out from the tokens: each color of words on each ground it may stand on.
// already true: the colors are in design/tokens.json since before this test.
import { describe, expect, it } from 'vitest';
import { themes } from '../../../packages/tokens/generated.ts';

type Theme = keyof typeof themes;
const THEMES = ['dark', 'light'] as const;
const HUES = ['coral', 'sky', 'mint', 'amber', 'pink', 'violet'];
const GROUNDS = ['background', 'page', 'pane', 'panel', 'composer', 'bubble', 'fill', 'fill-strong', 'paper'];
/** [words, grounds]. Small words everywhere, so each pair has to reach 4.5. */
const PAIRS: [string, string[]][] = [
  ['ink', [...GROUNDS, 'chosen', 'approval', 'raised', 'here', 'fill-hover']],
  ['ink-soft', GROUNDS],
  ['ink-quiet', GROUNDS],
  ['on-ink', ['ink']],
  ['bad', ['pane', 'panel', 'bad-fill']],
  ['on-coral', ['coral', 'coral-light']],
  ...HUES.map((hue): [string, string[]] => ['on-hue', [hue]]),
  ...HUES.map((hue): [string, string[]] => [`${hue}-text`, ['pane', 'panel', `${hue}-wash`, `${hue}-tint`]]),
  ['terminal-ink', ['terminal', 'terminal-panel']],
  ['terminal-quiet', ['terminal', 'terminal-panel']],
  ['terminal-good', ['terminal', 'terminal-panel']],
  ...[1, 2, 3, 4, 5].map((n): [string, string[]] => ['white', [`person-${n}`]]),
];
const colorOf = (name: string, theme: Theme): string => {
  const color = (themes[theme] as Record<string, string>)[name];
  if (!color) throw new Error(`There is no color ${name} in ${theme}`);
  return color;
};
const lightOf = (hex: string): number => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5]
    .map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
const contrast = (one: string, two: string): number => {
  const [dark = 0, bright = 0] = [lightOf(one), lightOf(two)].sort((a, b) => a - b);
  return (bright + 0.05) / (dark + 0.05);
};
const tooFaint = (words: string, ground: string, theme: Theme): string[] => {
  const ratio = contrast(colorOf(words, theme), colorOf(ground, theme));
  return ratio >= 4.5 ? [] : [`${words} on ${ground}, ${theme}: ${ratio.toFixed(2)} to 1`];
};

describe('A11-4', () => {
  it.each(PAIRS)('%s on %j', (words, grounds) => {
    expect(THEMES.flatMap((theme) => grounds.flatMap((ground) => tooFaint(words, ground, theme)))).toEqual([]);
  });
  it('finds a pair that is too faint', () => {
    expect(tooFaint('line', 'pane', 'dark')).toHaveLength(1);
    expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });
});
