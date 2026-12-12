import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createInput } from '../src/core/input.js';
import { bindStick } from '../src/ui/touch.js';

let input, handlers;
beforeEach(() => {
  handlers = {};
  const target = { addEventListener: (type, fn) => { handlers[type] = fn; } };
  vi.stubGlobal('window', target);
  vi.stubGlobal('HTMLInputElement', class {});
  input = createInput(target);
});
afterEach(() => vi.unstubAllGlobals());

function press(code, control = false) {
  const preventDefault = vi.fn();
  handlers.keydown({ code, target: { closest: () => control }, preventDefault });
  return preventDefault;
}

it.each([['Enter', 'interact'], ['Space', 'jump']])('%s respects focused controls', (code, action) => {
  expect(press(code, true)).not.toHaveBeenCalled();
  expect(input.take(action)).toBe(false);
  expect(input.any).toBe(false);
  handlers.keyup({ code });
  expect(press(code)).toHaveBeenCalled();
  expect(input.take(action)).toBe(true);
});

it('keeps running until both Shift keys are up', () => {
  press('ShiftLeft');
  press('ShiftRight');
  handlers.keyup({ code: 'ShiftLeft' });
  expect(input.down('run')).toBe(true);
  handlers.keyup({ code: 'ShiftRight' });
  expect(input.down('run')).toBe(false);
});

it('drops pending jumps, movement and camera drag on blur', () => {
  press('Space');
  press('KeyW');
  handlers.pointerdown({ pointerId: 1, clientX: 0, clientY: 0 });
  handlers.pointermove({ pointerId: 1, clientX: 5, clientY: 7 });
  handlers.blur();
  handlers.pointermove({ pointerId: 1, clientX: 3, clientY: 1 });
  input.sample();
  expect(input.axis.y).toBe(0);
  expect(input.drag).toEqual({ dx: 0, dy: 0 });
  expect(input.take('jump')).toBe(false);
  expect(input.pressed('jump')).toBe(false);
  expect(input.any).toBe(false);
});

it('keeps a quick jump tap until the first physics step', () => {
  input.tap('jump');
  input.endFrame();
  expect(input.take('jump')).toBe(true);
  expect(input.take('jump')).toBe(false);
  input.enabled = false;
  input.tap('jump');
  input.enabled = true;
  expect(input.take('jump')).toBe(false);
});

it('tracks the stick and camera independently and releases on cancellation', () => {
  const pad = {};
  bindStick({
    firstElementChild: { style: {} },
    classList: { add() {}, remove() {} },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    setPointerCapture() {},
    addEventListener(type, fn) { pad[type] = fn; },
  }, input);
  pad.pointerdown({ pointerId: 1, clientX: 52, clientY: 50 });
  input.sample();
  expect(input.axis.x).toBe(0);
  pad.pointermove({ pointerId: 1, clientX: 50, clientY: 30 });
  input.sample();
  expect(input.axis.y).toBeCloseTo(0.51);
  handlers.pointerdown({ pointerId: 2, clientX: 90, clientY: 20 });
  handlers.pointerdown({ pointerId: 3, clientX: 70, clientY: 70 });
  handlers.pointerup({ pointerId: 3 });
  pad.pointermove({ pointerId: 1, clientX: 50, clientY: 0 });
  handlers.pointermove({ pointerId: 2, clientX: 86, clientY: 25 });
  expect(input.drag).toEqual({ dx: -4, dy: 5 });
  expect(input.down('run')).toBe(true);
  pad.pointercancel({ pointerId: 1 });
  input.sample();
  expect(input.axis.y).toBe(0);
  expect(input.down('run')).toBe(false);
});
