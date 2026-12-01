// The planet's surface. Roads are great circles and parks are patches from content/layout.js, drawn in the shader.
import { FrontSide, IcosahedronGeometry, Mesh, Vector3, Vector4 } from 'three';
import { PATCHES, PLANET_RADIUS, ROADS } from '../content/layout.js';
import { sphericalToDir } from '../world/frame.js';
import { MAX_DISCS, MAX_PATHS, toonMaterial } from './toon.js';

const KINDS = { grass: 1, sand: 2, paving: 3, path: 4 };
const _v = new Vector3();
const blank = (n) => Array.from({ length: n }, () => new Vector4());

export function createGround(app) {
  const roads = [0, 1].map((i) => {
    const r = ROADS[i];
    return r ? new Vector4(...r.normal, r.width / 2) : new Vector4(0, 1, 0, -1);
  });
  if (PATCHES.discs.length > MAX_DISCS || PATCHES.paths.length > MAX_PATHS) console.warn('layout.js PATCHES: more than the ground shader draws');
  const discs = blank(MAX_DISCS);
  const discInfo = blank(MAX_DISCS);
  PATCHES.discs.slice(0, MAX_DISCS).forEach((d, i) => {
    sphericalToDir(...d.at, _v);
    discs[i].set(_v.x, _v.y, _v.z, d.radius);
    discInfo[i].set(KINDS[d.kind], d.ring?.[0] ?? 0, (d.ring?.[1] ?? 0) / 2, 0);
  });
  const pathA = blank(MAX_PATHS);
  const pathB = blank(MAX_PATHS);
  PATCHES.paths.slice(0, MAX_PATHS).forEach((p, i) => {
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
