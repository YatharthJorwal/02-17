// The town on the planet, checked without running the game: ids, models, solid footprints that overlap,
// the carriageway, the ground shader's limits, and where the cast stands. Footprints are the col_ boxes of each
// GLB (above 0.35 m, knockable ones too: they start where they are put), turned by the placement's heading and laid in the tangent plane at the
// middle of the pair. tools/map.mjs draws the same boxes: `node tools/map.mjs`.
import { describe, expect, it } from 'vitest';
import { LAYOUT, PATCHES, PLANET_RADIUS } from '../src/content/layout.js';
import { PEOPLE } from '../src/content/people.js';
import { DOGS } from '../src/content/dogs.js';
import { R, dot, flat, modelOf, placements, planeAt, standingPoint, unit, walkPoints } from '../tools/map.mjs';

// Asset names whose model is not built yet (the layout task empties this by the end of the pass).
const PENDING = [];

// Pairs of placement ids that may overlap, one reason each (a wall a fence rail is set into, a bench against a wall...).
const ALLOW = [
  // ['id_a', 'id_b', 'why'],
];


const SLACK = 0.05;
const VEHICLES = new Set(['auto', 'auto_run', 'scooter', 'bike', 'cycle', 'car_a', 'car_b', 'car_c', 'car_cover']);
// Rails and gates butt end to end along a curve, so their corners always cross a little: allow a joint's worth.
const CHAIN = new Set(['fence', 'villa_wall', 'site_fence']);
const GATE = new Set(['park_gate', 'villa_gate', 'mandi_gate']);
const joint = (a, b) => (CHAIN.has(a.asset) && (CHAIN.has(b.asset) || GATE.has(b.asset))) || (CHAIN.has(b.asset) && GATE.has(a.asset));
const placed = placements();
const allowed = new Set(ALLOW.map(([a, b]) => [a, b].sort().join('|')));

/** Do two convex quads (arrays of 2D points) overlap by more than `slack` along every axis? */
function overlaps(A, B, slack) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const nx = q[1] - p[1], ny = p[0] - q[0], len = Math.hypot(nx, ny);
      if (len < 1e-9) continue;
      const span = (P) => P.map((v) => (v[0] * nx + v[1] * ny) / len);
      const a = span(A), b = span(B);
      if (Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)) <= slack) return false; // a gap, or only a graze
    }
  }
  return true;
}

const inside = (P, poly) => {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const s = Math.sign((b[0] - a[0]) * (P[1] - a[1]) - (b[1] - a[1]) * (P[0] - a[0]));
    if (s && sign && s !== sign) return false;
    if (s) sign = s;
  }
  return true;
};

describe('layout', () => {
  it('uses one planet radius', () => {
    expect(R).toBe(PLANET_RADIUS);
  });

  it('has unique ids', () => {
    const seen = new Set();
    const dupes = LAYOUT.map((e) => e.id).filter((id) => seen.has(id) || !seen.add(id));
    expect(dupes).toEqual([]);
  });

  it('has a GLB for every asset it names (but the pending ones)', () => {
    const missing = [...new Set(LAYOUT.map((e) => e.asset))].filter((a) => !PENDING.includes(a) && !modelOf(a));
    expect(missing).toEqual([]);
  });

  it('has no two solid footprints overlapping', () => {
    const solids = placed.filter((p) => p.solid.length);
    const clashes = [];
    for (let i = 0; i < solids.length; i++) {
      for (let j = i + 1; j < solids.length; j++) {
        const a = solids[i], b = solids[j];
        if (allowed.has([a.id, b.id].sort().join('|'))) continue;
        if (dot(a.f.up, b.f.up) < Math.cos(30 / R)) continue; // further than 30 m apart
        const plane = planeAt(unit(a.f.up.map((v, k) => v + b.f.up[k])));
        const A = a.solid.map((q) => q.map((P) => flat(plane, P)));
        const B = b.solid.map((q) => q.map((P) => flat(plane, P)));
        if (A.some((qa) => B.some((qb) => overlaps(qa, qb, joint(a, b) ? 0.3 : SLACK)))) clashes.push(`${a.id} x ${b.id}`);
      }
    }
    expect(clashes).toEqual([]);
  });

  it('keeps the main street clear of solids within 3.4 m of its middle', () => {
    const bad = [];
    for (const p of placed) {
      const dist = (P) => Math.abs(R * Math.asin(Math.max(-1, Math.min(1, P[1] / R)))); // metres from the equator
      if (VEHICLES.has(p.asset)) {
        if (p.solid.length && dist(mulUp(p)) < 3.3 - 0.05) bad.push(`${p.id} (vehicle at ${dist(mulUp(p)).toFixed(2)} m)`);
        continue;
      }
      for (const q of p.solid) {
        const ys = q.map((P) => P[1]);
        const crosses = Math.min(...ys) < 0 && Math.max(...ys) > 0;
        const near = crosses ? 0 : Math.min(...q.map(dist));
        if (near < 3.4 - SLACK) {
          bad.push(`${p.id} (${near.toFixed(2)} m)`);
          break;
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('stays inside what the ground shader can paint', () => {
    expect(PATCHES.discs.length).toBeLessThanOrEqual(16);
    expect(PATCHES.paths.length).toBeLessThanOrEqual(40);
  });

  it('puts nobody and no dog inside something solid', () => {
    const bad = [];
    const spots = [];
    for (const x of [...PEOPLE, ...DOGS]) {
      if (x.walk) for (const P of walkPoints(x.walk, 1)) spots.push([x.id, P]);
      else if (x.at && !x.at.placement) spots.push([x.id, standingPoint(x.at)]);
    }
    for (const [id, P] of spots) {
      for (const p of placed) {
        if (!p.solid.length || dot(unit(P), p.f.up) < Math.cos(15 / R)) continue;
        const plane = planeAt(p.f.up);
        const here = flat(plane, P);
        if (p.solid.some((q) => inside(here, q.map((v) => flat(plane, v))))) {
          bad.push(`${id} in ${p.id}`);
          break;
        }
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  // A walker is a 0.4 m box that nothing stops: what it brushes it bulldozes (a parked cycle, its milk with it).
  it('keeps every walker clear of what stands along its way', () => {
    const CLEAR = 0.23; // half a person and a little air
    const toEdge = (P, a, b) => {
      const vx = b[0] - a[0], vy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((P[0] - a[0]) * vx + (P[1] - a[1]) * vy) / (vx * vx + vy * vy || 1)));
      return Math.hypot(P[0] - a[0] - t * vx, P[1] - a[1] - t * vy);
    };
    const bad = new Set();
    for (const x of PEOPLE) {
      if (!x.walk) continue;
      for (const P of walkPoints(x.walk, 0.25)) {
        for (const p of placed) {
          if (!p.solid.length || dot(unit(P), p.f.up) < Math.cos(8 / R)) continue;
          const plane = planeAt(p.f.up);
          const here = flat(plane, P);
          for (const q of p.solid) {
            const poly = q.map((v) => flat(plane, v));
            if (inside(here, poly) || poly.some((a, i) => toEdge(here, a, poly[(i + 1) % poly.length]) < CLEAR)) bad.add(`${x.id} brushes ${p.id}`);
          }
        }
      }
    }
    expect([...bad]).toEqual([]);
  });
});

function mulUp(p) {
  return p.f.up.map((v) => v * R);
}
