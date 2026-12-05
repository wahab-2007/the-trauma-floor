const yawLimit = Math.PI / 2;
const pitchLimit = Math.PI * 0.39;
const clamp = (value, bound) => Math.max(-bound, Math.min(bound, value));

export function updateLook(look, movementX, movementY, sensitivity, invert) {
  const scale = 0.0021 * sensitivity;
  look.yaw = clamp(look.yaw - movementX * scale, yawLimit);
  look.pitch = clamp(look.pitch + movementY * scale * (invert ? 1 : -1), pitchLimit);
}

export function createAim(camera) {
  const look = { yaw: 0, pitch: 0 };
  let strength = 0;
  let recoilAt = -Infinity;
  return {
    reset() {
      look.yaw = look.pitch = 0;
      recoilAt = -Infinity;
      camera.rotation.set(0, 0, 0);
    },
    move(x, y, { sensitivity, invert }) { updateLook(look, x, y, sensitivity, invert); },
    kick(time, magnitude) { recoilAt = time; strength = magnitude; },
    update(time) {
      const recoil = strength * Math.exp(-Math.max(0, time - recoilAt) / 39);
      camera.rotation.set(clamp(look.pitch + recoil, pitchLimit), look.yaw, 0);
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
