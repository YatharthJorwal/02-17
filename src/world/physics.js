// The Rapier world: the planet ball, one fixed body per placement, movers (the lift),
// and knockable props pulled by the gravity field. docs/research/physics-proto.md has the quirks.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { localBox, meshesOf } from '../core/assets.js';
import { PLANET_RADIUS } from '../content/layout.js';
import { applyFieldGravity } from './gravity.js';

const GRAVITY = 20;
const SLIDE_DRAG = 6; // linear damping of a `slide` prop: from a run's push it comes to rest within a hand's width
const _m = new Matrix4();
const _inv = new Matrix4();
const _p = new Vector3();
const _q = new Quaternion();
const _s = new Vector3();
const _c = new Vector3();
const _h = new Vector3();
const _v = new Vector3();
const ONE = new Vector3(1, 1, 1);

export function createPhysics(app) {
  const { RAPIER } = app;
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  world.timestep = 1 / 60;
  world.createCollider(RAPIER.ColliderDesc.ball(PLANET_RADIUS).setFriction(0.9));

  const dynamics = []; // { node, body, parentInv, startP, startQ, still }
  const movers = []; // { node, body }
  let nap = true; // put every prop to sleep after the next step (a body just made or just moved cannot sleep before it)
  const cameraRay = new RAPIER.Ray(new Vector3(), new Vector3(0, 1, 0));
  const passThrough = new Set();
  const blocksView = (collider) => !passThrough.has(collider.handle);
  const byNode = new Map(); // col_ node -> collider

  // A collider for `node`, expressed in the frame whose inverse world matrix is `frameInv`.
  function describe(node, frameInv) {
    node.updateWorldMatrix(true, false);
    _m.multiplyMatrices(frameInv, node.matrixWorld);
    const shape = node.userData.shape ?? 'box';
    if (shape === 'hull' || shape === 'trimesh') {
      const points = [];
      const index = [];
      for (const mesh of meshesOf(node)) {
        const base = points.length / 3;
        const pos = mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          _v.fromBufferAttribute(pos, i).applyMatrix4(_m);
          points.push(_v.x, _v.y, _v.z);
        }
        const idx = mesh.geometry.index;
        for (let i = 0; i < (idx ? idx.count : pos.count); i++) index.push(base + (idx ? idx.getX(i) : i));
      }
      const desc =
        shape === 'hull'
          ? RAPIER.ColliderDesc.convexHull(new Float32Array(points))
          : RAPIER.ColliderDesc.trimesh(new Float32Array(points), new Uint32Array(index));
      if (desc) return desc;
    }
    _m.decompose(_p, _q, _s);
    const box = localBox(node);
    box.getCenter(_c).multiply(_s).applyQuaternion(_q).add(_p);
    box.getSize(_h).multiply(_s).multiplyScalar(0.5);
    const desc =
      shape === 'ball'
        ? RAPIER.ColliderDesc.ball(Math.max(_h.x, _h.y, _h.z))
        : RAPIER.ColliderDesc.cuboid(Math.max(_h.x, 0.005), Math.max(_h.y, 0.005), Math.max(_h.z, 0.005));
    return desc.setTranslation(_c.x, _c.y, _c.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w });
  }

  function bodyAt(desc, node) {
    node.updateWorldMatrix(true, false);
    node.matrixWorld.decompose(_p, _q, _s);
    return world.createRigidBody(desc.setTranslation(_p.x, _p.y, _p.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }));
  }

  function attach(root, body, nodes) {
    _inv.copy(root.matrixWorld).invert();
    const frameInv = _inv.clone();
    for (const node of nodes) byNode.set(node, world.createCollider(describe(node, frameInv).setFriction(0.9), body));
  }

  const physics = {
    world,
    dynamics,

    /** One fixed body at root's transform carrying every col_ node given. */
    addStatic(root, nodes) {
      if (nodes.length) attach(root, bodyAt(RAPIER.RigidBodyDesc.fixed(), root), nodes);
    },

    /**
     * A body that follows `node` when the engine moves it (the lift cabin).
     * Fixed and teleported, not kinematic: Rapier's character controller cancels its own slide
     * on a kinematic floor and the cat cannot take a step there.
     * shortcut: props inside are not carried, make it kinematic again if a mover ever holds props.
     */
    addMover(node, nodes) {
      const body = bodyAt(RAPIER.RigidBodyDesc.fixed(), node);
      attach(node, body, nodes);
      movers.push({ node, body, at: new Vector3().setFromMatrixPosition(node.matrixWorld) });
      return body;
    },

    /**
     * A knockable prop. Its own mesh bounds are its collider; its origin is its centre of mass.
     * It starts asleep (see `nap`): a cycle on its stand and an orange on a sloping crate stay as modelled until
     * something hits them.
     * Extras: `mass` (kg), and `slide: 1` for a thing that must never tip (his desk chair): it cannot turn at all and
     * drags so much that it stops when the cat stops pushing.
     */
    addDynamic(node) {
      const slide = !!node.userData.slide;
      const desc = RAPIER.RigidBodyDesc.dynamic().setLinearDamping(slide ? SLIDE_DRAG : 0.2).setAngularDamping(0.6);
      if (slide) desc.lockRotations();
      const body = bodyAt(desc, node);
      const inv = node.matrixWorld.clone().invert();
      // col_ children, if any, are its shape (a chair: seat and back); otherwise its own bounds.
      const cols = node.children.filter((child) => child.name.startsWith('col_'));
      const mass = (node.userData.mass ?? 0.2) / Math.max(cols.length, 1);
      for (const part of cols.length ? cols : [node]) {
        if (part !== node) part.visible = false;
        world.createCollider(describe(part, inv).setMass(mass).setFriction(0.8).setRestitution(0.15), body);
      }
      const t = body.translation();
      const r = body.rotation();
      dynamics.push({
        node,
        body,
        parentInv: node.parent.matrixWorld.clone().invert(),
        startP: { x: t.x, y: t.y, z: t.z },
        startQ: { x: r.x, y: r.y, z: r.z, w: r.w },
        still: 0,
        was: null, // where it was when `still` last started counting
      });
      return body;
    },

    collider: (node) => byNode.get(node),

    // Slender props still stop the walker. The camera fades them and checks for walls beyond.
    passCamera(node) {
      const c = byNode.get(node);
      if (c) passThrough.add(c.handle);
    },
    cameraDistance(origin, dir, reach) {
      cameraRay.origin = origin;
      cameraRay.dir = dir;
      const hit = world.castRay(cameraRay, reach, true, RAPIER.QueryFilterFlags.ONLY_FIXED,
        undefined, undefined, undefined, blocksView);
      return hit?.timeOfImpact ?? hit?.toi ?? Infinity;
    },
    /** For debugging: the name of the col_ node a Rapier collider was made from. */
    nameOf(collider) {
      for (const [node, c] of byNode) if (c.handle === collider.handle) return node.name;
      return collider.parent()?.isDynamic() ? 'dyn' : 'planet';
    },

    step() {
      for (const mover of movers) {
        mover.node.updateWorldMatrix(true, false);
        mover.node.matrixWorld.decompose(_p, _q, _s);
        if (mover.at.equals(_p)) continue; // movers slide, they never turn
        mover.body.setTranslation(mover.at.copy(_p), true);
      }
      for (const d of dynamics) {
        if (d.body.isSleeping()) continue;
        // Props on the ball never fall asleep by themselves: on its one point of contact a box shivers a few
        // millimetres, fast. So judge by where it is, not how fast: half a second in the same place is rest.
        const t = d.body.translation();
        const q = d.body.rotation();
        if (++d.still > 30 || !d.was) {
          const w = d.was;
          const stayed = w && Math.hypot(t.x - w.x, t.y - w.y, t.z - w.z) < 0.012 && Math.abs(q.x * w.qx + q.y * w.qy + q.z * w.qz + q.w * w.qw) > 0.9995;
          d.was = { x: t.x, y: t.y, z: t.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w };
          d.still = 0;
          if (stayed) {
            d.was = null;
            rest(d.body);
            continue;
          }
        }
        const r = Math.hypot(t.x, t.y, t.z);
        if (r < PLANET_RADIUS - 2 || r > PLANET_RADIUS + 30) resetOne(d);
      }
      if (!nap) applyFieldGravity(world.bodies, app.field, GRAVITY);
      world.step();
      if (nap) for (const d of dynamics) rest(d.body);
      nap = false;
    },

    syncVisuals() {
      for (const d of dynamics) {
        if (d.body.isSleeping() && d.synced) continue;
        d.synced = d.body.isSleeping();
        _m.compose(_p.copy(d.body.translation()), _q.copy(d.body.rotation()), ONE).premultiply(d.parentInv);
        _m.decompose(d.node.position, d.node.quaternion, _s);
      }
    },

    /** Put every prop back where it started. */
    reset() {
      dynamics.forEach(resetOne);
      nap = true;
    },

    /**
     * `standing` true: only things that stay where they are (not knockable props).
     * @returns {{ distance: number, collider: object } | null}
     */
    raycast(origin, dir, maxDist, standing = false) {
      const hit = world.castRay(new RAPIER.Ray(origin, dir), maxDist, true, standing ? RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC : undefined);
      return hit ? { distance: hit.timeOfImpact ?? hit.toi, collider: hit.collider } : null;
    },
  };

  // Asleep, and with no pull left on it. applyFieldGravity leaves a sleeping body's last force where it was, and the cat
  // leaning on a sleeping prop makes Rapier move it by that force without its contacts: it sank through the ground.
  function rest(body) {
    body.resetForces(false);
    body.sleep();
  }

  function resetOne(d) {
    d.body.setTranslation(d.startP, true);
    d.body.setRotation(d.startQ, true);
    d.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    d.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    d.still = 0;
    d.was = null;
    d.synced = false;
  }

  return physics;
}
