import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { BALL, DT, R, createPlanetWorld, spawnWalker, step } from './helpers.js';

describe('walker on a ball planet', () => {
  it('walks a full great circle through both poles', async () => {
    const { world, field } = await createPlanetWorld();
    const start = new Vector3(0, 0, 1);
    const walker = spawnWalker(world, field, start);
    const axis = new Vector3(1, 0, 0); // +Z -> +Y -> -Z -> -Y
    const target = R + BALL; // offset is kept as a gap: 0.01
    const dir = new Vector3();
    let travelled = 0;
    let worst = 0;
    let airborne = 0;
    let steps = 0;
    let lastPos = walker.position.clone();
    const circumference = 2 * Math.PI * target;
    let passedNorth = false;
    let passedSouth = false;
    while (travelled < circumference - 0.3 && steps < 20000) {
      dir.crossVectors(axis, walker.position).normalize();
      step(world, walker, dir);
      steps++;
      const p = walker.position;
      expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
      worst = Math.max(worst, Math.abs(p.length() - target));
      if (!walker.grounded) airborne++;
      travelled += p.distanceTo(lastPos);
      lastPos = p.clone();
      if (p.y > target - 0.05) passedNorth = true;
      if (p.y < -target + 0.05) passedSouth = true;
    }
    console.log(`great circle: steps ${steps} worst ${worst.toFixed(4)} airborne ${airborne} end ${walker.position.distanceTo(start.clone().multiplyScalar(target)).toFixed(3)}`);
    expect(passedNorth && passedSouth).toBe(true);
    expect(worst).toBeLessThan(0.02);
    expect(walker.position.distanceTo(start.clone().multiplyScalar(target))).toBeLessThan(0.5);
    expect(airborne / steps).toBeLessThan(0.01);
    expect(steps * DT).toBeLessThan(circumference / 2.2 + 2); // walk speed reached
  });
});
