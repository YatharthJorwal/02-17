// Cars and autos going round his street for ever. The driving is src/life/fleet.js (plain numbers, tested);
// this is the shell: models, wheels, colliders, the horn. docs/CONTRACT.md 8.4 and 8.8.
import { BoxGeometry, Color, Group, Matrix4, Mesh, Vector3 } from 'three';
import { localBox } from '../core/assets.js';
import { PLANET_RADIUS, ROADS } from '../content/layout.js';
import { toonMaterial } from '../render/toon.js';
import { createFleet, IDM, lanePose, project, roadFrame } from './fleet.js';

const TILT = 2 * (Math.PI / 180); // nose dip at full comfortable braking
const _up = new Vector3();
const _fwd = new Vector3();
const _right = new Vector3();
const _basis = new Matrix4();
const _size = new Vector3();
const _was = new Matrix4();
const _down = new Vector3();
const _from = new Vector3();
const _carry = new Vector3();
const RIDE_RAY = 0.4; // m below the cat's centre: what it stands on

// Stands in until the model exists: the 3 x 1.4 x 1.2 box the brief asks for, with a collider.
function placeholder(paint) {
  const root = new Group();
  const geometry = new BoxGeometry(1.4, 1.2, 3);
  const body = new Mesh(geometry, toonMaterial({ name: 'paint_body', color: new Color(paint ?? '#c9a227') }));
  body.position.y = 0.6;
  const col = new Mesh(geometry);
  col.name = 'col_body';
  col.position.y = 0.6;
  root.add(body, col);
  return { root, parts: { byName: { body }, colliders: [col], lights: [], signs: {}, glows: [] } };
}

export function createTraffic(app, TRAFFIC) {
  const road = ROADS.find((r) => r.id === TRAFFIC.road) ?? ROADS[0];
  const frame = roadFrame(road.normal);
  const fleet = createFleet(TRAFFIC, PLANET_RADIUS);

  // Origin on the ground, front (+Z) along the lane, up radial.
  function place(root, car, s) {
    const { up, forward } = lanePose(frame, PLANET_RADIUS, TRAFFIC.lanes[car.lane], s);
    _up.fromArray(up);
    _fwd.fromArray(forward);
    _right.crossVectors(_up, _fwd);
    root.quaternion.setFromRotationMatrix(_basis.makeBasis(_right, _up, _fwd));
    root.position.copy(_up).multiplyScalar(PLANET_RADIUS);
    root.updateMatrixWorld(true);
  }

  const vehicles = fleet.vehicles.map((car) => {
    const { root, parts } = app.assets.has(car.asset) ? app.assets.instantiate(car.asset) : placeholder(car.paint);
    app.render.adopt(root, parts, { paint: car.paint ? { paint_body: car.paint } : undefined });
    app.scene.add(root);
    for (const col of parts.colliders) col.visible = false;
    place(root, car, car.s);
    const wheels = Object.values(parts.byName)
      .filter((node) => node.name.startsWith('wheel_'))
      .map((node) => ({ node, radius: localBox(node).getSize(_size).y / 2 || 0.3 }));
    return { id: car.id, car, root, body: parts.byName.body, wheels, collider: app.physics.addMover(root, parts.colliders), drawn: car.s, pitch: 0 };
  });

  // The vehicle the cat stands on, or null: a short ray straight down from under the ball hits one of its colliders.
  function ridden() {
    const walker = app.cat?.walker;
    if (!walker?.grounded) return null;
    _down.copy(walker.up).negate();
    _from.copy(walker.position).addScaledVector(_down, walker.radius + 0.01); // start below the ball: miss the cat itself
    const body = app.physics.raycast(_from, _down, RIDE_RAY - walker.radius - 0.01)?.collider.parent();
    if (body) for (const v of vehicles) if (v.collider.handle === body.handle) return v;
    return null;
  }

  // Cat and blockers in road terms; reused every step.
  const obstacles = [];
  function gather(rider) {
    obstacles.length = 0;
    const cat = app.cat?.walker.position;
    if (cat) obstacles.push({ ...project(frame, PLANET_RADIUS, cat.toArray()), cat: true, rider: rider?.id });
    for (const where of traffic.blockers) {
      const p = where();
      if (p) obstacles.push(project(frame, PLANET_RADIUS, p.toArray()));
    }
    return obstacles;
  }

  const traffic = {
    vehicles,
    /** Functions returning a world position (or null) that vehicles must stop for: people crossing. */
    blockers: [],

    reset() {
      fleet.reset();
      for (const v of vehicles) {
        v.drawn = v.car.s;
        v.pitch = 0;
        place(v.root, v.car, v.car.s);
        v.collider.setRotation(v.root.quaternion, true);
      }
    },

    /** Before physics.step: the colliders must be where the cars are. A cat standing on one rides along. */
    fixedUpdate(dt) {
      const rider = ridden();
      // update() drew it between steps: the carry starts from where the last step left it
      if (rider) place(rider.root, rider.car, rider.car.s);
      for (const id of fleet.step(dt, gather(rider))) {
        app.audio?.play('horn');
        app.events.emit('traffic:honk', { id });
      }
      for (const v of vehicles) {
        if (v === rider) _was.copy(v.root.matrixWorld);
        place(v.root, v.car, v.car.s);
        // physics.step only slides movers; a car on a ball also turns.
        v.collider.setRotation(v.root.quaternion, true);
      }
      if (rider) {
        // The cat's point moved as part of the car: out of the car's old frame, into its new one.
        const at = app.cat.walker.position;
        _carry.copy(at).applyMatrix4(_was.invert()).applyMatrix4(rider.root.matrixWorld).sub(at);
        app.cat.walker.shift(_carry);
      }
    },

    /** Every frame: draw between the last two steps, roll the wheels, dip the nose when braking. */
    update(dt, alpha = 1) {
      const k = 1 - Math.exp(-8 * dt);
      for (const v of vehicles) {
        const { car } = v;
        const s = car.s - car.moved * (1 - alpha);
        const rolled = (((s - v.drawn) % fleet.C) + fleet.C) % fleet.C;
        v.drawn = s;
        place(v.root, car, s);
        if (rolled < 1) for (const w of v.wheels) w.node.rotation.x += rolled / w.radius; // a big jump is a reset
        v.pitch += (Math.min(Math.max(-car.a / IDM.b, 0), 1) * TILT - v.pitch) * k;
        if (v.body) v.body.rotation.x = v.pitch;
      }
    },
  };

  return traffic;
}
