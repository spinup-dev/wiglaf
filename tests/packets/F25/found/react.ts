// A small React for tests: it runs the phone parts with state, effects and refs, and no phone and no browser.
// React Native brings its own renderer, which needs a device. This one keeps the order that React promises:
// render, then refs, then effects, then once more for each state that was set.
import * as React from 'react';

/** One thing React Native would put on the glass, with the props it was given. */
export type Host = { type: string; props: Record<string, unknown>; kids: (Host | string)[]; parent?: Host };
type Effect = { deps?: readonly unknown[] | undefined; leave?: () => void };
type Part = { slots: unknown[]; queue: (() => void)[] };
type Draw = (props: Record<string, unknown>) => unknown;

const isSame = (a?: readonly unknown[], b?: readonly unknown[]): boolean =>
  a !== undefined && b !== undefined && a.length === b.length && a.every((x, at) => Object.is(x, b[at]));

export class Mounted {
  root: Host = { type: 'root', props: {}, kids: [] };
  /** What took the focus, by ref.focus() or by the screen reader's own call. */
  readonly focused: unknown[] = [];
  private parts = new Map<string, Part>();
  private seen = new Set<string>();
  private part: Part = { slots: [], queue: [] };
  private cursor = 0;
  private isStale = true;
  private element: unknown = null;

  show(element: unknown): void {
    this.element = element;
    this.isStale = true;
    this.flush();
  }

  /** Renders until nothing asks for more. 50 rounds are an endless loop, as in React. */
  flush(): void {
    for (let round = 0; this.isStale; round += 1) {
      if (round > 50) throw new Error('Too many re-renders');
      this.isStale = false;
      this.seen = new Set();
      this.root = { type: 'root', props: {}, kids: [] };
      this.root.kids = this.draw(this.element, 'root', this.root);
      this.leaveUnseen();
      for (const part of [...this.parts.values()].reverse()) for (const run of part.queue.splice(0)) run();
    }
  }

  private leaveUnseen(): void {
    for (const [path, part] of this.parts) {
      if (this.seen.has(path)) continue;
      for (const slot of part.slots) (slot as Effect | undefined)?.leave?.();
      this.parts.delete(path);
    }
  }

  private draw(node: unknown, path: string, parent: Host): (Host | string)[] {
    if (node === null || node === undefined || typeof node === 'boolean') return [];
    if (Array.isArray(node)) return node.flatMap((kid, at) => this.draw(kid, `${path}.${keyOf(kid) ?? at}`, parent));
    if (!React.isValidElement<Record<string, unknown>>(node)) return [String(node)];
    const { type, props } = node;
    if (type === React.Fragment) return this.draw(props.children, `${path}.f`, parent);
    if (typeof type === 'string') return [this.host(type, props, { path, parent })];
    if (typeof type === 'function') return this.draw(this.run(type as Draw, props, path), `${path}>`, parent);
    throw new Error(`Element type is invalid: expected a string or a function but got: ${String(type)}, in ${path}`);
  }

  private host(type: string, props: Record<string, unknown>, at: { path: string; parent: Host }): Host {
    const host: Host = { type, props, kids: [], parent: at.parent };
    const ref = props.ref as { current: unknown } | ((to: unknown) => void) | undefined;
    const handle = { host, focus: () => this.focused.push(host) };
    if (typeof ref === 'function') ref(handle);
    else if (ref) ref.current = handle;
    if (type !== 'Modal' || props.visible !== false) host.kids = this.draw(props.children, `${at.path}/${type}`, host);
    return host;
  }

  private run(type: Draw, props: Record<string, unknown>, at: string): unknown {
    const path = `${at}<${type.name}`;
    const before = [this.part, this.cursor] as const;
    this.part = this.parts.get(path) ?? { slots: [], queue: [] };
    this.cursor = 0;
    this.parts.set(path, this.part);
    this.seen.add(path);
    const drawn = type(props);
    [this.part, this.cursor] = before;
    return drawn;
  }

  private slot<T>(make: () => T): { part: Part; at: number; value: T } {
    const at = this.cursor;
    this.cursor += 1;
    if (at >= this.part.slots.length) this.part.slots.push(make());
    return { part: this.part, at, value: this.part.slots[at] as T };
  }

  private useState = <T>(first: T | (() => T)): [T, (next: T | ((old: T) => T)) => void] => {
    const { part, at, value } = this.slot(() => (typeof first === 'function' ? (first as () => T)() : first));
    const set = (next: T | ((old: T) => T)): void => {
      const now = part.slots[at] as T;
      const then = typeof next === 'function' ? (next as (old: T) => T)(now) : next;
      if (Object.is(now, then)) return;
      part.slots[at] = then;
      this.isStale = true;
    };
    return [value, set];
  };

  private useEffect = (enter: () => unknown, deps?: readonly unknown[]): void => {
    const { part, at, value } = this.slot<Effect>(() => ({}));
    const isFirst = !('deps' in value);
    if (!isFirst && isSame(value.deps, deps)) return;
    part.slots[at] = { ...value, deps };
    part.queue.push(() => {
      value.leave?.();
      const leave = enter();
      part.slots[at] = { deps, ...(typeof leave === 'function' ? { leave } : {}) };
    });
  };

  private useMemo = <T>(make: () => T, deps?: readonly unknown[]): T => {
    const { part, at, value } = this.slot(() => ({ made: make(), deps }));
    if (isSame(value.deps, deps)) return value.made;
    const next = { made: make(), deps };
    part.slots[at] = next;
    return next.made;
  };

  /** What `import ... from 'react'` gives the parts. */
  readonly react = {
    ...React,
    useState: this.useState,
    useEffect: this.useEffect,
    useLayoutEffect: this.useEffect,
    useMemo: this.useMemo,
    useCallback: <T>(fn: T, deps?: readonly unknown[]): T => this.useMemo(() => fn, deps),
    useRef: <T>(first: T): { current: T } => this.slot(() => ({ current: first })).value,
    useId: (): string => this.slot(() => `:r${this.parts.size}:`).value,
  };
}

const keyOf = (node: unknown): string | null => (React.isValidElement(node) ? node.key : null);
