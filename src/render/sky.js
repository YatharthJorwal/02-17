// The night sky: a dome that follows the camera. Stars that twinkle on stepped time,
// slow drifting cloud bands, and the moon where the moonlight comes from.
import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { shared } from './toon.js';

export function createSky(app) {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: { uMoonDir: shared.uMoonDir, uTime: shared.uTime },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      layout(location = 1) out highp vec4 gInfo;
      uniform vec3 uMoonDir;
      uniform float uTime;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 dir = normalize(vDir);
        vec3 col = vec3(0.012, 0.013, 0.050);

        // cloud bands, drifting, in two flat steps
        vec3 q = dir * 2.6 + vec3(uTime * 0.012, 0.0, uTime * 0.008);
        float c = noise(q) * 0.6 + noise(q * 2.3 + 7.0) * 0.4;
        col = mix(col, vec3(0.022, 0.024, 0.082), step(0.52, c));
        col = mix(col, vec3(0.034, 0.034, 0.108), step(0.66, c));

        // stars: one per cell at most, twinkling 8 times a second
        vec3 p = dir * 70.0;
        vec3 id = floor(p);
        vec3 off = (vec3(hash(id + 1.3), hash(id + 2.7), hash(id + 4.1)) - 0.5) * 0.6;
        float d = length(fract(p) - 0.5 - off);
        float h = hash(id);
        float tw = 0.65 + 0.35 * step(0.5, hash(id + floor(uTime * 8.0) * 0.37));
        float star = step(0.955, h) * step(d, 0.045 + 0.05 * hash(id + 9.1)) * tw * (1.0 - step(0.64, c));
        col += vec3(0.95, 0.92, 0.80) * star;

        // the moon, with one flat halo ring
        float m = dot(dir, uMoonDir);
        col = mix(col, vec3(0.085, 0.090, 0.210), step(0.9935, m) * 0.8);
        col = mix(col, vec3(0.930, 0.900, 0.760), step(0.9975, m));

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        gInfo = vec4(0.0, 0.0, 0.0, 2000.0);
      }
    `,
  });
  const dome = new Mesh(new SphereGeometry(500, 32, 20), material);
  dome.name = 'sky';
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  app.scene.add(dome);
  return {
    dome,
    update() {
      dome.position.copy(app.camera.position);
    },
  };
}
