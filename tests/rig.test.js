import { BoxGeometry, Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createRig, pullIn, turnTime } from '../src/camera/rig.js';
import { RAPIER } from './helpers.js';
import { createPhysics } from '../src/world/physics.js';
import { toonMaterial } from '../src/render/toon.js';
import { createTweens } from '../src/core/tween.js';

describe('camera rig maths', () => {
  it('pulls in to the nearest hit less the margin, never closer than the minimum', () => {
    expect(pullIn(3.6, Infinity)).toBe(3.6); // nothing in the way
    expect(pullIn(3.6, 5)).toBe(3.6); // the hit is behind the camera
    expect(pullIn(3.6, 2)).toBeCloseTo(1.8); // a wall 2 m back: stand 0.2 in front of it
    expect(pullIn(3.6, 0.5)).toBe(0.6); // still inside: hold the minimum (the rig lifts the view)
    expect(pullIn(3.6, 2, 0.3, 1)).toBeCloseTo(1.7);
  });

  it('turns the planet in 0.8 to 1.6 s, longer the further round', () => {
    expect(turnTime(0)).toBeCloseTo(0.8);
    expect(turnTime(Math.PI / 2)).toBeCloseTo(1.2);
    expect(turnTime(Math.PI)).toBeCloseTo(1.6);
    expect(turnTime(-Math.PI)).toBeCloseTo(1.6);
    expect(turnTime(10)).toBeCloseTo(1.6);
  });
});

describe('camera rig blends', () => {
  it.each(['bush', 'flowerbed'])('keeps the normal follow view through a walk-through %s', (asset) => {
    const root = new Group();
    root.position.set(0, 28, 0);
    const leaves = new Mesh(new BoxGeometry(1, 0.7, 1), toonMaterial());
    leaves.position.y = 0.35;
    root.add(leaves);
    root.updateMatrixWorld(true);
    const plant = { asset, root, inverse: root.matrixWorld.clone().invert(), parts: { colliders: [] } };
    plant.owner = plant;
    const walker = { up: new Vector3(0, 1, 0), heading: new Vector3(0, 0, 1), position: new Vector3(0, 28.17, -2) };
    const camera = new PerspectiveCamera();
    const rig = createRig({
      camera, cat: { walker }, physics: { cameraDistance: () => Infinity },
      planet: { placements: new Map([[asset, plant]]) }, input: { axis: { x: 0, y: 0 } }, events: { on() {} },
    });
    rig.setMode('follow', { snap: true });
    rig.update(1 / 60);
    const offset = camera.position.clone().sub(walker.position);
    walker.position.z = 0;
    for (let i = 0; i < 90; i++) rig.update(1 / 60);
    expect(camera.position.clone().sub(walker.position).distanceTo(offset)).toBeLessThan(0.01);
    expect(leaves.material.uniforms.uFade.value).toBeLessThan(0.1);
    walker.position.z = -2;
    for (let i = 0; i < 90; i++) rig.update(1 / 60);
    expect(leaves.material.uniforms.uFade.value).toBe(1);
  });

  it('fades an intervening pole without zooming, and still detects the wall behind it', async () => {
    await RAPIER.init();
    const physics = createPhysics({ RAPIER });
    const root = new Group();
    root.position.set(0, 28, -1.4);
    const shaft = new Mesh(new BoxGeometry(0.3, 5, 0.3), toonMaterial());
    shaft.position.y = 2.5;
    const col = shaft.clone();
    col.name = 'col_shaft';
    col.visible = false;
    root.add(shaft, col);
    root.updateMatrixWorld(true);
    physics.addStatic(root, [col]);
    const p = { asset: 'pole', root, inverse: root.matrixWorld.clone().invert(), parts: { colliders: [col] } };
    p.owner = p;
    physics.world.step();
    const camera = new PerspectiveCamera();
    const walker = { up: new Vector3(0, 1, 0), heading: new Vector3(0, 0, 1), position: new Vector3(0, 28.17, 0) };
    const rig = createRig({
      camera, physics, cat: { walker }, planet: { placements: new Map([['pole', p]]) },
      input: { axis: { x: 0, y: 0 } }, events: { on() {} },
    });
    rig.setMode('title');
    rig.setMode('follow', { snap: true });
    for (let i = 0; i < 12; i++) rig.update(1/60);
    expect(camera.position.distanceTo(walker.position)).toBeGreaterThan(3.5);
    expect(shaft.material.uniforms.uFade.value).toBeLessThan(0.1);
    const wall = RAPIER.ColliderDesc.cuboid(2, 3, 0.12).setTranslation(0, 30, -2.7);
    physics.world.createCollider(wall);
    physics.world.step();
    rig.update(1/60);
    expect(camera.position.z).toBeLessThan(-2);
    expect(camera.position.z).toBeGreaterThan(-2.6);
    physics.world.free();
  });

  it('keeps the angled slab view at every construction stop and through ascent and descent', () => {
    const camera = new PerspectiveCamera();
    const root = new Group();
    root.rotation.set(0.7, 1.2, -0.3);
    root.position.set(17, -12, 15);
    root.updateMatrixWorld();
    const byName = { lift_cabin: { position: new Vector3(4.68, 0.1, -1.5) }, hoist_roof: new Group(), hoist_boom: new Group() };
    const up = new Vector3(0, 1, 0).transformDirection(root.matrixWorld);
    const walker = { up, position: new Vector3() };
    const site = { id: 'site', root, up, parts: { byName }, inverse: root.matrixWorld.clone().invert() };
    const buildings = { current: { building: 'site', room: 's0' } };
    const lift = { carrying: false };
    const rig = createRig({
      camera, cat: { walker }, flow: { lifts: new Map([['site', lift]]) }, buildings,
      planet: { get: () => site },
      events: { on() {} }, input: { axis: { x: 0, y: 0 } },
    });
    rig.setMode('interior', { snap: true });
    const position = (x, y, z) => walker.position.set(x, y, z).applyMatrix4(root.matrixWorld);
    position(1, 0.27, -1.5);
    rig.update(1 / 60);
    const slabOffset = camera.position.clone().sub(walker.position);
    const slabDirection = camera.getWorldDirection(new Vector3());
    expect(slabDirection.dot(up)).toBeGreaterThan(-0.95);
    const check = () => {
      rig.update(1 / 30);
      expect(camera.getWorldDirection(new Vector3()).distanceTo(slabDirection)).toBeLessThan(1e-9);
      expect(camera.position.clone().sub(walker.position).distanceTo(slabOffset)).toBeLessThan(1e-9);
      expect(camera.fov).toBe(26);
      const f = new Vector3(), r = new Vector3();
      rig.moveBasis(f, r);
      expect(f.dot(slabDirection.clone().projectOnPlane(up).normalize())).toBeCloseTo(1, 9);
      expect(r.dot(new Vector3(1, 0, 0).applyQuaternion(camera.quaternion))).toBeCloseTo(1, 9);
      expect(byName.hoist_roof.visible || byName.hoist_boom.visible).toBe(false);
    };
    for (const y of [0.27, 1.7, 3.27, 4.5, 6.27, 4.1, 3.27, 1.3, 0.27]) {
      lift.carrying = y % 3 > 1;
      position(4.28, y, -1.9);
      check();
    }
    position(3.79, 0.27, -1.5);
    check();
    position(1, 0.27, -1.5);
    rig.update(1 / 30);
    expect(byName.hoist_roof.visible && byName.hoist_boom.visible).toBe(true);
  });

  it('keeps the cat in view on exit and a quick reversal, without a first-frame zoom', () => {
    const camera = new PerspectiveCamera();
    const walker = { up: new Vector3(0, 1, 0), heading: new Vector3(0, 0, 1), position: new Vector3(0, 28, 0) };
    const room = { building: 'home', room: 'hall0' };
    const buildings = { current: room };
    const root = new Group();
    let cross;
    const rig = createRig({
      camera, cat: { walker }, buildings, tweens: createTweens(),
      input: { axis: { x: 0, y: 0 }, enabled: false },
      physics: { cameraDistance: () => Infinity }, planet: { placements: new Map(), get: () => ({ root, up: walker.up }) },
      events: { on: (_, fn) => { cross = fn; } },
    });
    rig.setMode('interior', { snap: true });
    rig.update(1 / 60);
    for (const [next, frames] of [[null, 12], [room, 42], [null, 42]]) {
      buildings.current = next;
      cross(next);
      for (let i = 0; i < frames; i++) {
        const before = camera.position.clone();
        walker.position.z += 0.02;
        rig.update(1 / 60);
        expect(camera.position.distanceTo(before)).toBeLessThan(i === 0 ? 0.1 : 0.6);
        expect(camera.position.distanceTo(walker.position)).toBeGreaterThan(3);
      }
    }
    expect(camera.fov).toBeCloseTo(46);
  });

  it('a blend fade still running does not dilute a newer flight (Esc, then Begin at once)', () => {
    const tweens = createTweens();
    const walker = { up: new Vector3(0, 1, 0), heading: new Vector3(0, 0, 1), position: new Vector3(0, 28, 0) };
    const app = { camera: new PerspectiveCamera(), tweens, events: { on() {} }, input: { axis: { x: 0, y: 0 } }, cat: { walker } };
    const rig = createRig(app);
    rig.setMode('free', { blend: 2.6 }); // back to the title
    tweens.update(0.5);
    rig.flyTo({ position: new Vector3(0, 0, 50), target: new Vector3(), duration: 1 }); // Begin
    for (let i = 0; i < 60; i++) tweens.update(0.05);
    expect(rig.blend).toBe(1); // the flight holds its pose
    rig.release(1);
    for (let i = 0; i < 30; i++) tweens.update(0.05);
    expect(rig.blend).toBe(0);
  });
});
