import { Group, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createPool } from '../src/game/pool.js';

it('splashes once per entry, ripples when moving, and clears on restart', () => {
  const root = new Group();
  const pool = { root, inverse: root.matrixWorld.clone().invert() };
  const sounds = [];
  const position = new Vector3(0, 0.02, 0);
  const velocity = new Vector3();
  const game = createPool({
    planet: { get: () => pool },
    cat: { object: { position }, walker: { velocity } },
    audio: { play: (name) => sounds.push(name) },
  });
  const ripples = () => root.children[0].material.uniforms.rings.value.filter(v => v.z > 0).length;
  game.update(0.01);
  game.update(0.5);
  expect(game.wet).toBe(true);
  expect(ripples()).toBe(1);
  velocity.x = 1;
  game.update(0.25);
  expect(ripples()).toBe(2);
  expect(sounds).toEqual(['splash']);
  position.y = 0.35;
  game.update(0.1);
  expect(game.wet).toBe(false);
  position.y = 0.02;
  game.update(0.1);
  expect(sounds).toEqual(['splash', 'splash']);
  game.reset();
  expect(game.wet).toBe(false);
  expect(ripples()).toBe(0);
});
