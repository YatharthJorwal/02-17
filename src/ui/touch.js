// The stick owns one pointer. The canvas and the action buttons can take others.
export function bindStick(pad, input) {
  const knob = pad.firstElementChild;
  let pointer = null;
  let cx, cy, radius;

  function move(e) {
    if (pointer !== e.pointerId) return;
    const dx = e.clientX - cx, dy = e.clientY - cy;
    const distance = Math.hypot(dx, dy);
    const travel = Math.min(distance, radius) / (distance || 1);
    knob.style.transform = `translate(${dx * travel}px, ${dy * travel}px)`;
    // A small dead zone avoids drift at rest. The outer rim engages run.
    const gain = Math.max(0, Math.min(1, (distance / radius - 0.12) / 0.88)) / (distance || 1);
    input.setStick(dx * gain, -dy * gain);
  }

  function reset() {
    pointer = null;
    input.setStick(0, 0);
    knob.style.transform = '';
    pad.classList.remove('held');
  }
  pad.addEventListener('pointerdown', (e) => {
    if (pointer !== null || !input.enabled) return;
    const rect = pad.getBoundingClientRect();
    cx = rect.left + rect.width / 2;
    cy = rect.top + rect.height / 2;
    radius = rect.width * 0.35;
    pointer = e.pointerId;
    pad.setPointerCapture(pointer);
    pad.classList.add('held');
    input.any = true;
    move(e);
  });
  pad.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pad.addEventListener(type, (e) => {
      if (e.pointerId === pointer) reset();
    });
  }
  window.addEventListener('blur', reset);
  window.addEventListener('resize', reset);
  return reset;
}
