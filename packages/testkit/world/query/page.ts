// Shared shapes for read-command answers: the protocol Page envelope and Ref lookup in the item map.
import type { Page, Ref } from '../../../../protocol/src/index.ts';
import type { LanternWorld } from '../types.ts';

export type Args = Record<string, unknown>;
export type Handler = (world: LanternWorld, args: Args) => unknown;

export const page = <T>(rows: readonly T[]): Page<T> => ({ rows: [...rows] });

export const argString = (args: Args, key: string): string => (typeof args[key] === 'string' ? (args[key] as string) : '');

/** Finds the Ref the registry gave a built object, falling back to a syntactically valid fixture Ref. */
export const refOf = (world: LanternWorld, value: unknown, fallback: string): Ref => {
  for (const [ref, item] of Object.entries(world.items)) {
    if (item === value) return ref as Ref;
  }
  return fallback as Ref;
};

export const includesWords = (text: string, words: string): boolean => {
  const needles = words.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = text.toLowerCase();
  return needles.every((w) => hay.includes(w));
};
