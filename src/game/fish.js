// One fish moves from the ice to the cat's mouth. A fresh one appears after the seller restocks.
import { Vector3 } from 'three';

export function createFish(app) {
  const points = app.interactions.points;
  const counter = points.find((p) => p.kind === 'fish');
  const fish = counter && app.planet.get(counter.placement)?.parts.byName.fish_take;
  if (!fish) return { update() {}, reset() {} };
  const tray = fish.parent;
  const start = fish.position.clone();
  const mouth = app.cat.object.getObjectByName('head') ?? app.cat.object;
  const bite = { id: 'bite', kind: 'bite', carried: true, label: 'Eat fish',
    radius: 1, node: fish, world: new Vector3() };
  let state = 'ready';
  let left = 0;

  function remove(point) {
    const i = points.indexOf(point);
    if (i >= 0) points.splice(i, 1);
  }

  function reset() {
    remove(bite);
    if (!points.includes(counter)) points.push(counter);
    tray.add(fish);
    fish.position.copy(start);
    fish.scale.setScalar(1);
    fish.visible = true;
    state = 'ready';
  }

  app.interactions.on('fish', () => {
    if (state !== 'ready') return;
    state = 'carried';
    remove(counter);
    mouth.add(fish);
    fish.position.set(0, -0.045, 0.095);
    fish.scale.setScalar(0.58);
    points.push(bite);
    app.events.emit('cat:stoleFish');
    app.audio?.play('rustle');
  });
  app.interactions.on('bite', () => {
    if (state !== 'carried') return;
    remove(bite);
    state = 'eating';
    left = 0.75;
    app.audio?.play('crunch');
  });

  return {
    reset,
    update(dt) {
      if (state === 'carried') {
        // Keep the prompt above the ears, clear of the actual catch.
        fish.getWorldPosition(bite.world).addScaledVector(app.cat.walker.up, 0.22);
      }
      if (state === 'ready' || state === 'carried') return;
      left -= dt;
      if (state === 'eating') {
        fish.scale.setScalar(0.58 * Math.max(0, Math.ceil(left * 4) / 3));
        if (left <= 0) {
          fish.visible = false;
          state = 'empty';
          left = 25;
          app.events.emit('cat:ate', 'fish');
        }
      } else if (left <= 0) reset();
    },
  };
}
