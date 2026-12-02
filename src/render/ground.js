// The planet's surface. Roads are great circles (or rings of latitude round one) and parks are patches from content/layout.js, drawn in the shader.
import { FrontSide, IcosahedronGeometry, Mesh, Vector3, Vector4 } from 'three';
import { PATCHES, PLANET_RADIUS, ROADS } from '../content/layout.js';
import { sphericalToDir } from '../world/frame.js';
import { MAX_DISCS, MAX_PATHS, MAX_ROADS, toonMaterial } from './toon.js';

export const KINDS = { grass: 1, sand: 2, paving: 3, path: 4, gali: 5, dirt: 6, lawn: 7, stone: 8 };
const _v = new Vector3();
const blank = (n) => Array.from({ length: n }, () => new Vector4(0, 0, 0, 0)); // w defaults to 1, which is a kind

/** The patches the shader can draw. It stops at its first empty slot, so a kind it does not know is left out, not left blank. */
export function drawable(list, max, what) {
  const known = list.filter((p) => KINDS[p.kind]);
  if (known.length < list.length) console.warn(`layout.js PATCHES: a ${what} of a kind the ground shader does not know`);
  if (known.length > max) console.warn(`layout.js PATCHES: more than the ${max} ${what}s the ground shader draws`);
  return known.slice(0, max);
}

export function createGround(app) {
  // A road: its plane's normal and half width; a ring road (`at` metres off that great circle) is painted as its `kind`.
  if (ROADS.length > MAX_ROADS) console.warn(`layout.js ROADS: more than the ${MAX_ROADS} roads the ground shader draws`);
  const roads = Array.from({ length: MAX_ROADS }, (_, i) => (ROADS[i] ? new Vector4(...ROADS[i].normal, ROADS[i].width / 2) : new Vector4(0, 1, 0, -1)));
  const roadInfo = Array.from({ length: MAX_ROADS }, (_, i) => new Vector4(ROADS[i]?.at ?? 0, KINDS[ROADS[i]?.kind] ?? 0, 0, 0));
  const discs = blank(MAX_DISCS);
  const discInfo = blank(MAX_DISCS);
  drawable(PATCHES.discs, MAX_DISCS, 'disc').forEach((d, i) => {
    sphericalToDir(...d.at, _v);
    discs[i].set(_v.x, _v.y, _v.z, d.radius);
    discInfo[i].set(KINDS[d.kind], d.ring?.[0] ?? 0, (d.ring?.[1] ?? 0) / 2, 0);
  });
  const pathA = blank(MAX_PATHS);
  const pathB = blank(MAX_PATHS);
  drawable(PATCHES.paths, MAX_PATHS, 'path').forEach((p, i) => {
    sphericalToDir(...p.from, _v).multiplyScalar(PLANET_RADIUS);
    pathA[i].set(_v.x, _v.y, _v.z, p.width / 2);
    sphericalToDir(...p.to, _v).multiplyScalar(PLANET_RADIUS);
    pathB[i].set(_v.x, _v.y, _v.z, KINDS[p.kind]);
  });
  const material = toonMaterial({
    name: 'ground',
    side: FrontSide,
    ground: {
      uRoads: { value: roads },
      uRoadInfo: { value: roadInfo },
      uRadius: { value: PLANET_RADIUS },
      uDiscs: { value: discs },
      uDiscInfo: { value: discInfo },
      uPathA: { value: pathA },
      uPathB: { value: pathB },
    },
  });
  // Edges of about 1 m: the facets sit 3 mm under the true sphere the physics uses.
  const mesh = new Mesh(new IcosahedronGeometry(PLANET_RADIUS, 40), material);
  mesh.name = 'ground';
  app.scene.add(mesh);
  return { mesh };
}
