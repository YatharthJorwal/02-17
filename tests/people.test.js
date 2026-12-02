import RAPIER from '@dimforge/rapier3d-compat';
import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, Object3D, Vector3 } from 'three';
import { PLANET_RADIUS } from '../src/content/layout.js';
import { PEOPLE } from '../src/content/people.js';
import { createEmitter } from '../src/core/events.js';
import { COOLDOWN, HEAR, NEAR, catInWay, createPeople, createWalk, freshMemory, shouldReact, stepWalk, turnToward, walkAt } from '../src/life/people.js';
import { EXTRAS, GESTURES, JOINTS, OPTIONAL, POSES, anglesAt, createPerson, lookKey } from '../src/life/person.js';
import { placeOnSphere, sphericalToDir } from '../src/world/frame.js';
import { createGravityField } from '../src/world/gravity.js';
import { createPhysics } from '../src/world/physics.js';

const DT = 1 / 60;
// Every node of person.glb, from docs/CONTRACT.md 8.5 and the wave 3 parts (docs/progress/_wave3.md)
const CONTRACT_NODES = [
  'person_root', 'hips', 'torso', 'head', 'eye_l', 'eye_r', 'hair_short', 'hair_long', 'hair_bun', 'hair_bald_ring',
  'cap', 'turban', 'headscarf', 'moustache', 'beard', 'glasses', 'bindi', 'arm_l', 'fore_l', 'sleeve_l', 'item_bag',
  'arm_r', 'fore_r', 'sleeve_r', 'item_glass', 'item_phone', 'dupatta', 'apron', 'shawl', 'skirt', 'leg_l', 'shin_l',
  'leg_r', 'shin_r', 'skirt_sit', 'helmet', 'vest', 'item_broom', 'item_stick', 'item_tasla',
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

  it('a long loop right round the planet: 50 laps and still exactly on it', () => {
    // the pavement of his street, all the way round, never stopping
    const w = createWalk({ path: Array.from({ length: 18 }, (_, i) => [8.26, i * 20]), speed: 1.4, pause: 0, loop: true });
    const start = pos(w);
    const dir = new Vector3();
    const normal = new Vector3();
    const laps = [];
    let worst = 0;
    let steps = 0;
    while (w.laps < 50) {
      stepWalk(w, DT);
      steps++;
      walkAt(w, dir, new Vector3());
      // off the ground, or off the great circle between the two points it is walking between?
      normal.crossVectors(w.stops[w.leg], w.stops[(w.leg + 1) % w.stops.length]).normalize();
      worst = Math.max(worst, Math.abs(dir.length() - 1) * PLANET_RADIUS, Math.abs(dir.dot(normal)) * PLANET_RADIUS);
      if (w.leg === 0 && w.s === 0) {
        expect(pos(w).distanceTo(start)).toBeLessThan(1e-9);
        laps.push(steps);
        steps = 0;
      }
    }
    expect(laps.length).toBe(50);
    expect(worst).toBeLessThan(1e-6);
    expect(Math.max(...laps)).toBe(Math.min(...laps)); // every lap takes the same time: nothing creeps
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
    // on a stall roof or a car right above the lane: they walk on under it
    for (const h of [1.4, 3, 6]) expect(catInWay(here, fwd, here.clone().addScaledVector(fwd, 0.8).addScaledVector(up, h))).toBe(false);
    expect(stepWalk(w, DT, false)).toBeGreaterThan(0);
  });

  it('turns round at the end of an open path instead of walking backwards', () => {
    const up = new Vector3(0, 1, 0);
    const facing = new Vector3(0, 0, 1);
    const back = new Vector3(0, 0, -1); // exactly opposite: a lerp never leaves the line
    let t = 0;
    while (facing.dot(back) < 0.9 && t < 5) {
      turnToward(facing, back, up, 1 - Math.exp(-6 * DT));
      t += DT;
    }
    expect(t).toBeLessThan(1);
    expect(facing.length()).toBeCloseTo(1, 6);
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

  it('a wall between them: coming near and meowing do nothing, a poke still does', () => {
    const mem = freshMemory();
    expect(shouldReact(mem, { now: 0, dist: 1, seen: false })).toBe(false);
    expect(mem.near).toBe(false); // behind a wall is as good as far away
    expect(shouldReact(mem, { now: 1, dist: 1, meow: true, seen: false })).toBe(false);
    expect(shouldReact(mem, { now: 2, dist: 1, seen: true })).toBe(true); // the cat comes round the corner
    expect(shouldReact(mem, { now: 2 + COOLDOWN + 1, dist: 3, meow: true, seen: false })).toBe(false);
    expect(shouldReact(mem, { now: 2 + COOLDOWN + 2, dist: 3, poke: true, seen: false })).toBe(true);
  });

  it("entry.near: a person's own reach, for coming near and for a meow", () => {
    expect(shouldReact(freshMemory(), { now: 0, dist: 3.5 })).toBe(false);
    expect(shouldReact(freshMemory(), { now: 0, dist: 3.5, near: 4 })).toBe(true);
    expect(shouldReact(freshMemory(), { now: 0, dist: 0.8, near: 0.5 })).toBe(false);
    const mem = { ...freshMemory(), near: true }; // already watching
    expect(shouldReact(mem, { now: 0, dist: HEAR + 1, near: HEAR + 2, meow: true })).toBe(true);
    expect(shouldReact(freshMemory(), { now: 0, dist: HEAR - 1, near: 0.5, meow: true })).toBe(true); // ears stay as they were
  });
});

// The shell with real physics and box people (no models, no browser).
describe('people: the shell', () => {
  const at = (lon, height = 0) => sphericalToDir(0, lon, new Vector3()).multiplyScalar(PLANET_RADIUS + height);
  const M = 180 / (Math.PI * PLANET_RADIUS); // degrees of longitude per metre on the equator
  const person = (id, lon, more = {}) => ({ id, at: { lat: 0, lon, heading: 0 }, look: {}, pose: 'stand', react: 'greet', lines: ['Aao.'], ...more });

  async function make(people) {
    await RAPIER.init();
    const said = [];
    const home = placeOnSphere(new Group(), sphericalToDir(0, 0, new Vector3()), PLANET_RADIUS, 0);
    const placements = new Map([['home', { id: 'home', root: home, parts: { colliders: [] } }]]);
    placements.get('home').owner = placements.get('home');
    const app = {
      RAPIER,
      events: createEmitter(),
      scene: new Group(),
      assets: { has: () => false },
      render: { adopt() {} },
      field: createGravityField({ radius: PLANET_RADIUS }),
      planet: { placements, get: (id) => placements.get(id), localToWorld: (id, v) => v.applyMatrix4(home.matrixWorld) },
      buildings: { current: null, roomAt: () => null },
      interactions: { points: [] },
      ui: { speech: (id) => said.push(id) },
      cat: { mode: 'play', walker: { position: at(1.5 * M, 0.17) } }, // 1.5 m east of lon 0
    };
    app.physics = createPhysics(app);
    app.people = createPeople(app, people);
    app.physics.step(); // queries only see colliders after a step
    return { app, said, wall };

    // Something solid half way between a standing head at lon 0 and the cat.
    function wall() {
      const mid = at(0, 1.5).lerp(app.cat.walker.position, 0.5);
      const body = app.physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(mid.x, mid.y, mid.z));
      app.physics.world.createCollider(RAPIER.ColliderDesc.ball(0.4), body);
      app.physics.step();
    }
  }

  it('reacts to the cat coming near and turns its head, with nothing in between', async () => {
    const { app, said } = await make([person('a', 0)]);
    app.people.update(DT);
    expect(said).toEqual(['a']);
    expect(app.people.list[0].puppet.look.yaw).not.toBe(0);
  });

  it('does neither through a wall; a poke still works', async () => {
    const { app, said, wall } = await make([person('a', 0)]);
    wall();
    app.events.emit('cat:meow');
    app.people.update(DT);
    expect(said).toEqual([]);
    expect(app.people.list[0].puppet.look.yaw).toBe(0);
    app.events.emit('point:activate', app.people.list[0].point);
    app.people.update(DT);
    expect(said).toEqual(['a']);
  });

  it('somebody standing in between is not a wall', async () => {
    const { app, said } = await make([person('a', 0), person('b', 0.75 * M, { react: 'ignore' })]);
    app.people.update(DT);
    expect(said).toEqual(['a']);
  });

  it('the cat inside a building: only the people in that building notice', async () => {
    const { app, said } = await make([person('out', 0), person('in', 0, { at: { placement: 'home', x: 0, y: 0, z: 1, heading: 0 } })]);
    expect(app.people.list.map((p) => p.home)).toEqual([null, 'home']);
    app.buildings.current = { building: 'home', room: 'hall', floor: 0 };
    app.people.update(DT);
    expect(said).toEqual(['in']);
  });

  it('entry.near: he watches from further', async () => {
    const { app, said } = await make([person('a', -2 * M), person('b', -2 * M, { near: 4 })]); // both 3.5 m from the cat
    app.people.update(DT);
    expect(said).toEqual(['b']);
  });

  it('hidden behind the planet: no puppet update, no reaction, but a walker keeps walking', async () => {
    const walk = { path: [[0, 0], [0, 3 * M]], speed: 1, pause: 0, loop: false };
    const { app, said } = await make([person('w', 0, { walk })]);
    const p = app.people.list[0];
    const from = p.root.position.clone();
    p.root.visible = false;
    let updates = 0;
    p.puppet.update = () => updates++;
    app.cat.walker.position.copy(at(-30 * M)); // out of its way
    for (let i = 0; i < 60; i++) app.people.fixedUpdate(DT);
    app.cat.walker.position.copy(p.root.position).add(at(0.5 * M)).sub(at(0)); // and now right beside it
    app.people.update(DT);
    expect(p.root.position.distanceTo(from)).toBeGreaterThan(0.9);
    expect(updates).toBe(0);
    expect(said).toEqual([]);
    expect(p.walked).toBe(0); // no stride saved up for when it comes back into view
    p.root.visible = true;
    app.people.update(DT);
    expect(updates).toBe(1);
    expect(said).toEqual(['w']);
  });
});

// person.glb's joints at their real places (node tools/inspect_glb.mjs public/models/person.glb), without its meshes.
function figure() {
  const byName = {};
  const node = (name, parent, x = 0, y = 0, z = 0, object = new Object3D()) => {
    object.name = name;
    object.position.set(x, y, z);
    parent?.add(object);
    return (byName[name] = object);
  };
  const root = node('person_root');
  const hips = node('hips', root, 0, 0.86, 0);
  const torso = node('torso', hips, 0, 0.11, 0);
  node('head', torso, 0, 0.34, 0);
  node('fore_l', node('arm_l', torso, 0.21, 0.28, 0), 0.04, -0.26, 0);
  const hand = node('fore_r', node('arm_r', torso, -0.21, 0.28, 0), -0.04, -0.26, 0);
  node('shin_l', node('leg_l', hips, 0.1, -0.06, 0), 0, -0.37, 0);
  node('shin_r', node('leg_r', hips, -0.1, -0.06, 0), 0, -0.37, 0);
  node('skirt', hips, 0, -0.24, 0);
  node('skirt_sit', hips, 0, -0.1, 0.1);
  // a broom 1.3 long, gripped 0.2 from its top, modelled leaning forward in the hand
  const broom = node('item_broom', hand, 0, -0.285, 0.03, new Mesh(new BoxGeometry(0.04, 1.3, 0.04).translate(0, -0.45, 0)));
  broom.rotation.x = -0.5;
  return { root, byName, broom, bristles: () => broom.localToWorld(new Vector3(0, -1.1, 0)) };
}

describe('people: the puppet', () => {
  it('a skirt lies over the lap of somebody sitting or asleep, and hangs otherwise', () => {
    const { byName } = figure();
    const puppet = createPerson(byName);
    const shown = () => [byName.skirt.visible, byName.skirt_sit.visible];
    puppet.setLook({ wear: ['skirt'] });
    expect(shown()).toEqual([true, false]);
    puppet.pose('sit');
    expect(shown()).toEqual([false, true]);
    puppet.pose('sleep');
    expect(shown()).toEqual([false, true]);
    puppet.pose('talk');
    expect(shown()).toEqual([true, false]);
    puppet.pose('sit');
    puppet.setLook({ wear: [] }); // trousers
    expect(shown()).toEqual([false, false]);
  });

  it('an older model without skirt_sit keeps its skirt on when sitting', () => {
    const { byName } = figure();
    delete byName.skirt_sit;
    const puppet = createPerson(byName);
    puppet.setLook({ wear: ['skirt'] });
    puppet.pose('sit');
    expect(byName.skirt.visible).toBe(true);
  });

  it('sweeping: the bristles stay on the ground and go across it', () => {
    const { root, byName, broom, bristles } = figure();
    const puppet = createPerson(byName);
    puppet.setLook({ wear: ['item_broom'] });
    puppet.pose('sweep');
    let left = Infinity;
    let right = -Infinity;
    for (let i = 0; i < 40; i++) {
      puppet.update(1 / 12);
      root.updateMatrixWorld(true);
      const tip = bristles();
      expect(Math.abs(tip.y)).toBeLessThan(0.005);
      expect(tip.z).toBeGreaterThan(0.3); // in front of the feet
      left = Math.min(left, tip.x);
      right = Math.max(right, tip.x);
    }
    expect(right - left).toBeGreaterThan(0.5);
    // any other pose carries it as it was modelled
    puppet.pose('stand');
    puppet.update(1 / 12);
    expect(broom.rotation.x).toBeCloseTo(-0.5, 6);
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

  it('every part a look can wear is a node of the contract', () => {
    for (const part of OPTIONAL) expect(CONTRACT_NODES).toContain(part);
  });

  it('no two people look alike: the same paint and the same parts', () => {
    expect(lookKey({ paint: { p_top: '#AA0000', p_skin: '#111111' }, wear: ['cap', 'beard'] })).toBe(
      lookKey({ paint: { p_skin: '#111111', p_top: '#aa0000' }, wear: ['beard', 'cap'] }),
    );
    expect(lookKey({ paint: { p_top: '#aa0000' }, wear: ['cap'] })).not.toBe(lookKey({ paint: { p_top: '#aa0000' }, wear: ['beard'] }));
    const seen = new Map();
    for (const p of PEOPLE) {
      const key = lookKey(p.look);
      expect(seen.get(key), `${p.id} looks just like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, p.id);
    }
  });

  it('the content uses only known poses, reactions and parts', () => {
    const parts = new Set(OPTIONAL);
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
