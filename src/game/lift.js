// The lift in his building: two stops, a collapsible gate on each floor.
// It is always on the cat's floor, because there is only one cat.
// The ride locks the walker and carries it with the cabin (proven in tests/lift.test.js).
import { Vector3 } from 'three';
import { ease } from '../core/tween.js';

const STOPS = [0.1, 3.1]; // cabin floor height at each stop, building frame
const RIDE = 3.2; // seconds
const _cabin = new Vector3();

export function createLift(app) {
  const home = app.planet.get('home');
  const cabin = home?.parts.byName.lift_cabin;
  const gates = [0, 1].map((i) => home?.parts.byName[`lift_gate_${i}`]);
  if (!cabin || !gates[0] || !gates[1]) return { ride: async () => {}, reset() {}, fixedUpdate() {}, floor: 1 };

  const gateState = gates.map((node) => ({
    node,
    rest: node.position.z,
    width: 1.2,
    collider: app.physics.collider(node.children.find((child) => child.name.startsWith('col_'))),
    open: 0,
  }));
  let moving = null;
  let busy = false;

  // open 0..1: the grille folds up towards its north end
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

  const lift = {
    floor: 1,

    reset() {
      moving = null;
      busy = false;
      lift.floor = 1;
      cabin.position.y = STOPS[1];
      setGate(1, 1);
      setGate(0, 0);
    },

    /** Ride to the other floor with the cat inside. Resolves when the gate at the other end is open. */
    async ride() {
      if (busy) return;
      busy = true;
      const { walker } = app.cat;
      const from = lift.floor;
      const to = 1 - from;
      await slideGate(from, 0);
      if (!busy) return; // reset() happened meanwhile
      app.audio?.play('lift');
      walker.setEnabled(false);
      cabin.getWorldPosition(_cabin);
      await new Promise((done) => {
        moving = { from: STOPS[from], to: STOPS[to], t: 0, offset: walker.position.clone().sub(_cabin), done };
      });
      if (!busy) return;
      walker.setEnabled(true);
      lift.floor = to;
      app.audio?.play('ding');
      await slideGate(to, 1);
      busy = false;
    },

    /** After cat.fixedUpdate, before physics.step. */
    fixedUpdate(dt) {
      if (!moving) return;
      moving.t += dt;
      const k = Math.min(moving.t / RIDE, 1);
      cabin.position.y = moving.from + (moving.to - moving.from) * ease.inOut(k);
      cabin.updateWorldMatrix(true, true);
      app.cat.walker.teleport(cabin.getWorldPosition(_cabin).add(moving.offset));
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
