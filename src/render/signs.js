// Paints text onto sign_<id> planes with a canvas (src/content/signs.js says what).
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import { localBox } from '../core/assets.js';
import { toonMaterial } from './toon.js';

const FONTS = { yatra: '"Yatra One", serif', kalam: '"Kalam", cursive', mono: '"DM Mono", monospace' };
const _size = new Vector3();

/** A canvas mapped onto a sign plane. Call commit() after drawing. */
export function createScreen(node, height = 256, { glow = false } = {}) {
  // lib.plane lays the picture's width along the node's own X, whichever side is longer: a tall sign gets a tall canvas
  const size = localBox(node).getSize(_size);
  const canvas = document.createElement('canvas');
  canvas.height = height;
  canvas.width = Math.max(16, Math.round((height * size.x) / Math.max(size.y, size.z, 1e-3)));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false; // glTF UVs
  texture.anisotropy = 4;
  const material = toonMaterial({ name: `sign:${node.name}`, map: texture, glow });
  node.traverse((n) => n.isMesh && (n.material = material));
  return { canvas, ctx: canvas.getContext('2d'), commit: () => (texture.needsUpdate = true) };
}

/** Random numbers in 0..1 that are the same every time for the same text: a sign keeps its scribble and its code. */
export function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Handwriting nobody can read: a few "words", each a zigzag of [x, y] points. One unit is the line's height;
 * x runs to at most `wide`, y from 0 (top) to 1. The line is centred and fills between half and all of the width.
 */
export function scribble(rand, wide) {
  const length = wide * (0.5 + rand() * 0.5);
  const end = (wide + length) / 2;
  const words = [];
  for (let x = (wide - length) / 2; x < end - 0.6; x += 0.5) {
    const stop = Math.min(end, x + 1.2 + rand() * 2.4);
    const word = [];
    for (let up = rand() < 0.5; x < stop; x += 0.25 + rand() * 0.25, up = !up) word.push([x, 0.5 + (up ? -1 : 1) * (0.12 + rand() * 0.3)]);
    words.push(word);
  }
  return words;
}

/**
 * A made-up payment code: a 17 x 17 grid of dark (true) and light cells with the three corner eyes that make it
 * read as one. No real code has this size and nothing is written in it, so no phone can scan it.
 */
export function codeCells(rand, n = 17) {
  const cells = Array.from({ length: n }, () => Array.from({ length: n }, () => rand() < 0.5));
  for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    // an eye is 7 x 7 with a light ring inside it and a light gap round it
    for (let y = -1; y <= 7; y++) {
      for (let x = -1; x <= 7; x++) {
        const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3));
        if (cells[oy + y]?.[ox + x] !== undefined) cells[oy + y][ox + x] = ring <= 1 || ring === 3;
      }
    }
  }
  return cells;
}

/**
 * spec: { bg, border, glow, qr, lines: [{ text, font, size, color } | { scribble: true, size, color }] }.
 * A scribble line is a pen stroke in place of words. qr puts a made-up code square in the middle of the lines:
 * the first half of them (rounded up) above it, the rest below.
 */
export function paintSign(node, spec, height = 256) {
  const { canvas, ctx, commit } = createScreen(node, height, { glow: spec.glow });
  const { width: W, height: H } = canvas;
  const rand = seeded(node.name + spec.lines.map((line) => line.text ?? '~').join('|'));
  ctx.fillStyle = spec.bg ?? '#232a4d';
  ctx.fillRect(0, 0, W, H);
  if (spec.border) {
    ctx.strokeStyle = spec.border;
    ctx.lineWidth = H * 0.05;
    ctx.strokeRect(H * 0.07, H * 0.07, W - H * 0.14, H - H * 0.14);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineCap = ctx.lineJoin = 'round';
  const rows = [...spec.lines];
  if (spec.qr) {
    // the square takes the room the words leave, as a fraction of the sign's height like a line's size
    const words = rows.reduce((sum, line) => sum + line.size * 1.25, 0);
    rows.splice(Math.ceil(rows.length / 2), 0, { code: Math.max(0, Math.min((W / H) * 0.8, 0.92 - words)) });
  }
  const total = rows.reduce((sum, row) => sum + (row.code ?? row.size * 1.25), 0);
  let y = (1 - total) / 2;
  for (const line of rows) {
    if (line.code !== undefined) {
      const cells = codeCells(rand);
      const cell = Math.floor((line.code * H) / (cells.length + 2)); // whole pixels, with a light cell of margin all round
      const side = cell * (cells.length + 2);
      const left = Math.round((W - side) / 2);
      const top = Math.round(y * H + (line.code * H - side) / 2);
      ctx.fillStyle = '#f2ecdc';
      ctx.fillRect(left, top, side, side);
      ctx.fillStyle = '#151a30';
      cells.forEach((row, cy) => row.forEach((dark, cx) => dark && ctx.fillRect(left + (cx + 1) * cell, top + (cy + 1) * cell, cell, cell)));
      y += line.code;
      continue;
    }
    let px = line.size * H;
    if (line.scribble) {
      ctx.strokeStyle = line.color ?? '#e8dcc0';
      ctx.lineWidth = Math.max(1.5, px * 0.1);
      for (const word of scribble(rand, (W * 0.88) / px)) {
        ctx.beginPath(); // the first lineTo of a new path only puts the pen down
        for (const [x, down] of word) ctx.lineTo(W * 0.06 + x * px, (y + line.size * (0.16 + down)) * H);
        ctx.stroke();
      }
    } else {
      ctx.font = `${px}px ${FONTS[line.font] ?? FONTS.kalam}`;
      const wide = ctx.measureText(line.text).width;
      if (wide > W * 0.88) {
        px *= (W * 0.88) / wide;
        ctx.font = `${px}px ${FONTS[line.font] ?? FONTS.kalam}`;
      }
      ctx.fillStyle = line.color ?? '#e8dcc0';
      ctx.fillText(line.text, W / 2, (y + line.size * 0.66) * H);
    }
    y += line.size * 1.25;
  }
  commit();
}
