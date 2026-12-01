import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { PLANET_RADIUS } from '../src/content/layout.js';
import { PEOPLE } from '../src/content/people.js';
import { COOLDOWN, NEAR, catInWay, createWalk, freshMemory, shouldReact, stepWalk, walkAt } from '../src/life/people.js';
import { EXTRAS, GESTURES, JOINTS, POSES, anglesAt } from '../src/life/person.js';
import { sphericalToDir } from '../src/world/frame.js';

const DT = 1 / 60;
// Every node of person.glb, from docs/CONTRACT.md 8.5
const CONTRACT_NODES = [
  'person_root', 'hips', 'torso', 'head', 'eye_l', 'eye_r', 'hair_short', 'hair_long', 'hair_bun', 'hair_bald_ring',
  'cap', 'turban', 'headscarf', 'moustache', 'beard', 'glasses', 'bindi', 'arm_l', 'fore_l', 'sleeve_l', 'item_bag',
  'arm_r', 'fore_r', 'sleeve_r', 'item_glass', 'item_phone', 'dupatta', 'apron', 'shawl', 'skirt', 'leg_l', 'shin_l',
  'leg_r', 'shin_r',
];
const pos = (w) => {
  const dir = new Vector3();
  walkAt(w, dir, new Vector3());
  return dir.multiplyScalar(PLANET_RADIUS);
};

describe('people: walking', () => {
  const WALK = { path: [[4.3, -10], [4.3, 10], [-4.3, 10]], speed: 1.2, loop: true };

  it('goes round its loop and comes back to the start within a few centimetres', () => {
    const w = createWalk(WALK);
    const start = pos(w);
    let worst = 0;
    for (let i = 0; i < 60 * 600 && w.laps === 0; i++) {
      stepWalk(w, DT);
      worst = Math.max(worst, Math.abs(pos(w).length() - PLANET_RADIUS));
    }
    expect(w.laps).toBe(1);
    expect(pos(w).distanceTo(start)).toBeLessThan(0.03);
    expect(worst).toBeLessThan(1e-6); // stays on the ground all the way
  });

  it('pauses at each point', () => {
    const w = createWalk(WALK);
    for (let i = 0; i < 60 * 60 && w.leg === 0; i++) stepWalk(w, DT);
    expect(w.leg).toBe(1);
    const at = pos(w);
    for (let t = 0; t < w.pause - 0.1; t += DT) expect(stepWalk(w, DT)).toBe(0);
    expect(pos(w).distanceTo(at)).toBe(0);
    for (let t = 0; t < 0.5; t += DT) stepWalk(w, DT);
    expect(pos(w).distanceTo(at)).toBeGreaterThan(0.2);
  });

  it('an open path walks back the way it came', () => {
    const w = createWalk({ ...WALK, loop: false });
    expect(w.stops.length).toBe(4); // a, b, c, b
    expect(w.stops[3].distanceTo(w.stops[1])).toBe(0);
  });

  it('stops for the cat in its way and goes on when it leaves', () => {
    const w = createWalk(WALK);
    const here = pos(w);
    const fwd = walkAt(w, new Vector3(), new Vector3());
    const up = here.clone().normalize();
    const cat = here.clone().addScaledVector(fwd, 0.9).addScaledVector(up, 0.17);
    expect(catInWay(here, fwd, cat)).toBe(true);
    for (let t = 0; t < 3; t += DT) expect(stepWalk(w, DT, catInWay(pos(w), fwd, cat))).toBe(0);
    // behind, or well to one side: not in the way
    expect(catInWay(here, fwd, here.clone().addScaledVector(fwd, -1).addScaledVector(up, 0.17))).toBe(false);
    const side = new Vector3().crossVectors(up, fwd);
    expect(catInWay(here, fwd, here.clone().addScaledVector(fwd, 0.9).addScaledVector(side, 1.2))).toBe(false);
    expect(stepWalk(w, DT, false)).toBeGreaterThan(0);
  });
});

describe('people: reactions', () => {
  it('fires once on approach, then waits out its cooldown', () => {
    const mem = freshMemory();
    expect(shouldReact(mem, { now: 0, dist: 5 })).toBe(false);
    expect(shouldReact(mem, { now: 1, dist: NEAR - 0.1 })).toBe(true);
    expect(shouldReact(mem, { now: 1.1, dist: NEAR - 0.5 })).toBe(false); // still near: no repeat
    expect(shouldReact(mem, { now: 2, dist: 4 })).toBe(false); // left
    expect(shouldReact(mem, { now: 3, dist: 1 })).toBe(false); // back, but inside the cooldown
    expect(shouldReact(mem, { now: 4, dist: 6, meow: true })).toBe(false); // too far to hear, and cooling down
    expect(shouldReact(mem, { now: 1 + COOLDOWN + 0.1, dist: 3, meow: true })).toBe(true); // a meow, after the cooldown
    expect(shouldReact(mem, { now: 1 + COOLDOWN + 0.2, dist: 3, meow: true })).toBe(false);
  });

  it('a poke reacts at once but not over and over', () => {
    const mem = freshMemory();
    expect(shouldReact(mem, { now: 0, dist: 1 })).toBe(true);
    expect(shouldReact(mem, { now: 0.5, dist: 1, poke: true })).toBe(false);
    expect(shouldReact(mem, { now: 2, dist: 1, poke: true })).toBe(true);
  });

  it('hysteresis: hovering at the edge does not re-trigger', () => {
    const mem = freshMemory();
    shouldReact(mem, { now: 0, dist: NEAR - 0.05 });
    expect(mem.near).toBe(true);
    shouldReact(mem, { now: 20, dist: NEAR + 0.05 });
    expect(mem.near).toBe(true);
    expect(shouldReact(mem, { now: 21, dist: NEAR - 0.05 })).toBe(false);
  });
});

describe('people: pose tables', () => {
  const keys = new Set([...Object.keys(JOINTS), ...EXTRAS]);
  const tables = [...Object.entries(POSES), ...Object.entries(GESTURES)];

  it('JOINTS only drives nodes that exist in the contract', () => {
    for (const [node, axis, sign] of Object.values(JOINTS)) {
      expect(CONTRACT_NODES).toContain(node);
      expect(['x', 'y', 'z']).toContain(axis);
      expect(Math.abs(sign)).toBe(1);
    }
  });

  it('every pose and gesture names only known joints', () => {
    for (const [name, table] of tables) {
      for (const key of [...Object.keys(table.angles ?? {}), ...Object.keys(table.move ?? {})]) {
        expect(keys.has(key), `${name}.${key}`).toBe(true);
      }
    }
  });

  it('every pose gives finite angles at any time, walking or with a gesture', () => {
    for (const name of Object.keys(POSES)) {
      for (const t of [0, 0.37, 3.1, 100]) {
        const sets = [anglesAt(name, t), anglesAt(name, t, { walking: true, stride: t * 3 }), anglesAt(name, t, { gesture: { name: 'shoo', t: 1 } })];
        for (const a of sets) for (const [k, v] of Object.entries(a)) expect(Number.isFinite(v), `${name}.${k}`).toBe(true);
      }
    }
  });

  it('the content uses only known poses, reactions and parts', () => {
    const parts = new Set(CONTRACT_NODES);
    const reacts = new Set(['look', 'greet', 'shoo', 'startle', 'feed', 'ignore']);
    expect(new Set(PEOPLE.map((p) => p.id)).size).toBe(PEOPLE.length);
    for (const p of PEOPLE) {
      expect(POSES[p.pose], p.id).toBeTruthy();
      expect(reacts.has(p.react), p.id).toBe(true);
      for (const part of p.look.wear) expect(parts.has(part), `${p.id}: ${part}`).toBe(true);
      expect(p.lines.length).toBeGreaterThan(0);
    }
  });

  it('an open walk path starts where its first point is', () => {
    const w = createWalk({ path: [[4.3, -40], [4.3, 20]], loop: false });
    expect(pos(w).distanceTo(sphericalToDir(4.3, -40, new Vector3()).multiplyScalar(PLANET_RADIUS))).toBeLessThan(1e-9);
  });
});
