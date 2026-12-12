// All sound is synthesised: no audio files. Quiet by default.
// The context is created inside the Begin click (unlock), as browsers require.

// Levels: a sound's envelopes add up to 0.6 at most at any moment (tests/ground.test.js measures it), the night air
// is 0.06, and the master is 0.7: two of the loudest at once still stay under full scale.

// Pitch and mouth resonance in Hz, shape as a fraction of peak. Each curve spans dur seconds.
export const MEOWS = [
  // a short chirp
  [{ pitch: [455, 610, 720, 695, 540], mouth: [700, 1550, 1820, 940], shape: [0, 0.6, 1, 0.8, 0.25, 0], dur: 0.26, peak: 0.3 }],
  // long and plaintive
  [{ pitch: [370, 488, 588, 610, 592, 566, 505, 394, 320], mouth: [620, 1360, 1780, 1600, 1180, 630], shape: [0, 0.58, 1, 0.95, 0.7, 0.35, 0], dur: 0.79, peak: 0.28 }],
  // a question, rising
  [{ pitch: [370, 445, 495, 540, 655, 710, 680], mouth: [600, 1100, 1550, 1800, 1050], shape: [0, 0.7, 0.85, 1, 0.5, 0], dur: 0.46, peak: 0.28 }],
  // low and grumpy, with a rattle in the throat
  [{ pitch: [320, 390, 350, 260], mouth: [620, 1050, 900, 520], shape: [0, 1, 0.9, 0.7, 0], dur: 0.62, peak: 0.34, growl: 31 }],
  // two mews
  [
    { pitch: [450, 640, 570], mouth: [800, 1650, 980], shape: [0, 1, 0.7, 0], dur: 0.2, peak: 0.28 },
    { pitch: [510, 695, 640, 450], mouth: [850, 1720, 900], shape: [0, 1, 0.8, 0.4, 0], dur: 0.27, peak: 0.28, at: 0.27 },
  ],
];

/** One of n choices, never the one used last (-1: none yet). r is a random number in 0..1. */
export function pickOther(last, n, r) {
  const i = Math.floor(r * (last < 0 ? n : n - 1));
  return last >= 0 && i >= last ? i + 1 : i;
}

// Seconds before the same sound may start again (0.05 for the rest): a pile of one sound is what clips.
const GAP = { meow: 0.3 };

export function createAudio(app) {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;
  let stride = 0;
  let nextChirp = 0;
  let lastMeow = -1;
  const played = {};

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

  // A soft fundamental plus a nasal overtone that opens into the vowel and closes again.
  // Keep the fundamental audible even when the mouth resonance is between harmonics.
  const voices = new Map();
  function renderVoice({ pitch, mouth, dur, growl }) {
    const rate = 16000; // the highest harmonic is below 5 kHz
    const buffer = ctx.createBuffer(1, Math.ceil(dur * rate), rate);
    const samples = buffer.getChannelData(0);
    const curve = (values, u) => {
      const x = u * (values.length - 1);
      const i = Math.floor(x);
      const f = x - i;
      return values[i] + (values[i + 1] - values[i]) * f * f * (3 - 2 * f);
    };
    let phase = 0;
    const tau = Math.PI * 2;
    for (let i = 0; i < samples.length; i++) {
      const u = i / samples.length;
      const s = i / rate;
      const hz = curve(pitch, u) * (1 + 0.014 * Math.sin(tau * 6.8 * s));
      phase += tau * hz / rate;
      const resonance = curve(mouth, u);
      let voice = 0.5 * Math.sin(phase);
      for (let h = 2; h <= 6; h++) {
        const offset = (hz * h - resonance) / 350;
        voice += (0.85 / h) * Math.sin(phase * h) / (1 + offset * offset);
      }
      const rattle = growl ? 0.8 + 0.2 * Math.sin(tau * growl * s) : 1;
      samples[i] = Math.tanh(voice * 1.45) * rattle;
    }
    return buffer;
  }

  function mew(voice, tune) {
    const { shape, peak, dur, at = 0 } = voice;
    if (!voices.has(voice)) voices.set(voice, renderVoice(voice));
    const source = ctx.createBufferSource();
    source.buffer = voices.get(voice);
    source.playbackRate.value = tune;
    const t = ctx.currentTime + at / tune;
    const gain = ctx.createGain();
    gain.gain.setValueCurveAtTime(Float32Array.from(shape, (part) => part * peak), t, dur / tune);
    source.connect(gain).connect(master);
    source.start(t);
  }

  const sounds = {
    step: () => hiss({ type: 'lowpass', freq: 700 + Math.random() * 300, peak: 0.035, decay: 0.05 }),
    land: () => hiss({ type: 'lowpass', freq: 320, peak: 0.12, decay: 0.12 }),
    click: () => tone({ type: 'square', from: 1500 + Math.random() * 500, peak: 0.025, attack: 0.002, decay: 0.025 }),
    type: () => tone({ type: 'triangle', from: 620 + Math.random() * 160, peak: 0.02, attack: 0.002, decay: 0.03 }),
    pop: () => tone({ from: 320, to: 640, peak: 0.07, decay: 0.09 }),
    paper: () => hiss({ freq: 2600, q: 0.7, peak: 0.06, attack: 0.02, decay: 0.16 }),
    meow() {
      lastMeow = pickOther(lastMeow, MEOWS.length, Math.random());
      const tune = 0.94 + Math.random() * 0.12;
      for (const voice of MEOWS[lastMeow]) mew(voice, tune);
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
    // leaves shaken by something small pushing through
    rustle() {
      for (let i = 0; i < 5; i++) hiss({ freq: 3600 + Math.random() * 2600, q: 1.2, peak: 0.07, attack: 0.01, decay: 0.06, at: i * 0.045 + Math.random() * 0.02 });
    },
    // one woof from a dog that does not get up for it
    woof() {
      tone({ type: 'sawtooth', from: 270, to: 125, peak: 0.26, attack: 0.012, decay: 0.16, filter: { type: 'bandpass', freq: 520, q: 1.2 } });
      hiss({ freq: 900, q: 1, peak: 0.1, attack: 0.008, decay: 0.09 });
    },
    // a dog's thin whine, up and then a long way down
    whine() {
      tone({ type: 'triangle', from: 860, to: 1260, peak: 0.1, attack: 0.12, decay: 0.2 });
      tone({ type: 'triangle', from: 1260, to: 740, peak: 0.1, attack: 0.03, decay: 0.45, at: 0.3 });
    },
    // something wet tipped out: the slap, the spray, a few drops after it
    splash() {
      hiss({ type: 'lowpass', freq: 1700, peak: 0.22, attack: 0.005, decay: 0.28 });
      hiss({ freq: 4200, q: 1, peak: 0.08, attack: 0.02, decay: 0.4 });
      for (let i = 0; i < 3; i++) tone({ from: 480 + Math.random() * 300, to: 1150 + Math.random() * 400, peak: 0.05, attack: 0.004, decay: 0.05, at: 0.16 + i * 0.1 });
    },
    // tin or iron going over: a few bounces, each smaller
    clatter() {
      [0, 0.08, 0.19, 0.33].forEach((at, i) => {
        tone({ type: 'square', from: 1500 + Math.random() * 1200, peak: 0.07 / (i + 1), attack: 0.002, decay: 0.07, at, filter: { type: 'bandpass', freq: 3100, q: 4 } });
        hiss({ freq: 5200, q: 3, peak: 0.12 / (i + 1), decay: 0.04, at });
      });
    },
    // something heavy and soft coming down
    thud() {
      tone({ from: 125, to: 46, peak: 0.26, attack: 0.004, decay: 0.2 });
      hiss({ type: 'lowpass', freq: 260, peak: 0.16, decay: 0.12 });
    },
    // a builder's hoist: a rough winch and its chain, as long as the house lift's hum
    hoist() {
      tone({ type: 'sawtooth', from: 47, to: 56, peak: 0.14, attack: 0.4, decay: 3.0, filter: { type: 'lowpass', freq: 420 } });
      for (let i = 0; i < 14; i++) hiss({ freq: 2500 + Math.random() * 700, q: 5, peak: 0.035, decay: 0.03, at: 0.25 + i * 0.22 });
    },
    // somebody going "shoo!": a hard sh, then the oo
    shoo() {
      hiss({ freq: 3100, q: 0.8, peak: 0.16, attack: 0.02, decay: 0.2 });
      tone({ from: 430, to: 330, peak: 0.08, attack: 0.05, decay: 0.24, at: 0.13, filter: { type: 'lowpass', freq: 900 } });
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
      if (!ctx || muted || ctx.state !== 'running' || !sounds[name]) return;
      if (ctx.currentTime - (played[name] ?? -1) < (GAP[name] ?? 0.05)) return;
      played[name] = ctx.currentTime;
      sounds[name]();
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
