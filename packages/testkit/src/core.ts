import { createHash } from 'node:crypto';
import type { AppError, ErrorCode, Result } from '../../protocol/src/index.ts';

export const NOW = Date.UTC(2027, 0, 5, 3, 40);

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export const okVoid = (): Result<void> => ({ ok: true, value: undefined });

export const fail = <T = never>(code: ErrorCode, detail: string, extra: Partial<AppError> = {}): Result<T> => ({
  ok: false,
  error: { code, detail, ...extra },
});

export const sha256Hex = (data: string | Uint8Array): string =>
  createHash('sha256')
    .update(typeof data === 'string' ? data : Buffer.from(data))
    .digest('hex');

export const encode = (text: string): Uint8Array => new TextEncoder().encode(text);

export const expectOk = <T>(result: Result<T>, what: string): T => {
  if (!result.ok) throw new Error(`${what}: expected ok, got ${result.error.code} (${result.error.detail})`);
  return result.value;
};

export const expectErr = <T>(result: Result<T>, code: ErrorCode, what: string): AppError => {
  if (result.ok) throw new Error(`${what}: expected ${code}, got ok`);
  if (result.error.code !== code) {
    throw new Error(`${what}: expected ${code}, got ${result.error.code}`);
  }
  return result.error;
};

export const assert = (condition: unknown, message: string): void => {
  if (!condition) throw new Error(message);
};
