// What the check compares with: the files in design/, and who builds which.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ROOT = join(import.meta.dirname, '../../..');
const json = <T>(path: string): T => JSON.parse(readFileSync(join(ROOT, path), 'utf8')) as T;

export const THEMES = ['dark', 'light'] as const;
export type Theme = (typeof THEMES)[number];
export type Screen = {
  id: string;
  on: 'web' | 'phone';
  title: string;
  route: string;
  width: number;
  height: number;
  at: string;
  as: string | null;
  state: string;
};
export type Track = {
  el: string;
  prop: string;
  from: unknown;
  to: unknown;
  at: number;
  for: number;
  ease: string;
  each?: number;
};
export type Motion = {
  id: string;
  on: 'web' | 'phone' | 'both';
  builtBy: string[];
  scene: [number, number];
  shots: number[];
  length: number;
  tracks: Track[];
};
export type Part = { name: string; on: string[]; drawnAs: string[] | null; builtBy: { web?: string; phone?: string } };
type Packet = { id: string; owns: string[]; screens: string[] };

export const screens = json<{ screens: Screen[] }>('design/screens.json').screens;
export const motions = json<{ motions: Motion[] }>('design/motion.json').motions;
export const parts = json<{ parts: Part[] }>('design/parts.json').parts;
export const packets = json<{ packets: Packet[] }>('build/packets.json').packets;
/** Every corner of the scale, and none. */
export const corners = [
  0,
  ...Object.values(json<{ radius: Record<string, number | string> }>('design/tokens.json').radius).filter(
    (c) => typeof c === 'number',
  ),
];
/** What each name in tokens.css stands for, in one theme. */
export const colorsOf = (theme: Theme): Map<string, string> => {
  const css = readFileSync(join(ROOT, 'design/tokens.css'), 'utf8');
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
    ([, where = '']) => where.includes(':root') || where.includes(`'${theme}'`),
  );
  const ofTheme = blocks.sort(([, a = ''], [, b = '']) => Number(a.includes(theme)) - Number(b.includes(theme)));
  return new Map(
    ofTheme.flatMap(([, , body = '']) =>
      [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => {
        const [name = '', value = ''] = [m[1] ?? '', m[2] ?? ''];
        // An opaque hex color is a fraction out of 254 in play.mjs, so a mixed design alpha is
        // never the whole number 1 that measure.moving uses for 1 of 255.
        const mixed = name !== 'coral' && /^#[0-9a-f]{6}$/i.test(value) ? `${value}FE` : value;
        return [name, mixed] as const;
      }),
    ),
  );
};

export const addressOf = (kind: 'screens' | 'parts', theme: Theme, name: string): string =>
  pathToFileURL(join(ROOT, 'design', kind, 'web', theme, `${name}.html`)).href;

/** The packet that this run is about. Without one it's every packet, as at night on main. */
export const PACKET = process.env.PACKET;
const isOurs = (packet: string | undefined): boolean => packet !== undefined && (!PACKET || packet === PACKET);
export const ourScreens = screens.filter(
  (s) => s.on === 'web' && isOurs(packets.find((p) => p.screens.includes(s.id))?.id),
);
export const ourParts = parts.filter((p) => p.on.includes('web') && isOurs(p.builtBy.web));
/** A movement for both is built twice: the web's packet comes first in builtBy. */
export const ourMotions = motions.flatMap((motion) => {
  const web = motion.on === 'phone' ? undefined : motion.builtBy[0];
  return isOurs(web) ? [{ motion, packet: web as string }] : [];
});
