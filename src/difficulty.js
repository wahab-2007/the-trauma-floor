import { symbols } from './logic.js';

// Columns: score, seconds, crosshair degrees per second.
const milestones = [
  [0, 15, 5], [10, 12, 12], [25, 10, 25], [50, 8, 45],
  [75, 6, 75], [100, 5, 120], [150, 4, 180], [200, 3, 270],
];

export function difficultyAt(score) {
  const capped = Math.max(0, Math.min(milestones.at(-1)[0], score));
  const index = milestones.findIndex(([points]) => points >= capped && points > 0);
  const lower = milestones[index - 1];
  const upper = milestones[index];
  const fraction = (capped - lower[0]) / (upper[0] - lower[0]);
  const [seconds, spin] = lower
    .slice(1).map((value, column) => value + (upper[column + 1] - value) * fraction);
  return { seconds, spin };
}

export function timeAllowance(score, question) {
  const lengthBonus = Math.max(0, question.expression.length - 12) * 0.029;
  const extra = { equivalence: 1.1, tautology: 0.7, contradiction: 0.7, contingency: 1.0, table: 0.5 };
  const names = question.right ? symbols(question.left, question.right) : symbols(question.left);
  const variablesBonus = Math.max(0, names.length - 1) * 0.28;
  return (difficultyAt(score).seconds + Math.min(5, lengthBonus) + variablesBonus + (extra[question.category] ?? 0)) * 1000;
}

export function createMotion() {
  let previous = 0;
  let angle = 0;
  return (elapsed, difficulty) => {
    const seconds = (elapsed - previous) / 1000;
    previous = elapsed;
    angle = (angle + seconds * difficulty.spin) % 360;
    return angle;
  };
}

export const modes = {
  easy: { time: 1.35, speed: .76, spacing: 1.28 },
  medium: { time: 1, speed: 1, spacing: 1 },
  hard: { time: .8, speed: 1.23, spacing: .78 },
};

export const zombieTimeBonus = 2000;
