// What stands where on the planet. The single source for placement.
// lat/lon in degrees (lat 90 = north pole, lat 0 lon 0 = +Z, lon 90 = +X).
// heading in degrees: the way the asset's front faces. 0 = north, 180 = south, 90 = west, -90 = east.
// An entry may carry `paint` and `signs`: that one copy's own colours and boards (docs/CONTRACT.md 8.2).
// `node tools/map.mjs --png` draws it all (tools/blender/out/map-*.png); tests/layout.test.js checks it.
import { board, menu, note, plate } from './signs.js';

export const PLANET_RADIUS = 28;

const R = PLANET_RADIUS;
const DEG = Math.PI / 180;
/** Degrees of arc for one metre on the ground (1 m = 2.046 degrees). */
export const M = 1 / (R * DEG);

// Metres from the middle of the main street (the equator); the poles are 44 m from it.
const KERB = 5.4; // the first doorsteps, where a gali starts
const BACK = 12.5; // the backs of the row buildings (their origins are at 9)
const LANE = 17.2; // the middle of each back lane
const LANE_W = 2.8;

// Roads are great circles, given by the normal of their plane, with a width in metres; a ring road (`at`) is the circle
// of latitude `at` metres from that great circle, on the normal's side, painted as a ground `kind`.
// The main street, from the middle out: a traffic lane (1.4 m), a strip where things are parked (3.4 m), the kerb
// (3.8 m), lamps and boards (4.2 m), where people walk (4.9 m), and the first doorsteps (5.4 m).
export const ROADS = [
  { id: 'main', normal: [0, 1, 0], width: 7.6 }, // the equator: his street
  { id: 'cross', normal: [0, 0, 1], width: 4 }, // through both poles at lon +-90; its north half is the market
  { id: 'lane_n', normal: [0, 1, 0], at: LANE, width: LANE_W, kind: 'paving' }, // the back lanes behind both rows
  { id: 'lane_s', normal: [0, 1, 0], at: -LANE, width: LANE_W, kind: 'paving' },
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

// Frames the cast places people and dogs by (metres from the equator in brackets).
export const GARDEN = frame(-30 * M, 0, 0); // the garden with the fountain (30 S, lon 0): its gate faces north, to his street
export const PLAYGROUND = frame(29.5 * M, 180, 180); // the children's park (29.5 N, lon 180): its gate faces south, to his street
export const MARKET = frame(89.99, -90, 0); // the weekly market's street over the north pole: +z runs to lon 90
export const VILLA = frame(-31.3 * M, 180, 0); // the DKCC compound (21.3 to 41.3 S, lon 180): its gate faces north
export const SITE = frame(25 * M, -30, 180); // the construction site behind his building: it faces the back lane
const GARDEN_R = 10;
const PLAYGROUND_R = 8.5;

/** The galis, filled in as the rows are laid: { id, side: 'north' | 'south', lon, from, to } (from/to: metres from the equator). */
export const GALIS = [];

// ---- the two sides of his street ----

const north = (lon, m = 9, heading = 180) => ({ lat: m * M, lon, heading }); // m metres from the middle of the road
const south = (lon, m = 9, heading = 0) => ({ lat: -m * M, lon, heading });

const CREAM = '#e8dcc0', INK = '#232a4d', RED = '#c23a3a', AMBER = '#ffb35c', YELLOW = '#f2c230';
const BLUE = '#2f6fc0', GREEN = '#2f7d4f', MAROON = '#7a2b3a', TEAL = '#2c8a86', PLUM = '#6b4a70', ORANGE = '#e07b2e';

// Which palette key is a model's wall, and which boards it carries, in order.
const WALL = { a: 'wall_mint', b: 'wall_pink', c: 'wall_ochre', d: 'wall_sky', e: 'wall_ochre', f: 'paint_wall', g: 'paint_wall', h: 'paint_wall', i: 'wall_mint', j: 'wall_mint' };
const BOARDS = { a: ['house_1'], b: ['shop_1'], c: ['shop_2', 'shop_3'], d: ['house_2'], e: ['house_3'], f: ['shop_f', 'wall_f'], g: ['shop_g', 'notice_g'], h: ['house_h'], i: ['house_i'], j: ['house_i'] };
// How wide each building model is drawn along the street (metres).
const WIDE = { a: 7.1, b: 6.1, c: 8.05, d: 5.2, e: 7.6, f: 7.2, g: 7.7, h: 8.1, i: 3.7, j: 3.7 };

/** One building: a model, its own wall colour, its own boards, any other repaint. No two are the same. */
const building = (id, kind, where, wall, boards, paint = {}) => ({
  id,
  asset: `filler_${kind}`,
  ...where,
  paint: { [WALL[kind]]: wall, ...paint },
  signs: Object.fromEntries(BOARDS[kind].map((key, i) => [key, boards[i]])),
});

const many = (asset, prefix, spots) => spots.map((where, i) => ({ id: `${prefix}_${i}`, asset, ...where }));

// A row is a list of items, each { w: its width along the street at its back, make(lon, s, gap) -> entries }.
/** A row building as an item. `more`: boards beyond the model's usual ones (a second sweet shop's own counter signs). */
const bld = (id, kind, wall, boards, paint, more = {}) => ({
  w: WIDE[kind],
  make: (lon, s) => {
    const e = building(id, kind, s > 0 ? north(lon, (kind === 'i' || kind === 'j') ? 8 : 9) : south(lon, (kind === 'i' || kind === 'j') ? 8 : 9), wall, boards, paint);
    return [{ ...e, signs: { ...e.signs, ...more } }];
  },
});
/** Anything else that takes a slot in a row: `make(f, lon, s)` places it on a frame at the kerb facing into the row. */
const slot = (w, make = () => []) => ({ w, make: (lon, s, gap) => make(frame(s * KERB * M, lon, s > 0 ? 0 : 180), lon, s, gap) });

// The flats above these two shops keep the same frontage as the other B-2 houses.
const shop = (id, asset, address, color, signs) => ({
  w: WIDE.d,
  make: (lon) => [{ id, asset, ...north(lon), paint: { wall_sky: color }, signs: { house_2: plate(address), ...signs } }],
});

/**
 * One side of the street from quarters [fromLon, toLon, items]: the first item is centred on fromLon and the last on toLon
 * (an item two quarters share is the same object). Neighbours' backs keep 0.16 m apart and what is left over is shared
 * out evenly. Each item's make gets gap(d): the room between its two neighbours' walls d metres from the equator.
 */
function row(s, quarters) {
  const rb = R * Math.cos(BACK / R); // the circle the backs stand on
  for (const [a, b, items] of quarters) {
    const need = items.slice(1).map((it, i) => (items[i].w + it.w) / 2 + 0.16);
    const left = Math.abs(b - a) * DEG * rb - need.reduce((m, n) => m + n, 0);
    if (left < 0) console.warn(`layout.js: the ${s > 0 ? 'north' : 'south'} row from lon ${a} to ${b} is ${(-left).toFixed(2)} m too full`);
    // what is left over goes between buildings, so the galis keep their width
    const takes = items.slice(1).map((it, i) => (it.gali || items[i].gali ? 0 : 1));
    const extra = left / takes.reduce((m, n) => m + n, 0);
    let lon = a;
    items.forEach((it, i) => {
      if (i) lon += (Math.sign(b - a) * (need[i - 1] + extra * takes[i - 1])) / rb / DEG;
      it.lon = ((((lon + 180) % 360) + 360) % 360) - 180;
    });
  }
  const all = [...new Set(quarters.flatMap(([, , items]) => items))].sort((p, q) => p.lon - q.lon);
  return all.flatMap((it, i) => {
    const l = all[(i + all.length - 1) % all.length], r = all[(i + 1) % all.length];
    const span = (((r.lon - l.lon + 360) % 360) || 360) * DEG;
    return it.make(it.lon, s, (d) => R * Math.cos(d / R) * span - (l.w + r.w) / 2);
  });
}

// ---- galis: lanes between the row buildings, from the kerb back to the back lane ----

// How far in from a wall each thing stands, so it clears the wall.
const INSET = { cycle: 0.4, charpai: 0.5, dustbin: 0.42, water_drum: 0.4, crate: 0.3, gali_lamp: 0.3, plastic_chair: 0.35, bench: 0.45, sacks: 0.5 };

/**
 * A gali item. `dress` lists what is in it, each [asset, z, wall, heading, paint]: z metres in from the kerb, wall -1 / 1
 * for the side it stands against (0: the middle). gali_patch and gali_patch_b lie along the lane; clothesline spans it
 * (turned across at a slant where the lane is narrower than its poles); clothesline_b hangs from the `wall` side.
 */
const gali = (id, dress) => ({
  gali: true,
  w: 1.58, // 1.9 m between the backs. Let the cloth run diagonally over the gap.
  make: (lon, s, gap) => {
    GALIS.push({ id, side: s > 0 ? 'north' : 'south', lon: Math.round(lon * 1000) / 1000, from: KERB, to: BACK, width: Math.round(gap(9) * 100) / 100 });
    const f = frame(s * KERB * M, lon, s > 0 ? 0 : 180);
    return dress.map(([asset, z, wall = 0, heading = 0, paint], i) => {
      const half = gap(KERB + z) / 2;
      let x = wall * (half - (INSET[asset] ?? 0.4));
      if (asset === 'clothesline') {
        x = 0;
        heading = (wall || 1) * Math.acos(Math.min(1, (2 * half - 0.3) / 3.45)) / DEG;
      }
      if (asset === 'clothesline_b') {
        x = wall * (half - 1.12); // its hook (local x -1.1) on the wall
        heading = wall > 0 ? 180 : 0;
      }
      return { id: `${id}_${asset}_${i}`, asset, ...put(f, x, z, heading), ...(paint ? { paint } : {}) };
    });
  },
});

// ---- the rows ----

const HOME = { w: 11.0, make: () => [] }; // his building, placed on its own below
const CROSS = () => ({ w: 4.6, make: () => [] }); // where the cross street leaves the main street
const [CROSS_NE, CROSS_NW, CROSS_SE, CROSS_SW] = [CROSS(), CROSS(), CROSS(), CROSS()];

// The milk booth, playground, garden and villa face open approaches. Only house rows get alley props.
const N180 = slot(1.58);
const S180 = slot(1.58);
const S0 = slot(1.58);

const NORTH = row(1, [
  [0, 90, [
    HOME,
    gali('gali_home_e', [['gali_patch_b', 1.8], ['gali_patch', 5.0], ['clothesline', 1.45, -1], ['gali_lamp', 3.5, 1, 0], ['dustbin', 7.1, -1], ['cycle', 5.5, -1, 175, { paint_body: '#2f6fc0' }]]),
    bld('n_sweets', 'f', '#f0dc8c', [board('शर्मा स्वीट्स', 'SHARMA SWEETS · SINCE 1987', INK, AMBER, CREAM), note(['शुद्ध देसी घी', 'की मिठाई', 'ORDERS FOR SHAADI & PARTY'], RED, CREAM)], { paint_cloth: RED }),
    shop('n_b2_18', 'cavaro', 'B-2/18', '#b9a7d6', {
      shop_cavaro: board('CAVARO', 'ESPRESSO  ·  COFFEE BAR', '#522c23', CREAM, '#ffc582'),
      coffee_menu: menu('COFFEE', ['espresso', 'cappuccino', 'latte', 'filter coffee']),
    }),
    gali('gali_ne', [['gali_patch', 2.2], ['gali_patch_b', 5.4], ['clothesline_b', 3.0, 1], ['clothesline', 7.6, 1], ['water_drum', 8.4, 1], ['crate', 2.6, -1]]),
    bld('n_gupta', 'b', '#e3a6a8', [board('गुप्ता जनरल स्टोर', 'GUPTA GENERAL STORE', BLUE)]),
    bld('n_b2_20', 'j', '#f3bd87', [plate('B-2/20')]),
    bld('n_b2_19', 'd', '#a9d4bd', [plate('B-2/19')]),
    CROSS_NE,
  ]],
  [0, -90, [
    HOME,
    gali('gali_home_w', [['gali_patch', 2.2], ['gali_patch_b', 5.4], ['clothesline', 1.4, 1], ['gali_lamp', 7.0, -1, 0], ['charpai', 4.4, 1, 90]]),
    bld('n_laxmi', 'b', '#7fc4b8', [board('लक्ष्मी किराना', 'LAXMI KIRANA STORE', ORANGE, INK, CREAM)], { tarp_blue: RED }),
    shop('n_b2_14', 'vedic_ratna', 'B-2/14', '#e6e2d6', {
      shop_vedic_ratna: board('VEDIC RATNA', 'प्राकृतिक रत्न  ·  GEMSTONES', '#103d3e', '#ffda88', CREAM),
      ratna: board('नवरत्न', null, '#103d3e', '#ffda88'),
    }),
    bld('n_chemist', 'c', '#d9a441', [board('न्यू दिल्ली मेडिकोज़', 'CHEMIST · 24 HRS', GREEN), board('CYBER CAFE', 'PRINTOUT ₹5 · XEROX', YELLOW, INK, RED)]),
    bld('n_b2_12', 'e', '#9fb0c8', [plate('B-2/12')]),
    CROSS_NW,
  ]],
  [90, 180, [
    CROSS_NE,
    bld('n_singh', 'c', '#86cfd6', [board('सिंह इलेक्ट्रिकल्स', 'SINGH ELECTRICALS', YELLOW, INK, RED), board('स्टार मोबाइल', 'RECHARGE · REPAIR', PLUM)], { cloth_red: TEAL }),
    bld('n_mehta', 'g', '#d6e6dc', [board('डॉ. मेहता क्लिनिक', 'DR. MEHTA · M.B.B.S.', CREAM, GREEN, INK), note(['OPD 10 – 2', '6 – 9', 'SUNDAY CLOSED'])]),
    bld('n_b3_11', 'a', '#96c9bd', [plate('B-3/11')]),
    bld('n_chawla', 'b', '#d6dc9a', [board('चावला बुक डिपो', 'CHAWLA BOOK DEPOT', MAROON)], { tarp_blue: ORANGE }),
    slot(4.6, (f) => [
      { id: 'kiosk_milk', asset: 'kiosk_milk', ...put(f, -1.3, 1.0, 180), signs: { kiosk_milk: board('दूध · MILK BOOTH', null, BLUE) } },
      { id: 'milk_bench', asset: 'bench', ...put(f, 1.5, 0.7, 180) },
    ]),
    N180,
  ]],
  [-90, -180, [
    CROSS_NW,
    bld('n_c4_09', 'd', '#a8c08a', [plate('C-4/09')]),
    bld('n_saloon', 'b', '#8fc3e0', [board('मॉडर्न हेयर सैलून', 'MODERN HAIR SALOON', RED)], { tarp_blue: MAROON }),
    slot(4.2, (f) => [
      { id: 'open_n_tree', asset: 'tree_a', ...put(f, 0.2, 4.4, 20) },
      { id: 'open_n_bush_0', asset: 'bush', ...put(f, -1.4, 2.6) },
      { id: 'open_n_bush_1', asset: 'bush', ...put(f, 1.5, 1.2) },
    ]),
    bld('n_bansal', 'c', '#c59ac0', [board('बंसल आटा चक्की', 'BANSAL ATTA CHAKKI', CREAM, RED, INK), board('रॉयल ड्राई क्लीनर्स', 'ROYAL DRY CLEANERS', TEAL)], { tarp_blue: GREEN }),
    gali('gali_n_w135', [['gali_patch', 2.2], ['gali_patch_b', 5.4], ['clothesline_b', 2.4, -1], ['gali_lamp', 5.6, 1, 0], ['water_drum', 7.2, -1], ['plastic_chair', 3.8, 1, -100]]),
    bld('n_shanti', 'h', '#dcc7a0', [plate('शांति निवास')]),
    N180,
  ]],
]);

const SOUTH = row(-1, [
  [0, 90, [
    S0,
    slot(5.65, (f, lon) => [
      { id: 'tapri', asset: 'tapri', ...put(f, 0, 7.6 - KERB, 180) },
      ...many('crate', 'crate', [put(f, -2.65, 1.0, 195), put(f, -2.75, 0.35, 150)]),
      ...many('plastic_chair', 'chair', [put(f, 1.6, 0.6, -55), put(f, -1.6, 0.5, 55)]),
      { id: 'tapri_tree', asset: 'tree_b', ...put(f, 0.3, 11.2 - KERB, 60) },
    ]),
    slot(2.6, (f) => [{ id: 'kiosk_paan', asset: 'kiosk_paan', ...put(f, 0, 6.5 - KERB, 180), signs: { kiosk_paan: board('पान भंडार', null, RED, YELLOW) } }]),
    bld('s_raju', 'c', '#e3a6a8', [board('राजू टेलर्स', 'RAJU TAILORS', CREAM, RED, INK), board('बब्लू साइकिल रिपेयर', 'PUNCTURE · HAWA', INK, YELLOW, CREAM)], { cloth_red: BLUE }),
    gali('gali_se', [['gali_patch_b', 2.2], ['gali_patch', 5.4], ['clothesline', 1.6, 1], ['clothesline', 5.6, -1], ['gali_lamp', 8.0, 1, 180], ['crate', 3.4, -1, 172]]),
    bld('s_janta', 'b', '#b9a7d6', [board('जनता हार्डवेयर', 'JANTA HARDWARE & PAINTS', INK, YELLOW, CREAM)], { tarp_blue: YELLOW }),
    bld('s_b1_07', 'i', '#93cbb1', [plate('B-1/07')]),
    bld('s_b1_08', 'e', '#d9a441', [plate('B-1/08')]),
    CROSS_SE,
  ]],
  [0, -90, [
    S0,
    slot(4.8, (f) => [{ id: 'tree', asset: 'tree', ...put(f, 0, 8.6 - KERB, 180) }]),
    bld('s_b2_15', 'd', '#dcc7a0', [plate('B-2/15')]),
    bld('s_paan', 'b', '#a9d4bd', [board('पान · कोल्ड ड्रिंक', null, RED)], { tarp_blue: PLUM }),
    gali('gali_sw', [['gali_patch', 2.2], ['gali_patch_b', 5.4], ['clothesline', 1.4, -1], ['gali_lamp', 7.6, -1, 180], ['charpai', 3.8, 1, 90], ['dustbin', 7.9, 1]]),
    bld('s_coaching', 'c', '#9fb0c8', [board('BRIGHT FUTURE COACHING', 'CLASS 6 – 12 · MATHS · SCIENCE', YELLOW, INK, RED), board('टिप-टॉप लॉन्ड्री', 'TIP-TOP LAUNDRY', BLUE)], { cloth_red: ORANGE }),
    bld('s_b2_11', 'e', '#e3a6a8', [plate('B-2/11')]),
    CROSS_SW,
  ]],
  [90, 180, [
    CROSS_SE,
    slot(5.6, (f) => [{ id: 'mandir', asset: 'mandir', ...put(f, 0, 9.8 - KERB, 180) }]),
    bld('s_khan', 'c', '#a8c08a', [board('ख़ान फ़ोटो स्टूडियो', 'PASSPORT PHOTO · 5 MIN', BLUE), board('वर्मा ज्वैलर्स', 'VERMA JEWELLERS', MAROON, AMBER, CREAM)], { cloth_red: PLUM }),
    gali('gali_s135', [['gali_patch', 2.2], ['gali_patch_b', 5.4], ['clothesline', 1.2, -1], ['gali_lamp', 6.8, -1, 180], ['bench', 4.4, 1, -90]]),
    bld('s_petclinic', 'g', '#f0e0b8', [board('पशु चिकित्सालय', 'PET CLINIC', CREAM, BLUE, INK), note(['DOGS · CATS', 'BIRDS', '9 TO 1'])]),
    bld('s_a9_02', 'j', '#e49d7b', [plate('A-9/02')]),
    bld('s_a9_01', 'e', '#7fc4b8', [plate('A-9/01')]),
    S180,
  ]],
  [-90, -180, [
    CROSS_SW,
    bld('s_lucky', 'b', '#f2a65a', [board('लकी जनरल स्टोर', 'LUCKY GENERAL STORE', GREEN)]),
    bld('s_a9_05', 'a', '#c59ac0', [plate('A-9/05')]),
    bld('s_a9_08', 'a', '#eac49e', [plate('A-9/08')]),
    bld('s_a9_04', 'd', '#d6dc9a', [plate('A-9/04')]),
    bld('s_annapurna', 'f', '#f0b88a', [board('अन्नपूर्णा भोजनालय', 'ANNAPURNA BHOJANALAYA', RED, CREAM, AMBER), note(['गरमा गरम', 'जलेबी', 'HOT JALEBI · 7 AM'], YELLOW, INK)], { paint_cloth: GREEN }, {
      qr_f: { bg: '#fdf3d8', qr: true, lines: [{ text: 'PhonePaise', font: 'yatra', size: 0.12, color: '#5a2d91' }, { text: 'SCAN & PAY', font: 'yatra', size: 0.08, color: INK }] },
      menu_f: menu('THALI', ['dal', 'sabzi', 'roti', 'chawal', 'raita', 'jalebi']),
    }),
    S180,
  ]],
]);

// A knockable arrow board. It points to its own +X: east when it stands on the north side, west on the south side.
const arrow = (id, where, top, bottom) => ({
  id,
  asset: 'arrow_sign',
  ...where,
  signs: { arrow: { bg: YELLOW, lines: [{ text: top, font: 'yatra', size: 0.5, color: INK }, { text: bottom, font: 'yatra', size: 0.22, color: RED }] } },
});

/** A park's railing: 3 m lengths all the way round, with a gap at the front for the gate. */
function railing(prefix, f, r) {
  const n = Math.round((2 * Math.PI * r) / 3);
  return many('fence', prefix, Array.from({ length: n - 1 }, (_, i) => ring(f, r, ((i + 1) * 360) / n)));
}

// ---- the north cap ----

const TARPS = [RED, BLUE, YELLOW, GREEN, ORANGE, TEAL, PLUM, '#e8dcc0', MAROON, '#d2557a'];
// Price slates, one list per stall kind, so each stall shows its own goods.
const SLATES = {
  a: [['टमाटर ₹20', 'आलू ₹15'], ['भिंडी ₹30', 'प्याज़ ₹25'], ['गोभी ₹25', 'मटर ₹40'], ['मिर्च ₹10', 'धनिया FREE']], // vegetables
  b: [['केला ₹40', 'DOZEN'], ['संतरा ₹60', 'KILO'], ['अनार ₹80', 'KILO'], ['आम ₹70', 'KILO']], // fruit
  c: [['सूट ₹250', 'FIXED RATE'], ['चूड़ी ₹50', 'DOZEN'], ['दुपट्टा ₹100', 'ONLY']], // cloth and bangles
  d: [['चाट ₹30', 'समोसा ₹10'], ['पकौड़ा ₹20', 'PLATE'], ['टिक्की ₹25', 'गरम']], // snacks
};

/** The weekly market: stalls down both sides of the street over the pole, some shut for the night, carts and sacks in the gaps. */
function market() {
  const out = [];
  let stall = 0;
  const dealt = { a: 0, b: 0, c: 0, d: 0 };
  const slots = [-16, -12, -8, -4, 0, 4, 8, 12, 16];
  // what stands in each slot: a stall (a to d), one shut under a tarpaulin (shut, cart), a hand cart, or a pile of sacks
  const west = ['a', 'shut', 'sacks', 'b', 'd', 'cart', 'thela_a', 'c', 'shut'];
  const east = ['b', 'thela_b', 'd', 'fish', 'c', 'sacks', 'a', 'shut', 'a'];
  for (const [side, row] of [[1, east], [-1, west]]) {
    row.forEach((what, i) => {
      const where = put(MARKET, side * 4, slots[i], -side * 90); // facing the street
      const tag = `${side > 0 ? 'e' : 'w'}${i}`;
      if (what === 'shut' || what === 'cart') {
        out.push({ id: `mandi_shut_${tag}`, asset: what === 'shut' ? 'stall_covered' : 'thela_covered', ...(what === 'shut' ? where : put(MARKET, side * 3.8, slots[i], -side * 90 + 8)), paint: { paint_cloth: TARPS[(i * 3 + side + 4) % TARPS.length] } });
        return;
      }
      if (what === 'fish') {
        out.push({ id: 'fish_stop', asset: 'stall_fish', ...where,
          signs: { stall_fish: board('मछली', 'FISH STOP', BLUE, CREAM, YELLOW) } });
        return;
      }
      if (what.length > 1) return out.push({ id: `mandi_${what}_${tag}`, asset: what, ...put(MARKET, side * 3.6, slots[i], -side * 90 + (i * 37) % 30 - 15) });
      const asset = tag === 'w0' ? 'stall_a_low' : `stall_${what}`; // Sabzi Amma sits behind this one.
      const list = SLATES[what];
      const [top, bottom] = list[dealt[what]++ % list.length];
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
  for (const [i, z] of [-14, -6, 6, 14].entries()) out.push({ id: `mandi_lights_${i}`, asset: 'light_string', ...put(MARKET, 0, z, 0) });
  const banner = { mandi: board('बुध बाज़ार', 'WEEKLY MANDI · EVERY WEDNESDAY NIGHT', '#8f2a22', CREAM, YELLOW) };
  out.push(
    { id: 'mandi_gate_e', asset: 'mandi_gate', ...put(MARKET, 0, 19.5, 0), signs: banner },
    { id: 'mandi_gate_w', asset: 'mandi_gate', ...put(MARKET, 0, -19.5, 180), signs: banner },
  );
  const closed = { barricade: { bg: YELLOW, lines: [{ text: 'मंडी · NO ENTRY', font: 'yatra', size: 0.6, color: INK }] } };
  out.push(
    { id: 'barricade_0', asset: 'barricade', ...put(MARKET, 1, 21.6, 8), signs: closed },
    { id: 'barricade_1', asset: 'barricade', ...put(MARKET, -1.1, 22.1, -14), signs: closed },
    { id: 'barricade_2', asset: 'barricade', ...put(MARKET, 0.9, -21.8, 172), signs: closed },
    { id: 'barricade_3', asset: 'barricade', ...put(MARKET, -1, -21.5, 190), signs: closed },
  );
  out.push(...many('basket', 'basket', [put(MARKET, 2.4, -10, 20), put(MARKET, -2.5, -2, 70), put(MARKET, 2.3, 6, 0), put(MARKET, -2.4, 14, 40), put(MARKET, -2.2, -14, 0), put(MARKET, 2.5, 17.6, 0)]));
  out.push(...many('crate', 'mandi_crate', [put(MARKET, -2.6, 2.2, 25), put(MARKET, 2.7, -6, -10), put(MARKET, 2.6, 14, 50)]));
  return out;
}

/** The construction site behind his building: the frame facing the lane, its yard fenced on three sides. */
function site() {
  const at = (asset, x, z, heading = 0, more = {}) => ({ asset, ...put(SITE, x, z, heading), ...more });
  const fence = (x, z, heading, i) => ({ id: `site_fence_${i}`, ...at('site_fence', x, z, heading), paint: { paint_body: ['#3f7896', '#8a4a3a', '#4f7a4a'][i % 3] } });
  return [
    { id: 'site', ...at('site_frame', 0, 0) }, // its boards are sign_site and sign_hoist in signs.js
    // the yard: x -7.3 to 6.9, z -7.2 (the back) to 4.5; the lane side stays open
    ...[-5.9, -3.1, -0.3, 2.5, 5.3].map((x, i) => fence(x, -7.2, 0, i)),
    ...[-5.6, -2.75, 0.1, 2.95].map((z, i) => fence(-7.45, z, 90, 5 + i)),
    ...[-5.6, -2.75, 0.1, 2.95].map((z, i) => fence(7.05, z, -90, 9 + i)),
    { id: 'site_sand', ...at('sand_pile', -5.9, 2.4) },
    { id: 'site_gravel', ...at('gravel_pile', -5.9, -0.5, 30) },
    { id: 'site_cement', ...at('cement_bags', -5.7, -2.8, 90) },
    { id: 'site_mixer', ...at('mixer', -5.0, -5.6, 160) },
    { id: 'site_rebar', ...at('rebar_bundle', -0.6, -5.4) },
    { id: 'site_bricks', ...at('brick_stack', 2.8, -5.3, 4) },
    { id: 'site_drum', ...at('water_drum', 5.6, -5.9) },
    { id: 'site_tasla', ...at('tasla', -5.0, 4.4, 20) },
  ];
}

// ---- the south cap ----

/** The DKCC villa in its walled compound: the gate on the north side, the house at the back, a terrace with a pool and a pergola. */
function villa() {
  const at = (asset, x, z, heading = 0) => ({ asset, ...put(VILLA, x, z, heading) });
  const X = 11.35, Z = 10; // half the compound's width and depth
  const walls = [
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((k) => [s * (2.35 + 1.5 + 3 * k), Z, 0])), // the front, either side of the gate
    ...Array.from({ length: 8 }, (_, k) => [-X + 1.5 + ((2 * X - 3) * k) / 7, -Z, 0]), // the back
    ...[-1, 1].flatMap((s) => Array.from({ length: 7 }, (_, k) => [s * (X + 0.25), -Z + 1.5 + ((2 * Z - 3) * k) / 6, 90])), // the sides, outside the corners
  ];
  return [
    { id: 'villa', ...at('villa', 0, -4) },
    { id: 'villa_gate', ...at('villa_gate', 0, Z) },
    ...walls.map(([x, z, h], i) => ({ id: `villa_wall_${i}`, ...at('villa_wall', x, z, h) })),
    { id: 'villa_pool', ...at('villa_pool', -5.2, 5.2) },
    { id: 'villa_pergola', ...at('villa_pergola', 5.4, 5.0) },
    { id: 'villa_lounger_0', ...at('villa_lounger', -6.6, 8.6, 168) },
    { id: 'villa_lounger_1', ...at('villa_lounger', -4.62, 8.6, -173) },
    ...many('villa_olive', 'villa_olive', [put(VILLA, -9, -1.2, 30), put(VILLA, 9, -1.2, 200), put(VILLA, 9.2, 8.4, 110)]),
    ...many('villa_agave', 'villa_agave', [put(VILLA, -3.3, 9.0), put(VILLA, 3.3, 9.0), put(VILLA, 2.6, 2.4, 90)]),
    ...many('villa_bollard', 'villa_bollard', [[-1.5, 7.4], [1.5, 7.4], [-1.5, 5.2], [1.5, 5.2], [-1.5, 2.4]].map(([x, z]) => put(VILLA, x, z))),
  ];
}

/** Six to eight houses facing the southern cross street, along its two arms beyond the back lane. */
function crossHouses() {
  const out = [];
  const houses = [
    // (the villa's walls stop a house at the far end of the villa-side half of each arm: six houses)
    // [arm lon, side (+x / -x of the arm, looking to the pole), z along the arm, kind, wall, boards]
    [90, 1, -1.55, 'd', '#8fc3e0', [plate('D-1/03')]],
    [90, -1, -1.15, 'b', '#f0c8a0', [board('गोयल फ़्लोर मिल', 'GOYAL FLOUR MILL', CREAM, MAROON, INK)], { tarp_blue: MAROON }],
    [90, -1, 5.05, 'd', '#e3a6a8', [plate('D-1/04')]],
    [-90, 1, -1.55, 'd', '#c5d98f', [plate('D-2/01')]],
    [-90, 1, 4.6, 'b', '#d6a6c8', [board('मदर डेयरी', 'MILK · CURD · PANEER', BLUE, CREAM, YELLOW)], { tarp_blue: TEAL }],
    [-90, -1, -1.15, 'b', '#f2b48a', [board('बिट्टू टायर्स', 'PUNCTURE 24 HRS', YELLOW, INK, RED)], { tarp_blue: ORANGE }],
  ];
  houses.forEach(([lon, s, z, kind, wall, boards, paint], i) => {
    const arm = frame(-24.8 * M, lon, 180); // on the arm, facing the south pole
    out.push(building(`sx_${i}`, kind, put(arm, s * 6.8, z, -s * 90), wall, boards, paint));
  });
  out.push(
    { id: 'lamp_x2', asset: 'street_lamp', ...put(frame(-24.8 * M, 90, 180), 2.6, 0, -90) },
    { id: 'lamp_x3', asset: 'street_lamp', ...put(frame(-24.8 * M, -90, 180), -2.6, 0, 90) },
  );
  return out;
}

const mainN = (m, d, heading = 180) => north(m * M, d, heading); // m metres along his street from lon 0
const mainS = (m, d, heading = 0) => south(m * M, d, heading);

// partOf: the asset shares that placement's transform and joins its cut-away rules.
// A placement whose .glb is missing is skipped with a console warning.
export const LAYOUT = [
  // His building and what is in his room
  { id: 'home', asset: 'home', ...north(0, 10.4) },
  { id: 'room', asset: 'room', partOf: 'home' },

  // Outside his door
  { id: 'car', asset: 'car_cover', ...mainN(-9.6, 3.4, -90) },
  { id: 'postbox', asset: 'postbox', ...mainN(12, 4.15) },
  { id: 'pole', asset: 'pole', ...mainN(-5.6, 4.2) },
  { id: 'dustbin', asset: 'dustbin', ...mainN(-1.9, 4.15) },
  { id: 'bench_watch', asset: 'bench', ...mainN(-0.9, 5.95) }, // the watchman's, against the wall
  { id: 'cone_1', asset: 'cone', ...mainN(-12.6, 3.1, 0) },
  { id: 'cone_2', asset: 'cone', ...mainN(-12.0, 3.0, 40) },

  // His street, both sides: the rows with their galis, the tapri, the paan cabin, the old peepal, the milk booth,
  // the temple and the new baithaks
  ...NORTH,
  ...SOUTH,

  // Parked along the street: the cycles can be knocked over, the rest stand.
  // Parked the way they drove in, keeping left: east (heading about -90) on the north side, west (+90) on the south.
  { id: 'auto', asset: 'auto', ...mainS(13.6, 3.3, 90) },
  { id: 'auto_2', asset: 'auto', ...north(-131, 3.3, -90) },
  { id: 'auto_3', asset: 'auto', ...south(68, 3.3, 90), paint: { auto_green: '#2b6b3c' } }, // the parked auto.glb has no paint_body: its green is auto_green
  { id: 'scooter_0', asset: 'scooter', ...mainN(11.4, 3.4, -110), paint: { paint_body: '#7fc4b8' } },
  { id: 'scooter_1', asset: 'scooter', ...mainS(-16, 3.4, 70), paint: { paint_body: '#e8dcc0' } },
  { id: 'scooter_2', asset: 'scooter', ...north(128, 3.4, -100), paint: { paint_body: '#c23a3a' } },
  { id: 'bike_0', asset: 'bike', ...north(52, 3.3, -95), paint: { paint_body: '#232a4d' } },
  { id: 'bike_1', asset: 'bike', ...south(76, 3.3, 100), paint: { paint_body: '#c23a3a' } },
  { id: 'bike_2', asset: 'bike', ...north(-104, 3.3, -80), paint: { paint_body: '#2f7d4f' } },
  // parked along the kerb, clear of the line people walk (4.9 m from the middle: src/content/people.js `W`)
  { id: 'cycle_0', asset: 'cycle', ...mainS(17.4, 3.85, -80) },
  { id: 'cycle_3', asset: 'cycle', ...north(70, 3.85, 100), paint: { paint_body: '#7a2b3a' } },

  // Arrow boards to run into (they fall over)
  arrow('arrow_garden', mainS(2.6, 4.2), 'बाग़', 'GARDEN'), // east of the garden approach: a south-side board points west
  arrow('arrow_mandi', north(80, 4.2), 'मंडी', 'MARKET'),
  arrow('arrow_mandi_2', put(frame(11 * M, 90, 0), 2.6, 0, -90), 'मंडी', 'MARKET'),
  arrow('arrow_park', north(172, 4.2), 'पार्क', 'PARK'),
  arrow('arrow_mandir', south(112, 4.2), 'मंदिर', 'TEMPLE'),
  arrow('arrow_what', mainN(-13.4, 4.1), '???', 'UNDER THE COVER'),

  // Street lamps: the north side faces south, the south side faces north
  ...many('street_lamp', 'lamp_n', [3.5, 37, 86, 124, 166, -146, -98, -52].map((lon) => north(lon, 4.3))),
  ...many('street_lamp', 'lamp_s', [9, 52, 97, 141, -174, -127, -83, -38].map((lon) => south(lon, 4.3))),
  // ...and on the cross street, up to the market
  { id: 'lamp_x0', asset: 'street_lamp', ...put(frame(13 * M, 90, 0), -2.5, 0, 90) },
  { id: 'lamp_x1', asset: 'street_lamp', ...put(frame(13 * M, -90, 0), 2.5, 0, -90) },

  // Lamps along the back lanes, on the row side
  ...many('gali_lamp', 'lane_lamp_n', [-62, 23, 70, 108, -118].map((lon) => north(lon, 15.4, 0))),
  ...many('gali_lamp', 'lane_lamp_s', [-60, 22, 60, 118, -122].map((lon) => south(lon, 15.4, 180))),

  // Behind his building: a plot being built on straight behind his window, the water tower, the site to one side,
  // back-lane houses further along
  { id: 'plot_back', asset: 'plot_slab', ...north(2, 21.6, 180) },
  { id: 'plot_back_sand', asset: 'sand_pile', ...north(13.5, 21.2) },
  { id: 'plot_back_bricks', asset: 'brick_stack', ...north(12, 23.7, 70) },
  { id: 'plot_back_tasla', asset: 'tasla', ...north(8, 24.9, 30) },
  { id: 'plot_back_tree', asset: 'tree_b', ...north(14, 28.2, 200) },
  { id: 'water_tower', asset: 'water_tower', ...north(8, 34, 180), signs: { tower: board('WARD 17', 'जल है तो कल है', CREAM, INK, BLUE) } },
  ...site(),
  building('back_0', 'd', north(30, 22.8), '#86cfd6', [plate('B-3/04')]),
  building('back_1', 'b', north(50, 22.8), '#f0dc8c', [board('प्रेम प्रेस वाला', 'IRONING · ₹5 A PIECE', CREAM, INK, RED)], { tarp_blue: TEAL }),
  building('back_2', 'a', north(128, 22.8), '#e8907a', [plate('B-3/06')]),
  building('back_3', 'e', north(-130, 22.8), '#b9c8a0', [plate('B-3/09')]),

  // Compact frontages looking across both back lanes. The breaks lead to the parks and market.
  ...[
    [1, -150, '#b3b4d8'], [1, -112, '#f1bb89'], [1, -74, '#bbd9b7'], [1, -61, '#e79783'],
    [1, 66, '#86c5db'], [1, 106, '#ebacbe'], [1, 146, '#f1d27e'],
    [-1, -135, '#84bab3'], [-1, -51, '#e6b987'], [-1, -38, '#b9afcf'],
    [-1, 36, '#ebaa9b'], [-1, 49, '#9fcbd2'], [-1, 129, '#c1cd8b'],
  ].map(([s, lon, wall], i) => building(`baithak_${i}`, i % 2 ? 'j' : 'i', s > 0 ? north(lon, 21.55) : south(lon, 21.55),
    wall, [plate(`${s > 0 ? 'B' : 'D'}-4/${i + 11}`)], {
      navy: [TEAL, MAROON, INK, PLUM][i % 4], cloth_red: TARPS[i % TARPS.length],
      tarp_blue: TARPS[(i + 2) % TARPS.length],
    })),

  // The weekly market
  ...market(),

  // The children's park: swings, a slide, sand
  { id: 'play_gate', asset: 'park_gate', ...put(PLAYGROUND, 0, PLAYGROUND_R + 0.3), signs: { park: board('बाल उद्यान', "CHILDREN'S PARK", BLUE, CREAM, YELLOW) } },
  ...railing('play_fence', PLAYGROUND, PLAYGROUND_R),
  { id: 'swing', asset: 'swing', ...put(PLAYGROUND, -2.9, 0.4, 15) },
  { id: 'slide', asset: 'slide', ...put(PLAYGROUND, 2.8, -1.7, -35) },
  { id: 'seesaw', asset: 'seesaw', ...put(PLAYGROUND, -1.0, -3.6, 70) },
  { id: 'roundabout', asset: 'roundabout', ...put(PLAYGROUND, 2.1, 2.8) },
  { id: 'bin_penguin', asset: 'bin_penguin', ...put(PLAYGROUND, 1.4, 6.9, 20) },
  { id: 'football', asset: 'football', ...put(PLAYGROUND, -0.8, 4.6) },
  ...many('bench', 'play_bench', [70, 180, 290].map((deg) => ring(PLAYGROUND, 6.7, deg, 180))),
  ...many('park_lamp', 'play_lamp', [ring(PLAYGROUND, 7.3, 345, 180), ring(PLAYGROUND, 6.7, 150, 180)]),
  ...many('tree_a', 'play_neem', [40, 140, 220].map((deg, i) => ring(PLAYGROUND, 7.4, deg, i * 80))),
  ...many('tree_b', 'play_gulmohar', [110, 318].map((deg, i) => ring(PLAYGROUND, 7.3, deg, i * 130))),
  ...many('bush', 'play_bush', [20, 62, 128, 196, 250, 300].map((deg) => ring(PLAYGROUND, 7.9, deg))),

  // The garden opposite his building: a fountain in the middle, flowerbeds round it, a pavilion at the back
  { id: 'garden_gate', asset: 'park_gate', ...put(GARDEN, 0, GARDEN_R + 0.3), signs: { park: board('गुलमोहर बाग़', 'GULMOHAR GARDEN', GREEN, CREAM, YELLOW) } },
  ...railing('garden_fence', GARDEN, GARDEN_R),
  { id: 'fountain', asset: 'fountain', ...put(GARDEN, 0, 0) },
  { id: 'chhatri', asset: 'chhatri', ...put(GARDEN, 0, -7.2) },
  ...many('flowerbed', 'flowerbed', [45, 135, 225, 315].map((deg) => ring(GARDEN, 4.3, deg))),
  ...many('bench', 'garden_bench', [62, 118, 242, 298].map((deg) => ring(GARDEN, 6.6, deg, 180))),
  ...many('park_lamp', 'garden_lamp', [ring(GARDEN, 6.9, 24, 180), ring(GARDEN, 6.8, 152, 180), ring(GARDEN, 6.8, 262, 180)]),
  ...many('tree_a', 'garden_neem', [35, 140, 265].map((deg, i) => ring(GARDEN, 8.3, deg, i * 70))),
  ...many('tree_b', 'garden_gulmohar', [88, 212, 322].map((deg, i) => ring(GARDEN, 8.2, deg, i * 110))),
  ...many('bush', 'garden_bush', [14, 52, 108, 168, 192, 248, 288, 346].map((deg) => ring(GARDEN, 9.2, deg))),

  // The DKCC villa and the houses on the southern cross street
  ...villa(),
  ...crossHouses(),

  // Trees on the open ground: [metres from the equator (south negative), lon]
  ...[[26, 66], [27, -66], [25.3, 144], [25.6, -145], [31, 46], [25.6, -73],
    [-25.6, 43], [-25.6, -42], [-25.6, 129], [-22, -128], [-36, 60], [-36, -62], [-28, 152], [-28, -152]]
    .map(([m, lon], i) => ({ id: `tree_${i}`, asset: i % 2 ? 'tree_b' : 'tree_a', lat: m * M, lon, heading: (i * 67) % 360 })),
];

// Ground the shader paints under the parks and the market (render/ground.js). At most 16 discs and 40 paths.
// A disc: `ring` adds a path [radius, width] round it. A path runs straight between two spots.
// Kinds: grass, sand, paving, path, gali, dirt, lawn, stone.
const spot = (f, x, z) => [put(f, x, z).lat, put(f, x, z).lon];
const kerbOf = (g, m) => [(g.side === 'north' ? m : -m) * M, g.lon];
export const PATCHES = {
  discs: [
    { at: spot(GARDEN, 0, 0), radius: GARDEN_R, kind: 'grass', ring: [5.5, 1.4] },
    { at: spot(GARDEN, 0, 0), radius: 3.3, kind: 'paving' },
    { at: spot(PLAYGROUND, 0, 0), radius: PLAYGROUND_R, kind: 'grass' },
    { at: spot(PLAYGROUND, 0, -0.4), radius: 4.7, kind: 'sand' },
    { at: [-8 * M, LAYOUT.find((e) => e.id === 'mandir').lon], radius: 3.8, kind: 'paving' }, // the temple's forecourt
    { at: spot(SITE, 0, -1), radius: 9.2, kind: 'dirt' },
    { at: [21.6 * M, 2], radius: 4.2, kind: 'dirt' }, // the plot behind his window
    { at: spot(VILLA, 0, 0), radius: 9.8, kind: 'lawn' },
    { at: [9.4 * M, LAYOUT.find((e) => e.id === 'open_n_tree').lon], radius: 3.2, kind: 'grass' },
  ],
  paths: [
    // Stop paving at the end of each row. Keep the park gates and villa drive clear.
    { from: [KERB * M, 180], to: [LANE * M, 180], width: 2, kind: 'path' },
    { from: [-KERB * M, 0], to: [-LANE * M, 0], width: 2, kind: 'path' },
    { from: [-KERB * M, 180], to: [-LANE * M, 180], width: 2.4, kind: 'stone' },
    ...GALIS.map((g) => ({ from: kerbOf(g, g.from), to: kerbOf(g, g.to), width: g.width - 0.1, kind: 'gali' })),
    { from: spot(GARDEN, 0, 3.4), to: spot(GARDEN, 0, 12.8), width: 1.6, kind: 'path' }, // from the fountain out to the back lane
    { from: spot(GARDEN, -5.6, 0), to: spot(GARDEN, -3.3, 0), width: 1.4, kind: 'path' },
    { from: spot(GARDEN, 3.3, 0), to: spot(GARDEN, 5.6, 0), width: 1.4, kind: 'path' },
    { from: spot(GARDEN, 0, -3.3), to: spot(GARDEN, 0, -6.2), width: 1.4, kind: 'path' },
    { from: spot(PLAYGROUND, 0, 4.6), to: spot(PLAYGROUND, 0, 12.3), width: 1.6, kind: 'path' },
    // the villa: a stone walk from the gate to the door, a terrace across the front
    { from: spot(VILLA, 0, 11.5), to: spot(VILLA, 0, 1.4), width: 2.4, kind: 'stone' },
    { from: spot(VILLA, -9, 5.2), to: spot(VILLA, 8.6, 5.2), width: 5.2, kind: 'stone' },
    // the market street: trodden paving under the stalls
    ...[-20, -10, 0, 10].map((z) => ({ from: spot(MARKET, 0, z), to: spot(MARKET, 0, z + 10), width: 11, kind: 'paving' })),
  ],
};

// Where the cat first wakes, and where "street" respawns happen.
export const START = { placement: 'room', spawn: 'cat_bed' };
