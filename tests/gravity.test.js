import { describe, expect, it } from 'vitest';
import { Matrix4, Object3D, Vector3 } from 'three';
import { createGravityField } from '../src/world/gravity.js';
import { placeOnSphere, sphericalToDir } from '../src/world/frame.js';

function fieldWithZone() {
  const field = createGravityField({ radius: 40 });
  const frame = placeOnSphere(new Object3D(), sphericalToDir(30, 40, new Vector3()), 40, 0.5);
  const up = new Vector3(0, 1, 0).applyQuaternion(frame.quaternion);
  const matrix = frame.matrixWorld.clone().multiply(new Matrix4().makeTranslation(0, 1.5, 0)).multiply(new Matrix4().makeScale(6, 3, 6));
  field.addZone({ id: 'z', matrix, up, blend: 0.6 });
  return { field, frame, up };
}

describe('gravity field', () => {
  it('is radial outside zones', () => {
    const field = createGravityField({ radius: 40 });
    const p = new Vector3(3, -20, 7);
    const up = field.upAt(p, new Vector3());
    expect(up.distanceTo(p.clone().normalize())).toBeLessThan(1e-9);
    expect(field.zoneAt(p)).toBeNull();
  });

  it('uses the zone up inside an oriented box', () => {
    const { field, frame, up } = fieldWithZone();
    const inside = frame.localToWorld(new Vector3(2.5, 1, -2.5)); // near a corner: radial differs
    const got = field.upAt(inside, new Vector3());
    expect(got.distanceTo(up)).toBeLessThan(1e-9);
    expect(inside.clone().normalize().angleTo(up)).toBeGreaterThan(0.03);
    expect(field.zoneAt(inside)?.id).toBe('z');
    expect(field.zoneAt(frame.localToWorld(new Vector3(3.2, 1, 0)))).toBeNull();
  });

  it('blends continuously across the boundary and is radial past the blend band', () => {
    const { field, frame, up } = fieldWithZone();
    const a = new Vector3();
    const b = new Vector3();
    let maxJump = 0;
    for (let x = 2.5; x < 4.0; x += 0.001) {
      field.upAt(frame.localToWorld(new Vector3(x, 1, 0)), a);
      field.upAt(frame.localToWorld(new Vector3(x + 0.001, 1, 0)), b);
      maxJump = Math.max(maxJump, a.angleTo(b));
    }
    expect(maxJump).toBeLessThan(1e-3); // rad per mm
    const far = frame.localToWorld(new Vector3(3.0 + 0.61, 1, 0));
    expect(field.upAt(far, a).distanceTo(far.clone().normalize())).toBeLessThan(1e-9);
    const mid = frame.localToWorld(new Vector3(3.3, 1, 0));
    const m = field.upAt(mid, a);
    expect(m.angleTo(up)).toBeGreaterThan(0);
    expect(m.angleTo(mid.clone().normalize())).toBeGreaterThan(0);
    expect(m.length()).toBeCloseTo(1, 9);
  });

  it('removeZone restores radial up', () => {
    const { field, frame } = fieldWithZone();
    const inside = frame.localToWorld(new Vector3(2.5, 1, -2.5));
    expect(field.removeZone('z')).toBe(true);
    expect(field.upAt(inside, new Vector3()).distanceTo(inside.clone().normalize())).toBeLessThan(1e-9);
  });
});
