// Paints text onto sign_<id> planes with a canvas (src/content/signs.js says what).
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import { localBox } from '../core/assets.js';
import { toonMaterial } from './toon.js';

const FONTS = { yatra: '"Yatra One", serif', kalam: '"Kalam", cursive', mono: '"DM Mono", monospace' };
const _size = new Vector3();

/** A canvas mapped onto a sign plane. Call commit() after drawing. */
export function createScreen(node, height = 256, { glow = false } = {}) {
  const [w, h] = localBox(node).getSize(_size).toArray().sort((a, b) => b - a); // the plane's two long sides
  const canvas = document.createElement('canvas');
  canvas.height = height;
  canvas.width = Math.max(16, Math.round((height * w) / Math.max(h, 1e-3)));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false; // glTF UVs
  texture.anisotropy = 4;
  const material = toonMaterial({ name: `sign:${node.name}`, map: texture, glow });
  node.traverse((n) => n.isMesh && (n.material = material));
  return { canvas, ctx: canvas.getContext('2d'), commit: () => (texture.needsUpdate = true) };
}

export function paintSign(node, spec) {
  const { canvas, ctx, commit } = createScreen(node, 256, { glow: spec.glow });
  const { width: W, height: H } = canvas;
  ctx.fillStyle = spec.bg ?? '#232a4d';
  ctx.fillRect(0, 0, W, H);
  if (spec.border) {
    ctx.strokeStyle = spec.border;
    ctx.lineWidth = H * 0.05;
    ctx.strokeRect(H * 0.07, H * 0.07, W - H * 0.14, H - H * 0.14);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const total = spec.lines.reduce((sum, line) => sum + line.size * 1.25, 0);
  let y = (1 - total) / 2;
  for (const line of spec.lines) {
    let px = line.size * H;
    ctx.font = `${px}px ${FONTS[line.font] ?? FONTS.kalam}`;
    const wide = ctx.measureText(line.text).width;
    if (wide > W * 0.88) {
      px *= (W * 0.88) / wide;
      ctx.font = `${px}px ${FONTS[line.font] ?? FONTS.kalam}`;
    }
    ctx.fillStyle = line.color ?? '#e8dcc0';
    ctx.fillText(line.text, W / 2, (y + line.size * 0.66) * H);
    y += line.size * 1.25;
  }
  commit();
}
