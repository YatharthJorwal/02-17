// The game's states: title -> intro -> play, back to the title, and start over.
// Also what each kind of interaction point does.
import { Vector3 } from 'three';
import { DETAILS } from '../content/details.js';
import { START } from '../content/layout.js';
import { INTRO, THOUGHTS } from '../content/thoughts.js';
import { ease } from '../core/tween.js';
import { createBowl } from './bowl.js';
import { createEasterEgg } from './easteregg.js';
import { createFan } from './fan.js';
import { createLift } from './lift.js';

const _head = new Vector3();

export function createFlow(app) {
  const { ui, cat, rig, events } = app;
  const home = app.planet.get('home');
  const room = app.planet.get('room');
  const said = new Set();
  const lastLine = {};
  let run = 0; // every sequence checks this after each await: a newer sequence cancels it
  let started = false;

  const head = () => cat.headWorldPosition(_head).addScaledVector(cat.walker.up, 0.1);

  const lift = createLift(app);
  const bowl = createBowl(app);
  const fan = createFan(app);
  const egg = createEasterEgg(app, {
    onFirstKey: () => think('keyboard', true),
    onSolved: () => flow.state === 'play' && openCard('terminal'),
  });

  function setState(name) {
    flow.state = name;
    events.emit('flow:state', name);
  }

  /** The cat thinks a line from thoughts.js. `once` keys are only ever said one time. */
  function think(key, once = false) {
    const lines = [].concat(THOUGHTS[key] ?? []);
    if (!lines.length || (once && said.has(key))) return Promise.resolve();
    said.add(key);
    let line = lines[Math.floor(Math.random() * lines.length)];
    if (lines.length > 1 && line === lastLine[key]) line = lines[(lines.indexOf(line) + 1) % lines.length];
    lastLine[key] = line;
    return ui.bubble.say([line], { anchor: head });
  }

  async function openCard(id) {
    const detail = DETAILS[id];
    if (!detail || ui.card.isOpen) return;
    app.input.enabled = false;
    ui.label.hide();
    await ui.card.open(detail);
    app.input.flush();
    app.input.enabled = flow.state === 'play';
  }

  async function lookOutside() {
    const mark = room?.parts.cams.window;
    if (!mark || flow.state !== 'play') return;
    const my = ++run;
    setState('look');
    app.input.enabled = false;
    app.interactions.setEnabled(false);
    const pose = rig.poseOf(mark, home.up, 30);
    pose.target.addScaledVector(home.up, -13); // the ground curves away below the sill: look down at it
    await rig.flyTo({ ...pose, fov: 52, duration: 1.5 });
    if (my !== run) return;
    await think('window_look');
    if (my !== run) return;
    setState('play');
    app.input.flush();
    app.input.enabled = true;
    app.interactions.setEnabled(true);
    rig.release(1.1);
  }

  async function rideLift() {
    if (flow.state !== 'play') return;
    const my = ++run;
    setState('lift');
    app.input.enabled = false;
    app.interactions.setEnabled(false);
    ui.label.hide();
    cat.setMode('cinematic');
    think('lift_first', true);
    await lift.ride();
    if (my !== run) return;
    cat.setMode('play');
    setState('play');
    app.input.flush();
    app.input.enabled = true;
    app.interactions.setEnabled(true);
  }

  function toBed() {
    const spawn = app.planet.get(START.placement)?.parts.spawns[START.spawn];
    if (!spawn) return app.debug.teleport('street');
    cat.place(spawn.getWorldPosition(new Vector3()), new Vector3(0, 0, 1).transformDirection(spawn.matrixWorld));
    cat.setMode('sleep');
  }

  function play({ blend = 0 } = {}) {
    app.buildings.fadeTime = 0.35;
    app.buildings.setForced(undefined);
    app.buildings.update();
    cat.lookAt(null);
    cat.setMode('play');
    rig.setMode(app.buildings.current ? 'interior' : 'follow', { blend });
    app.input.flush();
    app.input.enabled = true;
    app.interactions.setEnabled(true);
    ui.hud.show();
    started = true;
    setState('play');
  }

  async function intro() {
    const my = ++run;
    setState('intro');
    app.input.enabled = false;
    app.interactions.setEnabled(false);
    ui.title.hide();
    if (!home || !room?.parts.cams.intro_bed) return play({ blend: 2.4 });

    // down out of the sky to his building
    await rig.flyTo({ ...rig.poseOf(home.parts.cams.title, home.up, 14), fov: home.parts.cams.title.userData.fov ?? 35, duration: 3.6 });
    if (my !== run) return;
    // through the wall, to the bed: the roof and the front are rubbed out slowly as the camera comes in
    app.buildings.fadeTime = 1.3;
    app.buildings.setForced({ building: 'home', room: 'room', floor: 1 });
    await rig.flyTo({ ...rig.poseOf(room.parts.cams.intro_bed, home.up, 2.4), fov: 30, duration: 2.8 });
    if (my !== run) return;

    cat.setMode('cinematic');
    await cat.act('wake');
    if (my !== run) return;
    // the cat looks at whatever it is talking about
    const point = (id) => app.interactions.points.find((pt) => pt.id === id)?.world ?? null;
    const door = app.planet.localToWorld('home', new Vector3(1.05, 3.5, 2.0)); // his room's open door
    const glance = [point('clock'), point('about'), point('pc'), door, null];
    cat.lookAt(glance[0]); // first the clock by the bed, then what it says
    await app.tweens.wait(0.8);
    if (my !== run) return;
    const lines = ui.bubble.say(INTRO, { anchor: head, onLine: (i) => cat.lookAt(glance[i] ?? null) });
    await app.tweens.wait(1.2);
    if (my !== run) return;
    // pull back to the whole room while it talks
    rig.flyTo({ ...rig.poseOf(room.parts.cams.intro_room, home.up, 6), fov: room.parts.cams.intro_room.userData.fov ?? 40, duration: 4 });
    await lines;
    if (my !== run) return;
    play({ blend: 1.8 });
  }

  function toTitle() {
    ++run;
    app.tweens.killAll();
    ui.bubble.clear();
    ui.card.close();
    ui.label.hide();
    ui.hud.hide();
    app.input.enabled = false;
    app.interactions.setEnabled(false);
    if (started) cat.setMode('cinematic');
    app.buildings.fadeTime = 0.9;
    app.buildings.setForced(null);
    rig.setMode('title', { blend: started ? 2.6 : 0, snap: !started });
    ui.title.show({ canContinue: started });
    setState('title');
  }

  const flow = {
    state: 'boot',
    lift,
    egg,

    /** Call once everything is loaded. */
    start() {
      lift.reset();
      toBed();
      if (app.query.has('skip')) {
        ui.title.hide();
        return play();
      }
      toTitle();
    },

    fixedUpdate(dt) {
      lift.fixedUpdate(dt);
    },

    update() {
      egg.update();
      fan.update(app.time.dt);
      if (flow.state === 'play' && app.input.pressed('back') && !ui.card.isOpen) toTitle();
    },
  };

  events.on('ui:begin', () => {
    app.audio.unlock();
    if (flow.state !== 'title') return;
    if (!started) return void intro();
    ++run;
    ui.title.hide();
    play({ blend: 2.6 });
  });

  events.on('ui:startover', () => {
    app.audio.unlock();
    ++run;
    app.tweens.killAll();
    app.physics.reset();
    lift.reset();
    egg.reset();
    bowl.reset();
    fan.reset();
    app.traffic?.reset();
    app.people?.reset();
    ui.clearSpeech();
    said.clear();
    started = false;
    toBed();
    intro();
  });

  events.on('ui:back', () => flow.state === 'play' && toTitle());

  // What the label over a point says: some of them change with what the point would do now.
  const LABELS = {
    look: () => 'Look outside',
    lift: () => (lift.floor ? 'Go down' : 'Go up'),
    bowl: () => (bowl.empty ? 'Pour some more' : 'Eat'),
    fan: () => (fan.on ? 'Switch the fan off' : 'Switch the fan on'),
    bell: () => 'Ring the bell',
  };
  const label = (pt) => ui.label.show({ text: LABELS[pt.kind]?.() ?? (pt.label || DETAILS[pt.id]?.title || pt.id), anchor: () => pt.world });
  const relabel = (pt) => app.interactions.focused === pt && label(pt);
  events.on('point:focus', label);
  events.on('point:blur', () => ui.label.hide());
  events.on('ui:meow', () => flow.state === 'play' && cat.mode === 'play' && cat.act('meow'));

  // The cat looks at the thing, then says what it thinks of it.
  app.interactions.on('thought', async (pt) => {
    cat.lookAt(pt.world);
    await app.tweens.wait(0.45);
    await think(pt.id);
    cat.lookAt(null);
  });
  app.interactions.on('bowl', async (pt) => {
    if (bowl.busy) return;
    if (bowl.empty) {
      think('bowl_pour');
      await bowl.pour();
    } else {
      await bowl.eat(pt.world);
      think(bowl.empty ? 'bowl_empty' : 'bowl_eat');
    }
    relabel(pt);
  });
  app.interactions.on('fan', (pt) => {
    think(fan.toggle() ? 'fan_on' : 'fan_off');
    relabel(pt);
  });
  // A poked lamp stutters, goes dark for a moment and comes back.
  app.interactions.on('lamp', (pt) => {
    app.render.blink(app.planet.get(pt.placement).root);
    app.audio.play('buzz');
    think('lamp');
  });
  app.interactions.on('bell', (pt) => {
    const bell = app.planet.get(pt.placement)?.parts.byName.bell;
    const swing = { t: 0 };
    app.audio.play('bell');
    if (bell) app.tweens.to(swing, { t: 1 }, { duration: 3, ease: ease.linear, onUpdate: () => (bell.rotation.x = 0.5 * (1 - swing.t) ** 2 * Math.sin(swing.t * 22)) });
    think('bell', true);
  });
  app.interactions.on('card', (pt) => openCard(pt.id));
  app.interactions.on('look', lookOutside);
  app.interactions.on('lift', rideLift);

  events.on('interior:change', (here) => {
    if (flow.state === 'play' && !here) think('street_first', true);
  });

  return flow;
}
