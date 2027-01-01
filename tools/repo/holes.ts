// STK-5: no package with a known serious hole, also below one we picked. It asks npm's list, and RustSec's through cargo deny.
import { command, passedOver, readJson, run, there } from './run.ts';
import type { Stack } from './stack.ts';

type Advisory = {
  module_name: string;
  severity: string;
  title: string;
  vulnerable_versions: string;
  github_advisory_id?: string;
  findings?: { version: string }[];
};
const SERIOUS = new Set(['high', 'critical']);

/** accepted in stack.json: "domutils 3.2.2": "why, and when to look again" */
export const holeFaults = (advisories: Advisory[], accepted: Record<string, string>): string[] =>
  advisories
    .filter((a) => SERIOUS.has(a.severity))
    .filter(
      (a) =>
        !(a.findings ?? []).every((f) => (accepted[`${a.module_name} ${f.version}`] ?? '').trim().length > 15) ||
        !a.findings?.length,
    )
    .map(
      (a) =>
        `${a.module_name} ${a.vulnerable_versions}: ${a.title} (${a.severity}${a.github_advisory_id ? `, ${a.github_advisory_id}` : ''})`,
    );

/** Without a network pnpm would try for over a minute, and say nothing. */
const ONCE_MORE = ['--config.fetch-retries=1', '--config.fetch-retry-mintimeout=1000'];
const fromNpm = (): string[] => {
  const asked = run('pnpm', ['audit', '--json', ...ONCE_MORE]);
  if (!asked.data.trim().startsWith('{')) return [`npm's list can't be asked: ${asked.out.slice(0, 200)}`];
  const answer = JSON.parse(asked.data) as {
    advisories?: Record<string, Advisory>;
    error?: { message: string };
  };
  if (answer.error) return [`npm's list can't be asked: ${answer.error.message}`];
  const stack = readJson<Stack & { pnpm: { accepted?: Record<string, string> } }>('build/stack.json');
  return holeFaults(Object.values(answer.advisories ?? {}), stack.pnpm.accepted ?? {});
};
const lacksDeny = (): boolean => /no such command|ENOENT/.test(run('cargo', ['deny', '--version']).out);
const fromRust = (): string[] => {
  if (!there('Cargo.lock')) return [];
  if (lacksDeny()) return process.env.CI ? ['cargo deny is missing here, and CI needs it'] : [];
  const asked = run('cargo', ['deny', '--config', 'build/rules/deny.toml', 'check']);
  return asked.ok ? [] : [`cargo deny: ${asked.out.slice(0, 2000)}`];
};
export const knownHoles = (): string[] => [...fromNpm(), ...fromRust()];
export const holeNotes = (): string[] =>
  there('Cargo.lock') && lacksDeny() ? passedOver('known holes in crates', 'cargo deny') : [];

await command(import.meta.url, knownHoles, 'No serious hole is known in any package.', holeNotes);
