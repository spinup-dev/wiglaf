// What VoiceOver and TalkBack are given by the phone parts (A11-2, A11-5, MOV-10).
import { describe, expect, it } from 'vitest';
import { heard, textOf } from './read.ts';
import { type Host, Stage } from './stage.ts';

const show = async (file: string, part: string, props: Record<string, unknown>): Promise<Stage> =>
  (await Stage.with()).show(file, part, props);

describe.each([
  ['progress.tsx', 'Progress', { value: 42, of: 100, label: '42%' }],
  ['step-bar.tsx', 'StepBar', { done: 2, of: 4, hue: 'sky', label: '2 of 4 steps' }],
])('%s', (file, part, props) => {
  it('is one thing that VoiceOver can land on', async () => {
    const bar = (await show(file, part, props)).hosts.find((host) => host.props.accessibilityRole === 'progressbar');
    // On an iPhone isAccessibilityElement is this prop (RCTViewComponentView.mm). Without it the label is never read.
    expect((bar as Host).props.accessible).toBe(true);
  });
});

it.each([
  [150, 100],
  [-5, 100],
  [3, 0],
])('says a share within its own track for %d of %d', async (value, of) => {
  const stage = await show('progress.tsx', 'Progress', { value, of, label: 'Storage' });
  const said = stage.the('progress').props.accessibilityValue as { min: number; max: number; now: number };
  expect(said.max).toBeGreaterThan(said.min);
  expect(said.now).toBeGreaterThanOrEqual(said.min);
  expect(said.now).toBeLessThanOrEqual(said.max);
});

it('says that the line was lost, when the notice comes', async () => {
  const stage = await show('notice.tsx', 'Notice', { tone: 'waiting', text: 'You’re offline. This is from 9:04 AM' });
  const isLive = stage.hosts.some((host) =>
    ['polite', 'assertive'].includes(String(host.props.accessibilityLiveRegion)),
  );
  expect(isLive || stage.announced.length > 0, heard(stage.the('notice'))).toBe(true);
});

it('says on the tab that something in Tasks waits', async () => {
  const tab = async (unread: boolean): Promise<string> =>
    heard((await show('tabs.tsx', 'Tabs', { here: '/today', unread })).the('tab-tasks'));
  expect(await tab(true)).not.toBe(await tab(false));
});

it('says that a row is unread', async () => {
  const row = async (isUnread: boolean): Promise<string> =>
    heard((await show('row.tsx', 'Row', { title: 'Contract', isUnread, onPress: () => undefined })).the('row'));
  expect(await row(true)).not.toBe(await row(false));
});

it('says which step is done, and which is next', async () => {
  const step = async (state: string): Promise<string> =>
    heard((await show('step.tsx', 'Step', { title: 'Draw the charts', hue: 'amber', state })).the('step'));
  const all = await Promise.all(['done', 'now', 'next', 'stopped'].map(step));
  expect(new Set(all).size).toBe(4);
});

it("lets VoiceOver jump to a page's title", async () => {
  const stage = await show('bar.tsx', 'Bar', { title: 'March launch budget', onBack: () => undefined });
  const title = stage.hosts.find((host) => host.type === 'Text' && textOf(host) === 'March launch budget') as Host;
  // A heading has to be a thing VoiceOver lands on. The line around it, with the back button in it, isn't one.
  expect(title.props.accessibilityRole ?? title.props.role).toMatch(/^head(er|ing)$/);
});
