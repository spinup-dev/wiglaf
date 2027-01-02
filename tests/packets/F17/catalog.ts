// Reads every shared suite case id from contracts/suites.md and SPEC.md section 10.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, type SuiteName } from './built.ts';

export const EXPECTED_COUNTS: Record<SuiteName, number> = {
  block: 8,
  sandbox: 36,
  browser: 30,
  connector: 20,
  adapter: 28,
};

export const SUITE_NAMES: readonly SuiteName[] = ['block', 'sandbox', 'browser', 'connector', 'adapter'];

const SECTION_HEADING: Record<Exclude<SuiteName, 'block'>, string> = {
  sandbox: 'Computers',
  browser: 'Browsers',
  connector: 'Connections',
  adapter: 'Chat apps',
};

const CASE_ID = /\b(?:BLK|SB|BR|CN|AD)-\d+\b/;

const parseBulletIds = (section: string): string[] =>
  [...section.matchAll(/^- \*\*([A-Z]+-\d+)\*\*/gm)].map((match) => match[1] ?? '');

const parseBlockCases = (): string[] => {
  const spec = readFileSync(join(HERE, 'SPEC.md'), 'utf8');
  const section10 = spec.split('\n# 10. Blocks\n')[1]?.split('\n# 11. ')[0] ?? '';
  return parseBulletIds(section10).filter((id) => id.startsWith('BLK-'));
};

const parseSuiteCases = (suite: Exclude<SuiteName, 'block'>): string[] => {
  const doc = readFileSync(join(HERE, 'contracts/suites.md'), 'utf8');
  const heading = SECTION_HEADING[suite];
  const section = doc.split(`## ${heading}\n`)[1]?.split('\n## ')[0] ?? '';
  return parseBulletIds(section);
};

export const casesOf = (suite: SuiteName): string[] => (suite === 'block' ? parseBlockCases() : parseSuiteCases(suite));

export const allCases = (): string[] => SUITE_NAMES.flatMap((suite) => casesOf(suite));

export const caseIdOf = (testName: string): string => CASE_ID.exec(testName)?.[0] ?? '';
