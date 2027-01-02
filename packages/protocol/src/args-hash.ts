import { canonicalize } from './canonicalize.ts';
import { sha256 } from './sha256.ts';

/** sha256(utf8(canonicalize([tool, toolVersion, args]))), as 64 lowercase hex letters. */
export const argsHash = (tool: string, toolVersion: string, args: unknown): string =>
  sha256(canonicalize([tool, toolVersion, args]));
