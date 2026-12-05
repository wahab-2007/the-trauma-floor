export const glock = Object.freeze({
  recoil: 0.009, shotInterval: 95, autoInterval: 42, capacity: 40, reloadTime: 800,
});

export function createTrigger() {
  let left = false;
  let right = false;
  let usedTogether = false;
  let started = null;
  return {
    press(button, time) {
      if (button === 0) left = true;
      if (button === 2) {
        right = true;
        usedTogether = false;
      }
      if (left && right) {
        usedTogether = true;
        started = time;
      }
      return left && (button === 0 || (button === 2 && right));
    },
    release(button) {
      if (button === 0) left = false;
      if (button !== 0 && button !== 2) return false;
      started = null;
      if (button !== 2) return false;
      const reload = right && !usedTogether;
      right = false;
      return reload;
    },
    held(time) { return started === null ? 0 : Math.max(1, time - started); },
    reset() { left = right = usedTogether = false; started = null; },
  };
}
