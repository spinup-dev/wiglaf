// A small React Native in the browser: the same props, the same way of laying out, and real React. It stands in for
// 'react-native' while the phone parts are looked at, so that they can be pressed, measured and listened to without a phone.
import {
  type CSSProperties,
  createElement,
  type FC,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { clockwork, Easing, moving } from './animated.ts';
import { heard, settings } from './settings.ts';
import { css, flat, type Style } from './style.ts';

export { Easing };

type Props = Record<string, unknown> & { style?: unknown; children?: ReactNode };
type Layout = (event: { nativeEvent: { layout: { x: number; y: number; width: number; height: number } } }) => void;
type Pressed = { pressed: boolean };

/** What a screen reader gets, in the words of either of React Native's two ways to say it. */
const spoken = (p: Props): Style => ({
  accessible: p.accessible,
  role: p.accessibilityRole ?? p.role,
  label: p.accessibilityLabel ?? p['aria-label'],
  hint: p.accessibilityHint,
  value: p.accessibilityValue ?? (p['aria-valuetext'] ? { text: p['aria-valuetext'] } : undefined),
  state: {
    disabled: p['aria-disabled'],
    checked: p['aria-checked'],
    selected: p['aria-selected'],
    expanded: p['aria-expanded'],
    busy: p['aria-busy'],
    ...(p.accessibilityState as Style | undefined),
  },
  live: p.accessibilityLiveRegion ?? p['aria-live'],
  hidden: p.accessibilityElementsHidden ?? p['aria-hidden'],
  hiddenOnAndroid: p.importantForAccessibility === 'no-hide-descendants' || p['aria-hidden'],
  secret: p.secureTextEntry,
  slop: p.hitSlop,
});
const marks = (p: Props) => ({ 'data-part': p.testID as string | undefined, 'data-said': JSON.stringify(spoken(p)) });
const quiet = (p: Props): CSSProperties => (p.pointerEvents === 'none' ? { pointerEvents: 'none' } : {});
const useLayout = (told: Layout | undefined) => {
  const box = useRef<HTMLDivElement>(null);
  const tell = useRef(told);
  tell.current = told;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !tell.current) return undefined;
    const say = () => {
      const [x, y, width, height] = [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight];
      tell.current?.({ nativeEvent: { layout: { x, y, width, height } } });
    };
    const watch = new ResizeObserver(say);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return box;
};

const widthOf = (style: unknown): string => (flat(style).width === undefined ? 'view fits' : 'view');
export const View: FC<Props> = (p) => {
  const box = useLayout(p.onLayout as Layout | undefined);
  return (
    <div ref={box} {...marks(p)} className={widthOf(p.style)} style={{ ...css(p.style), ...quiet(p) }}>
      {p.children}
    </div>
  );
};
const ONE_LINE: CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
export const Text: FC<Props> = (p) => (
  <div {...marks(p)} className="text fits" style={{ ...css(p.style), ...(p.numberOfLines === 1 ? ONE_LINE : {}) }}>
    {p.children}
  </div>
);
const call = (told: unknown, event?: unknown) => (told as ((event?: unknown) => void) | undefined)?.(event);
export const Pressable: FC<Props> = (p) => {
  const box = useLayout(p.onLayout as Layout | undefined);
  const [pressed, setPressed] = useState(false);
  const isDown = useRef(false);
  const style = typeof p.style === 'function' ? (p.style as (now: Pressed) => unknown)({ pressed }) : p.style;
  const set = (next: boolean) => {
    if (p.disabled || isDown.current === next) return;
    isDown.current = next;
    setPressed(next);
    call(next ? p.onPressIn : p.onPressOut);
  };
  const finish = () => {
    const wasDown = isDown.current;
    set(false);
    if (wasDown) call(p.onPress);
  };
  const own = {
    ref: box,
    ...marks({ accessible: true, ...p }),
    'data-press': '',
    className: widthOf(style),
    style: css(style),
    tabIndex: p.disabled ? undefined : 0,
    onPointerDown: () => set(true),
    onPointerUp: finish,
    onPointerLeave: () => set(false),
    onKeyDown: (event: { key: string }) => event.key === 'Enter' && !p.disabled && call(p.onPress),
    onFocus: () => call(p.onFocus),
    onBlur: () => call(p.onBlur),
  };
  return createElement('div', own, p.children);
};
export const TextInput: FC<Props> = (p) => {
  const shared = {
    ...marks({ accessible: true, ...p }),
    value: p.value as string | undefined,
    placeholder: p.placeholder as string | undefined,
    disabled: p.editable === false,
    className: 'input',
    style: { ...css(p.style), '--hint': p.placeholderTextColor } as CSSProperties,
    onChange: (event: { target: { value: string } }) => call(p.onChangeText, event.target.value),
    onFocus: () => call(p.onFocus),
    onBlur: () => call(p.onBlur),
  };
  return p.multiline ? <textarea {...shared} /> : <input {...shared} type={p.secureTextEntry ? 'password' : 'text'} />;
};
export const Image: FC<Props> = (p) => (
  <img
    {...marks(p)}
    alt=""
    src={(p.source as { uri?: string }).uri}
    style={{ ...css(p.style), objectFit: p.resizeMode as 'cover' }}
    onLoad={() => call(p.onLoad)}
    onError={() => call(p.onError)}
  />
);
export const Modal: FC<Props> = (p) => {
  const back = p.onRequestClose as (() => void) | undefined;
  useEffect(() => (back ? BackHandler.addEventListener('hardwareBackPress', back).remove : undefined), [back]);
  return p.visible === false ? null : <div className="modal">{p.children}</div>;
};

export const Animated = { ...clockwork, View: moving(View), Text: moving(Text), Image: moving(Image) };
export const StyleSheet = { create: <T,>(all: T): T => all, flatten: flat, hairlineWidth: 1 };
export const Platform = { OS: 'android', select: (all: Style) => all.android ?? all.native ?? all.default };
export const I18nManager = { isRTL: settings.isRTL, getConstants: () => ({ isRTL: settings.isRTL }) };
export const useColorScheme = () => settings.scheme;
export const useWindowDimensions = () => ({
  width: innerWidth,
  height: innerHeight,
  fontScale: settings.fontScale,
  scale: 1,
});
export const BackHandler = {
  addEventListener: (_: string, told: () => unknown) => {
    heard.backs.push(told);
    return { remove: () => void heard.backs.splice(heard.backs.indexOf(told), 1) };
  },
};
export const AccessibilityInfo = {
  isReduceMotionEnabled: () => Promise.resolve(settings.isLessMotion),
  addEventListener: () => ({ remove: () => undefined }),
  announceForAccessibility: (words: string) => void heard.said.push(words),
  announceForAccessibilityWithOptions: (words: string) => void heard.said.push(words),
};
