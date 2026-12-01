// What gets painted on each sign_<id> plane, keyed by id (the part after "sign_").
// font: 'yatra' (Yatra One, painted shop lettering, Hindi and English)
//       'kalam' (Kalam, handwriting)   'mono' (DM Mono, the clock)
// size is a fraction of the sign's height. Lines are centred and stacked.
// sign_monitor is not here: game/easteregg.js draws the terminal on it live.

const CREAM = '#e8dcc0', INK = '#232a4d', RED = '#c23a3a', AMBER = '#ffb35c', CORAL = '#ff6f61';

export const SIGNS = {
  // His building
  house: { bg: INK, border: CREAM, lines: [{ text: 'B-2/17', font: 'yatra', size: 0.6, color: CREAM }] },
  lift_0: { bg: CREAM, lines: [{ text: 'लिफ़्ट · LIFT', font: 'yatra', size: 0.5, color: RED }] },
  lift_1: { bg: CREAM, lines: [{ text: 'लिफ़्ट · LIFT', font: 'yatra', size: 0.5, color: RED }] },
  name_home: { bg: '#5a3d2b', lines: [{ text: 'F-2 · Y. JORWAL', font: 'kalam', size: 0.5, color: CREAM }] },
  name_1: { bg: '#5a3d2b', lines: [{ text: 'F-1 · GUPTA', font: 'kalam', size: 0.5, color: CREAM }] },
  name_2: { bg: '#5a3d2b', lines: [{ text: 'G-1 · TO LET', font: 'kalam', size: 0.5, color: CREAM }] },
  name_3: { bg: '#5a3d2b', lines: [{ text: 'G-2 · VERMA', font: 'kalam', size: 0.5, color: CREAM }] },

  // His room
  clock: { bg: '#0d0f1c', glow: true, lines: [{ text: '02:17', font: 'mono', size: 0.7, color: AMBER }] },
  poster_a: {
    bg: INK,
    lines: [
      { text: 'the best commit message', font: 'kalam', size: 0.13, color: CREAM },
      { text: 'is the one you will', font: 'kalam', size: 0.13, color: CREAM },
      { text: 'understand at 2 a.m.', font: 'kalam', size: 0.13, color: AMBER },
    ],
  },
  poster_b: { bg: CORAL, lines: [{ text: 'चाय', font: 'yatra', size: 0.45, color: INK }, { text: 'then code', font: 'kalam', size: 0.16, color: INK }] },

  // The street
  tapri: { bg: RED, border: AMBER, lines: [{ text: 'चाय', font: 'yatra', size: 0.55, color: CREAM }, { text: 'TEA STALL', font: 'yatra', size: 0.2, color: AMBER }] },

  // Filler shops and houses: builders pick from shop_1..shop_6 and house_1..house_3
  shop_1: { bg: '#2f6fc0', lines: [{ text: 'गुप्ता जनरल स्टोर', font: 'yatra', size: 0.38, color: CREAM }, { text: 'GUPTA GENERAL STORE', font: 'yatra', size: 0.2, color: AMBER }] },
  shop_2: { bg: CREAM, lines: [{ text: 'राजू टेलर्स', font: 'yatra', size: 0.4, color: RED }, { text: 'RAJU TAILORS', font: 'yatra', size: 0.2, color: INK }] },
  shop_3: { bg: '#2f7d4f', lines: [{ text: 'न्यू दिल्ली मेडिकोज़', font: 'yatra', size: 0.36, color: CREAM }, { text: 'CHEMIST · 24 HRS', font: 'yatra', size: 0.2, color: CREAM }] },
  shop_4: { bg: '#f2c230', lines: [{ text: 'CYBER CAFE', font: 'yatra', size: 0.4, color: INK }, { text: 'PRINTOUT ₹5 · XEROX', font: 'kalam', size: 0.2, color: RED }] },
  shop_5: { bg: RED, lines: [{ text: 'पान · कोल्ड ड्रिंक', font: 'yatra', size: 0.4, color: CREAM }] },
  shop_6: { bg: INK, lines: [{ text: 'शर्मा स्वीट्स', font: 'yatra', size: 0.4, color: AMBER }, { text: 'SINCE 1987', font: 'kalam', size: 0.18, color: CREAM }] },
  house_1: { bg: INK, lines: [{ text: 'B-2/16', font: 'yatra', size: 0.6, color: CREAM }] },
  house_2: { bg: INK, lines: [{ text: 'B-2/18', font: 'yatra', size: 0.6, color: CREAM }] },
  house_3: { bg: INK, lines: [{ text: 'C-4/02', font: 'yatra', size: 0.6, color: CREAM }] },
};
