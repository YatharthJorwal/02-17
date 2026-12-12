import { Group, Object3D, PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createProps, puddleRadius, sway, tipped } from '../src/game/props.js';

const UP = new Vector3(0, 1, 0);
const tilt = (deg) => new Vector3(Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180), 0);

describe('props: pure parts', () => {
  it('tipped: over at more than 55 degrees', () => {
    expect(tipped(UP, UP)).toBe(false);
    expect(tipped(tilt(50), UP)).toBe(false);
    expect(tipped(tilt(56), UP)).toBe(true);
    expect(tipped(tilt(90), UP)).toBe(true);
  });

  it('puddleRadius: 0.05 to 0.55 over 2.5 s in twelfths of a second', () => {
    expect(puddleRadius(0)).toBeCloseTo(0.05);
    expect(puddleRadius(1 / 24)).toBeCloseTo(0.05); // still the first step
    expect(puddleRadius(1.25)).toBeCloseTo(0.3);
    expect(puddleRadius(2.5)).toBeCloseTo(0.55);
    expect(puddleRadius(9)).toBeCloseTo(0.55);
    for (let t = 0; t < 3; t += 0.01) expect(puddleRadius(t + 0.01)).toBeGreaterThanOrEqual(puddleRadius(t));
  });

  it('sway: stepped, small, bigger while shaking', () => {
    expect(sway(0.01, 0, 0.03)).toBe(sway(0.05, 0, 0.03)); // same twelfth of a second
    for (let t = 0; t < 10; t += 0.07) expect(Math.abs(sway(t, 1, 0.03))).toBeLessThanOrEqual(0.03);
    let most = 0;
    for (let t = 0; t < 1; t += 1 / 12) most = Math.max(most, Math.abs(sway(t, 1, 0.03, 0.5)));
    expect(most).toBeGreaterThan(0.05);
  });
});

// A planet of radius 28 at the origin, one bench and one cycle on its top.
function fakeApp() {
  const scene = new Scene();
  const place = (id, asset) => {
    const root = new Group();
    root.position.set(0, 28, 0);
    scene.add(root);
    return { id, asset, root, parts: { spawns: {}, dyns: [], byName: {} } };
  };
  const bench = place('bench_0', 'bench');
  const spawn = new Object3D();
  spawn.position.set(0.5, 0.45, 0);
  bench.root.add(spawn);
  bench.parts.spawns.perch = spawn;
  const cycle = place('cycle_0', 'cycle');
  const dyn = new Object3D();
  dyn.name = 'dyn_cycle';
  const spout = new Object3D();
  spout.name = 'spawn_milk';
  spout.position.set(0, 0.6, 0.3);
  dyn.add(spout);
  cycle.root.add(dyn);
  cycle.parts.dyns.push(dyn);
  const placements = new Map([[bench.id, bench], [cycle.id, cycle]]);
  const handlers = {};
  const listeners = {};
  const app = {
    scene,
    camera: new PerspectiveCamera(),
    planet: { placements, get: (id) => placements.get(id) },
    interactions: { points: [], on: (k, h) => (handlers[k] = h), setEnabled: vi.fn() },
    events: { emit: vi.fn(), on: (e, h) => (listeners[e] = h) },
    cat: { lookAt: vi.fn(), perch: vi.fn(), walker: { position: new Vector3(5, 28, 0), velocity: new Vector3() } },
    field: {
      upAt: (p, t) => t.copy(p).normalize(),
      surfacePoint: (d, h, t) => t.copy(d).multiplyScalar(28 + h),
    },
    buildings: { roomAt: () => null },
    audio: { play: vi.fn() },
    physics: { raycast: () => null }, // nothing under the can: the puddle falls back to the ground
  };
  return { app, handlers, listeners, dyn, spawn };
}

describe('props: perch and milk', () => {
  it('perch hops the cat onto the matching spawn and hides labels until it stands', () => {
    const { app, handlers, listeners } = fakeApp();
    createProps(app);
    handlers.perch({ id: 'perch', placement: 'bench_0' });
    const [at, heading] = app.cat.perch.mock.calls[0];
    expect(at.toArray()).toEqual([0.5, 28.45, 0]);
    expect(heading.toArray()).toEqual([0, 0, 1]);
    expect(app.interactions.setEnabled).toHaveBeenLastCalledWith(false);
    listeners['cat:stand']();
    expect(app.interactions.setEnabled).toHaveBeenLastCalledWith(true);
    handlers.perch({ id: 'perch_none', placement: 'bench_0' }); // no spawn: nothing happens
    expect(app.cat.perch).toHaveBeenCalledTimes(1);
  });

  it('carries a single fish, eats it, restocks and resets while carrying', () => {
    const { app, handlers } = fakeApp();
    const counter = { placement: 'fish_stop', kind: 'fish' };
    const tray = new Group();
    const fish = new Group();
    tray.add(fish);
    fish.position.set(0, 0.895, 0.68);
    app.cat.object = new Group();
    const head = new Object3D();
    head.name = 'head';
    app.cat.object.add(head);
    app.cat.walker.up = new Vector3(0, 1, 0);
    app.planet.get('bench_0').parts.byName.fish_take = fish;
    app.planet.placements.set('fish_stop', app.planet.get('bench_0'));
    const { points } = app.interactions;
    points.push(counter);
    const props = createProps(app);
    handlers.fish();
    handlers.fish();
    head.position.x = 3;
    props.update(1);
    expect(points).toHaveLength(1);
    expect(points[0].world.x).toBeCloseTo(3);
    expect(points[0].label).toBe('Eat fish');
    expect(fish.parent).toBe(head);
    handlers.bite();
    props.update(1);
    expect(points).toHaveLength(0);
    expect(fish.visible).toBe(false);
    expect(app.events.emit).toHaveBeenCalledWith('cat:ate', 'fish');
    props.update(26);
    expect(points).toEqual([counter]);
    handlers.fish();
    props.reset();
    props.reset();
    expect(fish.parent).toBe(tray);
    expect(fish.position.toArray()).toEqual([0, 0.895, 0.68]);
    expect(points).toEqual([counter]);
  });

  it('drinks a spill once and re-arms it only on reset', () => {
    const { app, handlers, dyn } = fakeApp();
    const props = createProps(app);
    dyn.rotation.z = Math.PI / 2;
    props.update(1);
    props.update(3);
    const pt = app.interactions.points[0];
    handlers.drink(pt);
    props.update(0.45);
    expect(pt.node.scale.x).toBeCloseTo(0.275);
    props.update(1);
    props.update(3);
    expect(pt.node.parent).toBe(null);
    expect(app.interactions.points).toHaveLength(0);
    props.reset();
    props.update(1);
    expect(app.interactions.points).toHaveLength(1);
  });

  it('a cycle that falls over spills one growing puddle with a Milk point; reset clears it', () => {
    const { app, dyn } = fakeApp();
    const props = createProps(app);
    props.update(0.1);
    expect(app.interactions.points).toHaveLength(0);
    dyn.rotation.z = Math.PI / 2;
    props.update(0.1);
    props.update(3);
    expect(app.audio.play).toHaveBeenCalledWith('splash');
    expect(app.audio.play).toHaveBeenCalledTimes(1);
    const [pt] = app.interactions.points;
    expect(pt).toMatchObject({ id: 'milk', kind: 'drink', label: 'Drink milk', placement: 'cycle_0' });
    expect(pt.world.length()).toBeCloseTo(28.012, 3);
    expect(pt.node.scale.x).toBeCloseTo(0.55);
    props.reset();
    expect(app.interactions.points).toHaveLength(0);
    expect(app.scene.children.includes(pt.node)).toBe(false);
    dyn.rotation.z = 0;
    props.update(0.1);
    expect(app.interactions.points).toHaveLength(0);
  });
});
