import { describe, expect, it } from 'vitest';
import { BoxGeometry, Mesh, Object3D, Vector3 } from 'three';
import { PUSH_LIMIT, createWalker, pushImpulse } from '../src/cat/walker.js';
import { PLANET_RADIUS } from '../src/content/layout.js';
import { applyFieldGravity, createGravityField } from '../src/world/gravity.js';
import { placeOnSphere, sphericalToDir } from '../src/world/frame.js';
import { createPhysics } from '../src/world/physics.js';
import { DT, RAPIER, R, ZERO, addHouse, createPlanetWorld, spawnWalker } from './helpers.js';

const G = 9.81;
const HALF = 0.15;

function dropBox(world, field, at) {
  const up = field.upAt(at, new Vector3());
  const p = at.clone().addScaledVector(up, 0.5);
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z));
  world.createCollider(RAPIER.ColliderDesc.cuboid(HALF, HALF, HALF).setDensity(100).setFriction(0.8), body);
  return body;
}

function run(world, field, walker, seconds, move = new Vector3()) {
  for (let i = 0; i < seconds / DT; i++) {
    applyFieldGravity(world.bodies, field, G);
    walker.update(DT, move);
    world.step();
  }
}

const pos = (b) => new Vector3().copy(b.translation());

describe('dynamic props', () => {
  it('three dropped boxes come to rest and stay put; a pushed one moves', async () => {
    const { world, field } = await createPlanetWorld();
    const house = addHouse(world, field);
    const walker = spawnWalker(world, field, sphericalToDir(-40, -100, new Vector3())); // far away
    const boxes = [
      dropBox(world, field, house.toWorld(-1.5, 0.15, 0.5)), // on the house floor
      dropBox(world, field, sphericalToDir(10, 20, new Vector3()).multiplyScalar(R)),
      dropBox(world, field, sphericalToDir(-60, 150, new Vector3()).multiplyScalar(R)),
    ];
    run(world, field, walker, 3);
    const rest = boxes.map(pos);
    run(world, field, walker, 3);
    boxes.forEach((b, i) => {
      expect(pos(b).distanceTo(rest[i])).toBeLessThan(0.01);
    });
    // A box on a flat collider sleeps. On the analytic ball it has one contact point and keeps
    // rocking (~0.13 m/s, ~0.65 rad/s) without drifting, so it never sleeps: see the research doc.
    expect(boxes[0].isSleeping()).toBe(true);
    // resting on the surface: house box on the floor, others on the planet
    expect(house.toLocal(rest[0]).y).toBeCloseTo(0.15 + HALF, 1);
    expect(rest[1].length()).toBeCloseTo(R + HALF, 1);
    expect(rest[2].length()).toBeCloseTo(R + HALF, 1);

    // push box 1: start the walker 1 m south of it and walk north into it
    const dir = rest[1].clone().normalize();
    const north = new Vector3(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
    walker.teleport(dir.clone().multiplyScalar(R + 0.17).addScaledVector(north, -1));
    world.step();
    run(world, field, walker, 2, north);
    expect(pos(boxes[1]).distanceTo(rest[1])).toBeGreaterThan(0.3);
    expect(pos(boxes[2]).distanceTo(rest[2])).toBeLessThan(0.01);
  });
});

// ---- the engine's own props (world/physics.js): what the cat can and cannot shove ----

const AT = [8, 40];
const SIZE = 0.3;

async function engine() {
  await RAPIER.init();
  const field = createGravityField({ radius: PLANET_RADIUS });
  const physics = createPhysics({ RAPIER, field });
  const up = sphericalToDir(...AT, new Vector3());
  const north = new Vector3(0, 1, 0).addScaledVector(up, -up.y).normalize();
  const holder = placeOnSphere(new Object3D(), up, PLANET_RADIUS, 0);
  const walker = createWalker(RAPIER, physics.world, { field, position: holder.localToWorld(new Vector3(0, 0.17, -1.2)) });
  /** A box standing on the ground at the holder's origin, as a dyn_ node would arrive from a GLB. */
  const box = (extras) => {
    const node = new Mesh(new BoxGeometry(SIZE, SIZE, SIZE));
    node.userData = extras;
    node.position.y = SIZE / 2;
    holder.add(node);
    holder.updateMatrixWorld(true);
    return physics.addDynamic(node);
  };
  const go = (seconds, move = ZERO, each) => {
    for (let i = 0; i < seconds / DT; i++) {
      walker.update(DT, move, { run: true });
      physics.step();
      each?.();
    }
  };
  return { physics, walker, north, box, go };
}

describe('how hard the cat pushes', () => {
  it('pushImpulse: nothing at 25 kg and over, the old soft collision below it', () => {
    expect(pushImpulse(PUSH_LIMIT, 4, 4)).toBe(0);
    expect(pushImpulse(45, 4, 4)).toBe(0);
    expect(pushImpulse(2.5, 4, -1)).toBe(0); // the thing is already moving away faster
    expect(pushImpulse(2.5, 4, 2)).toBeCloseTo((2 * 2.5 * 4) / 6.5, 9);
    expect(pushImpulse(24, 4, 1)).toBeGreaterThan(0);
  });

  it('a 45 kg box does not move when the cat runs into it', async () => {
    const { walker, north, box, go } = await engine();
    const body = box({ mass: 45 });
    go(0.2);
    const rest = pos(body);
    go(2.5, north);
    expect(pos(body).distanceTo(rest)).toBeLessThan(0.01);
    expect(walker.position.distanceTo(rest)).toBeLessThan(0.5); // the cat did reach it, and was stopped by it
  });

  it('a 14 kg sliding box slides, never tilts, and stops when the cat stops', async () => {
    const { north, box, go } = await engine();
    const body = box({ mass: 14, slide: 1 });
    go(0.2);
    const rest = pos(body);
    const q = body.rotation();
    let turned = 0;
    go(2.5, north, () => {
      const r = body.rotation();
      turned = Math.max(turned, 1 - Math.abs(r.x * q.x + r.y * q.y + r.z * q.z + r.w * q.w));
    });
    expect(pos(body).distanceTo(rest)).toBeGreaterThan(0.3);
    expect(turned).toBeLessThan(1e-6); // float noise only: 1e-6 here is a sixth of a degree
    go(0.4); // the cat lets go
    const after = pos(body);
    go(1);
    expect(pos(body).distanceTo(after)).toBeLessThan(0.01);
  });

  it('a 2.5 kg box is knocked away', async () => {
    const { north, box, go } = await engine();
    const body = box({ mass: 2.5 });
    go(0.2);
    const rest = pos(body);
    go(2.5, north);
    expect(pos(body).distanceTo(rest)).toBeGreaterThan(1);
  });
});
