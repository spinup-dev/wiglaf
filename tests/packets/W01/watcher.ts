// Runs in the page before the app does, and sees each frame: what it says, where the signs of the left bar are, and how long it took.

/** A frame that comes from one thing that happened: 0 is the moment the page heard of it. */
export type Beat = { at: number; took: number };
export type Place = { at: number; bar: string; to: string; y: number };
declare global {
  interface Window {
    see: {
      /** Every word that can be seen now, also those only a screen reader gets. The name of a workspace in an open menu is a way, not a leftover. */
      words(): string[];
      /** From the next press or key on: what of `pattern` was still seen in each frame, until `collected` is asked for. */
      wordsAfterPress(pattern: string): void;
      wordsSeen(): { frames: number; seen: string[] };
      /** The frames of `ms` milliseconds after the next event of this kind. */
      beats(event: string, ms: number): Promise<Beat[]>;
      /** Where each sign of the left bar is, frame by frame, until `places` is asked for. */
      followSigns(): void;
      places(): Place[];
      /** When the page first showed what `selector` names, in ms since it was asked for. */
      shownAt(selector: string): Promise<number>;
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

  const beats = (event: string, ms: number): Promise<Beat[]> =>
    new Promise((done) => {
      const found: Beat[] = [];
      let heard = Number.POSITIVE_INFINITY;
      let last = 0;
      const hear = (): void => {
        heard = performance.now();
      };
      window.addEventListener(event, hear, { capture: true, once: true });
      const frame = (time: number): void => {
        if (time > heard) found.push({ at: time - heard, took: time - last });
        last = time;
        if (time - heard > ms) done(found);
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });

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

  const shownAt = (selector: string): Promise<number> =>
    new Promise((done) => {
      const isThere = (): boolean =>
        selector.split(' && ').every((one) => [...document.querySelectorAll(one)].some(isSeen));
      eachFrame(() => {
        if (!isThere()) return true;
        done(performance.now());
        return false;
      });
    });
  window.see = { words, wordsAfterPress, wordsSeen, beats, followSigns, places, shownAt };
};
