import * as THREE from 'three';

const horizon = 0xc5f6ed;
const platformRadius = 4;

function addSky(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(93, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: new THREE.Color(horizon) },
      zenith: { value: new THREE.Color(0x167bd5) },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 zenith;
      varying vec3 direction;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 f = fract(p);
        vec2 i = floor(p);
        vec2 u = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
                   mix(hash(i + vec2(0., 1.)), hash(i + 1.), u.x), u.y);
      }
      void main() {
        vec3 d = normalize(direction);
        vec3 sun = normalize(vec3(-.50, .37, -.78));
        float elevation = max(d.y, 0.);
        float solar = max(dot(d, sun), 0.);
        vec3 color = mix(horizon, zenith, pow(clamp(elevation * 1.38, 0., 1.), .54));
        vec2 p = d.xz * 2.65 / max(.14, d.y + .16);
        float wisps = noise(p) * .57 + noise(p * 2.73) * .29 + noise(p * 6.09) * .14;
        float cloud = smoothstep(.47, .74, wisps) * smoothstep(.005, .095, elevation);
        color = mix(color, vec3(.93, .98, 1.), cloud * .91);
        color += vec3(.64, .58, .31) * pow(solar, 18.) * .55;
        color = mix(color, vec3(1., .99, .9), smoothstep(.996, .9995, solar));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -2;
  scene.add(sky);
}

function addWater(scene) {
  const time = { value: 0 };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(165, 165), new THREE.ShaderMaterial({
    uniforms: { time, horizon: { value: new THREE.Color(horizon) } },
    vertexShader: `
      varying vec3 world;
      void main() {
        vec4 point = modelMatrix * vec4(position, 1.);
        world = point.xyz;
        gl_Position = projectionMatrix * viewMatrix * point;
      }`,
    fragmentShader: `
      uniform float time;
      uniform vec3 horizon;
      varying vec3 world;
      void main() {
        vec2 p = world.xz;
        vec3 view = normalize(cameraPosition - world);
        float fresnel = pow(1. - view.y, 4.);
        float waveA = sin(p.x * 1.37 + p.y * 2.9 + time * 1.09);
        float waveB = sin(p.x * 2.52 - p.y * 3.5 + time * .73);
        float waveC = sin(p.y * 9.8 + p.x * 2.2 + waveA * .91 + time * 1.7);
        float ripple = (waveA * .47 + waveB * .33 + waveC * .20) * .5 + .5;
        vec3 color = mix(vec3(.008, .44, .52), vec3(.06, .66, .66), ripple);
        color = mix(color, vec3(.16, .65, .72), fresnel * .64);
        float pool = exp(-pow((p.x - p.y * .48) * .078, 2.));
        float light = smoothstep(.80, .98, ripple) * pool;
        color = mix(color, vec3(.81, .98, .90), light * .78);
        color = mix(color, horizon, smoothstep(15., 78., length(p)) * .98);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.54;
  scene.add(water);
  return time;
}

function addLand(scene) {
  const hill = new THREE.SphereGeometry(1, 35, 18);
  const green = new THREE.MeshStandardMaterial({ color: 0x6fc82e, roughness: 0.95 });
  const lime = new THREE.MeshStandardMaterial({ color: 0x94d53c, roughness: 0.85 });
  const banks = [
    [-16, -1.64, -20, 10.6, 3.4, 6.8],
    [-25, -1.6, -30, 12.8, 4.7, 7.1],
    [-10, -2.0, -31, 8.0, 2.8, 5.9],
    [18.5, -1.65, -24, 11.2, 3.2, 7.8],
    [26, -1.45, -34, 12.7, 5.4, 8.8],
    [10, -1.9, -38, 10.0, 2.6, 6.4],
  ];
  banks.forEach(([x, y, z, w, h, d], index) => {
    const island = new THREE.Mesh(hill, index % 2 ? lime : green);
    island.position.set(x, y, z);
    island.scale.set(w, h, d);
    scene.add(island);
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(platformRadius, 3.84, 2.3, 90),
    [
      new THREE.MeshStandardMaterial({ color: 0x56aa77, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ color: 0xaddc51, roughness: 0.75 }),
      new THREE.MeshStandardMaterial({ color: 0x70ab7f, roughness: 0.7 }),
    ],
  );
  body.position.y = -1.15;
  scene.add(body);
  const edge = new THREE.Mesh(
    new THREE.TorusGeometry(platformRadius - 0.02, 0.055, 10, 90),
    new THREE.MeshStandardMaterial({ color: 0xe0fceb, roughness: 0.38 }),
  );
  edge.rotation.x = Math.PI / 2;
  edge.position.y = -0.04;
  scene.add(edge);
}

function addBubbles(scene) {
  const geometry = new THREE.SphereGeometry(1, 34, 20);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 facing;
      void main() {
        facing = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 facing;
      void main() {
        vec3 n = normalize(facing);
        float edge = pow(1. - max(n.z, 0.), 2.65);
        float shine = pow(max(dot(n, normalize(vec3(-.48,.66,.57))), 0.), 39.);
        float arc = pow(max(dot(n, normalize(vec3(.53,-.51,.4))), 0.), 16.);
        vec3 hue = mix(vec3(.12,.72,.93), vec3(.87,1.,.75), smoothstep(-.4,.7,n.y+n.x));
        hue = mix(hue, vec3(1.), clamp(shine + arc * .58, 0., 1.));
        gl_FragColor = vec4(hue, .025 + edge * .67 + shine * .75 + arc * .19);
        #include <colorspace_fragment>
      }`,
  });
  for (const [x, y, z, scale] of [
    [-9.8, 5.1, -13, 1.45], [-7.2, 3.55, -16, 0.55], [-12.7, 7.5, -25, 0.75],
    [10.1, 4.1, -17.5, 1.19], [13.3, 6.4, -19, 1.62], [8.1, 6.2, -22, 0.57],
    [-11.5, 1.85, -17, 0.62], [20, 1.8, -25, 0.84],
  ]) {
    const bubble = new THREE.Mesh(geometry, material);
    bubble.position.set(x, y, z);
    bubble.scale.setScalar(scale);
    scene.add(bubble);
  }
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(horizon);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(horizon, 14, 86);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 120);
  camera.position.set(0, 1.72, 0);
  camera.rotation.order = 'YXZ';
  addSky(scene);
  const waterTime = addWater(scene);
  addLand(scene);
  addBubbles(scene);
  scene.add(new THREE.HemisphereLight(0xdef5ff, 0x83b44b, 2.3));
  const light = new THREE.DirectionalLight(0xfff7dd, 1.7);
  light.position.set(-4, 8, 3);
  scene.add(light);

  let quality = 'high';
  function resize() {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const vertical = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(32)) / aspect));
    camera.fov = Math.min(94, Math.max(58, vertical));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const cap = { low: 0.85, medium: 1.25, high: 1.75 }[quality];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight), false);
  }

  return {
    scene, camera, resize,
    setQuality(value) { quality = value; resize(); },
    render(elapsed) {
      waterTime.value = elapsed / 1000;
      renderer.render(scene, camera);
    },
  };
}
