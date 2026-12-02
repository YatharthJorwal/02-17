// Every vehicle's top is climbable: the col_ boxes of each GLB on a planet, and the cat's walker on them.
// Coordinates are the GLB's own (+Y up, +Z = the vehicle's front), origin on the ground under the middle.
import { readFileSync } from 'node:fs';
import { Object3D, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { parseGlb } from '../tools/inspect_glb.mjs';
import { placeOnSphere, sphericalToDir } from '../src/world/frame.js';
import { DT, R, RAPIER, REST, createPlanetWorld, spawnWalker, step } from './helpers.js';

/** The col_ boxes of a GLB as { name, centre, half, quat } in the asset's frame. */
function colBoxes(name) {
  const { json } = parseGlb(readFileSync(`public/models/${name}.glb`));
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
    .filter((o) => o.name.startsWith('col_'))
    .map((o) => {
      const acc = json.accessors[json.meshes[o.userData.mesh].primitives[0].attributes.POSITION];
      const p = new Vector3();
      const q = new Quaternion();
      const s = new Vector3();
      o.matrixWorld.decompose(p, q, s);
      const c = new Vector3().fromArray(acc.min).add(new Vector3().fromArray(acc.max)).multiplyScalar(0.5);
      const half = new Vector3().fromArray(acc.max).sub(new Vector3().fromArray(acc.min)).multiply(s).multiplyScalar(0.5);
      return { name: o.name, centre: c.multiply(s).applyQuaternion(q).add(p), half, quat: q };
    });
}

/** The vehicle on the planet as one fixed body, and helpers in its frame. */
async function setup(name) {
  const { world, field } = await createPlanetWorld();
  const frame = placeOnSphere(new Object3D(), sphericalToDir(12, 30, new Vector3()), R, 0.4);
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(frame.position.x, frame.position.y, frame.position.z).setRotation(frame.quaternion),
  );
  for (const b of colBoxes(name))
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(b.half.x, b.half.y, b.half.z).setTranslation(b.centre.x, b.centre.y, b.centre.z).setRotation(b.quat).setFriction(0.9),
      body,
    );
  world.step();
  const walker = spawnWalker(world, field, frame.localToWorld(new Vector3(0, 0, 6)).normalize());
  const local = () => frame.worldToLocal(walker.position.clone());
  const dir = new Vector3();
  /** Walk (and jump at once if asked) towards local (x, z) until within 0.12 m or out of time; then settle. */
  const leg = (x, z, { jump = false, seconds = 4 } = {}) => {
    for (let i = 0; i < seconds / DT; i++) {
      const l = local();
      if (Math.hypot(x - l.x, z - l.z) < 0.12) break;
      dir.set(x - l.x, 0, z - l.z).normalize().transformDirection(frame.matrixWorld);
      step(world, walker, dir, { jump: jump && i === 0 });
    }
    for (let i = 0; i < 0.6 / DT; i++) step(world, walker);
    return local();
  };
  const put = (x, z) => {
    walker.teleport(frame.localToWorld(new Vector3(x, 0, z)).normalize().multiplyScalar(R + REST));
    for (let i = 0; i < 0.3 / DT; i++) step(world, walker);
  };
  const drop = (x, y, z) => {
    walker.teleport(frame.localToWorld(new Vector3(x, y, z)));
    for (let i = 0; i < 1 / DT; i++) step(world, walker);
    return local();
  };
  return { walker, leg, put, drop };
}

// roof: a point on the highest top (col_<top>, default roof); offs: where to walk off it; routes onto the vehicle.
// route: [x, z, jump?, surface] legs from a start on the ground; surface is the height it must stand on after the leg.
const VEHICLES = {
  car_a: {
    roof: [0, -0.5],
    routes: {
      front: [[0, 2.3], [0, 1.1, true, 'bonnet'], [0, -0.5, true, 'roof'], [0, -1.1, false, 'roof']],
      left: [[-1.4, 1.1], [-0.2, 1.1, true, 'bonnet']],
      right: [[1.4, 1.1], [0.2, 1.1, true, 'bonnet']],
      back: [[0, -2.4], [0, -1.75, true, 'bumper_b'], [0, -0.6, true, 'roof']],
    },
  },
  car_b: {
    roof: [0, -0.1],
    routes: {
      front: [[0, 2.5], [0, 1.3, true, 'body'], [0, -0.1, true, 'roof'], [0, -0.5, false, 'roof']],
      left: [[-1.4, 1.3], [-0.2, 1.3, true, 'body']],
      right: [[1.4, -1.4], [0.2, -1.4, true, 'body']],
      back: [[0, -2.5], [0, -1.4, true, 'body'], [0, 0, true, 'roof']],
    },
  },
  car_c: {
    roof: [0, 1.0],
    top: 'cab',
    routes: {
      front: [[0, 2.5], [0, 1.72, true, 'bumper_f'], [0, 1.0, true, 'cab']],
      left: [[-1.4, 0.95], [-0.74, 0.95, true, 'step_l'], [-0.2, 0, true, 'tarp'], [0, 1.0, true, 'cab']],
      right: [[1.4, 0.95], [0.74, 0.95, true, 'step_r'], [0.3, -0.9, true, 'bed']],
      back: [[0, -2.5], [0, -1.72, true, 'rear_step'], [0, -1.0, true, 'bed'], [0, 0, true, 'tarp'], [0, 1.0, true, 'cab']],
    },
  },
  auto: {
    roof: [0, -0.3],
    routes: {
      front: [[0, 2.2], [0, 1.1, true, 'bonnet'], [0, -0.3, true, 'roof'], [0, -1.0, false, 'roof']],
      left: [[-1.3, -0.6], [-0.2, -0.6, true, 'body']],
      right: [[1.3, 0.45], [0.2, 0.45, true, 'cab']],
      back: [[0, -2.4], [0, -1.5, true, 'deck'], [0, -0.6, true, 'roof']],
    },
  },
  auto_run: {
    roof: [0, -0.3],
    routes: {
      front: [[0, 2.2], [0, 1.1, true, 'bonnet'], [0, -0.3, true, 'roof'], [0, -1.0, false, 'roof']],
      left: [[-1.3, -0.6], [-0.2, -0.6, true, 'body']],
      right: [[1.3, 0.45], [0.2, 0.45, true, 'cab']],
      back: [[0, -2.4], [0, -1.5, true, 'deck'], [0, -0.6, true, 'roof']],
    },
  },
  car_cover: {
    roof: [0, 0],
    top: 'cover_105',
    offs: [[0, 4], [-3, 0], [3, 0]], // the wing stands across the back: a jump, not a walk
    routes: {
      front: [[0, 3.0], [0, 1.4, true, 'cover_65'], [0, 0, false, 'cover_105']], // walks up the terraced dome
      left: [[-1.6, -1.2], [-0.3, -1.2, true, 'cover_75']],
      right: [[1.6, 1.2], [0.3, 1.2, true, 'cover_65']],
      back: [[0, -2.65], [0, -1.95, true, 'wing'], [0, -1.2, false, 'cover_75'], [0, 0, false, 'cover_105']],
    },
  },
};

describe('the cat climbs every vehicle', () => {
  for (const [name, spec] of Object.entries(VEHICLES)) {
    const boxes = colBoxes(name);
    const topOf = (id) => {
      const b = boxes.find((c) => c.name === `col_${id}`);
      return b.centre.y + b.half.y;
    };

    it(`${name}: lands on the roof and walks off every edge to the ground`, async () => {
      const { walker, leg, drop } = await setup(name);
      const [rx, rz] = spec.roof;
      for (const [x, z] of spec.offs ?? [[0, 4], [0, -4], [-3, rz], [3, rz]]) {
        const l = drop(rx, topOf(spec.top ?? 'roof') + 0.6, rz);
        expect(walker.grounded).toBe(true);
        expect(l.y).toBeCloseTo(topOf(spec.top ?? 'roof') + REST, 1);
        const end = leg(x, z, { seconds: 6 });
        expect(end.y).toBeLessThan(REST + 0.1); // reached the ground, never stuck in a gap
      }
    });

    for (const [side, route] of Object.entries(spec.routes)) {
      it(`${name}: climbs on from the ${side}`, async () => {
        const { walker, leg, put } = await setup(name);
        put(...route[0]);
        for (const [x, z, jump, surface] of route.slice(1)) {
          const l = leg(x, z, { jump });
          expect(walker.grounded, `${side} -> ${surface}`).toBe(true);
          expect(l.y - REST, `${side} -> ${surface}`).toBeCloseTo(topOf(surface), 1);
        }
      });
    }
  }
});
