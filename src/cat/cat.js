// The player: the proven walker (physics) plus the puppet (looks).
import { BoxGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { PLANET_RADIUS } from '../content/layout.js';
import { sphericalToDir } from '../world/frame.js';
import { createPuppet } from './puppet.js';
import { createWalker } from './walker.js';

const REST = 0.17; // ball radius + the controller's gap: height of the ball's centre above the floor
const HOP = 0.4; // seconds the hop onto a seat takes
const ARC = 0.28; // metres the hop rises above the straight line to the seat
const _move = new Vector3();
const _fwd = new Vector3();
const _right = new Vector3();
const _pos = new Vector3();
const _local = new Vector3();
const _basis = new Matrix4();
const _inv = new Matrix4();

function placeholder() {
  const root = new Group();
  const body = new Mesh(new BoxGeometry(0.18, 0.2, 0.42), new MeshBasicMaterial({ name: 'fur_ginger', color: 0xd98a3a }));
  body.position.y = 0.16;
  root.add(body);
  return { root, parts: { byName: { body }, lights: [], signs: {} } };
}

export function createCat(app) {
  const inst = app.assets.has('cat') ? app.assets.instantiate('cat') : placeholder();
  const object = inst.root;
  app.scene.add(object);
  app.render.adopt(object, inst.parts);

  const start = sphericalToDir(4, 0, new Vector3()).multiplyScalar(PLANET_RADIUS + REST);
  const walker = createWalker(app.RAPIER, app.physics.world, { field: app.field, position: start });
  const puppet = createPuppet(inst.parts.byName);
  const prev = start.clone();
  let idle = 0;
  let perch = null; // { from, to, face, t, held }: hopping onto a seat (t < 1), then sitting on it

  function stand() {
    if (!perch) return;
    perch = null;
    walker.setEnabled(cat.mode !== 'sleep');
  }

  // The hop onto a seat, then the sitting. The walker is off throughout, so nothing nudges the cat off a narrow seat.
  // Returns true in the step a move or jump key stands it up again.
  function perching(dt, moving, jump) {
    const p = perch;
    if (p.t < 1) {
      p.t = Math.min(p.t + dt / HOP, 1);
      const up = walker.up;
      // turn all the way to the seat's facing by the time it lands
      const angle = Math.atan2(_right.crossVectors(walker.heading, p.face).dot(up), walker.heading.dot(p.face));
      walker.heading.applyAxisAngle(up, (angle * dt) / (HOP * (1 - p.t) + dt));
      walker.teleport(_pos.lerpVectors(p.from, p.to, p.t).addScaledVector(up, ARC * 4 * p.t * (1 - p.t)));
      p.held = moving; // a key still down from the walk here does not stand it up
      if (p.t === 1) app.events.emit('cat:land');
      return false;
    }
    if (!moving) p.held = false;
    if (!jump && (!moving || p.held)) return false;
    stand();
    app.events.emit('cat:stand');
    return true;
  }

  const cat = {
    object,
    walker,
    puppet,
    /** 'sleep' (frozen, curled up), 'cinematic' (awake, no input), 'play' */
    mode: 'play',

    setMode(mode) {
      stand();
      cat.mode = mode;
      walker.setEnabled(mode !== 'sleep');
    },

    fixedUpdate(dt) {
      prev.copy(walker.position);
      _move.set(0, 0, 0);
      let jump = false;
      let run = false;
      if (cat.mode === 'play') {
        app.rig.moveBasis(_fwd, _right);
        _move.addScaledVector(_fwd, app.input.axis.y).addScaledVector(_right, app.input.axis.x);
        jump = app.input.take('jump');
        run = app.input.down('run');
        if (app.pool?.wet) _move.clampLength(0, 1).multiplyScalar(0.62);
      }
      if (perch && !perching(dt, _move.lengthSq() > 1e-6, jump)) return;
      walker.update(dt, _move, { jump, run });
      if (walker.justLanded) app.events.emit('cat:land');
    },

    update(dt, alpha) {
      _pos.lerpVectors(prev, walker.position, alpha);
      object.position.copy(_pos).addScaledVector(walker.up, -REST);
      _right.crossVectors(walker.up, walker.heading).normalize();
      object.quaternion.setFromRotationMatrix(_basis.makeBasis(_right, walker.up, walker.heading));

      const vertical = walker.velocity.dot(walker.up);
      const speed = _move.copy(walker.velocity).addScaledVector(walker.up, -vertical).length();
      idle = speed < 0.1 ? idle + dt : 0;
      if (cat.mode === 'play' && app.input.pressed('meow')) cat.act('meow');
      const hop = perch && perch.t < 1; // drawn as a jump: reaching up, then down
      puppet.update(dt, {
        speed,
        grounded: !hop && walker.grounded,
        vertical: hop ? 4 * (1 - 2 * perch.t) : vertical,
        mode: perch && !hop ? 'sit' : cat.mode,
      });
    },

    /** Stand the cat on a world point (its paws), facing a world direction. */
    place(position, heading) {
      stand();
      app.field.upAt(position, _fwd);
      walker.teleport(_pos.copy(position).addScaledVector(_fwd, REST));
      if (heading) {
        walker.heading.copy(heading).addScaledVector(walker.up, -heading.dot(walker.up)).normalize();
      }
      prev.copy(walker.position);
    },

    /**
     * Hop onto a seat (a world point for its paws) in a short arc and sit there facing `heading`,
     * until a move or jump key stands it up: that step emits `cat:stand` and play goes on at once.
     */
    perch(position, heading) {
      app.field.upAt(position, _fwd);
      perch = { from: walker.position.clone(), to: position.clone().addScaledVector(_fwd, REST), face: heading.clone(), t: 0, held: true };
      walker.setEnabled(false);
    },

    get perched() {
      return !!perch;
    },

    /** Turn the head towards a world point; null looks ahead again. */
    lookAt(point) {
      if (!point) {
        puppet.look.yaw = 0;
        puppet.look.pitch = 0;
        return;
      }
      object.updateWorldMatrix(true, false);
      _local.copy(point).applyMatrix4(_inv.copy(object.matrixWorld).invert());
      _local.y -= 0.22;
      puppet.look.yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(_local.x, _local.z)));
      puppet.look.pitch = Math.max(-0.6, Math.min(0.6, -Math.atan2(_local.y, Math.hypot(_local.x, _local.z))));
    },

    /** A gesture. Resolves when it is over. */
    act(name) {
      puppet.play(name);
      if (name === 'meow') app.events.emit('cat:meow');
      return app.tweens.wait(name === 'meow' ? 0.7 : 1.4);
    },

    headWorldPosition(target) {
      const head = inst.parts.byName.head;
      return head ? head.getWorldPosition(target) : target.copy(object.position).addScaledVector(walker.up, 0.28);
    },

    get idleTime() {
      return idle;
    },
  };
  return cat;
}
