// KIT-1: the web and phone parts are the same set, with the same names, sizes and states.
// Contract: design/parts.json is the list. Each part has every state in it, on each side named in on.
// Where a part is only on one side, instead says what the other side has.
//
// The phone kit is packages/ui-mobile. Its front door must export every part that design/parts.json puts on the phone,
// and must not export a part that exists only on the web.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { filesUnder, HERE, MOBILE, namesOf, type Part, parts, radii, requireBuilt, withoutComments } from './built.ts';

const SIDES = ['web', 'phone'] as const;

const listFaults = (part: Part): string[] => {
  const faults: string[] = [];
  if (!part.name || !part.what) faults.push(`${part.name ?? '(no name)'} needs a name and what it is`);
  if (!part.on?.length || part.on.some((side) => !SIDES.includes(side as (typeof SIDES)[number]))) {
    faults.push(`${part.name} has a side that is not web or phone`);
  }
  if (new Set(part.on).size !== part.on.length) faults.push(`${part.name} names a side twice`);
  if (!part.states?.length || new Set(part.states).size !== part.states.length) {
    faults.push(`${part.name} has no states, or repeats one`);
  }
  return faults;
};

const sideFaults = (part: Part): string[] => {
  const both = part.on.includes('web') && part.on.includes('phone');
  if (!both && !part.instead) return [`${part.name} is on one side and says no instead`];
  if (both && part.instead) return [`${part.name} is on both sides and still says instead`];
  return [];
};

const builtFaults = (part: Part): string[] =>
  part.on.filter((side) => !part.builtBy?.[side]).map((side) => `${part.name} on ${side} names no builder`);

const pairFaults = (part: Part, name: string, value: number[]): string[] => {
  if (value.length !== 2) return [`${part.name} size ${name} is not [web, phone]`];
  return SIDES.flatMap((side, at) => {
    const size = value[at] ?? 0;
    if (part.on.includes(side) && size <= 0) return [`${part.name} is on ${side} but ${name} is ${size}`];
    if (!part.on.includes(side) && size !== 0) return [`${part.name} is off ${side} but ${name} is ${size}`];
    return [];
  });
};

const sizeFaults = (part: Part, corners: Set<string>): string[] => {
  const pairs = Object.entries(part.sizes ?? {}).flatMap(([name, value]) => {
    if (typeof value === 'string') {
      return corners.has(value) ? [] : [`${part.name} size ${name} is not a corner in tokens: ${value}`];
    }
    return pairFaults(part, name, value);
  });
  return pairs;
};

const shellFaults = (part: Part): string[] => [...listFaults(part), ...sideFaults(part), ...builtFaults(part)];

const allDrawings = (): string => {
  const drawings = filesUnder(MOBILE, (path) => /(^|\/)drawn\.tsx$/.test(path));
  expect(drawings.length).toBeGreaterThan(0);
  return drawings.map((path) => withoutComments(path, readFileSync(join(HERE, path), 'utf8'))).join('\n');
};

const stateFaults = (part: Part, text: string): string[] => [
  ...(new RegExp(`\\b${part.name}\\b`).test(text) ? [] : [`no drawn.tsx has ${part.name}`]),
  ...part.states
    .filter((state) => !new RegExp(`\\b${state}\\b`).test(text))
    .map((state) => `no drawn.tsx has ${part.name}'s state ${state}`),
];

describe('KIT-1, design/parts.json is one list for both sides', () => {
  it('names each part once, with states, sizes, corners and instead', () => {
    const all = parts();
    const corners = new Set(radii());
    const faults = all.flatMap((part) => [...shellFaults(part), ...sizeFaults(part, corners)]);
    const names = all.map((part) => part.name);
    const repeated = names.filter((name, at) => names.indexOf(name) !== at);
    expect([...faults, ...repeated.map((name) => `${name} is listed twice`)], JSON.stringify(faults)).toEqual([]);
    expect(all.length).toBeGreaterThan(20);
  });

  it('draws every part on each side it is on, in both themes', () => {
    const missing = parts().flatMap((part) =>
      part.on.flatMap((side) =>
        ['dark', 'light'].flatMap((theme) => {
          const path = `design/parts/${side}/${theme}/${part.name}.html`;
          return existsSync(join(HERE, path)) ? [] : [`${path} is missing for ${part.name}`];
        }),
      ),
    );
    expect(missing).toEqual([]);
  });
});

describe('KIT-1, the phone kit has the whole same set', () => {
  it('exports every phone part, and no part that is only on the web', () => {
    requireBuilt();
    const exported = new Set(namesOf(`${MOBILE}/index.ts`));
    const all = parts();
    const phone = all.filter((part) => part.on.includes('phone')).map((part) => part.name);
    const missing = phone.filter((name) => !exported.has(name));
    const extra = all
      .filter((part) => !part.on.includes('phone'))
      .map((part) => part.name)
      .filter((name) => exported.has(name));
    expect({ missing, extra }).toEqual({ missing: [], extra: [] });
  });

  it('draws every state of its own parts in a drawn.tsx', () => {
    requireBuilt();
    const own = parts().filter((part) => part.builtBy?.phone === 'F08');
    expect(own.map((part) => part.name)).toEqual(['Composer', 'Said', 'ApprovalFrame', 'LiveHead', 'LivePart']);
    const text = allDrawings();
    expect(own.flatMap((part) => stateFaults(part, text))).toEqual([]);
  });
});
