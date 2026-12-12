// The content checked against the models, without running the game: every board has something to say, every point
// does something, every person and dog stands in the model they name, every colour and part exists, and nothing
// the owner forbade is on show. Reads the real GLBs with tools/inspect_glb.mjs.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { inspect, parseGlb } from '../tools/inspect_glb.mjs';
import { DETAILS } from '../src/content/details.js';
import { DOGS } from '../src/content/dogs.js';
import { LAYOUT, M, frame } from '../src/content/layout.js';
import { PEOPLE } from '../src/content/people.js';
import { SIGNS } from '../src/content/signs.js';
import { THOUGHTS } from '../src/content/thoughts.js';
import { TRAFFIC } from '../src/content/traffic.js';
import { lanePose, roadFrame } from '../src/life/fleet.js';
import { OPTIONAL, POSES } from '../src/life/person.js';

const dir = new URL('../public/models/', import.meta.url);
const srcDir = new URL('../src/', import.meta.url);
const LEAF = new Set(['col', 'dyn', 'zone', 'sign', 'glow']); // src/core/assets.js: their children are only mesh primitives

// ---- the models ----

const models = new Map();
function model(asset) {
  if (models.has(asset)) return models.get(asset);
  const file = new URL(`${asset}.glb`, dir);
  let m = null;
  if (existsSync(file)) {
    const buf = readFileSync(file);
    const { json, bin } = parseGlb(buf);
    const box = /all meshes: min \(([^)]*)\)\s+max \(([^)]*)\)/.exec(inspect(buf));
    const [lo, hi] = box ? [box[1], box[2]].map((s) => s.split(',').map(Number)) : [null, null];
    m = { json, bin, nodes: json.nodes ?? [], materials: new Set((json.materials ?? []).map((x) => x.name)), lo, hi, parts: parseParts(json) };
  }
  models.set(asset, m);
  return m;
}

/** What src/core/assets.js parseParts finds, from the glTF nodes: signs, points, by their loaded names. */
function parseParts(json) {
  const nodes = json.nodes ?? [];
  const parts = { signs: [], points: [], names: [] };
  const used = new Set();
  const nameOf = (n, i) => {
    // three's loader strips . / : [ ] from a name and makes a repeated one unique with _1, _2...
    let name = (n.name ?? `node${i}`).replace(/\s/g, '_').replace(/[[\]./:]/g, '');
    if (used.has(name)) for (let k = 1; ; k++) if (!used.has(`${name}_${k}`)) { name = `${name}_${k}`; break; }
    used.add(name);
    return name;
  };
  const names = nodes.map(nameOf);
  const walk = (i, isRoot) => {
    const n = nodes[i], name = names[i];
    const cut = name.indexOf('_');
    const prefix = cut > 0 && !isRoot ? name.slice(0, cut) : '';
    const id = name.slice(cut + 1);
    if (prefix === 'pt') parts.points.push({ id, kind: n.extras?.kind ?? 'thought', name });
    else if (prefix === 'dyn') for (const c of n.children ?? []) if (names[c].startsWith('sign_')) parts.signs.push(names[c].slice(5));
    if (prefix === 'sign') parts.signs.push(id);
    if (!LEAF.has(prefix)) for (const c of n.children ?? []) walk(c, false);
  };
  for (const s of json.scenes ?? []) for (const r of s.nodes ?? []) walk(r, true);
  parts.names = names;
  return parts;
}

/** Every upward-facing triangle of a model's visible meshes (world positions in the model's frame), for "what is under this spot". */
const floors = new Map();
function upFaces(asset) {
  if (floors.has(asset)) return floors.get(asset);
  const { json, bin, nodes } = model(asset);
  const mul = (a, b) => {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const local = (n) => {
    if (n.matrix) return n.matrix;
    const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1], [tx, ty, tz] = n.translation ?? [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
  };
  const tris = [];
  const walk = (i, parent) => {
    const n = nodes[i], w = mul(parent, local(n));
    if (/^(col|zone|sign|glow)_/.test(n.name ?? '')) return;
    if (n.mesh !== undefined) {
      for (const p of json.meshes[n.mesh].primitives) {
        const a = json.accessors[p.attributes.POSITION], v = json.bufferViews[a.bufferView];
        if (a.componentType !== 5126) continue;
        const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride || 12;
        const P = Array.from({ length: a.count }, (_, k) => {
          const o = start + k * stride, [x, y, z] = [bin.readFloatLE(o), bin.readFloatLE(o + 4), bin.readFloatLE(o + 8)];
          return [w[0] * x + w[4] * y + w[8] * z + w[12], w[1] * x + w[5] * y + w[9] * z + w[13], w[2] * x + w[6] * y + w[10] * z + w[14]];
        });
        const ia = p.indices !== undefined ? json.accessors[p.indices] : null, iv = ia && json.bufferViews[ia.bufferView];
        const at = (k) => (ia ? (ia.componentType === 5125 ? bin.readUInt32LE((iv.byteOffset ?? 0) + (ia.byteOffset ?? 0) + k * 4) : ia.componentType === 5123 ? bin.readUInt16LE((iv.byteOffset ?? 0) + (ia.byteOffset ?? 0) + k * 2) : bin.readUInt8((iv.byteOffset ?? 0) + (ia.byteOffset ?? 0) + k)) : k);
        for (let k = 0; k + 2 < (ia ? ia.count : a.count); k += 3) {
          const [A, B, C] = [P[at(k)], P[at(k + 1)], P[at(k + 2)]];
          // the normal is (B-A) x (C-A)
          const nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]);
          const ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
          const nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
          const len = Math.hypot(nx, ny, nz);
          if (len > 1e-9 && ny / len > 0.3) tris.push([A, B, C]);
        }
      }
    }
    for (const c of n.children ?? []) walk(c, w);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const s of json.scenes ?? []) for (const r of s.nodes ?? []) walk(r, I);
  floors.set(asset, tris);
  return tris;
}
/** The highest upward-facing surface at (x, z) that is not above ymax, or -Infinity. */
function surfaceAt(asset, x, z, ymax) {
  let best = -Infinity;
  for (const [a, b, c] of upFaces(asset)) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-9) continue;
    const l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
    const l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    const y = l1 * a[1] + l2 * b[1] + (1 - l1 - l2) * c[1];
    if (l1 >= -1e-6 && l2 >= -1e-6 && 1 - l1 - l2 >= -1e-6 && y <= ymax && y > best) best = y;
  }
  return best;
}

const assets = [...new Set([...LAYOUT, ...TRAFFIC.fleet].map((e) => e.asset))];
const placed = LAYOUT.filter((e) => model(e.asset));
const byId = new Map(LAYOUT.map((e) => [e.id, e]));

// ---- signs ----

describe('signs', () => {
  it('has a model for every placed asset', () => {
    expect(assets.filter((a) => !model(a))).toEqual([]);
  });

  it('paints every sign node of every placed model (blank ones listed)', () => {
    const blank = [];
    for (const e of placed) {
      for (const id of model(e.asset).parts.signs) {
        if (id === 'monitor') continue; // game/easteregg.js draws the terminal on it
        if (!(e.signs?.[id] ?? SIGNS[id])) blank.push(`${e.id} (${e.asset}): sign_${id}`);
      }
    }
    expect(blank).toEqual([]);
  });

  it('has no model with two nodes of one name (the loader would rename the second)', () => {
    const twins = [];
    for (const a of assets) {
      const m = model(a);
      if (!m) continue;
      const seen = new Set();
      for (const n of m.nodes) {
        const name = (n.name ?? '').replace(/[[\]./:]/g, '');
        if (seen.has(name)) twins.push(`${a}: ${name}`);
        seen.add(name);
      }
    }
    expect(twins).toEqual([]);
  });

  it('gives every board a spec its model has a node for (no board kept for nothing)', () => {
    const wasted = [];
    for (const e of placed) for (const id of Object.keys(e.signs ?? {})) if (!model(e.asset).parts.signs.includes(id)) wasted.push(`${e.id} (${e.asset}): signs.${id}`);
    expect(wasted).toEqual([]);
  });

  it('has no SIGNS entry that no model carries', () => {
    const carried = new Set(placed.flatMap((e) => model(e.asset).parts.signs));
    expect(Object.keys(SIGNS).filter((id) => !carried.has(id))).toEqual([]);
  });

  it('gives every spec a font that exists and lines that fit', () => {
    const bad = [];
    const check = (where, spec) => {
      if (!spec.lines?.length) bad.push(`${where}: no lines`);
      let total = 0;
      for (const l of spec.lines ?? []) {
        if (!(l.size > 0)) bad.push(`${where}: size`);
        if (!l.scribble && !['yatra', 'kalam', 'mono'].includes(l.font)) bad.push(`${where}: font ${l.font}`);
        if (!l.scribble && !String(l.text ?? '').trim()) bad.push(`${where}: empty text`);
        total += l.size * 1.25;
      }
      if (total > 1.02 && !spec.qr) bad.push(`${where}: lines need ${total.toFixed(2)} of the height`);
    };
    for (const [id, s] of Object.entries(SIGNS)) check(`SIGNS.${id}`, s);
    for (const e of LAYOUT) for (const [id, s] of Object.entries(e.signs ?? {})) check(`${e.id}.${id}`, s);
    expect(bad).toEqual([]);
  });

  it('uses no shop name and no house number twice', () => {
    const seen = new Map();
    const dup = [];
    const note = (text, where) => {
      const key = text.replace(/\s+/g, ' ').trim().toUpperCase();
      if (seen.has(key)) dup.push(`${key}: ${seen.get(key)} and ${where}`);
      else seen.set(key, where);
    };
    // the board of a shop (the first line of its shop_ / kiosk / house plate), once per placed building
    for (const e of LAYOUT) {
      if (!/^filler_|^kiosk_/.test(e.asset)) continue;
      for (const [id, s] of Object.entries(e.signs ?? {})) if (/^(shop_|house_|kiosk_)/.test(id)) note(s.lines[0].text, `${e.id}.${id}`);
    }
    note(SIGNS.house.lines[0].text, 'SIGNS.house');
    expect(dup).toEqual([]);
  });
});

// ---- points ----

const HANDLED = (() => {
  const kinds = new Set(['person']); // life/people.js reacts to point:activate itself
  const walk = (d) => {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      const p = new URL(f.name + (f.isDirectory() ? '/' : ''), d);
      if (f.isDirectory()) walk(p);
      else if (f.name.endsWith('.js')) for (const m of readFileSync(p, 'utf8').matchAll(/interactions\??\.on\('([a-z]+)'/g)) kinds.add(m[1]);
    }
  };
  walk(srcDir);
  return kinds;
})();

describe('points', () => {
  const points = [];
  for (const e of placed) for (const p of model(e.asset).parts.points) points.push({ ...p, placement: e.id });
  const kindOf = (p) => DETAILS[p.id]?.kind ?? p.kind;

  it('keeps one DKCC plaque and its link card at the street gate', () => {
    const plaques = placed.flatMap((e) => model(e.asset).parts.signs.filter((id) => id === 'dkcc').map(() => e.id));
    expect(plaques).toEqual(['villa_gate']);
    expect(points.filter((p) => p.id === 'dkcc').map((p) => p.placement)).toEqual(['villa_gate']);
    expect(DETAILS.dkcc.links[0].url).toBe('https://dkcc-pvt-ltd.netlify.app/');
  });

  it('does something at every point (a card, a line to think, or a kind somebody handles)', () => {
    const dead = [];
    for (const p of points) {
      const kind = kindOf(p);
      if (!HANDLED.has(kind)) dead.push(`${p.placement}: pt_${p.id} has kind ${kind}, which no interactions.on() handles`);
      else if (kind === 'card' && !DETAILS[p.id]) dead.push(`${p.placement}: pt_${p.id} is a card with no DETAILS entry`);
      else if (kind === 'thought' && !THOUGHTS[p.id]) dead.push(`${p.placement}: pt_${p.id} is a thought with no THOUGHTS line (it would do nothing)`);
    }
    expect(dead).toEqual([]);
  });

  it('says something for every kind a thought or reaction key names', () => {
    const keys = ['lift_first', 'hoist_first', 'villa_first', 'perch_first', 'street_first', 'window_look', 'lamp', 'bell', 'fan_on', 'fan_off', 'bowl_eat', 'bowl_empty', 'bowl_pour', 'keyboard'];
    expect(keys.filter((k) => ![].concat(THOUGHTS[k] ?? []).length)).toEqual([]);
  });

  it('gives every DETAILS card a title, a body and https links (or his mail)', () => {
    const bad = [];
    for (const [id, d] of Object.entries(DETAILS)) {
      if (d.kind !== 'card') continue;
      if (!d.title || !d.body?.length) bad.push(`${id}: title or body missing`);
      if (!d.links?.length) bad.push(`${id}: no link`);
    }
    expect(bad).toEqual([]);
  });

  it('has no DETAILS entry for a point no model has (the terminal opens from the keyboard, the milk is made by game/props.js)', () => {
    const ids = new Set(points.map((p) => p.id));
    expect(Object.keys(DETAILS).filter((id) => !ids.has(id) && id !== 'terminal' && id !== 'milk')).toEqual([]);
  });

  it('gives every perch point the spawn it sits the cat on, and every lift a point and a gate per stop', () => {
    const bad = [];
    for (const a of new Set(placed.map((e) => e.asset))) {
      const m = model(a);
      for (const p of m.parts.points) {
        if (p.kind === 'perch' && !m.parts.names.includes(`spawn_${p.id}`)) bad.push(`${a}: pt_${p.id} has no spawn_${p.id}`);
      }
      const cabin = m.nodes.find((n) => n.name === 'lift_cabin');
      if (!cabin) continue;
      const stops = cabin.extras?.stops ? String(cabin.extras.stops).split(',').length : 2;
      const lifts = m.parts.points.filter((p) => p.kind === 'lift').length;
      const gates = m.parts.names.filter((n) => /^lift_gate_\d+$/.test(n)).length;
      if (lifts !== stops || gates !== stops) bad.push(`${a}: ${stops} stops, ${lifts} lift points, ${gates} gates`);
    }
    expect(bad).toEqual([]);
  });

  it('has every kind a model names handled somewhere in src', () => {
    const kinds = new Set([...points.map((p) => p.kind), ...Object.values(DETAILS).map((d) => d.kind)]);
    expect([...kinds].filter((k) => !HANDLED.has(k))).toEqual([]);
  });
});

// ---- the cast ----

const person = model('person');
const dog = model('dog');

/** Is a point in a placement's own frame inside the model's box, give or take a little? */
const inBox = (asset, { x = 0, y = 0, z = 0 }, slack = 0.4) => {
  const m = model(asset);
  const p = [x, y, z];
  return m.lo.every((lo, k) => p[k] >= lo - slack && p[k] <= m.hi[k] + slack);
};

describe('the cast', () => {
  it('gives each neighbour and dog at least three distinct short lines', () => {
    for (const actor of [...PEOPLE, ...DOGS]) {
      expect(new Set(actor.lines).size, actor.id).toBeGreaterThanOrEqual(3);
      for (const line of actor.lines) expect(line.length, actor.id).toBeLessThanOrEqual(60);
    }
  });

  const standers = [...PEOPLE.map((p) => ({ ...p, what: 'person' })), ...DOGS.map((d) => ({ ...d, what: 'dog' }))].filter((c) => c.at?.placement);

  it('puts everybody in a placement that exists', () => {
    expect(standers.filter((c) => !byId.has(c.at.placement) || !model(byId.get(c.at.placement).asset)).map((c) => `${c.what} ${c.id}: ${c.at.placement}`)).toEqual([]);
  });

  it('stands everybody inside the model they name', () => {
    const out = standers
      .filter((c) => byId.has(c.at.placement) && model(byId.get(c.at.placement).asset))
      .filter((c) => !inBox(byId.get(c.at.placement).asset, c.at))
      .map((c) => {
        const m = model(byId.get(c.at.placement).asset);
        return `${c.what} ${c.id} at (${c.at.x}, ${c.at.y}, ${c.at.z}) in ${c.at.placement}: box ${m.lo} to ${m.hi}`;
      });
    expect(out).toEqual([]);
  });

  it('gives every person a wear name that person.glb has', () => {
    const names = new Set(person.parts.names);
    const bad = [];
    for (const p of PEOPLE) for (const w of p.look?.wear ?? []) if (!names.has(w) || !OPTIONAL.includes(w)) bad.push(`${p.id}: ${w}`);
    expect(bad).toEqual([]);
  });

  it('paints people and dogs only in materials their model has', () => {
    const bad = [];
    for (const p of PEOPLE) for (const k of Object.keys(p.look?.paint ?? {})) if (!person.materials.has(k)) bad.push(`${p.id}: ${k}`);
    for (const d of DOGS) for (const k of Object.keys(d.paint ?? {})) if (!dog.materials.has(k)) bad.push(`${d.id}: ${k}`);
    expect(bad).toEqual([]);
  });

  it('has unique ids and gives everybody something to say', () => {
    const ids = [...PEOPLE, ...DOGS].map((c) => c.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    expect([...PEOPLE, ...DOGS].filter((c) => !c.lines?.length).map((c) => c.id)).toEqual([]);
  });

  it('gives each person a pose, a way to stand or walk, and no two the same look', () => {
    const bad = PEOPLE.filter((p) => !Object.hasOwn(POSES, p.pose ?? 'stand') || !(p.at || p.walk?.path?.length >= 2)).map((p) => p.id);
    expect(bad).toEqual([]);
    const looks = PEOPLE.map((p) => JSON.stringify([p.look?.paint, [...(p.look?.wear ?? [])].sort()]));
    expect(PEOPLE.filter((p, i) => looks.indexOf(looks[i]) !== i).map((p) => p.id)).toEqual([]);
  });

  it('paints a dog with the dog keys and puts it somewhere', () => {
    expect(DOGS.filter((d) => !d.at || !(d.scale > 0)).map((d) => d.id)).toEqual([]);
  });

  it('does not sink anybody standing or lying on a model into it', () => {
    const SEATED = ['sit', 'sleep']; // feet hang below the seat: it is not what they stand on
    const bad = [];
    for (const c of standers) {
      if (c.what === 'person' && SEATED.includes(c.pose)) continue;
      const asset = byId.get(c.at.placement)?.asset;
      if (!asset || !model(asset)) continue;
      let top = -Infinity;
      for (const [dx, dz] of [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) top = Math.max(top, surfaceAt(asset, c.at.x + dx, c.at.z + dz, c.at.y + 0.35));
      if (top - c.at.y > 0.1) bad.push(`${c.what} ${c.id}: feet at ${c.at.y} in ${c.at.placement}, the surface under them is at ${top.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });

  it('gives every look the part its pose needs (a broom to sweep, a phone, a glass)', () => {
    const NEEDS = { sweep: 'item_broom', phone: 'item_phone', sip: 'item_glass' };
    expect(PEOPLE.filter((p) => NEEDS[p.pose] && !(p.look?.wear ?? []).includes(NEEDS[p.pose])).map((p) => `${p.id}: ${p.pose} without ${NEEDS[p.pose]}`)).toEqual([]);
  });

  it('has every part a look can wear in person.glb', () => {
    const names = new Set(person.parts.names);
    expect([...OPTIONAL, 'skirt_sit'].filter((w) => !names.has(w))).toEqual([]);
  });
});

// ---- what the layout paints ----

describe('paint', () => {
  it('only names materials the placed model has', () => {
    const bad = [];
    for (const e of [...LAYOUT, ...TRAFFIC.fleet.map((f) => ({ id: f.id, asset: f.asset, paint: { paint_body: f.paint } }))]) {
      const m = model(e.asset);
      if (m) for (const k of Object.keys(e.paint ?? {})) if (!m.materials.has(k)) bad.push(`${e.id} (${e.asset}): ${k}`);
    }
    expect(bad).toEqual([]);
  });

  it('points every arrow board toward what it names (it points to its own +X)', () => {
    const D = Math.PI / 180;
    const dirOf = (lat, lon) => [Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D)];
    const at = (id) => dirOf(byId.get(id).lat, byId.get(id).lon);
    const targets = {
      arrow_garden: dirOf(-5.4 * M, 0), // the mouth of the gali to the garden
      arrow_park: dirOf(5.4 * M, 180), // the mouth of the gali to the children's park
      arrow_mandi: dirOf(5.4 * M, 90), // where the cross street leaves his street
      arrow_mandir: at('mandir'),
      arrow_what: at('car'),
    };
    const bad = [];
    for (const [id, t] of Object.entries(targets)) {
      const e = byId.get(id);
      const f = frame(e.lat, e.lon, e.heading);
      const along = f.side.reduce((s, v, i) => s + v * (t[i] - f.up[i] * f.up.reduce((q, u, k) => q + u * t[k], 0)), 0);
      if (along <= 0) bad.push(`${id} points away from what it names`);
    }
    expect(bad).toEqual([]);
  });

  it('only uses colours that are colours', () => {
    const bad = [];
    const hex = /^#[0-9a-f]{6}$/i;
    for (const e of LAYOUT) for (const [k, v] of Object.entries(e.paint ?? {})) if (!hex.test(v)) bad.push(`${e.id}.${k}: ${v}`);
    for (const p of PEOPLE) for (const [k, v] of Object.entries(p.look?.paint ?? {})) if (!hex.test(v)) bad.push(`${p.id}.${k}: ${v}`);
    for (const d of DOGS) for (const [k, v] of Object.entries(d.paint ?? {})) if (!hex.test(v)) bad.push(`${d.id}.${k}: ${v}`);
    expect(bad).toEqual([]);
  });
});

// ---- the traffic ----

describe('traffic', () => {
  it('uses models that exist, sizes that match them, and lanes that exist', () => {
    const bad = [];
    for (const f of TRAFFIC.fleet) {
      if (!TRAFFIC.types[f.asset]) bad.push(`${f.id}: no type for ${f.asset}`);
      if (!TRAFFIC.lanes[f.lane]) bad.push(`${f.id}: lane ${f.lane}`);
      if (!model(f.asset)) bad.push(`${f.id}: no model ${f.asset}`);
    }
    for (const [asset, t] of Object.entries(TRAFFIC.types)) {
      const m = model(asset);
      if (!m) continue;
      const w = m.hi[0] - m.lo[0], l = m.hi[2] - m.lo[2];
      if (Math.abs(l - t.length) > 0.5 || Math.abs(w - t.width) > 0.5) bad.push(`${asset}: declared ${t.length} x ${t.width}, model is ${l.toFixed(2)} x ${w.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });

  it('keeps left, as in India: the middle of the road is on the driver\'s right', () => {
    const frame = roadFrame([0, 1, 0]);
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const bad = [];
    for (const lane of TRAFFIC.lanes) {
      const { up, forward } = lanePose(frame, 28, lane, 10);
      const right = cross(forward, up); // forward x up: the driver's right hand
      const toMiddle = frame.n.map((v) => -Math.sign(lane.offset) * v);
      if (right.reduce((s, v, i) => s + v * toMiddle[i], 0) <= 0) bad.push(`${lane.id}: the middle of the road is on the driver's left (driving on the right)`);
    }
    expect(bad).toEqual([]);
  });

  it('does not start two cars on top of each other in one lane', () => {
    const bad = [];
    for (const a of TRAFFIC.fleet) for (const b of TRAFFIC.fleet) {
      if (a.id < b.id && a.lane === b.lane && Math.abs(((a.lon - b.lon + 540) % 360) - 180) < 15) bad.push(`${a.id} / ${b.id}`);
    }
    expect(bad).toEqual([]);
  });
});

// ---- rule 4 and the links ----

const sources = [];
(function walk(d) {
  for (const f of readdirSync(d, { withFileTypes: true })) {
    const p = new URL(f.name + (f.isDirectory() ? '/' : ''), d);
    if (f.isDirectory()) walk(p);
    else if (/\.(js|html|css)$/.test(f.name)) sources.push([p.pathname, readFileSync(p, 'utf8')]);
  }
})(srcDir);
sources.push(['index.html', readFileSync(new URL('../index.html', import.meta.url), 'utf8')]);

describe('rule 4 and the links', () => {
  it('shows no phone number and no WhatsApp link anywhere in src', () => {
    const bad = [];
    for (const [file, text] of sources) {
      // a link or a number (his is an Indian mobile: ten digits starting 6 to 9, or +91); comments that name the rule are fine
      for (const m of text.matchAll(/wa\.me|whatsapp\.com|whatsapp:|tel:|\+\s?91[\s-]?\d|(?<![\d.#])[6-9]\d{4}[\s-]?\d{5}(?![\d.])/gi)) bad.push(`${file}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });

  it('links only to https pages of his own sites (and his mail)', () => {
    const OWN = [/^https:\/\/yatharthwebs\.site\//, /^https:\/\/[a-z0-9-]+\.netlify\.app\/$/, /^https:\/\/github\.com\/YatharthJorwal$/, /^https:\/\/instagram\.com\/yatharthwebs$/, /^https:\/\/x\.com\/yatharth404$/];
    const bad = [];
    for (const [id, d] of Object.entries(DETAILS)) {
      for (const l of d.links ?? []) {
        if (l.url === 'mailto:websyatharth@gmail.com') continue;
        if (!OWN.some((re) => re.test(l.url))) bad.push(`${id}: ${l.url}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('opens no link on its own page except the ones in DETAILS', () => {
    const bad = [];
    for (const [file, text] of sources) {
      if (file.endsWith('details.js')) continue;
      for (const m of text.matchAll(/href\s*=\s*["']?(https?:|mailto:)[^"' >]+|window\.open\([^)]*\)|location\.href\s*=/g)) bad.push(`${file}: ${m[0]}`);
    }
    // fonts for the page itself are not links the visitor follows
    expect(bad.filter((b) => !/fonts\.(googleapis|gstatic)\.com/.test(b))).toEqual([]);
  });
});
