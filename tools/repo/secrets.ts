// OPS-8: no secret in the repo, now or in this branch's own commits. gitleaks looks. Without it this check says so, and CI decides.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { command, passedOver, run } from './run.ts';

/** "gitleaks:allow" beside a key lets nothing through here. A made-up key in a test is written in two halves. */
const ARGS = ['--no-banner', '--redact', '--ignore-gitleaks-allow', '--config', 'build/rules/gitleaks.toml'];
type Finding = { File?: string; StartLine?: number; Line?: number; Commit?: string };

const hasGitleaks = (): boolean => run('gitleaks', ['version']).ok;

/** On a job, only what lies after main. On main, every commit that leads there. */
const range = (): string => {
  const branch = run('git', ['branch', '--show-current']).data.trim();
  if (!branch.startsWith('job/')) return 'HEAD';
  const base = process.env.GATE_BASE ?? 'origin/main';
  const known = run('git', ['rev-parse', '--verify', '--quiet', `${base}^{commit}`]).ok;
  return known ? `${base}..HEAD` : 'HEAD';
};

const named = (findings: Finding[]): string[] =>
  findings.map((f) => `${f.File ?? 'a file'}:${f.StartLine ?? f.Line ?? 0} (commit ${f.Commit || 'not committed'})`);

const parsed = (text: string): Finding[] => {
  try {
    const value = JSON.parse(text) as unknown;
    return Array.isArray(value) ? (value as Finding[]) : [];
  } catch {
    return [];
  }
};

const scan = (mode: 'git' | 'dir', extra: string[]): string[] => {
  const folder = mkdtempSync(join(tmpdir(), 'wiglaf-secrets-'));
  const report = join(folder, 'report.json');
  try {
    const asked = run('gitleaks', [mode, ...ARGS, '--report-format', 'json', '--report-path', report, ...extra, '.']);
    if (asked.ok) return [];
    let findings: Finding[] = [];
    try {
      findings = parsed(readFileSync(report, 'utf8'));
    } catch {
      findings = [];
    }
    if (!findings.length) findings = parsed(asked.out);
    const lines = named(findings);
    return [lines.length ? lines.join('\n- ') : asked.out.slice(-2000)];
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

export const secretFaults = (): string[] => {
  if (!hasGitleaks()) return process.env.CI ? ['gitleaks is missing here, and CI needs it'] : [];
  return [...scan('git', ['--log-opts', range()]), ...scan('dir', [])];
};
export const secretNotes = (): string[] => (hasGitleaks() ? [] : passedOver('secrets', 'gitleaks'));

await command(import.meta.url, secretFaults, 'No secret, now or in the history.', secretNotes);
