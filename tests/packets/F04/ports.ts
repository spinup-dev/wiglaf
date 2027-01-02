// Lists every port interface in contracts/protocol/{ports,compute,models,services}.ts (and any door type Doors imports).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSync } from 'vite';

export const HERE = join(import.meta.dirname, '../../..');
export const PORT_FILES = ['ports.ts', 'compute.ts', 'models.ts', 'services.ts'] as const;
const EXTRA_DOOR_FILES = ['screen.ts'] as const;
/** Returned handles and generic table views used inside Budget, WorkStore and SharedStore rather than standalone ports. */
const NON_STANDALONE = new Set(['Hold', 'Seen', 'Kept', 'Doors']);

export type PortMethod = { name: string; optional: boolean; isResult: boolean; isAsync: boolean };
export type PortProp = { name: string; optional: boolean; type: string };
export type DoorRef = { key: string; isArray: boolean };
export type PortSpec = {
  name: string;
  file: string;
  door: DoorRef | null;
  methods: readonly PortMethod[];
  props: readonly PortProp[];
};

type AstNode = {
  type: string;
  start?: number;
  end?: number;
  name?: string;
  id?: { name: string };
  key?: { name?: string; value?: string };
  optional?: boolean;
  declaration?: AstNode;
  body?: { body?: AstNode[] };
  returnType?: { typeAnnotation?: AstNode };
  typeAnnotation?: { typeAnnotation?: AstNode };
};

type ParsedInterface = { file: string; src: string; decl: AstNode };

const sliceText = (src: string, node: AstNode | undefined): string =>
  node?.start !== undefined && node.end !== undefined ? src.slice(node.start, node.end) : '';

const keyName = (node: { name?: string; value?: string } | undefined): string => node?.name ?? node?.value ?? '';

const parseInterfaces = (file: string, src: string): [string, ParsedInterface][] => {
  const { program } = parseSync(file, src);
  const body = (program as unknown as { body: AstNode[] }).body;
  return body.flatMap((stmt) => {
    if (stmt.type !== 'ExportNamedDeclaration' || stmt.declaration?.type !== 'TSInterfaceDeclaration') return [];
    const name = stmt.declaration.id?.name;
    return name ? [[name, { file, src, decl: stmt.declaration }]] : [];
  });
};

const readDoorRefs = (doors: ParsedInterface | undefined): Map<string, DoorRef> => {
  const refs = new Map<string, DoorRef>();
  for (const member of doors?.decl.body?.body ?? []) {
    if (member.type !== 'TSPropertySignature') continue;
    const key = keyName(member.key);
    const raw = sliceText(doors?.src ?? '', member.typeAnnotation?.typeAnnotation);
    if (!key || !raw) continue;
    const base = raw.replace(/^readonly\s+/, '').replace(/\[\]$/, '');
    refs.set(base, { key, isArray: raw.endsWith('[]') });
  }
  return refs;
};

const inspectMembers = (entry: ParsedInterface): { methods: PortMethod[]; props: PortProp[] } => {
  const methods: PortMethod[] = [];
  const props: PortProp[] = [];
  for (const member of entry.decl.body?.body ?? []) {
    const name = keyName(member.key);
    if (!name) continue;
    if (member.type === 'TSMethodSignature') {
      const ret = sliceText(entry.src, member.returnType?.typeAnnotation);
      methods.push({
        name,
        optional: Boolean(member.optional),
        isResult: /\bResult</.test(ret),
        isAsync: /^Promise</.test(ret),
      });
    } else if (member.type === 'TSPropertySignature') {
      const type = sliceText(entry.src, member.typeAnnotation?.typeAnnotation);
      props.push({ name, optional: Boolean(member.optional), type });
    }
  }
  return { methods, props };
};

const defaultSources = (): Record<string, string> => {
  const all = [...PORT_FILES, ...EXTRA_DOOR_FILES];
  return Object.fromEntries(all.map((file) => [file, readFileSync(join(HERE, 'contracts/protocol', file), 'utf8')]));
};

/** Lists every port interface across ports.ts, compute.ts, models.ts and services.ts (plus any type Doors references). */
export const discoverPorts = (sources: Readonly<Record<string, string>> = defaultSources()): readonly PortSpec[] => {
  const primary = new Set<string>(PORT_FILES);
  const all = new Map<string, ParsedInterface>(
    Object.entries(sources).flatMap(([file, src]) => parseInterfaces(file, src)),
  );
  const doorRefs = readDoorRefs(all.get('Doors'));
  const ports: PortSpec[] = [];
  for (const [name, entry] of all) {
    if (NON_STANDALONE.has(name)) continue;
    if (!primary.has(entry.file) && !doorRefs.has(name)) continue;
    const { methods, props } = inspectMembers(entry);
    if (!methods.length) continue;
    ports.push({ name, file: entry.file, door: doorRefs.get(name) ?? null, methods, props });
  }
  return ports;
};

export const PORTS: readonly PortSpec[] = discoverPorts();
