import * as THREE from 'three';

export const launchTime = 390;
export const burstTime = 840;

export function createFireworks(scene) {
  const count = 68;
  const geometry = new THREE.BufferGeometry();
  const directions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const y = 1 - 2 * (i + .5) / count;
    const radius = Math.sqrt(1 - y * y);
    const azimuth = i * 2.39996323;
    const seed = (i * 31 % 67) / 67;
    const speed = 1.1 + seed * 1.55;
    directions.set([Math.cos(azimuth) * radius * speed, y * speed, Math.sin(azimuth) * radius * speed], i * 3);
    seeds[i] = seed;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(directions, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));

  return {
    burst(origin, color) {
      const spark = new THREE.Points(geometry, new THREE.ShaderMaterial({
        uniforms: { age: { value: 0 }, hue: { value: new THREE.Color(color) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          uniform float age;
          attribute float seed;
          varying float life;
          varying float tint;
          void main() {
            float spread = 1. - exp(-age * 2.65);
            vec3 offset = position * spread;
            offset.y -= 1.1 * age * age;
            vec4 view = modelViewMatrix * vec4(offset, 1.);
            life = (1. - smoothstep(.28 + seed * .28, .98, age)) *
                   (.76 + .24 * sin(seed * 40. + age * 37.));
            tint = seed;
            gl_PointSize = clamp((56. + 44. * seed) / max(1., -view.z), 2., 18.) * (1. - age * .38);
            gl_Position = projectionMatrix * view;
          }`,
        fragmentShader: `
          uniform vec3 hue;
          varying float life;
          varying float tint;
          void main() {
            float d = length(gl_PointCoord - .5) * 2.;
            vec3 color = mix(hue, vec3(1.,.8,.51), tint * .67);
            color = mix(color, vec3(1.), 1. - smoothstep(0.,.48,d));
            gl_FragColor = vec4(color, (1. - smoothstep(.05,1.,d)) * life);
            #include <colorspace_fragment>
          }`,
      }));
      spark.name = 'Firework';
      spark.position.copy(origin);
      spark.frustumCulled = false;
      scene.add(spark);
      return spark;
    },
    remove(spark) {
      scene.remove(spark);
      spark.material.dispose();
    },
  };
}
