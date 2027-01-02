import { expect, it } from 'vitest';
import type { UserId, WorkspaceId } from '../../protocol/src/index.ts';
import {
  isForeign,
  isOf,
  isOn,
  isOut,
  isRead,
  outName,
  PERSON,
  readKept,
  readMessage,
  readName,
  readPerson,
} from './kept.ts';
import { isIn, NOBODY, NOWHERE, openingOf, readMe } from './person.ts';

const ws = (id: string) => ({ id: id as WorkspaceId, name: id, type: 'team', role: 'owner' }) as const;
const MEERA = { ...NOBODY, id: 'me/era' as UserId, name: 'Meera', workspaces: [ws('a'), ws('b')] };
const shelf = { user: MEERA.id, ws: ws('a').id };
const message = { type: 'send_turn', text: 'hello', idempotencyKey: 'key-1' } as const;

it('gives each row a name that says whose it is, where, and in which order', () => {
  const read = readName(shelf, '["tasks.list",{}]');
  const out = [9, 10, 1_800_000_000_000].map((n) => outName(shelf, { n, key: 'k' }));
  expect([...out].sort()).toEqual(out);
  expect([isRead(shelf, read), isOut(shelf, read), isOn(shelf, read)]).toEqual([true, false, true]);
  for (const name of out)
    expect([isRead(shelf, name), isOut(shelf, name), isOn(shelf, name)]).toEqual([false, true, true]);
  for (const other of [
    { ...shelf, ws: ws('b').id },
    { ...shelf, user: 'me' as UserId },
  ])
    expect(isOn(other, read)).toBe(false);
});

it('knows what is not this person’s', () => {
  const mine = readName(shelf, 'q/with/slashes');
  expect(isForeign(mine, MEERA)).toBe(false);
  expect(isForeign(PERSON, MEERA)).toBe(false);
  expect(isForeign(mine, { ...MEERA, id: 'kabir' as UserId })).toBe(true);
  expect(isForeign(mine, { ...MEERA, workspaces: [ws('b')] })).toBe(true);
  expect(isForeign('something', MEERA)).toBe(true);
  expect([isOf(mine, MEERA.id), isOf(mine, 'kabir' as UserId), isOf(PERSON, MEERA.id)]).toEqual([true, false, false]);
});

it('reads a row back, and nothing from a broken one', () => {
  expect(readPerson(JSON.stringify({ me: MEERA, ws: 'a' }))).toEqual({ me: MEERA, ws: 'a' });
  for (const text of [null, '', '{', '{"me":{},"ws":"a"}', JSON.stringify({ me: MEERA })])
    expect(readPerson(text)).toBeNull();
  expect(readKept('{"value":[1],"at":3}')).toEqual({ value: [1], at: 3 });
  for (const text of [null, '{"value":1}']) expect(readKept(text)).toBeNull();
  const row = {
    n: 1,
    message,
    pressedAt: 2,
    sentAt: 3,
    on: ['room', 'a', 'r'],
    refused: { code: 'NOT_ALLOWED', cap: 'task' },
  };
  expect(readMessage(JSON.stringify(row))).toEqual(row);
  for (const text of [null, '{}', JSON.stringify({ n: 1, message: { type: 'resume', lastSeq: 1 }, pressedAt: 2 })])
    expect(readMessage(text)).toBeNull();
});

it('reads who is signed in, and opens where they were last', () => {
  expect(readMe({ ...MEERA, language: 'of tomorrow', more: 1 })).toEqual({ ...MEERA, language: 'en' });
  for (const body of ['<html>', null, { ...MEERA, id: '' }, { ...MEERA, workspaces: [{ ...ws('a'), role: 'king' }] }])
    expect(readMe(body)).toBeNull();
  expect([isIn(MEERA, ws('b').id), isIn(MEERA, NOWHERE)]).toEqual([true, false]);
  expect(openingOf(MEERA, ws('b').id)).toBe('b');
  expect(openingOf(MEERA, ws('gone').id)).toBe('a');
  expect(openingOf(MEERA, undefined)).toBe('a');
  expect(openingOf(NOBODY, undefined)).toBeUndefined();
  expect(NOBODY).toEqual({ id: '', name: '', email: '', language: 'en', workspaces: [], mustAgree: [] });
});
