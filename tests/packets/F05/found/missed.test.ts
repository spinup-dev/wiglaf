// Ordinary code that tools/repo/design.ts lets through, and shouldn't. Each is as an editor or Biome writes it.
import { describe, expect, it } from 'vitest';
import { lookWith } from '../built.ts';

type Which = Parameters<typeof lookWith>[0];
const WEB = 'packages/blocks/tasks/web/row.tsx';
const CSS = 'apps/web/src/app.css';

describe('a * after a slash in a string begins no comment', () => {
  // accept="image/*" is on every picker of files. Everything from there to the next end of a comment is hidden from all four searches.
  const hidden = (line: string) => `export const ACCEPT = 'image/*';\n${line}\n/** The end. */\n`;
  const PLANTS: [Which, string, string][] = [
    ['styleFaults', WEB, "export const box = { color: '#FF6B4A' };"],
    ['movementFaults', WEB, 'export const grow = { duration: 0.3 };'],
    ['iconFaults', WEB, "import { House } from 'lucide-react';"],
    ['brandFaults', 'services/gateway/src/mail.ts', "export const title = 'Welcome to Wiglaf';"],
  ];
  it.each(PLANTS)('%s', async (which, file, line) => {
    expect(await lookWith(which)({ [file]: hidden(line) })).toHaveLength(1);
  });
});

describe('a value of CSS that goes on over several lines', () => {
  const PLANTS: [string, Which, string][] = [
    [
      'two movements',
      'movementFaults',
      '.row {\n  transition:\n    opacity 200ms var(--ease-press),\n    scale 200ms var(--ease-press);\n}\n',
    ],
    ['columns', 'styleFaults', '.row {\n  grid-template-columns:\n    232px\n    1fr;\n}\n'],
  ];
  it.each(PLANTS)('%s', async (_, which, css) => {
    expect((await lookWith(which)({ [CSS]: css })).length).toBeGreaterThan(0);
  });
});

describe('a number of its own, a little further on', () => {
  const PLANTS: [string, Which, string][] = [
    ['a time divided for Motion', 'movementFaults', '<motion.p transition={{ duration: 250 / 1000 }} />'],
    ['a time that depends', 'movementFaults', '<motion.p transition={{ duration: isOpen ? 0.3 : 0.2 }} />'],
    ['a spring without its name', 'movementFaults', '<motion.p transition={{ stiffness: 300, damping: 30 }} />'],
    ['a height that depends', 'styleFaults', '<p style={{ height: isOpen ? 36 : 0 }} />'],
    ['columns in brackets', 'styleFaults', '<p className="grid grid-cols-[232px_1fr]" />'],
    ['a sum in brackets', 'styleFaults', '<p className="h-[calc(100%-36px)]" />'],
  ];
  it.each(PLANTS)('%s', async (_, which, part) => {
    expect(await lookWith(which)({ [WEB]: `export const Row = ({ isOpen }: Row) => ${part};\n` })).toHaveLength(1);
  });
});
