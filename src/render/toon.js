// The one surface shader: flat colour in two moonlit bands, plus hard-edged pools of light
// from the nearest light_ markers. No shadows, no textures (except painted signs).
import { Color, DoubleSide, ShaderMaterial, Vector3, Vector4 } from 'three';

export const MAX_LIGHTS = 12;
export const MAX_DISCS = 10; // ground patches (render/ground.js)
export const MAX_PATHS = 12;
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
    uniform vec4 uRoads[2]; // plane normal, half width (m)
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
    // what a park or the market is floored with: 1 grass, 2 sand, 3 paving, 4 a trodden path
    vec3 patchColor(float kind) {
      float fine = noise(vWorld * 2.4);
      // one return: the HLSL that Windows browsers compile this to warns about early ones
      vec3 grass = mix(vec3(0.062, 0.135, 0.066), vec3(0.092, 0.178, 0.074), step(0.5, fine)) * (1.0 - 0.25 * step(0.8, noise(vWorld * 7.0)));
      vec3 sand = mix(vec3(0.270, 0.225, 0.150), vec3(0.232, 0.190, 0.130), step(0.6, fine));
      vec3 paving = mix(vec3(0.185, 0.180, 0.198), vec3(0.150, 0.148, 0.170), step(0.55, noise(vWorld * 1.3)));
      vec3 path = mix(vec3(0.235, 0.200, 0.160), vec3(0.200, 0.170, 0.140), step(0.55, fine));
      return kind < 1.5 ? grass : kind < 2.5 ? sand : kind < 3.5 ? paving : path;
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
      for (int i = 0; i < ${MAX_DISCS}; i++) {
        if (uDiscInfo[i].x < 0.5) continue;
        float d = distance(n, uDiscs[i].xyz) * uRadius + rough;
        if (d < uDiscs[i].w) base = patchColor(uDiscInfo[i].x);
        if (uDiscInfo[i].y > 0.0 && abs(d - uDiscInfo[i].y) < uDiscInfo[i].z) base = patchColor(4.0);
      }
      vec3 here = n * uRadius;
      for (int i = 0; i < ${MAX_PATHS}; i++) {
        if (uPathB[i].w < 0.5) continue;
        vec3 ab = uPathB[i].xyz - uPathA[i].xyz;
        float t = clamp(dot(here - uPathA[i].xyz, ab) / dot(ab, ab), 0.0, 1.0);
        // the straight line cuts under the ground: lift its nearest point back onto the planet
        if (distance(here, normalize(uPathA[i].xyz + ab * t) * uRadius) + rough < uPathA[i].w) base = patchColor(uPathB[i].w);
      }
      float road = 1e5;
      for (int i = 0; i < 2; i++) {
        float d = asin(clamp(abs(dot(n, uRoads[i].xyz)), 0.0, 1.0)) * uRadius - uRoads[i].w;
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
    gInfo = vec4((mat3(viewMatrix) * n).xy, id, distance(vWorld, cameraPosition));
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
