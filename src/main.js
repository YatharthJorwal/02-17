// Boot: build the app object, load the models, start the loop. docs/CONTRACT.md section 5.
import RAPIER from '@dimforge/rapier3d-compat';
import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments, PerspectiveCamera, Scene, Vector3 } from 'three';
import { createAudio } from './audio/audio.js';
import { createRig } from './camera/rig.js';
import { createCat } from './cat/cat.js';
import { LAYOUT, PLANET_RADIUS } from './content/layout.js';
import { DOGS } from './content/dogs.js';
import { PEOPLE } from './content/people.js';
import { TRAFFIC } from './content/traffic.js';
import { loadAssets } from './core/assets.js';
import { createEmitter } from './core/events.js';
import { createInput } from './core/input.js';
import { createLoop } from './core/loop.js';
import { createTweens } from './core/tween.js';
import { createFlow } from './game/flow.js';
import { createPool } from './game/pool.js';
import { createProps } from './game/props.js';
import { createDogs } from './life/dogs.js';
import { createPeople } from './life/people.js';
import { createTraffic } from './life/traffic.js';
import { createRender } from './render/pipeline.js';
import { mobile } from './render/quality.js';
import { createUI } from './ui/ui.js';
import { createBuildings, storeyOf } from './world/buildings.js';
import { createGravityField } from './world/gravity.js';
import { createInteractions } from './world/interactions.js';
import { createPhysics } from './world/physics.js';
import { createPlanet } from './world/planet.js';

const FONTS = ['400 32px "Yatra One"', '400 32px "Kalam"', '400 32px "DM Mono"'];

async function boot() {
  const query = new URLSearchParams(location.search);
  const app = { RAPIER, query, events: createEmitter(), time: { elapsed: 0, dt: 0, frame: 0 } };
  app.mobile = mobile;
  window.__app = app;

  app.scene = new Scene();
  app.camera = new PerspectiveCamera(46, 1, 0.1, 1500);
  app.render = createRender(app);
  app.input = createInput(app.renderer.domElement);
  app.tweens = createTweens();
  app.ui = createUI(app);

  const names = [...new Set([...LAYOUT, ...TRAFFIC.fleet].map((entry) => entry.asset)), 'cat', 'person', ...(DOGS.length ? ['dog'] : [])];
  const [assets] = await Promise.all([
    loadAssets(names, (p) => app.ui.loading.set(p * 0.9)),
    RAPIER.init(),
    // Signs are painted with these; do not wait for a slow font server for ever.
    Promise.race([
      Promise.all(FONTS.map((font) => document.fonts.load(font, 'चाय TEA 02:17').catch(() => {}))),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]),
  ]);
  app.assets = assets;

  app.field = createGravityField({ radius: PLANET_RADIUS });
  app.physics = createPhysics(app);
  app.planet = createPlanet(app, LAYOUT);
  for (const placement of app.planet.placements.values()) app.render.adopt(placement.root, placement.parts, placement.entry);
  app.physics.world.step(); // queries only see colliders after a step

  app.cat = createCat(app);
  app.rig = createRig(app);
  app.buildings = createBuildings(app);
  app.interactions = createInteractions(app);
  app.audio = createAudio(app);
  app.traffic = createTraffic(app, TRAFFIC);
  app.people = createPeople(app, PEOPLE);
  app.dogs = createDogs(app, DOGS);
  app.props = createProps(app);
  app.pool = createPool(app);

  const movers = [...app.traffic.vehicles, ...app.people.list, ...app.dogs.list].map((it) => it.root);
  const debugLines = query.has('debug') ? addDebugLines(app) : null;

  // The moonlight follows the player; from far away (title, the dive) it lights the side we look at.
  const lightUp = new Vector3();
  const lightAt = new Vector3();
  function focusLight() {
    const here = app.buildings.current;
    const near = here ? app.planet.get(here.building).up : app.cat.walker.up;
    const height = app.camera.position.length() - PLANET_RADIUS;
    const far = Math.min(Math.max((height - 12) / 50, 0), 1);
    lightUp.copy(app.camera.position).normalize().lerp(near, 1 - far).normalize();
    lightAt.copy(app.cat.walker.position).lerp(app.camera.position, far);
    app.render.setFocus(lightAt, lightUp);
  }

  const loop = createLoop({
    onFixed(dt) {
      app.input.sample();
      app.cat.fixedUpdate(dt);
      app.flow?.fixedUpdate(dt);
      app.traffic.fixedUpdate(dt);
      app.people.fixedUpdate(dt);
      app.props.fixedUpdate(dt);
      app.physics.step(dt);
    },
    onFrame(dt, alpha) {
      app.time.dt = dt;
      app.time.elapsed += dt;
      app.time.frame++;
      app.tweens.update(dt);
      app.physics.syncVisuals(alpha);
      app.cat.update(dt, alpha);
      app.traffic.update(dt, alpha);
      app.people.update(dt);
      app.dogs.update(dt);
      app.props.update(dt);
      app.pool?.update(dt);
      app.buildings.update();
      app.interactions.update();
      app.flow?.update();
      app.rig.update(dt);
      app.ui.update();
      app.audio.update();
      focusLight();
      app.planet.cull(app.camera, movers);
      // Actors are independent scene roots. Hide upstairs residents with their cut-away slab.
      const inside = app.buildings.current;
      if (inside) {
        for (const p of app.people.list) {
          if (p.home === inside.building && storeyOf(p.entry.at.y ?? 0) > inside.floor) p.root.visible = false;
        }
      }
      debugLines?.();
      app.render.render();
      app.input.endFrame();
    },
  });
  app.loop = loop;

  app.debug = {
    advance: (seconds) => loop.advance(seconds),
    state: () => ({
      mode: app.cat.mode,
      rig: app.rig.mode,
      interior: app.buildings.current,
      focused: app.interactions.focused?.id ?? null,
      grounded: app.cat.walker.grounded,
      position: app.cat.walker.position.toArray().map((n) => +n.toFixed(3)),
      placements: [...app.planet.placements.keys()],
    }),
    /** A point given in a placement's own frame (x right, y up, z front) as a world point. */
    at: (id, x, y, z) => app.planet.localToWorld(id, new Vector3(x, y, z)),
    /** Like advance, but lets awaiting code (the flow's sequences) continue between steps. */
    async run(seconds) {
      for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
        loop.advance(1 / 60);
        await null;
      }
    },
    /** Steer the cat to a world point with simulated keys, running the loop by hand. Resolves true if it got there. */
    async walkTo(point, { seconds = 8, reach = 0.2, run = false } = {}) {
      const { walker } = app.cat;
      const f = new Vector3();
      const r = new Vector3();
      const d = new Vector3();
      const gap = () => d.subVectors(point, walker.position).addScaledVector(walker.up, -d.dot(walker.up)).length();
      for (let t = 0; t < seconds && gap() > reach; t += 1 / 60) {
        d.normalize();
        app.rig.moveBasis(f, r);
        app.input.simulate('axis', { x: d.dot(r), y: d.dot(f) });
        app.input.simulate('run', run);
        loop.advance(1 / 60);
        await null;
      }
      app.input.simulate('axis', null);
      app.input.simulate('run', false);
      return gap() <= reach;
    },
    /** Jump to a spawn ('street', 'cat_bed') or a point id ('detent', 'lift_0'). */
    teleport(id) {
      for (const placement of app.planet.placements.values()) {
        const node = placement.parts.spawns[id] ?? placement.parts.points.find((pt) => pt.id === id)?.node;
        if (!node) continue;
        const heading = new Vector3(0, 0, 1).transformDirection(node.matrixWorld);
        app.cat.place(node.getWorldPosition(new Vector3()), heading);
        app.rig.snap();
        return true;
      }
      return false;
    },
  };

  app.flow = createFlow(app);
  app.input.enabled = false;
  app.rig.setMode('title', { snap: true });
  loop.start(); // the planet is already turning behind the loading clock
  await app.ui.loading.finish();
  app.flow.start();
}

// ?debug: draw every collider as Rapier sees it.
function addDebugLines(app) {
  const geometry = new BufferGeometry();
  const lines = new LineSegments(geometry, new LineBasicMaterial({ color: 0x66ffcc, depthTest: false }));
  lines.frustumCulled = false;
  lines.renderOrder = 10;
  app.scene.add(lines);
  return () => {
    geometry.setAttribute('position', new BufferAttribute(app.physics.world.debugRender().vertices, 3));
  };
}

boot().catch((error) => {
  console.error('02:17 failed to start', error);
  const root = document.querySelector('#ui');
  root.dataset.state = 'failed';
  root.innerHTML = `
    <div role="alert">The neighbourhood couldn’t load.</div>
    <button class="begin">Try again</button>`;
  const retry = root.querySelector('button');
  retry.addEventListener('click', () => location.reload());
  retry.focus();
});
