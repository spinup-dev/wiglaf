// Runs before the page does. Time stands still, and goes on only when the check says so: clocks, timers, frames and every CSS or Web Animation.
// So a movement can be looked at after exactly 140 ms, as often as you like, on a slow machine too.
(() => {
  const real = { frame: window.requestAnimationFrame.bind(window), now: Date.now() };
  const FRAME = 8;
  let now = 0;
  let lastId = 0;
  const timers = new Map();
  let frames = new Map();
  const started = new WeakMap();
  const stopped = new WeakSet();
  const accessor = (of, prop) => Object.getOwnPropertyDescriptor(of.prototype, prop);
  const native = {
    pause: Animation.prototype.pause,
    play: Animation.prototype.play,
    reverse: Animation.prototype.reverse,
    finish: Animation.prototype.finish,
    cancel: Animation.prototype.cancel,
    startTime: accessor(Animation, 'startTime'),
    currentTime: accessor(Animation, 'currentTime'),
    timelineTime: accessor(AnimationTimeline, 'currentTime'),
  };

  const RealDate = Date;
  class HeldDate extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [real.now + now]));
    }
    static now() {
      return real.now + now;
    }
  }
  window.Date = HeldDate;
  performance.now = () => now;
  const add =
    (every) =>
    (run, wait = 0, ...args) => {
      lastId += 1;
      timers.set(lastId, {
        at: now + Math.max(every ? 1 : 0, Number(wait) || 0),
        every: every ? Math.max(1, Number(wait) || 0) : 0,
        run: () => (typeof run === 'function' ? run(...args) : undefined),
      });
      return lastId;
    };
  window.setTimeout = add(false);
  window.setInterval = add(true);
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  window.requestAnimationFrame = (run) => {
    lastId += 1;
    frames.set(lastId, run);
    return lastId;
  };
  window.cancelAnimationFrame = (id) => void frames.delete(id);

  const runTimers = () => {
    for (const [id, timer] of [...timers].filter(([, t]) => t.at <= now).sort(([, a], [, b]) => a.at - b.at)) {
      if (!timers.has(id)) continue;
      if (timer.every) timer.at += timer.every;
      else timers.delete(id);
      timer.run();
    }
  };
  const runFrames = () => {
    const due = frames;
    frames = new Map();
    for (const run of due.values()) run(now);
  };
  const endOf = (animation) => Number(animation.effect?.getComputedTiming().endTime ?? 0);
  const atEnd = (rate, next, end) => (rate > 0 ? next >= end : rate < 0 && next <= 0);
  /** Stands a held animation where it is now. Before its beginning it waits, and past its end it has ended, at the moment it got there. */
  const put = (animation, next) => {
    const end = endOf(animation);
    const rate = animation.playbackRate;
    const finished = atEnd(rate, next, end);
    const position = finished ? Math.min(end, Math.max(0, next)) : next;
    started.set(animation, { at: finished ? now - (next - position) / rate : now, position, finished });
    if (finished) native.finish.call(animation);
    else native.currentTime.set.call(animation, position);
  };
  // Browser time cannot advance a held effect. Re-anchor each play or reversal
  // at its position on the virtual clock, including a replay from either end.
  const resumeAt = (rate, offset, end) => {
    if (rate < 0) return offset <= 0 || offset > end ? end : offset;
    return offset < 0 || offset >= end ? 0 : offset;
  };
  const begin = (animation) => {
    const previous = started.get(animation);
    if (animation.playState === 'paused') return previous;
    if (previous && animation.playState === 'finished') return previous;
    native.pause.call(animation);
    return { at: now, position: resumeAt(animation.playbackRate, previous?.position ?? 0, endOf(animation)) };
  };
  const still = (animation) => {
    const state = started.get(animation);
    if (!state || state.finished) return;
    state.at = now;
    native.currentTime.set.call(animation, state.position);
  };
  const place = (animation) => {
    if (stopped.has(animation)) return still(animation);
    const state = begin(animation);
    if (!state || state.finished) return;
    put(animation, state.position + (now - state.at) * animation.playbackRate);
  };

  // What the page itself does to an animation counts on the held clock too. Motion starts each of its own by
  // `animation.startTime = performance.now()`, and the browser would hold that against a clock that never stood still.
  const isTimed = (animation) => animation.timeline === document.timeline;
  Animation.prototype.pause = function () {
    stopped.add(this);
    return native.pause.call(this);
  };
  Animation.prototype.play = function () {
    stopped.delete(this);
    return native.play.call(this);
  };
  Animation.prototype.reverse = function () {
    stopped.delete(this);
    return native.reverse.call(this);
  };
  Animation.prototype.finish = function () {
    native.finish.call(this);
    stopped.delete(this);
    started.set(this, { at: now, position: this.playbackRate > 0 ? endOf(this) : 0, finished: true });
  };
  Animation.prototype.cancel = function () {
    stopped.delete(this);
    started.delete(this);
    return native.cancel.call(this);
  };
  const startOf = (animation) => {
    if (stopped.has(animation)) return null;
    const state = started.get(animation);
    if (state) return state.at - (animation.playbackRate ? state.position / animation.playbackRate : 0);
    const at = native.startTime.get.call(animation);
    return at === null ? null : at - native.timelineTime.get.call(document.timeline) + now;
  };
  const startAt = (animation, at) => {
    const rate = animation.playbackRate;
    stopped.delete(animation);
    native.pause.call(animation);
    put(animation, rate ? (now - at) * rate : (started.get(animation)?.position ?? 0));
  };
  Object.defineProperty(Animation.prototype, 'startTime', {
    ...native.startTime,
    get() {
      return isTimed(this) ? startOf(this) : native.startTime.get.call(this);
    },
    set(at) {
      if (isTimed(this) && typeof at === 'number') return startAt(this, at);
      // Without a start it stands still, until it is played or gets one.
      if (at === null) stopped.add(this);
      native.startTime.set.call(this, at);
    },
  });
  /** Nobody has played it yet, or a style holds it still. One that we hold is known to `started`. */
  const isAtRest = (animation) => !started.has(animation) && ['idle', 'paused'].includes(animation.playState);
  const seek = (animation, position) => {
    if (isAtRest(animation)) stopped.add(animation);
    native.pause.call(animation);
    if (!stopped.has(animation)) return put(animation, position);
    started.set(animation, { at: now, position, finished: false });
    native.currentTime.set.call(animation, position);
  };
  Object.defineProperty(Animation.prototype, 'currentTime', {
    ...native.currentTime,
    set(position) {
      if (isTimed(this) && typeof position === 'number') seek(this, position);
      else native.currentTime.set.call(this, position);
    },
  });
  Object.defineProperty(AnimationTimeline.prototype, 'currentTime', {
    ...native.timelineTime,
    get() {
      return this === document.timeline ? now : native.timelineTime.get.call(this);
    },
  });

  const placeAnimations = async () => {
    for (const animation of document.getAnimations()) {
      // reverse() commits its pending rate only once the browser is ready.
      if (started.has(animation) && animation.pending && animation.playState === 'running') await animation.ready;
      place(animation);
    }
  };
  const turn = () =>
    new Promise((done) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = done;
      port2.postMessage(0);
    });
  const settle = async (times = 3) => {
    for (let i = 0; i < times; i += 1) {
      runTimers();
      runFrames();
      await placeAnimations();
      await turn();
    }
  };
  const to = async (ms) => {
    await settle();
    while (now < ms) {
      const next = Math.min(ms, now + FRAME, ...[...timers.values()].map((t) => t.at).filter((at) => at > now));
      now = next;
      await settle(1);
    }
    await settle();
    await new Promise((done) => real.frame(() => real.frame(done)));
    await placeAnimations();
  };
  window.hold = { to, now: () => now };
})();
