// Who is awake at 02:17, where, how they look and what they say to the cat. Nobody spawns or leaves: they are all here all night.
// at: { placement, x, y, z, heading } in that placement's own frame (x right, y up, z front; heading in degrees
//     about up, 0 = facing the placement's front), or { lat, lon, heading } on open ground (0 = north).
//     It is where the FEET are: a sitting person's hips land a thigh's length (about 0.42 m) behind it.
//     A person inside a building says so with at.placement (they only notice a cat in that building).
// look: { paint: person colours (CONTRACT 8.5), wear: optional parts shown, scale (0.62 = a child) }. No two alike.
// pose: stand, sit, squat, sip, cook, sleep, phone, talk, sweep.
// walk: null, or { path: [[lat, lon], ...], speed (m/s), loop (false = walk back the same way), pause }; `at` is ignored.
//     Stops no more than about 12 m apart, so each straight leg stays on its pavement or lane.
// react (cat within `near` m, default 2, a meow within 5 m, or a poke): look, greet, shoo, startle, feed, ignore.
// lines: shown one after another in a small speech bubble. Fond, never crude.

import { GALIS, GARDEN, LAYOUT, M, MARKET, PLAYGROUND, frame, put } from './layout.js';

const W = 4.9 * M; // degrees of latitude: where people walk along his street, 4.9 m from its middle
const LANE = 17.2 * M; // the middle of the back lanes
const round = (f, r, deg, turn = 0) => put(f, r * Math.sin((deg * Math.PI) / 180), r * Math.cos((deg * Math.PI) / 180), deg + turn);
const byId = new Map(LAYOUT.map((e) => [e.id, e]));
/** x, z metres in a placement's own frame (x right, z front), as open ground: the layout test can check it. */
const near = (id, x, z, turn = 0) => {
  const e = byId.get(id);
  return put(frame(e.lat, e.lon, e.heading), x, z, turn);
};
/** On a bench, facing the way it faces: x along the seat (the cat's perch is at -0.5, so people sit at +0.4). */
const seat = (id, x = 0.4) => near(id, x, 0.42);
const galiLon = (id) => GALIS.find((g) => g.id === id).lon;
/** [lat, lon] stops along a circle of latitude from lon a to lon b (either way round), at most `step` degrees apart. */
const along = (lat, a, b, step = 12) => {
  const n = Math.max(1, Math.ceil(Math.abs(b - a) / step));
  return Array.from({ length: n + 1 }, (_, i) => [lat, a + ((b - a) * i) / n]);
};
/** Right round the planet on a circle of latitude, ending one step before the start (the loop closes it). */
const lap = (lat, step = 12) => along(lat, -180, 180, step).slice(0, -1);
const skin = { light: '#d9a57c', wheat: '#c68a5e', brown: '#9a6440', dark: '#7a4c30', pale: '#e0b48e' };

const GALI_SE = galiLon('gali_se');
const GALI_S0 = galiLon('gali_s0');

export const PEOPLE = [
  // ---- the tapri (counter along its front at z 0.9, bench outside on its right at x 2.05) ----
  {
    id: 'chaiwala',
    at: { placement: 'tapri', x: -0.4, y: 0.12, z: 0.35, heading: 0 },
    look: { paint: { p_skin: skin.brown, p_hair: '#1d1a1e', p_top: '#e9e2cf', p_bottom: '#4a4e6e', p_shoe: '#3a2a22', p_accent: '#d2553a' }, wear: ['hair_short', 'moustache', 'apron', 'cap'] },
    pose: 'cook',
    react: 'feed',
    lines: ['Aa gayi billi rani?', 'Doodh chahiye? Ruk zara.', 'Itni raat ko kahan ghoom rahi ho?', 'Chal, baith ja yahin.'],
  },
  {
    id: 'chai_man',
    at: { placement: 'tapri', x: 0.1, y: 0, z: 1.9, heading: 180 },
    look: { paint: { p_skin: skin.wheat, p_hair: '#2a2326', p_top: '#5b7fb8', p_bottom: '#2f3347', p_shoe: '#1f1f26', p_accent: '#8a6fb0' }, wear: ['hair_short', 'item_glass', 'sleeve_l', 'sleeve_r'] },
    pose: 'sip',
    react: 'look',
    lines: ['Arre, tu bhi jag rahi hai?', 'Chai nahi milegi, sorry yaar.', 'Kitni pyaari hai.'],
  },
  {
    id: 'bench_uncle',
    at: { placement: 'tapri', x: 2.45, y: 0, z: -0.05, heading: 90 },
    look: { paint: { p_skin: skin.light, p_hair: '#cfcac4', p_top: '#f0ead8', p_bottom: '#f0ead8', p_shoe: '#5a3c2a', p_accent: '#7d5a8c' }, wear: ['hair_bald_ring', 'moustache', 'glasses', 'shawl', 'skirt'] },
    pose: 'sit',
    react: 'greet',
    lines: ['Aao beta, aao.', 'Neend nahi aati na? Mujhe bhi nahi.', 'Billo, idhar aa.'],
  },

  // ---- his street ----
  {
    id: 'watchman',
    at: seat('bench_watch'), // on the bench by his door
    look: { paint: { p_skin: skin.dark, p_hair: '#1a1719', p_top: '#6b6f4a', p_bottom: '#6b6f4a', p_shoe: '#1f1b1a', p_accent: '#3b4a7a' }, wear: ['hair_short', 'moustache', 'cap', 'shawl'] },
    pose: 'sit',
    react: 'shoo',
    lines: ['Chal hatt, shaitaan!', 'Andar mat ghusna, haan?', 'Raat bhar yahi chakkar tera.'],
  },
  {
    // the halwai on his stool at Sharma Sweets: the cat is not getting behind his counter, or into his oil
    id: 'halwai',
    at: { placement: 'n_sweets', x: 2.95, y: 0.16, z: 3.3, heading: 0 },
    near: 3.2,
    look: { paint: { p_skin: skin.wheat, p_hair: '#d8d4cc', p_top: '#f4f1e6', p_bottom: '#f4f1e6', p_shoe: '#4a2e22', p_accent: '#e0a43a' }, wear: ['hair_bald_ring', 'moustache', 'apron', 'skirt'] },
    pose: 'sit',
    react: 'shoo',
    lines: ['Hatt! Garam tel hai!', 'Na na na, counter ke peeche nahi.', 'Jalebi tere liye nahi bani, billi.', 'Door se dekh. Door se.'],
  },
  {
    // the man at the second sweet shop has given up and dozed off on his stool
    id: 'annapurna_man',
    at: { placement: 's_annapurna', x: 2.95, y: 0.16, z: 3.3, heading: 0 },
    look: { paint: { p_skin: skin.brown, p_hair: '#1e1a1c', p_top: '#c9d6a3', p_bottom: '#3e3a52', p_shoe: '#2c221e', p_accent: '#c23a3a' }, wear: ['hair_short', 'beard', 'apron', 'sleeve_l', 'sleeve_r'] },
    pose: 'sleep',
    react: 'startle',
    lines: ['Haan ji, thali? ...oh, billi.', 'Main so nahi raha tha. Bilkul nahi.', 'Subah saat baje jalebi. Aana.'],
  },
  {
    id: 'walk_uncle',
    walk: { path: along(W, -40, 20), speed: 0.9, loop: false },
    look: { paint: { p_skin: skin.wheat, p_hair: '#bdb6ae', p_top: '#f2f0ea', p_bottom: '#3c4057', p_shoe: '#e8e4dc', p_accent: '#c43f4f' }, wear: ['hair_bald_ring', 'moustache', 'sleeve_l', 'sleeve_r'] },
    pose: 'stand',
    react: 'greet',
    lines: ['Good evening, billi ji.', 'Walk pe chalogi?', 'Sugar badh gayi, isliye walk.'],
  },
  {
    id: 'phone_boy',
    walk: { path: along(-W, 60, 140), speed: 1.1, loop: false },
    look: { paint: { p_skin: skin.light, p_hair: '#151316', p_top: '#2d2d33', p_bottom: '#4c6b9a', p_shoe: '#f2f2f2', p_accent: '#38b38a' }, wear: ['hair_short', 'glasses', 'item_phone'] },
    pose: 'phone',
    react: 'look',
    lines: ['Bro, ek billi aayi hai.', 'Ruk, photo lene de.', 'Haan haan, sun raha hoon...'],
  },
  {
    // crosses the street twice a lap: the traffic waits for her
    id: 'auntie_bag',
    walk: { path: [...along(W, -29.5, -8.5), ...along(-W, -8.5, -29.5)], speed: 0.8, loop: true }, // crosses clear of the covered car
    look: { paint: { p_skin: skin.brown, p_hair: '#1c181b', p_top: '#c2457a', p_bottom: '#e0a43a', p_shoe: '#6a3a2a', p_accent: '#f0c94a' }, wear: ['hair_bun', 'bindi', 'dupatta', 'skirt', 'item_bag'] },
    pose: 'stand',
    react: 'feed',
    lines: ['Haaye, kitni pyaari!', 'Ghar jaa, thand hai.', 'Kuch khaya ki nahi?'],
  },
  {
    id: 'sweeper',
    at: { lat: -W, lon: 62, heading: 20 },
    look: { paint: { p_skin: skin.brown, p_hair: '#191517', p_top: '#ff8a2a', p_bottom: '#3b4258', p_shoe: '#2b2320', p_accent: '#ff8a2a' }, wear: ['hair_long', 'headscarf', 'sleeve_l', 'sleeve_r', 'item_broom'] },
    pose: 'sweep',
    react: 'look',
    lines: ['Hatt ja, jhaadu lag rahi hai.', 'Kachra mat failana, haan.', 'Poori sadak meri hai, subah tak.'],
  },
  {
    // from her door to the mandir and back, slowly, all night
    id: 'old_lady',
    walk: { path: [[-5.2 * M, 74.1], ...along(-W, 78, 104), [-6.9 * M, 105.2]], speed: 0.5, pause: 3, loop: false },
    look: { paint: { p_skin: skin.pale, p_hair: '#e8e4de', p_top: '#f3efe6', p_bottom: '#f3efe6', p_shoe: '#8a6a52', p_accent: '#b8a46a' }, wear: ['hair_bun', 'glasses', 'shawl', 'skirt'] },
    pose: 'stand',
    react: 'feed',
    lines: ['Jai Mata Di, billo.', 'Prasad bacha hai, le.', 'Mere ghar bhi aaya kar.', 'Neend? Is umar mein? Hah.'],
  },
  {
    // laps the north pavement, right round the planet, for ever
    id: 'jogger',
    walk: { path: lap(W), speed: 2.3, pause: 0, loop: true },
    look: { paint: { p_skin: skin.wheat, p_hair: '#141214', p_top: '#e84a5f', p_bottom: '#1e2233', p_shoe: '#f5f5f0', p_accent: '#f5f5f0' }, wear: ['hair_short', 'sleeve_l'] },
    pose: 'stand',
    react: 'look',
    lines: ['Hah... hah... hi billi!', 'Ek aur round... bas ek.', 'Marathon hai Sunday ko!'],
  },
  {
    // street, up a gali, along the back lane, down another gali, the street again: round and round
    id: 'delivery_boy',
    walk: {
      path: [
        ...along(-W, GALI_S0, GALI_SE),
        [-9 * M, GALI_SE], [-13 * M, GALI_SE],
        ...along(-LANE, GALI_SE, GALI_S0),
        [-13 * M, GALI_S0], [-9 * M, GALI_S0],
      ],
      speed: 1.2,
      pause: 0.5,
      loop: true,
    },
    look: { paint: { p_skin: skin.brown, p_hair: '#1a1618', p_top: '#f07c1e', p_bottom: '#3a3a44', p_shoe: '#d8d8d0', p_accent: '#f07c1e' }, wear: ['hair_short', 'cap', 'item_bag', 'item_phone'] },
    pose: 'phone',
    react: 'look',
    lines: ['Address hi nahi mil raha yaar.', 'Gali number teen... ya chaar?', 'Tu jaanti hai B-1/08 kahan hai?'],
  },

  // ---- the gali and the back lanes ----
  {
    id: 'clothes_didi',
    at: { lat: 8.7 * M, lon: galiLon('gali_ne') - 0.2, heading: 180 }, // under the washing at the mouth of the gali
    look: { paint: { p_skin: skin.wheat, p_hair: '#1b1719', p_top: '#7a4ec2', p_bottom: '#e8b0c8', p_shoe: '#4a2a2a', p_accent: '#f2c230' }, wear: ['hair_long', 'bindi', 'dupatta', 'skirt', 'sleeve_l', 'sleeve_r'] },
    pose: 'talk',
    react: 'greet',
    lines: ['Kapde mat kheenchna, haan!', 'Raat ko hi sukhte hain, din mein jagah nahi.', 'Teri dum pe pani gira? Sorry.'],
  },
  {
    // asleep sitting on the edge of his charpai in the gali beside his building
    id: 'charpai_dada',
    at: near('gali_home_w_charpai_5', -0.5, -0.87, 180),
    look: { paint: { p_skin: skin.dark, p_hair: '#bcb6ae', p_top: '#ece6d0', p_bottom: '#5a6a8a', p_shoe: '#3a2a22', p_accent: '#a86a3a' }, wear: ['hair_bald_ring', 'beard', 'skirt', 'shawl'] },
    pose: 'sleep',
    react: 'startle',
    lines: ['Hain? Kaun? ...billi.', 'Zzz... chai... zzz.', 'Charpai pe jagah nahi hai, chal.'],
  },
  {
    // ironing in the doorway of his shop on the back lane
    id: 'press_wala',
    at: near('back_1', 1.2, 3.65),
    look: { paint: { p_skin: skin.brown, p_hair: '#262123', p_top: '#f2f2ec', p_bottom: '#6a5a3a', p_shoe: '#2a2220', p_accent: '#3a6ab0' }, wear: ['hair_short', 'moustache', 'vest'] },
    pose: 'cook',
    react: 'look',
    lines: ['Istri garam hai, door reh.', 'Paanch rupaye peece. Billi ke liye free.', 'Subah tak sau kapde. Chal, kaam kar.'],
  },
  {
    // Jaagte raho: walks the whole northern back lane with his lathi, round and round
    id: 'chowkidar',
    walk: { path: lap(LANE), speed: 0.6, pause: 2, loop: true },
    look: { paint: { p_skin: skin.dark, p_hair: '#d0cac2', p_top: '#4a5a7a', p_bottom: '#4a5a7a', p_shoe: '#1c1816', p_accent: '#c2a24a' }, wear: ['hair_short', 'moustache', 'turban', 'shawl', 'item_stick'] },
    pose: 'stand',
    react: 'greet',
    lines: ['Jaagte raho!', 'Tu bhi duty pe hai kya?', 'Sab theek hai, billi. Sab theek.', 'Thak. Thak. Jaagte rahooo!'],
  },
  {
    // the milkman, early: laps the southern back lane
    id: 'doodhwala',
    walk: { path: lap(-LANE), speed: 1.0, pause: 1, loop: true },
    look: { paint: { p_skin: skin.wheat, p_hair: '#1e1a1a', p_top: '#e6e0c8', p_bottom: '#e6e0c8', p_shoe: '#5a3a28', p_accent: '#d8d0b0' }, wear: ['hair_short', 'turban', 'moustache', 'skirt', 'item_bag'] },
    pose: 'stand',
    react: 'feed',
    lines: ['Doodh chahiye? Paise kaun dega?', 'Ek boond. Bas ek.', 'Abhi toh jaldi hai, phir bhi late hoon.'],
  },

  // ---- the construction site behind his building ----
  {
    id: 'mazdoor',
    at: { placement: 'site', x: 1.75, y: 0.1, z: 2.3, heading: 0 },
    look: { paint: { p_skin: skin.dark, p_hair: '#181416', p_top: '#8a7a5a', p_bottom: '#4a4a3a', p_shoe: '#3a3026', p_accent: '#f2c230' }, wear: ['hair_short', 'helmet', 'vest', 'item_tasla'] },
    pose: 'stand',
    react: 'look',
    lines: ['Ret mein mat lotna, haan.', 'Thekedaar ko mat batana main ruka tha.', 'Lift mein baithegi? Chal, ghuma deta hoon.'],
  },
  {
    // on the first floor, squatting by the edge with his tea
    id: 'mistri',
    at: { placement: 'site', x: -1.2, y: 3.1, z: 3.0, heading: 0 },
    look: { paint: { p_skin: skin.brown, p_hair: '#2a2426', p_top: '#5a7a9a', p_bottom: '#6a5a4a', p_shoe: '#2a2420', p_accent: '#ff8a2a' }, wear: ['hair_short', 'beard', 'helmet', 'vest'] },
    pose: 'squat',
    react: 'greet',
    lines: ['Upar kaise aayi tu?', 'Dhyaan se, kinara hai.', 'Ye wala ghar mera hai. Bana raha hoon, rehna kisi aur ko hai.'],
  },

  // ---- the market over the north pole ----
  {
    id: 'market_didi',
    at: put(MARKET, -0.6, 7, 90), // the two of them in the middle of the market street, face to face
    look: { paint: { p_skin: skin.wheat, p_hair: '#201b1d', p_top: '#2f8f8a', p_bottom: '#2f8f8a', p_shoe: '#5a3328', p_accent: '#e46b3c' }, wear: ['hair_long', 'bindi', 'dupatta', 'skirt'] },
    pose: 'talk',
    react: 'look',
    lines: ['Dekh, billi aayi.', 'Shh, sab sun lenge.', 'Bhaav-taav kal karenge, aaj sirf gossip.'],
  },
  {
    id: 'market_bhabhi',
    at: put(MARKET, 0.6, 7, -90),
    look: { paint: { p_skin: skin.dark, p_hair: '#171416', p_top: '#e8c547', p_bottom: '#8a3b6a', p_shoe: '#3b2620', p_accent: '#8a3b6a' }, wear: ['hair_bun', 'headscarf', 'skirt', 'item_bag'] },
    pose: 'talk',
    react: 'greet',
    lines: ['Aaja, aaja, darr mat.', 'Iski bhi apni kahani hai.', 'Itni raat ko mandi mein? Hum jaise hi ho.'],
  },
  {
    id: 'snack_seller',
    at: put(MARKET, 4.5, -8, -90), // behind the snack stall (east row, slot -8)
    look: { paint: { p_skin: skin.brown, p_hair: '#1b1719', p_top: '#d8d2c0', p_bottom: '#3d6e4f', p_shoe: '#2a1f1a', p_accent: '#f2f2ea' }, wear: ['hair_short', 'beard', 'turban', 'apron'] },
    pose: 'cook',
    react: 'feed',
    lines: ['Ek samosa? Mazaak kar raha hoon.', 'Mandi band, rani. Kal aana.', 'Chutney bachi hai, par tere liye nahi.'],
  },
  {
    id: 'sabzi_amma',
    at: put(MARKET, -4.5, -16, 90), // squatting behind her vegetables (west row, slot -16)
    look: { paint: { p_skin: skin.dark, p_hair: '#d4cec6', p_top: '#2f6a3a', p_bottom: '#c26a2a', p_shoe: '#4a3022', p_accent: '#e8c547' }, wear: ['hair_bun', 'bindi', 'headscarf', 'skirt'] },
    pose: 'squat',
    react: 'feed',
    lines: ['Tamatar nahi khaati tu, pata hai.', 'Dhaniya free hai. Tere liye bhi.', 'Chal, bhaag, grahak aayega.'],
  },
  {
    // asleep on his sacks beside his fruit (west row, slot -8)
    id: 'phal_wala',
    at: put(MARKET, -2.63, -8, 90),
    look: { paint: { p_skin: skin.wheat, p_hair: '#1a1517', p_top: '#c2a27a', p_bottom: '#2a4a3a', p_shoe: '#3a2a20', p_accent: '#6a8a3a' }, wear: ['hair_short', 'moustache', 'shawl', 'skirt'] },
    pose: 'sleep',
    react: 'startle',
    lines: ['Kela le jaa... zzz.', 'Haan, haan, saath rupaye kilo.', 'Tu phir aa gayi?'],
  },
  {
    id: 'choodi_wali',
    at: put(MARKET, -4.5, 12, 90), // behind the cloth and bangle stall (west row, slot 12)
    look: { paint: { p_skin: skin.light, p_hair: '#1d181a', p_top: '#d2557a', p_bottom: '#5a2a6a', p_shoe: '#6a3a3a', p_accent: '#f0c94a' }, wear: ['hair_long', 'bindi', 'dupatta', 'skirt', 'sleeve_l', 'sleeve_r'] },
    pose: 'stand',
    react: 'greet',
    lines: ['Laal choodi tere pe jachegi.', 'Pachaas ki darjan. Fixed.', 'Sun, chhan-chhan, kitni pyaari awaaz.'],
  },
  {
    // a late shopper walking the market street up and down, never buying
    id: 'late_shopper',
    walk: { path: [put(MARKET, 1.5, -17), put(MARKET, 1.5, -8), put(MARKET, 1.5, 2), put(MARKET, 1.5, 11), put(MARKET, 1.5, 17)].map((p) => [p.lat, p.lon]), speed: 0.6, pause: 4, loop: false },
    look: { paint: { p_skin: skin.wheat, p_hair: '#2a2224', p_top: '#3a6a9a', p_bottom: '#c8b88a', p_shoe: '#5a3a2a', p_accent: '#d2553a' }, wear: ['hair_short', 'glasses', 'item_bag'] },
    pose: 'stand',
    react: 'look',
    lines: ['Sab band hai kya?', 'Bas dekh raha hoon, bhaiya.', 'Tu bhi window shopping?'],
  },
  {
    // the porter, from the west gate to the carts and back
    id: 'palledar',
    walk: { path: [put(MARKET, -1.6, -18), put(MARKET, -1.6, -9), put(MARKET, -1.6, 0), put(MARKET, -1.6, 8)].map((p) => [p.lat, p.lon]), speed: 0.9, pause: 2.5, loop: false },
    look: { paint: { p_skin: skin.dark, p_hair: '#161214', p_top: '#b84a3a', p_bottom: '#3a3a2a', p_shoe: '#2a221c', p_accent: '#e8dcc0' }, wear: ['hair_short', 'turban', 'beard', 'sleeve_r'] },
    pose: 'stand',
    react: 'ignore',
    lines: ['Side! Side! Bori aa rahi hai!', 'Haan, haan, dekh liya.', 'Pachaas kilo, billi. Tu utha ke dikha.'],
  },

  // ---- the children's park, far side ----
  {
    id: 'sleeper',
    at: seat('play_bench_1'),
    look: { paint: { p_skin: skin.dark, p_hair: '#1a1719', p_top: '#7a8fb0', p_bottom: '#3a3a4a', p_shoe: '#2a2322', p_accent: '#c9b27a' }, wear: ['hair_short', 'beard', 'shawl'] },
    pose: 'sleep',
    react: 'startle',
    lines: ['Kaun hai? ...achha, tu.', 'Haaye, dara diya!', 'So ja, billi, so ja.'],
  },
  {
    // on the right-hand swing, feet dangling
    id: 'swing_kid',
    at: { placement: 'swing', x: 0.65, y: 0.22, z: 0.28, heading: 0 },
    look: { paint: { p_skin: skin.light, p_hair: '#1a1618', p_top: '#f2c230', p_bottom: '#c23a5a', p_shoe: '#2f6fc0', p_accent: '#f2c230' }, wear: ['hair_long', 'bindi'], scale: 0.62 },
    pose: 'sit',
    react: 'greet',
    lines: ['Dhakka de na!', 'Main sabse upar jaati hoon.', 'Papa so gaye, main nahi.'],
  },

  // ---- the garden opposite his building ----
  {
    // should be in bed: runs laps round the fountain
    id: 'child',
    walk: { path: [0, 60, 120, 180, 240, 300].map((deg) => [round(GARDEN, 3.4, deg).lat, round(GARDEN, 3.4, deg).lon]), speed: 1.4, pause: 1.5, loop: true },
    look: { paint: { p_skin: skin.wheat, p_hair: '#1a1618', p_top: '#ef6b4a', p_bottom: '#3a5f9e', p_shoe: '#f4d03f', p_accent: '#5fc0d8' }, wear: ['hair_short'], scale: 0.62 },
    pose: 'stand',
    react: 'greet',
    lines: ['Billi! Billi!', 'Mummy ko mat batana.', 'Ek baar pakadne do na.'],
  },
  {
    id: 'grandfather',
    at: seat('garden_bench_2'),
    look: { paint: { p_skin: skin.light, p_hair: '#e4e0da', p_top: '#8c7a5a', p_bottom: '#ece6d6', p_shoe: '#4a3426', p_accent: '#556b8a' }, wear: ['hair_bald_ring', 'beard', 'glasses', 'shawl', 'skirt'] },
    pose: 'sit',
    react: 'greet',
    lines: ['Aaram se, beta.', 'Hum dono hi jaage hain.', 'Chaand dekha aaj?'],
  },

  // ---- the DKCC villa ----
  {
    // the guard outside the gate (stands until the layout gives him a chair)
    id: 'villa_guard',
    at: near('villa_gate', -2.75, 0.95),
    look: { paint: { p_skin: skin.brown, p_hair: '#1c1819', p_top: '#7a6a4a', p_bottom: '#7a6a4a', p_shoe: '#141212', p_accent: '#c23a3a' }, wear: ['hair_short', 'moustache', 'cap', 'sleeve_l', 'sleeve_r'] },
    pose: 'stand',
    react: 'shoo',
    lines: ['Private property hai, madam.', 'Andar sirf invitation se.', 'Theek hai, theek hai, ek chakkar. Jaldi.'],
  },
];
