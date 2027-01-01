import { createHash } from 'node:crypto';
import { canonicalize } from './canonicalize.ts';

/** sha256(utf8(canonicalize([tool, toolVersion, args]))), as 64 lowercase hex letters. */
export const argsHash = (tool: string, toolVersion: string, args: unknown): string =>
  createHash('sha256').update(canonicalize([tool, toolVersion, args]), 'utf8').digest('hex');
