import * as THREE from 'three';
import { modes } from './difficulty.js';
import { createDust, dustTime } from './dust.js';

const firstSpawn = 3200;
const spawnDepth = 14.7;
const contactDepth = 1.36;
const lanes = [-3.85, 3.65, -2.65, 2.8];
const cap = 4;
const rotation = ['standard', 'purple', 'red', 'crawler'];
const variants = {
  standard: { speed: 1, skin: 0x8c9871, cloth: 0x655959, eyes: 0xc6d990 },
  purple: { speed: 1.55, skin: 0xae7ae2, cloth: 0x8451a9, eyes: 0xe8b9ff },
  crawler: { speed: .56, hits: 2, skin: 0x95a08d, cloth: 0x535b66, eyes: 0xe1d1a8 },
  red: { speed: 1, hits: 12, skin: 0xd46765, cloth: 0x9d343e, eyes: 0xffad88 },
};

export function createZombies(scene, random = Math.random) {
  const geometry = new THREE.BoxGeometry();
  const pants = new THREE.MeshLambertMaterial({ color: 0x333b43 });
  const shadow = new THREE.MeshLambertMaterial({ color: 0x333d34 });
  const materials = Object.fromEntries(Object.entries(variants).map(([kind, variant]) => [kind, {
    skin: new THREE.MeshLambertMaterial({ color: variant.skin }),
    cloth: new THREE.MeshLambertMaterial({ color: variant.cloth }),
    eyes: new THREE.MeshBasicMaterial({ color: variant.eyes }),
  }]));
  const active = [];
  const pool = [];
  const roots = [];
  const clouds = [];
  const dust = createDust(scene);
  let elapsedTime = 0;
  let nextSpawn = firstSpawn;
  let lane = 0;
  let mode = modes.medium;

  function piece(parent, material, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }

  function figure(kind) {
    const { skin, cloth, eyes } = materials[kind];
    const root = new THREE.Group();
    const body = new THREE.Group();
    const pose = new THREE.Group();
    root.add(pose);
    pose.add(body);
    if (kind === 'crawler') {
      pose.rotation.x = 1.25;
      pose.position.y = .16;
    }
    piece(body, cloth, 0, 1.13, 0, .56, .69, .32);
    piece(body, skin, 0, 1.67, .025, .34, .35, .30);
    piece(body, shadow, -.018, 1.84, .013, .35, .064, .34);
    piece(body, shadow, 0, 1.60, .182, .14, .032, .02);
    for (const side of [-1, 1]) {
      piece(body, eyes, side * .078, 1.71, .18, .047, .033, .016);
    }

    const limbs = [-1, 1].map((side) => {
      const arm = new THREE.Group();
      arm.position.set(side * .29, 1.38, .04);
      arm.rotation.z = side * .10;
      piece(arm, cloth, side * .045, -.192, 0, .18, .39, .20);
      piece(arm, skin, side * .045, -.442, .016, .135, .28, .135);
      body.add(arm);

      const leg = new THREE.Group();
      leg.position.set(side * .142, .82, 0);
      piece(leg, pants, 0, -.376, 0, .23, .75, .25);
      piece(leg, shadow, 0, -.758, .074, .23, .137, .38);
      pose.add(leg);
      return { arm, leg };
    });
    return { root, body, limbs, kind };
  }

  function spawn(at, score) {
    const kind = rotation[lane % rotation.length];
    const variant = variants[kind];
    const index = pool.findIndex((zombie) => zombie.kind === kind);
    const zombie = index < 0 ? figure(kind) : pool.splice(index, 1)[0];
    zombie.hitsLeft = variant.hits ?? 3 + Math.floor(random() * 5);
    zombie.stride = variant.speed;
    zombie.started = at;
    zombie.lane = lanes[lane % lanes.length];
    const speed = (1.37 + Math.min(score, 45) * .023) * variant.speed * mode.speed;
    zombie.arrival = at + (spawnDepth - contactDepth) / speed * 1000;
    lane += 1;
    zombie.root.userData.zombie = zombie;
    scene.add(zombie.root);
    roots.push(zombie.root);
    active.push(zombie);
  }

  function detach(zombie) {
    delete zombie.root.userData.zombie;
    const index = active.indexOf(zombie);
    active.splice(index, 1);
    roots.splice(index, 1);
  }

  function recycle(zombie) {
    scene.remove(zombie.root);
    pool.push(zombie);
  }

  function disintegrate(zombie) {
    detach(zombie);
    clouds.push({ mesh: dust.cloud(zombie.root.position), start: elapsedTime });
    recycle(zombie);
  }

  function updateClouds(elapsed) {
    for (let i = clouds.length - 1; i >= 0; i -= 1) {
      const cloud = clouds[i];
      const age = (elapsed - cloud.start) / dustTime;
      if (age >= 1) {
        dust.remove(cloud.mesh);
        clouds.splice(i, 1);
      } else {
        cloud.mesh.material.uniforms.age.value = age;
      }
    }
  }

  return {
    roots,
    reset(selectedMode = modes.medium) {
      mode = selectedMode;
      while (active.length) {
        const zombie = active.at(-1);
        detach(zombie);
        recycle(zombie);
      }
      for (const cloud of clouds) dust.remove(cloud.mesh);
      clouds.length = 0;
      elapsedTime = 0;
      nextSpawn = firstSpawn * mode.spacing;
      lane = 0;
    },
    advance(elapsed, score) {
      elapsedTime = elapsed;
      updateClouds(elapsed);
      while (nextSpawn <= elapsed && active.length < cap) {
        spawn(nextSpawn, score);
        nextSpawn += Math.max(2600, 5600 - score * 74) * mode.spacing;
      }
      if (nextSpawn <= elapsed) nextSpawn = elapsed + 800;
      let breach;
      for (const zombie of active) {
        if (elapsed >= zombie.arrival) {
          breach = Math.min(breach ?? Infinity, zombie.arrival);
        }
        const progress = Math.min(1, (elapsed - zombie.started) / (zombie.arrival - zombie.started));
        const step = (elapsed - zombie.started) * (.0074 + Math.min(score, 50) * .000047) * zombie.stride;
        const x = zombie.lane * (1 - progress) ** 1.18;
        const z = -THREE.MathUtils.lerp(spawnDepth, contactDepth, progress);
        zombie.root.position.set(x, 0, z);
        zombie.root.rotation.y = Math.atan2(-x, -z);
        zombie.body.rotation.z = Math.sin(step * .51) * .10;
        zombie.body.position.y = Math.sin(step * 2) * .035;
        zombie.limbs.forEach(({ arm, leg }, index) => {
          const swing = Math.sin(step + index * Math.PI);
          leg.rotation.x = swing * .27;
          arm.rotation.x = -1.24 + swing * .17;
        });
        zombie.root.updateMatrixWorld(true);
      }
      return breach;
    },
    hit(part) {
      let root = part;
      while (root && !root.userData.zombie) root = root.parent;
      if (!root) return undefined;
      const zombie = root.userData.zombie;
      zombie.hitsLeft -= 1;
      if (zombie.hitsLeft > 0) return 'zombie-hit';
      disintegrate(zombie);
      return 'zombie-stopped';
    },
  };
}
