// Small things the cat sets off: places to perch, bushes that breathe and rustle, washing that sways, milk that spills.
// Brief: docs/progress/_wave3.md, task "props".
import { CircleGeometry, Color, Mesh, Vector3 } from 'three';
import { createFish } from './fish.js';
import { DETAILS } from '../content/details.js';
import { toonMaterial } from '../render/toon.js';

const FPS = 12; // poses a second, like everything else that moves
const NEAR = 25; // metres from the camera within which bushes breathe
const RUSTLE_AT = 0.6; // metres from a bush's centre: the cat is inside it
const RUSTLE_GAP = 0.4; // seconds between rustles at most
const SHAKE = 0.5; // seconds a rustle shakes the leaves
const TIP = Math.cos((55 * Math.PI) / 180); // a cycle further over than 55 degrees has spilled its milk
const GROW = 2.5; // seconds a puddle takes to spread
const PUDDLE_MIN = 0.05;
const PUDDLE_MAX = 0.55;

/** Has a thing whose own up is `up` fallen over, on ground whose up is `ground`? (unit vectors) */
export function tipped(up, ground) {
  return up.dot(ground) < TIP;
}

/** Radius of a puddle `t` seconds after the spill: grows in steps of 1/12 s from 0.05 to 0.55 m over 2.5 s. */
export function puddleRadius(t) {
  const stepped = Math.floor(Math.max(t, 0) * FPS) / FPS;
  return PUDDLE_MIN + (PUDDLE_MAX - PUDDLE_MIN) * Math.min(stepped / GROW, 1);
}

/** Stepped sway angle (radians) at time t: a slow breath, plus a quick shake that dies away over `shake` seconds left. */
export function sway(t, phase, amp, shake = 0) {
  const s = Math.floor(t * FPS) / FPS;
  return amp * Math.sin(s * 1.3 + phase) + 0.09 * (shake / SHAKE) * Math.sin(s * 40 + phase);
}

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _up = new Vector3(0, 1, 0);

export function createProps(app) {
  const puddleMaterial = toonMaterial({ name: 'milk', color: new Color('#f3f0e6') });
  const puddleGeometry = new CircleGeometry(1, 20).rotateX(-Math.PI / 2);

  // Perch: pt_perch_x -> spawn_perch_x in the same placement. The label hides while the cat sits.
  app.interactions.on('perch', (pt) => {
    const spawn = app.planet.get(pt.placement)?.parts.spawns[pt.id];
    if (!spawn) return;
    spawn.updateWorldMatrix(true, false);
    app.cat.perch(spawn.getWorldPosition(new Vector3()), new Vector3(0, 0, 1).transformDirection(spawn.matrixWorld));
    app.interactions.setEnabled(false);
  });
  app.events.on('cat:stand', () => app.interactions.setEnabled(true));

  // Swayers: every bush breathes and rustles; any placement with a `clothes` node (a clothesline) only sways.
  const swayers = [];
  const cycles = [];
  const fish = createFish(app);
  app.interactions.on('drink', (pt) => {
    const c = cycles.find((item) => item.puddle?.point === pt);
    if (!c || c.spent) return;
    c.spent = true;
    c.puddle.left = 0.9;
    c.puddle.size = c.puddle.mesh.scale.x;
    const index = app.interactions.points.indexOf(pt);
    if (index >= 0) app.interactions.points.splice(index, 1);
    app.cat.lookAt(pt.world);
    app.audio?.play('pour');
  });
  for (const p of app.planet.placements.values()) {
    const bush = p.asset === 'bush';
    const node = bush ? (p.parts.byName.leaves ?? p.root.children[0]) : p.parts.byName.clothes;
    if (node) {
      swayers.push({ node, bush, x: node.rotation.x, z: node.rotation.z, at: p.root.getWorldPosition(new Vector3()), phase: swayers.length * 1.7, shake: 0, quiet: 0 });
    }
    for (const dyn of p.parts.dyns) {
      if (dyn.name.startsWith('dyn_cycle')) cycles.push({ placement: p.id, dyn, spout: dyn.getObjectByName('spawn_milk') ?? dyn, puddle: null });
    }
  }

  let clock = 0;

  function spill(c) {
    c.spout.getWorldPosition(_a);
    const up = _a.clone().normalize(); // the planet's own up
    // On whatever is under the can: the ground, or the raised paving of a gali (the fallen cycle itself does not count).
    const from = _a.clone().addScaledVector(up, 0.5);
    const hit = app.physics.raycast(from, _b.copy(up).negate(), 3, true);
    // The ray can start inside the cat or a passing walker. Never leave milk suspended on them.
    const at = hit && from.length() - hit.distance <= app.field.surfacePoint(up, 0.14, _c).length()
      ? from.addScaledVector(up, 0.012 - hit.distance) : app.field.surfacePoint(up, 0.012, new Vector3());
    const mesh = new Mesh(puddleGeometry, puddleMaterial);
    mesh.position.copy(at);
    mesh.quaternion.setFromUnitVectors(_up, up);
    mesh.scale.setScalar(PUDDLE_MIN);
    app.scene.add(mesh);
    const point = {
      id: 'milk',
      node: mesh,
      kind: DETAILS.milk.kind,
      label: 'Drink milk',
      radius: DETAILS.milk?.radius ?? 1.2,
      placement: c.placement,
      world: at,
      room: app.buildings.roomAt(at),
    };
    app.interactions.points.push(point);
    c.puddle = { mesh, point, t: 0 };
    app.audio?.play('splash');
  }

  return {
    fixedUpdate() {},

    update(dt) {
      fish.update(dt);
      clock += dt;
      const cat = app.cat.walker;
      const moving = cat.velocity.lengthSq() > 0.09;
      const cam = app.camera.position;
      for (const s of swayers) {
        if (s.at.distanceToSquared(cam) > NEAR * NEAR) continue;
        s.quiet = Math.max(s.quiet - dt, 0);
        s.shake = Math.max(s.shake - dt, 0);
        if (s.bush && moving && !s.quiet && s.at.distanceTo(cat.position) < RUSTLE_AT) {
          s.shake = SHAKE;
          s.quiet = RUSTLE_GAP;
          app.audio?.play('rustle');
        }
        const amp = s.bush ? 0.025 : 0.06;
        s.node.rotation.x = s.x + sway(clock, s.phase, amp, s.shake);
        s.node.rotation.z = s.z + sway(clock + 3.1, s.phase * 0.7, amp * 0.6, s.shake);
      }

      for (const c of cycles) {
        if (c.spent) {
          const p = c.puddle;
          if (!p) continue;
          p.left = Math.max(0, p.left - dt);
          p.mesh.scale.setScalar(p.size * p.left / 0.9);
          if (!p.left) {
            p.mesh.removeFromParent();
            c.puddle = null;
            app.cat.lookAt(null);
            app.events.emit('cat:ate', 'milk');
          }
          continue;
        }
        if (c.puddle) {
          c.puddle.t += dt;
          c.puddle.mesh.scale.setScalar(puddleRadius(c.puddle.t));
          continue;
        }
        c.dyn.getWorldPosition(_a);
        // getWorldPosition refreshed matrixWorld: after a reset the cycle is judged where physics put it back
        if (tipped(_b.set(0, 1, 0).transformDirection(c.dyn.matrixWorld), app.field.upAt(_a, _c))) spill(c);
      }
    },

    /** Start over: puddles gone, leaves still. (The cycles themselves are put back by physics.reset.) */
    reset() {
      fish.reset();
      for (const c of cycles) {
        c.spent = false;
        if (!c.puddle) continue;
        app.scene.remove(c.puddle.mesh);
        const i = app.interactions.points.indexOf(c.puddle.point);
        if (i >= 0) app.interactions.points.splice(i, 1);
        c.puddle = null;
      }
      for (const s of swayers) {
        s.shake = s.quiet = 0;
        s.node.rotation.x = s.x;
        s.node.rotation.z = s.z;
      }
    },
  };
}
