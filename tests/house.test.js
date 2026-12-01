import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { DESK_TOP, FLOOR_TOP, REST, addHouse, angleDeg, createPlanetWorld, settle, spawnWalker, step, walkTo } from './helpers.js';

async function setup(entrance = 'steps') {
  const { world, field } = await createPlanetWorld();
  const house = addHouse(world, field, { entrance });
  const start = house.street(0, 7);
  const walker = spawnWalker(world, field, start.clone().normalize());
  settle(world, walker, 0.3);
  return { world, field, house, walker };
}

describe('walker and a flat-floored house', () => {
  for (const entrance of ['steps', 'ramp']) {
    it(`walks from the street through the door (${entrance}) and stands with the house up`, async () => {
      const { world, house, walker } = await setup(entrance);
      expect(walkTo(world, walker, house, 0, 5.5)).toBe(true);
      expect(walkTo(world, walker, house, 0, 0)).toBe(true);
      settle(world, walker, 0.5);
      const local = house.toLocal(walker.position);
      expect(walker.grounded).toBe(true);
      expect(local.y).toBeCloseTo(FLOOR_TOP + REST, 2);
      expect(angleDeg(walker.up, house.up)).toBeLessThan(0.5);
    });
  }

  it('cannot get in without an entrance (the lip at the door is ~0.35 m)', async () => {
    const { world, house, walker } = await setup('none');
    expect(walkTo(world, walker, house, 0, 0, { seconds: 4 })).toBe(false);
    expect(house.toLocal(walker.position).z).toBeGreaterThan(4);
  });

  it('cannot pass through walls', async () => {
    const { world, house, walker } = await setup();
    walkTo(world, walker, house, 0, 0);
    for (const [x, z] of [[0, -6], [-6, 0], [6, 0], [-2.5, 6]]) {
      walkTo(world, walker, house, x, z, { seconds: 5, run: true });
      const l = house.toLocal(walker.position);
      expect(Math.abs(l.x)).toBeLessThan(3.8 - 0.16 + 0.02);
      expect(Math.abs(l.z) < 3.8 - 0.16 + 0.02 || Math.abs(l.x) < 0.5).toBe(true);
      walkTo(world, walker, house, 0, 0);
    }
  });

  it('can jump onto the desk', async () => {
    const { world, house, walker } = await setup();
    expect(walkTo(world, walker, house, 0, 0)).toBe(true);
    expect(walkTo(world, walker, house, 1.3, -2, { reach: 0.1 })).toBe(true); // next to the desk (x 1.9..3.1)
    let jumped = false;
    const dir = house.toWorld(1, 0, 0).sub(house.toWorld(0, 0, 0)).normalize();
    for (let i = 0; i < 30; i++) step(world, walker, dir, { jump: !jumped && (jumped = true) }); // 0.5 s, then let go
    expect(house.toLocal(walker.position).x).toBeGreaterThan(1.9);
    settle(world, walker, 0.5);
    const l = house.toLocal(walker.position);
    expect(walker.grounded).toBe(true);
    expect(l.y).toBeCloseTo(DESK_TOP + REST, 2);
  });

  it('cannot walk up onto the desk without jumping', async () => {
    const { world, house, walker } = await setup();
    walkTo(world, walker, house, 0, 0);
    walkTo(world, walker, house, 2.5, -2, { seconds: 3 });
    expect(house.toLocal(walker.position).y).toBeLessThan(FLOOR_TOP + REST + 0.05);
  });
});
