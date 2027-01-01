// OPS-8: no secret in the repo, now or in its history. gitleaks looks at both. Without it this check says so, and CI, which has it, decides.
import { command, passedOver, run } from './run.ts';

/** "gitleaks:allow" beside a key lets nothing through here. A made-up key in a test is written in two halves. */
const ARGS = ['--no-banner', '--redact', '--ignore-gitleaks-allow', '--config', 'build/rules/gitleaks.toml'];
const hasGitleaks = (): boolean => run('gitleaks', ['version']).ok;

export const secretFaults = (): string[] => {
  if (!hasGitleaks()) return process.env.CI ? ['gitleaks is missing here, and CI needs it'] : [];
  const asked = [run('gitleaks', ['git', ...ARGS, '.']), run('gitleaks', ['dir', ...ARGS, '.'])];
  return asked.filter((a) => !a.ok).map((a) => a.out.slice(-2000));
};
export const secretNotes = (): string[] => (hasGitleaks() ? [] : passedOver('secrets', 'gitleaks'));

await command(import.meta.url, secretFaults, 'No secret, now or in the history.', secretNotes);
