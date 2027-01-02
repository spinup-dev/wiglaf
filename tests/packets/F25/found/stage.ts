// A stage for one phone part: a small React, a clock that the test moves, and stand-ins for React Native,
// Reanimated, Uniwind and the safe area. What a stand-in does is what the real package does, and no more.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as brand from '@app/brand';
import * as tokens from '@app/tokens';
import { createElement } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { Clock, Shared } from './clock.ts';
import { type Exports, openSurfaces, SURFACES } from './load.ts';
import { type Host, Mounted } from './react.ts';

export type { Host };

type Props = Record<string, unknown>;
type Gesture = { dx: number; dy: number; vx: number; vy: number };
type Pan = Record<string, ((event: unknown, gesture: Gesture) => unknown) | undefined>;
export type Options = { hasLessMotion?: boolean; isRtl?: boolean; fontScale?: number };

/** The home line and the top line of the phone in the drawings. */
export const INSETS = { top: 47, bottom: 34, left: 0, right: 0 };

/** Anything a package has that a part only puts on the glass: its own name becomes the host's. */
const hostsOf = (known: Exports): Exports =>
  new Proxy(known, { get: (all, name) => (name in all ? all[String(name)] : String(name)) });

const words = Object.fromEntries(
  ['en', 'hi'].map((language) => [
    language,
    JSON.parse(readFileSync(join(SURFACES, `words/${language}.json`), 'utf8')),
  ]),
) as Record<string, unknown>;

const say = ({ say: key }: { say: string }, reader: { language: string }): string => {
  const path = key.replace(/^surfaces\./, '').split('.');
  const found = path.reduce<unknown>((at, name) => (at as Exports | undefined)?.[name], words[reader.language]);
  return typeof found === 'string' ? found : key;
};

export class Stage {
  readonly clock = new Clock();
  private readonly mounted = new Mounted();
  private readonly options: Options;
  private readonly backs: (() => boolean)[] = [];
  /** What the screen reader was told to say, by AccessibilityInfo. */
  readonly announced: string[] = [];
  private open: (file: string) => Exports = () => ({});

  static async with(options: Options = {}): Promise<Stage> {
    const stage = new Stage(options);
    stage.clock.hasLessMotion = options.hasLessMotion ?? false;
    const packages = stage.packages();
    const find = (name: string): unknown => packages[name] ?? hostsOf({});
    stage.open = await openSurfaces(find, { ...stage.clock.globals });
    return stage;
  }

  private constructor(options: Options) {
    this.options = options;
  }

  private packages(): Record<string, Exports> {
    return {
      react: this.mounted.react as unknown as Exports,
      'react/jsx-runtime': jsxRuntime,
      'react-native': this.native(),
      'react-native-reanimated': this.reanimated(),
      'react-native-worklets': {
        scheduleOnRN: (run: (...with_: unknown[]) => void, ...given: unknown[]) => run(...given),
      },
      'react-native-safe-area-context': hostsOf({ useSafeAreaInsets: () => INSETS }),
      'react-native-svg': hostsOf({ default: 'Svg' }),
      uniwind: { useCSSVariable: (name: string) => name, useUniwind: () => ({ theme: 'dark' }) },
      '@app/tokens': { ...tokens },
      '@app/tokens/phone': { ICONS: hostsOf({}) },
      '@app/i18n': { say },
      '@app/brand': { ...brand },
    };
  }

  private native(): Exports {
    const { fontScale = 1, isRtl = false } = this.options;
    const focus = (on: unknown): number => this.mounted.focused.push(on);
    const size = { width: 390, height: 844, fontScale, scale: 3 };
    return hostsOf({
      PanResponder: { create: (pan: Pan) => ({ panHandlers: { pan } }) },
      StyleSheet: { create: (styles: unknown) => styles, absoluteFill: { position: 'absolute' } },
      Platform: { OS: 'android', select: (by: Exports) => by.android ?? by.default },
      I18nManager: { isRTL: isRtl, getConstants: () => ({ isRTL: isRtl }) },
      Dimensions: { get: () => size },
      useWindowDimensions: () => size,
      PixelRatio: { getFontScale: () => fontScale },
      Keyboard: { addListener: () => ({ remove: () => undefined }), dismiss: () => undefined },
      BackHandler: { addEventListener: (_name: string, run: () => boolean) => this.listen(run) },
      findNodeHandle: (on: unknown) => on,
      AccessibilityInfo: {
        announceForAccessibility: (text: string) => this.announced.push(text),
        setAccessibilityFocus: focus,
        sendAccessibilityEvent: focus,
      },
    });
  }

  private listen(run: () => boolean): { remove: () => void } {
    this.backs.push(run);
    return { remove: () => void this.backs.splice(this.backs.indexOf(run), 1) };
  }

  private reanimated(): Exports {
    const { react } = this.mounted;
    const clock = this.clock;
    const moving = (type: string): string => `Animated.${type}`;
    return hostsOf({
      default: new Proxy(
        {},
        { get: (_all, name) => (name === 'createAnimatedComponent' ? moving : moving(String(name))) },
      ),
      ...clock.moves,
      useSharedValue: (first: number) => react.useRef(new Shared(clock, first)).current,
      useAnimatedStyle: (style: () => unknown) => style,
      useDerivedValue: (make: () => unknown) => ({
        get value(): unknown {
          return make();
        },
      }),
      useAnimatedReaction: (look: () => unknown, act: (seen: unknown) => void) =>
        react.useEffect(() => clock.watch(() => act(look())), []),
      useReducedMotion: () => this.options.hasLessMotion ?? false,
      cancelAnimation: (shared: Shared) => {
        shared.value = Number(shared.value);
      },
      // How far along, from 0 to 1. The test compares it with the share of the way in motion.json.
      interpolateColor: (at: number, [from = 0, to = 1]: number[]) => (at - from) / (to - from),
      runOnJS: (run: unknown) => run,
    });
  }

  /** One file of the kit, with what it exports. */
  file(name: string): Exports {
    return this.open(name);
  }

  /** Draws a part, or draws it again with other props. */
  show(file: string, part: string, props: Props = {}): this {
    const drawn = this.open(file)[part];
    if (typeof drawn !== 'function') throw new Error(`${file} exports no ${part}`);
    this.mounted.show(createElement(drawn as () => null, props));
    return this;
  }

  /** Draws a component that is already there, such as a state or a scene of drawn.tsx. */
  draw(component: () => unknown): this {
    this.mounted.show(createElement(component as () => null));
    return this;
  }

  settle = (): void => this.mounted.flush();

  pass(ms: number): this {
    this.clock.pass(ms, this.settle);
    return this;
  }

  get hosts(): Host[] {
    const all = (host: Host): Host[] => [
      host,
      ...host.kids.flatMap((kid) => (typeof kid === 'string' ? [] : all(kid))),
    ];
    return all(this.mounted.root).slice(1);
  }

  get focused(): unknown[] {
    return this.mounted.focused;
  }

  has(id: string): boolean {
    return this.hosts.some((host) => host.props.testID === id);
  }

  the(id: string): Host {
    const found = this.hosts.find((host) => host.props.testID === id);
    if (!found) throw new Error(`Nothing on the stage has the testID ${id}`);
    return found;
  }

  press(id: string): void {
    (this.the(id).props.onPress as (() => void) | undefined)?.();
    this.settle();
  }

  /** Android's back: an open Modal hears it first, then the newest listener that answers true. */
  back(): boolean {
    const modal = this.hosts.findLast((host) => host.type === 'Modal' && host.props.visible !== false);
    const asked = modal?.props.onRequestClose as (() => void) | undefined;
    asked?.();
    const isHeard = asked !== undefined || this.backs.toReversed().some((run) => run() === true);
    this.settle();
    return isHeard;
  }

  /** A finger that goes down `dy` in 200 ms, and is let go there, or taken away by the system. */
  pull(dy: number, end: 'released' | 'taken' = 'released'): boolean {
    const pan = this.hosts.find((host) => host.props.pan)?.props.pan as Pan | undefined;
    const at = (part: number): Gesture => ({ dx: 0, dy: dy * part, vx: 0, vy: 0.1 });
    if (!pan) return false;
    const asks = [pan.onStartShouldSetPanResponder, pan.onMoveShouldSetPanResponder];
    if (!asks.some((ask) => ask?.({}, at(1)) === true)) return false;
    pan.onPanResponderGrant?.({}, at(0));
    for (const part of [0.25, 0.5, 0.75, 1]) {
      pan.onPanResponderMove?.({}, at(part));
      this.pass(48);
    }
    if (end === 'released') pan.onPanResponderRelease?.({}, { ...at(1), vy: 0 });
    else if (pan.onPanResponderTerminationRequest?.({}, at(1)) !== false) pan.onPanResponderTerminate?.({}, at(1));
    this.settle();
    return true;
  }

  /** Tells every part that asks for it how big it came out. */
  measure(height: number): void {
    const event = { nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } };
    for (const host of this.hosts) (host.props.onLayout as ((event: unknown) => void) | undefined)?.(event);
    this.settle();
  }
}
