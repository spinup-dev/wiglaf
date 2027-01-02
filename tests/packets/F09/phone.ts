// Opens the phone's door without a phone. React Native doesn't run in Node, so the door is bundled with a small stand-in for it
// and its libraries: a View is a tag, a Pressable is a button that remembers its onPress. So what's drawn and pressed is real, and
// only how it looks isn't. F18 looks at that, in an emulator.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { createElement, ReactNode } from 'react';
import { build, type Plugin } from 'vite';
import { HERE, opened, type PhoneDoor, pathOf } from './built.ts';
import { drawer } from './draw.ts';

/** Everything that only a phone has. */
const NATIVE = /^(react-native|uniwind|expo|@expo|@shopify|@gorhom|@lodev09)([/-].*)?$/;
const STAND_IN = `
const React = require('react');
const presses = (globalThis.f09Presses = []);
const shown = ({ children, testID, accessibilityLabel }) => ({ 'data-testid': testID, 'aria-label': accessibilityLabel,
  children: typeof children === 'function' ? children({ pressed: false }) : children });
const view = (tag) => function (props) { return React.createElement(tag, shown(props)); };
const press = (props) => React.createElement('button', { ...shown(props), 'data-press': presses.push(props.onPress) - 1 });
const still = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : still), apply: () => still, construct: () => still });
// Any name with a capital may be a tag, a class or a bag of functions: Svg, Animated, Easing. So it's all of them, and React sees a plain component.
const REACT = /^(prototype|defaultProps|propTypes|contextTypes?|childContextTypes|getDerivedStateFromProps|displayName|type|render|compare)$/;
const any = (tag, also = {}) => new Proxy(view(tag), {
  construct: () => still,
  get: (_, key) => also[key] ?? (typeof key === 'symbol' || REACT.test(key) || key === '$$typeof' ? undefined : /^[A-Z]/.test(key) ? any('div') : still),
});
const Animated = any('div', { Text: view('span') });
const known = {
  Animated, createAnimatedComponent: (Part) => Part, Text: view('span'), View: view('div'), Pressable: press, TouchableOpacity: press,
  StyleSheet: { create: (all) => all, flatten: (one) => one, absoluteFill: {}, hairlineWidth: 1 },
  Platform: { OS: 'ios', select: (ways) => ways.ios ?? ways.native ?? ways.default },
  AccessibilityInfo: { isReduceMotionEnabled: async () => true, addEventListener: () => ({ remove() {} }) },
  Appearance: { getColorScheme: () => 'dark', addChangeListener: () => ({ remove() {} }) },
  useColorScheme: () => 'dark', useReducedMotion: () => true,
  useWindowDimensions: () => ({ width: 390, height: 844, scale: 1, fontScale: 1 }),
  useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
  withUniwind: (Part) => Part,
};
// The bundler copies the names it finds here, and looks up any other one behind them.
const others = new Proxy({}, { get: (_, key) => (/^[A-Z]/.test(String(key)) ? any('div') : still) });
// And it gives all of this as the default: Animated of Reanimated, or Svg.
module.exports = new Proxy(Object.assign(view('div'), known), { get: (all, key) => all[key] ?? Animated[key], getPrototypeOf: () => others });
`;
const WORDS = pathToFileURL(join(HERE, 'packages/i18n/index.ts')).href;
const standIn: Plugin = {
  name: 'f09-stand-in',
  enforce: 'pre',
  resolveId: (id) => {
    // It reads its words from a file beside itself, so it stays where it is.
    if (/^@app\/i18n$|\/i18n\/index\.ts$/.test(id)) return { id: WORDS, external: true };
    return NATIVE.test(id) ? '\0f09-native.cjs' : undefined;
  },
  load: (id) => (id === '\0f09-native.cjs' ? STAND_IN : undefined),
};

interface Bundle {
  createElement: typeof createElement;
  renderToStaticMarkup(what: ReactNode): string;
  kit: object;
}
const bundled = async (): Promise<Bundle> => {
  const door = pathOf('phone/index.tsx');
  const from = createRequire(import.meta.url);
  const folderOf = (name: string) => dirname(from.resolve(`${name}/package.json`));
  const outDir = join(HERE, 'test-results/f09-phone');
  const entry = join(outDir, 'entry.js');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    entry,
    `export { createElement } from 'react';
export { renderToStaticMarkup } from 'react-dom/server';
export * as kit from ${JSON.stringify(door)};
`,
  );
  await build({
    configFile: false,
    root: HERE,
    logLevel: 'error',
    plugins: [standIn],
    // One React for the kit and for what draws it.
    resolve: { alias: { react: folderOf('react'), 'react-dom': folderOf('react-dom') } },
    ssr: { noExternal: true },
    build: {
      ssr: entry,
      outDir,
      emptyOutDir: false,
      minify: false,
      rollupOptions: { output: { entryFileNames: 'phone.mjs' } },
    },
  });
  return (await import(pathToFileURL(join(outDir, 'phone.mjs')).href)) as Bundle;
};

let once: Promise<Bundle> | undefined;
export const phoneDrawer = async () => {
  once ??= bundled();
  const { kit: found, ...react } = await once;
  const kit = opened<PhoneDoor>('phone/index.tsx', found, ['BlockKitProvider', 'ItemSlot', 'Slot', 'PhoneCard']);
  return {
    ...drawer(react, kit),
    PhoneCard: kit.PhoneCard,
    /** Presses the button with these words in what was just drawn. */
    press: (markup: string, label: string): void => {
      const all = [...markup.matchAll(/<button[^>]*data-press="(\d+)"[^>]*>([\s\S]*?)<\/button>/g)];
      const at = all.find(([whole]) => whole.includes(label))?.[1];
      if (at === undefined) throw new Error(`expect(button) to be there, and nothing to press says "${label}"`);
      const { f09Presses } = globalThis as unknown as { f09Presses: (() => void)[] };
      f09Presses[Number(at)]?.();
    },
  };
};
