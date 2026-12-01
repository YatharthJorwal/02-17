#!/usr/bin/env node
// Dependency-free GLB inspector.
//   node tools/inspect_glb.mjs file.glb
// Prints the node tree (names, local transform, extras, mesh triangle counts and materials),
// the materials (base colour, emissive) and the world-space bounding box (size is x width, y height, z depth).
// Exits 1 if the file is not a valid GLB, 2 on bad usage.
// Also importable: import { parseGlb, inspect } from './inspect_glb.mjs'
import { readFileSync } from 'node:fs';

export function parseGlb(buf) {
  if (buf.length < 20) throw new Error('not a GLB: file too short');
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB: bad magic (expected "glTF")');
  const version = buf.readUInt32LE(4);
  if (version !== 2) throw new Error(`unsupported GLB version ${version}`);
  const length = buf.readUInt32LE(8);
  if (length !== buf.length) throw new Error(`GLB length field ${length} != file size ${buf.length}`);
  let json = null, bin = null, off = 12;
  while (off + 8 <= length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    if (off + 8 + len > length) throw new Error('GLB chunk runs past the end of the file');
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    else if (type === 0x004e4942) bin = data;
    off += 8 + len;
  }
  if (!json) throw new Error('GLB has no JSON chunk');
  if (!json.asset || !json.asset.version) throw new Error('JSON chunk is not glTF (no asset.version)');
  return { json, bin };
}

// column-major 4x4, as in glTF
const mul = (a, b) => {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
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
const apply = (m, [x, y, z]) => [
  m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14],
];

const f = (v) => (Math.abs(v) < 5e-4 ? 0 : +v.toFixed(3));
const vec = (a) => `(${a.map(f).join(', ')})`;
const toHex = (rgb) => '#' + rgb.slice(0, 3).map((c) => {
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, s)) * 255).toString(16).padStart(2, '0');
}).join('');

// Local-space positions of a primitive: the real vertices, or the 8 corners of accessor min/max
// when the data is not directly readable (Draco, sparse).
function positions(json, bin, prim) {
  const acc = json.accessors[prim.attributes.POSITION];
  const view = acc.bufferView === undefined ? null : json.bufferViews[acc.bufferView];
  if (view && bin && acc.componentType === 5126 && !acc.sparse) {
    const stride = view.byteStride || 12, start = (view.byteOffset || 0) + (acc.byteOffset || 0);
    const out = [];
    for (let i = 0; i < acc.count; i++) {
      const o = start + i * stride;
      out.push([bin.readFloatLE(o), bin.readFloatLE(o + 4), bin.readFloatLE(o + 8)]);
    }
    return out;
  }
  const [a, b] = [acc.min, acc.max], out = [];
  for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) out.push([x, y, z]);
  return out;
}

export function inspect(buf) {
  const { json, bin } = parseGlb(buf);
  const lines = [], nodes = json.nodes || [], meshes = json.meshes || [], mats = json.materials || [];
  const matName = (i) => (i === undefined ? '(none)' : mats[i].name ?? `#${i}`);
  // two boxes: every mesh, and visual meshes only (no col_ / zone_ helpers)
  const newBox = () => ({ min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
  const all = newBox(), visual = newBox();
  const grow = (box, w) => {
    for (let k = 0; k < 3; k++) { box.min[k] = Math.min(box.min[k], w[k]); box.max[k] = Math.max(box.max[k], w[k]); }
  };
  let tris = 0, nodeCount = 0;

  lines.push(`glTF ${json.asset.version}  ${buf.length} bytes  generator: ${json.asset.generator || '?'}`);
  lines.push(`extensions used: ${(json.extensionsUsed || []).join(', ') || '(none)'}`);

  const walk = (i, parent, prefix, last, depth) => {
    const n = nodes[i], world = mul(parent, localMatrix(n));
    nodeCount++;
    let s = n.name ?? `(node ${i})`;
    if (n.translation) s += `  t=${vec(n.translation)}`;
    if (n.rotation) s += `  r=${vec(n.rotation)}`;
    if (n.scale) s += `  s=${vec(n.scale)}`;
    if (n.matrix) s += '  (matrix)';
    if (n.mesh !== undefined) {
      const mesh = meshes[n.mesh], parts = [];
      let meshTris = 0, uv = false, draco = false;
      for (const p of mesh.primitives) {
        const count = p.indices !== undefined ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION].count;
        const t = (p.mode ?? 4) === 4 ? count / 3 : 0;
        meshTris += t;
        parts.push(`${matName(p.material)} ${t}`);
        uv ||= p.attributes.TEXCOORD_0 !== undefined;
        draco ||= !!(p.extensions && p.extensions.KHR_draco_mesh_compression);
        for (const v of positions(json, bin, p)) {
          const w = apply(world, v);
          grow(all, w);
          if (!/^(col|zone)_/.test(n.name || '')) grow(visual, w);
        }
      }
      tris += meshTris;
      s += `  mesh "${mesh.name ?? n.mesh}" ${meshTris} tris [${parts.join(', ')}]${uv ? ' uv' : ''}${draco ? ' draco' : ''}`;
    }
    if (n.extras !== undefined) s += `  extras ${JSON.stringify(n.extras)}`;
    lines.push(depth === 0 ? s : `${prefix}${last ? '└─ ' : '├─ '}${s}`);
    const kids = n.children || [];
    kids.forEach((c, k) => walk(c, world, depth === 0 ? '' : prefix + (last ? '   ' : '│  '), k === kids.length - 1, depth + 1));
  };
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const scene of json.scenes || []) {
    lines.push('', `scene "${scene.name ?? ''}"`);
    for (const root of scene.nodes || []) walk(root, identity, '', true, 0);
  }

  lines.push('', `materials (${mats.length}):`);
  for (const m of mats) {
    const base = (m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorFactor) || [1, 1, 1, 1];
    const e = m.emissiveFactor || [0, 0, 0];
    const strength = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
    const glow = e.some((c) => c > 0) ? `emissive ${toHex(e)} factor ${vec(e)} strength ${f(strength)}` : 'emissive -';
    lines.push(`  ${(m.name ?? '?').padEnd(16)} base ${toHex(base)} linear ${vec(base.slice(0, 3))}  ${glow}`);
  }

  lines.push('', 'world bounding box (glTF axes: +Y up, +Z = asset front = Blender -Y):');
  for (const [label, box] of [['all meshes', all], ['visual only (no col_/zone_)', visual]]) {
    if (box.min[0] === Infinity) lines.push(`  ${label}: (no meshes)`);
    else lines.push(`  ${label}: min ${vec(box.min)}  max ${vec(box.max)}  size ${vec(box.max.map((v, k) => v - box.min[k]))}`);
  }
  lines.push('', `totals: ${nodeCount} nodes, ${meshes.length} meshes, ${tris} triangles, ${mats.length} materials`);
  return lines.join('\n');
}

if (import.meta.main) {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: node tools/inspect_glb.mjs file.glb');
    process.exit(2);
  }
  try {
    console.log(`${file}\n${inspect(readFileSync(file))}`);
  } catch (err) {
    console.error(`inspect_glb: ${file}: ${err.message}`);
    process.exit(1);
  }
}
