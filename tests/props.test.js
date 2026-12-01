import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { applyFieldGravity } from '../src/world/gravity.js';
import { sphericalToDir } from '../src/world/frame.js';
import { DT, RAPIER, R, addHouse, createPlanetWorld, spawnWalker } from './helpers.js';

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
