// API-13: every page of the web app and the website comes with its headers.
// CSP, frame rules and HSTS are in deploy/single/Caddyfile; an inline script and a picture from elsewhere are stopped.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const HERE = join(import.meta.dirname, '../../..');
const CADDY = 'deploy/single/Caddyfile';

type Node = { words: string[]; body: Node[] };
type Directive = Map<string, string[]>;

const wordsOf = (line: string): string[] =>
  (line.match(/"(?:[^"\\]|\\.)*"|[^\s"]+/g) ?? []).map((word) =>
    word.startsWith('"') && word.endsWith('"') ? word.slice(1, -1).replaceAll('\\"', '"') : word,
  );

const parse = (text: string): Node[] => {
  const root: Node[] = [];
  const stack: Node[][] = [root];
  for (const raw of text.split('\n')) {
    const line = raw.replace(/(^|\s)#.*$/, '').trim();
    if (!line) continue;
    if (line === '}') {
      stack.pop();
      continue;
    }
    const opens = line.endsWith('{');
    const words = wordsOf((opens ? line.slice(0, -1) : line).trim());
    const node: Node = { words, body: [] };
    stack.at(-1)?.push(node);
    if (opens) stack.push(node.body);
  }
  return root;
};

const snippets = (root: Node[]): Map<string, Node[]> =>
  new Map(
    root.flatMap((node) => {
      const found = /^\((.+)\)$/.exec(node.words[0] ?? '');
      return found?.[1] ? [[found[1], node.body] as const] : [];
    }),
  );

const setHeader = (words: string[], headers: Map<string, string>): void => {
  const name = words[0] ?? '';
  if (!name) return;
  if (name.startsWith('-')) headers.delete(name.slice(1).toLowerCase());
  else headers.set(name.toLowerCase(), words.slice(1).join(' '));
};

const addHeader = (node: Node, headers: Map<string, string>): void => {
  if (node.body.length) for (const child of node.body) setHeader(child.words, headers);
  else setHeader(node.words.slice(1), headers);
};

const addImport = (node: Node, all: Map<string, Node[]>, headers: Map<string, string>, seen: Set<string>): void => {
  const name = node.words[1] ?? '';
  if (!name || seen.has(name)) return;
  seen.add(name);
  const found = all.get(name);
  if (found) collectHeaders(found, all, headers, seen);
};

const collectHeaders = (
  body: Node[],
  all: Map<string, Node[]>,
  headers: Map<string, string>,
  seen: Set<string>,
): void => {
  for (const node of body) {
    if (node.words[0] === 'header') addHeader(node, headers);
    else if (node.words[0] === 'import') addImport(node, all, headers, seen);
  }
};

const addressesOf = (node: Node): string[] =>
  node.words.flatMap((word) =>
    word
      .split(',')
      .map((part) => part.trim().replace(/^"|"$/g, ''))
      .filter(Boolean),
  );

const sites = (): { address: string; headers: Map<string, string>; isWww: boolean }[] => {
  const root = parse(readFileSync(join(HERE, CADDY), 'utf8'));
  const all = snippets(root);
  return root
    .filter((node) => !(node.words[0] ?? '').startsWith('('))
    .flatMap((node) => {
      const headers = new Map<string, string>();
      collectHeaders(node.body, all, headers, new Set());
      return addressesOf(node)
        .filter((address) => address.includes('APP_DOMAIN'))
        .map((address) => ({
          address,
          headers,
          isWww: address.startsWith('www.'),
        }));
    });
};

const cspOf = (value: string | undefined): Directive => {
  const directives: Directive = new Map();
  for (const part of (value ?? '').split(';')) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    directives.set(
      (words[0] ?? '').toLowerCase(),
      words.slice(1).map((word) => word.toLowerCase()),
    );
  }
  return directives;
};

const effective = (csp: Directive, name: string): string[] | undefined => csp.get(name) ?? csp.get('default-src');

const hostOf = (url: string): string | undefined => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return undefined;
  }
};

const hostMatches = (pattern: string, host: string): boolean =>
  pattern === '*' || host === pattern || (pattern.startsWith('*.') && host.endsWith(pattern.slice(1)));

const sourceMatches = (source: string, url: string, host: string): boolean => {
  if (source === "'none'") return false;
  if (source === '*') return true;
  if (/^[a-z][a-z0-9+.-]*:$/.test(source)) return url.toLowerCase().startsWith(source);
  const origin = /^[a-z][a-z0-9+.-]*:\/\/([^/]+)/.exec(source)?.[1]?.replace(/:\d+$/, '');
  return origin ? hostMatches(origin, host) : false;
};

/** Whether a CSP source list lets this external URL load. */
const allows = (sources: readonly string[], url: string): boolean => {
  const host = hostOf(url);
  return host !== undefined && sources.some((source) => sourceMatches(source, url, host));
};

const scriptFaults = (csp: Directive): string[] => {
  const sources = effective(csp, 'script-src');
  if (!sources) return ['no script-src or default-src'];
  const faults: string[] = [];
  if (sources.includes("'unsafe-inline'")) faults.push("script-src allows 'unsafe-inline'");
  if (sources.includes("'unsafe-eval'")) faults.push("script-src allows 'unsafe-eval'");
  if (sources.includes('*')) faults.push("script-src allows '*'");
  if (sources.includes('data:') || sources.includes('blob:')) faults.push('script-src allows data: or blob:');
  return faults;
};

const imageFaults = (csp: Directive): string[] => {
  const sources = effective(csp, 'img-src');
  if (!sources) return ['no img-src or default-src'];
  return allows(sources, 'https://elsewhere.invalid/picture.png') ? ['img-src allows a picture from elsewhere'] : [];
};

const frameFaults = (csp: Directive, headers: Map<string, string>): string[] => {
  const faults: string[] = [];
  const ancestors = csp.get('frame-ancestors');
  if (!ancestors) faults.push('no CSP frame-ancestors');
  else if (allows(ancestors, 'https://elsewhere.invalid/')) faults.push('frame-ancestors allows any site');
  const frames = effective(csp, 'frame-src');
  if (!frames) faults.push('no frame-src or default-src');
  else if (allows(frames, 'https://elsewhere.invalid/')) faults.push('frame-src allows any site');
  const xfo = (headers.get('x-frame-options') ?? '').trim().toLowerCase();
  if (xfo !== 'deny' && xfo !== 'sameorigin') faults.push('no X-Frame-Options DENY or SAMEORIGIN');
  return faults;
};

const hstsFaults = (headers: Map<string, string>): string[] => {
  const hsts = headers.get('strict-transport-security') ?? '';
  const maxAge = Number(/max-age=(\d+)/i.exec(hsts)?.[1] ?? '0');
  return maxAge > 0 ? [] : ['no Strict-Transport-Security with max-age'];
};

const faultsFor = (headers: Map<string, string>): string[] => {
  const csp = cspOf(headers.get('content-security-policy'));
  return [
    ...hstsFaults(headers),
    ...(headers.has('content-security-policy') ? [] : ['no Content-Security-Policy']),
    ...scriptFaults(csp),
    ...imageFaults(csp),
    ...frameFaults(csp, headers),
  ];
};

describe('API-13', () => {
  it('has an address block for the web app and one for the website', () => {
    const addresses = sites().map((site) => site.address);
    expect(addresses.some((address) => !address.startsWith('www.'))).toBe(true);
    expect(addresses.some((address) => address.startsWith('www.'))).toBe(true);
  });

  it('gives every address HSTS, CSP and frame rules', () => {
    const found = sites();
    expect(found.length).toBeGreaterThanOrEqual(2);
    const faults = found.flatMap(({ address, headers }) => faultsFor(headers).map((fault) => `${address}: ${fault}`));
    expect(faults).toEqual([]);
  });

  it('stops an inline script on every address', () => {
    const faults = sites().flatMap(({ address, headers }) => {
      const csp = cspOf(headers.get('content-security-policy'));
      const sources = effective(csp, 'script-src');
      return sources?.includes("'unsafe-inline'") ? [`${address}: inline script allowed`] : [];
    });
    expect(faults).toEqual([]);
  });

  it('stops a picture from elsewhere on every address', () => {
    const faults = sites().flatMap(({ address, headers }) => {
      const csp = cspOf(headers.get('content-security-policy'));
      const sources = effective(csp, 'img-src');
      return sources && allows(sources, 'https://elsewhere.invalid/picture.png')
        ? [`${address}: picture from elsewhere allowed`]
        : [];
    });
    expect(faults).toEqual([]);
  });
});
