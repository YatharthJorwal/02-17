// The one surface shader: flat colour in two moonlit bands, plus hard-edged pools of light
// from the nearest light_ markers. No shadows, no textures (except painted signs).
import { Color, DoubleSide, ShaderMaterial, Vector3, Vector4 } from 'three';

export const MAX_LIGHTS = 12;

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
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal); // every object has scale 1
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  layout(location = 1) out highp vec4 gInfo; // view normal xy, surface id, distance: the ink lines are found from these
  uniform float uId;
  uniform vec3 uColor;
  uniform vec3 uEmissive;
  uniform float uOpacity;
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

  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 base = uColor;

    #ifdef USE_SIGN
      base = texture2D(uMap, vUv).rgb;
    #endif

    #ifdef GROUND
      n = normalize(vWorld);
      // packed earth in blotches, then the roads: asphalt with a worn pavement edge
      float blot = noise(vWorld * 0.35) * 0.6 + noise(vWorld * 1.7) * 0.4;
      base = mix(vec3(0.150, 0.130, 0.140), vec3(0.190, 0.165, 0.160), step(0.5, blot));
      base = mix(base, vec3(0.115, 0.105, 0.125), step(0.72, blot));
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
    col += uEmissive;

    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
    gInfo = vec4((mat3(viewMatrix) * n).xy, uId, distance(vWorld, cameraPosition));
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

/** The toon twin of a material from a GLB. Keyed on its name: the palette key (docs/CONTRACT.md section 3). */
export function toonFor(source) {
  if (source.isShaderMaterial) return source;
  const key = `${source.name}|${source.opacity}|${source.side}`;
  if (!cache.has(key)) {
    const emissive = source.emissive ? source.emissive.clone().multiplyScalar(Math.min(source.emissiveIntensity ?? 1, 1.6)) : new Color(0, 0, 0);
    cache.set(key, toonMaterial({ name: source.name, color: source.color?.clone(), emissive, opacity: source.opacity ?? 1, side: source.side }));
  }
  return cache.get(key);
}
