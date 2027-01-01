// I18-8 where Hindi stands inside something else. :lang(hi) only changes the variables that a text class reads. So it works when the class and
// the language are on one element, or the language is further out. A Hindi name inside an English title has no class of its own:
//   <h1 class="text-h1 leading-110">Task <span lang="hi">दिवाली का ऑर्डर</span></h1>
// It inherits the finished -0.896 px and 1.1 of the title, and is pulled together. I18-9 asks for just this kind of marking.
import * as tokens from '@app/tokens';
import { describe, expect, it } from 'vitest';
import { textOf } from './made.ts';

/** What the rules for Hindi set themselves, apart from variables. */
const setForHindi = (css: string): string =>
  [...css.matchAll(/([^{}]*:lang\([^{}]*)\{([^{}]*)\}/g)]
    .map(([, , body = '']) => body.replace(/--[\w-]+:[^;]*;/g, ''))
    .join(' ');

describe('Hindi', () => {
  it('inside an English title is not pulled together', () => {
    expect(setForHindi(textOf('packages/tokens/web.css'))).toMatch(/letter-spacing:/);
  });
  it('inside an English text has lines that are high enough', () => {
    expect(setForHindi(textOf('packages/tokens/web.css'))).toMatch(/line-height:/);
  });
  // The phone knows no :lang(). PhoneHindi and PhoneTasksHindi are drawn with no tight letters, and text-h1 of phone.css has -0.032em.
  it('has its own spacing and height on the phone too, from the tokens', () => {
    const names = [...Object.keys(tokens), ...Object.keys(tokens.sizes)].join(' ');
    expect(`${textOf('packages/tokens/phone.css')} ${names}`).toMatch(/hindi|indic|devanagari|lang/i);
  });
});
