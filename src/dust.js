import * as THREE from 'three';

export const dustTime = 700;

export function createDust(scene) {
  const count = 24;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const angle = i * 2.39996323;
    const spread = .28 + (i % 7) * .11;
    positions.set([Math.cos(angle) * spread, (i % 9) * .12, Math.sin(angle) * spread], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  return {
    cloud(origin) {
      const dust = new THREE.Points(geometry, new THREE.ShaderMaterial({
        uniforms: { age: { value: 0 } },
        transparent: true,
        depthWrite: false,
        vertexShader: `
          uniform float age;
          varying float opacity;
          void main() {
            vec3 point = position * (.48 + age * 1.7);
            point.y += age * .28;
            vec4 view = modelViewMatrix * vec4(point, 1.);
            gl_PointSize = clamp((55. + age * 55.) / max(1., -view.z), 3., 54.);
            opacity = (1. - smoothstep(.05, 1., age)) * .23;
            gl_Position = projectionMatrix * view;
          }`,
        fragmentShader: `
          varying float opacity;
          void main() {
            float d = length(gl_PointCoord - .5) * 2.;
            gl_FragColor = vec4(.43, .40, .36, (1. - smoothstep(0., 1., d)) * opacity);
          }`,
      }));
      dust.name = 'Dust cloud';
      dust.position.copy(origin);
      dust.position.y += .2;
      dust.frustumCulled = false;
      scene.add(dust);
      return dust;
    },
    remove(dust) {
      scene.remove(dust);
      dust.material.dispose();
    },
  };
}
