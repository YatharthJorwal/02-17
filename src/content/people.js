// Who is awake at 02:17, where, how they look and what they say to the cat. First draft: the lead places them.
// at: { placement, x, y, z, heading } in that placement's own frame (x right, y up, z front; heading in degrees
//     about up, 0 = facing the placement's front), or { lat, lon, heading } on open ground (0 = north).
//     It is where the FEET are: a sitting person's hips land a thigh's length behind it.
// look: { paint: person colours (CONTRACT 8.5), wear: optional parts shown, scale (0.62 = a child) }.
// pose: stand, sit, squat, sip, cook, sleep, phone, talk, sweep.
// walk: null, or { path: [[lat, lon], ...], speed (m/s), loop (false = walk back the same way) }; `at` is ignored.
// react (cat within 2 m, a meow within 5 m, or a poke): look, greet, shoo, startle, feed, ignore.
// lines: shown one after another in a small speech bubble. Fond, never crude.

import { GARDEN, MARKET, PLAYGROUND, put } from './layout.js';

const WALK = 8.26; // degrees of latitude: where people walk along his street, 4.9 m from its middle
const round = (frame, r, deg, turn = 0) => put(frame, r * Math.sin((deg * Math.PI) / 180), r * Math.cos((deg * Math.PI) / 180), deg + turn);
const skin = { light: '#d9a57c', wheat: '#c68a5e', brown: '#9a6440', dark: '#7a4c30' };

export const PEOPLE = [
  // The tapri (counter along its front at z 0.9, bench outside on its right at x 2.05)
  {
    id: 'chaiwala',
    at: { placement: 'tapri', x: -0.4, y: 0, z: 0.35, heading: 0 },
    look: { paint: { p_skin: skin.brown, p_hair: '#1d1a1e', p_top: '#e9e2cf', p_bottom: '#4a4e6e', p_shoe: '#3a2a22', p_accent: '#d2553a' }, wear: ['hair_short', 'moustache', 'apron', 'cap'] },
    pose: 'cook',
    react: 'feed',
    lines: ['Aa gayi billi rani?', 'Doodh chahiye? Ruk zara.', 'Itni raat ko kahan ghoom rahi ho?', 'Chal, baith ja yahin.'],
  },
  {
    id: 'chai_man',
    at: { placement: 'tapri', x: -0.6, y: 0, z: 1.9, heading: 180 },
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

  // The watchman by the buildings across the street
  {
    id: 'watchman',
    at: { lat: 9.27, lon: -1.5, heading: 180 }, // on the bench by his door (layout.js bench_watch)
    look: { paint: { p_skin: skin.dark, p_hair: '#1a1719', p_top: '#6b6f4a', p_bottom: '#6b6f4a', p_shoe: '#1f1b1a', p_accent: '#3b4a7a' }, wear: ['hair_short', 'moustache', 'cap', 'shawl'] },
    pose: 'sit',
    react: 'shoo',
    lines: ['Chal hatt, shaitaan!', 'Andar mat ghusna, haan?', 'Raat bhar yahi chakkar tera.'],
  },

  // Walkers on the main street's pavements
  {
    id: 'walk_uncle',
    walk: { path: [[WALK, -40], [WALK, -10], [WALK, 20]], speed: 0.9, loop: false },
    look: { paint: { p_skin: skin.wheat, p_hair: '#bdb6ae', p_top: '#f2f0ea', p_bottom: '#3c4057', p_shoe: '#e8e4dc', p_accent: '#c43f4f' }, wear: ['hair_bald_ring', 'moustache', 'sleeve_l', 'sleeve_r'] },
    pose: 'stand',
    react: 'greet',
    lines: ['Good evening, billi ji.', 'Walk pe chalogi?', 'Sugar badh gayi, isliye walk.'],
  },
  {
    id: 'phone_boy',
    walk: { path: [[-WALK, 60], [-WALK, 100], [-WALK, 140]], speed: 1.1, loop: false },
    look: { paint: { p_skin: skin.light, p_hair: '#151316', p_top: '#2d2d33', p_bottom: '#4c6b9a', p_shoe: '#f2f2f2', p_accent: '#38b38a' }, wear: ['hair_short', 'glasses', 'item_phone'] },
    pose: 'phone',
    react: 'look',
    lines: ['Bro, ek billi aayi hai.', 'Ruk, photo lene de.', 'Haan haan, sun raha hoon...'],
  },
  {
    // crosses the street twice a lap: the traffic waits for her
    id: 'auntie_bag',
    walk: { path: [[WALK, -22], [WALK, -6], [-WALK, -6], [-WALK, -22]], speed: 0.8, loop: true },
    look: { paint: { p_skin: skin.brown, p_hair: '#1c181b', p_top: '#c2457a', p_bottom: '#e0a43a', p_shoe: '#6a3a2a', p_accent: '#f0c94a' }, wear: ['hair_bun', 'bindi', 'dupatta', 'skirt', 'item_bag'] },
    pose: 'stand',
    react: 'feed',
    lines: ['Haaye, kitni pyaari!', 'Ghar jaa, thand hai.', 'Kuch khaya ki nahi?'],
  },

  // The market at the north pole
  {
    id: 'market_didi',
    at: put(MARKET, -0.6, 7, 90), // the two of them in the middle of the market street, face to face
    look: { paint: { p_skin: skin.wheat, p_hair: '#201b1d', p_top: '#2f8f8a', p_bottom: '#2f8f8a', p_shoe: '#5a3328', p_accent: '#e46b3c' }, wear: ['hair_long', 'bindi', 'dupatta', 'skirt'] },
    pose: 'talk',
    react: 'look',
    lines: ['Dekh, billi aayi.', 'Shh, sab sun lenge.'],
  },
  {
    id: 'market_bhabhi',
    at: put(MARKET, 0.6, 7, -90),
    look: { paint: { p_skin: skin.dark, p_hair: '#171416', p_top: '#e8c547', p_bottom: '#8a3b6a', p_shoe: '#3b2620', p_accent: '#8a3b6a' }, wear: ['hair_bun', 'headscarf', 'skirt', 'item_bag'] },
    pose: 'talk',
    react: 'greet',
    lines: ['Aaja, aaja, darr mat.', 'Iski bhi apni kahani hai.'],
  },
  {
    id: 'snack_seller',
    at: put(MARKET, 4.75, -9.2, -90), // behind the snack stall (layout.js market(): east row, third slot)
    look: { paint: { p_skin: skin.brown, p_hair: '#1b1719', p_top: '#d8d2c0', p_bottom: '#3d6e4f', p_shoe: '#2a1f1a', p_accent: '#f2f2ea' }, wear: ['hair_short', 'beard', 'turban', 'apron'] },
    pose: 'cook',
    react: 'feed',
    lines: ['Ek samosa? Mazaak kar raha hoon.', 'Mandi band, rani. Kal aana.'],
  },

  // The park in the south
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
    at: round(GARDEN, 8.18, 62, 180), // on a garden bench
    look: { paint: { p_skin: skin.light, p_hair: '#e4e0da', p_top: '#8c7a5a', p_bottom: '#ece6d6', p_shoe: '#4a3426', p_accent: '#556b8a' }, wear: ['hair_bald_ring', 'beard', 'glasses', 'shawl', 'skirt'] },
    pose: 'sit',
    react: 'greet',
    lines: ['Aaram se, beta.', 'Hum dono hi jaage hain.', 'Chaand dekha aaj?'],
  },

  // Asleep on a bench, far side
  {
    id: 'sleeper',
    at: round(PLAYGROUND, 8.98, 180, 180), // on the bench at the back of the park
    look: { paint: { p_skin: skin.dark, p_hair: '#1a1719', p_top: '#7a8fb0', p_bottom: '#3a3a4a', p_shoe: '#2a2322', p_accent: '#c9b27a' }, wear: ['hair_short', 'beard', 'shawl'] },
    pose: 'sleep',
    react: 'startle',
    lines: ['Kaun hai? ...achha, tu.', 'Haaye, dara diya!', 'So ja, billi, so ja.'],
  },

  // Sweeping the street before anyone wakes
  {
    id: 'sweeper',
    at: { lat: -6.6, lon: 66, heading: 20 },
    look: { paint: { p_skin: skin.brown, p_hair: '#191517', p_top: '#ff8a2a', p_bottom: '#3b4258', p_shoe: '#2b2320', p_accent: '#ff8a2a' }, wear: ['hair_long', 'headscarf', 'sleeve_l', 'sleeve_r'] },
    pose: 'sweep',
    react: 'look',
    lines: ['Hatt ja, jhaadu lag rahi hai.', 'Kachra mat failana, haan.'],
  },
];
