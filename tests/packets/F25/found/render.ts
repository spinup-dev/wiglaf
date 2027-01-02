// Loads the phone surfaces' TSX in Node with stand-ins for React Native, so a part can be drawn to a string.
// Only for the tests of this folder. React Native itself is Flow, which Vite can't parse.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as brand from '@app/brand';
import * as tokens from '@app/tokens';
import { transformWithOxc } from 'vite';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SURFACES = resolve(HERE, '../../../../packages/ui-mobile/surfaces');

type Props = Record<string, unknown> & { children?: React.ReactNode };
type AnyComponent = (props: Props) => React.ReactNode;

const shown = (props: Props): Record<string, string> => {
  const out: Record<string, string> = {};
  if (typeof props.className === 'string') out.className = props.className;
  if (typeof props.testID === 'string') out['data-testid'] = props.testID;
  if (typeof props.accessibilityRole === 'string') out['data-role'] = props.accessibilityRole;
  if (typeof props.accessibilityLabel === 'string') out['data-label'] = props.accessibilityLabel;
  if (props.accessibilityState) out['data-state'] = JSON.stringify(props.accessibilityState);
  if (props.accessibilityValue) out['data-value'] = JSON.stringify(props.accessibilityValue);
  if (typeof props.accessibilityLiveRegion === 'string') out['data-live'] = props.accessibilityLiveRegion;
  if (typeof props.numberOfLines === 'number') out['data-lines'] = String(props.numberOfLines);
  if (props.disabled) out['data-disabled'] = 'true';
  if (props.style) out['data-style'] = JSON.stringify(props.style);
  return out;
};

const element =
  (tag: string): AnyComponent =>
  (props) =>
    React.createElement(tag, shown(props), props.children);

const AnimatedView = element('rn-animated-view');
const AnimatedText = element('rn-animated-text');

const animated = { View: AnimatedView, Text: AnimatedText, createAnimatedComponent: (c: AnyComponent) => c };

const icon = (props: Props): React.ReactNode =>
  React.createElement('rn-icon', {
    ...(typeof props.testID === 'string' ? { 'data-testid': props.testID } : {}),
    ...(typeof props.size === 'number' ? { 'data-size': String(props.size) } : {}),
  });

const ICONS = new Proxy({} as Record<string, AnyComponent>, { get: () => icon });

const WORDS = JSON.parse(readFileSync(join(SURFACES, 'words/en.json'), 'utf8')) as Record<string, unknown>;
const wordOf = (path: string): string => {
  const bits = path.replace(/^surfaces\./, '').split('.');
  let at: unknown = WORDS;
  for (const bit of bits) at = typeof at === 'object' && at !== null ? (at as Record<string, unknown>)[bit] : undefined;
  return typeof at === 'string' ? at : path;
};

const MOCKS: Record<string, unknown> = {
  react: React,
  'react/jsx-runtime': jsxRuntime,
  'react-native': {
    View: element('rn-view'),
    Text: element('rn-text'),
    Pressable: element('rn-pressable'),
    Modal: (props: Props) =>
      props.visible === false ? null : React.createElement('rn-modal', shown(props), props.children),
    PanResponder: { create: (config: unknown) => config },
    StyleSheet: { create: (x: unknown) => x },
  },
  'react-native-reanimated': {
    default: animated,
    ...animated,
    useSharedValue: (value: unknown) => ({ value }),
    useAnimatedStyle: (make: () => unknown) => make(),
    useAnimatedReaction: () => undefined,
    useReducedMotion: () => false,
    withTiming: (to: unknown) => to,
    withRepeat: (to: unknown) => to,
    withSequence: (...to: unknown[]) => to,
    cancelAnimation: () => undefined,
    interpolateColor: (_p: number, _r: number[], colors: string[]) => colors[0],
    runOnJS: (fn: unknown) => fn,
    Easing: { bezier: () => () => 0 },
  },
  'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }) },
  'react-native-svg': new Proxy({ default: () => null } as Record<string, AnyComponent>, {
    get: (target, name) => (name in target ? target[String(name)] : () => null),
  }),
  uniwind: {
    useCSSVariable: (name: string) => (name === '--color-ink' ? '#15171C' : '#535964'),
    useUniwind: () => ({ theme: 'dark' }),
  },
  '@app/tokens': { ...tokens },
  '@app/tokens/phone': { ICONS },
  '@app/i18n': { say: (line: { say: string }) => wordOf(line.say) },
  '@app/brand': { ...brand },
};

const modules = new Map<string, { exports: Record<string, unknown> }>();
const sources = new Map<string, string>();

const readSources = (): Map<string, string> => {
  if (sources.size) return sources;
  for (const name of readdirSync(SURFACES)) {
    if (!name.endsWith('.ts') && !name.endsWith('.tsx')) continue;
    if (name.endsWith('.test.ts') || name === 'index.ts') continue;
    sources.set(name, readFileSync(join(SURFACES, name), 'utf8'));
  }
  return sources;
};

const toCjs = (code: string): string => {
  let out = code.replace(
    /^import\s+\{([^}]*)\}\s+from\s+["']([^"']+)["'];?/gm,
    (_all, names: string, spec: string) => {
      const fields = names
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const pair = /^(\w+)\s+as\s+(\w+)$/.exec(s);
          return pair ? `${pair[1]}: ${pair[2]}` : s;
        })
        .join(', ');
      return `const { ${fields} } = require(${JSON.stringify(spec)});`;
    },
  );
  out = out.replace(
    /^import\s+(\w+),\s*\{([^}]*)\}\s+from\s+["']([^"']+)["'];?/gm,
    (_all, name: string, names: string, spec: string) => {
      const fields = names
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const pair = /^(\w+)\s+as\s+(\w+)$/.exec(s);
          return pair ? `${pair[1]}: ${pair[2]}` : s;
        })
        .join(', ');
      return `const __mod_${name} = require(${JSON.stringify(spec)}); const ${name} = __mod_${name}.default ?? __mod_${name}; const { ${fields} } = __mod_${name};`;
    },
  );
  out = out.replace(
    /^import\s+(\w+)\s+from\s+["']([^"']+)["'];?/gm,
    (_all, name: string, spec: string) =>
      `const __mod_${name} = require(${JSON.stringify(spec)}); const ${name} = __mod_${name}.default ?? __mod_${name};`,
  );
  out = out.replace(
    /^import\s+\*\s+as\s+(\w+)\s+from\s+["']([^"']+)["'];?/gm,
    (_all, name: string, spec: string) => `const ${name} = require(${JSON.stringify(spec)});`,
  );
  const names: string[] = [];
  out = out.replace(/^export\s+(const|let|var|function|class)\s+(\w+)/gm, (_all, kind: string, name: string) => {
    names.push(name);
    return `${kind} ${name}`;
  });
  return `${out}\n${names.map((name) => `exports.${name} = ${name};`).join('\n')}`;
};

let prepared: Promise<void> | undefined;
const prepare = async (): Promise<void> => {
  if (prepared) return prepared;
  prepared = (async () => {
    for (const [key, source] of readSources()) {
      const result = await transformWithOxc(source, join(SURFACES, key), { jsx: { runtime: 'automatic' } });
      sources.set(key, toCjs(result.code));
    }
  })();
  return prepared;
};

const findFile = (from: string, spec: string): string => {
  const base = resolve(dirname(from), spec);
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`]) {
    try {
      readFileSync(candidate);
      if (sources.has(candidate.split('/').pop() ?? '')) return candidate;
    } catch {
      /* not that one */
    }
  }
  throw new Error(`no module ${spec} from ${from}`);
};

const loadFile = (file: string): Record<string, unknown> => {
  const key = `${file.split('/').pop() ?? ''}`;
  const from = join(SURFACES, key);
  const existing = modules.get(key);
  if (existing) return existing.exports;
  const holder = { exports: {} as Record<string, unknown> };
  modules.set(key, holder);
  const code = sources.get(key);
  if (code === undefined) throw new Error(`not read: ${file}`);
  const requireFrom = (spec: string): unknown => {
    if (spec.startsWith('.')) return loadFile(findFile(from, spec));
    if (spec in MOCKS) return MOCKS[spec];
    throw new Error(`no stand-in for ${spec}`);
  };
  const run = new Function('require', 'module', 'exports', code) as (
    require: (spec: string) => unknown,
    module: { exports: Record<string, unknown> },
    exports: Record<string, unknown>,
  ) => void;
  run(requireFrom, holder, holder.exports);
  return holder.exports;
};

/** One member of the phone kit, ready to draw. `name` is the file in packages/ui-mobile/surfaces. */
export const load = async <T = Record<string, unknown>>(name: string): Promise<T> => {
  await prepare();
  return loadFile(join(SURFACES, name)) as T;
};

/** Draws a part to a string of tags and classes. */
export const draw = async (name: string, member: string, props: Props): Promise<string> => {
  const all = await load<Record<string, AnyComponent>>(name);
  const Part = all[member];
  if (!Part) throw new Error(`${name} has no ${member}`);
  return renderToStaticMarkup(React.createElement(Part, props));
};

/** Every element of a drawn string, as its tag and attributes. */
export type DrawnNode = { tag: string; attrs: Record<string, string>; text: string };
export const nodesOf = (html: string): DrawnNode[] => {
  const out: DrawnNode[] = [];
  for (const match of html.matchAll(/<([a-z0-9-]+)([^>]*)>([^<]*)/g)) {
    const attrs: Record<string, string> = {};
    for (const attr of (match[2] ?? '').matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) attrs[attr[1] ?? ''] = attr[2] ?? '';
    out.push({ tag: match[1] ?? '', attrs, text: (match[3] ?? '').replaceAll('&amp;', '&').replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>') });
  }
  return out;
};

/** The text inside a drawn part. */
export const textOf = (html: string): string => html.replaceAll(/<[^>]+>/g, ' ').replaceAll(/\s+/g, ' ').trim();

export const classesOf = (html: string): string[] =>
  [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => (m[1] ?? '').split(/\s+/).filter(Boolean));
