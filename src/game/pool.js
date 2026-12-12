// A shallow tiled pool. The basin supports the cat, the surface follows its paw strikes.
import { Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from 'three';

const LEVEL = 0.167;
const PERIOD = 0.23;
export const inWater = (p) => Math.abs(p.x) < 2.98 && Math.abs(p.z) < 1.58 && p.y < LEVEL && p.y >= -0.02;

export function createPool(app) {
  const pool = app.planet.get('villa_pool');
  if (!pool) return;
  const rings = Array.from({ length: 6 }, () => new Vector4(0, 0, -10, 0));
  const clock = { value: 0 };
  const water = new Mesh(new PlaneGeometry(6, 3.2, 96, 52), new ShaderMaterial({
    name: 'pool_water', transparent: true, depthWrite: false,
    uniforms: { time: clock, rings: { value: rings } },
    vertexShader: /* glsl */ `
      uniform float time;
      uniform vec4 rings[6];
      varying vec2 p;
      varying float ripple;
      varying vec3 eye;
      void main() {
        p = position.xy;
        float h = 0.006 * sin(5.0*p.x + 3.0*p.y + time * 1.7)
                + 0.004 * sin(7.0*p.y - 2.0*p.x - time * 1.3);
        ripple = 0.0;
        for (int i = 0; i < 6; i++) {
          float life = time - rings[i].z;
          if (life >= 0.0 && life < 1.35) {
            float d = length(p - rings[i].xy) - life * 0.93;
            ripple += rings[i].w * exp(-36.0*d*d) * cos(d * 29.0) * (1.0 - life/1.35);
          }
        }
        vec4 world = modelMatrix * vec4(p, h + 0.02 * ripple, 1.0);
        eye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      layout(location = 1) out highp vec4 gInfo;
      varying vec2 p;
      varying float ripple;
      varying vec3 eye;
      uniform float time;
      void main() {
        vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
        float fresnel = pow(1.0-clamp(abs(dot(normalize(eye), n)),0.0,1.0), 3.0);
        vec2 swell = vec2(sin(4.0*p.y + time), cos(3.0*p.x - time*0.8));
        vec2 q = p + swell * 0.024 + ripple * 0.035;
        // Glazed square tiles below the surface and drifting bands of refracted light.
        vec2 grout = abs(fract(q * 2.5) - 0.5);
        float tile = smoothstep(0.458, 0.49, max(grout.x, grout.y));
        float band = sin(5.0*q.x + 9.0*q.y + time + swell.y)
                   + sin(10.0*q.x - 5.0*q.y - time*0.7 + swell.x);
        float glint = smoothstep(1.76, 1.98, band);
        vec3 col = mix(vec3(0.008,0.18,0.30), vec3(0.025,0.50,0.61), 0.52 + band*0.21);
        col += vec3(0.18,0.35,0.38) * (0.22*tile + glint);
        col += vec3(0.60,0.78,0.84) * (fresnel + 0.86 * max(ripple, 0.0));
        gl_FragColor = vec4(col, min(0.94, 0.60 + fresnel + glint*0.19 + 0.23*abs(ripple)));
        #include <colorspace_fragment>
        gInfo = vec4(0.0);
      }
    `,
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = LEVEL;
  pool.root.add(water);
  water.updateWorldMatrix(true, false);
  const local = new Vector3();
  let wet = false;
  let last = 0;
  let index = 0;
  return {
    get wet() { return wet; },
    update(dt) {
      clock.value += dt;
      local.copy(app.cat.object.position).applyMatrix4(pool.inverse);
      const inside = inWater(local);
      if (inside && (!wet || (app.cat.walker.velocity.lengthSq() > 0.04 && clock.value - last >= PERIOD))) {
        if (!wet) app.audio.play('splash');
        rings[index].set(local.x, -local.z, clock.value, wet ? 0.65 : 1);
        index = (index + 1) % rings.length;
        last = clock.value;
      }
      wet = inside;
    },
    reset() {
      wet = false;
      for (const ring of rings) ring.z = -10;
    },
  };
}
