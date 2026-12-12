// What gets painted on each sign_<id> plane, keyed by id (the part after "sign_").
// font: 'yatra' (Yatra One, painted shop lettering, Hindi and English)
//       'kalam' (Kalam, handwriting)   'mono' (DM Mono, the clock)
// size is a fraction of the sign's height. Lines are centred and stacked.
// sign_monitor is not here: game/easteregg.js draws the terminal on it live.

const CREAM = '#e8dcc0', INK = '#232a4d', RED = '#c23a3a', AMBER = '#ffb35c', CORAL = '#ff6f61';

/** A shop's painted board: a big line and, if given, a small one under it. */
export const board = (top, bottom, bg = INK, color = CREAM, color2 = AMBER) => ({
  bg,
  lines: [{ text: top, font: 'yatra', size: bottom ? 0.38 : 0.46, color }, ...(bottom ? [{ text: bottom, font: 'yatra', size: 0.2, color: color2 }] : [])],
});
/** A house's number plate. */
export const plate = (text) => ({ bg: INK, lines: [{ text, font: 'yatra', size: 0.6, color: CREAM }] });
/** A handwritten notice: a few short lines. */
export const note = (lines, bg = CREAM, color = INK) => ({ bg, lines: lines.map((text) => ({ text, font: 'kalam', size: 0.7 / lines.length, color })) });
/** A shop's menu card: a heading and one handwritten scribble a dish (the names only seed the strokes). */
export const menu = (title, dishes) => ({ bg: '#2a2320', lines: [{ text: title, font: 'yatra', size: 0.14, color: AMBER }, ...dishes.map((text) => ({ text, scribble: true, size: 0.1, color: CREAM }))] });

export const SIGNS = {
  open: { bg: '#173231', glow: true, lines: [{ text: 'OPEN', font: 'mono', size: 0.57, color: '#ffdb86' }] },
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

  bedclock: { bg: '#170b0e', glow: true, lines: [{ text: '02:17', font: 'mono', size: 0.74, color: '#ff5a4d' }] },
  bag: { bg: '#2f6fc0', lines: [{ text: 'MEOW MIX', font: 'yatra', size: 0.42, color: CREAM }, { text: 'fish · 3 kg', font: 'kalam', size: 0.26, color: AMBER }] },

  // The street
  sticker: { bg: '#f2c230', lines: [{ text: 'खतरा', font: 'yatra', size: 0.4, color: RED }, { text: '440 V', font: 'mono', size: 0.3, color: INK }] },
  tapri: { bg: RED, border: AMBER, lines: [{ text: 'चाय', font: 'yatra', size: 0.55, color: CREAM }, { text: 'TEA STALL', font: 'yatra', size: 0.2, color: AMBER }] },

  // Sharma Sweets' counter: a payment standee (a made-up brand, not a real code) and a menu card
  qr_f: { bg: '#f4f1ea', qr: true, lines: [{ text: 'PeeTM', font: 'yatra', size: 0.13, color: '#1f4fa0' }, { text: 'SCAN & PAY', font: 'yatra', size: 0.08, color: INK }] },
  menu_f: menu('MENU', ['laddoo', 'barfi', 'jalebi', 'gulab jamun', 'kaju katli', 'rasgulla']),

  // The DKCC gatepost plaque: pale stone, dark letters, lit from behind
  dkcc: { bg: '#e6dccb', glow: true, lines: [{ text: 'DKCC', font: 'yatra', size: 0.62, color: '#2b2622' }] },
  // The construction site: its board, and the plate on the hoist's mast
  site: { bg: '#f2c230', border: INK, lines: [{ text: 'निर्माण कार्य प्रगति पर', font: 'yatra', size: 0.24, color: INK }, { text: 'WORK IN PROGRESS', font: 'yatra', size: 0.16, color: RED }, { text: 'CONTRACTOR: DKCC', font: 'yatra', size: 0.13, color: INK }] },
  hoist: { bg: '#f2c230', lines: [{ text: 'LIFT · 2 MAX', font: 'yatra', size: 0.4, color: INK }, { text: 'हाथ अंदर रखें', font: 'yatra', size: 0.26, color: RED }] },
};
