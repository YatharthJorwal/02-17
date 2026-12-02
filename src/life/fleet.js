// The traffic on his street as plain numbers: no three.js, no Rapier (proven in tests/traffic.test.js).
// TrafficSim's persistent fleet and Intelligent Driver Model (docs/research/trafficsim.md) on one ring road.
// A lane position s is metres along the lane in its own direction of travel, 0 at longitude 0, wrapping at C.

// TrafficSim's shape, scaled down to a street where a cat walks.
export const IDM = { a: 1.2, b: 2.0, T: 1.2, s0: 1.5, maxBrake: 8, jerkUp: 2.5, jerkDown: 15, guard: 0.1 };
const LOOK = 30; // m: an obstacle further ahead than this does not matter yet
const CORRIDOR = 1.25; // half a lane: an obstacle this close to the lane centre is in the way
const NEAR = 1.3; // the cat this close to a vehicle, on any side, stops it
const RADIUS_OB = 0.2; // the cat's body, so the bumper stops short of its nose
const TOO_HIGH = 2.5; // m above the road: the cat on a balcony is not in the way
const HONK_AFTER = 2.5; // seconds stopped for the cat before one honk
const DEG = Math.PI / 180;

const mod = (x, m) => ((x % m) + m) % m;
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const unit = (p) => {
  const l = Math.hypot(p[0], p[1], p[2]);
  return [p[0] / l, p[1] / l, p[2] / l];
};

/** IDM acceleration. gap is bumper to bumper; Infinity means nobody ahead. */
export function idm(v, v0, gap, vLead) {
  const { a, b, T, s0 } = IDM;
  const free = a * (1 - (v / v0) ** 4);
  if (gap === Infinity) return free;
  const want = s0 + Math.max(0, v * T + (v * (v - vLead)) / (2 * Math.sqrt(a * b)));
  return free - a * (want / Math.max(gap, 0.1)) ** 2;
}

/** The road's great circle: n its normal, e0 toward longitude 0, e1 = n x e0 (east on the equator). */
export function roadFrame(normal) {
  const n = unit(normal);
  const hint = Math.abs(n[2]) > 0.99 ? [1, 0, 0] : [0, 0, 1];
  const e0 = unit(hint.map((h, i) => h - dot(hint, n) * n[i]));
  return { n, e0, e1: cross(n, e0) };
}

/** A world point in road terms: u metres eastward along the road, lateral metres toward +n, height above ground. */
export function project(frame, radius, p) {
  const r = Math.hypot(p[0], p[1], p[2]);
  return {
    u: Math.atan2(dot(p, frame.e1), dot(p, frame.e0)) * radius,
    lateral: Math.asin(Math.max(-1, Math.min(1, dot(p, frame.n) / r))) * radius,
    height: r - radius,
  };
}

/** Where a lane position is: up (unit, radial) and forward (unit, along travel). */
export function lanePose(frame, radius, lane, s) {
  const t = (lane.dir * s) / radius;
  const lat = lane.offset / radius;
  const c = Math.cos(t);
  const n = Math.sin(t);
  const up = [0, 1, 2].map((i) => Math.cos(lat) * (frame.e0[i] * c + frame.e1[i] * n) + Math.sin(lat) * frame.n[i]);
  const forward = [0, 1, 2].map((i) => lane.dir * (frame.e1[i] * c - frame.e0[i] * n));
  return { up, forward };
}

/**
 * The fleet: made once, never removed. Each vehicle keeps its id, look, temper and place for the session.
 * @param {{ lanes: object[], fleet: object[], types: object, speed: number }} traffic src/content/traffic.js
 * @param {number} radius the planet's
 */
export function createFleet(traffic, radius) {
  const C = 2 * Math.PI * radius;
  const { lanes } = traffic;
  const vehicles = traffic.fleet.map((spec, i) => {
    const type = traffic.types[spec.asset] ?? { length: 3, width: 1.4 };
    const lane = lanes[spec.lane];
    return {
      id: spec.id ?? `${spec.asset}_${i}`,
      asset: spec.asset,
      paint: spec.paint,
      lane: spec.lane,
      length: type.length,
      width: type.width,
      v0: traffic.speed * (spec.temper ?? 1),
      start: mod(lane.dir * spec.lon * DEG * radius, C),
      s: 0,
      v: 0,
      a: 0,
      moved: 0, // metres in the last step, for wheels and render interpolation
      wait: 0,
      honked: false,
    };
  });

  const fleet = {
    C,
    vehicles,
    clamps: 0, // times the overlap guard had to act; the tests want none

    reset() {
      for (const car of vehicles) Object.assign(car, { s: car.start, v: 0, a: 0, moved: 0, wait: 0, honked: false });
    },

    /**
     * One fixed step. Every vehicle moves from the same old state, as in TrafficSim.
     * @param {number} dt
     * @param {{ u: number, lateral: number, height: number, cat?: boolean, rider?: string }[]} obstacles from project();
     *   `rider` is the id of the vehicle the obstacle stands on (the cat on a roof): that one drives on, the rest stop
     * @returns {string[]} ids of vehicles that honk this step
     */
    step(dt, obstacles = []) {
      const honks = [];
      const leaderOf = leaders();
      const next = vehicles.map((car, i) => {
        const lane = lanes[car.lane];
        let target = Infinity;
        const lead = leaderOf[i];
        if (lead) target = idm(car.v, car.v0, ahead(car, lead) - (car.length + lead.length) / 2, lead.v);
        else target = idm(car.v, car.v0, Infinity, 0);

        // Obstacles are virtual stopped leaders; room is how far the front bumper may still go.
        let room = Infinity;
        let forCat = false;
        for (const ob of obstacles) {
          if (ob.height > TOO_HIGH || ob.rider === car.id) continue;
          let ds = mod(lane.dir * ob.u - car.s, C);
          if (ds > C / 2) ds -= C;
          const dl = Math.abs(ob.lateral - lane.offset);
          let gap;
          if (Math.abs(ds) < car.length / 2 + NEAR && dl < car.width / 2 + NEAR) gap = 0;
          else if (ds > 0 && ds < LOOK + car.length / 2 && dl < CORRIDOR) gap = Math.max(ds - car.length / 2 - RADIUS_OB, 0);
          else continue;
          target = Math.min(target, idm(car.v, car.v0, gap, 0));
          room = Math.min(room, gap);
          if (ob.cat && gap < IDM.s0 + 2.5) forCat = true;
        }

        // A stopped car is not braking: without this it would wait seconds for its jerk limit to undo -8.
        const a0 = car.v <= 0 ? Math.max(car.a, 0) : car.a;
        target = Math.max(-IDM.maxBrake, Math.min(IDM.a, target));
        const a = a0 + Math.max(-IDM.jerkDown * dt, Math.min(IDM.jerkUp * dt, target - a0));

        let v = car.v + a * dt;
        let d;
        if (v < 0) {
          d = a < 0 ? (car.v * car.v) / (2 * -a) : 0;
          v = 0;
        } else d = ((car.v + v) / 2) * dt;
        // Never drive through the cat or a person, whatever the jerk limit says.
        if (d > room - IDM.guard) {
          d = Math.max(room - IDM.guard, 0);
          v = 0;
        }

        if (forCat && v < 0.1) {
          car.wait += dt;
          if (car.wait > HONK_AFTER && !car.honked) {
            car.honked = true;
            honks.push(car.id);
          }
        } else {
          car.wait = 0;
          car.honked = false;
        }
        return { a, v, d };
      });

      // Hard guard (TrafficSim's): never closer than `guard` to the leader. Repeat so a clamp carries back down a queue.
      for (let pass = 0, changed = true; changed && pass < vehicles.length; pass++) {
        changed = false;
        vehicles.forEach((car, i) => {
          const lead = leaderOf[i];
          if (!lead) return;
          const j = vehicles.indexOf(lead);
          const most = ahead(car, lead) + next[j].d - (car.length + lead.length) / 2 - IDM.guard;
          if (next[i].d <= most + 1e-9) return;
          next[i].d = Math.max(most, 0);
          next[i].v = Math.min(next[i].v, next[j].v);
          fleet.clamps++;
          changed = true;
        });
      }

      vehicles.forEach((car, i) => {
        car.a = next[i].a;
        car.v = next[i].v;
        car.moved = next[i].d;
        car.s = mod(car.s + next[i].d, C);
      });
      return honks;
    },
  };

  // Metres from car to the vehicle ahead of it, centre to centre, in the car's lane direction.
  function ahead(car, lead) {
    return mod(lead.s - car.s, C);
  }

  // The nearest vehicle ahead in the same lane, cyclic; none if it is alone.
  function leaders() {
    return vehicles.map((car) => {
      let best = null;
      let bestD = Infinity;
      for (const other of vehicles) {
        if (other === car || other.lane !== car.lane) continue;
        const d = ahead(car, other);
        if (d < bestD) [best, bestD] = [other, d];
      }
      return best;
    });
  }

  fleet.reset();
  return fleet;
}
