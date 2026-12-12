// The "ground" task of the third pass: ground patches, the sign painter's scribble and code, the new sounds.
// None of it can be seen or heard here; these tests hold the parts that are plain arithmetic.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Mesh, PlaneGeometry } from 'three';
import { GALIS, PATCHES, ROADS } from '../src/content/layout.js';
import { MAX_DISCS, MAX_PATHS, MAX_ROADS } from '../src/render/toon.js';
import { KINDS, createGround, drawable } from '../src/render/ground.js';
import { codeCells, paintSign, scribble, seeded } from '../src/render/signs.js';
import { MEOWS, createAudio, pickOther } from '../src/audio/audio.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ground patches', () => {
  it('keeps alley paving off the milk booth, park entrances, villa drive and ring roads', () => {
    expect(GALIS).toHaveLength(7);
    expect(GALIS.every(g => g.to <= 12.5 && Math.abs(g.lon) > 5 && Math.abs(g.lon) < 175)).toBe(true);
    expect(ROADS.some(r => r.kind === 'gali')).toBe(false);
    expect(PATCHES.paths.filter(p => p.kind === 'gali')).toHaveLength(GALIS.length);
  });

  it('draws 16 discs and 40 paths, in the eight kinds', () => {
    expect([MAX_DISCS, MAX_PATHS]).toEqual([16, 40]);
    expect(Object.keys(KINDS)).toEqual(['grass', 'sand', 'paving', 'path', 'gali', 'dirt', 'lawn', 'stone']);
    expect(Object.values(KINDS)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); // the numbers patchColor() tells them apart by
  });

  it('leaves out what the shader cannot draw, so no slot before the last patch is empty', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const list = [{ kind: 'gali' }, { kind: 'marble' }, { kind: 'lawn' }, { kind: 'dirt' }];
    expect(drawable(list, 2, 'path').map((p) => p.kind)).toEqual(['gali', 'lawn']);
    expect(warn).toHaveBeenCalledTimes(2); // one for the unknown kind, one for the patch that did not fit
  });

  it('hands the shader arrays of the sizes its uniforms are declared with', () => {
    const { mesh } = createGround({ scene: { add() {} } });
    const { uniforms, fragmentShader, vertexShader } = mesh.material;
    const arrays = [...fragmentShader.matchAll(/uniform \w+ (\w+)\[(\d+)\];/g)].filter(([, name]) => name in uniforms);
    expect(arrays.map(([, name]) => name)).toEqual(expect.arrayContaining(['uDiscs', 'uDiscInfo', 'uPathA', 'uPathB', 'uRoads']));
    for (const [, name, size] of arrays) expect(uniforms[name].value.length, name).toBe(Number(size));
    for (const [, name] of fragmentShader.matchAll(/uniform \w+ (\w+)/g)) if (name !== 'uMap') expect(uniforms, name).toHaveProperty(name);

    // the shader stops at the first slot without a kind: every patch must come before it
    const before = (kinds) => [...kinds, 0].findIndex((kind) => !(kind > 0.5));
    expect(before(uniforms.uDiscInfo.value.map((v) => v.x))).toBe(Math.min(PATCHES.discs.length, MAX_DISCS));
    expect(before(uniforms.uPathB.value.map((v) => v.w))).toBe(Math.min(PATCHES.paths.length, MAX_PATHS));

    // the nearest thing to compiling it that can be done without a browser
    for (const source of [fragmentShader, vertexShader]) {
      for (const [open, shut] of ['{}', '()', '[]']) expect(source.split(open).length, open).toBe(source.split(shut).length);
      expect(source.match(/#ifdef/g).length).toBe(source.match(/#endif/g).length);
    }
  });

  it('paints a ring road (a back lane) as its ground kind and leaves the great circles asphalt', () => {
    const { mesh } = createGround({ scene: { add() {} } });
    const { uRoads, uRoadInfo } = mesh.material.uniforms;
    const lane = ROADS.findIndex((r) => r.at);
    expect(lane).toBeGreaterThan(1); // the main street stays ROADS[0]: traffic and people read it
    expect(uRoadInfo.value[lane].toArray()).toEqual([ROADS[lane].at, KINDS[ROADS[lane].kind], 0, 0]);
    expect(uRoads.value[lane].w).toBeCloseTo(ROADS[lane].width / 2);
    expect(uRoadInfo.value[0].toArray()).toEqual([0, 0, 0, 0]); // main: no offset, asphalt
    expect(uRoads.value.slice(ROADS.length).every((v) => v.w < 0)).toBe(true); // empty slots draw nothing
    expect(ROADS.length).toBeLessThanOrEqual(MAX_ROADS);
  });
});

describe('sign painter', () => {
  const draw = (rand) => JSON.stringify([scribble(rand, 9), codeCells(rand)]);

  it('gives the same text the same scribble and code, and another text another', () => {
    expect(draw(seeded('sign_menu_f|Samosa'))).toBe(draw(seeded('sign_menu_f|Samosa')));
    expect(draw(seeded('sign_menu_f|Samosa'))).not.toBe(draw(seeded('sign_menu_f|Jalebi')));
  });

  it('keeps a scribble inside its line', () => {
    for (const wide of [2, 5, 9, 30]) {
      const words = scribble(seeded(`w${wide}`), wide);
      expect(words.length).toBeGreaterThan(0);
      for (const word of words) {
        expect(word.length).toBeGreaterThan(1);
        for (const [x, y] of word) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(wide);
          expect(y).toBeGreaterThan(0);
          expect(y).toBeLessThan(1);
        }
      }
    }
  });

  it('draws a code with three eyes that no phone takes for a real one', () => {
    const cells = codeCells(seeded('sign_qr_f'));
    expect(cells.length).toBe(17); // real codes are 21 cells or more
    expect(cells.every((row) => row.length === 17)).toBe(true);
    const eye = (ox, oy) => [0, 1, 2, 3].map((i) => cells[oy + 3][ox + 3 - i]).join();
    for (const [ox, oy] of [[0, 0], [10, 0], [0, 10]]) expect(eye(ox, oy)).toBe('true,true,false,true'); // centre, centre, ring, rim
    expect(cells[7].slice(0, 8).concat(cells.slice(0, 8).map((row) => row[7])).some(Boolean)).toBe(false); // the gap round an eye
    expect(cells.flat().filter(Boolean).length).toBeGreaterThan(100);
  });

  // a canvas that only writes down what was drawn on it
  function fakeDocument() {
    const calls = [];
    const canvas = { width: 0, height: 0 };
    const ctx = new Proxy({ measureText: (text) => ({ width: text.length * 9 }) }, {
      get: (own, key) => own[key] ?? ((...args) => calls.push([key, ...args])),
      set: () => true,
    });
    canvas.getContext = () => ctx;
    vi.stubGlobal('document', { createElement: () => canvas });
    return { canvas, calls };
  }
  const plane = (name, w, h) => Object.assign(new Mesh(new PlaneGeometry(w, h)), { name });
  const only = (calls, name) => calls.filter(([key]) => key === name).map(([, ...args]) => args);

  it('paints a tall sign on a tall canvas, with a square code between the lines', () => {
    const { canvas, calls } = fakeDocument();
    const spec = { qr: true, bg: '#fff', lines: [{ text: 'SCAN & PAY', size: 0.1 }, { text: 'made-up@upi', size: 0.07 }] };
    paintSign(plane('sign_qr_f', 0.22, 0.3), spec);
    expect([canvas.width, canvas.height]).toEqual([188, 256]);

    const [, paper, ...dark] = only(calls, 'fillRect');
    const [left, top, side, tall] = paper;
    expect(side).toBe(tall);
    expect(side).toBeGreaterThan(90);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + side).toBeLessThanOrEqual(188);
    const cell = side / 19;
    expect(Number.isInteger(cell)).toBe(true);
    for (const [x, y, w, h] of dark) {
      expect([w, h]).toEqual([cell, cell]);
      expect(x >= left + cell && x + w <= left + side - cell && y >= top + cell && y + h <= top + side - cell).toBe(true);
    }
    const [above, below] = only(calls, 'fillText');
    expect(above[2]).toBeLessThan(top);
    expect(below[2]).toBeGreaterThan(top + side);
    expect(below[2]).toBeLessThan(256);
  });

  it('writes a scribble line as pen strokes inside the sign, the same every time', () => {
    const spec = { lines: [{ text: 'MENU', size: 0.12 }, { scribble: true, size: 0.07 }, { scribble: true, size: 0.07 }] };
    const strokes = (name) => {
      const { canvas, calls } = fakeDocument();
      paintSign(plane(name, 0.3, 0.42), spec);
      const points = only(calls, 'lineTo');
      for (const [x, y] of points) expect(x > 0 && x < canvas.width && y > 0 && y < canvas.height).toBe(true);
      expect(only(calls, 'fillText').length).toBe(1);
      return JSON.stringify(points);
    };
    expect(strokes('sign_menu_f').length).toBeGreaterThan(200);
    expect(strokes('sign_menu_f')).toBe(strokes('sign_menu_f'));
    expect(strokes('sign_menu_f')).not.toBe(strokes('sign_menu_g'));
  });
});

describe('sounds', () => {
  // An audio context that keeps every gain's automation, and refuses what a real one refuses.
  function fakeContext() {
    const gains = [];
    const sources = [];
    const param = (value) => {
      const events = [];
      const at = (v, t) => {
        if (!Number.isFinite(v) || !Number.isFinite(t)) throw new TypeError(`automation with ${v} at ${t}`);
        events.push([t, v]);
      };
      return {
        value,
        events,
        setValueAtTime: at,
        linearRampToValueAtTime: at,
        exponentialRampToValueAtTime(v, t) {
          if (!(v > 0)) throw new RangeError('an exponential ramp cannot reach 0');
          at(v, t);
        },
        setValueCurveAtTime(curve, t, dur) {
          if (!(curve instanceof Float32Array) || curve.length < 2 || !(dur > 0) || events.length) throw new Error('bad curve');
          curve.forEach((v, i) => at(v, t + (dur * i) / (curve.length - 1)));
        },
        setTargetAtTime() {},
        cancelScheduledValues() {},
      };
    };
    const node = (own) => ({ connect: (to) => to ?? expect.fail('connected to nothing'), start() {}, stop() {}, ...own });
    const ctx = {
      currentTime: 0,
      sampleRate: 8000,
      state: 'running',
      destination: node(),
      resume() {},
      createOscillator: () => node({ frequency: param(440) }),
      createBiquadFilter: () => node({ frequency: param(350), Q: param(1) }),
      createBufferSource: () => {
        const source = node({ playbackRate: param(1) });
        sources.push(source);
        return source;
      },
      createBuffer: (channels, length) => {
        const data = new Float32Array(length);
        return { getChannelData: () => data };
      },
      createGain() {
        gains.push(param(1));
        return node({ gain: gains.at(-1) });
      },
    };
    vi.stubGlobal('window', { AudioContext: function () { return ctx; } });
    return { ctx, gains, sources };
  }

  /** The most the envelopes add up to at any moment. Straight lines between the points: never under the real curves. */
  function loudest(gains) {
    const envelopes = gains.map((gain) => gain.events).filter((events) => events.length);
    const levelAt = (events, t) => {
      const i = events.findIndex(([time]) => time > t);
      if (i <= 0) return 0;
      const [[t0, v0], [t1, v1]] = [events[i - 1], events[i]];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    };
    const times = envelopes.flat().map(([time]) => time);
    let most = 0;
    for (let t = Math.min(...times); t < Math.max(...times); t += 0.002) most = Math.max(most, envelopes.reduce((sum, events) => sum + levelAt(events, t), 0));
    return most;
  }

  function unlocked() {
    const fake = fakeContext();
    const audio = createAudio({ events: { on() {} } });
    audio.unlock();
    return { audio, ...fake };
  }

  const OLD = ['step', 'land', 'click', 'type', 'pop', 'paper', 'ding', 'lift', 'gate', 'horn', 'bell', 'crunch', 'pour', 'buzz', 'fan'];
  const NEW = ['rustle', 'woof', 'whine', 'splash', 'clatter', 'thud', 'hoist', 'shoo'];

  it('plays every name, none of them louder than 0.6 at its loudest', () => {
    const { audio, ctx, gains } = unlocked();
    for (const name of [...OLD, ...NEW, ...Array(12).fill('meow')]) {
      ctx.currentTime += 10;
      const before = gains.length;
      audio.play(name);
      const made = gains.slice(before);
      expect(made.length, name).toBeGreaterThan(0);
      for (const gain of made) for (const [time] of gain.events) expect(time, name).toBeGreaterThanOrEqual(ctx.currentTime);
      const level = loudest(made);
      expect(level, name).toBeGreaterThan(0.01);
      expect(level, name).toBeLessThanOrEqual(0.6);
      if (name === 'meow') expect(level).toBeGreaterThanOrEqual(0.2); // the old one peaked at 0.1
    }
    audio.play('no such sound'); // silent, as the contract says
  });

  it('renders each meow once with audible, bounded samples', () => {
    const { audio, ctx, sources } = unlocked();
    sources.length = 0;
    vi.spyOn(Math, 'random').mockImplementation(seeded('meow samples'));
    for (let i = 0; i < 60; i++) {
      ctx.currentTime += 2;
      audio.play('meow');
    }
    const buffers = new Set(sources.map((source) => source.buffer));
    expect(buffers.size).toBe(MEOWS.flat().length);
    for (const buffer of buffers) {
      const peak = buffer.getChannelData(0).reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
      expect(peak).toBeGreaterThan(0.3);
      expect(peak).toBeLessThan(1);
    }
  });

  it('has five meows, each at least twice as loud as the old one, and never the same twice running', () => {
    expect(MEOWS.length).toBeGreaterThanOrEqual(5);
    for (const voices of MEOWS) {
      expect(Math.max(...voices.map((voice) => voice.peak))).toBeGreaterThanOrEqual(0.2);
      for (const { pitch, mouth, shape, dur } of voices) {
        expect(Math.min(pitch.length, mouth.length, shape.length)).toBeGreaterThanOrEqual(2);
        expect([shape[0], shape.at(-1)]).toEqual([0, 0]); // no click at either end
        expect(dur).toBeGreaterThan(0);
      }
    }
    expect(new Set(MEOWS.map((voices) => voices.reduce((sum, voice) => Math.max(sum, (voice.at ?? 0) + voice.dur), 0))).size).toBe(MEOWS.length);
    const seen = new Set();
    for (let last = -1, i = 0; i < 400; i++) {
      const next = pickOther(last, 5, (i * 0.6180339887) % 1);
      expect(next).not.toBe(last);
      expect(next >= 0 && next < 5).toBe(true);
      seen.add((last = next));
    }
    expect(seen.size).toBe(5);
  });

  it('does not pile one sound on itself: a burst of the same thud is one thud, a held M key a meow every 0.3 s', () => {
    const { audio, ctx, gains } = unlocked();
    const start = gains.length;
    ctx.currentTime = 5;
    for (let i = 0; i < 6; i++) audio.play('thud');
    const one = gains.length - start;
    ctx.currentTime += 0.06;
    audio.play('thud');
    expect(gains.length - start).toBe(one * 2);

    vi.spyOn(Math, 'random').mockImplementation(seeded('a cat that will not stop')); // the same meows every run
    const before = gains.length;
    for (let i = 0; i < 60 * 60; i++) {
      ctx.currentTime += 1 / 60;
      audio.play('meow');
    }
    expect(gains.length - before).toBeGreaterThan(150);
    expect(loudest(gains.slice(before))).toBeLessThanOrEqual(0.8);
  });
});
