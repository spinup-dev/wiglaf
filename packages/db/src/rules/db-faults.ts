import { withoutComments } from './comments.ts';
import type { Files } from './types.ts';

const SOURCE = /\.[cm]?[jt]sx?$/;

type Rule = { readonly finds: RegExp; readonly why: string; readonly allowed: readonly string[] };

// packages/testkit opens a Postgres of its own for tests, so a door that is shut to it would protect nothing.
const OWN = ['packages/db/', 'packages/testkit/'];

const RULES: readonly Rule[] = [
  {
    finds:
      /(?:\bfrom|\bimport|\bimport\s*\(|\brequire\s*\()\s*['"`](?:pg|pg-[\w-]+|postgres|@neondatabase\/[\w-]+)(?:\/[^'"`]*)?['"`]/g,
    why: 'opens Postgres itself. Use a door of @app/db',
    allowed: OWN,
  },
  // Each of these makes a pool or a connection from an address. The words of Drizzle that open nothing stay free.
  {
    finds:
      /['"`]drizzle-orm\/(?:node-postgres|postgres-js|pg-proxy|pglite|neon-http|neon-serverless|netlify-db|vercel-postgres|aws-data-api|bun-sql|xata-http|prisma)(?:\/[^'"`]*)?['"`]/g,
    why: 'opens Postgres through Drizzle. Use a door of @app/db',
    allowed: OWN,
  },
  {
    finds:
      /\b(?:import|export)\b[^;'"`]*\b(?:pool|getPool|createPool)\b[^;'"`]*\bfrom\s*['"]@app\/db(?:\/[^'"]*)?['"]|['"`]@app\/db\/pool\b/g,
    why: 'takes the pool of @app/db. Use one of its doors',
    allowed: OWN,
  },
  // The name alone is enough, however it was reached: a call, a renamed import, or taken out of an object.
  {
    finds: /\bwithSignIn\b/g,
    why: 'uses withSignIn outside services/gateway/src/auth/',
    allowed: [...OWN, 'services/gateway/src/auth/'],
  },
  {
    finds: /\bwithCatalog\b/g,
    why: 'uses withCatalog outside packages/scanner/ and apps/desk/',
    allowed: [...OWN, 'packages/scanner/', 'apps/desk/'],
  },
];

const lineAt = (text: string, index: number): number => text.slice(0, index).split('\n').length;

const faultsInFile = (file: string, source: string): readonly string[] => {
  const rules = RULES.filter((rule) => !rule.allowed.some((folder) => file.startsWith(folder)));
  if (!SOURCE.test(file) || rules.length === 0) return [];
  const text = withoutComments(source);
  const byLine = new Map<number, string>();
  for (const { finds, why } of rules) {
    for (const match of text.matchAll(finds)) {
      const line = lineAt(text, match.index);
      if (!byLine.has(line)) byLine.set(line, `${file}:${line} ${why}`);
    }
  }
  return [...byLine].sort(([a], [b]) => a - b).map(([, fault]) => fault);
};

/** DAT-1: who reaches Postgres past the door that is theirs. One line for each fault, "path:line what's wrong". */
export const dbFaults = (files: Files): string[] =>
  Object.entries(files).flatMap(([file, text]) => faultsInFile(file, text));
