// Fault in packages/testkit/world/make-world.ts (makeLists): whoever isn't Meera gets everything that isn't in makeOwn,
// so also nobody at all. design/screens.json makes the world for null (SignIn, SignUp, Invited) and for "a new person"
// (Welcome). Rules: SPEC.md 5.1 (only the four roles may do anything, and the first sign-in makes "a workspace of their
// own") and ACC-3 (someone without access can't tell that a thing exists). The people and the invitation aren't judged:
// the screen Invited draws them.
import { describe, expect, it } from 'vitest';
import { worldAt } from './ask.ts';

const OUTSIDE: readonly [who: string, as: string | null][] = [
  ['nobody signed in', null],
  ['a new person', 'a new person'],
  ['Kabir, who was invited and has not joined', 'Kabir'],
];

describe.each(OUTSIDE)('the workspace for %s', (_, as) => {
  it.each(['messages', 'records', 'files', 'tasks', 'runs', 'computers'] as const)('holds no %s of Lantern', (list) => {
    expect(worldAt('09:10', as)[list]).toHaveLength(0);
  });
});
