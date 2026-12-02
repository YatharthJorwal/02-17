// Which room the cat is in, and the dollhouse cut-away that follows from it
// (docs/CONTRACT.md, "Dollhouse cut-away").
import { Vector3 } from 'three';
import { inherited } from '../core/assets.js';
import { fadeVariant } from '../render/toon.js';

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

/** The storey a floor height (building frame) belongs to: a slab top just under a storey line counts as that storey. */
export const storeyOf = (y) => Math.max(Math.floor((y + 0.5) / STOREY), 0);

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
      tagged.push({ node, floor, cut: u.cut, hideIn: u.hide_in ? String(u.hide_in).split(',') : null, mover, fade: 1, goal: 1, shown: 1, meshes: null });
    });
    // the top tagged floor is usually the roof; a room zone standing on a higher slab (a roof deck) is a floor too
    let roomFloor = 0;
    for (const r of placement.rooms) {
      _p.set(0, -0.5, 0).applyMatrix4(r.matrix).applyMatrix4(placement.inverse);
      roomFloor = Math.max(roomFloor, storeyOf(_p.y));
    }
    list.push({ id: placement.id, placement, tagged, maxFloor: Math.max(maxFloor - 1, roomFloor, 0) });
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
          floor = Math.min(storeyOf(_p.y), b.maxFloor);
        }
        const hidden =
          active &&
          (floor > state.floor ||
            (floor === state.floor && (t.cut === 'ceil' || t.cut === 's' || t.cut === 'e' || !!t.hideIn?.includes(state.room))));
        t.goal = hidden ? 0 : 1;
      }
    }
  }

  // Walls and roofs are rubbed out and drawn back in a few stop-motion steps, never popped.
  const STEPS = 5;
  function fadeAll(dt) {
    for (const b of list) {
      for (const t of b.tagged) {
        if (t.fade === t.goal) continue;
        const step = buildings.fadeTime > 0 ? dt / buildings.fadeTime : 1;
        t.fade = t.goal > t.fade ? Math.min(t.fade + step, 1) : Math.max(t.fade - step, 0);
        const shown = Math.round(t.fade * STEPS) / STEPS;
        if (shown === t.shown) continue;
        t.shown = shown;
        t.node.visible = shown > 0;
        if (!t.meshes) {
          t.meshes = [];
          t.node.traverse((m) => {
            if (!m.isMesh) return;
            (m.userData.fadedBy ??= new Set()).add(t);
            t.meshes.push(m);
          });
        }
        for (const m of t.meshes) {
          if (!m.material.uniforms?.uFade) continue;
          // its own copy of the material, made late: signs are painted (and re-materialed) after start-up
          if (!m.material.userData.fades) m.material = fadeVariant(m.material);
          // a mesh inside two fading groups (a wall of a floor) shows the fainter of the two
          let least = 1;
          for (const owner of m.userData.fadedBy) least = Math.min(least, owner.shown);
          m.material.uniforms.uFade.value = least;
        }
      }
    }
  }

  const buildings = {
    list,
    /** @type {{ building: string, room: string, floor: number } | null} */
    current: null,

    /** Seconds a wall takes to go or come back. 0 = at once. */
    fadeTime: 0.35,

    /** Which room a world point is in (for interaction points), with a margin for points on a wall. */
    roomAt(world, margin = 0.5) {
      // truly inside a room first: a point close to a partition must not be given to the room next door
      for (const reach of [0, margin]) {
        for (const b of list) {
          const room = b.placement.rooms.find((r) => inZone(r, world, reach));
          if (room) return `${b.id}:${room.id}`;
        }
      }
      return null;
    },

    update() {
      const next = forced !== undefined ? forced : locate(app.cat.walker.position);
      const cur = buildings.current;
      const changed = next?.building !== cur?.building || next?.room !== cur?.room || next?.floor !== cur?.floor;
      buildings.current = next;
      if (changed || next) apply(next);
      fadeAll(app.time.dt);
      if (changed) app.events.emit('interior:change', next);
    },

    /** Finish every fade now (a cut, not a transition). */
    snap() {
      const time = buildings.fadeTime;
      buildings.fadeTime = 0;
      fadeAll(0);
      buildings.fadeTime = time;
    },

    /** Show a cut-away without the cat being there (intro, lift). Pass undefined to follow the cat again. */
    setForced(state) {
      forced = state;
    },
  };
  return buildings;
}
