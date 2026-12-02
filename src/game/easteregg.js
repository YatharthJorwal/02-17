// The easter egg on his desk: walk across the keyboard and the cat types, one key per paw-step,
// until the monitor reads "sudo hire yatharth". Then the terminal answers.
import { Vector3 } from 'three';
import { TERMINAL } from '../content/thoughts.js';
import { createScreen } from '../render/signs.js';
import { inZone } from '../world/buildings.js';

const STEP = 0.045; // metres of walking on the keys per character
const _last = new Vector3();
const _feet = new Vector3();

export function createEasterEgg(app, { onSolved, onFirstKey }) {
  const room = app.planet.get('room');
  const monitor = room?.parts.signs.monitor;
  const zone = room?.owner.zones.keyboard;
  if (!monitor || !zone) return { update() {}, reset() {} };

  const screen = createScreen(monitor, 288, { glow: true });
  let typed = 0;
  let walked = 0;
  let solvedAt = -1;
  let cardDue = false; // the card waits for the replies, and for the cat to be back in play
  let drawn = '';
  let wasOn = false;

  function draw() {
    const { ctx, canvas } = screen;
    const W = canvas.width;
    const H = canvas.height;
    const blink = Math.floor(app.time.elapsed * 2) % 2 === 0;
    const replies = solvedAt < 0 ? 0 : Math.min(Math.floor((app.time.elapsed - solvedAt) / 0.7), TERMINAL.reply.length);
    const key = `${typed}|${blink}|${replies}`;
    if (key === drawn) return;
    drawn = key;

    ctx.fillStyle = '#0a1024';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#16224a';
    ctx.fillRect(0, 0, W, H * 0.11);
    ctx.fillStyle = '#ff6f61';
    ctx.beginPath();
    ctx.arc(H * 0.07, H * 0.055, H * 0.022, 0, 7);
    ctx.fill();

    const px = H * 0.085;
    ctx.font = `500 ${px}px "DM Mono", monospace`;
    ctx.textBaseline = 'top';
    let y = H * 0.18;
    const line = (text, color) => {
      ctx.fillStyle = color;
      ctx.fillText(text, H * 0.06, y);
      y += px * 1.5;
    };
    TERMINAL.idle.forEach((text) => line(text, '#4f6a9c'));
    y += px * 0.4;
    const cursor = replies === 0 && blink ? '█' : '';
    line(TERMINAL.prompt + TERMINAL.target.slice(0, typed) + cursor, '#9fe8ff');
    for (let i = 0; i < replies; i++) line(TERMINAL.reply[i], i === 1 ? '#ffb35c' : '#cfe6ff');
    if (replies === TERMINAL.reply.length && blink) line(TERMINAL.prompt + '█', '#9fe8ff');
    screen.commit();
  }

  return {
    update() {
      const { walker } = app.cat;
      // the zone is as thin as the keyboard, so it is the paws that are tested, not the middle of the cat
      _feet.copy(walker.position).addScaledVector(walker.up, -walker.radius);
      const on = app.cat.mode === 'play' && inZone(zone, _feet, 0.08);
      if (on && typed < TERMINAL.target.length) {
        if (!wasOn) onFirstKey?.();
        else walked += _last.distanceTo(walker.position);
        while (walked > STEP && typed < TERMINAL.target.length) {
          walked -= STEP;
          typed++;
          app.audio?.play('click');
        }
        if (typed === TERMINAL.target.length) {
          solvedAt = app.time.elapsed;
          cardDue = true;
        }
      }
      // onSolved returns false while it cannot show the card (not in play): try again next frame
      if (cardDue && app.time.elapsed - solvedAt > TERMINAL.reply.length * 0.7 + 0.5) cardDue = onSolved?.() === false;
      wasOn = on;
      _last.copy(walker.position);
      draw();
    },
    reset() {
      typed = 0;
      walked = 0;
      solvedAt = -1;
      cardDue = false;
    },
    get solved() {
      return solvedAt >= 0;
    },
  };
}
