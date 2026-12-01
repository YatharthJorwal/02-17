// What stands where on the planet. The single source for placement.
// lat/lon in degrees (lat 90 = north pole, lat 0 lon 0 = +Z, lon 90 = +X).
// heading in degrees: the way the asset's front faces. 0 = north, 180 = south, 90 = west, -90 = east.
// An entry may carry `paint` and `signs`: that one copy's own colours and boards (docs/CONTRACT.md 8.2).
import { board, note, plate } from './signs.js';

export const PLANET_RADIUS = 34;

const R = PLANET_RADIUS;
const DEG = Math.PI / 180;
/** Degrees of arc for one metre on the ground (1 m = 1.685 degrees). */
export const M = 1 / (R * DEG);

// Roads are great circles, given by the normal of their plane, with a width in metres.
// The main street, from the middle out: a traffic lane (1.4 m), a strip where things are parked (3.4 m), the kerb
// (3.8 m), lamps and boards (4.2 m), where people walk (4.9 m), and the first doorsteps (5.4 m).
export const ROADS = [
  { id: 'main', normal: [0, 1, 0], width: 7.6 }, // the equator: his street
  { id: 'cross', normal: [0, 0, 1], width: 4 }, // through both poles at lon +-90; its north half is the market
];

// ---- placing things in a patch of ground (a park, the market) without thinking in degrees ----

const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const unit = (p) => p.map((n) => n / Math.hypot(...p));
/** v turned by `a` radians about the unit axis (right-hand rule). */
const turn = (v, axis, a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = dot(axis, v) * (1 - c);
  const x = cross(axis, v);
  return v.map((n, i) => n * c + x[i] * s + axis[i] * k);
};
const dirOf = (lat, lon) => [Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG), Math.cos(lat * DEG) * Math.cos(lon * DEG)];
// the same "north" as world/frame.js placeOnSphere
const northAt = (up) => (1 - Math.abs(up[1]) < 1e-9 ? [0, 0, up[1] > 0 ? -1 : 1] : unit([-up[0] * up[1], 1 - up[1] * up[1], -up[2] * up[1]]));

/** A spot on the ground and the way its front looks: the origin of a park or a street. */
export function frame(lat, lon, heading = 0) {
  const up = dirOf(lat, lon);
  const front = turn(northAt(up), up, heading * DEG);
  return { up, front, side: cross(up, front) };
}

/**
 * x metres along the frame's own +X and z metres to its front, as a layout position.
 * (+X is to the right as you look AT the frame's front, like a model's.) `heading` turns from the frame's front.
 */
export function put(f, x, z, heading = 0) {
  const d = Math.hypot(x, z);
  let { up, front } = f;
  if (d > 1e-6) {
    const axis = unit(cross(f.up, f.up.map((_, i) => x * f.side[i] + z * f.front[i])));
    up = turn(f.up, axis, d / R);
    front = turn(f.front, axis, d / R);
  }
  const face = turn(front, up, heading * DEG);
  const north = northAt(up);
  const round = (n) => Math.round(n * 1000) / 1000;
  return {
    lat: round(Math.asin(up[1]) / DEG),
    lon: round(Math.atan2(up[0], up[2]) / DEG),
    heading: round(Math.atan2(dot(cross(north, face), up), dot(north, face)) / DEG),
  };
}

/** On a circle of radius r round the frame, `deg` round from its front, facing outward (turn 180: inward). */
const ring = (f, r, deg, turnBy = 0) => put(f, r * Math.sin(deg * DEG), r * Math.cos(deg * DEG), deg + turnBy);

export const GARDEN = frame(-48, 0, 0); // the garden with the fountain: its gate faces north, to his street
export const PLAYGROUND = frame(45, 180, 180); // the children's park: its gate faces south, to his street
export const MARKET = frame(89.99, -90, 0); // the weekly market's street over the north pole: +z runs to lon 90
const GARDEN_R = 13;
const PLAYGROUND_R = 12;

// ---- the two sides of his street ----

const north = (lon, m = 9, heading = 180) => ({ lat: m * M, lon, heading }); // m metres from the middle of the road
const south = (lon, m = 9, heading = 0) => ({ lat: -m * M, lon, heading });

const CREAM = '#e8dcc0', INK = '#232a4d', RED = '#c23a3a', AMBER = '#ffb35c', YELLOW = '#f2c230';
const BLUE = '#2f6fc0', GREEN = '#2f7d4f', MAROON = '#7a2b3a', TEAL = '#2c8a86', PLUM = '#6b4a70', ORANGE = '#e07b2e';

// Which palette key is a model's wall, and which boards it carries, in order.
const WALL = { a: 'wall_mint', b: 'wall_pink', c: 'wall_ochre', d: 'wall_sky', e: 'wall_ochre', f: 'paint_wall', g: 'paint_wall', h: 'paint_wall' };
const BOARDS = { a: ['house_1'], b: ['shop_1'], c: ['shop_2', 'shop_3'], d: ['house_2'], e: ['house_3'], f: ['shop_f', 'wall_f'], g: ['shop_g', 'notice_g'], h: ['house_h'] };

/** One building: a model, its own wall colour, its own boards, any other repaint. No two are the same. */
const building = (id, kind, where, wall, boards, paint = {}) => ({
  id,
  asset: `filler_${kind}`,
  ...where,
  paint: { [WALL[kind]]: wall, ...paint },
  signs: Object.fromEntries(BOARDS[kind].map((key, i) => [key, boards[i]])),
});

// [lon, model, wall colour, boards, other paint]
const NORTH_ROW = [
  [18, 'f', '#f0dc8c', [board('शर्मा स्वीट्स', 'SHARMA SWEETS · SINCE 1987', INK, AMBER, CREAM), note(['शुद्ध देसी घी', 'की मिठाई', 'ORDERS FOR SHAADI & PARTY'], RED, CREAM)], { paint_cloth: RED }],
  [33, 'd', '#b9a7d6', [plate('B-2/18')]],
  [47, 'b', '#e3a6a8', [board('गुप्ता जनरल स्टोर', 'GUPTA GENERAL STORE', BLUE)]],
  [61.5, 'a', '#a9d4bd', [plate('B-2/19')]],
  [104, 'c', '#86cfd6', [board('सिंह इलेक्ट्रिकल्स', 'SINGH ELECTRICALS', YELLOW, INK, RED), board('स्टार मोबाइल', 'RECHARGE · REPAIR', PLUM)], { cloth_red: TEAL }],
  [119, 'e', '#e8907a', [plate('C-4/02')]],
  [134, 'g', '#d6e6dc', [board('डॉ. मेहता क्लिनिक', 'DR. MEHTA · M.B.B.S.', CREAM, GREEN, INK), note(['OPD 10 – 2', '6 – 9', 'SUNDAY CLOSED'])]],
  [149, 'b', '#d6dc9a', [board('चावला बुक डिपो', 'CHAWLA BOOK DEPOT', MAROON)], { tarp_blue: ORANGE }],
  [-164, 'h', '#dcc7a0', [plate('शांति निवास')]],
  [-149, 'c', '#c59ac0', [board('बंसल आटा चक्की', 'BANSAL ATTA CHAKKI', CREAM, RED, INK), board('रॉयल ड्राई क्लीनर्स', 'ROYAL DRY CLEANERS', TEAL)], { tarp_blue: GREEN }],
  [-134, 'a', '#f2a65a', [plate('C-4/07')]],
  [-104, 'b', '#8fc3e0', [board('मॉडर्न हेयर सैलून', 'MODERN HAIR SALOON', RED)], { tarp_blue: MAROON }],
  [-76, 'd', '#a8c08a', [plate('C-4/09')]],
  [-61.5, 'e', '#9fb0c8', [plate('B-2/12')]],
  [-47, 'c', '#d9a441', [board('न्यू दिल्ली मेडिकोज़', 'CHEMIST · 24 HRS', GREEN), board('CYBER CAFE', 'PRINTOUT ₹5 · XEROX', YELLOW, INK, RED)]],
  [-33, 'a', '#e6e2d6', [plate('B-2/14')]],
  [-18, 'b', '#7fc4b8', [board('लक्ष्मी किराना', 'LAXMI KIRANA STORE', ORANGE, INK, CREAM)], { tarp_blue: RED }],
];

const SOUTH_ROW = [
  [30, 'c', '#e3a6a8', [board('राजू टेलर्स', 'RAJU TAILORS', CREAM, RED, INK), board('बब्लू साइकिल रिपेयर', 'PUNCTURE · HAWA', INK, YELLOW, CREAM)], { cloth_red: BLUE }],
  [45, 'd', '#8fc3e0', [plate('B-1/07')]],
  [59, 'e', '#d9a441', [plate('B-1/08')]],
  [74, 'b', '#b9a7d6', [board('जनता हार्डवेयर', 'JANTA HARDWARE & PAINTS', INK, YELLOW, CREAM)], { tarp_blue: YELLOW }],
  [119, 'a', '#f0dc8c', [plate('B-1/11')]],
  [134, 'c', '#a8c08a', [board('ख़ान फ़ोटो स्टूडियो', 'PASSPORT PHOTO · 5 MIN', BLUE), board('वर्मा ज्वैलर्स', 'VERMA JEWELLERS', MAROON, AMBER, CREAM)], { cloth_red: PLUM }],
  [164, 'g', '#f0e0b8', [board('पशु चिकित्सालय', 'PET CLINIC', CREAM, BLUE, INK), note(['DOGS · CATS', 'BIRDS', '9 TO 1'])]],
  [180, 'e', '#7fc4b8', [plate('A-9/01')]],
  [-164, 'f', '#f0b88a', [board('अन्नपूर्णा भोजनालय', 'ANNAPURNA BHOJANALAYA', RED, CREAM, AMBER), note(['गरमा गरम', 'जलेबी', 'HOT JALEBI · 7 AM'], YELLOW, INK)], { paint_cloth: GREEN }],
  [-134, 'h', '#c9b08a', [plate('हवेली नं. 9')]],
  [-119, 'd', '#d6dc9a', [plate('A-9/04')]],
  [-104, 'a', '#c59ac0', [plate('A-9/05')]],
  [-76, 'b', '#f2a65a', [board('लकी जनरल स्टोर', 'LUCKY GENERAL STORE', GREEN)]],
  [-61.5, 'c', '#9fb0c8', [board('BRIGHT FUTURE COACHING', 'CLASS 6 – 12 · MATHS · SCIENCE', YELLOW, INK, RED), board('टिप-टॉप लॉन्ड्री', 'TIP-TOP LAUNDRY', BLUE)], { cloth_red: ORANGE }],
  [-47, 'e', '#e3a6a8', [plate('B-2/11')]],
  [-33, 'b', '#a9d4bd', [board('पान · कोल्ड ड्रिंक', null, RED)], { tarp_blue: PLUM }],
  [-19, 'd', '#dcc7a0', [plate('B-2/15')]],
];

// A knockable arrow board. It points to its own +X: east when it stands on the north side, west on the south side.
const arrow = (id, where, top, bottom) => ({
  id,
  asset: 'arrow_sign',
  ...where,
  signs: { arrow: { bg: YELLOW, lines: [{ text: top, font: 'yatra', size: 0.5, color: INK }, { text: bottom, font: 'yatra', size: 0.22, color: RED }] } },
});

const many = (asset, prefix, spots) => spots.map((where, i) => ({ id: `${prefix}_${i}`, asset, ...where }));

/** A park's railing: 3 m lengths all the way round, with a gap at the front for the gate. */
function railing(prefix, f, r) {
  const n = Math.round((2 * Math.PI * r) / 3);
  return many('fence', prefix, Array.from({ length: n - 1 }, (_, i) => ring(f, r, ((i + 1) * 360) / n)));
}

const TARPS = [RED, BLUE, YELLOW, GREEN, ORANGE, TEAL, PLUM, '#e8dcc0', MAROON, '#d2557a'];
const SLATES = [
  ['टमाटर ₹20', 'आलू ₹15'], ['केला ₹40', 'DOZEN'], ['सूट ₹250', 'FIXED RATE'], ['चाट ₹30', 'समोसा ₹10'],
  ['भिंडी ₹30', 'प्याज़ ₹25'], ['संतरा ₹60', 'KILO'], ['चूड़ी ₹50', 'DOZEN'], ['पकौड़ा ₹20', 'PLATE'],
  ['गोभी ₹25', 'मटर ₹40'], ['अनार ₹80', 'KILO'], ['दुपट्टा ₹100', 'ONLY'], ['टिक्की ₹25', 'गरम'],
  ['मिर्च ₹10', 'धनिया FREE'], ['आम ₹70', 'KILO'],
];

/** The weekly market: stalls down both sides of the street over the pole, carts and sacks in the gaps. */
function market() {
  const out = [];
  let stall = 0;
  const slots = [-18.4, -13.8, -9.2, -4.6, 0, 4.6, 9.2, 13.8, 18.4];
  // what stands in each slot: a stall (a to d), a hand cart, or a pile of sacks
  const west = ['a', 'c', 'sacks', 'b', 'd', 'a', 'thela_a', 'c', 'b'];
  const east = ['b', 'thela_b', 'd', 'a', 'c', 'sacks', 'b', 'd', 'a'];
  for (const [side, row] of [[1, east], [-1, west]]) {
    row.forEach((what, i) => {
      const where = put(MARKET, side * 4, slots[i], -side * 90); // facing the street
      if (what.length > 1) return out.push({ id: `mandi_${what}_${side > 0 ? 'e' : 'w'}${i}`, asset: what, ...put(MARKET, side * 3.6, slots[i], -side * 90 + (i * 37) % 30 - 15) });
      const asset = `stall_${what}`;
      const [top, bottom] = SLATES[stall % SLATES.length];
      out.push({
        id: `stall_${stall}`,
        asset,
        ...where,
        paint: { paint_cloth: TARPS[stall % TARPS.length] },
        signs: { [asset]: { bg: '#2a2d33', lines: [{ text: top, font: 'kalam', size: 0.38, color: CREAM }, { text: bottom, font: 'kalam', size: 0.3, color: YELLOW }] } },
      });
      stall++;
    });
  }
  // strings of bulbs across the street, between the stalls
  for (const [i, z] of [-16.1, -6.9, 2.3, 11.5].entries()) out.push({ id: `mandi_lights_${i}`, asset: 'light_string', ...put(MARKET, 0, z, 0) });
  const banner = { mandi: board('बुध बाज़ार', 'WEEKLY MANDI · EVERY WEDNESDAY NIGHT', '#8f2a22', CREAM, YELLOW) };
  out.push(
    { id: 'mandi_gate_e', asset: 'mandi_gate', ...put(MARKET, 0, 23, 0), signs: banner },
    { id: 'mandi_gate_w', asset: 'mandi_gate', ...put(MARKET, 0, -23, 180), signs: banner },
  );
  const closed = { barricade: { bg: YELLOW, lines: [{ text: 'मंडी · NO ENTRY', font: 'yatra', size: 0.6, color: INK }] } };
  out.push(
    { id: 'barricade_0', asset: 'barricade', ...put(MARKET, 1, 25.6, 8), signs: closed },
    { id: 'barricade_1', asset: 'barricade', ...put(MARKET, -1.1, 26, -14), signs: closed },
    { id: 'barricade_2', asset: 'barricade', ...put(MARKET, 0.9, -25.8, 172), signs: closed },
    { id: 'barricade_3', asset: 'barricade', ...put(MARKET, -1, -25.5, 190), signs: closed },
  );
  out.push(...many('basket', 'basket', [put(MARKET, 2.4, -11.4, 20), put(MARKET, -2.5, -2.2, 70), put(MARKET, 2.3, 6.8, 0), put(MARKET, -2.4, 16, 40), put(MARKET, -2.2, -15.9, 0), put(MARKET, 2.5, 20.4, 0)]));
  out.push(...many('crate', 'mandi_crate', [put(MARKET, -2.6, 2.4, 25), put(MARKET, 2.7, -6.6, -10), put(MARKET, 2.6, 15.8, 50)]));
  return out;
}

// partOf: the asset shares that placement's transform and joins its cut-away rules.
// A placement whose .glb is missing is skipped with a console warning.
export const LAYOUT = [
  // His building and what is in his room
  { id: 'home', asset: 'home', ...north(0, 10.4) },
  { id: 'room', asset: 'room', partOf: 'home' },

  // Outside his door
  { id: 'car', asset: 'car_cover', ...north(-14, 3.4, 90) },
  { id: 'postbox', asset: 'postbox', ...north(12, 4.15) },
  { id: 'pole', asset: 'pole', ...north(-10.5, 4.2) },
  { id: 'dustbin', asset: 'dustbin', ...north(-3.2, 4.15) },
  { id: 'bench_watch', asset: 'bench', ...north(-1.5, 5.95) }, // the watchman's, against the wall
  { id: 'cone_1', asset: 'cone', ...north(-19.5, 3.1, 0) },
  { id: 'cone_2', asset: 'cone', ...north(-8.6, 3.0, 40) },

  // The chai tapri across the street, the old tree with the diya, the paan cabin
  { id: 'tapri', asset: 'tapri', ...south(12, 7.6) },
  { id: 'tree', asset: 'tree', ...south(-7, 8.6) },
  { id: 'kiosk_paan', asset: 'kiosk_paan', ...south(20.5, 6.5), signs: { kiosk_paan: board('पान भंडार', null, RED, YELLOW) } },
  ...many('crate', 'crate', [put(frame(-7.6 * M, 12), -2.9, 1.6, 15), put(frame(-7.6 * M, 12), -3.5, 1.0, -30)]),
  ...many('plastic_chair', 'chair', [put(frame(-7.6 * M, 12), 1.9, 2.4, 200), put(frame(-7.6 * M, 12), -1.5, 2.5, 145)]),

  // His street, both sides
  ...NORTH_ROW.map(([lon, kind, wall, boards, paint]) => building(`n_${lon}`, kind, north(lon), wall, boards, paint)),
  ...SOUTH_ROW.map(([lon, kind, wall, boards, paint]) => building(`s_${lon}`, kind, south(lon), wall, boards, paint)),

  // Gaps in the rows: a milk booth, a temple, open plots with a tree
  { id: 'kiosk_milk', asset: 'kiosk_milk', ...north(162, 6.4), signs: { kiosk_milk: board('दूध · MILK BOOTH', null, BLUE) } },
  { id: 'plot_tree_0', asset: 'tree_b', ...north(167, 9.5, 40) },
  { id: 'plot_bench_0', asset: 'bench', ...north(167.5, 6) },
  { id: 'mandir', asset: 'mandir', ...south(104, 9.8) },
  { id: 'plot_tree_1', asset: 'tree_b', ...south(111.5, 9.5, 100) },
  { id: 'plot_tree_2', asset: 'tree_a', ...north(-121, 9.5, 20) },
  { id: 'plot_bush_0', asset: 'bush', ...north(-115.5, 8) },
  { id: 'plot_bush_1', asset: 'bush', ...north(-123.5, 6.6) },
  { id: 'plot_tree_3', asset: 'tree_a', ...south(149, 9.2, 200) },
  { id: 'plot_bench_1', asset: 'bench', ...south(147, 6.2) },
  { id: 'plot_tree_4', asset: 'tree_b', ...south(-149, 9.4, 300) },
  { id: 'plot_bush_2', asset: 'bush', ...south(-145.5, 7) },
  { id: 'plot_tree_5', asset: 'tree_b', ...north(77, 9, 150) },

  // Parked along the street: knock a cycle over
  { id: 'auto', asset: 'auto', ...south(26, 3.3, -90) },
  { id: 'auto_2', asset: 'auto', ...north(-117, 3.3, 90) },
  { id: 'scooter_0', asset: 'scooter', ...north(22, 3.4, 110), paint: { paint_body: '#7fc4b8' } },
  { id: 'scooter_1', asset: 'scooter', ...south(-30, 3.4, -70), paint: { paint_body: '#e8dcc0' } },
  { id: 'scooter_2', asset: 'scooter', ...north(130, 3.4, 100), paint: { paint_body: '#c23a3a' } },
  { id: 'bike_0', asset: 'bike', ...north(50, 3.3, 95), paint: { paint_body: '#232a4d' } },
  { id: 'bike_1', asset: 'bike', ...south(77, 3.3, -100), paint: { paint_body: '#c23a3a' } },
  { id: 'bike_2', asset: 'bike', ...north(-100, 3.3, 80), paint: { paint_body: '#2f7d4f' } },
  { id: 'cycle_0', asset: 'cycle', ...south(34.5, 4.3, -60) },
  { id: 'cycle_1', asset: 'cycle', ...south(36.2, 4.2, -80), paint: { paint_body: '#2f6fc0' } },
  { id: 'cycle_2', asset: 'cycle', ...south(151.5, 5, -50) },
  { id: 'cycle_3', asset: 'cycle', ...north(74, 4.4, 120), paint: { paint_body: '#7a2b3a' } },

  // Arrow boards to run into (they fall over)
  arrow('arrow_tea', north(8.6, 4.15), 'चाय', 'TEA'),
  arrow('arrow_garden', south(4.6, 4.2), 'बाग़', 'GARDEN'),
  arrow('arrow_mandi', north(81, 4.2), 'मंडी', 'MARKET'),
  arrow('arrow_mandi_2', { lat: 13, lon: 86.2, heading: -90 }, 'मंडी', 'MARKET'),
  arrow('arrow_park', north(172, 4.2), 'पार्क', 'PARK'),
  arrow('arrow_mandir', south(112.5, 4.2), 'मंदिर', 'TEMPLE'),
  arrow('arrow_what', north(-23, 4.1), '???', 'UNDER THE COVER'),

  // Street lamps: the north side faces south, the south side faces north
  ...many('street_lamp', 'lamp_n', [-8, 40, 83, 126, 171, -142, -97, -52].map((lon) => north(lon, 4.3))),
  ...many('street_lamp', 'lamp_s', [5, 52, 97, 141, -174, -127, -83, -38].map((lon) => south(lon, 4.3))),
  // ...and on the cross street: two on the way to the market, two down south
  { id: 'lamp_x0', asset: 'street_lamp', lat: 30, lon: 84.2, heading: -90 },
  { id: 'lamp_x1', asset: 'street_lamp', lat: 32, lon: -95.8, heading: 90 },
  { id: 'lamp_x2', asset: 'street_lamp', lat: -24, lon: 95.2, heading: 90 },
  { id: 'lamp_x3', asset: 'street_lamp', lat: -52, lon: -84.2, heading: -90 },
  { id: 'lamp_x4', asset: 'street_lamp', lat: -54, lon: 97.5, heading: 90 },

  // The lane behind his building: what the window in his room looks out on, and the water tower beyond
  building('back_0', 'd', { lat: 45, lon: -17, heading: 180 }, '#86cfd6', [plate('B-3/04')]),
  building('back_1', 'b', { lat: 46, lon: 0, heading: 180 }, '#f0dc8c', [board('प्रेम प्रेस वाला', 'IRONING · ₹5 A PIECE', CREAM, INK, RED)], { tarp_blue: TEAL }),
  building('back_2', 'a', { lat: 45, lon: 18, heading: 180 }, '#e8907a', [plate('B-3/06')]),
  { id: 'lamp_b0', asset: 'street_lamp', lat: 36, lon: -8, heading: 180 },
  { id: 'water_tower', asset: 'water_tower', lat: 66, lon: 14, heading: 180, signs: { tower: board('WARD 17', 'जल है तो कल है', CREAM, INK, BLUE) } },

  // Houses down the southern cross street
  building('sx_0', 'a', { lat: -30, lon: 106.1, heading: 90 }, '#8fc3e0', [plate('D-1/03')]),
  building('sx_1', 'e', { lat: -31, lon: 73.8, heading: -90 }, '#f0dc8c', [plate('D-1/04')]),
  building('sx_2', 'd', { lat: -30, lon: -73.9, heading: 90 }, '#e3a6a8', [plate('D-2/01')]),
  building('sx_3', 'h', { lat: -32, lon: -106.6, heading: -90 }, '#a9bfa0', [plate('D-2/02')]),

  // The garden: a fountain in the middle, flowerbeds round it, a pavilion at the back
  { id: 'garden_gate', asset: 'park_gate', ...put(GARDEN, 0, GARDEN_R + 0.3), signs: { park: board('गुलमोहर बाग़', 'GULMOHAR GARDEN', GREEN, CREAM, YELLOW) } },
  ...railing('garden_fence', GARDEN, GARDEN_R),
  { id: 'fountain', asset: 'fountain', ...put(GARDEN, 0, 0) },
  { id: 'chhatri', asset: 'chhatri', ...put(GARDEN, 0, -9.6) },
  ...many('flowerbed', 'flowerbed', [45, 135, 225, 315].map((deg) => ring(GARDEN, 5.5, deg))),
  ...many('bench', 'garden_bench', [62, 118, 242, 298].map((deg) => ring(GARDEN, 8.6, deg, 180))),
  ...many('park_lamp', 'garden_lamp', [ring(GARDEN, 9, 24, 180), ring(GARDEN, 8.8, 152, 180), ring(GARDEN, 8.8, 262, 180)]),
  ...many('tree_a', 'garden_neem', [35, 140, 265].map((deg, i) => ring(GARDEN, 10.8, deg, i * 70))),
  ...many('tree_b', 'garden_gulmohar', [88, 212, 322].map((deg, i) => ring(GARDEN, 10.6, deg, i * 110))),
  ...many('bush', 'garden_bush', [14, 52, 108, 168, 192, 248, 288, 346].map((deg) => ring(GARDEN, 12, deg))),

  // The children's park: swings, a slide, sand
  { id: 'play_gate', asset: 'park_gate', ...put(PLAYGROUND, 0, PLAYGROUND_R + 0.3), signs: { park: board('बाल उद्यान', "CHILDREN'S PARK", BLUE, CREAM, YELLOW) } },
  ...railing('play_fence', PLAYGROUND, PLAYGROUND_R),
  { id: 'swing', asset: 'swing', ...put(PLAYGROUND, -4, 0.6, 15) },
  { id: 'slide', asset: 'slide', ...put(PLAYGROUND, 3.9, -2.4, -35) },
  { id: 'seesaw', asset: 'seesaw', ...put(PLAYGROUND, -1.4, -4.8, 70) },
  { id: 'roundabout', asset: 'roundabout', ...put(PLAYGROUND, 2.8, 3.8) },
  { id: 'bin_penguin', asset: 'bin_penguin', ...put(PLAYGROUND, 1.7, 9.6, 20) },
  { id: 'football', asset: 'football', ...put(PLAYGROUND, -1, 6.4) },
  ...many('bench', 'play_bench', [70, 180, 290].map((deg) => ring(PLAYGROUND, 9.4, deg, 180))),
  ...many('park_lamp', 'play_lamp', [ring(PLAYGROUND, 10.4, 345, 180), ring(PLAYGROUND, 9.4, 150, 180)]),
  ...many('tree_a', 'play_neem', [40, 150, 215].map((deg, i) => ring(PLAYGROUND, 10.4, deg, i * 80))),
  ...many('tree_b', 'play_gulmohar', [110, 320].map((deg, i) => ring(PLAYGROUND, 10.3, deg, i * 130))),
  ...many('bush', 'play_bush', [20, 62, 128, 196, 250, 300].map((deg) => ring(PLAYGROUND, 11.2, deg))),

  // The weekly market
  ...market(),

  // Trees on the open ground
  ...[[30, 36], [33, -40], [52, 38], [55, -40], [41, 62], [43, -62], [27, 122], [30, -121], [26, 141], [25, -141], [70, 150], [68, -152],
    [-28, 42], [-30, -38], [-56, 52], [-58, -50], [-26, 136], [-28, -134], [-50, 150], [-52, -150], [-76, 178], [-80, 40], [-72, -112], [-45, 118], [-44, -118]]
    .map(([lat, lon], i) => ({ id: `tree_${i}`, asset: i % 2 ? 'tree_b' : 'tree_a', lat, lon, heading: (i * 67) % 360 })),
];

// Ground the shader paints under the parks and the market (render/ground.js). At most 10 discs and 12 paths.
// A disc: grass, sand or paving, `ring` adds a path [radius, width] round it. A path runs straight between two spots.
const spot = (f, x, z) => [put(f, x, z).lat, put(f, x, z).lon];
export const PATCHES = {
  discs: [
    { at: spot(GARDEN, 0, 0), radius: GARDEN_R, kind: 'grass', ring: [7, 1.6] },
    { at: spot(GARDEN, 0, 0), radius: 4.3, kind: 'paving' },
    { at: spot(PLAYGROUND, 0, 0), radius: PLAYGROUND_R, kind: 'grass' },
    { at: spot(PLAYGROUND, 0, -0.6), radius: 6.6, kind: 'sand' },
    { at: [-8 * M, 104], radius: 4.6, kind: 'paving' }, // the temple's forecourt
    { at: [9.2 * M, 164.5], radius: 4.2, kind: 'grass' },
    { at: [9.2 * M, -119.5], radius: 4.2, kind: 'grass' },
    { at: [-9.2 * M, 149], radius: 4.2, kind: 'grass' },
    { at: [-9.2 * M, -149], radius: 4.2, kind: 'grass' },
  ],
  paths: [
    { from: spot(GARDEN, 0, 4), to: spot(GARDEN, 0, 24.2), width: 1.8, kind: 'path' }, // from the fountain out to his street
    { from: spot(GARDEN, -7, 0), to: spot(GARDEN, -4, 0), width: 1.6, kind: 'path' },
    { from: spot(GARDEN, 4, 0), to: spot(GARDEN, 7, 0), width: 1.6, kind: 'path' },
    { from: spot(GARDEN, 0, -4), to: spot(GARDEN, 0, -8), width: 1.6, kind: 'path' },
    { from: spot(PLAYGROUND, 0, 6.4), to: spot(PLAYGROUND, 0, 22.4), width: 1.8, kind: 'path' },
    // the market street: trodden paving under the stalls
    ...[-24, -12, 0, 12].map((z) => ({ from: spot(MARKET, 0, z), to: spot(MARKET, 0, z + 12), width: 11.5, kind: 'paving' })),
  ],
};

// Where the cat first wakes, and where "street" respawns happen.
export const START = { placement: 'room', spawn: 'cat_bed' };
