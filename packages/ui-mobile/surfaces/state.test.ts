import { describe, expect, it } from 'vitest';
import { NEAR_SHARE, percentOf, progressState, shareOf, spentState, stepBarFill, TABS, tabOf } from './state.ts';

describe('state, the numbers the parts share', () => {
  it('takes a share of a whole, kept between none and all', () => {
    expect(shareOf(1, 4)).toBe(0.25);
    expect(shareOf(3, 1)).toBe(1);
    expect(shareOf(-2, 5)).toBe(0);
    expect(shareOf(2, 0)).toBe(0);
    expect(shareOf(2, -1)).toBe(0);
  });

  it('writes a share as a whole percent', () => {
    expect(percentOf(0)).toBe('0%');
    expect(percentOf(0.424)).toBe('42%');
    expect(percentOf(1)).toBe('100%');
  });

  it('turns to near at 80% and to full or stopped at the end', () => {
    expect(NEAR_SHARE).toBe(0.8);
    expect(progressState(0.79)).toBe('rest');
    expect(progressState(0.8)).toBe('near');
    expect(progressState(0.99)).toBe('near');
    expect(progressState(1)).toBe('full');
    expect(progressState(1.4)).toBe('full');
    expect(spentState(0.79)).toBe('rest');
    expect(spentState(0.8)).toBe('near');
    expect(spentState(1)).toBe('stopped');
  });

  it('lets the caller name the state, as a drawing does', () => {
    expect(progressState(0.1, 'full')).toBe('full');
    expect(spentState(2, 'rest')).toBe('rest');
  });

  it('reads a tab from an address, and falls back to Today', () => {
    expect(TABS).toEqual(['today', 'tasks', 'library']);
    expect(tabOf('/tasks')).toBe('tasks');
    expect(tabOf('/library/')).toBe('library');
    expect(tabOf('/today')).toBe('today');
    expect(tabOf('/')).toBe('today');
    expect(tabOf('/settings')).toBe('today');
  });

  it('fills no more steps than there are, and at least one', () => {
    expect(stepBarFill(2, 4, 'working')).toEqual({ count: 4, filled: 2 });
    expect(stepBarFill(2, 0, 'working')).toEqual({ count: 1, filled: 1 });
    expect(stepBarFill(-3, 4, 'asOf')).toEqual({ count: 4, filled: 0 });
    expect(stepBarFill(9, 4, 'working')).toEqual({ count: 4, filled: 4 });
    expect(stepBarFill(1, 4, 'done')).toEqual({ count: 4, filled: 4 });
  });
});
