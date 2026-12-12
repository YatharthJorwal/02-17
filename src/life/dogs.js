// The street dogs asleep in the galis: dog.glb's rigid parts (docs/progress/_wave3.md "Dog"), curled up from joint
// angles 12 times a second. They never get up or chase: they peek, look up at a meow, and thump a tail when sniffed.
// Pure core first (pose tables, the state rule), then the three.js shell, as in person.js and people.js.
import { BoxGeometry, Color, Group, Matrix4, Mesh, Vector3 } from 'three';
import { toonMaterial } from '../render/toon.js';
import { placeAt } from './people.js';
import { bump } from './person.js';

const FPS = 12;
export const PEEK = 1.5; // the cat this close: one eye opens, an ear turns
export const HEAR = 4; // a meow this close: the head comes up
export const ALERT = 5; // seconds it stays up after a meow
export const GREET = 3; // seconds of tail thumping after a sniff

// ---- pure core ----

// Keys of a dog pose: sink (how far the body lowers, in leg lengths), roll (body on its side), legF / legB (legs
// swung forward, negative, as the cat's puppet), headX (nod down) and headY (toward the tail), prick (both ears
// up, negative), earL (a flick), turnR (the right ear turns), eyeL / eyeR (1 open, 0.1 shut), tailY (curled round),
// thump (tail beats the ground), breathe (body rise, m).
export const DOG_KEYS = ['sink', 'roll', 'legF', 'legB', 'headX', 'headY', 'prick', 'earL', 'turnR', 'eyeL', 'eyeR', 'tailY', 'thump', 'breathe'];

const CURL = { sink: 0.8, roll: 0.12, legF: -1.35, legB: -1.25, headX: 0.45, headY: 0.5, tailY: 1.1, eyeL: 0.1, eyeR: 0.1 };
const UP = { sink: 0.55, roll: 0, legF: -1.35, legB: -1.25, headX: -0.25, headY: 0, prick: -0.35, tailY: 0.6, eyeL: 1.1, eyeR: 1.1 };

// angles: held. move: { key: [amplitude, period s, duty] } as in person.js.
export const DOG_POSES = {
  sleep: { angles: CURL, move: { breathe: [0.012, 3.6], earL: [0.6, 5.3, 0.05] } },
  peek: { angles: { ...CURL, eyeL: 1, turnR: -0.7 }, move: { breathe: [0.012, 3.6] } },
  alert: { angles: UP, move: { breathe: [0.01, 2.2] } },
  greet: { angles: UP, move: { breathe: [0.01, 1.6], thump: [0.5, 0.45] } },
};

/** The angles of a dog's pose at time t, into `out` (a dog keeps its own table). */
export function dogPose(state, t, out = {}) {
  const pose = DOG_POSES[state] ?? DOG_POSES.sleep;
  for (const key of DOG_KEYS) out[key] = pose.angles[key] ?? 0;
  for (const key in pose.move) out[key] += bump(t, pose.move[key]);
  return out;
}

export const freshDog = () => ({ state: 'sleep', t: 0 });

/**
 * One step of a dog's mood. A sniff (poke) wins, then a meow within earshot, then the cat close by.
 * Returns the sound to make this step, or null.
 */
export function stepDog(mem, { dt, dist, meow = false, poke = false }) {
  mem.t += dt;
  if (poke) {
    mem.state = 'greet';
    mem.t = 0;
    return 'woof';
  }
  if (meow && dist < HEAR && mem.state !== 'greet') {
    const fresh = mem.state !== 'alert';
    mem.state = 'alert';
    mem.t = 0;
    return fresh ? 'whine' : null;
  }
  if ((mem.state === 'greet' && mem.t > GREET) || (mem.state === 'alert' && mem.t > ALERT)) mem.state = 'sleep';
  if (mem.state === 'sleep' || mem.state === 'peek') {
    mem.state = dist < (mem.state === 'peek' ? PEEK * 1.3 : PEEK) ? 'peek' : 'sleep';
  }
  return null;
}

// ---- the shell ----

const PARTS = ['body', 'head', 'ear_l', 'ear_r', 'eye_l', 'eye_r', 'tail', 'leg_fl', 'leg_fr', 'leg_bl', 'leg_br'];
const _up = new Vector3();
const _local = new Vector3();
const _m = new Matrix4();
const _sense = { dt: 0, dist: 0, meow: false, poke: false };

// Three toon boxes in the dog's coat, so the system shows before dog.glb exists.
function placeholder(paint = {}) {
  const root = new Group();
  const byName = {};
  const box = (name, parent, w, h, l, x, y, z, color) => {
    const mesh = new Mesh(new BoxGeometry(w, h, l), toonMaterial({ color: new Color(color) }));
    mesh.name = name;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return (byName[name] = mesh);
  };
  const body = box('body', root, 0.3, 0.22, 0.6, 0, 0.11, 0, paint.d_coat ?? '#b8875a');
  box('head', body, 0.2, 0.18, 0.22, 0, 0.06, 0.36, paint.d_coat ?? '#b8875a');
  box('tail', body, 0.06, 0.06, 0.25, 0, 0.02, -0.4, paint.d_patch ?? '#e8dcc6');
  return { root, parts: { byName, lights: [], signs: {}, glows: [] } };
}

export function createDogs(app, dogs) {
  const list = [];
  let clock = 0;
  let meowed = false;

  function spawn(entry) {
    const at = entry.at ?? {};
    if (at.placement && !app.planet.get(at.placement)) {
      console.warn(`[dogs] ${entry.id}: placement ${at.placement} is missing; skipped`);
      return null;
    }
    const { root, parts } = app.assets.has('dog') ? app.assets.instantiate('dog') : placeholder(entry.paint);
    app.render.adopt(root, parts, { paint: entry.paint });
    const s = entry.scale ?? 1;
    root.scale.setScalar(s);
    app.scene.add(root);

    const node = {};
    const rest = {};
    for (const name of PARTS) {
      if (!parts.byName[name]) continue;
      node[name] = parts.byName[name];
      rest[name] = { p: node[name].position.clone(), r: node[name].rotation.clone() };
    }
    // How far the body can lower: the height of the top of a front leg above the paws, in the root's frame.
    const leg = node.leg_fl;
    const legH = leg && node.body ? Math.max(0, rest.body.p.y + leg.position.y) : 0;

    // A low box the cat can hop over or onto; it rides a helper that cancels the root's scale, as people's does.
    const helper = new Group();
    helper.scale.setScalar(1 / s);
    const col = new Mesh(new BoxGeometry(0.4 * s, 0.28 * s, 0.75 * s));
    col.name = 'col_dog';
    col.position.y = 0.14 * s;
    col.visible = false;
    helper.add(col);
    root.add(helper);

    const d = {
      id: entry.id,
      entry,
      root,
      parts,
      node,
      rest,
      legH,
      mem: freshDog(),
      a: {},
      held: 1,
      said: 0,
      poked: false,
      look: { yaw: 0, pitch: 0 },
      anchorAt: new Vector3(),
      point: { id: `dog_${entry.id}`, node: root, kind: 'dog', label: 'Sniff', radius: 1.2, placement: null, world: new Vector3(), room: null },
    };
    d.anchor = () => {
      _up.set(0, 1, 0).applyQuaternion(root.quaternion);
      (node.head ?? root).getWorldPosition(d.anchorAt).addScaledVector(_up, 0.4 * s);
      return d.anchorAt;
    };
    placeAt(app, root, at);
    root.getWorldPosition(d.point.world).addScaledVector(_up.copy(root.position).normalize(), 0.3);
    d.point.room = app.buildings?.roomAt(d.point.world, 0) ?? null;
    d.body = app.physics.addMover(helper, [col]);
    app.people?.through.add(app.physics.collider?.(col)?.handle); // people see over a dog
    app.interactions?.points.push(d.point);
    pose(d, 0);
    return d;
  }

  function pose(d, t) {
    const { node, rest, a } = d;
    dogPose(d.mem.state, t, a);
    const up = d.mem.state === 'alert' || d.mem.state === 'greet';
    const rot = (name, x = 0, y = 0, z = 0) => node[name]?.rotation.set(rest[name].r.x + x, rest[name].r.y + y, rest[name].r.z + z);
    node.body?.position.set(rest.body.p.x, rest.body.p.y - a.sink * d.legH + a.breathe, rest.body.p.z);
    rot('body', 0, 0, a.roll);
    rot('leg_fl', a.legF);
    rot('leg_fr', a.legF);
    rot('leg_bl', a.legB);
    rot('leg_br', a.legB);
    rot('head', a.headX + (up ? d.look.pitch : 0), a.headY + (up ? d.look.yaw : 0));
    rot('ear_l', a.prick + a.earL);
    rot('ear_r', a.prick, a.turnR);
    rot('tail', 0, a.tailY, a.thump);
    node.eye_l?.scale.set(1, a.eyeL, 1);
    node.eye_r?.scale.set(1, a.eyeR, 1);
  }

  app.events.on('cat:meow', () => (meowed = true));
  app.interactions?.on('dog', (pt) => {
    const d = list.find((q) => q.point === pt);
    if (d) d.poked = true;
  });

  for (const entry of dogs) {
    const d = spawn(entry);
    if (d) list.push(d);
  }

  return {
    list,

    update(dt) {
      clock += dt;
      const cat = app.cat?.walker.position;
      for (const d of list) {
        if (!d.root.visible) {
          d.poked = false; // behind the planet (planet.cull): asleep, unseen
          continue;
        }
        _sense.dt = dt;
        _sense.dist = cat ? cat.distanceTo(d.root.position) : Infinity;
        _sense.meow = meowed;
        _sense.poke = d.poked;
        d.poked = false;
        const sound = stepDog(d.mem, _sense);
        if (sound) app.audio?.play(sound);
        if (sound === 'woof') {
          const lines = d.entry.lines ?? [];
          if (lines.length) app.ui?.speech?.(`dog_${d.id}`, { text: lines[d.said++ % lines.length], anchor: d.anchor, seconds: 3 });
        }
        if (cat && (d.mem.state === 'alert' || d.mem.state === 'greet')) {
          _local.copy(cat).applyMatrix4(_m.copy(d.root.matrixWorld).invert());
          d.look.yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(_local.x, _local.z)));
          d.look.pitch = Math.max(-0.4, Math.min(0.3, -Math.atan2(_local.y - 0.3, Math.hypot(_local.x, _local.z))));
        }
        d.held += dt;
        if (d.held < 1 / FPS) continue;
        d.held %= 1 / FPS;
        pose(d, clock + d.root.id); // each dog breathes on its own beat
      }
      meowed = false;
    },

    /** Every dog asleep again. */
    reset() {
      for (const d of list) {
        d.mem = freshDog();
        d.said = 0;
        d.poked = false;
        pose(d, 0);
      }
    },
  };
}
