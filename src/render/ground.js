// The planet's surface. Roads are great circles from content/layout.js, drawn in the shader.
import { FrontSide, IcosahedronGeometry, Mesh, Vector4 } from 'three';
import { PLANET_RADIUS, ROADS } from '../content/layout.js';
import { toonMaterial } from './toon.js';

export function createGround(app) {
  const roads = [0, 1].map((i) => {
    const r = ROADS[i];
    return r ? new Vector4(...r.normal, r.width / 2) : new Vector4(0, 1, 0, -1);
  });
  const material = toonMaterial({
    name: 'ground',
    side: FrontSide,
    ground: { uRoads: { value: roads }, uRadius: { value: PLANET_RADIUS } },
  });
  // Edges of about 1 m: the facets sit 3 mm under the true sphere the physics uses.
  const mesh = new Mesh(new IcosahedronGeometry(PLANET_RADIUS, 40), material);
  mesh.name = 'ground';
  app.scene.add(mesh);
  return { mesh };
}
