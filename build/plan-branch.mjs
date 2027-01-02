// The merge bot runs this on a branch plan/<words>, where the coordinator changes the plan itself. It says no to anything that isn't the plan.
//   node build/plan-branch.mjs [base]        base is origin/main unless you say otherwise
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { rangeFaults } from './commits.mjs';
import { git, ROOT } from './lib.mjs';

const MAY_CHANGE = /^(build\/(packets\.json|make-packets\.mjs|stack\.json|ledger\.json|tests\.json|SCREENS\.md|MOTIONS\.md|REPORT\.md)|pnpm-workspace\.yaml|Cargo\.toml|SPEC\.md|README\.md|spec\/.+|contracts\/.+|packages\/billing\/plans\.json)$/;
const base = git('merge-base', process.argv[2] ?? 'origin/main', 'HEAD');
const changed = git('diff', '--no-renames', '--name-only', '-z', base, 'HEAD').split('\0').filter(Boolean);
const faults = changed.filter((f) => !MAY_CHANGE.test(f)).map((f) => `${f} isn't part of the plan. A packet changes it.`);
faults.push(...rangeFaults(`${base}..HEAD`));

/** Shared shapes only grow: no word of the old file may be gone. */
for (const file of changed.filter((f) => f.startsWith('contracts/'))) {
  const gone = git('diff', '--no-renames', '--word-diff=porcelain', '--word-diff-regex=[A-Za-z0-9_]+|[^[:space:]]', base, 'HEAD', '--', file).split('\n').filter((l) => /^-(?!--)/.test(l));
  if (gone.length) faults.push(`${file} loses something: ${gone.slice(0, 3).join(' ')}. Shared shapes only grow.`);
}
/** A plan may open jobs again. Only the bot closes them. */
const ledgerAt = (ref) => {
  let text;
  try { text = git('show', `${ref}:build/ledger.json`); } catch { return { fault: `build/ledger.json isn't there in ${ref}. A plan keeps the ledger` }; }
  let parsed;
  try { parsed = JSON.parse(text); } catch { return { fault: `build/ledger.json in ${ref} isn't JSON` }; }
  const merged = parsed?.merged;
  if (!Array.isArray(merged) || !merged.every((j) => typeof j === 'string')) {
    return { fault: `build/ledger.json in ${ref} has no list of merged jobs` };
  }
  return { merged };
};
const beforeLedger = ledgerAt(base);
const headLedger = ledgerAt('HEAD');
if (beforeLedger.fault) faults.push(beforeLedger.fault);
if (headLedger.fault) faults.push(headLedger.fault);
else {
  const before = new Set(beforeLedger.merged ?? []);
  const closed = headLedger.merged.filter((j) => !before.has(j));
  if (closed.length) faults.push(`build/ledger.json says that ${closed.join(', ')} is merged. Only the bot may say so.`);
}

try { execFileSync('node', [join(ROOT, 'build/validate.mjs')], { encoding: 'utf8', stdio: 'pipe' }); } catch (e) { faults.push(`validate.mjs: ${e.stdout.split('\nKinds')[0]}`); }
if (!faults.length && git('status', '--porcelain', '--', 'build/tests.json', 'build/SCREENS.md', 'build/MOTIONS.md')) faults.push('build/tests.json, build/SCREENS.md or build/MOTIONS.md is old. Run node build/validate.mjs and commit what it makes.');
console.log(faults.length ? `NO\n- ${faults.join('\n- ')}` : `Fine: ${changed.length} files, and the plan is whole.`);
process.exit(faults.length ? 1 : 0);
