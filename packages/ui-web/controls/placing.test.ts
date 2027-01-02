import { describe, expect, it } from 'vitest';
import { EDGE, standAt } from './placing.ts';

const ROOM = { width: 400, height: 600 };
/** A button of 36 high, and a place of 200 wide 6 px below it. */
const openerAt = (top: number) => ({ top, bottom: top + 36 });
const belowIt = (top: number, left = 100) => ({ left, width: 200, top: top + 42, bottom: top + 42 });
const aboveIt = (top: number) => ({ left: 100, width: 200, top: top - 6, bottom: top - 6 });

describe('where a small window stands', () => {
  it('stands at its place when it has room', () => {
    const stands = standAt(belowIt(100), openerAt(100), { width: 200, height: 190 }, ROOM);
    expect(stands).toMatchObject({ left: 100, top: 142, isUp: false });
  });

  it('goes over what opened it, with the same gap, when there is no room below', () => {
    const stands = standAt(belowIt(500), openerAt(500), { width: 200, height: 190 }, ROOM);
    expect(stands).toMatchObject({ top: 500 - 6 - 190, isUp: true });
  });

  it('stays on the side with more room when neither has enough, and says how high it may be', () => {
    const own = { width: 200, height: 900 };
    expect(standAt(belowIt(100), openerAt(100), own, ROOM)).toMatchObject({ isUp: false, top: 142, most: 450 });
    expect(standAt(belowIt(400), openerAt(400), own, ROOM)).toMatchObject({ isUp: true, top: EDGE, most: 386 });
  });

  it('opens upwards when it is written so, and down when there is no room above', () => {
    const own = { width: 200, height: 190 };
    expect(standAt(aboveIt(400), openerAt(400), own, ROOM)).toMatchObject({ isUp: true, top: 204 });
    expect(standAt(aboveIt(50), openerAt(50), own, ROOM)).toMatchObject({ isUp: false, top: 92 });
  });

  it('stands over the middle of a narrow place, and stays in the window at both ends', () => {
    const own = { width: 180, height: 26 };
    const sign = (left: number) => standAt({ ...belowIt(20, left), width: 36 }, openerAt(20), own, ROOM).left;
    expect(sign(200)).toBe(128);
    expect(sign(360)).toBe(ROOM.width - EDGE - own.width);
    expect(sign(0)).toBe(EDGE);
  });

  it('begins at the start when it is wider than the window', () => {
    expect(standAt(belowIt(20), openerAt(20), { width: 500, height: 26 }, ROOM).left).toBe(EDGE);
  });
});
