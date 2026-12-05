const yawLimit = Math.PI / 2;
const pitchLimit = Math.PI * 0.39;
const clamp = (value, bound) => Math.max(-bound, Math.min(bound, value));

export function updateLook(look, movementX, movementY, sensitivity, invert) {
  const scale = 0.0021 * sensitivity;
  look.yaw = clamp(look.yaw - movementX * scale, yawLimit);
  look.pitch = clamp(look.pitch + movementY * scale * (invert ? 1 : -1), pitchLimit);
}

export function createAim(camera, random = Math.random) {
  const look = { yaw: 0, pitch: 0 };
  let strength = 0;
  let recoilAt = -Infinity;
  let yawShake = 0;
  let pitchShake = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let nextShake = 0;
  let previous = 0;
  return {
    reset() {
      look.yaw = look.pitch = 0;
      recoilAt = -Infinity;
      yawShake = pitchShake = targetYaw = targetPitch = nextShake = previous = 0;
      camera.rotation.set(0, 0, 0);
    },
    move(x, y, { sensitivity, invert }) { updateLook(look, x, y, sensitivity, invert); },
    kick(time, magnitude) { recoilAt = time; strength = magnitude; },
    update(time, held = 0) {
      const delta = Math.max(0, time - previous);
      previous = time;
      if (held > 1000) {
        if (time >= nextShake) {
          targetYaw = (random() - .5) * 1.95;
          targetPitch = (random() - .5) * 1.42;
          nextShake = time + 36;
        }
      } else {
        targetYaw = targetPitch = nextShake = 0;
      }
      const blend = 1 - Math.exp(-delta / (held > 1000 ? 20 : 270));
      yawShake += (targetYaw - yawShake) * blend;
      pitchShake += (targetPitch - pitchShake) * blend;
      const recoil = strength * Math.exp(-Math.max(0, time - recoilAt) / 39);
      camera.rotation.set(clamp(look.pitch + recoil + pitchShake, pitchLimit), clamp(look.yaw + yawShake, yawLimit), 0);
    },
  };
}

export function bindPointerLock(canvas, { onChange, onError, onMove }) {
  const locked = () => document.pointerLockElement === canvas;
  document.addEventListener('pointerlockchange', () => onChange(locked()));
  document.addEventListener('pointerlockerror', onError);
  document.addEventListener('mousemove', (event) => {
    if (locked()) onMove(event.movementX, event.movementY);
  });

  return {
    locked,
    request() {
      try {
        if (typeof canvas.requestPointerLock !== 'function') {
          onError();
          return;
        }
        canvas.requestPointerLock()?.catch(onError);
      } catch {
        onError();
      }
    },
    release() {
      if (locked()) document.exitPointerLock();
    },
  };
}
