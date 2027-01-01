// OPS-8: no secret in the repo, now or in its history. gitleaks looks at both. Without it this check says so, and CI, which has it, decides.
import { command, run } from './run.ts';

export const secretFaults = (): string[] => {
  if (!run('gitleaks', ['version']).ok) return process.env.CI ? ['gitleaks is missing here, and CI needs it'] : [];
  const args = ['--no-banner', '--redact', '--config', 'build/rules/gitleaks.toml'];
  const asked = [run('gitleaks', ['git', ...args, '.']), run('gitleaks', ['dir', ...args, '.'])];
  return asked.filter((a) => !a.ok).map((a) => a.out.slice(-2000));
};
await command(
  import.meta.url,
  secretFaults,
  run('gitleaks', ['version']).ok
    ? 'No secret, now or in the history.'
    : 'Not looked at: gitleaks is not on this machine. CI looks.',
);
