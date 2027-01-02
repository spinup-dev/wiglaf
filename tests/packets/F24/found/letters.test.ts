// The letters and the sides of the phone parts, read from their code: what can't be seen in a browser, because there a
// box takes the letters of the page around it. A phone gives a text only what the text itself names.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const HOME = join(import.meta.dirname, '../../../../packages/ui-mobile/controls');
const code = readdirSync(HOME)
  .filter((name) => /\.tsx?$/.test(name) && !/^drawn|\.test\./.test(name))
  .map((name) => ({ name, lines: readFileSync(join(HOME, name), 'utf8').split('\n') }));
const places = (what: RegExp): string[] =>
  code.flatMap(({ name, lines }) =>
    lines.flatMap((line, i) => (what.test(line) ? [`${name}:${i + 1} ${line.trim()}`] : [])),
  );

describe('the letters of the phone parts', () => {
  // SPEC.md 14.1: Geist, and Noto Sans for Hindi. VIS-2: the font comes from the tokens.
  it('name the font of the tokens, or the phone takes its own', () => {
    expect(places(/fontFamily|\bfont-(?:sans|indic)\b/)).not.toEqual([]);
  });
  // I18-8, and packages/tokens/README.md: "there the kit's text takes sizes.indic".
  it('give Hindi the line height of sizes.indic, so that its signs above and below are not cut', () => {
    expect(places(/\bindic\b/i)).not.toEqual([]);
  });
});

// I18-10: only start and end in styles.
it('no phone part is tied to left or right', () => {
  const tied = /(?:^|[\s{,])(?:left|right|(?:margin|padding|border)(?:Left|Right)\w*)\s*:(?!\s*(?:0|M\.none)\b)/;
  expect(places(tied)).toEqual([]);
});
