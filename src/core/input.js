// Keyboard, camera drag and touch controls share the same gameplay actions.
const KEYS = {
  Space: 'jump',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  Enter: 'interact',
  KeyE: 'interact',
  KeyM: 'meow',
  Escape: 'back',
};
const AXIS = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(dom) {
  const held = new Set(); // key codes
  const down = new Set(); // actions held
  const frameEdges = new Set(); // actions pressed since endFrame()
  const latched = new Set(); // actions pressed and not yet taken by a fixed step
  let simAxis = null;
  let dragId = null;
  let lastX, lastY;
  let stickX = 0, stickY = 0;

  const input = {
    enabled: true,
    axis: { x: 0, y: 0 },
    drag: { dx: 0, dy: 0 },
    wheel: 0,
    /** Any key or click since the last endFrame(): lets a thought bubble be skipped. */
    any: false,

    down: (action) => input.enabled && (down.has(action) || (action === 'run' && Math.hypot(stickX, stickY) >= 0.9)),
    /** True during the frame in which the action went down. */
    pressed: (action) => input.enabled && frameEdges.has(action),
    /** True once per press, however many fixed steps the frame has. For the fixed step. */
    take(action) {
      const had = latched.delete(action);
      return had && input.enabled;
    },

    /** Call at the start of each fixed step. */
    sample() {
      let x = stickX;
      let y = stickY;
      for (const code of held) {
        const a = AXIS[code];
        if (a) {
          x += a[0];
          y += a[1];
        }
      }
      if (simAxis) {
        x = simAxis.x;
        y = simAxis.y;
      }
      const len = Math.hypot(x, y);
      input.axis.x = input.enabled && len ? x / Math.max(len, 1) : 0;
      input.axis.y = input.enabled && len ? y / Math.max(len, 1) : 0;
    },

    endFrame() {
      frameEdges.clear();
      input.drag.dx = 0;
      input.drag.dy = 0;
      input.wheel = 0;
      input.any = false;
    },

    /** Forget presses that have not been read yet: call when handing control back to the player. */
    flush() {
      frameEdges.clear();
      latched.clear();
    },

    setStick(x, y) {
      stickX = x;
      stickY = y;
    },

    // A tap can begin and end between physics steps. Latch it like a key press.
    tap(action) {
      if (!input.enabled) return;
      frameEdges.add(action);
      latched.add(action);
      input.any = true;
    },

    /** For tests: simulate('axis', {x, y} | null), simulate('jump'), simulate('run', true|false). */
    simulate(name, value = true) {
      if (name === 'axis') simAxis = value;
      else if (value) press(name);
      else down.delete(name);
    },
  };

  function press(action) {
    if (!down.has(action)) {
      frameEdges.add(action);
      latched.add(action);
    }
    down.add(action);
    input.any = true;
  }

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey) return;
    // Let focused controls activate without also jumping or poking the world.
    if (['Enter', 'Space'].includes(e.code) && e.target.closest?.('button, a[href]')) return;
    if (AXIS[e.code] || KEYS[e.code]) e.preventDefault();
    held.add(e.code);
    if (KEYS[e.code]) press(KEYS[e.code]);
    else input.any = true;
  });
  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
    const action = KEYS[e.code];
    if (action && !Array.from(held).some((code) => KEYS[code] === action)) down.delete(action);
  });
  window.addEventListener('blur', () => {
    held.clear();
    down.clear();
    dragId = null;
    input.setStick(0, 0);
    input.flush();
    input.endFrame();
  });
  dom.addEventListener('pointerdown', (e) => {
    if (dragId !== null) return;
    dragId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    input.any = true;
    dom.setPointerCapture?.(e.pointerId);
  });
  dom.addEventListener('pointermove', (e) => {
    if (dragId !== e.pointerId) return;
    // Touch browsers can report zero movementX/Y even during a swipe.
    input.drag.dx += e.clientX - lastX;
    input.drag.dy += e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  const stop = (e) => {
    if (dragId === e.pointerId) dragId = null;
  };
  dom.addEventListener('pointerup', stop);
  dom.addEventListener('pointercancel', stop);
  dom.addEventListener('lostpointercapture', stop);
  dom.addEventListener('wheel', (e) => (input.wheel += Math.sign(e.deltaY)), { passive: true });

  return input;
}
