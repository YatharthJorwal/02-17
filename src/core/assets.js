// Loads public/models/<name>.glb and reads the node-name contract (docs/CONTRACT.md section 3).
import { Box3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const LEAF = new Set(['col', 'dyn', 'zone', 'sign', 'glow']); // their children are only mesh primitives

/** The nearest value of a custom property, looking at the node and then up its ancestors. */
export function inherited(node, key) {
  for (let n = node; n; n = n.parent) if (n.userData && key in n.userData) return n.userData[key];
  return undefined;
}

/** Bounds of a contract node in its own space: its mesh, or the per-material meshes under it. */
export function localBox(node, target = new Box3()) {
  target.makeEmpty();
  const add = (m) => {
    if (!m.isMesh) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    target.union(m.geometry.boundingBox);
  };
  add(node);
  node.children.forEach(add);
  return target;
}

export function meshesOf(node) {
  return node.isMesh ? [node] : node.children.filter((c) => c.isMesh);
}

export function parseParts(root) {
  const parts = { colliders: [], points: [], lights: [], spawns: {}, cams: {}, dyns: [], zones: [], signs: {}, glows: [], byName: {} };
  const walk = (node) => {
    parts.byName[node.name] ??= node;
    const cut = node.name.indexOf('_');
    const prefix = cut > 0 ? node.name.slice(0, cut) : '';
    const id = node.name.slice(cut + 1);
    const u = node.userData;
    if (prefix === 'col') parts.colliders.push(node);
    else if (prefix === 'pt') parts.points.push({ id, node, kind: u.kind ?? 'thought', label: u.label ?? '', radius: u.radius ?? 1.5 });
    else if (prefix === 'light') parts.lights.push({ id, node, color: u.color ?? '#ffc56b', radius: u.radius ?? 6, intensity: u.intensity ?? 1, flicker: !!u.flicker });
    else if (prefix === 'spawn') parts.spawns[id] = node;
    else if (prefix === 'cam') parts.cams[id] = node;
    else if (prefix === 'dyn') parts.dyns.push(node);
    else if (prefix === 'zone') parts.zones.push({ id, node, kind: u.kind, room: u.room ?? id });
    else if (prefix === 'sign') parts.signs[id] = node;
    else if (prefix === 'glow') parts.glows.push(node);
    if (!LEAF.has(prefix)) node.children.forEach(walk);
  };
  walk(root);
  return parts;
}

/**
 * @param {string[]} names asset names
 * @param {(progress: number) => void} [onProgress] 0..1
 * A file that is missing or broken is skipped with a warning: the world runs while models are still being made.
 */
export async function loadAssets(names, onProgress) {
  const loader = new GLTFLoader();
  const scenes = new Map();
  let done = 0;
  await Promise.all(
    names.map(async (name) => {
      try {
        const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`);
        scenes.set(name, gltf.scene);
      } catch {
        console.warn(`[assets] ${name}.glb is missing or unreadable; skipped`);
      }
      onProgress?.(++done / names.length);
    }),
  );
  return {
    has: (name) => scenes.has(name),
    /** A fresh copy (shared geometry) with its contract nodes sorted into `parts`. */
    instantiate(name) {
      const root = scenes.get(name).clone(true);
      root.name = name;
      return { root, parts: parseParts(root) };
    },
  };
}
