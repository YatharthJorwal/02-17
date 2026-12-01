// Shared scene builders for the physics tests: a ball planet, and a box house with a flat floor.
import RAPIER from '@dimforge/rapier3d-compat';
import { Matrix4, Object3D, Vector3 } from 'three';
import { createGravityField } from '../src/world/gravity.js';
import { placeOnSphere, sphericalToDir } from '../src/world/frame.js';
import { createWalker } from '../src/cat/walker.js';

export { RAPIER };
export const R = 40;
export const DT = 1 / 60;
export const BALL = 0.16;
export const OFFSET = 0.01;
/** Height of the ball's centre above whatever it stands on. */
export const REST = BALL + OFFSET;
export const FLOOR_TOP = 0.15;
export const DESK_TOP = FLOOR_TOP + 0.75;
export const ZERO = new Vector3();

export async function createPlanetWorld() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  world.timestep = DT;
  world.createCollider(RAPIER.ColliderDesc.ball(R));
  const field = createGravityField({ radius: R });
  world.step(); // queries only see colliders after a step
  return { world, field };
}

/** A walker resting on the planet at a unit direction. */
export function spawnWalker(world, field, dir, params) {
  const position = field.surfacePoint(dir, REST, new Vector3());
  const walker = createWalker(RAPIER, world, { field, position, params });
  world.step();
  return walker;
}

/** One fixed step in the order the engine must use. */
export function step(world, walker, moveDir = ZERO, input) {
  walker.update(DT, moveDir, input);
  world.step();
}

/**
 * The test house, in its own frame (+Y up, +Z front, origin = tangent point on the planet):
 * an 8 x 8 m slab whose top is FLOOR_TOP above the tangent point, four walls 0.2 thick and 3 m
 * high, a 1 m door gap in the middle of the front wall, a 0.75 m desk, and a gravity zone
 * (footprint + 1.2 m apron, as in docs/CONTRACT.md).
 * entrance: 'none' | 'steps' (two stoop blocks) | 'ramp'.
 */
export function addHouse(world, field, { lat = 28.6, lon = 77.2, heading = 0.7, entrance = 'steps' } = {}) {
  const frame = placeOnSphere(new Object3D(), sphericalToDir(lat, lon, new Vector3()), R, heading);
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed()
      .setTranslation(frame.position.x, frame.position.y, frame.position.z)
      .setRotation(frame.quaternion),
  );
  const box = (cx, cy, cz, hx, hy, hz) =>
    world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(cx, cy, cz), body);

  const wallY = FLOOR_TOP + 1.5;
  box(0, FLOOR_TOP - 0.5, 0, 4, 0.5, 4); // slab, deep enough to reach the ground at the corners
  box(0, wallY, -3.9, 4, 1.5, 0.1); // back
  box(-3.9, wallY, 0, 0.1, 1.5, 4); // left
  box(3.9, wallY, 0, 0.1, 1.5, 4); // right
  box(-2.25, wallY, 3.9, 1.75, 1.5, 0.1); // front, left of the door
  box(2.25, wallY, 3.9, 1.75, 1.5, 0.1); // front, right of the door
  box(2.5, FLOOR_TOP + 0.375, -2, 0.6, 0.375, 0.4); // desk

  if (entrance === 'steps') {
    // Two risers of at most 0.18 m. One 0.2 m riser measured ~0.22 along the house up (the street
    // curves away), right at the autostep limit, and the cat got stuck.
    box(0, -0.03 - 0.3, 4.2, 0.7, 0.3, 0.2); // upper step: top 0.18 below the floor
    box(0, -0.13 - 0.3, 4.6, 0.7, 0.3, 0.2); // lower step: top ~0.18 above the street at its front
  } else if (entrance === 'ramp') {
    // top surface from (z 4.0, floor) down to (z 5.6, y -0.41), which is under the street
    const angle = Math.atan2(FLOOR_TOP + 0.41, 1.6);
    const length = Math.hypot(FLOOR_TOP + 0.41, 1.6);
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.7, 0.1, length / 2)
        .setTranslation(0, (FLOOR_TOP - 0.41) / 2 - 0.1 * Math.cos(angle), 4.8 - 0.1 * Math.sin(angle))
        .setRotation({ x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) }),
      body,
    );
  }

  const up = new Vector3(0, 1, 0).applyQuaternion(frame.quaternion);
  const zone = field.addZone({
    id: 'house',
    matrix: frame.matrixWorld.clone().multiply(new Matrix4().makeTranslation(0, 1.25, 0)).multiply(new Matrix4().makeScale(10.4, 4.5, 10.4)),
    up,
  });
  world.step();

  return {
    frame,
    body,
    up,
    zone,
    /** house-local point -> new world Vector3 */
    toWorld: (x, y, z) => frame.localToWorld(new Vector3(x, y, z)),
    /** world point -> new house-local Vector3 */
    toLocal: (v) => frame.worldToLocal(new Vector3(v.x, v.y, v.z)),
    /** a point on the street: house-local x, z dropped onto the planet, at ball-rest height */
    street: (x, z) => {
      const p = frame.localToWorld(new Vector3(x, 0, z));
      return field.surfacePoint(p.normalize(), REST, new Vector3());
    },
  };
}

/** Walk towards a house-local target (x, z) until closer than `reach` or `seconds` pass. Returns true if reached. */
export function walkTo(world, walker, house, x, z, { seconds = 6, reach = 0.15, run = false, each } = {}) {
  const dir = new Vector3();
  for (let i = 0; i < seconds / DT; i++) {
    const local = house.toLocal(walker.position);
    if (Math.hypot(x - local.x, z - local.z) < reach) return true;
    dir.set(x - local.x, 0, z - local.z).normalize().transformDirection(house.frame.matrixWorld);
    step(world, walker, dir, { run });
    each?.(walker);
  }
  return false;
}

export function settle(world, walker, seconds = 0.5) {
  for (let i = 0; i < seconds / DT; i++) step(world, walker);
}

export const angleDeg = (a, b) => (Math.acos(Math.min(1, Math.max(-1, a.dot(b)))) * 180) / Math.PI;
