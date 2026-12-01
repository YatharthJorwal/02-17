// Frame helpers for a spherical world whose centre is the world origin.
// Conventions: local +Y is "up" (away from the planet), +Z is "forward", +X is "right".
// Poles are the world +Y / -Y axis. Full notes: docs/research/physics-proto.md
import { Matrix4, Quaternion, Vector3 } from 'three';

const DEG = Math.PI / 180;
const _arc = new Quaternion();
const _x = new Vector3();
const _z = new Vector3();
const _basis = new Matrix4();
const WORLD_Y = new Vector3(0, 1, 0);

/**
 * Parallel transport: rotate q by the shortest arc fromUp -> toUp, in place.
 * Use it every time "up" changes so a heading keeps pointing the same way on the surface.
 * If the two ups are exactly opposite the arc is ambiguous and three.js picks an arbitrary axis.
 * @param {Quaternion} q
 * @param {Vector3} fromUp unit
 * @param {Vector3} toUp unit
 * @returns {Quaternion} q
 */
export function transportQuaternion(q, fromUp, toUp) {
  return q.premultiply(_arc.setFromUnitVectors(fromUp, toUp)).normalize();
}

/**
 * Orthonormal tangent basis with right = up x forward (so right, up, forward is right-handed).
 * forward is the hint projected onto the tangent plane. If the hint is (nearly) parallel to up,
 * the world axis least aligned with up is used instead, so the result is always valid.
 * @param {Vector3} up unit
 * @param {Vector3} forwardHint any length
 * @param {Vector3} outRight
 * @param {Vector3} outForward
 */
export function tangentBasis(up, forwardHint, outRight, outForward) {
  outForward.copy(forwardHint).addScaledVector(up, -forwardHint.dot(up));
  if (outForward.lengthSq() < 1e-10 * Math.max(forwardHint.lengthSq(), 1e-20)) {
    const ax = Math.abs(up.x);
    const ay = Math.abs(up.y);
    const az = Math.abs(up.z);
    if (ax <= ay && ax <= az) outForward.set(1, 0, 0);
    else if (ay <= az) outForward.set(0, 1, 0);
    else outForward.set(0, 0, 1);
    outForward.addScaledVector(up, -outForward.dot(up));
  }
  outForward.normalize();
  outRight.crossVectors(up, outForward).normalize();
}

/**
 * Put an object on the planet (centre = world origin): position = dir * (radius - sink),
 * local +Y along dir, local +Z = the reference direction rotated by headingRad around dir
 * (right-hand rule: seen from outside the planet a positive heading turns counter-clockwise).
 *
 * Reference (heading 0) is "north": the tangent direction that points to the +Y pole.
 * So heading 0 faces north, +90 deg faces west, -90 deg faces east.
 * At the poles north does not exist. There the reference is the limit reached by walking up the
 * lon = 0 meridian: world -Z at the north pole (dir = +Y), world +Z at the south pole (dir = -Y).
 * The reference is discontinuous around the poles, so do not rely on the heading of objects
 * placed within a few centimetres of a pole: give them an explicit dir exactly at the pole.
 *
 * The object must be a direct child of the scene (its local transform is its world transform).
 * @param {import('three').Object3D} object3D
 * @param {Vector3} dirUnit
 * @param {number} radius
 * @param {number} headingRad
 * @param {number} [sink] metres to push the object into the ground
 */
export function placeOnSphere(object3D, dirUnit, radius, headingRad, sink = 0) {
  if (1 - Math.abs(dirUnit.y) < 1e-9) _z.set(0, 0, dirUnit.y > 0 ? -1 : 1);
  else _z.copy(WORLD_Y).addScaledVector(dirUnit, -dirUnit.y).normalize();
  _z.applyAxisAngle(dirUnit, headingRad);
  _x.crossVectors(dirUnit, _z).normalize();
  object3D.quaternion.setFromRotationMatrix(_basis.makeBasis(_x, dirUnit, _z));
  object3D.position.copy(dirUnit).multiplyScalar(radius - sink);
  object3D.updateMatrixWorld(true);
  return object3D;
}

/**
 * Latitude / longitude in degrees to a unit direction.
 * lat 90 = +Y (north pole), lat 0 lon 0 = +Z, lat 0 lon 90 = +X (east).
 * @param {number} latDeg
 * @param {number} lonDeg
 * @param {Vector3} target
 */
export function sphericalToDir(latDeg, lonDeg, target) {
  const lat = latDeg * DEG;
  const lon = lonDeg * DEG;
  const c = Math.cos(lat);
  return target.set(c * Math.sin(lon), Math.sin(lat), c * Math.cos(lon));
}
