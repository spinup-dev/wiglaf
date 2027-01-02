// Runs in the page before the app does, and sees each frame: what it says, where the signs of the left bar are, and how long it took.

export type Place = { at: number; bar: string; to: string; y: number };
declare global {
  interface Window {
    see: {
      /** Every word that can be seen now, also those only a screen reader gets. The name of a workspace in an open menu is a way, not a leftover. */
      words(): string[];
      /** From the next press or key on: what of `pattern` was still seen in each frame, until `collected` is asked for. */
      wordsAfterPress(pattern: string): void;
      wordsSeen(): { frames: number; seen: string[] };
      /** Writes down in the browser's own record (trace.ts) the next event of this kind, and each frame of `ms` milliseconds after it. */
      recordNext(event: string, ms: number): void;
      /** When those frames are over. */
      recorded(): Promise<void>;
      /** Where each sign of the left bar is, frame by frame, until `places` is asked for. */
      followSigns(): void;
      places(): Place[];
      /** Writes down in the record when the page first showed all that `selectors` name. */
      recordShown(selectors: string[]): Promise<void>;
    };
  }
}

export const watcher = (): void => {
  const isSeen = (el: Element): boolean =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  const SAID = ['aria-label', 'aria-description', 'title', 'alt', 'placeholder', 'value'];
  const ownWords = (el: Element): string[] => [
    ...[...el.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent ?? ''),
    ...SAID.map((name) => el.getAttribute(name) ?? ''),
    el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : '',
  ];
  const words = (): string[] => {
    const all = [...(document.body?.querySelectorAll('*') ?? [])].filter(
      (el) => !el.closest('script, style, [role="menu"]') && isSeen(el),
    );
    return [document.title, ...all.flatMap(ownWords)].map((word) => word.trim()).filter(Boolean);
  };
  /** Once for each frame that was drawn: after everything that the frame itself still changed. */
  const eachFrame = (look: (time: number) => boolean): void => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }) => {
      if (look(data)) requestAnimationFrame((time) => port2.postMessage(time));
    };
    requestAnimationFrame((time) => port2.postMessage(time));
  };

  let after = { isOn: false, frames: 0, seen: new Set<string>() };
  const wordsAfterPress = (pattern: string): void => {
    const now = { isOn: true, frames: 0, seen: new Set<string>() };
    after = now;
    const wanted = new RegExp(pattern, 'i');
    const begin = (): void => {
      window.removeEventListener('click', begin, true);
      eachFrame(() => {
        now.frames += 1;
        for (const word of words()) if (wanted.test(word)) now.seen.add(word);
        return now.isOn;
      });
    };
    window.addEventListener('click', begin, true);
  };
  const wordsSeen = () => {
    after.isOn = false;
    return { frames: after.frames, seen: [...after.seen] };
  };

  let over = Promise.resolve();
  const recordNext = (event: string, ms: number): void => {
    over = new Promise((done) => {
      const begin = (): void => {
        const from = performance.now();
        performance.mark('w01:begin');
        const frame = (): void => {
          performance.mark('w01:frame');
          if (performance.now() - from < ms) requestAnimationFrame(frame);
          else done();
        };
        requestAnimationFrame(frame);
      };
      window.addEventListener(event, begin, { capture: true, once: true });
    });
  };

  let follows = { isOn: false, places: [] as Place[] };
  const signs = (time: number): Place[] =>
    [...document.querySelectorAll('[data-part="sidebar"] a[href], [data-part="rail"] a[href]')].flatMap((link) => {
      const sign = link.querySelector('[data-icon], svg, img');
      if (!sign || !isSeen(sign) || link.matches('[data-part="account"]')) return [];
      const { top, height } = sign.getBoundingClientRect();
      const bar = link.closest('[data-part]')?.getAttribute('data-part') ?? '';
      return [{ at: time, bar, to: link.getAttribute('href') ?? '', y: top + height / 2 }];
    });
  const followSigns = (): void => {
    const now = { isOn: true, places: [] as Place[] };
    follows = now;
    eachFrame((time) => {
      now.places.push(...signs(time));
      return now.isOn;
    });
  };
  const places = (): Place[] => {
    follows.isOn = false;
    return follows.places;
  };

  const recordShown = (selectors: string[]): Promise<void> =>
    new Promise((done) => {
      const isThere = (one: string): boolean => [...document.querySelectorAll(one)].some(isSeen);
      eachFrame(() => {
        if (!selectors.every(isThere)) return true;
        performance.mark('w01:shown');
        done();
        return false;
      });
    });
  window.see = {
    words,
    wordsAfterPress,
    wordsSeen,
    recordNext,
    recorded: () => over,
    followSigns,
    places,
    recordShown,
  };
};
