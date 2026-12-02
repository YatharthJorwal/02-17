import { readFileSync } from 'node:fs';
import { Object3D, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { createWalker } from '../src/cat/walker.js';
import { PLANET_RADIUS } from '../src/content/layout.js';
import { parseParts } from '../src/core/assets.js';
import { createGravityField } from '../src/world/gravity.js';
import { placeOnSphere, sphericalToDir } from '../src/world/frame.js';
import { createPhysics } from '../src/world/physics.js';
import { DT, RAPIER, ZERO } from './helpers.js';

const R = PLANET_RADIUS;

/** The real GLB on the real engine: the cat runs 1.2 m at it from the south, or jumps onto it. */
async function scene(asset, fruit) {
  await RAPIER.init();
  const field = createGravityField({ radius: R });
  const physics = createPhysics({ RAPIER, field });
  const up = sphericalToDir(8, 40, new Vector3());
  const north = new Vector3(0, 1, 0).addScaledVector(up, -up.y).normalize();
  const holder = placeOnSphere(new Object3D(), up, R, 0);
  const file = readFileSync(`public/models/${asset}.glb`);
  const gltf = await new Promise((ok, no) => new GLTFLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '', ok, no));
  holder.add(gltf.scene);
  holder.updateMatrixWorld(true);
  const parts = parseParts(gltf.scene);
  const bodies = new Map(parts.dyns.map((n) => [n.name, physics.addDynamic(n)]));
  const walker = createWalker(RAPIER, physics.world, { field, position: holder.localToWorld(new Vector3(0, 0.17, -1.2)) });
  const go = (seconds, move = ZERO, input = { run: true }) => {
    for (let i = 0; i < seconds / DT; i++) {
      walker.update(DT, move, input);
      physics.step();
    }
  };
  const pos = (n) => new Vector3().copy(bodies.get(n).translation());
  const names = [...bodies.keys()].filter((n) => n.startsWith(`dyn_${fruit}_`));
  go(0.3);
  const host = pos(`dyn_${asset}`);
  const start = host.clone();
  /** fruit lying on the ground outside the host's own box (its rim, `rim` from the middle), none lost */
  const spilled = (rim) => {
    const h = bodies.get(`dyn_${asset}`);
    const c = new Vector3().copy(h.translation());
    const inv = new Quaternion().copy(h.rotation()).invert();
    let out = 0;
    for (const n of names) {
      const p = pos(n);
      expect(p.length()).toBeGreaterThan(R - 0.1); // not through the planet
      expect(p.distanceTo(start)).toBeLessThan(3); // not flung
      const l = p.clone().sub(c).applyQuaternion(inv); // in the host's own frame, y up
      const inside = Math.abs(l.x) < rim && Math.abs(l.z) < rim && l.y > -0.15 && l.y < 0.3;
      if (!inside && p.length() - R < 0.12) out++;
    }
    return out;
  };
  return { north, go, pos, host: () => pos(`dyn_${asset}`), start, spilled, bodies, walker, names };
}

// more than 55 degrees off the planet's up, as game/props.js counts a cycle as down
const tipped = (body) => {
  const t = new Vector3().copy(body.translation()).normalize();
  return new Vector3(0, 1, 0).applyQuaternion(body.rotation()).dot(t) < Math.cos((55 * Math.PI) / 180);
};

describe('fruit spills when its basket or crate is knocked', () => {
  it('a basket run into from the side: shoved or tipped, at least four lemons out on the ground', async () => {
    const s = await scene('basket', 'lemon');
    expect(s.names).toHaveLength(7);
    s.go(0.5, s.north);
    s.go(2); // the cat stops and the fruit settles
    const moved = s.host().distanceTo(s.start);
    expect(moved > 0.25 || tipped(s.bodies.get('dyn_basket'))).toBe(true);
    expect(s.spilled(0.22)).toBeGreaterThanOrEqual(4);
  });

  it('a crate of oranges run into: at least four oranges out on the ground', async () => {
    const s = await scene('crate', 'orange');
    expect(s.names).toHaveLength(10);
    s.go(0.5, s.north);
    s.go(2); // the cat stops and the fruit settles
    const moved = s.host().distanceTo(s.start);
    expect(moved > 0.25 || tipped(s.bodies.get('dyn_crate'))).toBe(true);
    expect(s.spilled(0.22)).toBeGreaterThanOrEqual(4);
  });
});
