// Who is awake at 02:17, where, how they look and what they say to the cat. Nobody spawns or leaves: they are all here all night.
// at: { placement, x, y, z, heading } in that placement's own frame (x right, y up, z front; heading in degrees
//     about up, 0 = facing the placement's front), or { lat, lon, heading } on open ground (0 = north).
//     It is where the FEET are: a sitting person's hips land a thigh's length (about 0.42 m) behind it.
//     A person inside a building says so with at.placement (they only notice a cat in that building).
// look: { paint: person colours (CONTRACT 8.5), wear: optional parts shown, scale (0.62 = a child) }. No two alike.
// pose: stand, sit, squat, sip, cook, lock, sleep, phone, talk, sweep.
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
const GARDEN_APPROACH = 0;

export const THEFT_LINES = [
  'Arre, meri machhli! Pakdo usko!',
  'Phir se? Aaj toh main dekh bhi raha tha!',
  'Kal se tera photo lagaunga. Udhaar band!',
];

export const PEOPLE = [
  // ---- the tapri (counter along its front at z 0.9, bench outside on its right at x 2.05) ----
  {
    id: 'chaiwala',
    at: { placement: 'tapri', x: -0.4, y: 0.12, z: 0.35, heading: 0 },
    look: { paint: { p_skin: skin.brown, p_hair: '#1d1a1e', p_top: '#e9e2cf', p_bottom: '#4a4e6e', p_shoe: '#3a2a22', p_accent: '#d2553a' }, wear: ['hair_short', 'moustache', 'apron', 'cap'] },
    pose: 'cook',
    react: 'feed',
    lines: ['Aaj bhi do cutting? Ek teri, ek meri?', 'Tere liye katori dho ke rakhi hai.', 'Kal se tera bhi khaata khol doon?'],
  },
  {
    id: 'chai_man',
    at: { placement: 'tapri', x: 0.1, y: 0, z: 1.9, heading: 180 },
    look: { paint: { p_skin: skin.wheat, p_hair: '#2a2326', p_top: '#5b7fb8', p_bottom: '#2f3347', p_shoe: '#1f1f26', p_accent: '#8a6fb0' }, wear: ['hair_short', 'item_glass', 'sleeve_l', 'sleeve_r'] },
    pose: 'sip',
    react: 'look',
    lines: ['Ghar pe bola tha bas ek chai.', 'Ye teesri hai. Tu rehne de.', 'Tu bhi chup, main bhi chup.'],
  },
  {
    id: 'bench_uncle',
    at: { placement: 'tapri', x: 2.45, y: 0, z: -0.05, heading: 90 },
    look: { paint: { p_skin: skin.light, p_hair: '#cfcac4', p_top: '#f0ead8', p_bottom: '#f0ead8', p_shoe: '#5a3c2a', p_accent: '#7d5a8c' }, wear: ['hair_bald_ring', 'moustache', 'glasses', 'shawl', 'skirt'] },
    pose: 'sit',
    react: 'greet',
    lines: ['Aa, akhbaar pe baith. Bench thandi hai.', 'Kal ki khabar hai. Aaraam se baith.', 'Tere uthne pe hi sports page milega.'],
  },

  // ---- his street ----
  {
    id: 'watchman',
    at: seat('bench_watch'), // on the bench by his door
    look: { paint: { p_skin: skin.dark, p_hair: '#1a1719', p_top: '#6b6f4a', p_bottom: '#6b6f4a', p_shoe: '#1f1b1a', p_accent: '#3b4a7a' }, wear: ['hair_short', 'moustache', 'cap', 'shawl'] },
    pose: 'sit',
    react: 'shoo',
    lines: ['Register mein kya likhun? Chaar pair, bina ID?', 'Teri entry toh hai. Exit kab hui?', 'Chal, aaj se night shift aadhi teri.'],
  },
  {
    // the halwai on his stool at Sharma Sweets: the cat is not getting behind his counter, or into his oil
    id: 'halwai',
    at: { placement: 'n_sweets', x: 2.95, y: 0.16, z: 3.3, heading: 0 },
    near: 3.2,
    look: { paint: { p_skin: skin.wheat, p_hair: '#d8d4cc', p_top: '#f4f1e6', p_bottom: '#f4f1e6', p_shoe: '#4a2e22', p_accent: '#e0a43a' }, wear: ['hair_bald_ring', 'moustache', 'apron', 'skirt'] },
    pose: 'sit',
    react: 'shoo',
    lines: ['Garam hai! Moonchhein sambhaal.', 'Teri dum jaisi jalebi ban gayi, dekh.', 'Aaj pehli baar koi khushboo se hi khush hai.'],
  },
  {
    // the man at the second sweet shop has given up and dozed off on his stool
    id: 'annapurna_man',
    at: { placement: 's_annapurna', x: 2.95, y: 0.16, z: 3.3, heading: 0 },
    look: { paint: { p_skin: skin.brown, p_hair: '#1e1a1c', p_top: '#c9d6a3', p_bottom: '#3e3a52', p_shoe: '#2c221e', p_accent: '#c23a3a' }, wear: ['hair_short', 'beard', 'apron', 'sleeve_l', 'sleeve_r'] },
    pose: 'sleep',
    react: 'startle',
    lines: ['Haan ji, kitne log? ...Achha, tu hai.', 'Aankh lagi thi. Sapne mein bhi bill bana raha tha.', 'Woh kone waali kursi khaali hai. So ja.'],
  },
  {
    id: 'walk_uncle',
    walk: { path: along(W, -40, 20), speed: 0.9, loop: false },
    look: { paint: { p_skin: skin.wheat, p_hair: '#bdb6ae', p_top: '#f2f0ea', p_bottom: '#3c4057', p_shoe: '#e8e4dc', p_accent: '#c43f4f' }, wear: ['hair_bald_ring', 'moustache', 'sleeve_l', 'sleeve_r'] },
    pose: 'stand',
    react: 'greet',
    lines: ['Tu bhi khaane ke baad walk pe nikli?', 'Do chakkar park ke, ek jalebi waale ka.', 'Ghar pe bas park bolna.'],
  },
  {
    id: 'phone_boy',
    walk: { path: along(-W, 60, 140), speed: 1.1, loop: false },
    look: { paint: { p_skin: skin.light, p_hair: '#151316', p_top: '#2d2d33', p_bottom: '#4c6b9a', p_shoe: '#f2f2f2', p_accent: '#38b38a' }, wear: ['hair_short', 'glasses', 'item_phone'] },
    pose: 'phone',
    react: 'look',
    lines: ['Ek sec, video call pe kisi ko milwata hoon.', 'Camera dekh na. Bas ek baar.', 'Haan Maa, isi ko doodh deta hoon.'],
  },
  {
    // crosses the street twice a lap: the traffic waits for her
    id: 'auntie_bag',
    walk: { path: [...along(W, -29.5, -8.5), ...along(-W, -8.5, -29.5)], speed: 0.8, loop: true }, // crosses clear of the covered car
    look: { paint: { p_skin: skin.brown, p_hair: '#1c181b', p_top: '#c2457a', p_bottom: '#e0a43a', p_shoe: '#6a3a2a', p_accent: '#f0c94a' }, wear: ['hair_bun', 'bindi', 'dupatta', 'skirt', 'item_bag'] },
    pose: 'stand',
    react: 'feed',
    lines: ['Thaili ki awaaz aayi aur tu haazir!', 'Ismein toh lauki hai, beta.', 'Achha ji, ab pehchaanti bhi nahi?'],
  },
  {
    id: 'sweeper',
    at: { lat: -W, lon: 62, heading: 20 },
    look: { paint: { p_skin: skin.brown, p_hair: '#191517', p_top: '#ff8a2a', p_bottom: '#3b4258', p_shoe: '#2b2320', p_accent: '#ff8a2a' }, wear: ['hair_long', 'headscarf', 'sleeve_l', 'sleeve_r', 'item_broom'] },
    pose: 'sweep',
    react: 'look',
    lines: ['Abhi pocha lagaya tha, madam.', 'Ek, do, teen... chaaron pair zaroori the?', 'Chal, ab design poora kar de.'],
  },
  {
    // from her door to the mandir and back, slowly, all night
    id: 'old_lady',
    walk: { path: [[-5.2 * M, 74.1], ...along(-W, 78, 104), [-6.9 * M, 105.2]], speed: 0.5, pause: 3, loop: false },
    look: { paint: { p_skin: skin.pale, p_hair: '#e8e4de', p_top: '#f3efe6', p_bottom: '#f3efe6', p_shoe: '#8a6a52', p_accent: '#b8a46a' }, wear: ['hair_bun', 'glasses', 'shawl', 'skirt'] },
    pose: 'stand',
    react: 'feed',
    lines: ['Aaj mere saath mandir tak chalegi?', 'Roz yahin milti hai. Naam toh bata.', 'Main tujhe Misri bulaungi. Theek?'],
  },
  {
    // laps the north pavement, right round the planet, for ever
    id: 'jogger',
    walk: { path: lap(W), speed: 2.3, pause: 0, loop: true },
    look: { paint: { p_skin: skin.wheat, p_hair: '#141214', p_top: '#e84a5f', p_bottom: '#1e2233', p_shoe: '#f5f5f0', p_accent: '#f5f5f0' }, wear: ['hair_short', 'sleeve_l'] },
    pose: 'stand',
    react: 'look',
    lines: ['Race? Us khambe tak.', 'Arre, deewar se jaana cheating hai!', 'Phir se. Is baar meri gali mein.'],
  },
  {
    // street, up a gali, along the back lane, down another gali, the street again: round and round
    id: 'delivery_boy',
    walk: {
      path: [
        ...along(-W, GARDEN_APPROACH, GALI_SE),
        [-9 * M, GALI_SE], [-13 * M, GALI_SE],
        ...along(-LANE, GALI_SE, GARDEN_APPROACH),
        [-13 * M, GARDEN_APPROACH], [-9 * M, GARDEN_APPROACH],
      ],
      speed: 1.2,
      pause: 0.5,
      loop: true,
    },
    look: { paint: { p_skin: skin.brown, p_hair: '#1a1618', p_top: '#f07c1e', p_bottom: '#3a3a44', p_shoe: '#d8d8d0', p_accent: '#f07c1e' }, wear: ['hair_short', 'cap', 'item_bag', 'item_phone'] },
    pose: 'phone',
    react: 'look',
    lines: ['B-1/08 kidhar hai, boss?', 'Bola tha peela ghar. Paanch peele ghar hain!', 'Phone bhi nahi utha rahe. Tu hi bell baja de.'],
  },

  // ---- the gali and the back lanes ----
  {
    id: 'clothes_didi',
    at: { lat: 8.7 * M, lon: galiLon('gali_ne') - 0.2, heading: 180 }, // under the washing at the mouth of the gali
    look: { paint: { p_skin: skin.wheat, p_hair: '#1b1719', p_top: '#7a4ec2', p_bottom: '#e8b0c8', p_shoe: '#4a2a2a', p_accent: '#f2c230' }, wear: ['hair_long', 'bindi', 'dupatta', 'skirt', 'sleeve_l', 'sleeve_r'] },
    pose: 'talk',
    react: 'greet',
    lines: ['Meri doosri juraab dekhi hai?', 'Kal tere paas isi rang ki thi.', 'Chal, dono rakh le. Ab mera kya kaam.'],
  },
  {
    // asleep sitting on the edge of his charpai in the gali beside his building
    id: 'charpai_dada',
    at: near('gali_home_w_charpai_4', -0.5, -0.87, 180),
    look: { paint: { p_skin: skin.dark, p_hair: '#bcb6ae', p_top: '#ece6d0', p_bottom: '#5a6a8a', p_shoe: '#3a2a22', p_accent: '#a86a3a' }, wear: ['hair_bald_ring', 'beard', 'skirt', 'shawl'] },
    pose: 'sleep',
    react: 'startle',
    lines: ['Kaun? ...Achha, tu. Aa ja.', 'Pairon ki taraf. Takiya mera hai.', 'Phir se main hi kone mein aa gaya.'],
  },
  {
    // Checking the padlock in the centre of the shutter.
    id: 'press_wala',
    at: near('back_1', -0.2, 3.54, -173),
    look: { paint: { p_skin: skin.brown, p_hair: '#262123', p_top: '#f2f2ec', p_bottom: '#6a5a3a', p_shoe: '#2a2220', p_accent: '#3a6ab0' }, wear: ['hair_short', 'moustache', 'vest'] },
    pose: 'lock',
    react: 'look',
    lines: ['Bas, taala laga loon, phir chalte hain.', 'Arre, teri poonchh toh bahar hai na?', 'Chal, aaj tu mujhe ghar chhod de.'],
  },
  {
    // Jaagte raho: walks the whole northern back lane with his lathi, round and round
    id: 'chowkidar',
    walk: { path: lap(LANE), speed: 0.6, pause: 2, loop: true },
    look: { paint: { p_skin: skin.dark, p_hair: '#d0cac2', p_top: '#4a5a7a', p_bottom: '#4a5a7a', p_shoe: '#1c1816', p_accent: '#c2a24a' }, wear: ['hair_short', 'moustache', 'turban', 'shawl', 'item_stick'] },
    pose: 'stand',
    react: 'greet',
    lines: ['Jaagte raho... Arre, tu toh jaag rahi hai.', 'Main us taraf jaata hoon. Ye gali teri.', 'Seeti nahi hai? Meow kar dena.'],
  },
  {
    // the milkman, early: laps the southern back lane
    id: 'doodhwala',
    walk: { path: lap(-LANE), speed: 1.0, pause: 1, loop: true },
    look: { paint: { p_skin: skin.wheat, p_hair: '#1e1a1a', p_top: '#e6e0c8', p_bottom: '#e6e0c8', p_shoe: '#5a3a28', p_accent: '#d8d0b0' }, wear: ['hair_short', 'turban', 'moustache', 'skirt', 'item_bag'] },
    pose: 'stand',
    react: 'feed',
    lines: ['Doodh ka time tujhe mujhse achha pata hai.', 'Kal se ek katori extra laaun?', 'Bas cycle se thoda door, haan?'],
  },

  // ---- the construction site behind his building ----
  {
    id: 'mazdoor',
    at: { placement: 'site', x: 0.7, y: 0.1, z: 2.5, heading: 0 },
    look: { paint: { p_skin: skin.dark, p_hair: '#181416', p_top: '#8a7a5a', p_bottom: '#4a4a3a', p_shoe: '#3a3026', p_accent: '#f2c230' }, wear: ['hair_short', 'helmet', 'vest', 'item_tasla'] },
    pose: 'stand',
    react: 'look',
    lines: ['Geeli cement mein ye panje tere hain na?', 'Mita doon? ...Achha, rehne deta hoon.', 'Kal bolunga, architect ke sign hain.'],
  },
  {
    // on the first floor, squatting by the edge with his tea
    id: 'mistri',
    at: { placement: 'site', x: -1.2, y: 3.1, z: 2.55, heading: 0 },
    look: { paint: { p_skin: skin.brown, p_hair: '#2a2426', p_top: '#5a7a9a', p_bottom: '#6a5a4a', p_shoe: '#2a2420', p_accent: '#ff8a2a' }, wear: ['hair_short', 'beard', 'helmet', 'vest'] },
    pose: 'squat',
    react: 'greet',
    lines: ['Seedhi abhi bani aur tu upar bhi aa gayi!', 'Yahan se apni gali kitni seedhi lagti hai.', 'Ek din apni chhat pe bhi aise hi baithunga.'],
  },

  // Every uncovered counter has a seller behind it, clear of its front interaction.
  ...[
    ['fish_wala', 1, -4, '#268690', 'cap', ['O madam, machhli dekhne ke paise nahi lagte.', 'Aise mat dekh. Udhaar band hai.', 'Arre, tu toh roz ka customer hai!']],
    ['cart_wala', 1, -12, '#a3542f', 'turban', ['Zara dekh, pahiye ke neeche kya hai?', 'Kal se awaaz aa rahi thi.', 'Arey, teri goli hai! Le ja.']],
    ['mango_wala', 1, -16, '#ec9e46', 'turban', ['Petiyon mein mat ghusna, billi.', 'Pichhli baar seedhe Lucknow pahunchti!', 'Khaali peti chahiye? Woh le ja.']],
    ['ribbon_didi', 1, 0, '#b34b65', 'hair_bun', ['Laal ribbon ya peeli?', 'Achha, tujhe toh poora roll chahiye.', 'Dekh, phir se uljha diya!']],
    ['palak_wala', 1, 8, '#76914a', 'moustache', ['Palak? Nahi?', 'Mera beta bhi yahi shakal banata hai.', 'Usko bolunga billi ne do plate khaayi.']],
    ['gobhi_wali', 1, 16, '#995ea5', 'headscarf', ['Phool chahiye, madam?', 'Gobhi ka hai. Soongh toh sahi.', 'Naak kyun sikod li? Subah ka hi hai!']],
    ['nimbu_wala', -1, -4, '#5671a3', 'hair_short', ['Nimbu hai, ball nahi.', 'Ek gaya naali mein. Doosra kidhar hai?', 'Chal, aaj se tu fielding kar.']],
    ['chaat_wali', -1, 0, '#d05d38', 'hair_long', ['Bina mirchi? Bina pyaaz?', 'Dahi ki katori pe nazar hai na?', 'Mujhe laga mera masala famous hai.']],
  ].map(([id, side, z, top, hair, lines], i) => ({
    id, at: put(MARKET, side * 4.55, z, -side * 90),
    look: { paint: { p_skin: i % 2 ? skin.wheat : skin.brown, p_hair: '#241c20', p_top: top,
      p_bottom: '#343554', p_shoe: '#4c3127', p_accent: i % 2 ? '#f2cb66' : '#e3dbc8' }, wear: [hair, i % 2 ? 'vest' : 'apron'] },
    pose: i % 3 ? 'stand' : 'cook', react: i ? 'greet' : 'shoo', lines,
  })),
  // ---- the market over the north pole ----
  {
    id: 'market_didi',
    at: put(MARKET, -0.6, 7, 90), // the two of them in the middle of the market street, face to face
    look: { paint: { p_skin: skin.wheat, p_hair: '#201b1d', p_top: '#2f8f8a', p_bottom: '#2f8f8a', p_shoe: '#5a3328', p_accent: '#e46b3c' }, wear: ['hair_long', 'bindi', 'dupatta', 'skirt'] },
    pose: 'talk',
    react: 'look',
    lines: ['Yahi hai woh chhat waali billi!', 'Teen chhat kood ke seedha meri rasoi mein.', 'Aur aise baithi jaise kiraya deti ho.'],
  },
  {
    id: 'market_bhabhi',
    at: put(MARKET, 0.6, 7, -90),
    look: { paint: { p_skin: skin.dark, p_hair: '#171416', p_top: '#e8c547', p_bottom: '#8a3b6a', p_shoe: '#3b2620', p_accent: '#8a3b6a' }, wear: ['hair_bun', 'headscarf', 'skirt', 'item_bag'] },
    pose: 'talk',
    react: 'greet',
    lines: ['Achha, ye waali? Mere ghar bhi aati hai.', 'Maine toh iska naam Julie rakha hai.', 'Tere kitne ghar hain, Julie?'],
  },
  {
    id: 'snack_seller',
    at: put(MARKET, 4.5, -8, -90), // behind the snack stall (east row, slot -8)
    look: { paint: { p_skin: skin.brown, p_hair: '#1b1719', p_top: '#d8d2c0', p_bottom: '#3d6e4f', p_shoe: '#2a1f1a', p_accent: '#f2f2ea' }, wear: ['hair_short', 'beard', 'turban', 'apron'] },
    pose: 'cook',
    react: 'feed',
    lines: ['Kachori ke peeche kaun chhupa hai?', 'Tere kaan dikh rahe hain, madam.', 'Machhli waale se bach rahi hai kya?'],
  },
  {
    id: 'sabzi_amma',
    at: put(MARKET, -4.5, -16, 90), // squatting behind her vegetables (west row, slot -16)
    look: { paint: { p_skin: skin.dark, p_hair: '#d4cec6', p_top: '#2f6a3a', p_bottom: '#c26a2a', p_shoe: '#4a3022', p_accent: '#e8c547' }, wear: ['hair_bun', 'bindi', 'headscarf', 'skirt'] },
    pose: 'squat',
    react: 'feed',
    lines: ['Tujhe bhi dhaniya free chahiye?', 'Sab le jaate hain. Koi poochhta tak nahi.', 'Tu pehli hai jisne meow toh bola.'],
  },
  {
    // by the fruit cart, west row
    id: 'phal_wala',
    at: put(MARKET, -4.5, 8, 90),
    look: { paint: { p_skin: skin.wheat, p_hair: '#1a1517', p_top: '#c2a27a', p_bottom: '#2a4a3a', p_shoe: '#3a2a20', p_accent: '#6a8a3a' }, wear: ['hair_short', 'moustache', 'shawl', 'skirt'] },
    pose: 'stand',
    react: 'startle',
    lines: ['Zara idhar khadi rehna, tota aata hai.', 'Tu baith gayi toh tota bhi baith gaya.', 'Dono ki setting hai kya?'],
  },
  {
    id: 'choodi_wali',
    at: put(MARKET, -4.5, 12, 90), // behind the cloth and bangle stall (west row, slot 12)
    look: { paint: { p_skin: skin.light, p_hair: '#1d181a', p_top: '#d2557a', p_bottom: '#5a2a6a', p_shoe: '#6a3a3a', p_accent: '#f0c94a' }, wear: ['hair_long', 'bindi', 'dupatta', 'skirt', 'sleeve_l', 'sleeve_r'] },
    pose: 'stand',
    react: 'greet',
    lines: ['Sun, kaanch ki alag awaaz hoti hai.', 'Ek panja de. Size dekhun?', 'Itni chhoti toh gudiya ki milti hai.'],
  },
  {
    // a late shopper walking the market street up and down, never buying
    id: 'late_shopper',
    walk: { path: [put(MARKET, 1.5, -17), put(MARKET, 1.5, -8), put(MARKET, 1.5, 2), put(MARKET, 1.5, 11), put(MARKET, 1.5, 17)].map((p) => [p.lat, p.lon]), speed: 0.6, pause: 4, loop: false },
    look: { paint: { p_skin: skin.wheat, p_hair: '#2a2224', p_top: '#3a6a9a', p_bottom: '#c8b88a', p_shoe: '#5a3a2a', p_accent: '#d2553a' }, wear: ['hair_short', 'glasses', 'item_bag'] },
    pose: 'stand',
    react: 'look',
    lines: ['Ek cheez lene aaya tha. Kya thi?', 'Doodh? Nahi, woh toh le liya.', 'Thaila! Arre, thaila wahin reh gaya!'],
  },
  {
    // the porter, from the west gate to the carts and back
    id: 'palledar',
    walk: { path: [put(MARKET, -1.6, -18), put(MARKET, -1.6, -9), put(MARKET, -1.6, 0), put(MARKET, -1.6, 8)].map((p) => [p.lat, p.lon]), speed: 0.9, pause: 2.5, loop: false },
    look: { paint: { p_skin: skin.dark, p_hair: '#161214', p_top: '#b84a3a', p_bottom: '#3a3a2a', p_shoe: '#2a221c', p_accent: '#e8dcc0' }, wear: ['hair_short', 'turban', 'beard', 'sleeve_r'] },
    pose: 'stand',
    react: 'look',
    lines: ['Oye, side de zara!', 'Bori ke upar baith ke chalegi?', 'Kiraya ek meow hai.'],
  },

  // ---- the children's park, far side ----
  {
    id: 'sleeper',
    at: seat('play_bench_1'),
    look: { paint: { p_skin: skin.dark, p_hair: '#1a1719', p_top: '#7a8fb0', p_bottom: '#3a3a4a', p_shoe: '#2a2322', p_accent: '#c9b27a' }, wear: ['hair_short', 'beard', 'shawl'] },
    pose: 'sleep',
    react: 'startle',
    lines: ['Haan bhai, mandi khul gayi?', 'Abhi bhi do satrah?', 'Agli baar alarm bajne pe uthana.'],
  },
  {
    // on the right-hand swing, feet dangling
    id: 'swing_kid',
    at: { placement: 'swing', x: 0.65, y: 0.22, z: 0.28, heading: 0 },
    look: { paint: { p_skin: skin.light, p_hair: '#1a1618', p_top: '#f2c230', p_bottom: '#c23a5a', p_shoe: '#2f6fc0', p_accent: '#f2c230' }, wear: ['hair_long', 'bindi'], scale: 0.62 },
    pose: 'sit',
    react: 'greet',
    lines: ['Dekh, main chaand tak jaa sakti hoon!', 'Tu neeche se dekh. Kitna faasla hai?', 'Bas ek aur dhakka.'],
  },

  // ---- the garden opposite his building ----
  {
    // should be in bed: runs laps round the fountain
    id: 'child',
    walk: { path: [0, 60, 120, 180, 240, 300].map((deg) => [round(GARDEN, 3.4, deg).lat, round(GARDEN, 3.4, deg).lon]), speed: 1.4, pause: 1.5, loop: true },
    look: { paint: { p_skin: skin.wheat, p_hair: '#1a1618', p_top: '#ef6b4a', p_bottom: '#3a5f9e', p_shoe: '#f4d03f', p_accent: '#5fc0d8' }, wear: ['hair_short'], scale: 0.62 },
    pose: 'stand',
    react: 'greet',
    lines: ['Mere saath ghar chalegi?', 'Tu mere bag mein fit ho jaayegi?', 'Achha, main hi tere ghar aa jaaun?'],
  },
  {
    id: 'grandfather',
    at: seat('garden_bench_2'),
    look: { paint: { p_skin: skin.light, p_hair: '#e4e0da', p_top: '#8c7a5a', p_bottom: '#ece6d6', p_shoe: '#4a3426', p_accent: '#556b8a' }, wear: ['hair_bald_ring', 'beard', 'glasses', 'shawl', 'skirt'] },
    pose: 'sit',
    react: 'greet',
    lines: ['Is park mein pehle ek neem tha.', 'Teri naani uski sabse oonchi daal pe soti thi.', 'Wahi aankhein hain teri.'],
  },

  // ---- the DKCC villa ----
  {
    // the guard outside the gate (stands until the layout gives him a chair)
    id: 'villa_guard',
    at: near('villa_gate', -2.75, 0.95),
    look: { paint: { p_skin: skin.brown, p_hair: '#1c1819', p_top: '#7a6a4a', p_bottom: '#7a6a4a', p_shoe: '#141212', p_accent: '#c23a3a' }, wear: ['hair_short', 'moustache', 'cap', 'sleeve_l', 'sleeve_r'] },
    pose: 'stand',
    react: 'shoo',
    lines: ['Kis se milna hai, madam?', 'Pool ke liye towel laayi hain?', 'Andar jao. Main gate dekh raha tha.'],
  },
];
