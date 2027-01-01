// SHP-6: every door has its type before anyone builds behind it.
//
// Each folder that services.ts names has a front door with its create function. It can be made with an empty argument, and then each thing behind it
// gives back { ok: false, error: { code: 'INTERNAL', detail: 'not built: K05' } }, or throws those words where there is no Result.
// When the owner has built it, only the function and its type are asked for here. The owner's own tests say the rest.
import { describe, expect, it } from 'vitest';
import { compile, doorOf, openDoor, PROTOCOL } from './built.ts';
import { DOORS, type Door, isOwnersNow, type Says } from './doors.ts';

const nameOf = ({ folder, makes }: Door): string => `${folder} ${makes}`;
type Make = (needs: object) => unknown;
const makerOf = async ({ folder, makes }: Door): Promise<Make> => {
  const found = (await openDoor(folder))[makes];
  if (typeof found !== 'function') throw new Error(`not built: F02. The door of ${folder} gives no ${makes}`);
  return found as Make;
};

/** Takes the first piece of something that comes in pieces, since such a thing may only speak up when it's asked for one. */
const firstOf = async (answer: unknown): Promise<unknown> => {
  const pieces = answer as Partial<AsyncIterable<unknown>> | null | undefined;
  const isStream = typeof pieces === 'object' && typeof pieces?.[Symbol.asyncIterator] === 'function';
  return isStream ? pieces?.[Symbol.asyncIterator]?.().next() : answer;
};
const askFor = async (made: Record<string, unknown>, name: string): Promise<unknown> => {
  const method = made[name];
  if (typeof method !== 'function') return `${name} isn't there`;
  try {
    return await firstOf(await Reflect.apply(method, made, []));
  } catch (thrown) {
    return { thrown: thrown instanceof Error ? thrown.message : thrown };
  }
};
const expected = (says: Says, owner: string): unknown =>
  says === 'result'
    ? { ok: false, error: { code: 'INTERNAL', detail: `not built: ${owner}` } }
    : { thrown: `not built: ${owner}` };

const expectNotBuilt = async (made: Record<string, unknown>, { answers, owner }: Door): Promise<void> => {
  const names = Object.keys(answers);
  const wanted = names.map((name) => [
    name,
    answers[name] === 'there' ? true : expected(answers[name] ?? 'there', owner),
  ]);
  const found = [];
  for (const name of names)
    found.push([name, answers[name] === 'there' ? made[name] !== undefined : await askFor(made, name)]);
  expect(Object.fromEntries(found)).toEqual(Object.fromEntries(wanted));
};

const typesOf = (doors: readonly Door[]): Record<string, string[]> => {
  const shapes = doorOf(PROTOCOL);
  const files = doors.map((door, i) => [
    `door${i}`,
    `import type { BrowserDriver, Doors, SandboxDriver } from '${shapes}';
import { ${door.makes} } from '${doorOf(door.folder)}';
declare const made: ReturnType<typeof ${door.makes}>;
export const door: ${door.type} = made;
export type Used = [BrowserDriver, Doors, SandboxDriver];
`,
  ]);
  return compile(Object.fromEntries(files) as Record<string, string>);
};

describe('SHP-6', () => {
  it('has the whole type of each door', () => {
    const said = typesOf(DOORS);
    expect(
      DOORS.flatMap((door, i) => (said[`door${i}`] ?? ['not looked at']).map((line) => [nameOf(door), line])),
    ).toEqual([]);
  });
  it('would notice a door of another type', () => {
    const access = DOORS.find((door) => door.makes === 'createAccess');
    const said = typesOf(access ? [{ ...access, type: "Doors['vault']" }] : []);
    expect(said.door0).toHaveLength(1);
    expect(said.door0?.[0]).toContain('error TS2');
  });
  it('looks at every door of services.ts', () => {
    // 41 doors, of which connectors and adapters have several folders each, and then the six drivers.
    expect(new Set(DOORS.map(nameOf)).size).toBe(DOORS.length);
    expect(DOORS.length).toBeGreaterThanOrEqual(50);
  });

  it.each(DOORS.map((door) => [nameOf(door), door] as const))('%s', async (_, door) => {
    const make = await makerOf(door);
    if (isOwnersNow(door.owner)) return;
    const made = make({});
    const all = (door.isList ? made : [made]) as Record<string, unknown>[];
    expect(all.length).toBeGreaterThan(0);
    for (const one of all) await expectNotBuilt(one, door);
  });
});
