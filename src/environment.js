import * as THREE from 'three';

const fog = 0x0e141c;

function sky(scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(91, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { haze: { value: new THREE.Color(fog) } },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 haze;
      varying vec3 direction;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
                   mix(hash(i + vec2(0., 1.)), hash(i + 1.), u.x), u.y);
      }
      void main() {
        vec3 d = normalize(direction);
        float up = max(0., d.y);
        vec3 moon = normalize(vec3(.46, .46, -.79));
        float disc = max(dot(d, moon), 0.);
        vec3 color = mix(haze, vec3(.002,.005,.013), smoothstep(0., .64, up));
        float cloud = noise(d.xz * 6. / max(.22, d.y + .31));
        cloud += .35 * noise(d.xz * 27. / max(.22, d.y + .31));
        color += vec3(.009,.014,.023) * smoothstep(.54,.99,cloud) * smoothstep(.01,.24,up);
        float bank = noise(vec2(d.x * 9., d.y * 34.)) * (1. - smoothstep(.04,.23,abs(d.y + .005)));
        color = mix(color, haze * .68, bank * .75);
        color += vec3(.12,.19,.31) * pow(disc, 62.) * .37;
        color = mix(color, vec3(.76,.86,.99), smoothstep(.99915,.99939,disc) * (1. - cloud * .25));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -2;
  scene.add(dome);
}

function addStreet(scene) {
  // Group static street geometry by material to keep the scene inexpensive to draw.
  const blocks = new Map();
  function block(name, x, y, z, width, height, depth, angle = 0, yaw = 0) {
    if (!blocks.has(name)) blocks.set(name, []);
    blocks.get(name).push([x, y, z, width, height, depth, angle, yaw]);
  }
  const materials = {
    road: 0x252b32, sidewalk: 0x697078, curb: 0x8a8b80, turf: 0x29372e,
    stripe: 0x99794b, edge: 0x4e585f, bark: 0x302f32, leaf: 0x192529,
    pole: 0x333a43, line: 0x0d1721,
  };
  block('turf', 0, -.21, -27, 144, .12, 133);
  block('road', 0, -.082, -28, 12, .15, 106);
  for (const side of [-1, 1]) {
    block('sidewalk', side * 7.1, -.01, -28, 2.15, .15, 105);
    block('curb', side * 6.07, .035, -28, .19, .18, 105);
    for (let z = 4; z > -72; z -= 3.6) block('edge', side * 5.92, .001, z, .14, .012, 2.1);
  }
  for (let z = 1; z > -75; z -= 4.1) {
    block('stripe', -.14, .001, z, .075, .012, 2.45);
    block('stripe', .14, .001, z, .075, .012, 2.45);
  }

  for (const side of [-1, 1]) {
    for (let index = 0; index < 6; index += 1) {
      const x = side * (9.7 + (index % 3) * 1.45);
      const z = -4.5 - index * 8.2 - (side > 0 ? 2.7 : 0);
      block('bark', x, 1.6, z, .33, 3.3, .36, side * .04);
      block('leaf', x + side * .16, 3.68, z, 1.64, 1.83, 2.37, .30, .43);
      block('leaf', x - side * .42, 4.54, z, 1.39, 1.43, 1.73, -.29, .78);
    }
  }

  for (const [index, z] of [-3.2, -14.2, -25.2, -36.2, -47.2].entries()) {
    const side = index % 2 ? 1 : -1;
    const x = side * 6.76;
    block('pole', x, 2.77, z, .16, 5.56, .16);
    block('pole', x - side * .62, 5.49, z, 1.34, .13, .14);
    block('lamp', x - side * 1.26, 5.42, z, .58, .13, .37);
    const lamp = new THREE.PointLight(0xffb46d, 34, 13);
    lamp.position.set(x - side * 1.26, 5.30, z);
    if (index === 0) scene.add(lamp);
  }
  for (const x of [-7.87, -7.38]) block('line', x, 5.75, -30, .028, .03, 73);

  const geometry = new THREE.BoxGeometry();
  const transform = new THREE.Object3D();
  for (const [name, placements] of blocks) {
    const color = materials[name];
    const material = name === 'lamp'
      ? new THREE.MeshBasicMaterial({ color: 0xffc67c })
      : new THREE.MeshStandardMaterial({ color, roughness: .9 });
    const group = new THREE.InstancedMesh(geometry, material, placements.length);
    placements.forEach(([x, y, z, width, height, depth, angle, yaw], index) => {
      transform.position.set(x, y, z);
      transform.rotation.set(0, yaw, angle);
      transform.scale.set(width, height, depth);
      transform.updateMatrix();
      group.setMatrixAt(index, transform.matrix);
    });
    scene.add(group);
  }
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setClearColor(fog);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(fog, .073);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 120);
  camera.position.set(0, 1.72, 0);
  camera.rotation.order = 'YXZ';
  sky(scene);
  addStreet(scene);
  scene.add(new THREE.HemisphereLight(0xb2c9f1, 0x3b404e, 1.17));
  const moonlight = new THREE.DirectionalLight(0xabbfff, .91);
  moonlight.position.set(2, 9, -6);
  scene.add(moonlight);

  let quality = 'high';
  function resize() {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const vertical = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(32)) / aspect));
    camera.fov = Math.min(94, Math.max(58, vertical));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const pixels = { low: 460_000, medium: 900_000, high: 1_400_000 }[quality];
    const screenPixels = Math.max(1, canvas.clientWidth * canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1, Math.sqrt(pixels / screenPixels)));
    renderer.setSize(Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight), false);
  }
  return {
    scene, camera, resize,
    setQuality(value) { quality = value; resize(); },
    render() { renderer.render(scene, camera); },
  };
}
