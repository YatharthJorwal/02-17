import { describe, expect, it } from 'vitest';
import { Object3D, Quaternion, Vector3 } from 'three';
import { placeOnSphere, sphericalToDir, tangentBasis, transportQuaternion } from '../src/world/frame.js';

// Transport a heading along a great circle in small steps, like the walker does every frame.
function transportAround(start, axis, totalRad, steps) {
  const up = start.clone();
  const heading = new Vector3();
  tangentBasis(up, new Vector3(0, 1, 0).cross(axis).lengthSq() > 0 ? axis.clone().cross(up) : new Vector3(1, 0, 0), new Vector3(), heading);
  const q = new Quaternion();
  const prev = new Vector3();
  let worst = 0;
  for (let i = 0; i < steps; i++) {
    prev.copy(up);
    up.applyAxisAngle(axis, totalRad / steps);
    q.setFromUnitVectors(prev, up);
    heading.applyQuaternion(q);
    worst = Math.max(worst, Math.abs(heading.dot(up)), Math.abs(heading.length() - 1));
  }
  return { up, heading, worst };
}

describe('frame', () => {
  it('sphericalToDir conventions', () => {
    const v = new Vector3();
    expect(sphericalToDir(90, 0, v).distanceTo(new Vector3(0, 1, 0))).toBeLessThan(1e-12);
    expect(sphericalToDir(0, 0, v).distanceTo(new Vector3(0, 0, 1))).toBeLessThan(1e-12);
    expect(sphericalToDir(0, 90, v).distanceTo(new Vector3(1, 0, 0))).toBeLessThan(1e-12);
  });

  it('a heading transported over a full great circle through both poles stays tangent and unit', () => {
    const start = sphericalToDir(0, 0, new Vector3());
    const axis = new Vector3(1, 0, 0); // great circle through +Z, +Y, -Z, -Y
    const { up, heading, worst } = transportAround(start, axis, 2 * Math.PI, 2400);
    expect(worst).toBeLessThan(1e-6);
    expect(up.distanceTo(start)).toBeLessThan(1e-6);
    // along a great circle the heading along the path comes back to itself
    const start0 = axis.clone().cross(start).normalize();
    expect(heading.angleTo(start0)).toBeLessThan(1e-4);
  });

  it('transportQuaternion keeps a heading tangent', () => {
    const q = new Quaternion();
    const a = new Vector3(0, 1, 0);
    const b = sphericalToDir(-70, 120, new Vector3());
    transportQuaternion(q, a, b);
    const fwd = new Vector3(0, 0, 1).applyQuaternion(q);
    expect(Math.abs(fwd.dot(b))).toBeLessThan(1e-9);
  });

  it('placeOnSphere puts +Y along dir and heading 0 faces north', () => {
    const o = new Object3D();
    for (const [lat, lon] of [[28.6, 77.2], [-60, -30], [0, 180], [90, 0], [-90, 0]]) {
      const dir = sphericalToDir(lat, lon, new Vector3());
      placeOnSphere(o, dir, 40, 0);
      const y = new Vector3(0, 1, 0).applyQuaternion(o.quaternion);
      const z = new Vector3(0, 0, 1).applyQuaternion(o.quaternion);
      expect(y.distanceTo(dir)).toBeLessThan(1e-9);
      expect(o.position.distanceTo(dir.clone().multiplyScalar(40))).toBeLessThan(1e-9);
      if (Math.abs(lat) < 90) expect(z.dot(new Vector3(0, 1, 0))).toBeGreaterThan(0); // points to +Y pole
    }
    const dir = sphericalToDir(0, 0, new Vector3()); // +Z, north = +Y, east = +X
    placeOnSphere(o, dir, 40, Math.PI / 2);
    expect(new Vector3(0, 0, 1).applyQuaternion(o.quaternion).distanceTo(new Vector3(-1, 0, 0))).toBeLessThan(1e-9); // +90 = west
    placeOnSphere(o, new Vector3(0, 1, 0), 40, 0);
    expect(new Vector3(0, 0, 1).applyQuaternion(o.quaternion).distanceTo(new Vector3(0, 0, -1))).toBeLessThan(1e-9);
    placeOnSphere(o, dir, 40, 0, 0.5);
    expect(o.position.length()).toBeCloseTo(39.5, 9);
  });
});
