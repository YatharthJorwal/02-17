// Fixed-step main loop. onFixed runs 0..maxSteps times a frame, onFrame once.
export function createLoop({ fixedDt = 1 / 60, maxSteps = 4, onFixed, onFrame }) {
  let acc = 0;
  let last = 0;
  let raf = 0;
  let running = false;

  function tick(seconds) {
    acc = Math.min(acc + seconds, fixedDt * maxSteps);
    while (acc >= fixedDt - 1e-9) {
      onFixed(fixedDt);
      acc -= fixedDt;
    }
    onFrame(seconds, Math.max(acc, 0) / fixedDt);
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    tick(dt);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    /** Run the loop by hand, without requestAnimationFrame: for tests and hidden tabs. */
    advance(seconds) {
      for (let t = 0; t < seconds - 1e-9; t += fixedDt) tick(fixedDt);
    },
  };
}
