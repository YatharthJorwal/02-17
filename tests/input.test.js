import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createInput } from '../src/core/input.js';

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
  handlers.pointerdown({});
  handlers.pointermove({ movementX: 5, movementY: 7 });
  handlers.blur();
  handlers.pointermove({ movementX: 3, movementY: 1 });
  input.sample();
  expect(input.axis.y).toBe(0);
  expect(input.drag).toEqual({ dx: 0, dy: 0 });
  expect(input.take('jump')).toBe(false);
  expect(input.pressed('jump')).toBe(false);
  expect(input.any).toBe(false);
});
