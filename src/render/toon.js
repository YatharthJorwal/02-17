// The one surface shader: flat colour in two moonlit bands, plus hard-edged pools of light
// from the nearest light_ markers. No shadows, no textures (except painted signs).
import { Color, DoubleSide, ShaderMaterial, Vector3, Vector4 } from 'three';
import { mobile } from './quality.js';

export const MAX_LIGHTS = mobile ? 6 : 12;
export const MAX_DISCS = 16; // ground patches (render/ground.js)
export const MAX_PATHS = 40;
export const MAX_ROADS = 4; // great circles and ring roads (content/layout.js ROADS)
export const MAX_SLOTS = 32; // colours one merged mesh may carry (core/assets.js mergeColours)

/** Uniforms every toon material shares; render/pipeline.js writes them once a frame. */
export const shared = {
  uMoonDir: { value: new Vector3(0.3, 0.8, 0.5).normalize() },
  uLightPos: { value: Array.from({ length: MAX_LIGHTS }, () => new Vector4()) }, // xyz, radius
  uLightCol: { value: Array.from({ length: MAX_LIGHTS }, () => new Vector3()) },
  uTime: { value: 0 },
};

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;
  #ifdef PALETTE
    // one mesh, many colours: each triangle carries the slot of its colour
    attribute float aSlot;
    uniform vec4 uPalette[${MAX_SLOTS}]; // colour, surface id
    uniform vec3 uGlowPal[${MAX_SLOTS}];
    flat varying vec4 vPaint;
    flat varying vec3 vGlow;
  #endif
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal); // every object has scale 1
    vUv = uv;
    #ifdef PALETTE
      int slot = int(aSlot + 0.5);
      vPaint = uPalette[slot];
      vGlow = uGlowPal[slot];
    #endif
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  layout(location = 1) out highp vec4 gInfo; // view normal xy, surface id, distance: the ink lines are found from these
  uniform float uId;
  uniform vec3 uColor;
  uniform vec3 uEmissive;
  uniform float uOpacity;
  uniform float uFade;
  uniform vec3 uMoonDir;
  uniform vec4 uLightPos[${MAX_LIGHTS}];
  uniform vec3 uLightCol[${MAX_LIGHTS}];
  uniform float uTime;
  #ifdef USE_SIGN
    uniform sampler2D uMap;
  #endif
  #ifdef GROUND
    uniform vec4 uRoads[${MAX_ROADS}]; // plane normal, half width (m); an empty slot has a negative width
    uniform vec4 uRoadInfo[${MAX_ROADS}]; // metres off the great circle (a ring road), ground kind (0: asphalt)
    uniform float uRadius;
    uniform vec4 uDiscs[${MAX_DISCS}]; // centre direction, radius (m)
    uniform vec4 uDiscInfo[${MAX_DISCS}]; // kind, ring path radius, ring path half width
    uniform vec4 uPathA[${MAX_PATHS}]; // one end (world), half width
    uniform vec4 uPathB[${MAX_PATHS}]; // other end (world), kind
  #endif
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;
  #ifdef PALETTE
    flat varying vec4 vPaint;
    flat varying vec3 vGlow;
  #endif
  #ifdef GROUND
    // A ring lane's length round the planet (0 elsewhere). Its x runs -ring/2..ring/2 and wraps: every repeat along x
    // is fitted to a whole number per lap and every cell index is taken modulo that number, so the lap has no seam.
    float ring = 0.0;
    float laps(float size) { return max(1.0, floor(ring / size + 0.5)); }
    float fit(float size) { return ring > 0.0 ? ring / laps(size) : size; }
    float wrap(float cell, float size) { return ring > 0.0 ? mod(cell, laps(size)) : cell; }
    // flagstones laid in courses along x: the slab's own random number, and metres to its nearest joint
    vec2 slabs(vec2 p, vec2 size, float uneven) {
      float row = floor(p.y / size.y);
      float r = hash(vec3(row, 1.7, 9.2));
      float len = fit(size.x * (1.0 + (r - 0.5) * uneven)); // an old course is cut to any length and starts anywhere
      float x = p.x / len + 0.5 * row + r * 9.0 * uneven;
      vec2 f = vec2(fract(x) * len, p.y - row * size.y);
      return vec2(hash(vec3(wrap(floor(x), len), row, 4.1)), min(min(f.x, len - f.x), min(f.y, size.y - f.y)));
    }
    // what a patch is floored with: 1 grass, 2 sand, 3 paving, 4 a trodden path,
    // 5 gali (an old lane), 6 dirt (a plot being built on), 7 lawn, 8 terrace stone.
    // q: metres along and across the patch, and metres in from a path's right-hand edge
    vec3 patchColor(float kind, vec3 q, float rough) {
      float fine = noise(vWorld * 2.4);
      float fleck = step(0.8, noise(vWorld * 7.0));
      float close = step(distance(vWorld, cameraPosition), uRadius * 2.2); // thin lines would shimmer on the title planet, 2.75 radii off
      // one return: the HLSL that Windows browsers compile this to warns about early ones
      vec3 grass = mix(vec3(0.062, 0.135, 0.066), vec3(0.092, 0.178, 0.074), step(0.5, fine)) * (1.0 - 0.25 * fleck);
      vec3 sand = mix(vec3(0.270, 0.225, 0.150), vec3(0.232, 0.190, 0.130), step(0.6, fine));
      vec3 paving = mix(vec3(0.185, 0.180, 0.198), vec3(0.150, 0.148, 0.170), step(0.55, noise(vWorld * 1.3)));
      vec3 path = mix(vec3(0.235, 0.200, 0.160), vec3(0.200, 0.170, 0.140), step(0.55, fine));
      // gali: mismatched slabs a notch darker than paving, cracked, patched in darker squares, a drain down one side.
      // No slab is higher than the next: the two tones and the wavering joints make it read as uneven.
      vec2 old = slabs(q.xy + rough * 0.4, vec2(1.15, 0.8), 0.7);
      vec3 gali = mix(vec3(0.150, 0.143, 0.160), vec3(0.126, 0.121, 0.140), step(0.5, old.x));
      gali = mix(gali, vec3(0.062, 0.060, 0.076), step(old.y, 0.028) * close);
      vec2 g = q.xy / vec2(fit(2.1), 2.1);
      vec3 gi = vec3(wrap(floor(g.x), 2.1), floor(g.y), 5.0);
      vec2 off = abs(fract(g) - 0.3 - 0.4 * vec2(hash(gi + 6.0), hash(gi + 12.0))) * 2.1;
      gali = mix(gali, vec3(0.098, 0.094, 0.112), step(0.7, hash(gi)) * step(max(off.x, off.y) + rough * 0.4, 0.42));
      // the drain: a dark line, with a slab laid across it every few steps
      gali = mix(gali, vec3(0.040, 0.040, 0.052), step(abs(q.z - 0.34) + rough * 0.2, 0.07) * step(0.2, fract(q.x / fit(2.6))));
      // dirt: dug earth, tyres dragged along it and feet all over it
      vec3 dirt = mix(vec3(0.215, 0.165, 0.115), vec3(0.182, 0.138, 0.100), step(0.5, fine));
      dirt = mix(dirt, vec3(0.120, 0.094, 0.074), max(step(0.66, noise(vec3(q.x * 0.45, q.y * 5.0, 3.0))), step(0.82, noise(vWorld * 5.5))));
      // lawn: clipped short and brighter than a park, in the stripes the mower left
      vec3 lawn = mix(vec3(0.084, 0.196, 0.080), vec3(0.108, 0.240, 0.094), step(0.5, fract((q.x + rough * 0.3) / 1.8))) * (1.0 - 0.12 * fleck);
      // stone: a pale warm terrace of big sawn slabs, laid square
      vec2 sawn = slabs(q.xy, vec2(1.6, 1.1), 0.0);
      vec3 stone = mix(vec3(0.330, 0.300, 0.250), vec3(0.300, 0.274, 0.232), step(0.6, sawn.x));
      stone = mix(stone, vec3(0.190, 0.172, 0.150), step(sawn.y, 0.02) * close);
      return kind < 1.5 ? grass : kind < 2.5 ? sand : kind < 3.5 ? paving : kind < 4.5 ? path
           : kind < 5.5 ? gali : kind < 6.5 ? dirt : kind < 7.5 ? lawn : stone;
    }
  #endif

  void main() {
    // a wall that is going away is rubbed out in pencil strokes (world/buildings.js drives uFade)
    if (uFade < 0.999 && fract((gl_FragCoord.x + gl_FragCoord.y) / 13.0 + (noise(vWorld * 3.0) - 0.5) * 0.5) > uFade) discard;
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 base = uColor;
    vec3 glow = uEmissive;
    float id = uId;
    #ifdef PALETTE
      base = vPaint.rgb;
      glow = vGlow;
      id = vPaint.a;
    #endif

    #ifdef USE_SIGN
      base = texture2D(uMap, vUv).rgb;
    #endif

    #ifdef GROUND
      n = normalize(vWorld);
      // packed earth in blotches, then the roads: asphalt with a worn pavement edge
      float blot = noise(vWorld * 0.35) * 0.6 + noise(vWorld * 1.7) * 0.4;
      base = mix(vec3(0.150, 0.130, 0.140), vec3(0.190, 0.165, 0.160), step(0.5, blot));
      base = mix(base, vec3(0.115, 0.105, 0.125), step(0.72, blot));
      float rough = (noise(vWorld * 2.3) - 0.5) * 0.3; // edges drawn by hand
      // The loops only find the patch that lies on top here; it is painted once, after them.
      float kind = 0.0;
      vec3 pa = vec3(0.0); // its disc's centre, or one end of its path
      vec3 pb = vec3(0.0); // a path's run from that end; nothing for a disc
      float wide = 0.0; // a path's half width
      for (int i = 0; i < ${MAX_DISCS}; i++) {
        if (uDiscInfo[i].x < 0.5) break; // the slots fill from the front (render/ground.js)
        float d = distance(n, uDiscs[i].xyz) * uRadius + rough;
        if (d < uDiscs[i].w) {
          kind = uDiscInfo[i].x;
          pa = uDiscs[i].xyz;
        }
        if (uDiscInfo[i].y > 0.0 && abs(d - uDiscInfo[i].y) < uDiscInfo[i].z) kind = 4.0;
      }
      vec3 here = n * uRadius;
      for (int i = 0; i < ${MAX_PATHS}; i++) {
        if (uPathB[i].w < 0.5) break;
        vec3 ab = uPathB[i].xyz - uPathA[i].xyz;
        float t = clamp(dot(here - uPathA[i].xyz, ab) / dot(ab, ab), 0.0, 1.0);
        // the straight line cuts under the ground: lift its nearest point back onto the planet
        if (distance(here, normalize(uPathA[i].xyz + ab * t) * uRadius) + rough < uPathA[i].w) {
          kind = uPathB[i].w;
          pa = uPathA[i].xyz;
          pb = ab;
          wide = uPathA[i].w;
        }
      }
      // ring roads that are lanes, not asphalt: a circle of latitude round the road's normal
      for (int i = 0; i < ${MAX_ROADS}; i++) {
        if (uRoadInfo[i].y < 0.5 || uRoads[i].w < 0.0) continue;
        float off = asin(clamp(dot(n, uRoads[i].xyz), -1.0, 1.0)) * uRadius - uRoadInfo[i].x; // metres off its middle
        if (abs(off) + rough < uRoads[i].w) {
          vec3 e1 = normalize(cross(uRoads[i].xyz, abs(uRoads[i].y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
          float along = atan(dot(n, cross(uRoads[i].xyz, e1)), dot(n, e1)) * uRadius * cos(uRoadInfo[i].x / uRadius);
          kind = -uRoadInfo[i].y; // painted below, with its own q
          ring = 6.2831853 * uRadius * cos(uRoadInfo[i].x / uRadius);
          pa = vec3(along, off, uRoads[i].w - off);
        }
      }
      if (kind < -0.5) {
        base = patchColor(-kind, pa, rough); // q: metres round the ring, across it, and in from its edge
      } else if (kind > 0.5) {
        // metres along and across that patch, so its slabs and stripes lie square to it
        vec3 q = vec3(0.0, 0.0, 1e3);
        if (dot(pb, pb) > 0.0) {
          float across = dot(here, normalize(cross(pb, pa))); // + is on the right, walking from -> to
          q = vec3(dot(here - pa, normalize(pb)), across, wide - across);
        } else {
          vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), pa) + vec3(1e-4, 0.0, 0.0)); // the nudge keeps a disc on a pole whole
          q.xy = vec2(dot(here, east), dot(here, cross(pa, east)));
        }
        base = patchColor(kind, q, rough);
      }
      float road = 1e5;
      for (int i = 0; i < ${MAX_ROADS}; i++) {
        if (uRoadInfo[i].y > 0.5 || uRoads[i].w < 0.0) continue;
        float d = abs(asin(clamp(dot(n, uRoads[i].xyz), -1.0, 1.0)) * uRadius - uRoadInfo[i].x) - uRoads[i].w;
        road = min(road, d);
      }
      float edge = road + (noise(vWorld * 2.3) - 0.5) * 0.18; // a hand-drawn kerb line
      base = mix(base, vec3(0.205, 0.210, 0.235), step(edge, 0.9));
      base = mix(base, vec3(0.043, 0.044, 0.055), step(edge, 0.0));
      base = mix(base, vec3(0.060, 0.061, 0.075), step(edge, 0.0) * step(0.62, noise(vWorld * 0.9)));
    #endif

    // moonlight: shadow side, lit side, and a small bright band facing the moon
    float ndl = dot(n, uMoonDir);
    float band = smoothstep(-0.02, 0.02, ndl) * 0.6 + smoothstep(0.62, 0.66, ndl) * 0.4;
    vec3 col = base * mix(vec3(0.20, 0.23, 0.50), vec3(0.50, 0.58, 0.95), band);

    // pencil hatching in the shade, drawn in screen space
    float hatch = step(0.78, fract((gl_FragCoord.x + gl_FragCoord.y) * 0.11)) * (1.0 - smoothstep(-0.02, 0.02, ndl));
    col *= 1.0 - 0.16 * hatch;

    // pools of light: two flat bands each, with a hand-drawn edge
    float wobble = (noise(vWorld * 2.6) - 0.5) * 0.09;
    vec3 lit = vec3(0.0);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      vec3 toLight = uLightPos[i].xyz - vWorld;
      float dist = length(toLight);
      float a = 1.0 - dist / max(uLightPos[i].w, 0.001) + wobble;
      float facing = step(-0.2, dot(n, toLight / max(dist, 0.001)));
      float pool = (step(0.0, a) * 0.22 + step(0.45, a) * 0.5) * facing;
      lit = max(lit, uLightCol[i] * pool) + uLightCol[i] * pool * 0.25;
    }
    col += base * lit;

    #ifdef USE_GLOW
      col = base; // a lit sign shows its paint as it is
    #endif
    col += glow;

    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
    #ifdef SEE_THROUGH
      // Glass. Blending applies SRC_ALPHA of *this* target (no clamp on half floats) to every buffer:
      // alpha 0 leaves the info of what is behind the glass untouched, so its ink is drawn through it.
      gInfo = vec4(0.0);
    #else
      gInfo = vec4((mat3(viewMatrix) * n).xy, id, distance(vWorld, cameraPosition));
    #endif
  }
`;

/**
 * @param {{ color?: Color, emissive?: Color, opacity?: number, side?: number, map?: import('three').Texture,
 *           glow?: boolean, ground?: object, name?: string }} options
 */
export function toonMaterial({ color = new Color(1, 1, 1), emissive = new Color(0, 0, 0), opacity = 1, side, map, glow, ground, name = '' } = {}) {
  const defines = {};
  const uniforms = {
    ...shared,
    uColor: { value: color },
    uEmissive: { value: emissive },
    uOpacity: { value: opacity },
    uFade: { value: 1 },
    uId: { value: nextId() },
  };
  if (map) {
    defines.USE_SIGN = '';
    uniforms.uMap = { value: map };
  }
  if (glow) defines.USE_GLOW = '';
  if (opacity < 1) defines.SEE_THROUGH = '';
  if (ground) {
    defines.GROUND = '';
    Object.assign(uniforms, ground);
  }
  return new ShaderMaterial({
    name,
    defines,
    uniforms,
    vertexShader,
    fragmentShader,
    side: side ?? DoubleSide,
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
  });
}

// Every material is its own surface for the ink lines.
let ids = 0;
const nextId = () => (++ids * 0.137) % 1;

const cache = new Map();

/**
 * The toon twin of a material from a GLB. Keyed on its name: the palette key (docs/CONTRACT.md section 3).
 * paint: { <material name>: '#rrggbb' } gives one placement its own colours (section 8.2).
 */
export function toonFor(source, paint) {
  if (source.isShaderMaterial) return source;
  const hex = paint?.[source.name];
  const key = `${source.name}|${source.opacity}|${source.side}|${hex ?? ''}`;
  if (!cache.has(key)) {
    const emissive = source.emissive ? source.emissive.clone().multiplyScalar(Math.min(source.emissiveIntensity ?? 1, 1.6)) : new Color(0, 0, 0);
    // a repainted glowing thing keeps glowing, in its new colour
    if (hex && emissive.r + emissive.g + emissive.b > 0) emissive.set(hex).multiplyScalar(Math.min(source.emissiveIntensity ?? 1, 1.6));
    const color = hex ? new Color(hex) : source.color?.clone();
    cache.set(key, toonMaterial({ name: source.name, color, emissive, opacity: source.opacity ?? 1, side: source.side }));
  }
  return cache.get(key);
}

const palettes = new Map();

/**
 * One material for a merged mesh (core/assets.js mergeColours): slot i is drawn like twins[i].
 * Keyed on the twins, so two buildings painted alike share it and a repainted one gets its own.
 */
export function paletteFor(twins) {
  const key = twins.map((twin) => twin.uuid).join();
  if (!palettes.has(key)) {
    const paint = Array.from({ length: MAX_SLOTS }, () => new Vector4());
    const glow = Array.from({ length: MAX_SLOTS }, () => new Vector3());
    twins.forEach((twin, i) => {
      const { uColor, uEmissive, uId } = twin.uniforms;
      paint[i].set(uColor.value.r, uColor.value.g, uColor.value.b, uId.value);
      glow[i].set(uEmissive.value.r, uEmissive.value.g, uEmissive.value.b);
    });
    const material = toonMaterial({ name: 'palette', side: twins[0].side });
    material.defines.PALETTE = '';
    material.uniforms.uPalette = { value: paint };
    material.uniforms.uGlowPal = { value: glow };
    palettes.set(key, material);
  }
  return palettes.get(key);
}

/** The same material with a fade of its own, for one mesh of a wall that can be rubbed out. */
export function fadeVariant(material) {
  const twin = material.clone();
  twin.uniforms = { ...material.uniforms, uFade: { value: 1 } }; // everything else stays shared (lights, paint, a live sign)
  twin.userData.fades = true;
  return twin;
}
