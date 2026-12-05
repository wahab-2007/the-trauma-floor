import * as THREE from 'three';

const fogColor = 0x141517;
const pillarRadius = 4;

export function createConcreteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  const textureData = context.createImageData(canvas.width, canvas.height);
  let seed = 479;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const index = (y * canvas.width + x) * 4;
      const cloud = Math.sin(x / 13 + Math.cos(y / 14)) * Math.sin(y / 16) * 7;
      const grain = (random() - 0.5) * 31;
      const pit = random() < 0.027 ? -23 : 0;
      const value = 163 + cloud + grain + pit;
      textureData.data.set([value, value, value, 255], index);
    }
  }
  context.putImageData(textureData, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(fogColor);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(fogColor, 0.029);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 120);
  camera.position.set(0, 1.72, 0);
  camera.rotation.order = 'YXZ';

  const backdrop = new THREE.Mesh(new THREE.SphereGeometry(86, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { fogTone: { value: new THREE.Color(fogColor) } },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 fogTone;
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        float haze = exp(-pow((ray.y + 0.14) * 2.4, 2.0));
        float cloud = sin(ray.x * 5.0 + ray.y * 9.0) * sin(ray.z * 5.0 - ray.y * 5.0);
        float ripple = sin(ray.x * 19.0 + ray.y * 13.0 + ray.z * 11.0);
        gl_FragColor = vec4(fogTone * (0.13 + haze * (0.95 + cloud * 0.21 + ripple * 0.035)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  backdrop.renderOrder = -2;
  scene.add(backdrop);

  const concrete = createConcreteTexture();
  const deckMap = concrete.clone();
  deckMap.repeat.set(3, 3);
  const wallMap = concrete.clone();
  wallMap.repeat.set(9, 10);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(pillarRadius, pillarRadius, 53, 88, 1), [
    new THREE.MeshStandardMaterial({ map: wallMap, color: 0x363739, roughness: 0.98 }),
    new THREE.MeshStandardMaterial({ map: deckMap, color: 0x767779, roughness: 0.92 }),
    new THREE.MeshBasicMaterial({ color: 0x121214 }),
  ]);
  pillar.position.y = -26.5;
  scene.add(pillar);
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(pillarRadius - 0.03, pillarRadius, 0.11, 88, 1, true),
    new THREE.MeshStandardMaterial({ map: wallMap, color: 0x626366, roughness: 0.9 }),
  );
  rim.position.y = -0.055;
  scene.add(rim, new THREE.HemisphereLight(0xe5e7eb, 0x141416, 1.55));
  const light = new THREE.DirectionalLight(0xeceef2, 1.5);
  light.position.set(-4, 8, 4);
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
    scene, camera, concrete, resize,
    setQuality(value) { quality = value; resize(); },
    render() { renderer.render(scene, camera); },
  };
}
