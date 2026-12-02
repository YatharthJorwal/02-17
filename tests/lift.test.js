import { describe, expect, it } from 'vitest';
import { Object3D, Vector3 } from 'three';
import { createLift, nextStop, parseStops, stopOfPoint } from '../src/game/lift.js';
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

// A building with a cabin and a gate per stop, and just enough of `app` for lift.js.
function fakeLift(stops) {
  const root = new Object3D();
  const cabin = new Object3D();
  cabin.name = 'lift_cabin';
  if (stops) cabin.userData.stops = stops;
  const heights = parseStops(stops);
  cabin.position.y = heights[heights.length - 1];
  root.add(cabin);
  const byName = { lift_cabin: cabin };
  const gates = heights.map((_, i) => {
    const gate = new Object3D();
    gate.add(Object.assign(new Object3D(), { name: `col_gate_${i}` }));
    byName[`lift_gate_${i}`] = gate;
    root.add(gate);
    return { gate, enabled: true };
  });
  const walker = { position: new Vector3(), enabled: true, setEnabled: (v) => (walker.enabled = v), teleport: (p) => walker.position.copy(p) };
  const app = {
    planet: { get: (id) => (id === 'b' ? { parts: { byName } } : undefined) },
    physics: { collider: (node) => ({ setEnabled: (v) => (gates.find((g) => g.gate.children[0] === node).enabled = v) }) },
    tweens: { to: (o, p, { onUpdate }) => (Object.assign(o, p), onUpdate(), Promise.resolve()) },
    cat: { walker },
  };
  const lift = createLift(app, 'b');
  // run the lift until the trip settles
  const go = async (at) => {
    const done = lift.use(at);
    for (let i = 0; i < 2000; i++) {
      await Promise.resolve();
      lift.fixedUpdate(DT);
    }
    await done;
  };
  return { lift, cabin, gates, walker, go };
}

describe('lift stops', () => {
  it('reads stops, falls back to his building', () => {
    expect(parseStops('0.10,3.10,6.10')).toEqual([0.1, 3.1, 6.1]);
    expect(parseStops(undefined)).toEqual([0.1, 3.1]);
    expect(parseStops('x')).toEqual([0.1, 3.1]);
    expect(stopOfPoint('hoist_2')).toBe(2);
    expect(stopOfPoint('lift_0')).toBe(0);
  });

  it('goes on in its direction and turns round at the ends', () => {
    expect(nextStop(1, -1, 2)).toEqual({ to: 0, dir: -1 });
    expect(nextStop(0, -1, 2)).toEqual({ to: 1, dir: 1 });
    expect(nextStop(1, 1, 3)).toEqual({ to: 2, dir: 1 });
    expect(nextStop(2, 1, 3)).toEqual({ to: 1, dir: -1 });
  });

  it('his building: two stops, starts up with its gate open, goes down and up', async () => {
    const { lift, cabin, gates, walker, go } = fakeLift();
    expect(lift.floor).toBe(1);
    expect(gates.map((g) => g.enabled)).toEqual([true, false]);
    expect(lift.label(1)).toBe('Go down');
    await go(1);
    expect(lift.floor).toBe(0);
    expect(cabin.position.y).toBeCloseTo(0.1, 5);
    expect(walker.enabled).toBe(true);
    expect(walker.position.y).toBeCloseTo(-3, 3); // carried down one storey
    expect(gates.map((g) => g.enabled)).toEqual([false, true]);
    expect(lift.label(0)).toBe('Go up');
  });

  it('three stops: waits on the ground, rides up to the top, turns round, rides down again', async () => {
    const { lift, cabin, go } = fakeLift('0.10,3.10,6.10');
    const seen = [];
    for (let i = 0; i < 4; i++) {
      seen.push(lift.label(lift.floor));
      await go(lift.floor);
    }
    expect(seen).toEqual(['Go up', 'Go up', 'Go down', 'Go down']);
    expect(lift.floor).toBe(0);
    expect(cabin.position.y).toBeCloseTo(0.1, 5);
  });

  it('a cat that presses E from the lip outside the cage is stepped inside and rides there', async () => {
    const { lift, cabin, walker, go } = fakeLift('0.10,3.10,6.10');
    walker.position.set(-0.88, 0.1, 0.2); // 0.9 m point radius, the cage is 1.3 wide
    await go(lift.floor);
    expect(lift.floor).toBe(1);
    expect(walker.position.x).toBeCloseTo(-0.4, 5);
    expect(walker.position.z).toBeCloseTo(0.2, 5);
    expect(walker.position.y - cabin.position.y).toBeCloseTo(0, 5);
    expect(lift.carrying).toBe(false);
  });

  it('calls the empty cabin to a stop where it is not, without carrying the cat', async () => {
    const { lift, cabin, gates, walker, go } = fakeLift('0.10,3.10,6.10');
    expect(lift.label(2)).toBe('Call the lift');
    await go(2);
    expect(lift.floor).toBe(2);
    expect(cabin.position.y).toBeCloseTo(6.1, 5);
    expect(walker.position.y).toBe(0);
    expect(gates.map((g) => g.enabled)).toEqual([true, true, false]);
    expect(lift.label(2)).toBe('Go down');
    lift.reset();
    expect(lift.floor).toBe(0);
    expect(cabin.position.y).toBeCloseTo(0.1, 5);
  });
});
