// Rules that hold for every page, drawn or built: one yes, corners from the scale, room for longer words. Each gives its faults.
import type { Page } from '@playwright/test';
import { corners as scale } from './drawings.ts';

/** APV-5: the website and the pages before you're in have a coral button to begin with, which is no yes. */
const NOT_IN_THE_APP = new Set(['Landing', 'SignIn', 'SignUp', 'Invited', 'Welcome']);
export const coralFaults = async (page: Page, screen: string): Promise<string[]> => {
  const count = await page.locator('[data-part="yes"]:visible').count();
  return count > 1 && !NOT_IN_THE_APP.has(screen)
    ? [`${count} coral buttons are on ${screen}. At most one may be`]
    : [];
};

/** VIS-7. Round ends and circles aren't corners. Half a pixel is how a browser rounds. */
export const cornerFaults = async (page: Page): Promise<string[]> => {
  const boxes = await page.evaluate(() => window.measure.corners());
  const isOnScale = (corner: number) => scale.some((c) => Math.abs(c - corner) < 0.6);
  return boxes
    .filter((box) => !box.isRound)
    .flatMap(({ name, own, outer }) => {
      const odd = own.find((corner) => !isOnScale(corner));
      const most = outer && !outer.isRound ? Math.max(...outer.corners) : Number.POSITIVE_INFINITY;
      if (odd !== undefined) return [`${name} has a corner of ${odd} px, which isn't on the scale`];
      return Math.max(...own) > most + 0.6
        ? [`${name} has a corner of ${Math.max(...own)} px, in a box with one of ${most}`]
        : [];
    });
};

/** I18-6: as it would be in a language whose words are 40% longer and have tall letters. It changes the page, so it comes last. */
export const longWordFaults = async (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const before = new Set([...window.measure.cutWords(), ...window.measure.wordsOnWords()]);
    window.measure.stretch();
    return [...window.measure.cutWords(), ...window.measure.wordsOnWords()].filter((fault) => !before.has(fault));
  });
