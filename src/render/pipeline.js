// Renderer, the toon look, light pools, signs, sky and ground.
import { Color, HalfFloatType, NearestFilter, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SIGNS } from '../content/signs.js';
import { createGround } from './ground.js';
import { mobileResolution } from './quality.js';
import { paintSign } from './signs.js';
import { createSky } from './sky.js';
import { MAX_LIGHTS, paletteFor, shared, toonFor } from './toon.js';

const _axis = new Vector3();

// The ink pass: lines wherever distance, facing or surface changes between neighbouring pixels.
// Deep indigo, never black; the sampling points wobble and re-seed 8 times a second, so lines boil.
const inkShader = {
  uniforms: { tColor: { value: null }, tInfo: { value: null }, uTexel: { value: new Vector2() }, uTime: shared.uTime },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tColor;
    uniform sampler2D tInfo;
    uniform vec2 uTexel;
    uniform float uTime;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    vec3 normalOf(vec4 info) { return vec3(info.xy, sqrt(max(1.0 - dot(info.xy, info.xy), 0.0))); }
    void main() {
      float seed = floor(uTime * 8.0);
      vec2 grid = vUv / uTexel / 26.0;
      vec2 wob = vec2(noise(grid + seed * 7.13), noise(grid + seed * 3.71 + 40.0)) - 0.5;
      vec2 uv = vUv + wob * 2.6 * uTexel;
      vec2 o = uTexel * 1.25;
      vec4 c = texture2D(tInfo, uv);
      vec4 l = texture2D(tInfo, uv - vec2(o.x, 0.0));
      vec4 r = texture2D(tInfo, uv + vec2(o.x, 0.0));
      vec4 d = texture2D(tInfo, uv - vec2(0.0, o.y));
      vec4 u = texture2D(tInfo, uv + vec2(0.0, o.y));

      // a flat surface seen at any angle has no second difference in distance
      float lap = abs(l.a + r.a + d.a + u.a - 4.0 * c.a) / max(min(c.a, 400.0), 0.2);
      float eDepth = smoothstep(0.012, 0.03, lap);
      vec3 n = normalOf(c);
      float bend = 1.0 - min(min(dot(n, normalOf(l)), dot(n, normalOf(r))), min(dot(n, normalOf(d)), dot(n, normalOf(u))));
      float eNormal = smoothstep(0.22, 0.45, bend);
      float eId = step(0.002, abs(l.b - c.b) + abs(r.b - c.b) + abs(d.b - c.b) + abs(u.b - c.b));

      // far away (the title planet) only silhouettes are drawn, or the town turns to scribble
      float fine = smoothstep(120.0, 40.0, c.a);
      float edge = max(eDepth, max(eNormal, eId) * fine);
      edge *= 0.55 + 0.45 * step(0.2, noise(grid * 1.7 + seed * 1.9)); // the pen runs dry here and there

      vec3 col = texture2D(tColor, vUv).rgb;
      col = mix(col, vec3(0.022, 0.020, 0.085), edge * 0.9);
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
  depthTest: false,
  depthWrite: false,
};

export function createRender(app) {
  const canvas = document.querySelector('#scene');
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const quality = app.mobile ? mobileResolution(navigator) : null;
  app.renderer = renderer;

  // Colour and "info" (normal, surface id, distance) are drawn in one pass into two textures.
  // shortcut: without float render targets there are no ink lines, the scene is drawn straight to the screen.
  const canInk = renderer.extensions.has('EXT_color_buffer_float') && !app.query.has('noink');
  const target = canInk ? new WebGLRenderTarget(4, 4, { count: 2, type: HalfFloatType, samples: app.mobile ? 0 : 4 }) : null;
  const ink = canInk ? new FullScreenQuad(new ShaderMaterial(inkShader)) : null;
  if (target) {
    target.textures[1].minFilter = target.textures[1].magFilter = NearestFilter;
    ink.material.uniforms.tColor.value = target.textures[0];
    ink.material.uniforms.tInfo.value = target.textures[1];
  }

  const lights = []; // { node, color, radius, intensity, flicker, world, gain, order }
  const focus = new Vector3(0, 0, 1);
  const focusUp = new Vector3(0, 0, 1);
  const moonSide = new Vector3(1, 0, 0); // the moon's lean, carried along as "up" changes
  let stepped = -1;

  const sky = createSky(app);
  const ground = createGround(app);

  const render = {
    renderer,
    sky,
    ground,
    lights,

    /**
     * Give a loaded asset the look: toon materials, its light pools, its painted signs.
     * paint and signs make this one copy its own (docs/CONTRACT.md section 8.2).
     */
    adopt(root, parts, { paint, signs } = {}) {
      root.traverse((node) => {
        if (!node.isMesh) return;
        const palette = node.geometry.userData.palette; // a merged mesh: one material that looks up each colour
        if (palette) node.material = paletteFor(palette.map((m) => toonFor(m, paint)));
        else node.material = Array.isArray(node.material) ? node.material.map((m) => toonFor(m, paint)) : toonFor(node.material, paint);
      });
      for (const light of parts.lights ?? []) {
        lights.push({ ...light, root, color: new Color(light.color), world: new Vector3(), gain: 1, order: 0, offUntil: 0 });
      }
      for (const [id, node] of Object.entries(parts.signs ?? {})) {
        const spec = signs?.[id] ?? SIGNS[id];
        if (spec) paintSign(node, spec, app.mobile && !spec.qr ? 128 : 256);
      }
    },

    /** A poked lamp: the lights of this asset stutter, go dark for a moment and come back. */
    blink(root, seconds = 2.2) {
      for (const light of lights) if (light.root === root) light.offUntil = app.time.elapsed + seconds;
    },

    /** Where the player is and which way is up there: aims the moonlight and picks the nearest lights. */
    setFocus(position, up) {
      focus.copy(position);
      _axis.crossVectors(focusUp, up);
      const s = _axis.length();
      if (s > 1e-9) moonSide.applyAxisAngle(_axis.divideScalar(s), Math.atan2(s, focusUp.dot(up)));
      focusUp.copy(up);
      moonSide.addScaledVector(up, -moonSide.dot(up)).normalize();
      shared.uMoonDir.value.copy(up).multiplyScalar(0.62).addScaledVector(moonSide, 0.78).normalize();
    },

    render() {
      if (quality?.update(app.time.dt)) render.resize();
      shared.uTime.value = app.time.elapsed;
      const tick = Math.floor(app.time.elapsed * 8);
      for (const light of lights) {
        light.world.setFromMatrixPosition(light.node.matrixWorld);
        light.order = light.world.distanceTo(focus) - light.radius;
        // a tired tube light: mostly on, sometimes dipping, re-rolled 8 times a second
        if (light.flicker && tick !== stepped) light.gain = Math.random() < 0.12 ? 0.35 : 1;
        if (light.offUntil) {
          const left = light.offUntil - app.time.elapsed;
          if (left <= 0) light.offUntil = 0;
          // stutter at both ends, dark in the middle
          if (tick !== stepped) light.gain = left <= 0 ? 1 : left > 1.7 || left < 0.4 ? (Math.random() < 0.5 ? 1 : 0.1) : 0.04;
        }
      }
      stepped = tick;
      lights.sort((a, b) => a.order - b.order);
      for (let i = 0; i < MAX_LIGHTS; i++) {
        const light = lights[i];
        if (light) {
          shared.uLightPos.value[i].set(light.world.x, light.world.y, light.world.z, light.radius);
          shared.uLightCol.value[i].set(light.color.r, light.color.g, light.color.b).multiplyScalar(light.intensity * light.gain * 0.9);
        } else shared.uLightPos.value[i].set(0, 0, 0, 0);
      }
      sky.update();
      renderer.setRenderTarget(target);
      renderer.render(app.scene, app.camera);
      if (target) {
        renderer.setRenderTarget(null);
        ink.render(renderer);
      }
    },

    resize() {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      renderer.setDrawingBufferSize(w, h, Math.min(window.devicePixelRatio, quality?.ratio(w, h) ?? 1.5));
      if (target) {
        const size = renderer.getDrawingBufferSize(new Vector2());
        target.setSize(size.x, size.y);
        ink.material.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
      }
      app.camera.aspect = w / h;
      app.camera.updateProjectionMatrix();
    },
  };

  window.addEventListener('resize', render.resize);
  render.resize();
  return render;
}
