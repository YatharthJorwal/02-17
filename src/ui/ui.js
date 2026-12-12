// The HTML interface over the canvas. The time is four enamel number plates: they count up
// while loading, sit over the planet on the title, and move to the corner to become the way back.
import '../styles/ui.css';
import { Vector3 } from 'three';
import { bindStick } from './touch.js';

const TARGET = 137; // 02:17, in minutes
const _v = new Vector3();
const _head = new Vector3();

const HTML = /* html */ `
  <svg class="defs" aria-hidden="true">
    <filter id="rough" x="-5%" y="-10%" width="110%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" />
      <feDisplacementMap in="SourceGraphic" scale="5" />
    </filter>
  </svg>
  <div class="veil"></div>
  <div class="grain" aria-hidden="true"></div>
  <button class="clock" data-at="centre" aria-label="Back to the title" disabled>
    <span class="tile" style="--i:0;--spin:-14"><b>0</b></span>
    <span class="tile" style="--i:1;--spin:9"><b>0</b></span>
    <span class="tile tile--colon" style="--i:2;--spin:0"></span>
    <span class="tile" style="--i:3;--spin:-8"><b>0</b></span>
    <span class="tile" style="--i:4;--spin:16"><b>0</b></span>
  </button>
  <div class="actions">
    <button class="begin">Begin</button>
    <button class="startover" hidden>Start over</button>
  </div>
  <button class="sound" aria-label="Sound" aria-pressed="false">
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 13.2 9.6 13 15.4 7.6 15 24.6 9.4 19.4 5.2 19.2Z" fill="currentColor" />
      <g class="waves"><path d="M20 12.4c1.9 2.2 1.9 5.2.2 7.4" /><path d="M23.6 8.8c3.9 4.2 3.8 10.4.3 14.6" /></g>
      <g class="mute"><path d="M20.4 12.6 27 19.6" /><path d="M27.2 12.4 20.6 19.8" /></g>
    </svg>
  </button>
  <button class="keys" aria-label="Show the controls" aria-pressed="false">
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4.4 9.6 27.8 9.2 28 22.6 4.2 23Z" /><path d="M9 14h.1M13.6 14h.1M18.2 14h.1M22.8 14h.1M10 18.6h12" />
    </svg>
  </button>
  <button class="meow" aria-label="Meow"><span>meow</span></button>
  <div class="stick" role="group" aria-label="Move. Push to the edge to run."><i></i></div>
  <button class="jump" aria-label="Jump">
    <svg viewBox="0 0 32 26" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">
      <path d="M7 13 16 4 25 13M16 5V21M6 23H3M26 23H29"/>
    </svg>
    jump
  </button>
  <div class="hints">
    <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk</span>
    <span><kbd>Shift</kbd> run</span>
    <span><kbd>Space</kbd> jump</span>
    <span><kbd>E</kbd> poke</span>
    <span><kbd>M</kbd> meow</span>
  </div>
  <div class="speeches"></div>
  <div class="pin" aria-hidden="true"><i></i><i></i><b></b></div>
  <div class="label"><button class="label__in" disabled><span></span><kbd>E</kbd></button></div>
  <div class="bubble"><i></i><i></i><div class="bubble__in"><span></span></div></div>
  <div class="card" role="dialog" aria-modal="false" aria-labelledby="card-title">
    <button class="card__close" aria-label="Close">&times;</button>
    <p class="card__kicker"></p>
    <h2 id="card-title"></h2>
    <div class="card__body"></div>
    <div class="card__links"></div>
    <p class="card__hint">Esc to close</p>
  </div>
`;

export function createUI(app) {
  const root = document.querySelector('#ui');
  root.innerHTML = HTML;
  root.dataset.state = 'loading';
  const $ = (selector) => root.querySelector(selector);
  const clock = $('.clock');
  const digits = [...clock.querySelectorAll('b')];
  const label = $('.label');
  const prompt = $('.label__in');
  const bubble = $('.bubble');
  const bubbleText = $('.bubble__in span');
  const card = $('.card');
  const hints = $('.hints');
  const pinEl = $('.pin');
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  root.classList.toggle('touch', app.mobile);
  const resetStick = bindStick($('.stick'), app.input);
  // Also support a touch on a hybrid device with a mouse as the primary pointer.
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') root.classList.add('touch');
  }, true);
  app.events.on('flow:state', (state) => {
    root.classList.toggle('playing', state === 'play');
    if (state !== 'play') resetStick();
  });
  $('.jump').addEventListener('pointerdown', () => app.input.tap('jump'));
  $('.jump').addEventListener('click', (e) => {
    if (!e.detail) app.input.tap('jump');
  });
  prompt.addEventListener('click', () => app.input.tap('interact'));

  // ---- the time ----
  function setClock(minutes) {
    const m = Math.round(minutes);
    const text = `0${Math.floor(m / 60)}${String(m % 60).padStart(2, '0')}`;
    digits.forEach((el, i) => {
      if (el.textContent === text[i]) return;
      el.textContent = text[i];
      el.parentElement.classList.remove('flip');
      void el.parentElement.offsetWidth;
      el.parentElement.classList.add('flip');
    });
  }

  let goal = 0;
  let shown = 0;
  let loadingDone = null;
  let lastTick = performance.now();
  function tickLoading(now) {
    const dt = Math.min((now - lastTick) / 1000, 0.1);
    lastTick = now;
    // Never slower than a minute every 25 ms, so a cached load still counts up.
    shown = Math.min(goal, shown + Math.max(40, (goal - shown) * 4) * dt);
    setClock(shown);
    if (shown >= TARGET) loadingDone?.();
    else requestAnimationFrame(tickLoading);
  }
  requestAnimationFrame(tickLoading);

  function moveClock(at) {
    clock.dataset.at = at;
    clock.classList.remove('toss');
    void clock.offsetWidth;
    clock.classList.add('toss');
  }

  // ---- anchored things ----
  let labelAnchor = null;
  let labelMargin = 0;
  let bubbleAnchor = null;
  let pinAnchor = null;
  let pinDone = null;
  function unpin() {
    pinEl.classList.remove('on');
    pinAnchor = null;
    pinDone?.();
    pinDone = null;
  }
  // park: when the anchor is out of view (the cat looking out of the window), sit at the bottom of the screen instead
  function pin(el, anchor, park = false) {
    _v.copy(anchor()).project(app.camera);
    if (park && (_v.z >= 1 || Math.abs(_v.x) > 0.9 || Math.abs(_v.y) > 0.9)) _v.set(0, -0.62, 0);
    const w = window.innerWidth;
    const h = window.innerHeight;
    let x = (_v.x * 0.5 + 0.5) * w;
    let y = (-_v.y * 0.5 + 0.5) * h;
    if (el === bubble && root.classList.contains('touch')) {
      // Reserve the full line width while typing so the bubble stays still near an edge.
      const margin = Math.min(165, w * 0.38) + 21;
      x = Math.max(margin, Math.min(w - margin, x));
      y = Math.max(150, Math.min(h - 8, y));
    }
    if (el === label && root.classList.contains('touch')) {
      // A reachable, stationary target even when the cat faces away from the object.
      el.style.transform = '';
      el.style.visibility = 'visible';
      return;
    }
    if (el === label && _v.z < 1 && Math.abs(_v.x) <= 1.1 && Math.abs(_v.y) <= 1.1) {
      x = Math.max(labelMargin, Math.min(w - labelMargin, x));
      y = Math.max(80, Math.min(h - 8, y));
      if (saying) {
        // A carried item and a thought both follow the head. Put the prompt under the paws.
        const head = _head.copy(bubbleAnchor()).project(app.camera);
        const hx = (1 + head.x) * w / 2;
        const hy = (1 - head.y) * h / 2;
        if (Math.abs(x - hx) < 185 + labelMargin && y > hy - 155 && y < hy + 30) {
          y = hy + 170 < h - 64 ? hy + 170 : Math.max(80, hy - 165);
        }
      }
    }
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    el.style.visibility = _v.z < 1 ? 'visible' : 'hidden';
  }

  // ---- what people say: small speech bubbles, one per speaker ----
  const speeches = new Map(); // id -> { el, anchor, until }
  const placed = [];
  function pinSpeech(s) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    _v.copy(s.anchor()).project(app.camera);
    // The anchor sits above the head and may be just beyond the top edge at the counter.
    if (_v.z >= 1 || _v.z < -1 || Math.abs(_v.x) > 1.12 || _v.y < -1 || _v.y > 1.6) {
      s.el.style.visibility = 'hidden';
      return;
    }
    if (s.viewport !== w) {
      s.viewport = w;
      s.half = s.el.firstChild.offsetWidth / 2;
      s.height = s.el.firstChild.offsetHeight;
    }
    const margin = s.half + 12;
    const x = Math.max(margin, Math.min(w - margin, (_v.x + 1) * w / 2));
    // Leave room for the clock and audio controls when the bubble reaches a corner.
    const top = x - s.half < 85 || x + s.half > w - 68 ? 54 : 12;
    let y = Math.max(top, (1 - _v.y) * h / 2 - s.height - 16);
    // Earlier speakers keep their spot. Put a second reply just below if both would overlap.
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      if (Math.abs(p.x - x) >= p.half + s.half + 10 || y >= p.bottom + 12 || y + s.height + 12 <= p.top) continue;
      y = p.bottom + 12;
      i = -1;
    }
    s.el.style.visibility = y + s.height > h - 8 ? 'hidden' : 'visible';
    s.x = x;
    s.top = y;
    s.bottom = y + s.height;
    placed.push(s);
    s.el.style.transform = `translate(${x.toFixed(1)}px, ${(s.bottom + 16).toFixed(1)}px)`;
  }

  function speech(id, { text, anchor, seconds = 2.8 }) {
    let s = speeches.get(id);
    if (!s) {
      s = { el: Object.assign(document.createElement('div'), { className: 'speech' }) };
      s.el.append(document.createElement('span'));
      $('.speeches').append(s.el);
      speeches.set(id, s);
    }
    s.el.firstChild.textContent = text;
    s.anchor = anchor;
    s.until = app.time.elapsed + seconds;
    s.viewport = 0;
    s.el.classList.add('on');
  }

  // ---- thought bubble ----
  let saying = null; // { lines, index, t, typed, done, anchor, onLine }
  function endSaying() {
    const s = saying;
    saying = null;
    bubble.classList.remove('on');
    s?.done();
  }

  // ---- card ----
  let cardDone = null;
  let cardReturnFocus = null;
  function closeCard() {
    if (!cardDone) return;
    card.classList.remove('on');
    root.classList.remove('reading');
    cardReturnFocus?.focus?.();
    const done = cardDone;
    cardDone = null;
    done();
  }
  $('.card__close').addEventListener('click', closeCard);
  window.addEventListener('keydown', (e) => {
    if (!cardDone || e.repeat) return;
    if (e.code === 'Escape' || (e.code === 'KeyE' && !e.target.closest?.('a'))) {
      e.preventDefault();
      closeCard();
    }
  });

  // ---- buttons ----
  $('.begin').addEventListener('click', () => app.events.emit('ui:begin'));
  $('.startover').addEventListener('click', () => app.events.emit('ui:startover'));
  clock.addEventListener('click', () => app.events.emit('ui:back'));
  $('.sound').addEventListener('click', (e) => {
    const muted = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(muted));
    app.events.emit('ui:sound', muted);
  });
  $('.meow').addEventListener('click', () => app.events.emit('ui:meow'));
  $('.keys').addEventListener('click', (e) => {
    clearTimeout(ui.hud.timer);
    const on = !hints.classList.contains('on');
    hints.classList.toggle('on', on);
    e.currentTarget.setAttribute('aria-pressed', String(on));
  });
  root.addEventListener('pointerdown', (e) => e.target.closest('button, a, .card') && e.stopPropagation());
  // After a mouse click, Space should jump again. Keep keyboard focus for Tab users.
  root.addEventListener('click', (e) => {
    if (e.detail > 0) e.target.closest('button')?.blur();
  });

  const ui = {
    root,

    loading: {
      /** @param {number} p 0..1 */
      set(p) {
        goal = Math.max(goal, p * TARGET);
      },
      /** Resolves once the clock has counted up to 02:17 (or after 5 s in a hidden tab, where nothing animates). */
      finish() {
        goal = TARGET;
        return Promise.race([new Promise((resolve) => (loadingDone = resolve)), wait(5000)]).then(() => {
          shown = TARGET;
          setClock(TARGET);
          return wait(350);
        });
      },
    },

    title: {
      show({ canContinue = false } = {}) {
        root.dataset.state = 'title';
        $('.startover').hidden = !canContinue;
        clock.disabled = true;
        if (clock.dataset.at !== 'centre') moveClock('centre');
      },
      /** The plates leave for the corner. Resolves when they have landed. */
      hide() {
        root.dataset.state = 'intro';
        moveClock('corner');
        document.activeElement?.blur?.();
        return wait(1250);
      },
    },

    hud: {
      show() {
        root.dataset.state = 'play';
        clock.disabled = false;
        hints.classList.add('on');
        $('.keys').setAttribute('aria-pressed', 'true');
        clearTimeout(ui.hud.timer);
        // the controls show themselves once, then wait behind their button
        ui.hud.timer = setTimeout(() => {
          hints.classList.remove('on');
          $('.keys').setAttribute('aria-pressed', 'false');
        }, 12000);
      },
      hide() {
        clock.disabled = true;
        hints.classList.remove('on');
      },
    },

    label: {
      /** @param {{ text: string, key?: string, anchor: () => Vector3 }} options */
      show({ text, key = 'E', anchor }) {
        prompt.disabled = false;
        label.querySelector('span').textContent = text;
        label.querySelector('kbd').textContent = key;
        labelAnchor = anchor;
        labelMargin = label.firstElementChild.offsetWidth / 2 + 12;
        pin(label, anchor);
        label.classList.add('on');
      },
      hide() {
        prompt.disabled = true;
        label.classList.remove('on');
        labelAnchor = null;
      },
    },

    bubble: {
      /**
       * The cat thinks. Lines type themselves out; any key or click moves on.
       * @param {string[]} lines
       * @param {{ anchor: () => Vector3, onLine?: (index: number) => void }} options
       * @returns {Promise<void>} when the last line has been dismissed (or clear() was called)
       */
      say(lines, { anchor, onLine }) {
        endSaying();
        bubbleAnchor = anchor;
        return new Promise((done) => {
          saying = { lines, index: 0, t: 0, typed: -1, done, onLine };
          onLine?.(0);
          bubble.classList.add('on');
        });
      },
      clear: endSaying,
      get active() {
        return !!saying;
      },
    },

    card: {
      /** @returns {Promise<void>} when it is closed */
      open({ kicker = '', title, body = [], links = [] }) {
        closeCard();
        resetStick();
        root.classList.add('reading');
        $('.card__kicker').textContent = kicker;
        $('#card-title').textContent = title;
        $('.card__body').replaceChildren(...body.map((text) => Object.assign(document.createElement('p'), { textContent: text })));
        $('.card__links').replaceChildren(
          ...links.map((link) => Object.assign(document.createElement('a'), { href: link.url, target: '_blank', rel: 'noopener', textContent: link.label })),
        );
        cardReturnFocus = document.activeElement;
        card.scrollTop = 0;
        card.classList.add('on');
        ($('.card__links a') ?? $('.card__close')).focus({ preventScroll: true });
        app.events.emit('ui:card', true);
        return new Promise((resolve) => (cardDone = resolve));
      },
      close: closeCard,
      get isOpen() {
        return !!cardDone;
      },
    },

    /**
     * A ring pulses on a spot in the world for a beat (Begin: where the cat is).
     * @returns {Promise<void>} after `seconds`, or at once when unpin() is called
     */
    pin({ anchor, seconds = 0.9 }) {
      unpin();
      pinAnchor = anchor;
      pin(pinEl, anchor);
      pinEl.classList.add('on');
      return new Promise((resolve) => {
        const timer = setTimeout(unpin, seconds * 1000);
        pinDone = () => (clearTimeout(timer), resolve());
      });
    },
    unpin,

    /** A person says something: a small bubble over their head. The same id replaces its last line. */
    speech,
    clearSpeech() {
      for (const s of speeches.values()) {
        s.until = 0;
        s.el.classList.remove('on');
      }
    },

    /** Once a frame, after the camera has moved. */
    update() {
      if (labelAnchor) pin(label, labelAnchor);
      if (pinAnchor) pin(pinEl, pinAnchor);
      placed.length = 0;
      for (const s of speeches.values()) {
        if (!s.until) continue;
        if (app.time.elapsed > s.until) {
          s.until = 0;
          s.el.classList.remove('on');
        } else pinSpeech(s);
      }
      if (!saying) return;
      pin(bubble, bubbleAnchor, true);
      const s = saying;
      const line = s.lines[s.index];
      s.t += app.time.dt;
      const typed = Math.min(Math.floor(s.t * 38), line.length);
      if (typed !== s.typed) {
        s.typed = typed;
        const last = s.index === s.lines.length - 1;
        bubbleText.textContent = line.slice(0, typed);
        if (typed === line.length && !last) bubbleText.insertAdjacentHTML('beforeend', '<b class="bubble__more">&#9662;</b>');
        if (typed && typed < line.length && typed % 3 === 0) app.events.emit('ui:type');
      }
      const full = line.length / 38;
      const skip = app.input.any && s.t > 0.25;
      if (skip && s.t < full) s.t = full; // first press finishes the line
      else if ((skip && s.t > full + 0.15) || s.t > full + 2.6 + line.length * 0.05) {
        if (s.index < s.lines.length - 1) {
          s.index++;
          s.t = 0;
          s.typed = -1;
          s.onLine?.(s.index);
        } else endSaying();
      }
    },
  };
  return ui;
}
