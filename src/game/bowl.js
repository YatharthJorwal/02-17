// The cat's bowl in his room: three mouthfuls and it is empty; then the bag is tipped over it.
// The bag never runs out. The bowl does.
import { ease } from '../core/tween.js';

const BITES = 3;
const TIP = 0.95; // radians: how far the bag leans over the bowl

export function createBowl(app) {
  const byName = app.planet.get('room')?.parts.byName ?? {};
  const food = byName.bowl_food;
  const bag = byName.bag_food;
  const upright = bag?.rotation.z ?? 0;
  let left = BITES;
  let busy = false;

  // k 1 = heaped, 0 = licked clean: the mound sinks and narrows
  function show(k) {
    if (!food) return;
    food.visible = k > 0.03;
    food.scale.set(0.6 + 0.4 * k, Math.max(k, 0.03), 0.6 + 0.4 * k);
  }

  const bowl = {
    get empty() {
      return left === 0;
    },
    get busy() {
      return busy;
    },

    reset() {
      left = BITES;
      busy = false;
      show(1);
      if (bag) bag.rotation.z = upright;
    },

    /** One mouthful, head down in the bowl at `where`. */
    async eat(where) {
      if (busy || !left) return;
      busy = true;
      app.cat.lookAt(where);
      const state = { k: left / BITES };
      left--;
      app.audio?.play('crunch');
      await app.tweens.to(state, { k: left / BITES }, { duration: 0.75, onUpdate: () => show(state.k) });
      show(left / BITES);
      app.cat.lookAt(null);
      busy = false;
    },

    /** Tip the bag, fill the bowl, stand the bag up again. */
    async pour() {
      if (busy) return;
      busy = true;
      const state = { a: 0, k: left / BITES };
      const lean = () => bag && (bag.rotation.z = upright + TIP * state.a);
      await app.tweens.to(state, { a: 1 }, { duration: 0.45, ease: ease.out, onUpdate: lean });
      app.audio?.play('pour');
      await app.tweens.to(state, { k: 1 }, { duration: 0.9, ease: ease.linear, onUpdate: () => show(state.k) });
      left = BITES;
      show(1);
      await app.tweens.to(state, { a: 0 }, { duration: 0.5, ease: ease.outBack, onUpdate: lean });
      if (bag) bag.rotation.z = upright;
      busy = false;
    },
  };
  return bowl;
}
