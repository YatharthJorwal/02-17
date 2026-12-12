// One person: the rigid-part puppet of person.glb (CONTRACT 8.5), posed in code 12 times a second like the cat.
// A pose is a plain table of named joint angles (radians) plus a little repeating motion; JOINTS is the one
// place those names become node rotations. A node the model lacks is skipped, so a placeholder never throws.
import { Matrix4, Vector3 } from 'three';
import { localBox } from '../core/assets.js';

const FPS = 12;
const STRIDE = 0.62; // metres per step: one half swing of the legs

// Named angle -> [node, rotation axis, sign]. A positive angle means what the name says.
// three.js frame of the figure: faces +Z, +Y up. A positive turn about X tips +Y toward +Z, so a hanging limb
// swings BACK: forward swings take sign -1. If the model disagrees, flip the sign here and nowhere else.
export const JOINTS = {
  lean: ['torso', 'x', 1], // torso leans forward
  headYaw: ['head', 'y', 1], // head turns toward +X (atan2(x, z) of a target, as the cat's head does)
  headPitch: ['head', 'x', 1], // head nods down
  shoulderL: ['arm_l', 'x', -1], // upper arm swings forward
  shoulderR: ['arm_r', 'x', -1],
  elbowL: ['fore_l', 'x', -1], // forearm bends forward and up
  elbowR: ['fore_r', 'x', -1],
  hipL: ['leg_l', 'x', -1], // thigh swings forward
  hipR: ['leg_r', 'x', -1],
  kneeL: ['shin_l', 'x', 1], // shin folds back
  kneeR: ['shin_r', 'x', 1],
};
// Keys a table may use that are not joints: drop lowers the hips (m, figure units), back moves them
// backward (m), eyes is how open the eyes are (1 open, 0.1 shut, 1.3 wide), sweep is where the broom's bristles
// are on the ground, as an angle round the hand (0 straight ahead, + toward the figure's left).
export const EXTRAS = ['drop', 'back', 'eyes', 'sweep'];

// Optional parts (CONTRACT 8.5, and wave 3's helmet to item_tasla): hidden unless a person's look wears them.
export const OPTIONAL = [
  'hair_short', 'hair_long', 'hair_bun', 'hair_bald_ring', 'cap', 'turban', 'headscarf',
  'moustache', 'beard', 'glasses', 'bindi', 'sleeve_l', 'sleeve_r', 'item_bag', 'item_glass', 'item_phone',
  'dupatta', 'apron', 'shawl', 'skirt', 'helmet', 'vest', 'item_broom', 'item_stick', 'item_tasla',
];
// Nobody wears skirt_sit by name: whoever wears `skirt` shows it instead in these poses, where the standing
// skirt would be a cone with the thighs poking through.
export const SEATED = ['sit', 'sleep'];

/** What makes two people look alike: the same colours and the same parts, in any order. */
export function lookKey(look = {}) {
  const paint = Object.entries(look.paint ?? {}).map(([key, hex]) => `${key}=${String(hex).toLowerCase()}`);
  return `${paint.sort().join(',')}|${[...(look.wear ?? [])].sort().join(',')}`;
}

// angles: held. move: { key: [amplitude, period s, duty] } adds a bump of that size once per period, lasting
// duty of it (1 = a smooth swell the whole period): breathing, a sip, a stir. Sitting drops the hips by a
// thigh's length with thighs forward and shins down, so `at` is where the feet are, not the seat.
export const POSES = {
  stand: { angles: { shoulderL: 0.05, shoulderR: 0.05 }, move: { lean: [0.02, 4] } },
  sit: {
    angles: { drop: -0.42, back: -0.4, hipL: 1.5, hipR: 1.5, kneeL: 1.5, kneeR: 1.5, shoulderL: 0.3, shoulderR: 0.3, elbowL: 0.5, elbowR: 0.5 },
    move: { lean: [0.02, 4] },
  },
  squat: {
    angles: { drop: -0.55, hipL: 2.0, hipR: 2.0, kneeL: 2.3, kneeR: 2.3, lean: 0.45, shoulderL: 0.6, shoulderR: 0.6, elbowL: 0.5, elbowR: 0.5 },
    move: { headPitch: [0.08, 3] },
  },
  sip: {
    angles: { shoulderL: 0.05, shoulderR: 0.25, elbowR: 0.9 },
    move: { lean: [0.02, 4], shoulderR: [0.45, 7, 0.25], elbowR: [1.0, 7, 0.25], headPitch: [-0.25, 7, 0.25] },
  },
  cook: {
    angles: { lean: 0.15, shoulderL: 0.4, elbowL: 1.0, shoulderR: 0.6, elbowR: 0.6, headPitch: 0.3 },
    move: { shoulderR: [0.25, 1.1], elbowR: [0.3, 1.1] },
  },
  lock: {
    // Stay low on bent knees and give the padlock a short tug with the right hand.
    angles: {
      drop: -0.22, back: -0.07, hipL: 1.05, hipR: 1.05, kneeL: 1.8, kneeR: 1.8,
      lean: 1.16, headYaw: -0.35, shoulderL: 2.23, elbowL: 0.13, shoulderR: 1.7, elbowR: 0.15,
    },
    move: { lean: [-0.11, 3, 0.35], shoulderR: [-0.31, 3, 0.35], elbowR: [0.36, 3, 0.35], headPitch: [0.12, 3] },
  },
  sleep: {
    // slumped where they sat: chin on the chest, hands in the lap
    angles: { drop: -0.42, back: -0.4, hipL: 1.5, hipR: 1.5, kneeL: 1.4, kneeR: 1.6, lean: 0.45, headPitch: 0.6, headYaw: 0.25, shoulderL: 0.6, shoulderR: 0.6, elbowL: 0.8, elbowR: 0.8, eyes: 0.1 },
    move: { lean: [0.04, 5] },
  },
  phone: {
    angles: { headPitch: 0.45, shoulderL: 0.3, elbowL: 1.3, shoulderR: 0.5, elbowR: 1.6 },
    move: { headPitch: [0.06, 3], lean: [0.02, 4] },
  },
  talk: {
    angles: { shoulderL: 0.1, shoulderR: 0.4, elbowR: 1.2 },
    move: { shoulderR: [0.5, 1.4], elbowR: [0.4, 1.4, 0.5], shoulderL: [0.3, 2.3, 0.4], elbowL: [0.6, 2.3, 0.4], headPitch: [0.1, 1.8] },
  },
  sweep: {
    // the right hand holds item_broom; its bristles go across the ground in front, right to left and back
    angles: { lean: 0.35, shoulderL: 0.5, shoulderR: 0.6, elbowL: 0.7, elbowR: 0.4, headPitch: 0.25, sweep: -0.7 },
    move: { sweep: [1.3, 1.6], shoulderL: [0.2, 1.6], shoulderR: [0.25, 1.6] },
  },
};

// Reactions to the cat, laid over the pose for a few seconds (the weight eases in and out).
export const GESTURES = {
  greet: { seconds: 2, angles: { lean: 0.25, headPitch: 0.3, shoulderR: 0.4, elbowR: 0.6 } },
  shoo: { seconds: 2, angles: { shoulderR: 2.4, elbowR: 0.3, lean: -0.05 }, move: { elbowR: [0.8, 0.5] } },
  startle: { seconds: 1.4, angles: { back: -0.3, lean: -0.25, shoulderL: 0.9, shoulderR: 0.9, elbowL: 1.5, elbowR: 1.5, headPitch: -0.2, eyes: 1.3 } },
  feed: { seconds: 3, angles: { lean: 0.4, shoulderR: 1.2, elbowR: 0.1, headPitch: 0.35 } },
};

export const bump = (t, [amp, period, duty = 1]) => {
  const phase = (t % period) / period;
  return phase < duty ? amp * Math.sin((Math.PI * phase) / duty) : 0;
};

function addMoves(out, move, t, weight = 1) {
  for (const key in move) out[key] = (out[key] ?? 0) + bump(t, move[key]) * weight;
}

/**
 * The angles of a pose at time t, with walking and a gesture laid over it. Pure: tested in tests/people.test.js.
 * @param {string} name a key of POSES
 * @param {number} t seconds
 * @param {{ stride?: number, walking?: boolean, gesture?: { name: string, t: number } | null }} [opts]
 * @param {object} [out] a table to fill again instead of making one (a puppet keeps its own)
 */
export function anglesAt(name, t, { stride = 0, walking = false, gesture = null } = {}, out = {}) {
  for (const key in out) out[key] = undefined;
  if (walking) {
    // legs and arms swing from the distance walked; the knee folds on the leg that swings back
    const s = Math.sin(stride);
    out.hipL = 0.45 * s;
    out.hipR = -0.45 * s;
    out.kneeL = 0.6 * Math.max(0, -s);
    out.kneeR = 0.6 * Math.max(0, s);
    out.shoulderL = -0.35 * s;
    out.shoulderR = 0.35 * s;
    out.elbowL = out.elbowR = 0.25;
    out.lean = 0.05;
    out.drop = -0.025 * Math.abs(Math.cos(stride));
  } else {
    const pose = POSES[name] ?? POSES.stand;
    Object.assign(out, pose.angles);
    addMoves(out, pose.move, t);
  }
  const g = gesture && GESTURES[gesture.name];
  if (g) {
    const k = Math.max(0, Math.min(1, gesture.t / 0.2, (g.seconds - gesture.t) / 0.4));
    for (const key in g.angles) out[key] = (out[key] ?? (key === 'eyes' ? 1 : 0)) * (1 - k) + g.angles[key] * k;
    addMoves(out, g.move, gesture.t, k);
  }
  return out;
}

const _m = new Matrix4();
const _grip = new Vector3();
const _aim = new Vector3();

// A broom is aimed by hand, so its bristles stay on the ground whatever the arm does. Its origin is the grip;
// the end of its box further from the grip is the bristles.
function broomOf(node) {
  const box = localBox(node);
  if (box.isEmpty()) return null;
  const size = box.getSize(new Vector3());
  const tip = box.getCenter(new Vector3());
  const axis = size.x > size.y ? (size.x > size.z ? 'x' : 'z') : size.y > size.z ? 'y' : 'z';
  tip[axis] = Math.abs(box.min[axis]) > Math.abs(box.max[axis]) ? box.min[axis] : box.max[axis];
  const rest = node.quaternion.clone();
  tip.applyQuaternion(rest); // grip to bristles in the forearm's frame, as modelled
  return { node, rest, length: tip.length(), dir: tip.clone().normalize() };
}

export function createPerson(byName) {
  const node = {};
  const rest = {};
  for (const [joint] of Object.values(JOINTS).concat([['hips'], ['eye_l'], ['eye_r']])) {
    if (!byName[joint] || node[joint]) continue;
    node[joint] = byName[joint];
    rest[joint] = { p: byName[joint].position.clone(), r: byName[joint].rotation.clone() };
  }
  const broom = byName.item_broom && node.hips ? broomOf(byName.item_broom) : null;
  const a = {}; // this puppet's angles, filled again 12 times a second
  const opts = { stride: 0, walking: false, gesture: null };
  let wear = [];

  // Which of the two skirts shows.
  function dress() {
    const skirted = wear.includes('skirt');
    const lap = skirted && !!byName.skirt_sit && SEATED.includes(current);
    if (byName.skirt) byName.skirt.visible = skirted && !lap;
    if (byName.skirt_sit) byName.skirt_sit.visible = lap;
  }

  // Turn the broom in the hand so its bristles are on the ground at `sweep` round the grip; no sweep: as modelled.
  function aimBroom(sweep) {
    const b = broom.node;
    if (sweep === undefined || !b.visible) return void b.quaternion.copy(broom.rest);
    const fore = b.parent;
    fore.updateWorldMatrix(true, false);
    _m.copy(node.hips.parent.matrixWorld).invert().multiply(fore.matrixWorld); // forearm -> the figure's frame, feet on y = 0
    _grip.copy(b.position).applyMatrix4(_m);
    const reach = Math.sqrt(Math.max(broom.length ** 2 - _grip.y ** 2, 0)); // how far out a broom this long touches down
    _aim.set(reach * Math.sin(sweep), -_grip.y, reach * Math.cos(sweep)).transformDirection(_m.invert());
    b.quaternion.setFromUnitVectors(broom.dir, _aim).multiply(broom.rest);
  }

  let current = 'stand';
  let clock = 0;
  let stride = 0;
  let moved = 0;
  let held = 1;
  let nextBlink = 1 + Math.random() * 3;
  let gesture = null;

  const person = {
    /** Where the head turns, radians, added to the pose (yaw toward +X, pitch down). Set by people.js. */
    look: { yaw: 0, pitch: 0 },

    /** Show only the optional parts this look wears. */
    setLook(look = {}) {
      wear = look.wear ?? [];
      for (const name of OPTIONAL) if (byName[name]) byName[name].visible = wear.includes(name);
      dress();
    },

    pose(name) {
      current = POSES[name] ? name : 'stand';
      dress();
    },

    /** A reaction over the pose: a key of GESTURES. Anything else is ignored. */
    play(name) {
      gesture = GESTURES[name] ? { name, t: 0 } : null;
    },

    get busy() {
      return !!gesture;
    },

    /** @param {{ walked?: number }} state metres walked since the last update */
    update(dt, { walked = 0 } = {}) {
      clock += dt;
      stride += (walked / STRIDE) * Math.PI;
      moved += walked; // walking or not is judged over the whole 1/12 s, not one frame
      if (gesture && (gesture.t += dt) > GESTURES[gesture.name].seconds) gesture = null;
      held += dt;
      if (held < 1 / FPS) return;
      held %= 1 / FPS;

      opts.stride = stride;
      opts.walking = moved > 1e-4;
      opts.gesture = gesture;
      anglesAt(current, clock, opts, a);
      moved = 0;
      // A nod and the glance at the cat share the same neck, including while crouched.
      a.headYaw = Math.max(-1.05, Math.min(1.05, (a.headYaw ?? 0) + person.look.yaw));
      a.headPitch = Math.max(-0.45, Math.min(0.68 - (a.lean ?? 0) * 0.5, (a.headPitch ?? 0) + person.look.pitch));
      for (const key in JOINTS) {
        const [name, axis, sign] = JOINTS[key];
        if (node[name]) node[name].rotation[axis] = rest[name].r[axis] + sign * (a[key] ?? 0);
      }
      node.hips?.position.set(rest.hips.p.x, rest.hips.p.y + (a.drop ?? 0), rest.hips.p.z + (a.back ?? 0));
      if (broom) aimBroom(a.sweep);

      let open = a.eyes ?? 1;
      if (open >= 1 && clock > nextBlink) {
        open = 0.1;
        if (clock > nextBlink + 0.16) nextBlink = clock + 2 + Math.random() * 4;
      }
      node.eye_l?.scale.set(1, open, 1);
      node.eye_r?.scale.set(1, open, 1);
    },
  };
  return person;
}
