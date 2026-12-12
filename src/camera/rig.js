// One camera rig. Each mode computes a wanted pose every frame and the camera eases towards it.
// On top of that sits one override pose with a blend amount: every cinematic is
// "set the pose, tween the amount" (flyTo, then release).
import { PLANET_RADIUS } from '../content/layout.js';
import { Box3, MathUtils, Matrix4, Raycaster, Sphere, Vector3 } from 'three';
import { ease } from '../core/tween.js';
import { fadeVariant } from '../render/toon.js';
import { tangentBasis } from '../world/frame.js';

const INTERIOR_DIR = new Vector3(0.6, 0.68, 0.5).normalize(); // building frame: right, up, front
// Keep the hoist on the far side of the stair and see over balcony railings.
const SITE_DIR = new Vector3(-0.26, 1, 0.61).normalize();
const DECK_DIR = new Vector3(0.29, 1, 0.58).normalize();
// Keep the shop aisle in line with the doorway when the player turns back.
const SHOP_DIR = new Vector3(0.09, 0.85, 1).normalize();
const _axis = new Vector3();
const _right = new Vector3();
const _dir = new Vector3();
const _v = new Vector3();

// The follow camera never stands inside anything drawn.
const MARGIN = 0.2; // kept between the camera and what it would stand in
const MIN_DIST = 0.6; // never closer to the cat than this: lift the view instead
const BOX = 0.12; // half-size of the box round the camera that must be clear too (the near plane)
const SKIP = /^(sign|col|zone|light|glow|spawn|pt|cam)_/;
const CORNERS = [0, 0, 1, 1, 1, -1, -1, 1, -1, -1];
const _ray = new Raycaster();
const _hits = [];
const _o = new Vector3();
const _c = new Vector3();
const _end = new Vector3();
const _side = new Vector3();
const _top = new Vector3();

/** How far the camera may stand from the cat: the nearest hit less the margin, never under `min`. */
export function pullIn(want, nearest, margin = MARGIN, min = MIN_DIST) {
  return Math.max(Math.min(want, nearest - margin), min);
}

/** Seconds to turn the planet round by `angle` radians for the Begin spin: 0.8 s for none, 1.6 s for half the world. */
export const turnTime = (angle) => 0.8 + 0.8 * MathUtils.clamp(Math.abs(angle) / Math.PI, 0, 1);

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
  // Doorway moves follow the cat, even when it keeps running or reverses in the doorway.
  const doorway = pose();
  const offset = new Vector3();
  let crossing = 0;
  const site = app.planet?.get?.('site');
  let snapNext = true;
  let flight = 0; // a newer flyTo or blend cancels the older one's updates
  // Blend back to the mode's pose. A fade still running when a newer flight starts (Esc, then Begin at once) stops writing rig.blend.
  function fadeOut(duration) {
    const my = ++flight;
    const f = { b: rig.blend };
    return app.tweens.to(f, { b: 0 }, { duration, onUpdate: () => my === flight && (rig.blend = f.b) });
  }

  // follow mode: the camera's forward on the ground plane, carried along as "up" changes
  const yaw = new Vector3(0, 1, 0);
  const lastUp = new Vector3(0, 1, 0);
  let pitch = 0.42;
  let dist = 3.6;
  let titleAngle = -0.9;
  let held = null; // "forward" for the keys as it was when the mode last changed, while they stay down
  let lift = 0; // extra pitch while even the closest camera would be inside something
  let blocked = false;
  cam.near = 0.05;
  cam.updateProjectionMatrix();

  // Placements, vehicles and people, each with a bounding sphere in its own frame; gathered once they all exist.
  let occluders = null;
  const near = [];
  const posts = [];
  const start = new Vector3();
  const end = new Vector3();
  const trace = new Vector3();

  // Fade thin posts and soft foliage along the sight line without moving the camera.
  function fadePosts(dt) {
    for (const post of posts) {
      const { placement, boxes } = post;
      let across = false;
      if (rig.mode === 'follow' && placement.root.visible) {
        start.copy(final.target).applyMatrix4(placement.inverse);
        end.copy(final.position).applyMatrix4(placement.inverse);
        trace.subVectors(end, start);
        const distance = trace.length();
        _ray.ray.set(start, trace.normalize());
        for (const bounds of boxes) {
          if (bounds.containsPoint(start) || (_ray.ray.intersectBox(bounds, _c) && start.distanceTo(_c) <= distance)) {
            across = true;
            break;
          }
        }
      }
      const next = across ? Math.max(0.08, post.fade - 12 * dt) : Math.min(1, post.fade + 5 * dt);
      if (next === post.fade) continue;
      post.fade = next;
      if (!post.materials) {
        post.materials = [];
        placement.root.traverse((m) => {
          if (!m.isMesh || !m.material.uniforms?.uFade || SKIP.test(m.name)) return;
          m.material = fadeVariant(m.material);
          post.materials.push(m.material);
        });
      }
      for (const m of post.materials) m.uniforms.uFade.value = next;
    }
  }
  function gather() {
    const list = [];
    const roots = [];
    for (const p of app.planet.placements.values()) {
      if (p.owner !== p) continue;
      const foliage = p.asset === 'bush' || p.asset === 'flowerbed';
      if (foliage || ['pole', 'street_lamp', 'park_lamp', 'gali_lamp', 'villa_bollard', 'clothesline', 'clothesline_b'].includes(p.asset)) {
        const boxes = [];
        for (const col of p.parts.colliders) app.physics.passCamera(col);
        // Walk-through plants have no physics body. Use the visible mesh for their fade.
        for (const part of foliage ? [p.root] : p.parts.colliders) {
          part.traverse((mesh) => {
            if (!mesh.isMesh) return;
            mesh.geometry.computeBoundingBox();
            const local = new Matrix4().multiplyMatrices(p.inverse, mesh.matrixWorld);
            boxes.push(mesh.geometry.boundingBox.clone().applyMatrix4(local).expandByScalar(0.15));
          });
        }
        if (boxes.length) posts.push({ placement: p, boxes, fade: 1 });
      } else roots.push(p.root);
    }
    for (const it of [...(app.traffic?.vehicles ?? []), ...(app.people?.list ?? [])]) roots.push(it.root);
    for (const root of roots) {
      root.updateWorldMatrix(true, true);
      const sphere = new Box3().setFromObject(root).getBoundingSphere(new Sphere());
      list.push({ root, centre: root.worldToLocal(sphere.center), radius: sphere.radius });
    }
    return list;
  }

  // What the camera can see and could stand in: drawn, opaque, not a sign, not rubbed out by the cut-away.
  function castInto(node) {
    if (!node.visible || SKIP.test(node.name)) return;
    if (node.isMesh) {
      const m = node.material;
      if (m && !m.transparent && (m.uniforms?.uFade?.value ?? 1) >= 1) node.raycast(_ray, _hits);
    }
    for (const child of node.children) castInto(child);
  }

  /** Distance from `target` towards `position` to the first thing in the way (Infinity if none). */
  function clearance(target, position, up) {
    _o.subVectors(position, target);
    const len = _o.length();
    if (len < 1e-3) return Infinity;
    _o.divideScalar(len);
    let nearest = Infinity;
    occluders ??= gather();
    near.length = 0;
    for (const oc of occluders) {
      if (!oc.root.visible) continue;
      _c.copy(oc.centre).applyMatrix4(oc.root.matrixWorld);
      if (_c.distanceTo(target) < oc.radius + len + BOX + MARGIN) near.push(oc.root);
    }


    _side.crossVectors(_o, up).normalize();
    _top.crossVectors(_side, _o);
    // the line of sight, then the four corners of a small box round the camera
    for (let i = 0; i < CORNERS.length; i += 2) {
      _end.copy(position).addScaledVector(_side, CORNERS[i] * BOX).addScaledVector(_top, CORNERS[i + 1] * BOX).sub(target);
      const reach = _end.length();
      _end.divideScalar(reach);
      const depth = app.physics.cameraDistance(target, _end, reach + MARGIN);
      nearest = Math.min(nearest, depth * len / reach);
      // Only the centre needs a triangle test for visual overhangs. Rapier covers the near plane.
      if (i === 0) {
        _ray.set(target, _end);
        _ray.far = Math.min(reach + MARGIN, nearest);
        _hits.length = 0;
        for (const root of near) castInto(root);
        for (const h of _hits) nearest = Math.min(nearest, h.distance);
      }
    }
    _hits.length = 0;
    return nearest;
  }

  /** Bring the follow camera in front of whatever it would be inside: at once, never eased. */
  function keepClear() {
    const len = cur.position.distanceTo(want.target);
    const nearest = clearance(want.target, cur.position, want.up);
    blocked = nearest - MARGIN < MIN_DIST;
    const safe = pullIn(len, nearest);
    if (safe < len) cur.position.sub(want.target).multiplyScalar(safe / len).add(want.target);
  }

  function wantFollow(dt) {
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
    // still inside something at the closest: look down from higher up until it is clear (keepClear does the rest)
    lift = blocked ? Math.min(lift + dt * 1.2, 1.4 - pitch) : lift * Math.exp(-1.5 * dt);
    const p = pitch + lift;
    _dir.copy(yaw).multiplyScalar(-Math.cos(p)).addScaledVector(up, Math.sin(p));
    want.position.copy(want.target).addScaledVector(_dir, dist);
    want.up.copy(up);
    want.fov = 46;
  }

  function hoistAmount() {
    if (!site?.parts?.byName.lift_cabin) return 0;
    if (app.flow?.lifts?.get('site')?.carrying) return 1;
    const p = _v.copy(app.cat.walker.position).applyMatrix4(site.inverse);
    if (p.y < 0 || p.y > 8.6) return 0;
    // Include all four corners, the threshold, and the full reach of each call point.
    const cabin = site.parts.byName.lift_cabin.position;
    return 1 - MathUtils.smoothstep(Math.hypot(p.x - cabin.x, p.z - cabin.z), 1.2, 2.55);
  }

  function wantInterior(b) {
    const room = app.buildings.current.room;
    want.target.copy(app.cat.walker.position).addScaledVector(b.up, room === 'shop' ? 0.68 : 0.3);
    const direction = b.id === 'site' ? SITE_DIR : room === 'v_deck' ? DECK_DIR : room === 'shop' ? SHOP_DIR : INTERIOR_DIR;
    _dir.copy(direction).transformDirection(b.root.matrixWorld);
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
      crossing = 0;
      if (mode !== rig.mode && !held && (app.input.axis.x || app.input.axis.y)) {
        const forward = new Vector3();
        rig.moveBasis(forward, _right);
        held = forward;
      }
      if (mode === 'follow' && rig.mode !== 'follow') {
        // Keep the side of the doorway we can see from. Turning behind the cat would put the lens inside the house.
        const up = app.cat.walker.up;
        tangentBasis(up, rig.mode === 'title' ? app.cat.walker.heading : _v.subVectors(final.target, final.position), _right, yaw);
        lastUp.copy(up);
      }
      rig.mode = mode;
      if (snap) snapNext = true;
      if (blend > 0) {
        copyPose(over, final);
        rig.blend = 1;
        snapNext = true;
        fadeOut(blend);
      }
    },

    update(dt) {
      const proximity = rig.mode === 'follow' || rig.mode === 'interior' ? hoistAmount() : 0;
      const atLift = proximity === 1;
      if (site?.parts) {
        const { hoist_roof, hoist_boom } = site.parts.byName;
        if (hoist_roof) hoist_roof.visible = proximity < 0.5;
        if (hoist_boom) hoist_boom.visible = proximity < 0.5;
      }
      if (atLift) wantInterior(site);
      else if (rig.mode === 'follow') wantFollow(dt);
      else if (rig.mode === 'interior' && app.buildings.current) wantInterior(app.planet.get(app.buildings.current.building));
      else if (rig.mode === 'title') wantTitle(dt);

      // Use the exact slab pose through the gate and ride, even between room volumes.
      if (snapNext || atLift) copyPose(cur, want);
      else {
        // Match vertical cabin travel exactly. Ease only the framing as the gate closes.
        if (rig.mode === 'interior' && app.flow?.state === 'lift') {
          cur.position.addScaledVector(want.up, _v.subVectors(want.position, cur.position).dot(want.up));
          cur.target.addScaledVector(want.up, _v.subVectors(want.target, cur.target).dot(want.up));
        }
        cur.position.lerp(want.position, 1 - Math.exp(-5 * dt));
        cur.target.lerp(want.target, 1 - Math.exp(-9 * dt));
        cur.up.lerp(want.up, 1 - Math.exp(-6 * dt)).normalize();
        cur.fov += (want.fov - cur.fov) * (1 - Math.exp(-4 * dt));
      }
      snapNext = false;
      if (rig.mode === 'follow' && !atLift) keepClear();
      else blocked = false;

      if (atLift) crossing = 0;
      if (rig.blend > 0 && !atLift) mixPose(final, cur, over, rig.blend);
      else copyPose(final, cur);
      if (crossing > 0) {
        crossing = Math.max(0, crossing - dt / 0.62);
        const k = crossing * crossing * (3 - 2 * crossing);
        offset.subVectors(final.position, final.target);
        const radius = MathUtils.lerp(offset.length(), doorway.position.length(), k);
        // Both endpoints are above the cat. Orbit over it instead of cutting through its head.
        offset.normalize().lerp(_dir.copy(doorway.position).normalize(), k).setLength(radius);
        final.up.lerp(doorway.up, k).normalize();
        final.target.lerp(_v.copy(app.cat.walker.position).add(doorway.target), k);
        final.position.copy(final.target).add(offset);
        final.fov = MathUtils.lerp(final.fov, doorway.fov, k);
      }
      fadePosts(dt);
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
      crossing = 0;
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
      return fadeOut(duration);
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
      tangentBasis(up, held ?? _v.subVectors(final.target, final.position), _right, outForward);
      held?.copy(outForward);
      outRight.crossVectors(outForward, up);
    },

    snap() {
      crossing = 0;
      snapNext = true;
    },
  };

  app.events.on('interior:change', (state) => {
    const mode = state ? 'interior' : 'follow';
    if (rig.mode === mode || !['follow', 'interior'].includes(rig.mode)) return;
    const animate = !snapNext && !rig.blend;
    if (animate) {
      copyPose(doorway, final);
      doorway.position.sub(final.target);
      doorway.target.sub(app.cat.walker.position);
    }
    rig.setMode(mode, { snap: true });
    if (animate) crossing = 1;
  });

  return rig;
}
