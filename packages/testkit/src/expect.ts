import type { AppError, ErrorCode, Result } from '../../protocol/src/index.ts';

/** What the suites say when something isn't as the port promises. They know no test runner, so a real adapter can run them anywhere. */
export const assert = (condition: unknown, message: string): void => {
  if (!condition) throw new Error(message);
};

export const expectOk = <T>(result: Result<T>, what: string): T => {
  if (!result.ok) throw new Error(`${what}: expected ok, got ${result.error.code} (${result.error.detail})`);
  return result.value;
};

export const expectErr = <T>(result: Result<T>, code: ErrorCode, what: string): AppError => {
  if (result.ok) throw new Error(`${what}: expected ${code}, got ok`);
  if (result.error.code !== code) throw new Error(`${what}: expected ${code}, got ${result.error.code}`);
  return result.error;
};

export const expectBytes = (got: Uint8Array, wanted: Uint8Array, what: string): void => {
  const isSame = got.length === wanted.length && got.every((byte, i) => byte === wanted[i]);
  assert(isSame, `${what}: the bytes are not those that were saved`);
};

export const expectFields = <T extends object>(got: T, wanted: T, what: string): void => {
  for (const [key, value] of Object.entries(wanted)) {
    const here: unknown = Reflect.get(got, key);
    assert(JSON.stringify(here) === JSON.stringify(value), `${what}: ${key} is ${JSON.stringify(here)}`);
  }
};
