import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { DT, FLOOR_TOP, RAPIER, REST, addHouse, angleDeg, createPlanetWorld, settle, spawnWalker, step } from './helpers.js';

const TRAVEL = 3.2;
const DURATION = 3;
const TOP0 = FLOOR_TOP + 0.05; // cabin floor, a small step above the house floor

async function setup() {
  const { world, field } = await createPlanetWorld();
  const house = addHouse(world, field);
  const start = house.toWorld(-2.5, TOP0 - 0.05, 2.5);
  const cabin = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(start.x, start.y, start.z).setRotation(house.frame.quaternion),
  );
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.6, 0.05, 0.6), cabin);
  const walker = spawnWalker(world, field, house.toWorld(0, 0, 0).normalize());
  walker.teleport(house.toWorld(-2.5, TOP0 + REST, 2.5));
  world.step();
  settle(world, walker, 0.3);
  return { world, field, house, cabin, start, walker };
}

const cabinAt = (start, up, t) => start.clone().addScaledVector(up, TRAVEL * Math.min(t / DURATION, 1));

describe('lift', () => {
  it('carries the walker when input is locked and the walker moves with the cabin', async () => {
    const { world, house, cabin, start, walker } = await setup();
    expect(walker.grounded).toBe(true);
    walker.setEnabled(false);
    const offset = walker.position.clone().sub(cabin.translation());
    for (let i = 1; i <= DURATION / DT; i++) {
      const next = cabinAt(start, house.up, i * DT);
      cabin.setNextKinematicTranslation(next);
      walker.teleport(next.clone().add(offset));
      step(world, walker);
    }
    walker.setEnabled(true);
    settle(world, walker, 0.5);
    const local = house.toLocal(walker.position);
    expect(walker.grounded).toBe(true);
    expect(local.y).toBeCloseTo(TOP0 + TRAVEL + REST, 2);
    expect(Math.hypot(local.x + 2.5, local.z - 2.5)).toBeLessThan(0.02);
    expect(angleDeg(walker.up, house.up)).toBeLessThan(0.5);
  });

  it('naive riding (walker enabled, no carry) also works going up, but sinks one step into the cabin', async () => {
    const { world, house, cabin, start, walker } = await setup();
    let worst = 0;
    let air = 0;
    const n = DURATION / DT;
    for (let i = 1; i <= n; i++) {
      cabin.setNextKinematicTranslation(cabinAt(start, house.up, i * DT));
      step(world, walker);
      const gap = house.toLocal(walker.position).y - house.toLocal(new Vector3().copy(cabin.translation())).y - 0.05;
      worst = Math.max(worst, Math.abs(gap - REST));
      if (!walker.grounded) air++;
    }
    settle(world, walker, 0.5);
    const y = house.toLocal(walker.position).y;
    // measured: worst 0.0178 = one step of cabin travel (1.07 m/s / 60), never airborne
    expect(y).toBeCloseTo(TOP0 + TRAVEL + REST, 2);
    expect(air).toBe(0);
    expect(worst).toBeLessThan((TRAVEL / DURATION) * DT + 0.002);
  });
});
