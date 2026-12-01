// The player: the proven walker (physics) plus the puppet (looks).
import { BoxGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { PLANET_RADIUS } from '../content/layout.js';
import { sphericalToDir } from '../world/frame.js';
import { createPuppet } from './puppet.js';
import { createWalker } from './walker.js';

const REST = 0.17; // ball radius + the controller's gap: height of the ball's centre above the floor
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

  const cat = {
    object,
    walker,
    puppet,
    /** 'sleep' (frozen, curled up), 'cinematic' (awake, no input), 'play' */
    mode: 'play',

    setMode(mode) {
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
      }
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
      puppet.update(dt, { speed, grounded: walker.grounded, vertical, mode: cat.mode });
    },

    /** Stand the cat on a world point (its paws), facing a world direction. */
    place(position, heading) {
      app.field.upAt(position, _fwd);
      walker.teleport(_pos.copy(position).addScaledVector(_fwd, REST));
      if (heading) {
        walker.heading.copy(heading).addScaledVector(walker.up, -heading.dot(walker.up)).normalize();
      }
      prev.copy(walker.position);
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
