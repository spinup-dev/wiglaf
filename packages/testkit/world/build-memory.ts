// Memory items and the activity log, from story.memory and story.activity.
import type { LogLine, MemoryItem, Millis } from '../../../protocol/src/index.ts';
import { arr, obj, section, str } from './story.ts';
import { parseStoryTime, tueAt } from './time.ts';
import { helperIdOf } from './build-people.ts';
import type { Registry } from './registry.ts';

const memoryTime = (on: string): Millis => {
  if (/^\d{4}-\d{2}-\d{2}T/.test(on)) return parseStoryTime(on);
  if (/^\d{4}-\d{2}-\d{2}$/.test(on)) return parseStoryTime(on);
  return tueAt('08:00');
};

const oneMemory = (row: unknown, i: number, scout: boolean, reg: Registry): MemoryItem => {
  const m = obj(row);
  const id = `memory_${String(i + 1).padStart(2, '0')}`;
  const on = str(m.on, '2027-01-05');
  const said = str(m.from).toLowerCase().includes('you said');
  const source = said ? ('you_said_it' as const) : reg.ref('memory', 'source', id);
  return {
    id: id as MemoryItem['id'],
    scope: scout ? 'helper' : 'workspace',
    ...(scout ? { helperId: helperIdOf('Scout') as MemoryItem['helperId'] } : {}),
    topic: str(m.from, 'Lantern Events'),
    content: str(m.text),
    isGuess: m.guess === true,
    source,
    privacy: 'private_no_train',
    createdAt: memoryTime(on),
    updatedAt: memoryTime(on),
  };
};

export const buildMemory = (reg: Registry): MemoryItem[] => {
  const memory = obj(section('memory'));
  const own = arr(memory.items).map((row, i) => oneMemory(row, i, false, reg));
  const scout = arr(memory.scout).map((row, i) => oneMemory(row, own.length + i, true, reg));
  return [...own, ...scout];
};

const activityTime = (label: string): Millis => {
  if (/^\d{2}:\d{2}$/.test(label)) return tueAt(label);
  if (label === 'Yesterday') return parseStoryTime('2027-01-04T12:00:00+05:30');
  if (label === 'Friday') return parseStoryTime('2027-01-01T12:00:00+05:30');
  if (/December/.test(label)) return parseStoryTime('2026-12-30T12:00:00+05:30');
  return tueAt('09:00');
};

const activityKind = (text: string): LogLine['kind'] => {
  if (/refused/.test(text)) return 'refused';
  if (/signed in|connected/.test(text)) return 'signed_in';
  if (/yes|said yes|approved/.test(text)) return 'allowed';
  if (/changed|invited|turned on/.test(text)) return 'changed';
  return 'sent';
};

export const buildActivity = (reg: Registry): LogLine[] =>
  arr(section('activity')).map((row, i) => {
    const [what = '', sub = '', when = '09:00'] = row as string[];
    const line: LogLine = {
      seq: i + 1,
      at: activityTime(when),
      what: what,
      why: sub,
      kind: activityKind(what),
      by: { type: what.startsWith('You') ? 'person' : 'agent', id: what.startsWith('You') ? 'user_meera' : 'agent_main' },
    };
    reg.ref('activity', 'line', `activity_${i + 1}`, line);
    return line;
  });
