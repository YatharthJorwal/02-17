// Where the street dogs sleep. Shape: docs/progress/_wave3.md ("Dog"). They never get up; they are always here.
// at: { lat, lon, heading } on open ground, or { placement, x, y, z, heading } in a placement's own frame.
// lines: what a sniffed dog says, and what it seems to mean.
import { GALIS, LAYOUT, M, MARKET, frame, put } from './layout.js';

const lane = (id) => GALIS.find((g) => g.id === id).lon;
const byId = new Map(LAYOUT.map((e) => [e.id, e]));
const near = (id, x, z, turn = 0) => {
  const e = byId.get(id);
  return put(frame(e.lat, e.lon, e.heading), x, z, turn);
};

export const DOGS = [
  {
    id: 'kaalu', // the approach to the children's park
    at: { lat: 10.8 * M, lon: 179.4, heading: 30 },
    paint: { d_coat: '#2a2526', d_patch: '#e8e0d0' },
    scale: 1,
    lines: ['*one ear lifts* (I heard the packet.)', 'Huff. (Wrong packet.)', '*sigh* (Wake me at breakfast.)'],
  },
  {
    id: 'bhoori', // the gali with the charpai and the dustbin, south side
    at: { lat: -12 * M, lon: lane('gali_sw') - 0.35, heading: 200 },
    paint: { d_coat: '#c8955a', d_patch: '#f0e4cc' },
    scale: 0.95,
    lines: ['Wuff. (Bin on the left is mine.)', '*sniff* (Right one is empty.)', 'Hmf. (I checked twice.)'],
  },
  {
    id: 'sheru', // the gali beside his building, east side
    at: { lat: 11 * M, lon: lane('gali_home_e') + 0.6, heading: 160 },
    paint: { d_coat: '#a0643a', d_patch: '#3a2a22' },
    scale: 1.05,
    lines: ['Grr. (Password?)', '*tail thump* (Close enough.)', 'Wuff. (Same time tomorrow?)'],
  },
  {
    id: 'chhotu', // under the tapri's bench
    at: { placement: 'tapri', x: 2.05, y: -0.075, z: 0.6, heading: 0 },
    paint: { d_coat: '#e8dcc4', d_patch: '#b87a4a' },
    scale: 0.85,
    lines: ['*sniff* (Biscuits drop at six.)', 'Huff. (Left side of the bench.)', '*yawn* (Save me the corners.)'],
  },
  {
    id: 'mitti', // on the lane side of the yard, clear of the gate and fence
    at: near('site', 3.4, 6, 40),
    paint: { d_coat: '#b8a07a', d_patch: '#7a6040' },
    scale: 0.95,
    lines: ['*sneeze* (Sand in my nose.)', 'Wuff. (Still the best bed in Delhi.)', '*scoots over* (Room for one.)'],
  },
  {
    id: 'raja', // by the sacks in the mandi
    at: put(MARKET, 2.4, 3.3, 30),
    paint: { d_coat: '#5a4a42', d_patch: '#d8c8a8' },
    scale: 1.1,
    lines: ['*sniff* (You smell expensive.)', 'Wuff. (Fish stall. Third tray.)', '*whine* (Remember your friends.)'],
  },
  {
    id: 'moti', // beside the watchman's bench outside his building
    at: near('bench_watch', 1.3, 0.25, 80),
    paint: { d_coat: '#d8b07a', d_patch: '#ffffff' },
    scale: 1,
    lines: ['Huff. (He calls me his assistant.)', '*yawn* (I do the listening.)', 'Wuff. (He does the paperwork.)'],
  },
];
