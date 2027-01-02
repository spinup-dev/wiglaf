import { createHash } from 'node:crypto';
import { join } from 'node:path';

const FIRST = 20_000;
const MANY = 20_000;
/** A port of its own for each checkout. With one for all, a run would look at the pages that another checkout on the same machine is showing, and judge those. */
const portOf = (folder: string): number => FIRST + (createHash('sha256').update(folder).digest().readUInt32BE() % MANY);

export const PORT = portOf(join(import.meta.dirname, '../../..'));
export const STAGE = `http://localhost:${PORT}/`;
