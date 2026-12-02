import RAPIER from '@dimforge/rapier3d-compat';
import { describe, expect, it } from 'vitest';
import { Group, Vector3 } from 'three';
import { PLANET_RADIUS } from '../src/content/layout.js';
import { DOGS } from '../src/content/dogs.js';
import { createEmitter } from '../src/core/events.js';
import { ALERT, DOG_KEYS, DOG_POSES, GREET, HEAR, PEEK, createDogs, dogPose, freshDog, stepDog } from '../src/life/dogs.js';
import { sphericalToDir } from '../src/world/frame.js';
import { createGravityField } from '../src/world/gravity.js';
import { createPhysics } from '../src/world/physics.js';

const DT = 1 / 60;
const run = (mem, seconds, sense) => {
  const sounds = [];
  for (let t = 0; t < seconds; t += DT) {
    const s = stepDog(mem, { dt: DT, ...sense });
    if (s) sounds.push(s);
  }
  return sounds;
};

describe('dogs: pose tables', () => {
  it('every pose gives finite numbers for every key at any time', () => {
    for (const state of Object.keys(DOG_POSES)) {
      for (const t of [0, 0.3, 5.3, 100]) {
        const a = dogPose(state, t);
        for (const key of DOG_KEYS) expect(Number.isFinite(a[key]), `${state}.${key}`).toBe(true);
      }
    }
  });

  it('asleep: curled, eyes shut, breathing; peeking: one eye open; alert: head up, ears pricked', () => {
    const sleep = dogPose('sleep', 0.9);
    expect([sleep.eyeL, sleep.eyeR]).toEqual([0.1, 0.1]);
    expect(sleep.sink).toBeGreaterThan(0.5);
    expect(sleep.tailY).toBeGreaterThan(0.8);
    expect(dogPose('sleep', 0.9).breathe).not.toBe(dogPose('sleep', 2.7).breathe);
    const peek = dogPose('peek', 0.9);
    expect([peek.eyeL, peek.eyeR]).toEqual([1, 0.1]);
    expect(peek.turnR).not.toBe(0);
    const alert = dogPose('alert', 0.9);
    expect(alert.headX).toBeLessThan(sleep.headX);
    expect(alert.prick).toBeLessThan(0);
    expect(Math.min(alert.eyeL, alert.eyeR)).toBeGreaterThanOrEqual(1);
  });

  it('an ear flicks now and then in its sleep', () => {
    const flicks = new Set();
    for (let t = 0; t < 12; t += 1 / 12) flicks.add(dogPose('sleep', t).earL > 0.1);
    expect(flicks).toEqual(new Set([true, false]));
  });

  it('the tail thumps only when sniffed', () => {
    const beats = (state) => new Set(Array.from({ length: 24 }, (_, i) => dogPose(state, i / 12).thump > 0.2));
    expect(beats('greet')).toEqual(new Set([true, false]));
    expect(beats('alert')).toEqual(new Set([false]));
  });
});

describe('dogs: moods', () => {
  it('the cat close by: it peeks, and sleeps again when the cat leaves', () => {
    const mem = freshDog();
    run(mem, 1, { dist: PEEK + 1 });
    expect(mem.state).toBe('sleep');
    run(mem, 0.2, { dist: PEEK - 0.2 });
    expect(mem.state).toBe('peek');
    run(mem, 0.2, { dist: PEEK + 0.1 }); // hysteresis at the edge
    expect(mem.state).toBe('peek');
    run(mem, 0.2, { dist: PEEK * 2 });
    expect(mem.state).toBe('sleep');
  });

  it('a meow within earshot: head up and a whine, then down again after a few seconds', () => {
    const mem = freshDog();
    expect(stepDog(mem, { dt: DT, dist: HEAR + 0.5, meow: true })).toBe(null);
    expect(mem.state).toBe('sleep');
    expect(stepDog(mem, { dt: DT, dist: HEAR - 0.5, meow: true })).toBe('whine');
    expect(mem.state).toBe('alert');
    expect(stepDog(mem, { dt: DT, dist: HEAR - 0.5, meow: true })).toBe(null); // no second whine while up
    run(mem, ALERT - 0.5, { dist: 3 });
    expect(mem.state).toBe('alert');
    run(mem, 1, { dist: 3 });
    expect(mem.state).toBe('sleep');
  });

  it('a sniff: woof, thump, sleep; a meow does not cut it short', () => {
    const mem = freshDog();
    expect(stepDog(mem, { dt: DT, dist: 0.8, poke: true })).toBe('woof');
    expect(mem.state).toBe('greet');
    expect(run(mem, 1, { dist: 0.8, meow: true })).toEqual([]);
    expect(mem.state).toBe('greet');
    run(mem, GREET, { dist: 3 });
    expect(mem.state).toBe('sleep');
  });
});

describe('dogs: the shell', () => {
  async function make(dogs) {
    await RAPIER.init();
    const sounds = [];
    const said = [];
    const handlers = {};
    const app = {
      RAPIER,
      events: createEmitter(),
      scene: new Group(),
      assets: { has: () => false },
      render: { adopt() {} },
      field: createGravityField({ radius: PLANET_RADIUS }),
      planet: { get: () => null },
      buildings: { current: null, roomAt: () => null },
      interactions: { points: [], on: (kind, fn) => (handlers[kind] = fn) },
      people: { through: new Set() },
      audio: { play: (name) => sounds.push(name) },
      ui: { speech: (id, { text }) => said.push([id, text]) },
      cat: { walker: { position: sphericalToDir(0, 20, new Vector3()).multiplyScalar(PLANET_RADIUS) } },
    };
    app.physics = createPhysics(app);
    app.dogs = createDogs(app, dogs);
    app.physics.step();
    return { app, sounds, said, handlers };
  }
  const dog = { id: 'kalu', at: { lat: 0, lon: 0, heading: 0 }, paint: { d_coat: '#3a2a20' }, lines: ['...wuff.'] };

  it('stands where it is told, with a Sniff point, a low collider and three placeholder boxes', async () => {
    const { app } = await make([dog]);
    const d = app.dogs.list[0];
    expect(d.root.position.length()).toBeCloseTo(PLANET_RADIUS, 6);
    expect(app.interactions.points).toEqual([d.point]);
    expect(d.point).toMatchObject({ id: 'dog_kalu', kind: 'dog', label: 'Sniff', radius: 1.2 });
    expect(Object.keys(d.parts.byName).sort()).toEqual(['body', 'head', 'tail']);
    expect(app.people.through.size).toBe(1);
    // the cat can stand on it: a ray straight down from above the dog hits its box well under 0.4 m up
    const up = d.root.position.clone().normalize();
    const hit = app.physics.raycast(d.root.position.clone().addScaledVector(up, 1), up.clone().negate(), 2);
    expect(hit).toBeTruthy();
    expect(1 - hit.distance).toBeLessThan(0.4);
  });

  it('sniffed: woof and a line; a meow nearby: whine; and reset puts it back to sleep', async () => {
    const { app, sounds, said, handlers } = await make([dog]);
    const d = app.dogs.list[0];
    app.cat.walker.position.copy(d.root.position).addScaledVector(new Vector3(0, 0, 1), 0.8);
    handlers.dog(d.point);
    app.dogs.update(DT);
    expect(sounds).toEqual(['woof']);
    expect(said).toEqual([['dog_kalu', '...wuff.']]);
    for (let t = 0; t < GREET + 0.5; t += DT) app.dogs.update(DT);
    expect(d.mem.state).not.toBe('greet');
    app.events.emit('cat:meow');
    app.dogs.update(DT);
    expect(sounds).toEqual(['woof', 'whine']);
    expect(d.mem.state).toBe('alert');
    app.dogs.reset();
    expect(d.mem.state).toBe('sleep');
  });

  it('a dog behind the planet does nothing', async () => {
    const { app, sounds } = await make([dog]);
    const d = app.dogs.list[0];
    d.root.visible = false;
    app.cat.walker.position.copy(d.root.position);
    app.events.emit('cat:meow');
    app.dogs.update(DT);
    expect(sounds).toEqual([]);
  });

  it('the content: unique ids, and every dog says something', () => {
    expect(new Set(DOGS.map((d) => d.id)).size).toBe(DOGS.length);
    for (const d of DOGS) expect(d.lines?.length, d.id).toBeGreaterThan(0);
  });
});
