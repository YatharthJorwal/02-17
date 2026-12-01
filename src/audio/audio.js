// All sound is synthesised: no audio files. Quiet by default.
// The context is created inside the Begin click (unlock), as browsers require.
export function createAudio(app) {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;
  let stride = 0;
  let nextChirp = 0;

  const env = (gain, peak, attack, decay, t = ctx.currentTime) => {
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  };

  function tone({ type = 'sine', from, to = from, peak = 0.1, attack = 0.005, decay = 0.2, at = 0, filter }) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    env(gain, peak, attack, decay, t);
    let out = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      Object.assign(f, { type: filter.type });
      f.frequency.value = filter.freq;
      f.Q.value = filter.q ?? 1;
      osc.connect(f);
      out = f;
    }
    out.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + attack + decay + 0.05);
    return osc;
  }

  function hiss({ type = 'bandpass', freq = 1500, q = 1, peak = 0.1, attack = 0.004, decay = 0.08, at = 0 }) {
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const gain = ctx.createGain();
    env(gain, peak, attack, decay, t);
    src.connect(f).connect(gain).connect(master);
    src.start(t, Math.random());
    src.stop(t + attack + decay + 0.05);
  }

  const sounds = {
    step: () => hiss({ type: 'lowpass', freq: 700 + Math.random() * 300, peak: 0.035, decay: 0.05 }),
    land: () => hiss({ type: 'lowpass', freq: 320, peak: 0.12, decay: 0.12 }),
    click: () => tone({ type: 'square', from: 1500 + Math.random() * 500, peak: 0.025, attack: 0.002, decay: 0.025 }),
    type: () => tone({ type: 'triangle', from: 620 + Math.random() * 160, peak: 0.02, attack: 0.002, decay: 0.03 }),
    pop: () => tone({ from: 320, to: 640, peak: 0.07, decay: 0.09 }),
    paper: () => hiss({ freq: 2600, q: 0.7, peak: 0.06, attack: 0.02, decay: 0.16 }),
    meow() {
      const f = { type: 'bandpass', freq: 1150, q: 3 };
      const pitch = 0.92 + Math.random() * 0.2;
      tone({ type: 'sawtooth', from: 520 * pitch, to: 840 * pitch, peak: 0.1, attack: 0.05, decay: 0.16, filter: f });
      tone({ type: 'sawtooth', from: 840 * pitch, to: 430 * pitch, peak: 0.1, attack: 0.02, decay: 0.34, at: 0.19, filter: f });
    },
    ding() {
      tone({ from: 1318, peak: 0.09, decay: 1.3 });
      tone({ from: 1976, peak: 0.04, decay: 0.9 });
    },
    lift() {
      tone({ from: 62, to: 70, peak: 0.16, attack: 0.5, decay: 2.9 });
      tone({ type: 'triangle', from: 124, to: 140, peak: 0.03, attack: 0.5, decay: 2.9 });
    },
    gate() {
      for (let i = 0; i < 5; i++) hiss({ freq: 3200, q: 4, peak: 0.05, decay: 0.03, at: i * 0.09 });
    },
    // a small car's two-note horn
    horn() {
      const f = { type: 'lowpass', freq: 1700 };
      for (const from of [415, 523]) tone({ type: 'square', from, peak: 0.045, attack: 0.012, decay: 0.3, filter: f });
    },
    // a brass temple bell: partials that do not line up, ringing a long time
    bell() {
      [1, 2.76, 5.4, 8.93].forEach((k, i) => tone({ from: 610 * k, peak: 0.1 / (i + 1), attack: 0.003, decay: 2.4 / (i * 0.7 + 1) }));
    },
    crunch() {
      for (let i = 0; i < 4; i++) hiss({ freq: 2200 + Math.random() * 900, q: 2, peak: 0.07, decay: 0.045, at: i * 0.15 });
    },
    pour() {
      for (let i = 0; i < 16; i++) hiss({ freq: 3000 + Math.random() * 2600, q: 3, peak: 0.05, decay: 0.03, at: i * 0.05 + Math.random() * 0.02 });
    },
    // a street lamp's choke giving up for a moment
    buzz() {
      tone({ type: 'sawtooth', from: 100, peak: 0.05, attack: 0.01, decay: 0.4, filter: { type: 'bandpass', freq: 2400, q: 6 } });
      for (const at of [0.05, 0.16, 1.7, 1.86]) hiss({ freq: 5200, q: 8, peak: 0.045, decay: 0.04, at });
    },
    // a pedestal fan getting going
    fan() {
      hiss({ type: 'lowpass', freq: 520, peak: 0.1, attack: 0.3, decay: 1.1 });
      tone({ from: 62, to: 118, peak: 0.05, attack: 0.3, decay: 0.9 });
    },
  };

  function startAmbience() {
    // night air: low filtered noise that never stops
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    src.connect(f).connect(g).connect(master);
    src.start();
    // a far-off hum (a cooler, a transformer)
    const hum = ctx.createOscillator();
    hum.frequency.value = 50;
    const hg = ctx.createGain();
    hg.gain.value = 0.012;
    hum.connect(hg).connect(master);
    hum.start();
  }

  const audio = {
    get muted() {
      return muted;
    },
    /** Call from inside a click. */
    unlock() {
      if (ctx) return void ctx.resume();
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctx) return;
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      startAmbience();
    },
    setMuted(value) {
      muted = value;
      master?.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.08);
    },
    play(name) {
      if (ctx && !muted && ctx.state === 'running') sounds[name]?.();
    },
    update() {
      if (!ctx || muted) return;
      const { walker } = app.cat;
      // footsteps follow the distance walked
      if (walker.grounded && app.cat.mode === 'play') {
        stride += walker.velocity.length() * app.time.dt;
        if (stride > 0.36) {
          stride = 0;
          audio.play('step');
        }
      }
      // crickets, only outdoors
      if (app.time.elapsed > nextChirp) {
        nextChirp = app.time.elapsed + 1.4 + Math.random() * 3.2;
        if (!app.buildings.current) {
          for (let i = 0; i < 3; i++) tone({ from: 4300 + Math.random() * 200, peak: 0.012, attack: 0.004, decay: 0.035, at: i * 0.07 });
        }
      }
    },
  };

  app.events.on('ui:sound', audio.setMuted);
  app.events.on('ui:type', () => audio.play('type'));
  app.events.on('ui:card', () => audio.play('paper'));
  app.events.on('cat:land', () => audio.play('land'));
  app.events.on('cat:meow', () => audio.play('meow'));
  app.events.on('point:focus', () => audio.play('pop'));
  return audio;
}
