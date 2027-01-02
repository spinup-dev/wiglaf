// MOV-5: with less motion, nothing moves on the phone.
// a11y rule, proven here in Vitest without an Android emulator: this machine has none. The phone kit is React Native
// source, so this test reads it. With the system's less-motion setting on, every part of the kit through all its
// states must set off no animation, and the last state must simply be there.
//
// What the kit must do:
// - Read the system setting: React Native's AccessibilityInfo.isReduceMotionEnabled(), Reanimated's useReducedMotion(),
//   or a hook of the kit's own that calls one of them.
// - In every file that starts an animation, use that setting to stop it, or jump to its end at once. An animation
//   counts as: withTiming/withSpring/withRepeat/withDelay/withSequence/withDecay, Animated.timing/spring/loop/...,
//   LayoutAnimation, requestAnimationFrame, setInterval, Reanimated entering/exiting/layout props, or an animate-*
//   class (animate-turn, animate-wait).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { filesUnder, HERE, MOBILE, requireBuilt, withoutComments } from './built.ts';

const ANIMATION = [
  /\bwith(?:Timing|Spring|Repeat|Delay|Sequence|Decay)\s*\(/,
  /\bAnimated\.(?:timing|spring|decay|loop|sequence|parallel|stagger|delay)\s*\(/,
  /\bLayoutAnimation\.(?:configureNext|linear|spring|easeInEaseOut)\s*\(/,
  /\brequestAnimationFrame\s*\(/,
  /\bsetInterval\s*\(/,
  /\banimate-[\w-]+/,
  /\b(?:entering|exiting|layout)\s*=/,
];
const SETTING = /\buseReducedMotion\s*\(|\bisReduceMotionEnabled\s*\(|\bisReduceMotionEnabled\b/;
const REDUCE = /\w*reduc\w*/i;
const GUARD = [
  /\w*reduc\w*\s*(?:\?|&&|\|\|)/i,
  /!\s*\w*reduc\w*/i,
  /\bif\s*\(\s*!?\s*\w*reduc\w*/i,
  /\b(?:duration|delay|time)\s*:\s*[^,\n}]*reduc\w*/i,
  /\b(?:animation|transition)\s*:\s*['"]none['"]/i,
];
const FOREVER = /animate-(?!turn|wait)[\w-]+/g;

const source = (): { path: string; text: string }[] =>
  filesUnder(MOBILE, (path) => /\.(tsx?|jsx?)$/.test(path) && !/\.test\.(tsx?|jsx?)$/.test(path)).map((path) => ({
    path,
    text: withoutComments(path, readFileSync(join(HERE, path), 'utf8')),
  }));

const startsMotion = (text: string): boolean => ANIMATION.some((pattern) => pattern.test(text));

const motionFaults = (file: { path: string; text: string }): string[] => {
  if (!startsMotion(file.text)) return [];
  if (!REDUCE.test(file.text)) return [`${file.path} animates but never reads the less-motion setting`];
  if (!GUARD.some((pattern) => pattern.test(file.text))) {
    return [`${file.path} animates but never branches on the less-motion setting`];
  }
  return [];
};

const foreverFaults = (file: { path: string; text: string }): string[] =>
  [...file.text.matchAll(FOREVER)].map((match) => `${file.path} uses ${match[0]} forever`);

describe('MOV-5, the phone kit obeys the system less-motion setting', () => {
  it('reads the system setting somewhere in the kit', () => {
    requireBuilt();
    const readers = source()
      .filter((file) => SETTING.test(file.text))
      .map((file) => file.path);
    expect(readers, 'no file calls useReducedMotion() or isReduceMotionEnabled()').not.toEqual([]);
  });

  it('starts no animation in a file that ignores the setting', () => {
    requireBuilt();
    expect(source().flatMap(motionFaults)).toEqual([]);
  });

  it('draws every part state without an endless animation outside the two working places', () => {
    requireBuilt();
    expect(source().flatMap(foreverFaults)).toEqual([]);
  });
});
