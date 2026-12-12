// Interaction points: the nearest one in the cat's room gets focus; "interact" activates it.
import { Vector3 } from 'three';
import { DETAILS } from '../content/details.js';

const _p = new Vector3();

export function createInteractions(app) {
  const points = [];
  for (const placement of app.planet.placements.values()) {
    for (const pt of placement.parts.points) {
      const world = pt.node.getWorldPosition(new Vector3());
      // what a point does is content: details.js decides, the model's own kind is the fallback
      points.push({ ...pt, kind: DETAILS[pt.id]?.kind ?? pt.kind, radius: DETAILS[pt.id]?.radius ?? pt.radius, placement: placement.id, world, room: app.buildings.roomAt(world) });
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
          // A lift point that stands outside every room (the site's hoist hangs off the slab edge) is reached from inside its own building.
          if (!pt.carried && pt.room !== room && !(pt.kind === 'lift' && pt.room === null && pt.placement === cur?.building)) continue;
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

    /** One handler per point kind (docs/CONTRACT.md section 8.3). */
    on(kind, handler) {
      handlers.set(kind, handler);
    },
    setEnabled(value) {
      enabled = value;
    },
  };
  return interactions;
}
