import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Shot } from '../../visual/lib/compare.ts';
import { type Motion, ROOT, type Screen, type Theme } from '../../visual/lib/drawings.ts';
import type { Seen } from '../../visual/lib/movement.ts';

export type Area = { x: number; y: number; width: number; height: number };
export type Drawing = Shot & { system: Area[] };

// The Android host mounts the kit with a fake client. A machine without an emulator
// can replay its captures. Only the tests have the drawing and the expected tracks.
interface Phone {
  capture(screen: Screen, theme: Theme): Promise<Shot>;
  compare(drawing: Drawing, actual: Shot): { faults: string[]; diff?: Buffer };
  reanimated(
    scene: Motion,
    theme: Theme,
  ): Promise<{
    to(ms: number): Promise<void>;
    measure(): Promise<Seen>;
    close(): Promise<void>;
  }>;
  momentFaults(motion: Motion, ms: number, theme: Theme, seen: Seen): string[];
}

export async function phone(): Promise<Phone> {
  const path = join(ROOT, 'tests/visual/phone/index.ts');
  if (!existsSync(path)) throw new Error('not built: F18');
  return import(pathToFileURL(path).href);
}
