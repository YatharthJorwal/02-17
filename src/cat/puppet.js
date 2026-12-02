// The cat's animation: rigid parts posed in code, 12 poses a second (animation "on twos").
// In the cat's frame: +Z is forward, +Y up. A positive X rotation swings a leg back and curls the tail up.
// An eye closes by scaling its Y.
const FPS = 12;
const NAMES = ['body', 'head', 'ear_l', 'ear_r', 'eye_l', 'eye_r', 'tail_1', 'tail_2', 'tail_3', 'tail_4', 'leg_fl', 'leg_fr', 'leg_bl', 'leg_br'];
const TAIL = ['tail_1', 'tail_2', 'tail_3', 'tail_4'];
const SIT = 0.6; // radians the body tips back when the cat sits

export function createPuppet(byName) {
  const part = {};
  const rest = {};
  for (const name of NAMES) {
    const node = byName[name];
    if (!node) continue;
    part[name] = node;
    rest[name] = { p: node.position.clone(), r: node.rotation.clone() };
  }
  const rot = (name, x = 0, y = 0, z = 0) => part[name]?.rotation.set(rest[name].r.x + x, rest[name].r.y + y, rest[name].r.z + z);
  const lift = (name, y = 0, z = 0) => part[name]?.position.set(rest[name].p.x, rest[name].p.y + y, rest[name].p.z + z);
  const eyes = (open) => {
    part.eye_l?.scale.set(1, open, 1);
    part.eye_r?.scale.set(1, open, 1);
  };

  let clock = 0;
  let phase = 0;
  let held = 1;
  let nextBlink = 2;
  let action = null; // { name, t }

  const puppet = {
    /** Where the head should turn, radians in the cat's frame. Set by cat.lookAt(). */
    look: { yaw: 0, pitch: 0 },

    /** A one-off gesture over the base pose: 'meow', 'stretch', 'wake'. */
    play(name) {
      action = { name, t: 0 };
    },

    /** @param {{ speed: number, grounded: boolean, vertical: number, mode: string }} s  mode 'sit' = sitting on a perch */
    update(dt, s) {
      clock += dt;
      phase += dt * Math.min(s.speed * 5.2, 17);
      if (action) action.t += dt;
      held += dt;
      if (held < 1 / FPS) return;
      held %= 1 / FPS;

      const t = clock;
      let headX = puppet.look.pitch;
      let headY = puppet.look.yaw;
      let open = 1;

      if (s.mode === 'sleep') {
        // Curled up: legs folded under, chin down, tail wrapped round, slow breath.
        const breath = Math.sin(t * 1.6) * 0.006;
        lift('body', -0.085 + breath);
        rot('body', 0, 0, 0.12);
        rot('leg_fl', -1.35);
        rot('leg_fr', -1.35);
        rot('leg_bl', -1.25);
        rot('leg_br', -1.25);
        rot('head', 0.45, 0.5, 0.15);
        TAIL.forEach((name, i) => rot(name, -0.25, 0.75 + i * 0.1, 0));
        rot('ear_l');
        rot('ear_r');
        eyes(0.1);
        return;
      }

      const moving = s.speed > 0.25;
      if (s.mode === 'sit') {
        // On its haunches: rump down, chest up, front legs straight under the chest, back paws tucked beside them,
        // the tail brought round to the side with a tip that will not keep still.
        lift('body', -0.055 + Math.sin(t * 1.9) * 0.003);
        rot('body', -SIT);
        rot('leg_fl', SIT);
        rot('leg_fr', SIT);
        rot('leg_bl', SIT - 1.2);
        rot('leg_br', SIT - 1.2);
        rot('tail_1', SIT, 0.7);
        rot('tail_2', 0, 0.7);
        rot('tail_3', 0, 0.7);
        rot('tail_4', 0, 0.6 + Math.sin(t * 1.1) * 0.25);
        headX += SIT; // the head stays level on the raised chest
      } else if (!s.grounded) {
        // Jump: reach forward going up, reach down coming back.
        const k = Math.max(-1, Math.min(1, s.vertical / 4));
        lift('body');
        rot('body', -0.22 * k);
        rot('leg_fl', -0.75 * k - 0.15);
        rot('leg_fr', -0.75 * k - 0.15);
        rot('leg_bl', 0.85 * k + 0.1);
        rot('leg_br', 0.85 * k + 0.1);
        TAIL.forEach((name) => rot(name, 0.12 * k));
        headX += 0.2 * k;
      } else if (moving) {
        const swing = s.speed > 3 ? 0.85 : 0.6;
        const a = Math.sin(phase) * swing;
        lift('body', Math.abs(Math.sin(phase)) * 0.012);
        rot('body', 0, 0, Math.sin(phase) * 0.04);
        rot('leg_fl', a);
        rot('leg_br', a);
        rot('leg_fr', -a);
        rot('leg_bl', -a);
        TAIL.forEach((name, i) => rot(name, 0.05, Math.sin(phase * 0.5 - i * 0.7) * 0.16));
        headX += Math.sin(phase * 2) * 0.03;
      } else {
        lift('body', Math.sin(t * 2.2) * 0.003);
        rot('body');
        rot('leg_fl');
        rot('leg_fr');
        rot('leg_bl');
        rot('leg_br');
        TAIL.forEach((name, i) => rot(name, Math.sin(t * 0.9 + i) * 0.06, Math.sin(t * 1.3 - i * 0.8) * 0.22));
      }

      // Ears flick now and then.
      const flick = Math.sin(t * 0.7) > 0.96 ? 0.35 : 0;
      rot('ear_l', 0, 0, flick);
      rot('ear_r', 0, 0, -flick * 0.5);

      if (t > nextBlink) {
        open = 0.1;
        if (t > nextBlink + 0.16) nextBlink = t + 1.8 + Math.random() * 3.5;
      }

      if (action) {
        const a = action;
        if (a.name === 'meow') {
          headX -= 0.45 * Math.sin(Math.min(a.t / 0.7, 1) * Math.PI);
          if (a.t > 0.7) action = null;
        } else if (a.name === 'stretch' || a.name === 'wake') {
          // Front down, rump up, then shake it off.
          const k = Math.sin(Math.min(a.t / 1.4, 1) * Math.PI);
          rot('body', 0.3 * k);
          rot('leg_fl', -0.9 * k);
          rot('leg_fr', -0.9 * k);
          rot('leg_bl', 0.3 * k);
          rot('leg_br', 0.3 * k);
          TAIL.forEach((name) => rot(name, 0.25 * k));
          headX -= 0.3 * k;
          if (a.name === 'wake' && a.t < 0.5) open = 0.4;
          if (a.t > 1.4) action = null;
        } else action = null;
      }

      rot('head', headX, headY, 0);
      eyes(open);
    },
  };
  return puppet;
}
