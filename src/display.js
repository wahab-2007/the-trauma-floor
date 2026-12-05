import * as THREE from 'three';

const panelWidth = 8.7;
const ink = '#f5ffff';
const mono = '"DejaVu Sans Mono", "Liberation Mono", monospace';
const math = '"DejaVu Sans", "Segoe UI Symbol", system-ui, sans-serif';

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { context, texture };
}

function wrap(context, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && context.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createDisplay(scene) {
  const width = 2048;
  const height = 552;
  const { context, texture } = surface(width, height);
  const mount = new THREE.Group();
  mount.position.set(0, 3.27, -9);
  scene.add(mount);

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(panelWidth + 0.08, 2.40, 0.19),
    new THREE.MeshStandardMaterial({ color: 0xa2a9ad, roughness: 0.9 }),
  );
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(panelWidth, 2.34),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  face.position.z = 0.098;
  mount.add(backing, face);

  const trackWidth = panelWidth - 0.03;
  const rail = new THREE.Mesh(new THREE.PlaneGeometry(trackWidth, 0.017), new THREE.MeshBasicMaterial({ color: 0x515359 }));
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.017), new THREE.MeshBasicMaterial({ color: 0xffca83 }));
  rail.position.set(0, 1.29, 0.099);
  fill.position.z = 0.103;
  fill.position.y = rail.position.y;
  mount.add(rail, fill);

  return {
    draw(question) {
      const gradient = context.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, '#302c2b');
      gradient.addColorStop(0.47, '#242527');
      gradient.addColorStop(0.48, '#22252b');
      gradient.addColorStop(1, '#14181e');
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
      context.strokeStyle = '#706a64';
      context.lineWidth = 2;
      context.strokeRect(10, 10, width - 20, height - 20);
      context.textAlign = 'center';
      context.textBaseline = 'middle';

      const notes = [question.instruction, question.prompt].filter(Boolean);
      notes.forEach((line, index) => {
        context.font = `46px ${mono}`;
        context.fillStyle = '#e8dbcb';
        context.fillText(line, width / 2, 83 + 60 * index, width - 138);
      });

      let fontSize = 144;
      let lines;
      const maxWidth = width - 145;
      const top = notes.length ? 100 + 65 * notes.length : 25;
      const room = height - top - 22;
      do {
        context.font = `500 ${fontSize}px ${math}`;
        lines = wrap(context, question.expression, maxWidth);
        if (lines.length * fontSize * 1.18 <= room) break;
        fontSize -= 6;
      } while (fontSize >= 60);
      const leading = fontSize * 1.18;
      context.font = `500 ${fontSize}px ${math}`;
      context.fillStyle = ink;
      lines.forEach((line, index) => {
        const y = top + room / 2 + (index - (lines.length - 1) / 2) * leading;
        context.fillText(line, width / 2, y, maxWidth);
      });
      texture.needsUpdate = true;
    },
    countdown(fraction) {
      rail.visible = fraction !== null;
      fill.visible = fraction > 0;
      fill.scale.x = trackWidth * fraction;
      fill.position.x = (fill.scale.x - trackWidth) / 2;
    },
  };
}

function targetTexture(value) {
  const { context, texture } = surface(768, 384);
  const glass = context.createLinearGradient(0, 0, 0, 384);
  const colors = value ? ['#2e955e', '#125539', '#0b332b'] : ['#b34e50', '#7b292e', '#451c24'];
  glass.addColorStop(0, colors[0]);
  glass.addColorStop(0.51, colors[1]);
  glass.addColorStop(1, colors[2]);
  context.fillStyle = glass;
  context.fillRect(0, 0, 768, 384);
  context.strokeStyle = value ? '#a6dfab' : '#ffb8ad';
  context.lineWidth = 6;
  context.strokeRect(18, 18, 732, 348);
  context.shadowColor = '#10151a';
  context.shadowBlur = 12;
  context.shadowOffsetY = 4;
  context.fillStyle = ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `600 140px ${mono}`;
  context.fillText(value ? 'TRUE' : 'FALSE', 384, 195);
  return texture;
}

export function createTargets(scene) {
  const geometry = new THREE.BoxGeometry(1.73, 0.86, 0.28);
  const edge = new THREE.MeshStandardMaterial({ color: 0x4a5357, roughness: 0.77 });
  const targets = [true, false].map((value) => {
    const label = targetTexture(value);
    const face = new THREE.MeshBasicMaterial({ map: label });
    const target = new THREE.Mesh(geometry, [edge, edge, edge, edge, face, edge]);
    target.position.set(value ? -2.07 : 2.07, 0.94, -8.15);
    target.userData.answer = value;
    scene.add(target);
    return target;
  });
  const ray = new THREE.Raycaster();
  const center = new THREE.Vector2(0, 0);
  const intersections = [];
  const enemies = [];

  return {
    hit(camera, zombies) {
      camera.updateMatrixWorld();
      ray.setFromCamera(center, camera);
      intersections.length = 0;
      const target = ray.intersectObjects(targets, false, intersections)[0];
      if (zombies?.roots.length) {
        enemies.length = 0;
        const enemy = ray.intersectObjects(zombies.roots, true, enemies)[0];
        if (enemy && (!target || enemy.distance < target.distance)) {
          zombies.hit(enemy.object);
          return 'zombie';
        }
      }
      return target?.object.userData.answer;
    },
  };
}
