import { blankComments } from './comments.ts';
import { type FromStatement, fromStatements } from './imports.ts';
import type { Files } from './types.ts';

const SOURCE = /\.(?:tsx?|mts|cts|jsx?|mjs|cjs)$/;
const PG_DRIVER = /^(?:pg(?:\/.*)?|pg-pool|pg-native|postgres(?:\/.*)?|@neondatabase\/.*)$/;
const DB_SPECIFIER = /^@app\/db(?:\/|$)/;
const RAW_POOL = /\b(?:pool|getPool|createPool)\b/;
const RAW_POOL_PATH = /^@app\/db\/pool(?:\/|$)/;

type Allowances = { pg: boolean; signIn: boolean; catalog: boolean };

const allowances = (file: string): Allowances => ({
  pg: file.startsWith('packages/testkit/'),
  signIn: file.startsWith('services/gateway/src/auth/'),
  catalog: file.startsWith('packages/scanner/') || file.startsWith('apps/desk/'),
});

const lineAt = (text: string, index: number): number => text.slice(0, index).split('\n').length;
const faultLine = (file: string, line: number, why: string): string => `${file}:${line} ${why}`;

const statementFaults = (file: string, text: string, statement: FromStatement, allow: Allowances): string[] => {
  const line = lineAt(text, statement.index);
  const why: string[] = [];
  if (PG_DRIVER.test(statement.specifier) && !allow.pg) {
    why.push(`imports the database driver ${statement.specifier} outside packages/db`);
  }
  if (!DB_SPECIFIER.test(statement.specifier)) return why.map((word) => faultLine(file, line, word));
  if (RAW_POOL.test(statement.clause) || RAW_POOL_PATH.test(statement.specifier)) {
    why.push('imports the raw pool from @app/db; use a door instead');
  }
  if (/\bwithSignIn\b/.test(statement.clause) && !allow.signIn) {
    why.push('uses withSignIn outside services/gateway/src/auth/');
  }
  if (/\bwithCatalog\b/.test(statement.clause) && !allow.catalog) {
    why.push('uses withCatalog outside packages/scanner/ and apps/desk/');
  }
  return why.map((word) => faultLine(file, line, word));
};

const callFaults = (file: string, text: string, pattern: RegExp, why: string): string[] =>
  [...text.matchAll(pattern)].map((match) => faultLine(file, lineAt(text, match.index ?? 0), why));

const faultsInFile = (file: string, raw: string): string[] => {
  if (!SOURCE.test(file) || file.startsWith('packages/db/')) return [];
  const text = blankComments(raw, 'js');
  const allow = allowances(file);
  return [
    ...fromStatements(text).flatMap((statement) => statementFaults(file, text, statement, allow)),
    ...(allow.signIn
      ? []
      : callFaults(file, text, /\.\s*withSignIn\s*\(/g, 'calls withSignIn outside services/gateway/src/auth/')),
    ...(allow.catalog
      ? []
      : callFaults(file, text, /\.\s*withCatalog\s*\(/g, 'calls withCatalog outside packages/scanner/ and apps/desk/')),
  ];
};

const keyOf = (fault: string): string => /^([^:]+:\d+)\s/.exec(fault)?.[1] ?? fault;

const dedupe = (faults: string[]): string[] => {
  const seen = new Map<string, string>();
  for (const fault of faults) if (!seen.has(keyOf(fault))) seen.set(keyOf(fault), fault);
  return [...seen.values()];
};

export const dbFaults = (files: Files): string[] =>
  dedupe(Object.entries(files).flatMap(([file, raw]) => faultsInFile(file, raw)));
