import { symbols } from './logic.js';

// Columns: score, seconds, crosshair degrees/sec, target radians/sec, amplitude, spacing, independence.
const milestones = [
  [0, 15, 5, 0.54, 0.17, 2.07, 0],
  [10, 12, 12, 0.76, 0.24, 2.20, 0.08],
  [25, 10, 25, 1.07, 0.34, 2.44, 0.2],
  [50, 8, 45, 1.44, 0.47, 2.81, 0.4],
  [75, 6, 75, 1.73, 0.53, 3.08, 0.57],
  [100, 5, 120, 1.97, 0.60, 3.32, 0.71],
  [150, 4, 180, 2.16, 0.64, 3.61, 0.9],
  [200, 3, 270, 2.32, 0.66, 3.81, 1],
];

export function difficultyAt(score) {
  const capped = Math.max(0, Math.min(milestones.at(-1)[0], score));
  const index = milestones.findIndex(([points]) => points >= capped && points > 0);
  const lower = milestones[index - 1];
  const upper = milestones[index];
  const fraction = (capped - lower[0]) / (upper[0] - lower[0]);
  const [seconds, spin, frequency, amplitude, spacing, independence] = lower
    .slice(1).map((value, column) => value + (upper[column + 1] - value) * fraction);
  return { seconds, spin, frequency, amplitude, spacing, independence };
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
  let phase = 0;
  return (elapsed, difficulty) => {
    const seconds = (elapsed - previous) / 1000;
    previous = elapsed;
    angle = (angle + seconds * difficulty.spin) % 360;
    // Keep the accumulated phase continuous across score changes and long runs.
    phase = (phase + seconds * difficulty.frequency) % (Math.PI * 200);
    return { angle, phase };
  };
}
