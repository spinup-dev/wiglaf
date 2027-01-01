// Runs before the page does. Time stands still, and goes on only when the check says so: clocks, timers, frames and every CSS or Web Animation.
// So a movement can be looked at after exactly 140 ms, as often as you like, on a slow machine too.
(() => {
  const real = { frame: window.requestAnimationFrame.bind(window), now: Date.now() };
  const FRAME = 8;
  let now = 0;
  let lastId = 0;
  const timers = new Map();
  let frames = new Map();
  const started = new Map();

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
  /** Each animation begins at the moment we first see it, and stands where the held clock says. */
  const begin = (animation) => {
    if (started.has(animation)) return;
    // Not its own clock: that one went on while the machine was busy.
    started.set(animation, now);
    animation.pause();
  };
  const place = (animation) => {
    const at = (now - started.get(animation)) * (animation.playbackRate || 1);
    const end = Number(animation.effect?.getComputedTiming().endTime ?? 0);
    if (Number.isFinite(end) && at >= end) animation.finish();
    else animation.currentTime = at;
  };
  const placeAnimations = () => {
    for (const animation of document.getAnimations()) {
      begin(animation);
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
      placeAnimations();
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
    placeAnimations();
  };
  window.hold = { to, now: () => now };
})();
