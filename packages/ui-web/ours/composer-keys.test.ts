import { describe, expect, it } from 'vitest';
import { isSend } from './composer-keys.ts';

const enter = { key: 'Enter', shiftKey: false, keyCode: 13, nativeEvent: { isComposing: false } };

describe('the keys of the box you write in', () => {
  it('sends with Enter, and with nothing else', () => {
    expect(isSend(enter)).toBe(true);
    expect(isSend({ ...enter, key: 'a', keyCode: 65 })).toBe(false);
  });

  it('begins a new line with Shift and Enter', () => {
    expect(isSend({ ...enter, shiftKey: true })).toBe(false);
  });

  it('sends nothing while an input method puts a word together', () => {
    expect(isSend({ ...enter, nativeEvent: { isComposing: true } })).toBe(false);
  });

  it('sends nothing for the Enter with which Safari ends that word', () => {
    expect(isSend({ ...enter, keyCode: 229 })).toBe(false);
  });
});
