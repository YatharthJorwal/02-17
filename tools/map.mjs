#!/usr/bin/env node
// Draws the town from src/content/layout.js as SVG, in metres, for any PLANET_RADIUS:
//   node tools/map.mjs   ->  tools/blender/out/map-north.svg, map-south.svg (azimuthal equidistant, centred on a pole)
//                            and map-street.svg (the main street, +-16 m, unrolled).
// Every placement is its true footprint (the drawn bounds of its GLB, in the placement's own frame, turned by its
// heading) and labelled with its id; solid colliders are outlined. Roads, ground patches, people (orange), dogs
// (brown) and the paths walkers follow are drawn too. Also importable: the geometry helpers below are what
// tests/layout.test.js measures with.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAYOUT, PATCHES, PLANET_RADIUS, ROADS, frame } from '../src/content/layout.js';
import { PEOPLE } from '../src/content/people.js';
import { DOGS } from '../src/content/dogs.js';
import { loadModel } from './lint_models.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const R = PLANET_RADIUS;
const DEG = Math.PI / 180;

// ---- vectors ----
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mulv = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => mulv(a, 1 / Math.hypot(...a));
export const dirOf = (lat, lon) => [Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG), Math.cos(lat * DEG) * Math.cos(lon * DEG)];
const latlon = (u) => [Math.asin(Math.max(-1, Math.min(1, u[1]))) / DEG, Math.atan2(u[0], u[2]) / DEG];

// ---- placements and their footprints ----

const modelCache = new Map();
/** The GLB of an asset read once: null when there is no file yet. */
export function modelOf(asset) {
  if (!modelCache.has(asset)) {
    const file = join(ROOT, 'public', 'models', `${asset}.glb`);
    let m = null;
    try {
      if (existsSync(file)) m = loadModel(file);
    } catch (err) {
      console.error(`map: ${asset}: ${err.message}`);
    }
    modelCache.set(asset, m);
  }
  return modelCache.get(asset);
}

const byId = new Map(LAYOUT.map((e) => [e.id, e]));
/** The placement that holds the position: a `partOf` entry shares its parent's. */
export const rootOf = (e) => (e.partOf && byId.has(e.partOf) ? rootOf(byId.get(e.partOf)) : e);
export const frameOf = (e) => {
  const r = rootOf(e);
  return frame(r.lat, r.lon, r.heading ?? 0);
};

/** A point x metres to the right and z to the front of a frame, on the ground (in 3D, planet centre at the origin). */
export const worldAt = (f, x, z) => mulv(unit(add(add(mulv(f.up, R), mulv(f.side, x)), mulv(f.front, z))), R);

const rect = (f, [x0, z0, x1, z1]) => [worldAt(f, x0, z0), worldAt(f, x1, z0), worldAt(f, x1, z1), worldAt(f, x0, z1)];

/** Drawn bounds in glTF x/z of a model, or null. */
function drawnBox(m) {
  const own = m.pieces.filter((p) => p.own);
  if (!own.length) return null;
  return [Math.min(...own.map((p) => p.min[0])), Math.min(...own.map((p) => p.min[2])), Math.max(...own.map((p) => p.max[0])), Math.max(...own.map((p) => p.max[2]))];
}

/** Collider boxes of a placement that something solid stands in: above 0.35 m. Knockable bodies count: they start where they are placed. */
export const SOLID_TOP = 0.35;
export const solidBoxes = (m) => m.cols.filter((c) => c.max[1] > SOLID_TOP).map((c) => [c.min[0], c.min[2], c.max[0], c.max[2]]);

/** Every placement that stands on its own: id, asset, frame, model and 3D footprints (drawn, and solid). */
export function placements() {
  const out = [];
  for (const e of LAYOUT) {
    if (e.partOf || e.lat === undefined) continue;
    const model = modelOf(e.asset);
    const f = frameOf(e);
    const box = model && drawnBox(model);
    out.push({
      entry: e,
      id: e.id,
      asset: e.asset,
      f,
      model,
      drawn: box ? rect(f, box) : null,
      solid: model ? solidBoxes(model).map((b) => rect(f, b)) : [],
    });
  }
  return out;
}

/** Where a person or a dog stands: a 3D point on the ground. `at` is { lat, lon } or { placement, x, z }. */
export function standingPoint(at) {
  if (at.placement) {
    const e = byId.get(at.placement);
    return e ? worldAt(frameOf(e), at.x ?? 0, at.z ?? 0) : null;
  }
  return mulv(dirOf(at.lat, at.lon), R);
}

/** Points every ~1 m along the legs between a walker's [lat, lon] stops (a loop closes on the first). */
export function walkPoints(walk, step = 1) {
  const stops = walk.path.map(([lat, lon]) => dirOf(lat, lon));
  if (walk.loop) stops.push(stops[0]);
  const pts = [];
  for (let i = 0; i + 1 < stops.length; i++) {
    const a = stops[i], b = stops[i + 1];
    const ang = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
    const n = Math.max(1, Math.ceil((ang * R) / step));
    const axis = unit(cross(a, b));
    const ortho = cross(axis, a);
    for (let k = 0; k < n; k++) pts.push(add(mulv(a, Math.cos((ang * k) / n)), mulv(ortho, Math.sin((ang * k) / n))));
  }
  if (stops.length) pts.push(stops[stops.length - 1]);
  return pts.map((u) => mulv(u, R));
}

/** A 2D basis in the tangent plane at m (any, but the same for one comparison). */
export function planeAt(m) {
  const u = unit(m);
  const e1 = unit(cross(u, Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  return { e1, e2: cross(u, e1) };
}
export const flat = (plane, P) => [dot(P, plane.e1), dot(P, plane.e2)];

// ---- projections: 3D point -> [x, y] in metres, or null when off this map ----

const maps = {
  north: { size: R * (Math.PI / 2 + 0.12), proj: (P) => polar(P, 1) },
  south: { size: R * (Math.PI / 2 + 0.12), proj: (P) => polar(P, -1) },
};
function polar(P, hemi) {
  const u = unit(P);
  const theta = Math.acos(Math.max(-1, Math.min(1, u[1] * hemi)));
  const lon = Math.atan2(u[0], u[2]);
  if (theta > Math.PI / 2 + 0.12) return null;
  // seen from above the north pole lon 0 is at the bottom and lon 90 to the right; from below the south pole it is mirrored
  return [R * theta * Math.sin(lon) * hemi, R * theta * Math.cos(lon)];
}

// ---- SVG ----

const KIND = { grass: '#8fbf7e', lawn: '#7fd27a', sand: '#e0c98a', paving: '#c9bfae', dirt: '#a67c52', stone: '#eadfc4', gali: '#b9a98f', path: '#d8caa0' };
const ROAD = { main: '#5c5c68', cross: '#6a6a74', gali: '#a89f8c' };
const f2 = (n) => +n.toFixed(2);

/** One map: layers drawn in a viewBox in metres, y down. */
function drawMap(title, view, proj, { strip = false } = {}) {
  const [vx, vy, vw, vh] = view;
  const out = [];
  const pt = (p) => `${f2(p[0])},${f2(p[1])}`;
  const shifts = strip ? [-2 * Math.PI * R, 0, 2 * Math.PI * R] : [0];
  // a polygon or polyline of 3D points; the strip repeats it across the seam and breaks lines at the jump
  const draw = (tag, P, attrs, closed) => {
    const P2 = P.map(proj);
    if (P2.some((p) => !p)) return;
    if (strip) {
      for (let i = 1; i < P2.length; i++) P2[i][0] += Math.round((P2[0][0] - P2[i][0]) / (2 * Math.PI * R)) * 2 * Math.PI * R; // one piece
    }
    for (const s of shifts) {
      const q = P2.map((p) => [p[0] + s, p[1]]);
      if (q.every((p) => p[0] < vx - 20 || p[0] > vx + vw + 20)) continue;
      out.push(`<${tag} points="${q.map(pt).join(' ')}" ${attrs}/>`);
    }
  };
  const lines = (P, attrs) => {
    // break a long line wherever the projection jumps (the strip's seam, the edge of a hemisphere)
    const runs = [];
    let run = [], last = null;
    for (const P0 of P) {
      const p = proj(P0);
      if (!p || (last && Math.hypot(p[0] - last[0], p[1] - last[1]) > 6)) (run.length > 1 && runs.push(run)), (run = []);
      if (p) run.push(p);
      last = p;
    }
    if (run.length > 1) runs.push(run);
    for (const s of shifts) for (const r of runs) out.push(`<polyline points="${r.map((p) => pt([p[0] + s, p[1]])).join(' ')}" ${attrs}/>`);
  };
  const text = (p, s, size, fill, anchor = 'middle') => out.push(`<text x="${f2(p[0])}" y="${f2(p[1])}" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`);

  out.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#1b1d33"/>`);

  // graticule
  const sphere = (lat, lon) => mulv(dirOf(lat, lon), R);
  for (let lat = -60; lat <= 60; lat += 30) lines(Array.from({ length: 361 }, (_, i) => sphere(lat, i - 180)), 'fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="0.12"');
  for (let lon = -180; lon < 180; lon += 30) lines(Array.from({ length: 181 }, (_, i) => sphere(i - 90, lon)), 'fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="0.12"');

  // ground patches
  const circle = (at, r, n = 48) => {
    const c = dirOf(at[0], at[1]);
    const t1 = unit(cross(c, Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const t2 = cross(c, t1);
    return Array.from({ length: n }, (_, i) => mulv(add(mulv(c, Math.cos(r / R)), mulv(add(mulv(t1, Math.cos((i / n) * 2 * Math.PI)), mulv(t2, Math.sin((i / n) * 2 * Math.PI))), Math.sin(r / R))), R));
  };
  for (const d of PATCHES.discs) {
    draw('polygon', circle(d.at, d.radius), `fill="${KIND[d.kind] ?? '#999'}" fill-opacity="0.85" stroke="none"`);
    if (d.ring) draw('polygon', circle(d.at, d.ring[0]), `fill="none" stroke="${KIND.path}" stroke-width="${d.ring[1]}" stroke-opacity="0.8"`);
  }
  const arc = (a, b, step = 1) => walkPoints({ path: [a, b], loop: false }, step);
  for (const p of PATCHES.paths) lines(arc(p.from, p.to), `fill="none" stroke="${KIND[p.kind] ?? '#999'}" stroke-width="${p.width}" stroke-opacity="0.9" stroke-linecap="butt"`);

  // roads: a great circle, or a circle of latitude round `normal` at `at` metres from the great circle
  for (const road of ROADS) {
    const n = unit(road.normal);
    const e1 = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const e2 = cross(n, e1);
    const a = (road.at ?? 0) / R;
    const ring = Array.from({ length: 721 }, (_, i) => {
      const t = (i / 720) * 2 * Math.PI;
      return mulv(add(mulv(add(mulv(e1, Math.cos(t)), mulv(e2, Math.sin(t))), Math.cos(a)), mulv(n, Math.sin(a))), R);
    });
    lines(ring, `fill="none" stroke="${ROAD[road.kind ?? road.id] ?? '#66666f'}" stroke-width="${road.width}" stroke-opacity="0.95"`);
    lines(ring, 'fill="none" stroke="#e8dcc0" stroke-width="0.1" stroke-opacity="0.5" stroke-dasharray="0.8 0.8"');
  }

  // footprints
  const all = placements();
  for (const p of all) {
    if (!p.drawn) {
      const c = mulv(p.f.up, R);
      const q = proj(c);
      if (q && inView(q, view)) out.push(`<circle cx="${f2(q[0])}" cy="${f2(q[1])}" r="0.5" fill="#ff4d6d"/>`);
      continue;
    }
    draw('polygon', p.drawn, 'fill="#e8dcc0" fill-opacity="0.35" stroke="#e8dcc0" stroke-width="0.12"');
    for (const s of p.solid) draw('polygon', s, 'fill="#ff9f6b" fill-opacity="0.45" stroke="#ff9f6b" stroke-width="0.08"');
  }
  // front marks: a short tick out of the front of each footprint
  for (const p of all) {
    if (!p.drawn) continue;
    const mid = proj(mulv(p.f.up, R));
    const tip = proj(worldAt(p.f, 0, 0.9));
    if (mid && tip) out.push(`<line x1="${f2(mid[0])}" y1="${f2(mid[1])}" x2="${f2(tip[0])}" y2="${f2(tip[1])}" stroke="#ffe08a" stroke-width="0.12"/>`);
  }

  // walkers' paths, people, dogs
  for (const person of PEOPLE) {
    if (!person.walk) continue;
    lines(walkPoints(person.walk, 1.5), 'fill="none" stroke="#7cf0c9" stroke-width="0.18" stroke-dasharray="0.6 0.4"');
  }
  const dots = (list, fill, r) => {
    for (const x of list) {
      const P = x.at ? standingPoint(x.at) : x.walk ? mulv(dirOf(...x.walk.path[0]), R) : null;
      const q = P && proj(P);
      if (!q || !inView(q, view)) continue;
      out.push(`<circle cx="${f2(q[0])}" cy="${f2(q[1])}" r="${r}" fill="${fill}" stroke="#1b1d33" stroke-width="0.08"/>`);
      text([q[0], q[1] - r - 0.2], x.id, 0.55, fill);
    }
  };
  dots(PEOPLE, '#ffa94d', 0.4);
  dots(DOGS, '#c08457', 0.3);

  // labels last, over everything
  for (const p of all) {
    const q = proj(mulv(p.f.up, R));
    if (q && inView(q, view)) text([q[0], q[1] + 0.2], p.id, 0.6, p.drawn ? '#ffffff' : '#ff4d6d');
  }
  text([vx + 1, vy + 2.2], title, 1.6, '#ffffff', 'start');
  text([vx + 1, vy + vh - 1], `R = ${R} m   people orange, dogs brown, walks green dashed, solid colliders orange outline, pink = no model yet`, 0.9, '#aab', 'start');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw * 12}" height="${vh * 12}" font-family="sans-serif">\n${out.join('\n')}\n</svg>\n`;
}
const inView = (q, [vx, vy, vw, vh]) => q[0] >= vx && q[0] <= vx + vw && q[1] >= vy && q[1] <= vy + vh;

export function render() {
  const s = maps.north.size;
  const half = 16;
  const lap = 2 * Math.PI * R;
  return {
    north: drawMap('NORTH hemisphere (azimuthal, pole in the middle, lon 0 at the bottom, lon 90 to the right)', [-s, -s, 2 * s, 2 * s], maps.north.proj),
    south: drawMap('SOUTH hemisphere (seen from below, lon 0 at the bottom, lon 90 to the left)', [-s, -s, 2 * s, 2 * s], maps.south.proj),
    street: drawMap('MAIN STREET unrolled, +-16 m; lon -180 at the left, 180 at the right; north is up', [-lap / 2, -half, lap, 2 * half], (P) => {
      const [lat, lon] = latlon(unit(P));
      return [lon * R * DEG, -lat * R * DEG];
    }, { strip: true }),
  };
}

// ---- PNG: the same SVG filled in by hand, so the map can be looked at without a browser (`--png`) ----
// Reads back the shapes drawMap wrote (polygons, lines, circles); text is left out.

/** An RGBA picture of `svg` at `ppm` pixels a metre, as PNG bytes. */
export function toPng(svg, ppm) {
  const [vx, vy, vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const W = Math.ceil(vw * ppm), H = Math.ceil(vh * ppm);
  const px = new Uint8Array(W * H * 3);
  const rgb = (hex) => (hex?.length === 7 ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : null);
  const at = (x, y) => [(x - vx) * ppm, (y - vy) * ppm];
  /** Fill a polygon (even-odd) in pixels with a colour at some opacity. */
  const fill = (P, c, a) => {
    const ys = P.map((p) => p[1]);
    const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1; y++) {
      const cy = y + 0.5, xs = [];
      for (let i = 0; i < P.length; i++) {
        const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length];
        if ((ay <= cy) !== (by <= cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((m, n) => m - n);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.max(0, Math.round(xs[k])); x < Math.min(W, Math.round(xs[k + 1])); x++) {
          const o = (y * W + x) * 3;
          for (let j = 0; j < 3; j++) px[o + j] += (c[j] - px[o + j]) * a;
        }
      }
    }
  };
  const segment = (p, q, w, c, a) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = ((p[1] - q[1]) / d) * Math.max(w / 2, 0.5), ny = ((q[0] - p[0]) / d) * Math.max(w / 2, 0.5);
    fill([[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]], c, a);
  };
  for (const [, tag, body] of svg.matchAll(/<(polygon|polyline|circle|line|rect) ([^>]*)\/>/g)) {
    const A = Object.fromEntries([...body.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
    const fc = rgb(A.fill), sc = rgb(A.stroke), fa = +(A['fill-opacity'] ?? 1), sa = +(A['stroke-opacity'] ?? 1), sw = +(A['stroke-width'] ?? 0) * ppm;
    if (tag === 'rect') fill([at(+A.x, +A.y), at(+A.x + +A.width, +A.y), at(+A.x + +A.width, +A.y + +A.height), at(+A.x, +A.y + +A.height)], fc, fa);
    else if (tag === 'circle') {
      const r = +A.r * ppm, [cx, cy] = at(+A.cx, +A.cy);
      fill(Array.from({ length: 12 }, (_, i) => [cx + r * Math.cos(i / 1.91), cy + r * Math.sin(i / 1.91)]), fc, fa);
    } else if (tag === 'line') segment(at(+A.x1, +A.y1), at(+A.x2, +A.y2), sw, sc, sa);
    else {
      const P = A.points.trim().split(' ').map((s) => at(...s.split(',').map(Number)));
      if (tag === 'polygon' && fc) fill(P, fc, fa);
      if (sc) for (let i = 0; i + 1 < P.length + (tag === 'polygon' ? 1 : 0); i++) segment(P[i], P[(i + 1) % P.length], sw, sc, sa);
    }
  }
  // PNG: 8-bit RGB, no filter, one deflated IDAT
  const raw = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    let c = 0xffffffff;
    for (const b of body) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE((c ^ 0xffffffff) >>> 0, body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

if (import.meta.main) {
  const dir = join(ROOT, 'tools', 'blender', 'out');
  mkdirSync(dir, { recursive: true });
  const svgs = render();
  for (const [name, svg] of Object.entries(svgs)) {
    writeFileSync(join(dir, `map-${name}.svg`), svg);
    console.log(`wrote tools/blender/out/map-${name}.svg`);
    if (process.argv.includes('--png')) {
      writeFileSync(join(dir, `map-${name}.png`), toPng(svg, name === 'street' ? 7 : 9));
      console.log(`wrote tools/blender/out/map-${name}.png`);
    }
  }
  const missing = [...new Set(LAYOUT.filter((e) => !e.partOf && !modelOf(e.asset)).map((e) => e.asset))];
  if (missing.length) console.log(`no GLB yet for: ${missing.join(', ')}`);
}
