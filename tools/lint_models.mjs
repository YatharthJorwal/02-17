#!/usr/bin/env node
// Model linter: hunts what the eye catches late. Reads public/models/*.glb and reports, per model,
//   1 floaters   connected pieces of a drawn mesh that touch nothing and do not reach the ground
//   2 feet       the lowest drawn point near the model's origin against the ground
//   3 gaps       geometry modelled on a flat z = 0 that hangs over the curved ground (a skirt too short)
//   4 z-fighting coplanar faces of different pieces and colours that overlap
//   5 doors      rooms the cat cannot walk into from the street (a riser over 0.18 m and no ramp)
//   6 counts     triangles over 25,000, nodes over 400
//
//   node tools/lint_models.mjs [names...] [--radius 28] [--json | --md]
//
// The ground under a model is a ball of radius R touching the model's origin: at distance d it lies
// R - sqrt(R^2 - d^2) below local z = 0. Positions are printed in BLENDER axes (x right, y back, z up),
// because the fix is made in tools/blender/build_*.py. Exit code is always 0: this is a report, not a gate.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseGlb } from './inspect_glb.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MODELS = join(ROOT, 'public', 'models');

const TOUCH = 0.02; // two pieces closer than this touch
const LIFT = 0.03; // a lowest point further than this above the ground is off the ground
const FLAT = 0.12; // geometry whose underside is below this was modelled to stand on the ground
const RISER = 0.18; // the walker climbs this and no more
const BODY = 0.3; // headroom the cat needs
const MAX_TRIS = 25000;
const MAX_NODES = 400;

// nodes the engine moves or lets fall: never reported as floaters, and whatever touches them is held
const MOVED = /^(dyn_|wheel_|lift_cabin$|lift_gate_|fan_blades$|bowl_food$|bag_food$|bell$|drum$|clothes$|leaves$|breath$)/;
const PUPPETS = new Set(['cat', 'person', 'dog']);
const MARK = /^(pt|light|spawn|cam)_/;

// ---- reading a GLB into triangles in the model's own frame (glTF axes: y up, +z front) ----

const mul = (a, b) => {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const localMatrix = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale || [1, 1, 1];
  const [tx, ty, tz] = n.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
};
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function accessor(json, bin, index) {
  const acc = json.accessors[index];
  const view = json.bufferViews[acc.bufferView];
  const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
  const [read, bytes] = { 5126: ['readFloatLE', 4], 5125: ['readUInt32LE', 4], 5123: ['readUInt16LE', 2], 5121: ['readUInt8', 1] }[acc.componentType];
  const stride = view.byteStride || size * bytes;
  const start = (view.byteOffset || 0) + (acc.byteOffset || 0);
  const out = new Float64Array(acc.count * size);
  for (let i = 0; i < acc.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = bin[read](start + i * stride + k * bytes);
  return out;
}

/** One node's triangles in the model frame: T has 9 numbers a triangle, M its material index. */
function nodeTriangles(json, bin, node, world) {
  const T = [];
  const M = [];
  for (const prim of json.meshes[node.mesh].primitives) {
    if ((prim.mode ?? 4) !== 4) continue;
    if (prim.extensions?.KHR_draco_mesh_compression) throw new Error('Draco-compressed: not read by this tool');
    const p = accessor(json, bin, prim.attributes.POSITION);
    const index = prim.indices !== undefined ? accessor(json, bin, prim.indices) : Float64Array.from({ length: p.length / 3 }, (_, i) => i);
    for (const i of index) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      T.push(world[0] * x + world[4] * y + world[8] * z + world[12], world[1] * x + world[5] * y + world[9] * z + world[13], world[2] * x + world[6] * y + world[10] * z + world[14]);
    }
    for (let i = 0; i < index.length / 3; i++) M.push(prim.material ?? -1);
  }
  return { T, M };
}

const bounds = (T) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < T.length; i++) {
    const k = i % 3;
    if (T[i] < min[k]) min[k] = T[i];
    if (T[i] > max[k]) max[k] = T[i];
  }
  return { min, max };
};

/** Split a node's triangles into pieces that share no vertex (the boxes and blobs a build script joined). */
function split(name, moved, T, M, mats) {
  const ids = new Map();
  const corner = new Int32Array(T.length / 3);
  for (let i = 0; i < corner.length; i++) {
    const key = `${Math.round(T[i * 3] * 1e4)},${Math.round(T[i * 3 + 1] * 1e4)},${Math.round(T[i * 3 + 2] * 1e4)}`;
    if (!ids.has(key)) ids.set(key, ids.size);
    corner[i] = ids.get(key);
  }
  const parent = Int32Array.from({ length: ids.size }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let t = 0; t < corner.length; t += 3) {
    parent[find(corner[t + 1])] = find(corner[t]);
    parent[find(corner[t + 2])] = find(corner[t]);
  }
  const groups = new Map();
  for (let t = 0; t < corner.length; t += 3) {
    const root = find(corner[t]);
    if (!groups.has(root)) groups.set(root, { T: [], M: [] });
    const g = groups.get(root);
    for (let k = 0; k < 9; k++) g.T.push(T[t * 3 + k]);
    g.M.push(M[t / 3]);
  }
  return [...groups.values()].map((g) => ({
    node: name,
    moved,
    own: true,
    T: Float64Array.from(g.T),
    M: g.M,
    mats: [...new Set(g.M)].map((i) => mats[i] ?? '(none)'),
    ...bounds(g.T),
  }));
}

export function loadModel(file) {
  const name = basename(file, '.glb');
  const { json, bin } = parseGlb(readFileSync(file));
  const mats = (json.materials || []).map((m) => m.name ?? '?');
  const model = { name, nodes: 0, tris: 0, pieces: [], cols: [], zones: [], lift: false, puppet: PUPPETS.has(name) };
  const walk = (i, parent, moved, top) => {
    const n = json.nodes[i];
    const world = mul(parent, localMatrix(n));
    const nm = n.name ?? '';
    model.nodes++;
    moved ||= !top && MOVED.test(nm); // the root carries the asset's name, as in core/assets.js
    if (nm === 'lift_cabin') model.lift = true;
    if (n.mesh !== undefined) {
      const { T, M } = nodeTriangles(json, bin, n, world);
      model.tris += T.length / 9;
      if (!top && nm.startsWith('col_')) model.cols.push({ node: nm, moved, T: Float64Array.from(T), ...bounds(T) });
      else if (!top && nm.startsWith('zone_')) model.zones.push({ node: nm, kind: n.extras?.kind, room: n.extras?.room ?? nm.slice(5), floor: n.extras?.floor ?? 0, ...bounds(T) });
      else if (top || !MARK.test(nm)) model.pieces.push(...split(nm, moved || model.puppet, T, M, mats));
    }
    for (const c of n.children || []) walk(c, world, moved, false);
  };
  for (const scene of json.scenes || []) for (const root of scene.nodes || []) walk(root, IDENTITY, false, true);
  return model;
}

// ---- geometry ----

const makeGround = (R) => (x, z) => -(R - Math.sqrt(Math.max(0, R * R - x * x - z * z)));
const blender = (x, y, z) => [x, -z, y].map((v) => +v.toFixed(2) + 0); // glTF point -> Blender axes
const cm = (v) => +v.toFixed(3);

/** Does triangle o of T touch the box (centre c, half size h)? Separating axes, after Akenine-Moller. */
function triBox(T, o, cx, cy, cz, hx, hy, hz) {
  const ax = T[o] - cx, ay = T[o + 1] - cy, az = T[o + 2] - cz;
  const bx = T[o + 3] - cx, by = T[o + 4] - cy, bz = T[o + 5] - cz;
  const dx = T[o + 6] - cx, dy = T[o + 7] - cy, dz = T[o + 8] - cz;
  if (Math.min(ax, bx, dx) > hx || Math.max(ax, bx, dx) < -hx) return false;
  if (Math.min(ay, by, dy) > hy || Math.max(ay, by, dy) < -hy) return false;
  if (Math.min(az, bz, dz) > hz || Math.max(az, bz, dz) < -hz) return false;
  const edges = [bx - ax, by - ay, bz - az, dx - bx, dy - by, dz - bz, ax - dx, ay - dy, az - dz];
  for (let e = 0; e < 9; e += 3) {
    const ex = edges[e], ey = edges[e + 1], ez = edges[e + 2];
    let p0 = ey * az - ez * ay, p1 = ey * bz - ez * by, p2 = ey * dz - ez * dy; // x cross e
    let r = hy * Math.abs(ez) + hz * Math.abs(ey);
    if (Math.min(p0, p1, p2) > r || Math.max(p0, p1, p2) < -r) return false;
    p0 = ez * ax - ex * az; p1 = ez * bx - ex * bz; p2 = ez * dx - ex * dz; // y cross e
    r = hx * Math.abs(ez) + hz * Math.abs(ex);
    if (Math.min(p0, p1, p2) > r || Math.max(p0, p1, p2) < -r) return false;
    p0 = ex * ay - ey * ax; p1 = ex * by - ey * bx; p2 = ex * dy - ey * dx; // z cross e
    r = hx * Math.abs(ey) + hy * Math.abs(ex);
    if (Math.min(p0, p1, p2) > r || Math.max(p0, p1, p2) < -r) return false;
  }
  const nx = edges[1] * edges[5] - edges[2] * edges[4], ny = edges[2] * edges[3] - edges[0] * edges[5], nz = edges[0] * edges[4] - edges[1] * edges[3];
  return Math.abs(nx * ax + ny * ay + nz * az) <= hx * Math.abs(nx) + hy * Math.abs(ny) + hz * Math.abs(nz);
}

const anyTriIn = (T, min, max) => {
  const cx = (min[0] + max[0]) / 2, cy = (min[1] + max[1]) / 2, cz = (min[2] + max[2]) / 2;
  const hx = (max[0] - min[0]) / 2 + 1e-6, hy = (max[1] - min[1]) / 2 + 1e-6, hz = (max[2] - min[2]) / 2 + 1e-6;
  for (let o = 0; o < T.length; o += 9) if (triBox(T, o, cx, cy, cz, hx, hy, hz)) return true;
  return false;
};

/** Height at which the vertical line through (x, z) meets triangle o of T, or NaN. */
function yAt(T, o, x, z) {
  const x0 = T[o], z0 = T[o + 2], x1 = T[o + 3], z1 = T[o + 5], x2 = T[o + 6], z2 = T[o + 8];
  const den = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
  if (Math.abs(den) < 1e-12) return NaN;
  const a = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / den;
  const b = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / den;
  if (a < 0 || b < 0 || a + b > 1) return NaN;
  return a * T[o + 1] + b * T[o + 4] + (1 - a - b) * T[o + 7];
}

/** The part of triangle o inside an xz rectangle, as a flat list of points. */
function clipRect(T, o, x0, x1, z0, z1) {
  let p = [T[o], T[o + 1], T[o + 2], T[o + 3], T[o + 4], T[o + 5], T[o + 6], T[o + 7], T[o + 8]];
  for (const [k, bound, sign] of [[0, x0, 1], [0, x1, -1], [2, z0, 1], [2, z1, -1]]) {
    const q = [];
    for (let i = 0; i < p.length; i += 3) {
      const j = (i + 3) % p.length;
      const a = (p[i + k] - bound) * sign, c = (p[j + k] - bound) * sign;
      if (a >= 0) q.push(p[i], p[i + 1], p[i + 2]);
      if (a >= 0 !== c >= 0) {
        const t = a / (a - c);
        q.push(p[i] + t * (p[j] - p[i]), p[i + 1] + t * (p[j + 1] - p[i + 1]), p[i + 2] + t * (p[j + 2] - p[i + 2]));
      }
    }
    p = q;
    if (!p.length) break;
  }
  return p;
}

const describe = (piece) => ({ node: piece.node, mats: piece.mats });

// ---- 1 floaters ----

function floaters(pieces, ground, ownTris) {
  // how far each piece's lowest point is above the ground under it
  for (const p of pieces) {
    p.lift = Infinity;
    for (let i = 0; i < p.T.length; i += 3) p.lift = Math.min(p.lift, p.T[i + 1] - ground(p.T[i], p.T[i + 2]));
  }
  // pieces that touch, joined into clusters
  const parent = pieces.map((_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const h = TOUCH / 2;
  for (let a = 0; a < pieces.length; a++) {
    const A = pieces[a];
    for (let b = a + 1; b < pieces.length; b++) {
      const B = pieces[b];
      if (find(a) === find(b)) continue;
      const min = [0, 1, 2].map((k) => Math.max(A.min[k], B.min[k]) - h);
      const max = [0, 1, 2].map((k) => Math.min(A.max[k], B.max[k]) + h);
      if (min[0] > max[0] || min[1] > max[1] || min[2] > max[2]) continue;
      if (anyTriIn(A.T, min, max) && anyTriIn(B.T, min, max)) parent[find(a)] = find(b);
    }
  }
  const clusters = new Map();
  pieces.forEach((p, i) => {
    const root = find(i);
    if (!clusters.has(root)) clusters.set(root, []);
    clusters.get(root).push(p);
    p.cluster = root;
  });

  const out = [];
  for (const [root, members] of clusters) {
    if (members.some((p) => p.moved || !p.own || p.lift <= LIFT)) continue; // held, or it reaches the ground
    const T = members.flatMap((p) => [...p.T]);
    const { min, max } = bounds(T);
    const tris = T.length / 9;
    if (tris > ownTris / 2) continue; // the whole model is off the ground: check 2 says so
    const others = pieces.filter((p) => p.cluster !== root);
    // what is under it: the nearest surface below five points of its underside, or the ground
    let gap = Infinity, over = 'the ground', above = Infinity;
    for (const [fx, fz] of [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const x = min[0] + (max[0] - min[0]) * fx, z = min[2] + (max[2] - min[2]) * fz;
      let best = min[1] - ground(x, z), on = 'the ground';
      for (const p of others) {
        if (x < p.min[0] || x > p.max[0] || z < p.min[2] || z > p.max[2]) continue;
        for (let o = 0; o < p.T.length; o += 9) {
          const y = yAt(p.T, o, x, z);
          if (y <= min[1] + 1e-3 && min[1] - y < best) (best = Math.max(0, min[1] - y)), (on = p.node);
          if (y >= max[1] - 1e-3 && y - max[1] < above) above = y - max[1];
        }
      }
      if (best < gap) (gap = best), (over = on);
    }
    members.forEach((p) => (p.floats = true));
    out.push({
      ...describe(members[0]),
      mats: [...new Set(members.flatMap((p) => p.mats))],
      pieces: members.length,
      tris,
      size: blender(max[0] - min[0], max[1] - min[1], -(max[2] - min[2])),
      at: blender((min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2),
      gap: cm(gap),
      over,
      aboveGround: cm(Math.min(...members.map((p) => p.lift))),
      hanging: above <= 3,
    });
  }
  return out.sort((a, b) => b.gap - a.gap);
}

// ---- 2 feet ----

function feet(pieces, ground, model) {
  let foot = Infinity, base = Infinity;
  for (const p of pieces) {
    if (!p.own) continue;
    base = Math.min(base, p.lift);
    if (p.max[0] < -0.5 || p.min[0] > 0.5 || p.max[2] < -0.5 || p.min[2] > 0.5) continue;
    for (let o = 0; o < p.T.length; o += 9) {
      const poly = clipRect(p.T, o, -0.5, 0.5, -0.5, 0.5);
      for (let i = 0; i < poly.length; i += 3) foot = Math.min(foot, poly[i + 1] - ground(poly[i], poly[i + 2]));
    }
  }
  const loose = model.puppet || pieces.every((p) => !p.own || p.moved); // it rests where it is modelled, nothing digs it in
  return {
    foot: Number.isFinite(foot) ? cm(foot) : null,
    base: Number.isFinite(base) ? cm(base) : null,
    hover: base > LIFT && Number.isFinite(base),
    sunk: loose && base < -LIFT,
  };
}

// ---- 3 gaps under geometry that was modelled on a flat ground ----

function gaps(pieces, ground) {
  const solid = pieces.filter((p) => p.own && !p.moved);
  if (!solid.length) return [];
  const S = 0.2;
  const x0 = Math.min(...solid.map((p) => p.min[0])) - S, z0 = Math.min(...solid.map((p) => p.min[2])) - S;
  const nx = Math.ceil((Math.max(...solid.map((p) => p.max[0])) - x0) / S) + 1, nz = Math.ceil((Math.max(...solid.map((p) => p.max[2])) - z0) / S) + 1;
  const low = new Float64Array(nx * nz).fill(Infinity); // lowest geometry in the cell
  const gap = new Float64Array(nx * nz).fill(Infinity); // ... and how far the ground is under it
  const who = new Int32Array(nx * nz).fill(-1);
  solid.forEach((p, index) => {
    for (let o = 0; o < p.T.length; o += 9) {
      const xs = [p.T[o], p.T[o + 3], p.T[o + 6]], zs = [p.T[o + 2], p.T[o + 5], p.T[o + 8]];
      const i0 = Math.floor((Math.min(...xs) - x0) / S), i1 = Math.floor((Math.max(...xs) - x0) / S);
      const j0 = Math.floor((Math.min(...zs) - z0) / S), j1 = Math.floor((Math.max(...zs) - z0) / S);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const poly = i0 === i1 && j0 === j1 ? p.T.subarray(o, o + 9) : clipRect(p.T, o, x0 + i * S, x0 + (i + 1) * S, z0 + j * S, z0 + (j + 1) * S);
        const c = i * nz + j;
        for (let k = 0; k < poly.length; k += 3) {
          const g = poly[k + 1] - ground(poly[k], poly[k + 2]);
          if (g < gap[c]) (gap[c] = g), (who[c] = index);
          if (poly[k + 1] < low[c]) low[c] = poly[k + 1];
        }
      }
    }
  });
  // what can be seen from outside: flood in from the edge through every cell that is not shut down to the ground
  const open = new Uint8Array(nx * nz);
  const queue = [];
  const visit = (i, j) => {
    if (i < 0 || j < 0 || i >= nx || j >= nz || open[i * nz + j] || gap[i * nz + j] <= LIFT) return;
    open[i * nz + j] = 1;
    queue.push(i, j);
  };
  for (let i = 0; i < nx; i++) visit(i, 0), visit(i, nz - 1);
  for (let j = 0; j < nz; j++) visit(0, j), visit(nx - 1, j);
  while (queue.length) {
    const j = queue.pop(), i = queue.pop();
    visit(i + 1, j), visit(i - 1, j), visit(i, j + 1), visit(i, j - 1);
  }
  const found = new Map();
  for (let c = 0; c < nx * nz; c++) {
    if (!open[c] || low[c] > FLAT || !Number.isFinite(gap[c])) continue;
    const p = solid[who[c]];
    if (p.floats) continue; // already listed as a floater
    const x = x0 + (Math.floor(c / nz) + 0.5) * S, z = z0 + ((c % nz) + 0.5) * S;
    const f = found.get(p) ?? { ...describe(p), gap: 0, cells: 0 };
    f.cells++;
    if (gap[c] > f.gap) Object.assign(f, { gap: cm(gap[c]), at: blender(x, low[c], z), d: +Math.hypot(x, z).toFixed(2) });
    found.set(p, f);
  }
  return [...found.values()].sort((a, b) => b.gap - a.gap);
}

// ---- 4 z-fighting ----

function zfight(pieces) {
  const n = pieces.reduce((sum, p) => sum + p.T.length / 9, 0);
  const P = new Float64Array(n * 9), N = new Float64Array(n * 4), B = new Float64Array(n * 6);
  const piece = new Int32Array(n), mat = [];
  let t = 0;
  pieces.forEach((p, index) => {
    for (let o = 0; o < p.T.length; o += 9) {
      const ux = p.T[o + 3] - p.T[o], uy = p.T[o + 4] - p.T[o + 1], uz = p.T[o + 5] - p.T[o + 2];
      const vx = p.T[o + 6] - p.T[o], vy = p.T[o + 7] - p.T[o + 1], vz = p.T[o + 8] - p.T[o + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz);
      if (len < 1e-8) continue; // a sliver has no face to fight with
      P.set(p.T.subarray(o, o + 9), t * 9);
      N.set([nx / len, ny / len, nz / len, (nx * p.T[o] + ny * p.T[o + 1] + nz * p.T[o + 2]) / len], t * 4);
      for (let k = 0; k < 3; k++) {
        B[t * 6 + k] = Math.min(p.T[o + k], p.T[o + 3 + k], p.T[o + 6 + k]) - 0.002;
        B[t * 6 + 3 + k] = Math.max(p.T[o + k], p.T[o + 3 + k], p.T[o + 6 + k]) + 0.002;
      }
      piece[t] = index;
      mat[t++] = pieces[index].own ? `${index}:${p.M[o / 9]}` : `ctx:${p.mats[0]}`;
    }
  });
  const C = 0.5;
  const cells = new Map();
  for (let i = 0; i < t; i++) {
    for (let x = Math.floor(B[i * 6] / C); x <= Math.floor(B[i * 6 + 3] / C); x++)
      for (let y = Math.floor(B[i * 6 + 1] / C); y <= Math.floor(B[i * 6 + 4] / C); y++)
        for (let z = Math.floor(B[i * 6 + 2] / C); z <= Math.floor(B[i * 6 + 5] / C); z++) {
          const key = `${x},${y},${z}`;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(i);
        }
  }
  const matName = (i) => {
    const p = pieces[piece[i]];
    return p.own ? p.mats[[...new Set(p.M)].indexOf(+mat[i].split(':')[1])] : p.mats[0];
  };
  const COS = Math.cos(Math.PI / 180);
  const pairs = new Map();
  for (const [key, list] of cells) {
    const [cx, cy, cz] = key.split(',').map(Number);
    for (let a = 0; a < list.length; a++) {
      const i = list[a];
      for (let b = a + 1; b < list.length; b++) {
        const j = list[b];
        if (piece[i] === piece[j]) continue;
        if (!pieces[piece[i]].own && !pieces[piece[j]].own) continue;
        if (N[i * 4] * N[j * 4] + N[i * 4 + 1] * N[j * 4 + 1] + N[i * 4 + 2] * N[j * 4 + 2] < COS) continue;
        // each pair once: in the cell that holds the low corner of what their boxes share
        const lx = Math.max(B[i * 6], B[j * 6]), ly = Math.max(B[i * 6 + 1], B[j * 6 + 1]), lz = Math.max(B[i * 6 + 2], B[j * 6 + 2]);
        if (lx > Math.min(B[i * 6 + 3], B[j * 6 + 3]) || ly > Math.min(B[i * 6 + 4], B[j * 6 + 4]) || lz > Math.min(B[i * 6 + 5], B[j * 6 + 5])) continue;
        if (Math.floor(lx / C) !== cx || Math.floor(ly / C) !== cy || Math.floor(lz / C) !== cz) continue;
        const jx = (P[j * 9] + P[j * 9 + 3] + P[j * 9 + 6]) / 3, jy = (P[j * 9 + 1] + P[j * 9 + 4] + P[j * 9 + 7]) / 3, jz = (P[j * 9 + 2] + P[j * 9 + 5] + P[j * 9 + 8]) / 3;
        if (Math.abs(N[i * 4] * jx + N[i * 4 + 1] * jy + N[i * 4 + 2] * jz - N[i * 4 + 3]) > 0.002) continue;
        const shared = overlap(P, i, j, N);
        if (shared.area < 1e-7) continue;
        const lo = Math.min(piece[i], piece[j]), hi = Math.max(piece[i], piece[j]);
        const id = `${lo}|${hi}|${piece[i] === lo ? matName(i) : matName(j)}|${piece[i] === lo ? matName(j) : matName(i)}`;
        const pair = pairs.get(id) ?? { a: lo, b: hi, area: 0, x: 0, y: 0, z: 0, up: N[i * 4 + 1], mats: id.split('|').slice(2) };
        pair.area += shared.area;
        pair.x += shared.x * shared.area, pair.y += shared.y * shared.area, pair.z += shared.z * shared.area;
        pairs.set(id, pair);
      }
    }
  }
  let same = 0;
  const out = [];
  for (const pair of pairs.values()) {
    if (pair.area <= 4e-4) continue;
    if (pair.mats[0] === pair.mats[1]) {
      same++; // the same colour on the same plane cannot flicker
      continue;
    }
    // an underside close to the ground is seen by nobody
    if (pair.up < -0.7 && pair.y / pair.area < 0.6) {
      same++;
      continue;
    }
    out.push({
      a: `${pieces[pair.a].node} [${pair.mats[0]}]`,
      b: `${pieces[pair.b].node}${pieces[pair.b].own ? '' : ' (parent model)'} [${pair.mats[1]}]`,
      area: +(pair.area * 1e4).toFixed(0), // cm2
      at: blender(pair.x / pair.area, pair.y / pair.area, pair.z / pair.area),
      facing: pair.up > 0.7 ? 'up' : pair.up < -0.7 ? 'down' : 'side',
    });
  }
  return { list: out.sort((a, b) => b.area - a.area), same };
}

/** Area and middle of what triangles i and j share, both flattened onto i's plane. */
function overlap(P, i, j, N) {
  const nx = N[i * 4], ny = N[i * 4 + 1], nz = N[i * 4 + 2];
  // a basis in the plane
  let ux = Math.abs(nx) < 0.9 ? 0 : -nz, uy = Math.abs(nx) < 0.9 ? -nz : 0, uz = Math.abs(nx) < 0.9 ? ny : nx;
  const ul = Math.hypot(ux, uy, uz);
  (ux /= ul), (uy /= ul), (uz /= ul);
  const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
  const flat = (t) => [0, 3, 6].map((k) => [P[t * 9 + k] * ux + P[t * 9 + k + 1] * uy + P[t * 9 + k + 2] * uz, P[t * 9 + k] * vx + P[t * 9 + k + 1] * vy + P[t * 9 + k + 2] * vz]);
  const clip = flat(i);
  let poly = flat(j);
  const turn = Math.sign((clip[1][0] - clip[0][0]) * (clip[2][1] - clip[0][1]) - (clip[1][1] - clip[0][1]) * (clip[2][0] - clip[0][0]));
  for (let e = 0; e < 3 && poly.length; e++) {
    const a = clip[e], b = clip[(e + 1) % 3];
    const side = (p) => turn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const next = [];
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length];
      const sp = side(p), sq = side(q);
      if (sp >= 0) next.push(p);
      if (sp >= 0 !== sq >= 0) next.push([p[0] + ((q[0] - p[0]) * sp) / (sp - sq), p[1] + ((q[1] - p[1]) * sp) / (sp - sq)]);
    });
    poly = next;
  }
  let area = 0, mx = 0, my = 0;
  poly.forEach((p, k) => {
    const q = poly[(k + 1) % poly.length];
    area += p[0] * q[1] - q[0] * p[1];
    (mx += p[0]), (my += p[1]);
  });
  if (!poly.length) return { area: 0 };
  (mx /= poly.length), (my /= poly.length);
  const d = N[i * 4 + 3];
  return { area: Math.abs(area) / 2, x: mx * ux + my * vx + d * nx, y: mx * uy + my * vy + d * ny, z: mx * uz + my * vz + d * nz };
}

// ---- 5 doors: can the cat walk in from the street? ----

function doors(model, ground) {
  const rooms = model.zones.filter((z) => z.kind === 'room');
  const cols = model.cols.filter((c) => !c.moved);
  if (!rooms.length || !cols.length) return [];
  const S = 0.1;
  const x0 = Math.min(...cols.map((c) => c.min[0])) - 1.5, z0 = Math.min(...cols.map((c) => c.min[2])) - 1.5;
  const nx = Math.ceil((Math.max(...cols.map((c) => c.max[0])) + 1.5 - x0) / S), nz = Math.ceil((Math.max(...cols.map((c) => c.max[2])) + 1.5 - z0) / S);
  // the sample point of a cell sits a hair off its middle, so it never lands on a box's diagonal
  const px = (i) => x0 + (i + 0.5) * S + 0.0013, pz = (j) => z0 + (j + 0.5) * S + 0.0007;
  const solid = Array.from({ length: nx * nz }, () => []); // [bottom, top, walkable top] of every collider over the cell
  for (const c of cols) {
    const i0 = Math.max(0, Math.floor((c.min[0] - x0) / S)), i1 = Math.min(nx - 1, Math.floor((c.max[0] - x0) / S));
    const j0 = Math.max(0, Math.floor((c.min[2] - z0) / S)), j1 = Math.min(nz - 1, Math.floor((c.max[2] - z0) / S));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      let lo = Infinity, hi = -Infinity, slope = 0;
      for (let o = 0; o < c.T.length; o += 9) {
        const y = yAt(c.T, o, px(i), pz(j));
        if (Number.isNaN(y)) continue;
        lo = Math.min(lo, y);
        if (y > hi) {
          hi = y;
          const ux = c.T[o + 3] - c.T[o], uy = c.T[o + 4] - c.T[o + 1], uz = c.T[o + 5] - c.T[o + 2];
          const vx = c.T[o + 6] - c.T[o], vy = c.T[o + 7] - c.T[o + 1], vz = c.T[o + 8] - c.T[o + 2];
          slope = Math.abs(uz * vx - ux * vz) / Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        }
      }
      if (hi > -Infinity) solid[i * nz + j].push([lo, hi, slope > 0.64]); // cos 50 degrees
    }
  }
  // where a cat can stand: on the ground and on walkable tops, with room for its body and no wall beside it
  const blocked = (i, j, h, wallsOnly) => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return false;
    for (const [lo, hi] of solid[i * nz + j]) if (lo < h + BODY && hi > h + (wallsOnly ? RISER + 0.005 : LIFT)) return true;
    return false;
  };
  const start = new Int32Array(nx * nz + 1);
  const height = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    start[i * nz + j] = height.length;
    const g = ground(px(i), pz(j));
    for (const h of [g, ...solid[i * nz + j].filter((s) => s[2] && s[1] > g).map((s) => s[1])]) {
      let free = !blocked(i, j, h, false);
      for (let a = -1; a <= 1 && free; a++) for (let b = -1; b <= 1 && free; b++) if ((a || b) && blocked(i + a, j + b, h, true)) free = false;
      if (free) height.push(h);
    }
  }
  start[nx * nz] = height.length;
  // the easiest way to every standing place: the path whose highest riser is lowest (Dijkstra on that)
  const cost = new Float64Array(height.length).fill(Infinity);
  const where = new Int32Array(height.length).fill(-1); // the state on top of that highest riser
  const cellOf = new Int32Array(height.length);
  for (let c = 0; c < nx * nz; c++) for (let s = start[c]; s < start[c + 1]; s++) cellOf[s] = c;
  const heap = [];
  const push = (s, value) => {
    heap.push([value, s]);
    for (let k = heap.length - 1; k > 0; ) {
      const up = (k - 1) >> 1;
      if (heap[up][0] <= heap[k][0]) break;
      [heap[up], heap[k]] = [heap[k], heap[up]];
      k = up;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let k = 0; ; ) {
        let m = k;
        for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    if (i && j && i < nx - 1 && j < nz - 1) continue;
    const s = start[i * nz + j];
    if (s < start[i * nz + j + 1] && Math.abs(height[s] - ground(px(i), pz(j))) < 1e-9) (cost[s] = 0), push(s, 0);
  }
  while (heap.length) {
    const [value, s] = pop();
    if (value > cost[s]) continue;
    const i = Math.floor(cellOf[s] / nz), j = cellOf[s] % nz;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (i + a < 0 || j + b < 0 || i + a >= nx || j + b >= nz) continue;
      const c = (i + a) * nz + j + b;
      for (let to = start[c]; to < start[c + 1]; to++) {
        const rise = height[to] - height[s];
        if (rise < -3) continue; // nobody drops three metres into a room
        const next = Math.max(value, rise);
        if (next < cost[to]) {
          cost[to] = next;
          where[to] = rise >= value ? to : where[s];
          push(to, next);
        }
      }
    }
  }
  const out = [];
  for (const room of rooms) {
    let best = Infinity, at = -1;
    for (let i = Math.max(0, Math.floor((room.min[0] - x0) / S)); i <= Math.min(nx - 1, Math.floor((room.max[0] - x0) / S)); i++)
      for (let j = Math.max(0, Math.floor((room.min[2] - z0) / S)); j <= Math.min(nz - 1, Math.floor((room.max[2] - z0) / S)); j++)
        for (let s = start[i * nz + j]; s < start[i * nz + j + 1]; s++)
          if (height[s] > room.min[1] - 0.3 && height[s] < room.min[1] + 1 && cost[s] < best) (best = cost[s]), (at = where[s]);
    const upper = room.min[1] > 1.5;
    if (best <= RISER + 0.005) continue;
    const spot = at < 0 ? null : blender(px(Math.floor(cellOf[at] / nz)), height[at], pz(cellOf[at] % nz));
    out.push({ room: room.room, riser: Number.isFinite(best) ? cm(best) : null, at: spot, byLift: upper && model.lift });
  }
  return out;
}

// ---- one model, all checks ----

export function lint(name, { radius = 28, partOf = {} } = {}) {
  const ground = makeGround(radius);
  const model = loadModel(join(MODELS, `${name}.glb`));
  const pieces = [...model.pieces];
  // a model placed inside another (the room in his building) stands on the other's floors
  const parent = partOf[name];
  if (parent && existsSync(join(MODELS, `${parent}.glb`))) for (const p of loadModel(join(MODELS, `${parent}.glb`)).pieces) pieces.push({ ...p, own: false });
  const ownTris = model.pieces.filter((p) => !p.moved).reduce((sum, p) => sum + p.T.length / 9, 0);
  const result = { name, tris: model.tris, nodes: model.nodes, pieces: model.pieces.length };
  result.floaters = floaters(pieces, ground, ownTris);
  result.feet = feet(pieces, ground, model);
  if (parent) result.feet.hover = false; // it hangs where its parent's floor is
  result.gaps = parent ? [] : gaps(pieces, ground);
  const z = zfight(pieces);
  result.zfight = z.list;
  result.zfightSameColour = z.same;
  result.doors = parent ? [] : doors(model, ground);
  result.flags = [model.tris > MAX_TRIS && `${model.tris} triangles`, model.nodes > MAX_NODES && `${model.nodes} nodes`].filter(Boolean);
  return result;
}

// ---- reporting ----

/** Which build script makes which model: the script that names it in quotes. */
function scripts(names) {
  const dir = join(ROOT, 'tools', 'blender');
  const texts = readdirSync(dir).filter((f) => /^build_.*\.py$/.test(f)).map((f) => [f, readFileSync(join(dir, f), 'utf8')]);
  // its own file, a build_<name> function, a NAME = "<name>", or the first script that quotes it
  const find = (n) => (texts.find(([f]) => f === `build_${n}.py`)
    ?? texts.find(([, t]) => t.includes(`def build_${n}(`) || new RegExp(`^NAME\\s*=\\s*["']${n}["']`, 'm').test(t))
    ?? texts.find(([, t]) => new RegExp(`["']${n}["']`).test(t)))?.[0] ?? '(no script found)';
  return Object.fromEntries(names.map((n) => [n, find(n)]));
}

const where = (at) => (at ? `(${at.join(', ')})` : '');
const piece = (f) => `\`${f.node}\` [${f.mats.join(', ')}]`;

const LINES = {
  floaters: (f) => `${piece(f)} ${f.size.map(Math.abs).join(' x ')} at ${where(f.at)}: ${f.gap} m above ${f.over === 'the ground' ? 'the ground' : `\`${f.over}\``}`
    + `${f.pieces > 1 ? `, ${f.pieces} pieces` : ''}. Fix: ${f.over === 'the ground' ? `sink it ${f.gap} m, or stand it on something that belongs to the model` : `lower it ${f.gap} m, or join it to what holds it`}.`,
  hanging: (f) => `${piece(f)} ${f.size.map(Math.abs).join(' x ')} at ${where(f.at)}: touches nothing, ${f.gap} m above ${f.over === 'the ground' ? 'the ground' : `\`${f.over}\``}, something is over it. Check by eye.`,
  gaps: (f) => `${piece(f)} at ${where(f.at)}, ${f.d} m out: ${f.gap} m of air under it (${f.cells} cells of 0.2 m). Fix: carry it down to z = ${(f.at[2] - f.gap - 0.05).toFixed(2)} or lower.`,
  zfight: (f) => `${f.a} and ${f.b}: ${f.area} cm2 on one plane, facing ${f.facing}, at ${where(f.at)}. Fix: move one 0.01 m or cut it away.`,
  doors: (f) => f.riser === null
    ? `room \`${f.room}\`: no way in on foot${f.byLift ? ' (the lift goes there)' : ''}.`
    : `room \`${f.room}\`: the easiest way in has a riser of ${f.riser} m at ${where(f.at)}${f.byLift ? ' (the lift goes there)' : ''}. Fix: a ramp collider down to the true ground.`,
};

function findings(r) {
  const out = [];
  const add = (kind, score, text) => out.push({ kind, score, text });
  for (const f of r.doors) if (!f.byLift) add('door', f.riser ?? 9, LINES.doors(f));
  for (const f of r.floaters) add(f.hanging ? 'hanging' : 'floater', f.hanging ? 0 : f.gap, (f.hanging ? LINES.hanging : LINES.floaters)(f));
  for (const f of r.gaps) add('gap', f.gap, LINES.gaps(f));
  if (r.feet.hover) add('feet', r.feet.base, `the whole model is ${r.feet.base} m off the ground at its lowest point. Fix: lower it ${r.feet.base} m.`);
  if (r.feet.sunk) add('feet', -r.feet.base, `it rests ${-r.feet.base} m under the ground and nothing digs it in. Fix: raise it ${-r.feet.base} m.`);
  for (const f of r.zfight) add('z-fight', Math.min(0.1, f.area / 1e4), LINES.zfight(f));
  for (const f of r.flags) add('count', 0, `${f}: over the limit.`);
  return out;
}

function table(results) {
  const rows = [['model', 'tris', 'nodes', 'foot', 'float', 'hang', 'gaps', 'worst', 'zfight', 'doors', 'flags']];
  for (const r of results) {
    const float = r.floaters.filter((f) => !f.hanging);
    rows.push([r.name, r.tris, r.nodes, r.feet.foot ?? '-', float.length || '.', r.floaters.length - float.length || '.', r.gaps.length || '.',
      Math.max(0, ...float.map((f) => f.gap), ...r.gaps.map((f) => f.gap)) || '.', r.zfight.length || '.', r.doors.filter((d) => !d.byLift).length || '.',
      [r.feet.hover && 'HOVERS', r.feet.sunk && 'SUNK', ...r.flags].filter(Boolean).join(' ')]);
  }
  const width = rows[0].map((_, k) => Math.max(...rows.map((row) => String(row[k]).length)));
  return rows.map((row) => row.map((cell, k) => (k ? String(cell).padStart(width[k]) : String(cell).padEnd(width[k]))).join('  ')).join('\n');
}

function markdown(results, radius) {
  const by = scripts(results.map((r) => r.name));
  const groups = new Map();
  for (const r of results) {
    const list = findings(r);
    if (!list.length) continue;
    if (!groups.has(by[r.name])) groups.set(by[r.name], []);
    groups.get(by[r.name]).push({ r, list, worst: Math.max(...list.map((f) => f.score)) });
  }
  const ordered = [...groups].map(([script, models]) => ({ script, models: models.sort((a, b) => b.worst - a.worst), worst: Math.max(...models.map((m) => m.worst)) })).sort((a, b) => b.worst - a.worst);
  const lines = [`Radius ${radius} m. Positions are in Blender axes (x, y, z), metres.`, ''];
  for (const { script, models } of ordered) {
    lines.push(`## ${script}`, '');
    for (const { r, list } of models) {
      lines.push(`### ${r.name} (${r.tris} triangles, ${r.nodes} nodes)`, '');
      for (const kind of ['door', 'floater', 'gap', 'feet', 'z-fight', 'hanging', 'count']) {
        const of = list.filter((x) => x.kind === kind).sort((a, b) => b.score - a.score);
        const keep = kind === 'z-fight' || kind === 'hanging' ? 6 : of.length; // the rest are the same story
        for (const f of of.slice(0, keep)) lines.push(`- **${kind}** ${f.text}`);
        if (of.length > keep) lines.push(`- (${of.length - keep} more ${kind} findings, smaller; \`node tools/lint_models.mjs ${r.name}\` lists them)`);
      }
      if (r.zfightSameColour) lines.push(`- (${r.zfightSameColour} more coplanar pairs share a colour and cannot flicker)`);
      lines.push('');
    }
  }
  const clean = results.filter((r) => !findings(r).length).map((r) => r.name);
  lines.push('## Clean', '', clean.join(', ') || '(none)', '');
  return lines.join('\n');
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const flag = (name) => args.includes(name);
  const radiusAt = args.indexOf('--radius');
  const radius = radiusAt < 0 ? 28 : Number(args[radiusAt + 1]);
  const names = args.filter((a, i) => !a.startsWith('--') && i !== radiusAt + 1 - (radiusAt < 0 ? args.length + 1 : 0)).map((a) => basename(a, '.glb'));
  const all = names.length ? names : readdirSync(MODELS).filter((f) => f.endsWith('.glb')).map((f) => basename(f, '.glb')).sort();
  // which model stands inside which (layout.js `partOf`)
  const partOf = {};
  try {
    const { LAYOUT } = await import(pathToFileURL(join(ROOT, 'src', 'content', 'layout.js')).href);
    const assetOf = Object.fromEntries(LAYOUT.map((e) => [e.id, e.asset]));
    for (const e of LAYOUT) if (e.partOf) partOf[e.asset] = assetOf[e.partOf];
  } catch (err) {
    console.error(`lint_models: layout.js not read (${err.message}); every model is checked on its own`);
  }
  const results = [];
  for (const name of all) {
    try {
      results.push(lint(name, { radius, partOf }));
    } catch (err) {
      console.error(`lint_models: ${name}: ${err.message}`);
    }
  }
  if (flag('--json')) console.log(JSON.stringify({ radius, models: results }, null, 1));
  else if (flag('--md')) console.log(markdown(results, radius));
  else {
    console.log(`radius ${radius} m; foot = lowest drawn point within 0.5 m of the origin, worst = biggest gap in metres\n`);
    console.log(table(results));
    for (const r of results) {
      const list = findings(r);
      if (!list.length) continue;
      console.log(`\n${r.name}`);
      for (const f of list.sort((a, b) => b.score - a.score).slice(0, 12)) console.log(`  ${f.kind.padEnd(8)} ${f.text.replace(/`/g, '')}`);
      if (list.length > 12) console.log(`  ... ${list.length - 12} more (--json or --md lists all)`);
    }
  }
}
