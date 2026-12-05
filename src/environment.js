import * as THREE from 'three';

const fog = 0x151e28;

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
        color += vec3(.014,.021,.031) * smoothstep(.54,.99,cloud) * smoothstep(.01,.24,up);
        color += vec3(.12,.19,.31) * pow(disc, 62.) * .37;
        color = mix(color, vec3(.76,.86,.99), smoothstep(.99915,.99939,disc) * (1. - cloud * .25));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -2;
  scene.add(dome);
}

function neighborhood(scene) {
  // Group static street geometry by material to keep the scene inexpensive to draw.
  const blocks = new Map();
  function block(name, x, y, z, width, height, depth, angle = 0, yaw = 0) {
    if (!blocks.has(name)) blocks.set(name, []);
    blocks.get(name).push([x, y, z, width, height, depth, angle, yaw]);
  }
  const materials = {
    road: 0x252b32, sidewalk: 0x697078, curb: 0x8a8b80, turf: 0x29372e,
    stripe: 0x99794b, edge: 0x4e585f, wall: 0x67717b, brick: 0x685551,
    roof: 0x262c36, trim: 0x9ba09b, door: 0x303d44, dark: 0x121b25,
    glass: 0xa38350, porch: 0xddad69, wood: 0x6d5a49, bark: 0x363332,
    leaf: 0x182925, pole: 0x333a43, line: 0x0d1721,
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

  const roofAngle = .38;
  for (const side of [-1, 1]) {
    for (let index = 0; index < 5; index += 1) {
      const x = side * (13.05 + (index % 2) * .8);
      const z = -6.6 - index * 11.4 - (side > 0 ? 2.2 : 0);
      const front = x - side * 3.45;
      const floor = index % 2 ? 'brick' : 'wall';
      block(floor, x, 1.72, z, 6.9, 3.45, 8.3);
      block('trim', x, 3.5, z, 7.1, .14, 8.46);
      for (const direction of [-1, 1]) {
        block('roof', x + direction * 1.93, 4.15, z, 4.25, .23, 8.8, -direction * roofAngle);
      }
      block('roof', x, 4.92, z, .23, .18, 8.91);
      block('brick', x + side * 1.95, 4.62, z - 2.4, .78, 1.45, .82);
      block('door', front - side * .036, 1.02, z, .085, 1.96, 1.03);
      block('trim', front - side * .06, 2.04, z, .14, .12, 1.16);
      block('sidewalk', front - side * .53, .12, z, 1.03, .19, 2.9);
      block('roof', front - side * .55, 2.36, z, 1.53, .16, 2.9);
      for (const offset of [-1.23, 1.23]) block('trim', front - side * 1.12, 1.14, z + offset, .12, 2.18, .12);
      for (const [windowIndex, offset] of [-2.65, 2.65].entries()) {
        const windowZ = z + offset;
        block('dark', front - side * .064, 1.91, windowZ, .12, 1.16, 1.46);
        block((index + windowIndex + (side > 0 ? 1 : 0)) % 3 === 0 ? 'glass' : 'door',
          front - side * .132, 1.91, windowZ, .035, .91, 1.17);
        block('trim', front - side * .162, 1.91, windowZ, .045, 1.00, .045);
        block('trim', front - side * .162, 1.91, windowZ, .045, .045, 1.24);
      }
      block('porch', front - side * .12, 2.12, z + .79, .16, .18, .13);
      for (let fence = -3; fence <= 3; fence += 1) {
        block('wood', side * 8.53, .45, z + 3.8 + fence * .4, .13, .9, .21);
      }
      block('bark', side * 9.43, 1.65, z - 4.54, .4, 3.4, .38);
      block('leaf', side * 9.55, 3.71, z - 4.54, 1.64, 1.83, 2.37, .30, .43);
      block('leaf', side * 9.15, 4.54, z - 4.53, 1.39, 1.43, 1.73, -.29, .78);
    }
  }

  for (const [index, z] of [-3.2, -14.2, -25.2, -36.2, -47.2].entries()) {
    const side = index % 2 ? 1 : -1;
    const x = side * 6.76;
    block('pole', x, 2.77, z, .16, 5.56, .16);
    block('pole', x - side * .62, 5.49, z, 1.34, .13, .14);
    block('porch', x - side * 1.26, 5.42, z, .58, .13, .37);
    const lamp = new THREE.PointLight(0xffb46d, 34, 13);
    lamp.position.set(x - side * 1.26, 5.30, z);
    if (index < 3) scene.add(lamp);
  }
  for (const x of [-7.87, -7.38]) block('line', x, 5.75, -30, .028, .03, 73);

  const geometry = new THREE.BoxGeometry();
  const transform = new THREE.Object3D();
  for (const [name, placements] of blocks) {
    const color = materials[name];
    const material = name === 'porch'
      ? new THREE.MeshBasicMaterial({ color: 0xffc67c })
      : new THREE.MeshStandardMaterial({
        color, roughness: .9,
        emissive: name === 'glass' ? 0xb06d24 : 0,
        emissiveIntensity: name === 'glass' ? .67 : 0,
      });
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(fog);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(fog, .038);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 120);
  camera.position.set(0, 1.72, 0);
  camera.rotation.order = 'YXZ';
  sky(scene);
  neighborhood(scene);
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
    const cap = { low: 0.85, medium: 1.25, high: 1.75 }[quality];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight), false);
  }
  return {
    scene, camera, resize,
    setQuality(value) { quality = value; resize(); },
    render() { renderer.render(scene, camera); },
  };
}
