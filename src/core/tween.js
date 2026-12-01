// Promise-based tweens, advanced by the main loop so they pause with it.
export const ease = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
};

export function createTweens() {
  let list = [];

  function add(item) {
    return new Promise((resolve) => list.push({ ...item, t: -item.delay, resolve }));
  }

  return {
    /**
     * Tween numeric properties of obj. onUpdate(k) gets the eased 0..1 amount.
     * @returns {Promise<void>} resolves when done, or at once when killAll() is called
     */
    to(obj, props, { duration = 0.5, ease: fn = ease.inOut, delay = 0, onUpdate } = {}) {
      return add({ obj, props, from: null, duration, fn, delay, onUpdate });
    },
    wait(seconds) {
      return add({ duration: seconds, delay: 0 });
    },
    update(dt) {
      const current = list;
      list = [];
      for (const tw of current) {
        tw.t += dt;
        if (tw.t < 0) {
          list.push(tw);
          continue;
        }
        const k = tw.duration > 0 ? Math.min(tw.t / tw.duration, 1) : 1;
        if (tw.obj) {
          if (!tw.from) {
            tw.from = {};
            for (const key in tw.props) tw.from[key] = tw.obj[key];
          }
          const e = tw.fn(k);
          for (const key in tw.props) tw.obj[key] = tw.from[key] + (tw.props[key] - tw.from[key]) * e;
          tw.onUpdate?.(e);
        }
        if (k < 1) list.push(tw);
        else tw.resolve();
      }
    },
    /** Drop every tween where it stands. Their promises resolve, so awaiting code must check its own cancel flag. */
    killAll() {
      const current = list;
      list = [];
      current.forEach((tw) => tw.resolve());
    },
  };
}
