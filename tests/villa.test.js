// The cat walks the whole villa: the col_ boxes of villa.glb on a planet of radius 28, the real walker,
// steered leg by leg (no teleporting). Coordinates are the GLB's own (three.js: x right, y up, z front).
import { readFileSync } from 'node:fs';
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { parseGlb } from '../tools/inspect_glb.mjs';
import { createGravityField } from '../src/world/gravity.js';
import { placeOnSphere, sphericalToDir } from '../src/world/frame.js';
import { createWalker } from '../src/cat/walker.js';
import { DT, RAPIER, REST } from './helpers.js';

const R = 28;
const F1 = 3.1; // first-floor slab top

/** Every col_ and zone_ node of a GLB: { name, centre, half, quat, matrix } in the asset's frame. */
function boxes(file) {
  const { json } = parseGlb(readFileSync(file));
  const objs = json.nodes.map((n) => {
    const o = new Object3D();
    o.name = n.name ?? '';
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    o.userData.mesh = n.mesh;
    return o;
  });
  json.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => objs[i].add(objs[c])));
  const top = new Object3D();
  for (const i of json.scenes[0].nodes) top.add(objs[i]);
  top.updateMatrixWorld(true);
  return objs
    .filter((o) => /^(col|zone)_/.test(o.name) && o.userData.mesh !== undefined)
    .map((o) => {
      const acc = json.accessors[json.meshes[o.userData.mesh].primitives[0].attributes.POSITION];
      const min = new Vector3().fromArray(acc.min);
      const max = new Vector3().fromArray(acc.max);
      const p = new Vector3();
      const q = new Quaternion();
      const s = new Vector3();
      o.matrixWorld.decompose(p, q, s);
      const c = min.clone().add(max).multiplyScalar(0.5);
      const size = max.clone().sub(min);
      const matrix = o.matrixWorld.clone().multiply(new Matrix4().makeTranslation(c)).multiply(new Matrix4().makeScale(size.x, size.y, size.z));
      return { name: o.name, centre: c.multiply(s).applyQuaternion(q).add(p), half: size.multiply(s).multiplyScalar(0.5), quat: q, matrix };
    });
}

const ALL = boxes('public/models/villa.glb');
const zone = (id) => ALL.find((b) => b.name === `zone_${id}`);

async function setup(asset = 'villa') {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  world.timestep = DT;
  world.createCollider(RAPIER.ColliderDesc.ball(R));
  const field = createGravityField({ radius: R });
  const frame = placeOnSphere(new Object3D(), sphericalToDir(-30, 180, new Vector3()), R, 0.3);
  frame.updateMatrixWorld(true);
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(frame.position.x, frame.position.y, frame.position.z).setRotation(frame.quaternion),
  );
  const model = asset === 'villa' ? ALL : boxes(`public/models/${asset}.glb`);
  for (const b of model.filter((b) => b.name.startsWith('col_')))
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(b.half.x, b.half.y, b.half.z).setTranslation(b.centre.x, b.centre.y, b.centre.z).setRotation(b.quat),
      body,
    );
  const up = new Vector3(0, 1, 0).applyQuaternion(frame.quaternion);
  if (asset === 'villa') field.addZone({ id: 'villa', matrix: frame.matrixWorld.clone().multiply(zone('gravity').matrix), up });
  world.step();

  // start: on the ground 3 m in front of the entrance (the front door is at z 3.2)
  const position = field.surfacePoint(frame.localToWorld(asset === 'villa' ? new Vector3(-1.1, 0, 6.2) : new Vector3(0, 0, 3)).normalize(), REST, new Vector3());
  const walker = createWalker(RAPIER, world, { field, position });
  world.step();
  const local = () => frame.worldToLocal(walker.position.clone());
  const dir = new Vector3();
  const tick = (move = new Vector3(), input) => {
    walker.update(DT, move, input);
    world.step();
  };
  for (let i = 0; i < 0.3 / DT; i++) tick();
  /** Steer towards local (x, z) until within 0.15 m or out of time. Returns true if reached. */
  const leg = (x, z, { seconds = 8, run = false } = {}) => {
    for (let i = 0; i < seconds / DT; i++) {
      const l = local();
      if (Math.hypot(x - l.x, z - l.z) < 0.15) return true;
      dir.set(x - l.x, 0, z - l.z).normalize().transformDirection(frame.matrixWorld);
      tick(dir, { run });
    }
    return false;
  };
  const within = (id) => {
    const p = local().applyMatrix4(zone(id).matrix.clone().invert());
    return Math.abs(p.x) <= 0.5 && Math.abs(p.y) <= 0.5 && Math.abs(p.z) <= 0.5;
  };
  /** Walk a list of [x, z] legs, failing with where the cat got stuck. */
  const route = (legs, opts) => {
    for (const [x, z] of legs) {
      const ok = leg(x, z, opts);
      const l = local();
      expect(ok, `stuck going to (${x}, ${z}) at (${l.x.toFixed(2)}, ${l.y.toFixed(2)}, ${l.z.toFixed(2)})`).toBe(true);
    }
    for (let i = 0; i < 0.3 / DT; i++) tick();
  };
  return { walker, local, leg, route, within };
}

// Legs (x, z), straight lines a player would walk. Ground floor: hall behind the door, living, dining,
// the stair foot by the kitchen counter. First floor: landing (x < -4.1), the study's middle (zone centre),
// the study|bedroom doorway (x 0.6, z -0.1..0.9), the bedroom, its slider (x 2.2..3.4) to the deck,
// along the deck to the study's slider (x -3.0..-1.8) and back to the landing.
const IN_LIVING = [[-1.1, 4.6], [-1.1, 2.5], [-1.0, 1.5]];
const TO_DINING = [[1.5, -0.5]];
const STAIR_FOOT = [[0.8, -3.3]];
const UP_STAIR = [[-4.6, -3.3]]; // onto the landing at the top
const TO_STUDY = [[-4.6, -2.3], [-2.4, -0.9]];
const TO_BED = [[0.6, 0.4], [3.0, -0.3]];
const TO_DECK = [[2.8, 2.7]];
const DECK_TO_STAIR_TOP = [[-2.4, 2.7], [-2.4, -0.9], [-4.6, -2.3], [-4.6, -3.3]];
const DOWN_AND_OUT = [[0.8, -3.3], [1.0, -1.0], [-1.1, 2.5], [-1.1, 4.6], [-1.1, 6.2]];

describe('the cat walks the villa', () => {
  it('slips through the street gate both ways, but cannot walk through either panel', async () => {
    const { route, leg } = await setup('villa_gate');
    route([[-0.6, 0.9]]);
    expect(leg(-0.6, -1, { seconds: 1 })).toBe(false);
    route([[0.36, 0.9], [0.36, -1], [0.95, -0.9]]);
    expect(leg(0.95, 1, { seconds: 1 })).toBe(false);
    route([[0.36, -0.9], [0.36, 1]]);
  });

  it('walks into and out of both long edges of the pool, standing below the waterline', async () => {
    const { route, local } = await setup('villa_pool');
    for (const z of [-3, 3]) {
      route([[0, 0]]);
      expect(local().y - REST).toBeCloseTo(0.02, 2);
      route([[0, z]]);
      expect(local().y).toBeLessThan(REST);
    }
  });

  it('climbs the villa entrance off-centre and runs the widened stair both ways', async () => {
    const { route, local } = await setup();
    route([[-2.1, 6.2], [-2.1, 3.7], [-1.1, 3.7], ...IN_LIVING.slice(1), ...TO_DINING, [0.85, -2.92]]);
    route([[-4.6, -2.92]], { run: true });
    expect(local().y).toBeCloseTo(F1 + REST, 1);
    route([[0.85, -2.92]], { run: true });
    expect(local().y).toBeCloseTo(0.1 + REST, 1);
  });

  it('in at the front, every room on both floors, the deck, and out again', async () => {
    const { walker, local, route, within } = await setup();
    expect(local().y).toBeLessThan(0);

    route(IN_LIVING);
    expect(within('v_living')).toBe(true);
    route(TO_DINING);
    expect(within('v_dining')).toBe(true);
    route(STAIR_FOOT);
    route(UP_STAIR);
    expect(walker.grounded).toBe(true);
    expect(local().y).toBeCloseTo(F1 + REST, 1);
    route(TO_STUDY);
    expect(within('v_study')).toBe(true);
    route(TO_BED);
    expect(within('v_bed')).toBe(true);
    route(TO_DECK);
    expect(within('v_deck')).toBe(true);
    route(DECK_TO_STAIR_TOP);
    expect(local().y).toBeCloseTo(F1 + REST, 1);
    route(DOWN_AND_OUT);
    expect(local().y).toBeLessThan(0); // on the ground outside the plinth
  }, 30000);

  it('cannot fall off the open side of the stair', async () => {
    const { local, leg, route } = await setup();
    route([...IN_LIVING, ...TO_DINING, ...STAIR_FOOT, [-2.0, -3.3]]);
    const rail = ALL.find((b) => b.name === 'col_stair_rail');
    const h = local().y;
    expect(h).toBeGreaterThan(1.3); // half way up
    for (const [x, z] of [[-2.0, 9], [-1.0, 9], [-3.0, 9]]) {
      leg(x, z, { seconds: 2, run: true });
      expect(local().z, `pushing to (${x}, ${z})`).toBeLessThan(rail.centre.z - rail.half.z - 0.15);
      expect(local().y).toBeGreaterThan(0.8); // still on the widened stair, above the living room
      route([[-2.0, -3.3]]);
    }
  }, 30000);

  // From a first-floor spot, run hard at the outside (rails, glass, walls, the stairwell) and never drop.
  const PUSHES = [
    ['deck, front rail', [[2.8, 1.0], [2.8, 2.6]], [[2.8, 9], [-9, 2.6], [9, 2.6]]],
    ['deck, west end', [[-2.4, 1.0], [-2.4, 2.6]], [[-9, 2.6], [-4.5, 9]]],
    ['study, into the stairwell', [[-3.0, 0.4]], [[-2.0, -9], [-0.5, -9], [-9, 0.4]]],
    ['bedroom, east glass and back wall', [[0.1, 0.4], [1.2, 0.3], [2.0, 0.0]], [[9, 0.0], [1.0, -9], [9, -3.0]]],
  ];
  for (const [name, path, pushes] of PUSHES) {
    it(`cannot leave the first floor but by the stair: ${name}`, async () => {
      const { local, leg, route } = await setup();
      route([...IN_LIVING, ...TO_DINING, ...STAIR_FOOT, ...UP_STAIR, ...TO_STUDY, ...path]);
      for (const [x, z] of pushes) {
        leg(x, z, { seconds: 3, run: true });
        expect(local().y, `pushing to (${x}, ${z})`).toBeGreaterThan(F1);
        route(path.slice(-1));
      }
    }, 30000);
  }
});
