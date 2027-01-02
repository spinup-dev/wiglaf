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
  const native = {
    pause: Animation.prototype.pause,
    play: Animation.prototype.play,
    reverse: Animation.prototype.reverse,
  };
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
  // Browser time cannot advance a held effect. Re-anchor each play or reversal
  // at its position on the virtual clock, including a replay from either end.
  const resumeAt = (rate, offset, end) => {
    if (rate < 0) return offset <= 0 ? end : offset;
    return offset >= end ? 0 : offset;
  };
  const begin = (animation, end) => {
    const previous = started.get(animation);
    if (animation.playState === 'paused') return previous;
    if (previous && animation.playState === 'finished') return previous;
    const offset = previous?.position ?? 0;
    native.pause.call(animation);
    const state = { at: now, position: resumeAt(animation.playbackRate, offset, end) };
    started.set(animation, state);
    return state;
  };
  const atEnd = (rate, next, end) => (rate > 0 ? next >= end : rate < 0 && next <= 0);
  const still = (animation) => {
    const state = started.get(animation);
    if (!state || state.finished) return;
    state.at = now;
    animation.currentTime = state.position;
  };
  const move = (animation, state, end) => {
    const rate = animation.playbackRate;
    const next = state.position + (now - state.at) * rate;
    state.at = now;
    state.position = Math.min(end, Math.max(0, next));
    if (atEnd(rate, next, end)) {
      animation.finish();
      state.finished = true;
    } else animation.currentTime = next;
  };
  const place = (animation) => {
    if (stopped.has(animation)) return still(animation);
    const end = Number(animation.effect?.getComputedTiming().endTime ?? 0);
    const state = begin(animation, end);
    if (!state || state.finished) return;
    move(animation, state, end);
  };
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
