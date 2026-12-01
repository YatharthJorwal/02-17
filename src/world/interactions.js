// Interaction points: the nearest one in the cat's room gets focus; "interact" activates it.
import { Vector3 } from 'three';

const _p = new Vector3();

export function createInteractions(app) {
  const points = [];
  for (const placement of app.planet.placements.values()) {
    for (const pt of placement.parts.points) {
      const world = pt.node.getWorldPosition(new Vector3());
      points.push({ ...pt, placement: placement.id, world, room: app.buildings.roomAt(world) });
    }
  }

  const handlers = new Map();
  let enabled = true;

  const interactions = {
    points,
    focused: null,

    update() {
      const cat = app.cat.walker.position;
      const cur = app.buildings.current;
      const room = cur ? `${cur.building}:${cur.room}` : null;
      let best = null;
      let bestDist = Infinity;
      if (enabled) {
        for (const pt of points) {
          if (pt.room !== room) continue;
          const d = _p.copy(pt.world).sub(cat).length();
          // Open inside the radius, stay open a little beyond it: no flicker at the edge.
          const reach = pt === interactions.focused ? pt.radius * 1.25 : pt.radius;
          if (d < reach && d < bestDist) {
            best = pt;
            bestDist = d;
          }
        }
      }
      if (best !== interactions.focused) {
        if (interactions.focused) app.events.emit('point:blur', interactions.focused);
        interactions.focused = best;
        if (best) app.events.emit('point:focus', best);
      }
      if (best && app.input.pressed('interact')) {
        app.events.emit('point:activate', best);
        handlers.get(best.kind)?.(best);
      }
    },

    /** One handler per point kind (card, thought, look, lift). */
    on(kind, handler) {
      handlers.set(kind, handler);
    },
    setEnabled(value) {
      enabled = value;
    },
  };
  return interactions;
}
