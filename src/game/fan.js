// The pedestal fan in his room. It is on when the night starts: nobody in Delhi sleeps without one.
const SPEED = 15; // radians a second at full speed

export function createFan(app) {
  const blades = app.planet.get('room')?.parts.byName.fan_blades;
  let on = true;
  let speed = 1; // 0..1: the blades take a moment to get going and to stop

  return {
    get on() {
      return on;
    },
    toggle() {
      on = !on;
      app.audio?.play(on ? 'fan' : 'click');
      return on;
    },
    reset() {
      on = true;
      speed = 1;
    },
    update(dt) {
      speed += ((on ? 1 : 0) - speed) * (1 - Math.exp(-dt * 1.4));
      blades?.rotateZ(speed * SPEED * dt); // the blades' own Z is the fan's axis
    },
  };
}
