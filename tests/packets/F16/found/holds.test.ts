// What was tried on F16 and held. Each line of LOOK.md that names this file is one test here.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { LiveScreen, TaskId } from '../../../../packages/protocol/src/index.ts';
import { COMMANDS, schemas } from '../../../../packages/protocol/src/index.ts';
import { HERE, loadScreens, readRecorded } from '../built.ts';
import { ask, COLLEAGUES, SCREEN_TIMES, worldAt } from './ask.ts';

const HASH_OF_EACH_WORLD = `
  import { createHash } from 'node:crypto';
  import { makeLanternWorld } from './packages/testkit/world/index.ts';
  const hash = createHash('sha256');
  for (const time of ${JSON.stringify(SCREEN_TIMES)})
    for (const as of ['Meera', 'Dev', 'Lina', null])
      hash.update(JSON.stringify(makeLanternWorld({ as, at: Date.parse((time.length === 5 ? '2027-01-05T' + time : time) + ':00+05:30') })));
  console.log(hash.digest('hex'));`;
const hashIn = (TZ: string, LANG: string): string =>
  execFileSync(process.execPath, ['--input-type=module', '-e', HASH_OF_EACH_WORLD], {
    cwd: HERE,
    encoding: 'utf8',
    env: { ...process.env, TZ, LANG, LC_ALL: LANG },
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const objectsIn = (value: unknown, seen = new Set<unknown>()): Set<unknown> => {
  if (typeof value !== 'object' || value === null || seen.has(value)) return seen;
  seen.add(value);
  for (const held of Object.values(value)) objectsIn(held, seen);
  return seen;
};

describe('bytes', () => {
  it('are the same in five time zones and languages of the machine', () => {
    const here = hashIn('Asia/Kolkata', 'en_US.UTF-8');
    expect(here).toMatch(/^[0-9a-f]{64}\n$/);
    for (const [zone, language] of [
      ['America/New_York', 'hi_IN.UTF-8'],
      ['Pacific/Kiritimati', 'tr_TR.UTF-8'],
      ['Pacific/Chatham', 'ar_EG.UTF-8'],
      ['UTC', 'C'],
    ] as const)
      expect(hashIn(zone, language)).toBe(here);
  }, 60_000);

  it('two worlds share no object, whoever they’re for', () => {
    const first = objectsIn(worldAt('09:10', 'Meera'));
    for (const other of [worldAt('09:10', 'Meera'), worldAt('11:40', 'Dev')])
      expect([...objectsIn(other)].filter((one) => first.has(one))).toEqual([]);
  });
});

describe.each(COLLEAGUES)('what %s can’t reach', (as) => {
  it('is Meera’s mail, calendar, chat, memory, log and ideas, at any time of any screen', () => {
    for (const time of SCREEN_TIMES) {
      const hers = worldAt(time, 'Meera');
      const ids = [
        ...hers.mail.map(({ id }) => id),
        ...hers.calendar.map(({ ref }) => ref),
        ...hers.chat.map(({ id }) => id),
        ...hers.memory.map(({ id }) => id),
        ...hers.tasks.filter(({ helperId }) => !helperId).map(({ id }) => id),
        ...hers.approvals.flatMap(({ id, argsHash }) => [id, argsHash]),
      ];
      const texts = [
        ...hers.mail.map(({ line }) => line).filter(Boolean),
        ...hers.memory.map(({ content }) => content),
        ...hers.activity.map(({ what }) => String(what)),
      ];
      const { tasks, ...rest } = worldAt(time, as);
      // The id of a card inside a shared task is a fault of its own: whose-yes.test.ts.
      const all = JSON.stringify({ ...rest, tasks: tasks.map(({ approvalId: _, ...task }) => task) });
      expect(ids.filter((id) => all.includes(JSON.stringify(id)))).toEqual([]);
      expect(texts.filter((text) => all.includes(JSON.stringify(text).slice(1, -1)))).toEqual([]);
    }
  });

  it('looks the same as what isn’t there', () => {
    const world = worldAt('09:10', as);
    const said = (taskId: string): string => {
      try {
        ask(world, 'tasks.get', { taskId: taskId as TaskId });
        return 'found';
      } catch (error) {
        return String(error).replace(taskId, 'it');
      }
    };
    expect(said('task_badges')).toBe(said('task_nobody_has'));
    expect(said('task_badges')).not.toBe('found');
  });
});

describe('paging', () => {
  it('gives each row once, in order, and no cursor at the end', () => {
    const world = worldAt('09:10', 'Meera');
    const all = ask(world, 'tasks.list', {}).rows.map(({ id }) => id);
    const seen: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 9; page += 1) {
      const answer = ask(world, 'tasks.list', { limit: 2, ...(cursor ? { cursor } : {}) });
      seen.push(...answer.rows.map(({ id }) => id));
      cursor = answer.cursor;
      if (!cursor) break;
    }
    expect(cursor).toBeUndefined();
    expect(seen).toEqual(all);
  });
});

describe('the story in numbers', () => {
  it('is 9 open and 3 that need Meera at 9:10', () => {
    expect(ask(worldAt('09:10', 'Meera'), 'tasks.list', {}).counts).toEqual({ open: 9, needYou: 3 });
  });

  it('adds up to 64 sign-ups, $1.84 today, ₹2,40,000 unpaid and ₹5,00,000 at 14:15', () => {
    const world = worldAt('14:15', 'Meera');
    const sum = (table: string, field: string): number =>
      world.records
        .filter(({ id }) => id.startsWith(`record_${table}:`))
        .reduce((total, { values }) => total + Number(values[field]), 0);
    expect(sum('sign_ups_by_day', 'signUps') + 13).toBe(64);
    expect(sum('sign_ups_by_day', 'broken')).toBe(7);
    expect(sum('invoices', 'amount')).toBe(240_000);
    expect(sum('budget_split', 'amount')).toBe(500_000);
    expect(world.usage.days.at(-1)?.by.reduce((total, { usd }) => total + usd, 0)).toBeCloseTo(1.84, 2);
  });
});

describe('the recorded answers', () => {
  const refsIn = (value: unknown): string[] =>
    [...new Set(JSON.stringify(value).match(/item:\/\/[^"]+/g) ?? [])].filter((ref) => !ref.includes('fromRow'));

  it.each(loadScreens().filter(({ recorded }) => recorded))('$id points only at what is there', (screen) => {
    const recorded = readRecorded(screen.recorded ?? '') as LiveScreen;
    const world = worldAt(screen.at.slice(0, 16), screen.as);
    expect(recorded.madeAt).toBe(Date.parse(screen.at));
    expect(refsIn(recorded).filter((ref) => !(ref in world.items))).toEqual([]);
  });
});

describe('every command that the world answers', () => {
  it('is a read, and its answer passes its own schema for each person', async () => {
    const { ANSWERED } = await import(join(HERE, 'packages/testkit/world/query/index.ts'));
    const WITHOUT_INPUT = (ANSWERED as (keyof typeof COMMANDS)[]).filter(
      (id) => schemas.server.commands[id].input.safeParse({}).success,
    );
    expect(WITHOUT_INPUT.length).toBeGreaterThan(15);
    for (const as of ['Meera', ...COLLEAGUES])
      for (const time of SCREEN_TIMES)
        for (const id of WITHOUT_INPUT) {
          expect(COMMANDS[id].risk).toBe('read');
          const answer = ask(worldAt(time, as), id as 'today.get', {});
          expect(schemas.server.commands[id].output.safeParse(answer).error, `${id} ${as} ${time}`).toBeUndefined();
        }
  });
});
