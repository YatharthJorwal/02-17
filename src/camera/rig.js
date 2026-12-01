// One camera rig. Each mode computes a wanted pose every frame and the camera eases towards it.
// On top of that sits one override pose with a blend amount: every cinematic is
// "set the pose, tween the amount" (flyTo, then release).
import { PLANET_RADIUS } from '../content/layout.js';
import { MathUtils, Vector3 } from 'three';
import { ease } from '../core/tween.js';
import { tangentBasis } from '../world/frame.js';

const INTERIOR_DIR = new Vector3(0.6, 0.68, 0.5).normalize(); // building frame: right, up, front
const _axis = new Vector3();
const _right = new Vector3();
const _dir = new Vector3();
const _v = new Vector3();

const pose = () => ({ position: new Vector3(), target: new Vector3(), up: new Vector3(0, 1, 0), fov: 45 });
const copyPose = (a, b) => {
  a.position.copy(b.position);
  a.target.copy(b.target);
  a.up.copy(b.up);
  a.fov = b.fov;
  return a;
};

// Positions travel round the planet (turn the direction, change the height), never through it.
function mixPosition(out, a, b, k) {
  const ra = a.length();
  const rb = b.length();
  const s = _axis.crossVectors(a, b).length();
  if (ra < 1 || rb < 1 || s < 1e-6 * ra * rb) return out.lerpVectors(a, b, k);
  const angle = Math.atan2(s, a.dot(b));
  return out.copy(a).applyAxisAngle(_axis.divideScalar(s), angle * k).setLength(ra + (rb - ra) * k);
}
const mixPose = (out, a, b, k) => {
  mixPosition(out.position, a.position, b.position, k);
  out.target.lerpVectors(a.target, b.target, k);
  out.up.lerpVectors(a.up, b.up, k).normalize();
  out.fov = a.fov + (b.fov - a.fov) * k;
  return out;
};

// Smallest rotation taking unit vector `from` to `to`, applied to v: carries a heading along as "up" changes.
function carry(v, from, to) {
  _axis.crossVectors(from, to);
  const s = _axis.length();
  if (s < 1e-9) return v;
  return v.applyAxisAngle(_axis.divideScalar(s), Math.atan2(s, from.dot(to)));
}

export function createRig(app) {
  const cam = app.camera;
  const want = pose();
  const cur = pose();
  const over = pose();
  const from = pose();
  const to = pose();
  const final = pose();
  let snapNext = true;
  let flight = 0; // a newer flyTo or blend cancels the older one's updates

  // follow mode: the camera's forward on the ground plane, carried along as "up" changes
  const yaw = new Vector3(0, 1, 0);
  const lastUp = new Vector3(0, 1, 0);
  let pitch = 0.42;
  let dist = 3.6;
  let titleAngle = -0.9;
  let held = null; // "forward" for the keys as it was when the mode last changed, while they stay down

  function wantFollow() {
    const { walker } = app.cat;
    const up = walker.up;
    carry(yaw, lastUp, up);
    lastUp.copy(up);
    tangentBasis(up, yaw, _right, yaw);
    const { drag, wheel } = app.input;
    if (app.input.enabled) {
      yaw.applyAxisAngle(up, -drag.dx * 0.005);
      pitch = MathUtils.clamp(pitch + drag.dy * 0.004, 0.1, 1.25);
      dist = MathUtils.clamp(dist + wheel * 0.4, 2, 9);
    }
    want.target.copy(walker.position).addScaledVector(up, 0.22);
    _dir.copy(yaw).multiplyScalar(-Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));
    // Do not let a building come between the camera and the cat.
    let d = dist;
    const hit = app.physics.raycast(want.target, _dir, dist);
    if (hit && hit.collider.parent()?.isFixed()) d = Math.max(hit.distance - 0.25, 0.7);
    want.position.copy(want.target).addScaledVector(_dir, d);
    want.up.copy(up);
    want.fov = 46;
  }

  function wantInterior() {
    const b = app.planet.get(app.buildings.current.building);
    want.target.copy(app.cat.walker.position).addScaledVector(b.up, 0.3);
    _dir.copy(INTERIOR_DIR).transformDirection(b.root.matrixWorld);
    want.position.copy(want.target).addScaledVector(_dir, 12.5);
    want.up.copy(b.up);
    want.fov = 26;
  }

  function wantTitle(dt) {
    titleAngle += dt * 0.05;
    want.position.set(Math.sin(titleAngle) * 0.94, 0.34, Math.cos(titleAngle) * 0.94).multiplyScalar(PLANET_RADIUS * 3.75); // the planet fills the same part of the screen whatever its size
    want.target.set(0, 0, 0);
    want.up.set(0, 1, 0);
    want.fov = 40;
  }

  const rig = {
    mode: 'follow',
    /** 0 = the mode's pose, 1 = the override pose. */
    blend: 0,

    /**
     * 'title' | 'follow' | 'interior' | 'free' (free = wherever flyTo left it)
     * blend: seconds over which the camera travels from where it is now to the new mode's pose.
     */
    setMode(mode, { snap = false, blend = 0 } = {}) {
      if (mode !== rig.mode && !held && (app.input.axis.x || app.input.axis.y)) {
        const forward = new Vector3();
        rig.moveBasis(forward, _right);
        held = forward;
      }
      if (mode === 'follow' && rig.mode !== 'follow') {
        // Stepping outside: look where the cat is going. Otherwise keep looking the way we were.
        const up = app.cat.walker.up;
        tangentBasis(up, rig.mode === 'interior' ? app.cat.walker.heading : _v.subVectors(cur.target, cur.position), _right, yaw);
        lastUp.copy(up);
      }
      rig.mode = mode;
      if (snap) snapNext = true;
      if (blend > 0) {
        flight++;
        copyPose(over, final);
        rig.blend = 1;
        snapNext = true;
        app.tweens.to(rig, { blend: 0 }, { duration: blend });
      }
    },

    update(dt) {
      if (rig.mode === 'follow') wantFollow();
      else if (rig.mode === 'interior' && app.buildings.current) wantInterior();
      else if (rig.mode === 'title') wantTitle(dt);

      if (snapNext) copyPose(cur, want);
      else {
        cur.position.lerp(want.position, 1 - Math.exp(-5 * dt));
        cur.target.lerp(want.target, 1 - Math.exp(-9 * dt));
        cur.up.lerp(want.up, 1 - Math.exp(-6 * dt)).normalize();
        cur.fov += (want.fov - cur.fov) * (1 - Math.exp(-4 * dt));
      }
      snapNext = false;

      if (rig.blend > 0) mixPose(final, cur, over, rig.blend);
      else copyPose(final, cur);
      cam.position.copy(final.position);
      cam.up.copy(final.up);
      cam.lookAt(final.target);
      if (Math.abs(cam.fov - final.fov) > 0.01) {
        cam.fov = final.fov;
        cam.updateProjectionMatrix();
      }
    },

    /** Take the camera to a pose and hold it there. Resolves on arrival. */
    flyTo({ position, target, up, fov, duration = 2, ease: fn = ease.inOut }) {
      const my = ++flight;
      copyPose(from, final);
      to.position.copy(position);
      to.target.copy(target);
      to.up.copy(up ?? from.up);
      to.fov = fov ?? from.fov;
      const a = copyPose(pose(), from);
      const b = copyPose(pose(), to);
      copyPose(over, a);
      rig.blend = 1;
      const fly = { k: 0 };
      return app.tweens.to(fly, { k: 1 }, { duration, ease: fn, onUpdate: () => my === flight && mixPose(over, a, b, fly.k) });
    },

    /** Hand the camera back to the current mode. */
    release(duration = 1.2) {
      flight++;
      return app.tweens.to(rig, { blend: 0 }, { duration });
    },

    /** A cam_<id> mark as a pose: where it is, and a point `reach` metres along its view. */
    poseOf(node, up, reach = 4) {
      node.updateWorldMatrix(true, false);
      return {
        position: node.getWorldPosition(new Vector3()),
        target: new Vector3(0, 0, -reach).applyMatrix4(node.matrixWorld),
        up,
      };
    },

    /** The directions "forward" and "right" mean for walking, as seen by the camera. */
    moveBasis(outForward, outRight) {
      const up = app.cat.walker.up;
      // The camera swings round when the mode changes; held keys keep their meaning until let go.
      if (held && !app.input.axis.x && !app.input.axis.y) held = null;
      tangentBasis(up, held ?? _v.subVectors(cur.target, cur.position), _right, outForward);
      held?.copy(outForward);
      outRight.crossVectors(outForward, up);
    },

    snap() {
      snapNext = true;
    },
  };

  app.events.on('interior:change', (state) => {
    if (rig.mode === 'follow' || rig.mode === 'interior') rig.setMode(state ? 'interior' : 'follow');
  });

  return rig;
}
