// Which room the cat is in, and the dollhouse cut-away that follows from it
// (docs/CONTRACT.md, "Dollhouse cut-away").
import { Vector3 } from 'three';
import { inherited } from '../core/assets.js';

const STOREY = 3.0;
const _local = new Vector3();
const _p = new Vector3();

/** Is a world point inside a zone's box grown by `margin` metres? */
export function inZone(zone, world, margin = 0) {
  _local.copy(world).applyMatrix4(zone.inverse);
  const e = zone.matrix.elements;
  const sx = Math.hypot(e[0], e[1], e[2]);
  const sy = Math.hypot(e[4], e[5], e[6]);
  const sz = Math.hypot(e[8], e[9], e[10]);
  return Math.abs(_local.x) <= 0.5 + margin / sx && Math.abs(_local.y) <= 0.5 + margin / sy && Math.abs(_local.z) <= 0.5 + margin / sz;
}

export function createBuildings(app) {
  const list = [];
  for (const placement of app.planet.placements.values()) {
    if (placement.owner !== placement || !placement.rooms.length) continue;
    const tagged = [];
    let maxFloor = 0;
    placement.root.traverse((node) => {
      const u = node.userData;
      if (!('floor' in u || 'cut' in u || 'hide_in' in u)) return;
      if (/^(col|zone|pt|light|spawn|cam)_/.test(node.name)) return;
      let mover = null;
      for (let n = node; n && n !== placement.root; n = n.parent) if (n.name === 'lift_cabin') mover = n;
      const floor = inherited(node, 'floor') ?? 0;
      maxFloor = Math.max(maxFloor, floor);
      tagged.push({ node, floor, cut: u.cut, hideIn: u.hide_in ? String(u.hide_in).split(',') : null, mover });
    });
    list.push({ id: placement.id, placement, tagged, maxFloor: Math.max(maxFloor - 1, 0) });
  }

  let forced;

  function locate(world) {
    for (const b of list) {
      _p.copy(world).applyMatrix4(b.placement.inverse);
      const floor = Math.min(Math.max(Math.floor(_p.y / STOREY), 0), b.maxFloor);
      const room = b.placement.rooms.find((r) => inZone(r, world));
      if (room) return { building: b.id, room: room.id, floor };
      // In a doorway between two room zones: stay in the room we were in.
      const cur = buildings.current;
      if (cur?.building === b.id && b.placement.rooms.some((r) => inZone(r, world, 0.45))) return { ...cur, floor };
    }
    return null;
  }

  function apply(state) {
    for (const b of list) {
      const active = state?.building === b.id;
      for (const t of b.tagged) {
        let floor = t.floor;
        if (t.mover) {
          // The lift cabin belongs to whichever floor it is at.
          t.mover.getWorldPosition(_p).applyMatrix4(b.placement.inverse);
          floor = Math.min(Math.max(Math.floor((_p.y + 0.5) / STOREY), 0), b.maxFloor);
        }
        const hidden =
          active &&
          (floor > state.floor ||
            (floor === state.floor && (t.cut === 'ceil' || t.cut === 's' || t.cut === 'e' || !!t.hideIn?.includes(state.room))));
        t.node.visible = !hidden;
      }
    }
  }

  const buildings = {
    list,
    /** @type {{ building: string, room: string, floor: number } | null} */
    current: null,

    /** Which room a world point is in (for interaction points), with a margin for points on a wall. */
    roomAt(world, margin = 0.5) {
      for (const b of list) {
        const room = b.placement.rooms.find((r) => inZone(r, world, margin));
        if (room) return `${b.id}:${room.id}`;
      }
      return null;
    },

    update() {
      const next = forced !== undefined ? forced : locate(app.cat.walker.position);
      const cur = buildings.current;
      const changed = next?.building !== cur?.building || next?.room !== cur?.room || next?.floor !== cur?.floor;
      buildings.current = next;
      if (changed || next) apply(next);
      if (changed) app.events.emit('interior:change', next);
    },

    /** Show a cut-away without the cat being there (intro, lift). Pass undefined to follow the cat again. */
    setForced(state) {
      forced = state;
    },
  };
  return buildings;
}
