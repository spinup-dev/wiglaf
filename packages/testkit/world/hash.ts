// Deterministic content hashes for fixture rows that carry a Sha256.
import { createHash } from 'node:crypto';

export const sha256 = (seed: string): string => createHash('sha256').update(`lantern:${seed}`).digest('hex');
