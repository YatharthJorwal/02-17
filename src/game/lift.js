// A lift in any building (docs/progress/_wave3.md, "Lifts"): a cabin with a stop per floor
// and a collapsible gate at each stop. The ride locks the walker and carries it with the
// cabin (proven in tests/lift.test.js); a call brings the empty cabin to where the cat is.
import { MathUtils, Vector3 } from 'three';
import { ease } from '../core/tween.js';

const HOME_STOPS = [0.1, 3.1]; // his building carries no `stops`
const RIDE = 3.2; // seconds per storey
const STOREY = 3.0;
const INSIDE = 0.4; // how far off the cabin's centre the cat rides: the cages are 1.3 to 1.4 wide inside, the cat about 0.5
const _cabin = new Vector3();

/** `"0.10,3.10,6.10"` -> [0.1, 3.1, 6.1]; anything unreadable -> his building's two stops. */
export function parseStops(extra) {
  const stops = extra == null ? [] : String(extra).split(',').map(Number);
  return stops.length > 1 && stops.every(Number.isFinite) ? stops : HOME_STOPS;
}

/** Where a ride from `floor` goes: on in direction `dir` (+1 up, -1 down), turning round at the ends. */
export function nextStop(floor, dir, count) {
  if (floor + dir < 0 || floor + dir >= count) dir = -dir;
  return { to: floor + dir, dir };
}

/** The stop a lift point stands at: its id ends in the stop's number (`lift_1`, `hoist_2`). */
export const stopOfPoint = (id) => Number(/(\d+)$/.exec(id)?.[1] ?? 0);

const STUB = { floor: 0, busy: false, label: () => 'Lift', use: async () => {}, reset() {}, fixedUpdate() {} };

export function createLift(app, placementId = 'home') {
  const byName = app.planet.get(placementId)?.parts.byName;
  const cabin = byName?.lift_cabin;
  if (!cabin) return STUB;
  const stops = parseStops(cabin.userData.stops);
  const gates = stops.map((_, i) => byName[`lift_gate_${i}`]);
  if (gates.some((g) => !g)) return STUB;

  const top = cabin.position.y; // modelled at the top stop
  const heightOf = (i) => top + stops[i] - stops[stops.length - 1];
  // His building's cabin waits upstairs, where the cat wakes; any other lift (the site's hoist) waits on the ground.
  const rest = cabin.userData.stops == null ? stops.length - 1 : 0;
  const gateState = gates.map((node) => ({
    node,
    rest: node.position.z,
    width: Number(node.userData.width) || 1.2,
    collider: app.physics.collider(node.children.find((child) => child.name.startsWith('col_'))),
    open: 0,
  }));
  let moving = null;
  let dir = rest ? -1 : 1;

  // open 0..1: the grille folds up towards its +Y (Blender) end
  function setGate(i, open) {
    const g = gateState[i];
    g.open = open;
    const k = 1 - 0.84 * open;
    g.node.scale.z = k;
    g.node.position.z = g.rest - ((1 - k) * g.width) / 2;
    g.collider?.setEnabled(open < 0.5);
  }

  function slideGate(i, open) {
    app.audio?.play('gate');
    const g = gateState[i];
    const state = { v: g.open };
    return app.tweens.to(state, { v: open }, { duration: 0.55, onUpdate: () => setGate(i, state.v) }).then(() => setGate(i, open));
  }

  /** Close the gate here, move the cabin (with the cat if `carry`), open the gate there. */
  async function travel(to, carry) {
    lift.busy = true;
    const my = lift.trip;
    const from = lift.floor;
    const { walker } = app.cat;
    let offset = null; // the cat's place in the cabin, in the building's frame
    if (carry) {
      // The point reaches past the cage (E works from the slab's lip): step the cat inside before the gate shuts.
      walker.setEnabled(false);
      lift.carrying = true;
      cabin.updateWorldMatrix(true, false);
      offset = cabin.parent.worldToLocal(walker.position.clone()).sub(cabin.position);
      offset.x = MathUtils.clamp(offset.x, -INSIDE, INSIDE);
      offset.z = MathUtils.clamp(offset.z, -INSIDE, INSIDE);
      walker.teleport(cabin.parent.localToWorld(_cabin.copy(cabin.position).add(offset)));
    }
    await slideGate(from, 0);
    if (my !== lift.trip) return; // reset() happened meanwhile
    app.audio?.play(carry ? 'lift' : 'hoist');
    const a = heightOf(from);
    const b = heightOf(to);
    await new Promise((done) => {
      moving = { from: a, to: b, t: 0, time: (RIDE * Math.abs(b - a)) / STOREY, offset, done };
    });
    if (my !== lift.trip) return;
    if (carry) walker.setEnabled(true);
    lift.carrying = false;
    lift.floor = to;
    app.audio?.play('ding');
    await slideGate(to, 1);
    if (my === lift.trip) lift.busy = false;
  }

  const lift = {
    floor: rest,
    busy: false,
    carrying: false, // the walker is locked to the cabin
    trip: 0,

    /** What a lift point at stop `at` would do now. */
    label(at) {
      if (at !== lift.floor) return 'Call the lift';
      return nextStop(lift.floor, dir, stops.length).to > lift.floor ? 'Go up' : 'Go down';
    },

    /** The cat pressed the point at stop `at`: call the cabin there, or ride on with the cat inside. */
    async use(at) {
      if (lift.busy || at < 0 || at >= stops.length) return;
      if (at !== lift.floor) return travel(at, false);
      const next = nextStop(lift.floor, dir, stops.length);
      dir = next.dir;
      return travel(next.to, true);
    },

    reset() {
      lift.trip++;
      if (lift.carrying) app.cat.walker.setEnabled(true);
      lift.carrying = false;
      moving = null;
      lift.busy = false;
      lift.floor = rest;
      dir = rest ? -1 : 1;
      cabin.position.y = heightOf(rest);
      gateState.forEach((_, i) => setGate(i, i === lift.floor ? 1 : 0));
    },

    /** After cat.fixedUpdate, before physics.step. */
    fixedUpdate(dt) {
      if (!moving) return;
      moving.t += dt;
      const k = moving.time > 0 ? Math.min(moving.t / moving.time, 1) : 1;
      cabin.position.y = moving.from + (moving.to - moving.from) * ease.inOut(k);
      cabin.updateWorldMatrix(true, true);
      if (moving.offset) app.cat.walker.teleport(cabin.parent.localToWorld(_cabin.copy(cabin.position).add(moving.offset)));
      if (k >= 1) {
        const { done } = moving;
        moving = null;
        done();
      }
    },
  };

  lift.reset();
  return lift;
}
