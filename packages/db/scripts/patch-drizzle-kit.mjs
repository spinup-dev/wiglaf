// drizzle-kit 0.31.11 writes the public schema as an empty string in snapshots,
// while the F03 contract check reads it as "public". Normalize the snapshot
// field after install so both rows and generated snapshots name the schema.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const candidates = [
  resolve(import.meta.dirname, '../node_modules/drizzle-kit/bin.cjs'),
  resolve(import.meta.dirname, '../../../node_modules/drizzle-kit/bin.cjs'),
];
const target = candidates.find((path) => existsSync(path));
if (target) {
  const fromPull = 'schema: tableSchema !== "public" ? tableSchema : ""';
  const fromGenerate = 'schema: schema6 ?? ""';
  const original = readFileSync(target, 'utf8');
  const patched = original
    .replaceAll(fromPull, 'schema: tableSchema')
    .replaceAll(fromGenerate, 'schema: schema6 ?? "public"');
  if (patched !== original) writeFileSync(target, patched);
}
