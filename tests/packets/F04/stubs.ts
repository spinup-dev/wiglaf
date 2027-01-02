// Broken port implementations built from the contract AST, to prove no contract suite in portSuites is a no-op.
import type { PortSpec } from './ports.ts';

const TABLE_TYPE = /^(Seen|Kept)</;

const fail = (label: string): never => {
  throw new Error(`broken port: ${label}`);
};

const brokenResult = (label: string) =>
  Promise.resolve({ ok: false as const, error: { code: 'INTERNAL' as const, detail: `broken port: ${label}` } });

const throwingTable = (label: string, writable: boolean): Record<string, unknown> => ({
  list: () => Promise.reject(new Error(`broken port: ${label}.list`)),
  get: () => Promise.reject(new Error(`broken port: ${label}.get`)),
  ...(writable
    ? {
        put: () => Promise.reject(new Error(`broken port: ${label}.put`)),
        remove: () => Promise.reject(new Error(`broken port: ${label}.remove`)),
      }
    : {}),
});

const failingResultTable = (
  base: Record<string, unknown>,
  label: string,
  writable: boolean,
): Record<string, unknown> => ({
  list: typeof base.list === 'function' ? base.list.bind(base) : () => Promise.resolve({ rows: [] }),
  get: () => brokenResult(`${label}.get`),
  ...(writable
    ? {
        put: () => brokenResult(`${label}.put`),
        remove: () => brokenResult(`${label}.remove`),
      }
    : {}),
});

const placeholderProp = (port: string, name: string, type: string): unknown => {
  if (TABLE_TYPE.test(type)) return throwingTable(`${port}.${name}`, type.startsWith('Kept<'));
  if (name === 'can') return { click: true, signIn: true, watch: true };
  if (name === 'provider') return 'telegram';
  if (name === 'as') return 'docx';
  if (name === 'risk') return 'read';
  if (name === 'schema') return { name: 'broken', description: 'broken', inputSchema: { type: 'object' } };
  if (type.includes('[]')) return [];
  return 'broken';
};

/** Every method on this port (and on any Seen/Kept table it exposes) throws. */
export const throwingBroken = (port: PortSpec): Record<string, unknown> => {
  const stub: Record<string, unknown> = {};
  for (const prop of port.props) stub[prop.name] = placeholderProp(port.name, prop.name, prop.type);
  for (const method of port.methods) {
    stub[method.name] = method.isAsync
      ? () => Promise.reject(new Error(`broken port: ${port.name}.${method.name}`))
      : () => fail(`${port.name}.${method.name}`);
  }
  return stub;
};

/** True when this port exposes at least one Result-returning method (directly or via a Seen/Kept table). */
export const hasResultMethod = (port: PortSpec): boolean =>
  port.methods.some((method) => method.isResult) || port.props.some((prop) => TABLE_TYPE.test(prop.type));

/** Keeps non-Result methods from the fake, but makes every Result-returning method fail with { ok: false }. */
export const failingResultBroken = (port: PortSpec, base: unknown): Record<string, unknown> => {
  const original = base as Record<string, unknown>;
  const wrapped: Record<string, unknown> = {};
  for (const prop of port.props) {
    const value = original[prop.name];
    wrapped[prop.name] = TABLE_TYPE.test(prop.type)
      ? failingResultTable(
          (value ?? {}) as Record<string, unknown>,
          `${port.name}.${prop.name}`,
          prop.type.startsWith('Kept<'),
        )
      : value;
  }
  for (const method of port.methods) {
    const fn = original[method.name];
    if (method.isResult) {
      wrapped[method.name] = () => brokenResult(`${port.name}.${method.name}`);
    } else if (typeof fn === 'function') {
      wrapped[method.name] = fn.bind(original);
    }
  }
  return wrapped;
};
