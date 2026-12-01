// Gravity field of the tiny planet: radial "up" everywhere, except inside
// gravity zones (flat-floored interiors) where "up" is constant.
// World gravity in Rapier is ZERO; applyFieldGravity() pulls each dynamic body.
// Full notes: docs/research/physics-proto.md
import { Matrix4, Vector3 } from 'three';

/**
 * @typedef {object} GravityZone
 * @property {string} id
 * @property {Matrix4} matrix   places a unit cube (-0.5..0.5) as an oriented box in world space
 * @property {Matrix4} inverse  world -> unit cube space
 * @property {Vector3} up       unit up inside the zone
 * @property {number} blend     metres outside the faces over which up blends back to radial
 * @property {Vector3} size     world size of the box along its three axes (metres)
 */

/**
 * @typedef {object} GravityField
 * @property {number} radius
 * @property {Vector3} center
 * @property {(zone: {id: string, matrix: Matrix4, up: Vector3, blend?: number}) => GravityZone} addZone
 * @property {(id: string) => boolean} removeZone
 * @property {(position: Vector3, target: Vector3) => Vector3} upAt
 * @property {(position: Vector3) => GravityZone | null} zoneAt
 * @property {(dirUnit: Vector3, height: number, target: Vector3) => Vector3} surfacePoint
 */

const _local = new Vector3();
const _p = new Vector3();
const _up = new Vector3();
const _force = new Vector3();

/**
 * Distance in metres from a world point to a zone box (0 inside or on a face).
 * @param {GravityZone} zone
 * @param {Vector3} position
 */
function distanceToZone(zone, position) {
  _local.copy(position).applyMatrix4(zone.inverse);
  const dx = Math.max(Math.abs(_local.x) - 0.5, 0) * zone.size.x;
  const dy = Math.max(Math.abs(_local.y) - 0.5, 0) * zone.size.y;
  const dz = Math.max(Math.abs(_local.z) - 0.5, 0) * zone.size.z;
  return Math.hypot(dx, dy, dz);
}

/**
 * @param {{ radius: number, center?: Vector3 }} options
 * @returns {GravityField}
 */
export function createGravityField({ radius, center = new Vector3() }) {
  /** @type {Map<string, GravityZone>} */
  const zones = new Map();

  return {
    radius,
    center,

    // Zones should not overlap. If they do, the zone added last wins.
    // The matrix must not contain shear (rotation + per-axis scale only).
    addZone({ id, matrix, up, blend = 0.6 }) {
      const m = matrix.clone();
      const e = m.elements;
      const zone = {
        id,
        matrix: m,
        inverse: m.clone().invert(),
        up: up.clone().normalize(),
        blend,
        size: new Vector3(
          Math.hypot(e[0], e[1], e[2]),
          Math.hypot(e[4], e[5], e[6]),
          Math.hypot(e[8], e[9], e[10]),
        ),
      };
      zones.set(id, zone);
      return zone;
    },

    removeZone(id) {
      return zones.delete(id);
    },

    upAt(position, target) {
      target.subVectors(position, center);
      if (target.lengthSq() < 1e-12) target.set(0, 1, 0);
      else target.normalize();
      for (const zone of zones.values()) {
        const d = distanceToZone(zone, position);
        if (d === 0) {
          target.copy(zone.up);
        } else if (d < zone.blend) {
          const t = d / zone.blend;
          const w = 1 - t * t * (3 - 2 * t); // smoothstep: no kink at either end of the blend band
          target.lerp(zone.up, w).normalize();
        }
      }
      return target;
    },

    zoneAt(position) {
      let found = null;
      for (const zone of zones.values()) {
        if (distanceToZone(zone, position) === 0) found = zone;
      }
      return found;
    },

    surfacePoint(dirUnit, height, target) {
      return target.copy(dirUnit).multiplyScalar(radius + height).add(center);
    },
  };
}

/**
 * Call once per fixed step, before world.step(). Applies m*g along -up to every awake
 * dynamic body. Sleeping bodies are skipped and never woken, so resting props stay asleep.
 * This function owns each body's force accumulator (it calls resetForces): anything else
 * that pushes bodies should use impulses.
 * @param {{ forEach: (fn: (body: import('@dimforge/rapier3d-compat').RigidBody) => void) => void }} bodies
 *   an array of bodies, or world.bodies
 * @param {GravityField} field
 * @param {number} g  metres per second squared
 */
export function applyFieldGravity(bodies, field, g) {
  bodies.forEach((body) => {
    if (!body.isDynamic() || body.isSleeping()) return;
    const t = body.translation();
    field.upAt(_p.set(t.x, t.y, t.z), _up);
    body.resetForces(false);
    body.addForce(_force.copy(_up).multiplyScalar(-g * body.mass()), false);
  });
}
