// Where the street dogs sleep. Shape: docs/progress/_wave3.md ("Dog"). They never get up; they are always here.
// at: { lat, lon, heading } on open ground, or { placement, x, y, z, heading } in a placement's own frame.
// lines: what a sniffed dog says, and what it seems to mean.
import { LAYOUT, M, MARKET, frame, put } from './layout.js';

const byId = new Map(LAYOUT.map((e) => [e.id, e]));
const near = (id, x, z, turn = 0) => {
  const e = byId.get(id);
  return put(frame(e.lat, e.lon, e.heading), x, z, turn);
};

export const DOGS = [
  {
    id: 'kaalu', // the gali to the children's park
    at: { lat: 10.8 * M, lon: 179.4, heading: 30 },
    paint: { d_coat: '#2a2526', d_patch: '#e8e0d0' },
    scale: 1,
    lines: ['...wuff.', 'Hmmf. (five more minutes)', '*one ear moves* (I heard that.)'],
  },
  {
    id: 'bhoori', // the gali with the charpai and the dustbin, south side
    at: { lat: -12 * M, lon: -44.6, heading: 200 },
    paint: { d_coat: '#c8955a', d_patch: '#f0e4cc' },
    scale: 0.95,
    lines: ['Wuff? (oh, it is only you.)', '*sigh* (the dustbin is mine, by the way.)', 'Mmrrf. (go away. nicely.)'],
  },
  {
    id: 'sheru', // the gali beside his building, east side
    at: { lat: 11 * M, lon: 15.8, heading: 160 },
    paint: { d_coat: '#a0643a', d_patch: '#3a2a22' },
    scale: 1.05,
    lines: ['Grr... (no.) ...wuff. (fine.)', 'Hmmf. (I guard this gali. Asleep. It counts.)', '*tail thump* (you again.)'],
  },
  {
    id: 'chhotu', // under the tapri's bench
    at: { placement: 'tapri', x: 2.05, y: 0.02, z: 0.6, heading: 0 },
    paint: { d_coat: '#e8dcc4', d_patch: '#b87a4a' },
    scale: 0.85,
    lines: ['*yawn* (the chaiwala drops biscuits at six.)', 'Wuff. (my bench. you may sit above it.)', 'Mmf. (Parle-G. Not you.)'],
  },
  {
    id: 'mitti', // curled up on the site's sand pile, still warm from the day
    at: { placement: 'site_sand', x: 0.5, y: 0.6, z: 0.25, heading: 40 }, // on the heap: its top is 0.6 to 0.68 here
    paint: { d_coat: '#b8a07a', d_patch: '#7a6040' },
    scale: 0.95,
    lines: ['Hrmf. (warm sand. best bed in Delhi.)', '...wuff. (do not dig here.)', '*sneeze* (sand. everywhere.)'],
  },
  {
    id: 'raja', // by the sacks in the mandi
    at: put(MARKET, 2.4, 3.3, 30),
    paint: { d_coat: '#5a4a42', d_patch: '#d8c8a8' },
    scale: 1.1,
    lines: ['Woof. (the mandi is closed. I am the mandi.)', 'Hmmf. (the snack man is soft. remember that.)', '*one eye* (nothing for you here, cat.)'],
  },
  {
    id: 'moti', // beside the watchman's bench outside his building
    at: near('bench_watch', 1.3, 0.25, 80),
    paint: { d_coat: '#d8b07a', d_patch: '#ffffff' },
    scale: 1,
    lines: ['Wuff. (he shoos you. he feeds me. life.)', 'Hmmf. (Jaagte raho. Not me though.)', '*whine* (rub my ear. no? fine.)'],
  },
];
