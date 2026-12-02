// The traffic on his street (src/life/traffic.js runs it). Plain data: edit freely.
// The main street is the equator (ROADS 'main' in layout.js). Keep left, as in India:
// eastbound drives on the north side (offset +1.4 m), westbound on the south side (-1.4 m).
// The cross street has no traffic: the market stands on it.

export const TRAFFIC = {
  road: 'main',
  speed: 4, // m/s, a driver with temper 1; tempers keep everyone between 3 and 5
  lanes: [
    { id: 'east', dir: 1, offset: 1.4 },
    { id: 'west', dir: -1, offset: -1.4 },
  ],
  // Footprint per model in metres (docs/progress/vehicles.md, the third pass's rebuilt models): how close they queue.
  types: {
    car_a: { length: 3.5, width: 1.5 },
    car_b: { length: 3.9, width: 1.55 },
    car_c: { length: 3.65, width: 1.7 },
    auto_run: { length: 2.95, width: 1.45 },
  },
  // Made once, never removed. lane: index into lanes. lon: where it starts (degrees, the way layout.js counts).
  // temper: its own speed factor. paint: its paint_body colour. A lap is 176 m (R = 28): 120 degrees apart is 59 m.
  fleet: [
    { id: 'hatch_red', asset: 'car_a', lane: 0, lon: 20, temper: 1.1, paint: '#b8352e' },
    { id: 'sedan_cream', asset: 'car_b', lane: 0, lon: 140, temper: 0.8, paint: '#d9cfa8' },
    { id: 'auto_green', asset: 'auto_run', lane: 0, lon: 250, temper: 1.2, paint: '#2f7a46' },
    { id: 'hatch_blue', asset: 'car_a', lane: 1, lon: 60, temper: 0.95, paint: '#2f5d9e' },
    { id: 'tempo_teal', asset: 'car_c', lane: 1, lon: 190, temper: 0.75, paint: '#2c8a86' },
    { id: 'auto_moss', asset: 'auto_run', lane: 1, lon: 300, temper: 1.15, paint: '#2b6b3c' },
  ],
};
