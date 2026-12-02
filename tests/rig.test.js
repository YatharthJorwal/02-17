import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createRig, pullIn, turnTime } from '../src/camera/rig.js';
import { createTweens } from '../src/core/tween.js';

describe('camera rig maths', () => {
  it('pulls in to the nearest hit less the margin, never closer than the minimum', () => {
    expect(pullIn(3.6, Infinity)).toBe(3.6); // nothing in the way
    expect(pullIn(3.6, 5)).toBe(3.6); // the hit is behind the camera
    expect(pullIn(3.6, 2)).toBeCloseTo(1.8); // a wall 2 m back: stand 0.2 in front of it
    expect(pullIn(3.6, 0.5)).toBe(0.6); // still inside: hold the minimum (the rig lifts the view)
    expect(pullIn(3.6, 2, 0.3, 1)).toBeCloseTo(1.7);
  });

  it('turns the planet in 0.8 to 1.6 s, longer the further round', () => {
    expect(turnTime(0)).toBeCloseTo(0.8);
    expect(turnTime(Math.PI / 2)).toBeCloseTo(1.2);
    expect(turnTime(Math.PI)).toBeCloseTo(1.6);
    expect(turnTime(-Math.PI)).toBeCloseTo(1.6);
    expect(turnTime(10)).toBeCloseTo(1.6);
  });
});

describe('camera rig blends', () => {
  it('a blend fade still running does not dilute a newer flight (Esc, then Begin at once)', () => {
    const tweens = createTweens();
    const walker = { up: new Vector3(0, 1, 0), heading: new Vector3(0, 0, 1), position: new Vector3(0, 28, 0) };
    const app = { camera: new PerspectiveCamera(), tweens, events: { on() {} }, input: { axis: { x: 0, y: 0 } }, cat: { walker } };
    const rig = createRig(app);
    rig.setMode('free', { blend: 2.6 }); // back to the title
    tweens.update(0.5);
    rig.flyTo({ position: new Vector3(0, 0, 50), target: new Vector3(), duration: 1 }); // Begin
    for (let i = 0; i < 60; i++) tweens.update(0.05);
    expect(rig.blend).toBe(1); // the flight holds its pose
    rig.release(1);
    for (let i = 0; i < 30; i++) tweens.update(0.05);
    expect(rig.blend).toBe(0);
  });
});
