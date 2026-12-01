// Puts every layout entry on the sphere and registers what its GLB declares:
// colliders, knockable props, gravity and room zones. Points and lights are read by
// world/interactions.js and render/pipeline.js from `placements`.
import { Matrix4, Vector3 } from 'three';
import { localBox } from '../core/assets.js';
import { PLANET_RADIUS } from '../content/layout.js';
import { placeOnSphere, sphericalToDir } from './frame.js';

const DEG = Math.PI / 180;
const MOVERS = new Set(['lift_cabin']); // nodes the engine moves; their col_ children ride a body of their own
const _dir = new Vector3();
const _c = new Vector3();
const _s = new Vector3();

/** World matrix of a zone node's box, as a unit cube (-0.5..0.5) placed in the world. */
function zoneMatrix(node) {
  const box = localBox(node);
  node.updateWorldMatrix(true, false);
  return node.matrixWorld
    .clone()
    .multiply(new Matrix4().makeTranslation(box.getCenter(_c)))
    .multiply(new Matrix4().makeScale(...box.getSize(_s).toArray()));
}

function moverOf(node, root) {
  for (let n = node.parent; n && n !== root; n = n.parent) if (MOVERS.has(n.name)) return n;
  return null;
}

export function createPlanet(app, layout) {
  /** @type {Map<string, any>} */
  const placements = new Map();

  for (const entry of layout) {
    if (!app.assets.has(entry.asset)) continue;
    const parent = entry.partOf ? placements.get(entry.partOf) : null;
    if (entry.partOf && !parent) continue;
    const { root, parts } = app.assets.instantiate(entry.asset);

    if (parent) parent.root.add(root);
    else {
      placeOnSphere(root, sphericalToDir(entry.lat, entry.lon, _dir), PLANET_RADIUS, (entry.heading ?? 0) * DEG);
      app.scene.add(root);
    }
    root.updateMatrixWorld(true);

    const owner = parent ?? { id: entry.id, rooms: [], zones: {}, members: [] };
    const placement = parent
      ? { id: entry.id, asset: entry.asset, root, parts, owner }
      : Object.assign(owner, {
          asset: entry.asset,
          root,
          parts,
          owner,
          up: new Vector3(0, 1, 0).transformDirection(root.matrixWorld),
          quaternion: root.quaternion,
          inverse: root.matrixWorld.clone().invert(),
        });
    owner.members.push(placement);
    placements.set(entry.id, placement);

    // Colliders: static ones on one fixed body, the rest on their mover's own body.
    const fixed = [];
    const moving = new Map();
    for (const node of parts.colliders) {
      node.visible = false;
      const mover = moverOf(node, root);
      if (!mover) fixed.push(node);
      else moving.set(mover, [...(moving.get(mover) ?? []), node]);
    }
    app.physics.addStatic(root, fixed);
    for (const [mover, nodes] of moving) app.physics.addMover(mover, nodes);

    for (const zone of parts.zones) {
      zone.node.visible = false;
      const matrix = zoneMatrix(zone.node);
      if (zone.kind === 'gravity') app.field.addZone({ id: owner.id, matrix, up: owner.up });
      else if (zone.kind === 'room') owner.rooms.push({ id: zone.room, matrix, inverse: matrix.clone().invert() });
      else owner.zones[zone.id] = { id: zone.id, matrix, inverse: matrix.clone().invert() };
    }

    for (const node of parts.dyns) app.physics.addDynamic(node);
  }

  return {
    placements,
    get: (id) => placements.get(id),
    /** World point -> the placement's own frame (+Y up, +Z front), in place. */
    worldToLocal: (id, v) => v.applyMatrix4(placements.get(id).owner.inverse),
    localToWorld: (id, v) => v.applyMatrix4(placements.get(id).owner.root.matrixWorld),
  };
}
