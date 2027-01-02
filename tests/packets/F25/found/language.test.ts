// Hindi, right to left, and large text on the phone (I18-8, I18-10, VIS-5).
import { sizes } from '@app/tokens';
import { expect, it } from 'vitest';
import { classesOf, nameOf, styleOf } from './read.ts';
import { contentHeight, heightOf, lineOf } from './room.ts';
import { type Host, Stage } from './stage.ts';
import { everyState } from './states.ts';

const HINDI = /[\u0900-\u097F]/;

it('gives Hindi the room its letters need', async () => {
  const reader = { language: 'hi', timeZone: 'Asia/Kolkata' };
  const stage = await Stage.with();
  const seen = [
    ...stage.show('tabs.tsx', 'Tabs', { here: '/today', reader }).hosts,
    ...stage.show('bar.tsx', 'Bar', { title: 'मार्च लॉन्च का बजट', sub: 'सुबह 9:08 पर सहेजा गया', reader }).hosts,
  ].filter((host) => host.type === 'Text' && HINDI.test(String(host.kids[0])));
  expect(seen).toHaveLength(5);
  const tight = seen.filter((host) => lineOf(host).leading < sizes.indic.lineHeight || lineOf(host).spacing < 0);
  expect(tight.map((host) => `${host.kids[0]}: ${JSON.stringify(lineOf(host))}`)).toEqual([]);
});

it('turns the way back around when the language goes right to left', async () => {
  const back = async (isRtl: boolean): Promise<string> => {
    const stage = (await Stage.with({ isRtl })).show('bar.tsx', 'Bar', { title: 'Library', onBack: () => undefined });
    const sign = stage.hosts.filter((host) => /^icon-/.test(String(host.props.testID)))[0] as Host;
    const around = [sign, sign.parent as Host];
    const turns = around.some((host) => classesOf(host).includes('rtl:-scale-x-100'));
    return turns ? `turned ${isRtl}` : JSON.stringify(around.map((host) => [host.props.testID, styleOf(host)]));
  };
  expect(await back(true)).not.toBe(await back(false));
});

it('has room for text at 200%', async () => {
  const scale = 2;
  // The drawing of a sheet on its way down is cut at 190 on purpose.
  const states = (await everyState({ fontScale: scale })).filter(({ state }) => state !== 'dragging');
  const low = states.flatMap(({ part, state, stage }) =>
    stage.hosts
      .filter((host) => heightOf(host, scale) < contentHeight(host, scale))
      .map(
        (host) =>
          `${part} ${state}: ${nameOf(host)} is ${heightOf(host)} high, and needs ${Math.ceil(contentHeight(host, scale))}`,
      ),
  );
  expect(low).toEqual([]);
});
