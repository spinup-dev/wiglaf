import { themes } from '@app/tokens';
import type { Drawing } from './shape.ts';

/** The helmet and two eyes above a round shield. ink draws it, ground is what it stands on. */
export const mark = ({
  ink,
  ground,
  shield = themes.dark.coral,
}: {
  ink: string;
  ground: string;
  shield?: string;
}): Drawing => ({
  viewBox: '5 8 56 56',
  shapes: [
    { tag: 'path', at: { d: 'M6 63V33a25 25 0 0 1 50 0v30z', fill: ink } },
    { tag: 'path', at: { d: 'M4 22h54v3.6H4z', fill: ground } },
    { tag: 'path', at: { d: 'M29.2 23.8h3.6l.7 15.6a2.5 2.5 0 0 1-5 0z', fill: ground } },
    { tag: 'ellipse', at: { cx: 19, cy: 35.4, rx: 4.9, ry: 5.9, fill: ground } },
    { tag: 'ellipse', at: { cx: 43, cy: 35.4, rx: 4.9, ry: 5.9, fill: ground } },
    { tag: 'circle', at: { cx: 48, cy: 52, r: 15.4, fill: ground } },
    { tag: 'circle', at: { cx: 48, cy: 52, r: 12, fill: shield } },
    { tag: 'circle', at: { cx: 48, cy: 52, r: 4, fill: ground } },
  ],
});
