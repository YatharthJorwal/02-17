// The building site's frame (site_frame.glb) on a planet of radius 28: its col_ boxes in Rapier and the real walker.
// Coordinates are the GLB's own: +Y up, +Z = front (Blender -Y), origin = tangent point on the planet.
import { readFileSync } from 'node:fs';
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { parseGlb } from '../tools/inspect_glb.mjs';
import { createGravityField } from '../src/world/gravity.js';
import { placeOnSphere, sphericalToDir } from '../src/world/frame.js';
import { createWalker } from '../src/cat/walker.js';
import { DT, RAPIER, REST, step } from './helpers.js';

const R = 28;
const { json } = parseGlb(readFileSync('public/models/site_frame.glb'));
const nodes = json.nodes.map((n) => {
  const o = new Object3D();
  o.name = n.name ?? '';
  if (n.translation) o.position.fromArray(n.translation);
  if (n.rotation) o.quaternion.fromArray(n.rotation);
  if (n.scale) o.scale.fromArray(n.scale);
  o.userData = { mesh: n.mesh, extras: n.extras ?? {} };
  return o;
});
json.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => nodes[i].add(nodes[c])));
const top = new Object3D();
for (const i of json.scenes[0].nodes) top.add(nodes[i]);
top.updateMatrixWorld(true);
const byName = (name) => nodes.find((o) => o.name === name);
const STOPS = byName('lift_cabin').userData.extras.stops.split(',').map(Number);
const CABIN_Y = byName('lift_cabin').position.y;

/** A box-shaped node as { name, parent, centre, half, quat } in the asset's frame. */
const box = (o) => {
  const acc = json.accessors[json.meshes[o.userData.mesh].primitives[0].attributes.POSITION];
  const p = new Vector3();
  const q = new Quaternion();
  const s = new Vector3();
  o.matrixWorld.decompose(p, q, s);
  const lo = new Vector3().fromArray(acc.min);
  const hi = new Vector3().fromArray(acc.max);
  const centre = lo.clone().add(hi).multiplyScalar(0.5).multiply(s).applyQuaternion(q).add(p);
  return { name: o.name, parent: o.parent?.name, centre, half: hi.sub(lo).multiply(s).multiplyScalar(0.5), quat: q };
};
const COLS = nodes.filter((o) => o.name.startsWith('col_')).map(box);
const cabinCols = COLS.filter((b) => b.parent === 'lift_cabin');
const gateCols = COLS.filter((b) => b.name.startsWith('col_lift_gate_'));
const fixedCols = COLS.filter((b) => b.parent !== 'lift_cabin' && !b.name.startsWith('col_lift_gate_'));
const zone = box(byName('zone_gravity'));
const hoistPts = [0, 1, 2].map((i) => ({ pos: byName(`pt_hoist_${i}`).position.clone(), radius: byName(`pt_hoist_${i}`).userData.extras.radius }));

/** The site on a planet. cabinStop: the stop the cabin rests at (null: no cabin); openGate: the gate left out. */
async function setup({ cabinStop = null, openGate = null } = {}) {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  world.timestep = DT;
  world.createCollider(RAPIER.ColliderDesc.ball(R));
  const field = createGravityField({ radius: R });
  const frame = placeOnSphere(new Object3D(), sphericalToDir(20, 40, new Vector3()), R, 0.3);
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(frame.position.x, frame.position.y, frame.position.z).setRotation(frame.quaternion),
  );
  const add = (b, dy = 0) =>
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(b.half.x, b.half.y, b.half.z).setTranslation(b.centre.x, b.centre.y + dy, b.centre.z).setRotation(b.quat).setFriction(0.9),
      body,
    );
  fixedCols.forEach((b) => add(b));
  gateCols.forEach((b, i) => i !== openGate && add(b));
  if (cabinStop !== null) cabinCols.forEach((b) => add(b, STOPS[cabinStop] - CABIN_Y));
  const up = new Vector3(0, 1, 0).applyQuaternion(frame.quaternion);
  field.addZone({
    id: 'site',
    matrix: frame.matrixWorld.clone().multiply(new Matrix4().makeTranslation(zone.centre.x, zone.centre.y, zone.centre.z)).multiply(new Matrix4().makeScale(zone.half.x * 2, zone.half.y * 2, zone.half.z * 2)),
    up,
  });
  world.step();
  const walker = createWalker(RAPIER, world, { field, position: frame.localToWorld(new Vector3(1.8, 0.3, 8)) });
  world.step();
  const local = () => frame.worldToLocal(walker.position.clone());
  const dir = new Vector3();
  const settle = (s = 0.5) => { for (let i = 0; i < s / DT; i++) step(world, walker); };
  const put = (x, y, z, s = 0.5) => { walker.teleport(frame.localToWorld(new Vector3(x, y + REST, z))); settle(s); };
  /** Walk towards local (x, z); stops within `reach`. Returns { ok, minY } (minY: lowest local y on the way). */
  const walk = (x, z, { seconds = 6, reach = 0.1, run = false } = {}) => {
    let minY = Infinity;
    for (let i = 0; i < seconds / DT; i++) {
      const l = local();
      minY = Math.min(minY, l.y);
      if (Math.hypot(x - l.x, z - l.z) < reach) return { ok: true, minY };
      dir.set(x - l.x, 0, z - l.z).normalize().transformDirection(frame.matrixWorld);
      step(world, walker, dir, { run });
    }
    return { ok: false, minY };
  };
  return { walker, local, put, walk, settle };
}

const REST_Y = (y) => y + REST;
const GATE_Z = -1.5; // cage and gate centre line
const SLAB_X = 3.0; // a spot on the slab, in front of the gate
const CAGE_X = 4.68;

describe('site frame', () => {
  it('keeps the whole lift journey in the same interior camera as the slabs', () => {
    const zones = STOPS.map((_, i) => {
      const node = byName('zone_hoist_' + i);
      expect(node.userData.extras.room).toBe('s' + i);
      return box(node);
    });
    for (const dx of [-0.4, 0.4]) for (const dz of [-0.4, 0.4]) {
      const p = byName('lift_cabin').position.clone().add(new Vector3(dx, 0, dz));
      for (p.y = STOPS[0] + REST; p.y <= STOPS.at(-1) + REST; p.y += 0.02) {
        expect(zones.some(({ centre, half }) => ['x', 'y', 'z'].every((key) => Math.abs(p[key] - centre[key]) <= half[key]))).toBe(true);
      }
    }
  });

  it('walks the stair both ways without a jump or hoist', async () => {
    const s = await setup();
    s.put(-3.18, 0.1, -2.6);
    expect(s.walk(2.6, -2.6).ok).toBe(true);
    s.settle();
    expect(s.local().y).toBeCloseTo(REST_Y(3.1), 1);
    expect(s.walk(-3.18, -2.6).ok).toBe(true);
    s.settle();
    expect(s.local().y).toBeCloseTo(REST_Y(0.1), 1);
  });

  it('walks up the plank ramp onto the ground slab', async () => {
    const s = await setup();
    s.put(1.8, -0.55, 8); // on the curved ground in front: the ramp foot is ~0.5 m under the tangent plane
    expect(s.walk(1.8, 2.3, { seconds: 10 }).ok).toBe(true);
    s.settle();
    expect(s.local().y).toBeCloseTo(REST_Y(0.1), 1);
    expect(s.walker.grounded).toBe(true);
  });

  for (const i of [0, 1, 2]) {
    it(`stop ${i}: slab to cage and back, the gap never traps; the hoist point covers the cage`, async () => {
      const s = await setup({ cabinStop: i, openGate: i });
      const y = STOPS[i];
      s.put(SLAB_X, y, GATE_Z);
      expect(s.local().y).toBeCloseTo(REST_Y(y), 1);
      const inn = s.walk(CAGE_X, GATE_Z);
      expect(inn.ok).toBe(true);
      s.settle(0.3);
      const l = s.local();
      expect(l.y).toBeCloseTo(REST_Y(y), 1);
      expect(inn.minY).toBeGreaterThan(y - 0.05);
      const pt = hoistPts[i];
      expect(pt.pos.distanceTo(l)).toBeLessThan(pt.radius);
      // the cage's corners too: the point must reach wherever the cat can stand
      for (const [dx, dz] of [[-0.45, -0.45], [-0.45, 0.45], [0.45, -0.45], [0.45, 0.45]])
        expect(pt.pos.distanceTo(new Vector3(CAGE_X + dx, y + REST, GATE_Z + dz))).toBeLessThan(pt.radius);
      const out = s.walk(SLAB_X, GATE_Z);
      expect(out.ok).toBe(true);
      expect(out.minY).toBeGreaterThan(y - 0.05);
      s.settle(0.3);
      expect(s.local().y).toBeCloseTo(REST_Y(y), 1);
    });

    it(`floor ${i}: with the gate closed the walker cannot walk into the shaft`, async () => {
      const s = await setup({ cabinStop: i === 0 ? 2 : 0 });
      const y = STOPS[i];
      s.put(SLAB_X, y, GATE_Z);
      s.walk(CAGE_X + 0.3, GATE_Z, { seconds: 4 });
      const l = s.local();
      expect(l.x).toBeLessThan(3.94);
      expect(l.y).toBeGreaterThan(y - 0.05);
    });
  }

  // Walk from the middle of each side of a slab out over its edge, along the whole edge in 0.5 m steps.
  // Walk from inside each side of a slab out over its edge, along the whole edge in 0.5 m steps.
  // The hoist gate is closed (cabin elsewhere); the stair hole has its own rail. An edge point is open when the walker ends up well below the slab.
  const EDGES = {
    '+x': (t) => [[3.0, t], [5.5, t]], '-x': (t) => [[-3.0, t], [-5.5, t]],
    '+z': (t) => [[t, 2.5], [t, 5.5]], '-z': (t) => [[t, -2.5], [t, -5.5]],
  };
  const range = (n) => Array.from({ length: 2 * n + 1 }, (_, k) => (k - n) / 2);
  async function openEdges(floor) {
    const y = STOPS[floor];
    const out = {};
    for (const [edge, line] of Object.entries(EDGES)) {
      for (const t of range(edge.endsWith('x') ? 6 : 7)) {
        const s = await setup({ cabinStop: floor === 1 ? 2 : 0 });
        const [[sx, sz], [ex, ez]] = line(t);
        s.put(sx, y, sz, 0.3);
        if (s.local().y < y - 0.1) continue; // started in the stair hole or off the slab: not a test of the edge
        s.walk(ex, ez, { seconds: 5, reach: 0.05 });
        if (s.local().y < y - 0.5) (out[edge] ??= []).push(t);
      }
    }
    return out;
  }
  for (const floor of [1, 2])
    it(`floor ${floor}: the walker cannot walk off any slab edge (kerb, gate closed)`, async () => {
      expect(await openEdges(floor)).toEqual({});
    }, 120000);
});
