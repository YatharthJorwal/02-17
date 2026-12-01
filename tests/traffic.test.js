import { describe, expect, it } from 'vitest';
import { PLANET_RADIUS } from '../src/content/layout.js';
import { TRAFFIC } from '../src/content/traffic.js';
import { createFleet, IDM, lanePose, project, roadFrame } from '../src/life/fleet.js';

const DT = 1 / 60;
const R = PLANET_RADIUS;
const LANES = TRAFFIC.lanes;
const TYPES = { box: { length: 3, width: 1.4 } };

function oneLane(fleet, speed = 4) {
  return createFleet({ lanes: LANES, types: TYPES, speed, fleet: fleet.map((f) => ({ asset: 'box', lane: 0, ...f })) }, R);
}

// Bumper-to-bumper gap from a to b, b ahead in the same lane.
const gapOf = (f, a, b) => ((((b.s - a.s) % f.C) + f.C) % f.C) - (a.length + b.length) / 2;

// An obstacle sitting on lane 0 (eastbound) at lane position s.
const onLane0 = (s, extra = {}) => ({ u: s, lateral: LANES[0].offset, height: 0, ...extra });

describe('traffic fleet', () => {
  it('a lone car reaches its desired speed and holds it', () => {
    const f = oneLane([{ lon: 0, temper: 1 }]);
    const car = f.vehicles[0];
    for (let t = 0; t < 60; t += DT) f.step(DT);
    expect(Math.abs(car.v - car.v0)).toBeLessThan(0.05 * car.v0);
    for (let t = 0; t < 60; t += DT) {
      f.step(DT);
      expect(Math.abs(car.v - car.v0)).toBeLessThan(0.05 * car.v0);
    }
  });

  it('a faster car behind a slower one settles at a safe gap and never overlaps', () => {
    const f = oneLane([
      { lon: 0, temper: 1.25 },
      { lon: 15, temper: 0.75 }, // about 9 m ahead at R 34
    ]);
    const [fast, slow] = f.vehicles;
    let worst = Infinity;
    for (let t = 0; t < 300; t += DT) {
      f.step(DT);
      worst = Math.min(worst, gapOf(f, fast, slow));
    }
    expect(worst).toBeGreaterThan(IDM.s0 * 0.5);
    expect(Math.abs(fast.v - slow.v)).toBeLessThan(0.05);
    const settled = IDM.s0 + slow.v * IDM.T;
    expect(Math.abs(gapOf(f, fast, slow) - settled)).toBeLessThan(0.5);
    expect(f.clamps).toBe(0);
  });

  it('the whole content fleet runs 5 minutes without overlaps', () => {
    const f = createFleet(TRAFFIC, R);
    for (let t = 0; t < 300; t += DT) {
      f.step(DT);
      for (const a of f.vehicles)
        for (const b of f.vehicles) if (a !== b && a.lane === b.lane) expect(gapOf(f, a, b)).toBeGreaterThan(0);
    }
    expect(f.clamps).toBe(0);
  });

  it('stops before a stopped obstacle without touching it, and starts again when it goes', () => {
    const f = oneLane([{ lon: 0 }]);
    const car = f.vehicles[0];
    for (let t = 0; t < 10; t += DT) f.step(DT); // up to speed
    const at = car.s + 20;
    const ob = [onLane0(at)];
    for (let t = 0; t < 20; t += DT) {
      f.step(DT, ob);
      expect(at - (car.s + car.length / 2)).toBeGreaterThan(0);
    }
    expect(car.v).toBe(0);
    expect(at - (car.s + car.length / 2)).toBeLessThan(IDM.s0 + 1);
    for (let t = 0; t < 10; t += DT) f.step(DT);
    expect(car.v).toBeGreaterThan(2);
  });

  it('stops dead for the cat right beside it, and honks once after waiting', () => {
    const f = oneLane([{ lon: 0 }]);
    const car = f.vehicles[0];
    for (let t = 0; t < 10; t += DT) f.step(DT);
    const cat = [{ ...onLane0(car.s), lateral: LANES[0].offset + 1.5, cat: true }]; // beside the door
    const honks = [];
    let crept = 0;
    for (let t = 0; t < 10; t += DT) {
      const s = car.s;
      honks.push(...f.step(DT, cat));
      if (car.v === 0) crept += car.moved;
      expect(car.s - s).toBeLessThan(0.1);
    }
    expect(car.v).toBe(0);
    expect(crept).toBe(0);
    expect(honks).toEqual([car.id]);
  });

  it('ignores an obstacle on the other lane or high above the road', () => {
    const f = oneLane([{ lon: 0 }]);
    const car = f.vehicles[0];
    for (let t = 0; t < 10; t += DT) f.step(DT);
    const v = car.v;
    const obs = [
      { u: car.s + 8, lateral: LANES[1].offset + 0.3, height: 0 },
      { u: car.s + 8, lateral: LANES[0].offset, height: 4 },
    ];
    for (let t = 0; t < 3; t += DT) f.step(DT, obs);
    expect(car.v).toBeGreaterThan(v * 0.95);
  });

  it('positions wrap round the circumference', () => {
    const f = oneLane([{ lon: 350 }]);
    const car = f.vehicles[0];
    let total = 0;
    for (let t = 0; t < 120; t += DT) {
      f.step(DT);
      total += car.moved;
      expect(car.s).toBeGreaterThanOrEqual(0);
      expect(car.s).toBeLessThan(f.C);
    }
    expect(total).toBeGreaterThan(f.C);
  });

  it('reset() puts the fleet back where it started', () => {
    const f = createFleet(TRAFFIC, R);
    const start = f.vehicles.map((c) => c.s);
    for (let t = 0; t < 30; t += DT) f.step(DT);
    expect(f.vehicles.map((c) => c.s)).not.toEqual(start);
    f.reset();
    expect(f.vehicles.map((c) => c.s)).toEqual(start);
    expect(f.vehicles.every((c) => c.v === 0 && c.a === 0)).toBe(true);
  });

  it('lane poses and projection agree, keep left, and the westbound lane runs west', () => {
    const frame = roadFrame([0, 1, 0]);
    for (const lane of LANES) {
      const s = 37;
      const { up, forward } = lanePose(frame, R, lane, s);
      const p = project(frame, R, up.map((x) => x * R));
      expect(((((lane.dir * p.u - s) % (2 * Math.PI * R)) + 2 * Math.PI * R) % (2 * Math.PI * R))).toBeCloseTo(0, 6);
      expect(p.lateral).toBeCloseTo(lane.offset, 6);
      // right = up x forward points toward the centre line: driving on the left
      const right = [up[1] * forward[2] - up[2] * forward[1], up[2] * forward[0] - up[0] * forward[2], up[0] * forward[1] - up[1] * forward[0]];
      expect(Math.sign(right[1])).toBe(-Math.sign(lane.offset));
    }
    // At longitude 0 eastbound faces +X.
    expect(lanePose(frame, R, LANES[0], 0).forward[0]).toBeCloseTo(1, 6);
  });
});
