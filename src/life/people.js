// The people of the mohalla at 02:17: one puppet each, standing at their place or walking a path for ever,
// noticing the cat. Pure core first (paths on the sphere, reaction rules), then the three.js shell. CONTRACT 8.8.
import { BoxGeometry, Color, Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { PLANET_RADIUS, ROADS } from '../content/layout.js';
import { THEFT_LINES } from '../content/people.js';
import { toonMaterial } from '../render/toon.js';
import { placeOnSphere, sphericalToDir, tangentBasis } from '../world/frame.js';
import { createPerson } from './person.js';

export const NEAR = 2; // the cat coming this close starts a reaction
export const HEAR = 5; // a meow this close starts one
export const COOLDOWN = 8; // no reaction repeats sooner
const POKE_COOLDOWN = 1.5; // poking reacts at once, but mashing the key should not stack bubbles
const PAUSE = 3; // seconds a walker stands at each point of its path
const ROAD = 2.5; // a walker this close to the main street's centre line is on the carriageway
const TOO_HIGH = 1.2; // a cat (its middle) this far above or below a walker's feet is not in its way

// ---- pure core ----

/** A walk's points as unit directions; an open path (loop: false) walks back the way it came. */
export function walkStops(walk) {
  const dirs = walk.path.map(([lat, lon]) => sphericalToDir(lat, lon, new Vector3()));
  return walk.loop === false ? [...dirs, ...dirs.slice(1, -1).reverse()] : dirs;
}

export function createWalk(walk) {
  return { stops: walkStops(walk), speed: walk.speed ?? 1.1, pause: walk.pause ?? PAUSE, leg: 0, s: 0, wait: 0, laps: 0 };
}

const legLength = (w) => w.stops[w.leg].angleTo(w.stops[(w.leg + 1) % w.stops.length]) * PLANET_RADIUS;

/** Advance a walk by dt; blocked holds it where it is. Returns the metres walked. */
export function stepWalk(w, dt, blocked = false) {
  if (w.wait > 0) {
    w.wait -= dt;
    return 0;
  }
  if (blocked) return 0;
  const length = legLength(w);
  const ds = Math.min(w.speed * dt, length - w.s);
  w.s += ds;
  if (w.s >= length - 1e-9) {
    w.leg = (w.leg + 1) % w.stops.length;
    w.s = 0;
    w.wait = w.pause;
    if (w.leg === 0) w.laps++;
  }
  return ds;
}

/** Where a walk is (unit direction) and which way it heads (unit tangent toward the next point). */
export function walkAt(w, outDir, outFwd) {
  const a = w.stops[w.leg];
  const b = w.stops[(w.leg + 1) % w.stops.length];
  const angle = a.angleTo(b);
  const f = angle > 1e-9 ? w.s / (angle * PLANET_RADIUS) : 0;
  // along the great circle from a to b
  if (angle < 1e-9) outDir.copy(a);
  else outDir.copy(a).multiplyScalar(Math.sin((1 - f) * angle) / Math.sin(angle)).addScaledVector(b, Math.sin(f * angle) / Math.sin(angle));
  outDir.normalize();
  outFwd.copy(b).addScaledVector(outDir, -b.dot(outDir));
  if (outFwd.lengthSq() < 1e-12) outFwd.copy(a).addScaledVector(outDir, -a.dot(outDir)).negate();
  return outFwd.normalize();
}

const _d = new Vector3();
const _x = new Vector3();

/** Turn facing toward fwd about up by the fraction k of the angle between them. A lerp would shrink a U-turn through zero and never turn. */
export function turnToward(facing, fwd, up, k) {
  const angle = Math.atan2(_x.crossVectors(facing, fwd).dot(up), facing.dot(fwd));
  return facing.applyAxisAngle(up, angle * k);
}

/** Is the cat in a walker's way: just ahead in its lane, or right beside it? Positions in world space. */
export function catInWay(pos, fwd, cat) {
  _d.subVectors(cat, pos);
  const up = _d.dot(pos) / pos.length();
  const along = _d.dot(fwd);
  const side = Math.sqrt(Math.max(0, _d.lengthSq() - up * up - along * along));
  if (Math.abs(up) > TOO_HIGH) return false; // on a roof, an awning or a car above the lane: they walk on under it
  return Math.hypot(along, side) < 0.6 || (along > 0 && along < 1.4 && side < 0.5);
}

/**
 * Should this person react now? Once per approach (with a wider exit, so the edge does not flicker),
 * on a meow within earshot, or on a poke; never twice within the cooldown.
 * seen: nothing solid stands between them. A cat behind a wall is as good as far away, so it "arrives" when it
 * comes round the corner; a poke works regardless. near: this person's own reach (entry.near).
 * @param {{ last: number, near: boolean }} mem
 */
export function shouldReact(mem, { now, dist, meow = false, poke = false, seen = true, near = NEAR }) {
  const close = seen && dist < (mem.near ? near * 1.3 : near);
  const entered = close && !mem.near;
  mem.near = close;
  if (!(poke || entered || (meow && seen && dist < Math.max(HEAR, near)))) return false;
  if (now - mem.last < (poke ? POKE_COOLDOWN : COOLDOWN)) return false;
  mem.last = now;
  return true;
}

export const freshMemory = () => ({ last: -Infinity, near: false, said: 0 });

// ---- the shell ----

const DEG = Math.PI / 180;
const Y = new Vector3(0, 1, 0);
const _dir = new Vector3();
const _fwd = new Vector3();
const _right = new Vector3();
const _up = new Vector3();
const _local = new Vector3();
const _eye = new Vector3();
const _q = new Quaternion();
const _m = new Matrix4();
const _sense = { now: 0, dist: 0, meow: false, poke: false, seen: true, near: NEAR }; // one for everybody: nothing is made per frame
const _walked = { walked: 0 };
const MAIN = new Vector3(...ROADS[0].normal);

/** Stand a root where a content entry says (`at`): in a placement's own frame, or on open ground. Dogs use it too. */
export function placeAt(app, root, at = {}) {
  if (at.placement) {
    root.position.copy(app.planet.localToWorld(at.placement, _local.set(at.x ?? 0, at.y ?? 0, at.z ?? 0)));
    root.quaternion.copy(app.planet.get(at.placement).owner.root.quaternion).multiply(_q.setFromAxisAngle(Y, (at.heading ?? 0) * DEG));
    root.updateMatrixWorld(true);
  } else placeOnSphere(root, sphericalToDir(at.lat ?? 0, at.lon ?? 0, _dir), PLANET_RADIUS, (at.heading ?? 0) * DEG);
}

// Two boxes in the person's colours, so the system can be seen working before person.glb exists.
function placeholder(paint = {}) {
  const root = new Group();
  const box = (h, w, y, color) => {
    const mesh = new Mesh(new BoxGeometry(w, h, w * 0.65), toonMaterial({ color: new Color(color) }));
    mesh.position.y = y;
    root.add(mesh);
  };
  box(0.85, 0.36, 0.425, paint.p_bottom ?? '#3b4668');
  box(0.85, 0.44, 1.275, paint.p_top ?? '#c98a5a');
  return { root, parts: { byName: {}, lights: [], signs: {}, glows: [] } };
}

export function createPeople(app, people) {
  const list = [];
  let clock = 0;
  let meowed = false;
  let thefts = 0;
  const replies = new Map();

  // Collider handles that sight passes through: people, dogs (dogs.js adds its own), a counter's invisible guards.
  const through = new Set();
  const seeThrough = (node) => through.add(app.physics.collider?.(node)?.handle);
  for (const placement of app.planet.placements?.values() ?? []) {
    for (const node of placement.parts.colliders) if (node.name.startsWith('col_guard')) seeThrough(node);
  }
  const ray = new app.RAPIER.Ray(_eye, _local);
  const solid = (collider) => !through.has(collider.handle);
  const START = 0.25; // the ray starts this far out from the head: a sitter's head may lean into the wall behind

  // Can this person see the cat? Not into a building they are not in, and not through a wall: a fixed collider
  // between their head and the cat.
  function sees(p, cat) {
    const cur = app.buildings?.current;
    if (cur && cur.building !== p.home) return false;
    if (p.head) p.head.getWorldPosition(_eye);
    else _eye.copy(p.root.position).addScaledVector(_up.set(0, 1, 0).applyQuaternion(p.root.quaternion), 1.5 * p.scale);
    const reach = _local.subVectors(cat, _eye).length() - START;
    if (reach <= 0) return true;
    _eye.addScaledVector(_local.normalize(), START);
    const flags = app.RAPIER.QueryFilterFlags.ONLY_FIXED;
    return !app.physics.world.castRay(ray, reach, true, flags, undefined, undefined, undefined, solid);
  }

  function spawn(entry) {
    const at = entry.at ?? {};
    if (at.placement && !app.planet.get(at.placement)) {
      console.warn(`[people] ${entry.id}: placement ${at.placement} is missing; skipped`);
      return null;
    }
    const look = entry.look ?? {};
    const { root, parts } = app.assets.has('person') ? app.assets.instantiate('person') : placeholder(look.paint);
    app.render.adopt(root, parts, { paint: look.paint });
    root.scale.setScalar(look.scale ?? 1);
    app.scene.add(root);

    const puppet = createPerson(parts.byName);
    puppet.setLook(look);
    puppet.pose(entry.pose ?? 'stand');

    // The collider rides a helper node at the root: movers only slide, so walkers turn its body by hand.
    // A Rapier body has no scale: the helper cancels the root's and the box is sized for this person instead.
    const s = look.scale ?? 1;
    const helper = new Group();
    helper.scale.setScalar(1 / s);
    const col = new Mesh(new BoxGeometry(0.4 * s, 1.6 * s, 0.4 * s));
    col.name = 'col_person';
    col.position.y = 0.8 * s;
    col.visible = false;
    helper.add(col);
    root.add(helper);

    const p = {
      id: entry.id,
      entry,
      root,
      parts,
      puppet,
      scale: s,
      near: entry.near ?? NEAR, // how close the cat comes before they react
      home: !entry.walk && at.placement ? app.planet.get(at.placement).owner.id : null, // the building they are in, if any
      walk: null,
      facing: new Vector3(),
      walked: 0,
      hold: 0,
      poked: false,
      mem: freshMemory(),
      blocker: () => root.position,
      onRoad: false,
      head: parts.byName.head,
      anchorAt: new Vector3(),
      point: { id: `person_${entry.id}`, node: root, kind: 'person', label: entry.label ?? 'Meow', radius: 1.3, placement: null, world: new Vector3(), room: null },
    };
    // Where the speech bubble hangs: just over the head.
    p.anchor = () => {
      _up.set(0, 1, 0).applyQuaternion(root.quaternion);
      if (p.head) p.head.getWorldPosition(p.anchorAt).addScaledVector(_up, 0.45 * s);
      else p.anchorAt.copy(root.position).addScaledVector(_up, 1.95 * s);
      return p.anchorAt;
    };
    place(p);
    p.body = app.physics.addMover(helper, [col]);
    seeThrough(col);
    app.interactions?.points.push(p.point);
    return p;
  }

  function place(p) {
    const at = p.entry.at ?? {};
    if (p.entry.walk) {
      p.walk = createWalk(p.entry.walk);
      walkAt(p.walk, _dir, p.facing);
      setOnSphere(p, _dir);
    } else placeAt(app, p.root, at);
    p.root.getWorldPosition(p.point.world).addScaledVector(_dir.copy(p.root.position).normalize(), 0.5);
    // Somebody inside a building (a worker on the site) is poked from the room they stand in, like any other point.
    p.point.room = p.walk ? null : (app.buildings?.roomAt(p.point.world, 0) ?? null);
  }

  // Origin on the ground at dir, up radial, front along p.facing.
  function setOnSphere(p, dir) {
    tangentBasis(dir, p.facing, _right, _fwd);
    p.facing.copy(_fwd);
    p.root.quaternion.setFromRotationMatrix(_m.makeBasis(_right, dir, _fwd));
    p.root.position.copy(dir).multiplyScalar(PLANET_RADIUS);
    p.root.updateMatrixWorld(true);
  }

  function react(p) {
    const kind = p.entry.react ?? 'look';
    p.puppet.play(kind);
    const lines = p.entry.lines ?? [];
    const text = replies.get(p.id) ?? (lines.length && lines[p.mem.said++ % lines.length]);
    replies.delete(p.id);
    if (text) app.ui?.speech?.(p.id, { text, anchor: p.anchor, seconds: 3.5 });
    if (p.walk) p.hold = 2.5; // a walker stops to say it
    app.events.emit('person:react', { id: p.id, kind });
  }

  app.events.on('cat:meow', () => (meowed = true));
  app.events.on('cat:ate', (food) => {
    if (food === 'milk') replies.set('doodhwala', 'Moonchh pe doodh hai. Cycle kisne giraayi?');
    if (food === 'fish') replies.set('watchman', 'Machhli waala tujhe dhoondh raha tha. Maine kuch nahi bola.');
  });
  app.events.on('cat:stoleFish', () => {
    const seller = list.find((p) => p.id === 'fish_wala');
    if (!seller) return;
    seller.puppet.play('shoo');
    seller.mem.last = clock;
    app.ui.speech(seller.id, { text: THEFT_LINES[thefts++ % THEFT_LINES.length], anchor: seller.anchor, seconds: 3.5 });
  });
  app.events.on('point:activate', (pt) => {
    const p = list.find((q) => q.point === pt);
    if (p) p.poked = true;
  });

  for (const entry of people) {
    const p = spawn(entry);
    if (p) list.push(p);
  }

  const peopleApi = {
    list,
    through,

    /** Walkers move here, before physics.step, so their colliders follow this step. */
    fixedUpdate(dt) {
      const cat = app.cat?.walker.position;
      for (const p of list) {
        if (!p.walk) continue;
        walkAt(p.walk, _dir, _fwd);
        p.hold = Math.max(0, p.hold - dt);
        const blocked = p.hold > 0 || (!!cat && catInWay(p.root.position, _fwd, cat));
        p.walked += stepWalk(p.walk, dt, blocked);
        walkAt(p.walk, _dir, _fwd);
        // turn toward where they go, not in one snap
        turnToward(p.facing, _fwd, _dir, 1 - Math.exp(-6 * dt));
        setOnSphere(p, _dir);
        p.body.setRotation(p.root.quaternion, true);
        p.point.world.copy(_dir).multiplyScalar(PLANET_RADIUS + 0.5);

        // Crossing the main street: the traffic waits for them.
        const onRoad = Math.abs(_dir.dot(MAIN)) * PLANET_RADIUS < ROAD;
        const blockers = app.traffic?.blockers;
        if (blockers && onRoad !== p.onRoad) {
          if (onRoad) blockers.push(p.blocker);
          else if (blockers.includes(p.blocker)) blockers.splice(blockers.indexOf(p.blocker), 1);
        }
        p.onRoad = onRoad;
      }
    },

    update(dt) {
      clock += dt;
      const cat = app.cat?.walker.position;
      const playing = !app.cat || app.cat.mode === 'play';
      for (const p of list) {
        // Behind the planet (planet.cull hid them): nobody sees the puppet and the cat is not there.
        // Their walking goes on in fixedUpdate.
        if (!p.root.visible) {
          p.walked = 0;
          p.poked = false;
          continue;
        }
        const kind = p.entry.react ?? 'look';
        const dist = cat ? cat.distanceTo(p.root.position) : Infinity;
        _sense.now = clock;
        _sense.dist = dist;
        _sense.meow = meowed;
        _sense.poke = p.poked;
        _sense.near = p.near;
        _sense.seen = kind !== 'ignore' && dist < Math.max(HEAR, p.near * 1.3) && sees(p, cat);
        if (kind !== 'ignore' && playing && shouldReact(p.mem, _sense)) react(p);
        p.poked = false;

        // Heads follow the cat while it is near and in sight (a sleeper sleeps on).
        const watch = _sense.seen && (p.entry.pose !== 'sleep' || p.puppet.busy) && dist < p.near * 1.3;
        if (watch) {
          _local.copy(cat).applyMatrix4(_m.copy(p.root.matrixWorld).invert());
          p.puppet.look.yaw = Math.max(-1.2, Math.min(1.2, Math.atan2(_local.x, _local.z)));
          p.puppet.look.pitch = Math.max(-0.3, Math.min(0.8, Math.atan2(1.5 - _local.y, Math.hypot(_local.x, _local.z))));
        } else {
          p.puppet.look.yaw = 0;
          p.puppet.look.pitch = 0;
        }
        _walked.walked = p.walked;
        p.puppet.update(dt, _walked);
        p.walked = 0;
      }
      meowed = false;
    },

    /** Everyone back where they started, nobody remembering the cat. */
    reset() {
      thefts = 0;
      replies.clear();
      meowed = false;
      for (const p of list) {
        p.poked = false;
        p.mem = freshMemory();
        p.hold = 0;
        p.puppet.play(null);
        place(p);
        if (p.walk) p.body.setRotation(p.root.quaternion, true);
        const blockers = app.traffic?.blockers;
        if (blockers?.includes(p.blocker)) blockers.splice(blockers.indexOf(p.blocker), 1);
        p.onRoad = false;
      }
    },

    /** The closest person to a world point within maxDist, or null. */
    nearest(world, maxDist = Infinity) {
      let best = null;
      let bestDist = maxDist;
      for (const p of list) {
        const d = p.root.position.distanceTo(world);
        if (d < bestDist) {
          best = p;
          bestDist = d;
        }
      }
      return best;
    },
  };
  return peopleApi;
}
