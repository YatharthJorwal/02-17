// What stands where on the planet. The single source for placement.
// lat/lon in degrees (lat 90 = north pole, lat 0 lon 0 = +Z, lon 90 = +X).
// heading in degrees: the way the asset's front faces. 0 = north, 180 = south, 90 = west, -90 = east.
// Arc length at the surface: 1 degree = 0.698 m.

export const PLANET_RADIUS = 40;

// Roads are great circles, given by the normal of their plane, with a width in metres.
export const ROADS = [
  { id: 'main', normal: [0, 1, 0], width: 5 }, // the equator: his street
  { id: 'cross', normal: [0, 0, 1], width: 4 }, // through both poles at lon +-90
];

// partOf: the asset shares that placement's transform and joins its cut-away rules.
// A placement whose .glb is missing is skipped with a console warning.
export const LAYOUT = [
  // His building and what is in his room
  { id: 'home', asset: 'home', lat: 11.6, lon: 0, heading: 180 },
  { id: 'room', asset: 'room', partOf: 'home' },

  // The street outside
  { id: 'tapri', asset: 'tapri', lat: -8.6, lon: 9, heading: 0 },
  { id: 'tree', asset: 'tree', lat: -10.5, lon: -2, heading: 0 },
  { id: 'car', asset: 'car_cover', lat: 3.3, lon: -13, heading: 90 },
  { id: 'auto', asset: 'auto', lat: -3.5, lon: 21, heading: -90 },
  { id: 'postbox', asset: 'postbox', lat: 5.6, lon: 7.5, heading: 180 },
  { id: 'pole', asset: 'pole', lat: 6.2, lon: -8.5, heading: 180 },
  { id: 'dustbin', asset: 'dustbin', lat: 5.8, lon: -4.5, heading: 180 },
  { id: 'cone_1', asset: 'cone', lat: 2.4, lon: -17.5, heading: 0 },
  { id: 'cone_2', asset: 'cone', lat: 4.1, lon: -9.2, heading: 40 },
  { id: 'crate_1', asset: 'crate', lat: -7.2, lon: 13.2, heading: 15 },
  { id: 'crate_2', asset: 'crate', lat: -7.9, lon: 14.1, heading: -30 },
  { id: 'chair_1', asset: 'plastic_chair', lat: -6.4, lon: 6.2, heading: 20 },
  { id: 'chair_2', asset: 'plastic_chair', lat: -6.1, lon: 11.6, heading: -35 },

  // Street lamps: north side faces south, south side faces north
  ...[-6, 30, 68, 112, 150, -170, -128, -84, -44].map((lon, i) => ({
    id: `lamp_n${i}`, asset: 'street_lamp', lat: 4.7, lon, heading: 180,
  })),
  ...[14, 50, 96, 132, 170, -150, -108, -66, -24].map((lon, i) => ({
    id: `lamp_s${i}`, asset: 'street_lamp', lat: -4.7, lon, heading: 0,
  })),
  { id: 'lamp_x0', asset: 'street_lamp', lat: 38, lon: 84, heading: -90 },
  { id: 'lamp_x1', asset: 'street_lamp', lat: -38, lon: 96, heading: 90 },
  { id: 'lamp_x2', asset: 'street_lamp', lat: 38, lon: -96, heading: -90 },
  { id: 'lamp_x3', asset: 'street_lamp', lat: -38, lon: -84, heading: 90 },

  // Filler buildings along the main street (shells; see CONTRACT 4.6)
  ...[[20, 'a'], [40, 'b'], [62, 'e'], [120, 'b'], [150, 'c'], [180, 'd'], [-150, 'e'], [-120, 'a'], [-62, 'a'], [-40, 'd'], [-20, 'c']]
    .map(([lon, v]) => ({ id: `fill_n_${lon}`, asset: `filler_${v}`, lat: 11.5, lon, heading: 180 })),
  ...[[30, 'd'], [52, 'e'], [115, 'c'], [140, 'a'], [165, 'e'], [-170, 'b'], [-140, 'd'], [-58, 'c'], [-36, 'a'], [-16, 'b']]
    .map(([lon, v]) => ({ id: `fill_s_${lon}`, asset: `filler_${v}`, lat: -11.5, lon, heading: 0 })),
  // ...and beside the cross street
  { id: 'fill_x0', asset: 'filler_c', lat: 36, lon: 74, heading: -90 },
  { id: 'fill_x1', asset: 'filler_a', lat: 36, lon: 106, heading: 90 },
  { id: 'fill_x2', asset: 'filler_e', lat: -36, lon: 74, heading: -90 },
  { id: 'fill_x3', asset: 'filler_b', lat: -36, lon: 106, heading: 90 },
  { id: 'fill_x4', asset: 'filler_d', lat: 36, lon: -74, heading: 90 },
  { id: 'fill_x5', asset: 'filler_c', lat: -36, lon: -106, heading: -90 },

  // The lane behind his building: what the window in his room looks out on
  { id: 'fill_b0', asset: 'filler_d', lat: 32, lon: -14, heading: 180 },
  { id: 'fill_b1', asset: 'filler_b', lat: 34, lon: 0, heading: 180 },
  { id: 'fill_b2', asset: 'filler_a', lat: 35, lon: 12, heading: 180 },
  { id: 'lamp_b0', asset: 'street_lamp', lat: 26, lon: -6, heading: 180 },

  // Trees to break up the bare ground
  ...[[30, 20], [48, -30], [70, 10], [-28, 34], [-50, -20], [-72, 150], [55, 160], [24, -150], [-30, -160], [62, -110]]
    .map(([lat, lon], i) => ({ id: `tree_${i}`, asset: 'tree', lat, lon, heading: (i * 67) % 360 })),
];

// Where the cat first wakes, and where "street" respawns happen.
export const START = { placement: 'room', spawn: 'cat_bed' };
