// The cat's physics: a kinematic ball driven by Rapier's character controller, with "up"
// taken from the gravity field every step. Call update() once per fixed step, BEFORE
// world.step(), and keep world.timestep equal to the dt you pass in.
// Full notes and the list of Rapier quirks: docs/research/physics-proto.md
import { Quaternion, Vector3 } from 'three';
import { tangentBasis } from '../world/frame.js';

/**
 * @typedef {object} WalkerParams
 * @property {number} walkSpeed       m/s
 * @property {number} runSpeed        m/s
 * @property {number} accel           m/s^2 towards the wanted velocity while input is held
 * @property {number} decel           m/s^2 towards rest when input is released
 * @property {number} airControl      0..1 fraction of accel/decel available in the air
 * @property {number} gravity         m/s^2 along -up (the walker only; props use applyFieldGravity)
 * @property {number} jumpHeight      apex of a jump above the take-off height, metres
 * @property {number} maxFallSpeed    m/s
 * @property {number} coyoteTime      s after leaving the ground during which a jump still works
 * @property {number} jumpBufferTime  s a jump press is remembered before landing
 * @property {number} turnRate        rad/s the heading turns towards the input direction
 * @property {number} offset          gap the controller keeps to every obstacle, metres
 * @property {number} autostepHeight  highest ledge climbed without jumping, metres
 * @property {number} autostepMinWidth free depth needed on top of that ledge, metres
 * @property {number} snapDistance    drop the walker follows down without becoming airborne, metres
 * @property {number} maxSlopeDeg     steepest slope that counts as ground
 * @property {number} mass            kg, only used to push dynamic bodies
 */

/** @type {WalkerParams} */
export const WALKER_DEFAULTS = Object.freeze({
  walkSpeed: 2.2,
  runSpeed: 4.0,
  accel: 26,
  decel: 34,
  airControl: 0.4,
  gravity: 20,
  jumpHeight: 1.15,
  maxFallSpeed: 20,
  coyoteTime: 0.1,
  jumpBufferTime: 0.1,
  turnRate: 14,
  offset: 0.01,
  autostepHeight: 0.22,
  autostepMinWidth: 0.12,
  snapDistance: 0.2,
  maxSlopeDeg: 50,
  mass: 4,
});

/** The cat cannot shove anything this heavy (kg) or heavier: a dustbin, a parked scooter. */
export const PUSH_LIMIT = 25;

/**
 * The impulse (N s) the cat gives a body it walks into at `closing` m/s: a soft collision of the two masses,
 * which is Rapier's own rule for a character, except that nothing of PUSH_LIMIT or more gets any push at all.
 */
export function pushImpulse(bodyMass, catMass, closing) {
  if (bodyMass >= PUSH_LIMIT || closing <= 0) return 0;
  return (closing * bodyMass * catMass) / (bodyMass + catMass);
}

const DEG = Math.PI / 180;
const NORTH = new Vector3(0, 1, 0);
const _arc = new Quaternion();
const _prevUp = new Vector3();
const _want = new Vector3();
const _delta = new Vector3();
const _move = new Vector3();
const _right = new Vector3();
const _probeRot = { x: 0, y: 0, z: 0, w: 1 };
const _moved = new Vector3();
const _from = new Vector3();
const _dir = new Vector3();
const _last = new Vector3();
const _push = new Vector3();
const _at = new Vector3();
const _vel = { x: 0, y: 0, z: 0 };

/**
 * @param {typeof import('@dimforge/rapier3d-compat')} RAPIER
 * @param {import('@dimforge/rapier3d-compat').World} world
 * @param {{
 *   field: import('../world/gravity.js').GravityField,
 *   position: { x: number, y: number, z: number },
 *   radius?: number,
 *   params?: Partial<WalkerParams>,
 * }} options  position is the centre of the ball
 */
export function createWalker(RAPIER, world, { field, position, radius = 0.16, params = {} }) {
  /** @type {WalkerParams} */
  const p = { ...WALKER_DEFAULTS, ...params };

  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(position.x, position.y, position.z),
  );
  // A ball needs no orientation, so nothing has to rotate when "up" changes.
  const collider = world.createCollider(RAPIER.ColliderDesc.ball(radius), body);
  const controller = world.createCharacterController(p.offset);
  controller.enableAutostep(p.autostepHeight, p.autostepMinWidth, false);
  controller.enableSnapToGround(p.snapDistance);
  controller.setMaxSlopeClimbAngle(p.maxSlopeDeg * DEG);
  controller.setMinSlopeSlideAngle(p.maxSlopeDeg * DEG);
  // Rapier's own pushing is off: it shoves a 45 kg bin as readily as an orange. See push().

  // Half-size probe: a full-size ball also hits walls and step faces beside the cat.
  const probeShape = new RAPIER.Ball(radius * 0.5);
  const ballShape = new RAPIER.Ball(radius);
  const minGroundDot = Math.cos(p.maxSlopeDeg * DEG);
  const hitInfo = new RAPIER.CharacterCollision();

  const horizontal = new Vector3(); // commanded tangent velocity
  let vertical = 0; // speed along up
  let coyote = 0;
  let jumpBuffer = 0;
  let enabled = true;
  let lastWanted = 0; // tangent distance asked for in the previous step

  const walker = {
    body,
    collider,
    controller,
    params: p,
    radius,
    position: new Vector3(position.x, position.y, position.z),
    up: new Vector3(),
    /** What actually happened last step: tangent displacement / dt, plus the speed along up. */
    velocity: new Vector3(),
    /** Unit tangent vector the cat faces. Starts facing north (towards +Y). */
    heading: new Vector3(),
    grounded: false,
    /** True for the single step in which the walker touches down. */
    justLanded: false,
    get enabled() {
      return enabled;
    },

    /**
     * @param {number} dt  must equal world.timestep
     * @param {Vector3} moveDir  world space, length 0..1, need not be tangent
     * @param {{ jump?: boolean, run?: boolean }} [input]  jump = pressed this step (an edge, not held)
     */
    update(dt, moveDir, { jump = false, run = false } = {}) {
      walker.justLanded = false;
      if (!enabled) {
        walker.velocity.set(0, 0, 0);
        return;
      }
      const t = body.translation();
      walker.position.set(t.x, t.y, t.z);
      refreshUp();
      const up = walker.up;

      // Input: direction projected on the tangent plane, length kept.
      const amount = Math.min(moveDir.length(), 1);
      _want.copy(moveDir).addScaledVector(up, -moveDir.dot(up));
      const hasInput = amount > 1e-3 && _want.lengthSq() > 1e-10;
      if (hasInput) _want.normalize();
      else _want.set(0, 0, 0);

      if (hasInput) {
        const angle = Math.atan2(_right.crossVectors(walker.heading, _want).dot(up), walker.heading.dot(_want));
        const step = Math.min(Math.abs(angle), p.turnRate * dt) * Math.sign(angle);
        walker.heading.applyAxisAngle(up, step);
      }

      const rate = (hasInput ? p.accel : p.decel) * (walker.grounded ? 1 : p.airControl) * dt;
      _delta.copy(_want).multiplyScalar(amount * (run ? p.runSpeed : p.walkSpeed)).sub(horizontal);
      const need = _delta.length();
      if (need > rate) _delta.multiplyScalar(rate / need);
      horizontal.add(_delta);

      coyote = walker.grounded ? p.coyoteTime : coyote - dt;
      jumpBuffer = jump ? p.jumpBufferTime : jumpBuffer - dt;
      const wasGrounded = walker.grounded;
      if (walker.grounded && vertical < 0) vertical = 0;
      if (jumpBuffer > 0 && coyote > 0) {
        vertical = Math.sqrt(2 * p.gravity * p.jumpHeight);
        jumpBuffer = 0;
        coyote = 0;
      }
      // Trapezoid step, so the apex is exactly jumpHeight at any dt.
      // Grounded: no push into the floor. A move that starts in contact and points down stalls
      // Rapier's slide for a step (about 1 step in 20 on the sphere); snap-to-ground holds us down.
      const standing = walker.grounded && vertical === 0;
      const rise = standing ? 0 : vertical * dt - 0.5 * p.gravity * dt * dt;
      if (!standing) vertical = Math.max(vertical - p.gravity * dt, -p.maxFallSpeed);

      _move.copy(horizontal).multiplyScalar(dt).addScaledVector(up, rise);
      controller.setUp(up);
      controller.computeColliderMovement(collider, _move, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS);
      push(t, dt);
      const moved = _moved.copy(controller.computedMovement());
      // Rapier's autostep misses some ledges hit head-on: computedMovement() then says we moved,
      // but the next step's push-out puts us back. So judge by real progress since the last step
      // and, when stuck, step up by hand: up, forward, down. docs/research/physics-proto.md
      const wanted = horizontal.length() * dt;
      const progress = (t.x - _last.x) * horizontal.x + (t.y - _last.y) * horizontal.y + (t.z - _last.z) * horizontal.z;
      if (standing && wanted > 1e-4 && lastWanted > 1e-4 && progress < 0.5 * lastWanted * horizontal.length()) {
        stepUp(t, wanted, moved);
      }
      _last.set(t.x, t.y, t.z);
      lastWanted = wanted;
      const movedUp = moved.x * up.x + moved.y * up.y + moved.z * up.z;
      walker.position.set(t.x + moved.x, t.y + moved.y, t.z + moved.z);
      body.setNextKinematicTranslation(walker.position);

      walker.grounded = vertical <= 0 && controller.computedGrounded() && standsOnGround();
      if (walker.grounded) vertical = 0;
      else if (rise > 0 && movedUp < rise * 0.5) vertical = Math.min(vertical, 0); // bumped a ceiling
      walker.justLanded = walker.grounded && !wasGrounded;

      walker.velocity.set(moved.x, moved.y, moved.z).addScaledVector(up, -movedUp).divideScalar(dt);
      walker.velocity.addScaledVector(up, vertical);
    },

    /** Move the ball's centre somewhere at once. Stops all motion; grounded is left as it was. */
    teleport(target) {
      walker.position.set(target.x, target.y, target.z);
      body.setTranslation(walker.position, true);
      horizontal.set(0, 0, 0);
      vertical = 0;
      coyote = 0;
      jumpBuffer = 0;
      walker.velocity.set(0, 0, 0);
      walker.justLanded = false;
      refreshUp();
    },

    /** Carry the walker along with what it stands on (a moving car's roof). Its own motion is kept. */
    shift(delta) {
      walker.position.add(delta);
      body.setTranslation(walker.position, true);
      refreshUp();
    },

    /**
     * Disabled = update() does nothing (input locked, no gravity, no collision response).
     * The collider stays in the world. Move a disabled walker with teleport(): that is how
     * the lift carries the cat.
     */
    setEnabled(value) {
      enabled = value;
      horizontal.set(0, 0, 0);
      vertical = 0;
    },

    dispose() {
      world.removeCharacterController(controller);
      world.removeRigidBody(body);
    },
  };

  // Shove what the move ran into. For each thing hit, the part of the move it stopped is the speed to hand over.
  function push(t, dt) {
    for (let i = 0; i < controller.numComputedCollisions(); i++) {
      const hit = controller.computedCollision(i, hitInfo);
      const other = hit.collider?.parent();
      if (!other?.isDynamic()) continue;
      const n = hit.normal1;
      const left = hit.translationDeltaRemaining;
      _push.set(n.x, n.y, n.z).multiplyScalar((left.x * n.x + left.y * n.y + left.z * n.z) / dt);
      const speed = _push.length();
      if (speed < 1e-6) continue;
      _push.divideScalar(speed); // unit, from the cat into the thing
      const done = hit.translationDeltaApplied;
      _at.set(t.x + done.x, t.y + done.y, t.z + done.z).addScaledVector(_push, radius);
      const v = other.velocityAtPoint(_at, _vel);
      const impulse = pushImpulse(other.mass(), p.mass, speed - (v.x * _push.x + v.y * _push.y + v.z * _push.z));
      if (impulse > 0) other.applyImpulseAtPoint(_push.multiplyScalar(impulse), _at, true);
    }
  }

  // Re-read "up" at the current position and carry heading and velocity along with it.
  function refreshUp() {
    _prevUp.copy(walker.up);
    field.upAt(walker.position, walker.up);
    _arc.setFromUnitVectors(_prevUp, walker.up);
    horizontal.applyQuaternion(_arc).addScaledVector(walker.up, -horizontal.dot(walker.up));
    walker.heading.applyQuaternion(_arc);
    tangentBasis(walker.up, walker.heading, _right, walker.heading);
  }

  // Sweep the full ball. gap = distance at which it stops; a shape already closer than gap is
  // reported as a hit at 0, so sweeps that start in contact must use gap 0.
  function sweep(from, dir, max, gap) {
    // Dynamic props are ignored, like enableAutostep(..., false): the cat pushes them, never climbs them.
    return world.castShape(from, _probeRot, dir, ballShape, gap, max, false,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, collider);
  }

  // Manual autostep. On success writes the displacement into `moved`.
  function stepUp(t, wanted, moved) {
    const up = walker.up;
    _from.set(t.x, t.y, t.z);
    let hit = sweep(_from, up, p.autostepHeight, 0);
    const lift = hit ? hit.time_of_impact - p.offset : p.autostepHeight;
    if (lift < 0.05) return;
    _from.addScaledVector(up, lift);
    _dir.copy(horizontal).normalize();
    hit = sweep(_from, _dir, Math.max(wanted, p.autostepMinWidth), p.offset);
    if (hit && hit.time_of_impact < p.autostepMinWidth) return;
    // Advance at least the min width: a shorter hop leaves the ball on the corner and it rolls back.
    _from.addScaledVector(_dir, Math.max(wanted, p.autostepMinWidth));
    hit = sweep(_from, _dir.copy(up).negate(), lift, p.offset);
    if (!hit || lift - hit.time_of_impact < 0.01) return; // nothing to stand on, or no real rise
    const n = hit.normal1;
    if (n.x * up.x + n.y * up.y + n.z * up.z < minGroundDot) return;
    _from.addScaledVector(_dir, hit.time_of_impact);
    moved.set(_from.x - t.x, _from.y - t.y, _from.z - t.z);
  }

  // computedGrounded() is true for ANY touching surface whose normal leans up by 0.06 degrees,
  // which on a sphere includes the side of every box. So confirm with one short cast down.
  function standsOnGround() {
    const hit = world.castShape(
      walker.position,
      _probeRot,
      _delta.copy(walker.up).negate(),
      probeShape,
      0,
      radius * 0.5 + p.offset * 3,
      true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined,
      collider,
    );
    if (!hit) return false;
    const n = hit.normal1;
    return n.x * walker.up.x + n.y * walker.up.y + n.z * walker.up.z >= minGroundDot;
  }

  field.upAt(walker.position, walker.up);
  tangentBasis(walker.up, NORTH, _right, walker.heading);
  return walker;
}
