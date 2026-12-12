// Use the primary pointer so a touch-enabled laptop keeps desktop rendering.
export const mobile = typeof matchMedia === 'function' &&
  (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches));

// Only the 3D canvas scales. Text and controls stay at the device's native resolution.
export function mobileResolution({ deviceMemory, hardwareConcurrency }) {
  const limited = deviceMemory <= 4 || hardwareConcurrency <= 4;
  const max = limited ? 1 : 1.25;
  let scale = max;
  let seconds = 0, frames = 0, fast = 0;
  return {
    ratio(w, h) {
      const budget = limited ? 390000 : 660000;
      return Math.min(scale, Math.sqrt(budget / (w * h)) * scale / max);
    },
    // Wait for a sustained slowdown. Recover more slowly to avoid repeated reallocations.
    update(dt) {
      if (dt <= 0 || dt > 0.1) return false;
      seconds += dt;
      frames++;
      if (seconds < 2) return false;
      const fps = frames / seconds;
      seconds = frames = 0;
      const before = scale;
      fast = fps > 50 ? fast + 1 : 0;
      if (fps < 28) scale = Math.max(0.75, scale - 0.125);
      if (fast >= 4) {
        scale = Math.min(max, scale + 0.125);
        fast = 0;
      }
      return before !== scale;
    },
  };
}
