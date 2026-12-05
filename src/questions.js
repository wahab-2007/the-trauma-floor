import { assignments, atom, binary, connectives, evaluate, not, symbols, variables, verifyQuestion } from './logic.js';

const and = (p, q) => binary('∧', p, q);
const or = (p, q) => binary('∨', p, q);
const implies = (p, q) => binary('→', p, q);
const trueValue = atom('⊤');
const falseValue = atom('⊥');

export const laws = [
  ['Identity', (p) => [and(p, trueValue), p]],
  ['Identity', (p) => [or(p, falseValue), p]],
  ['Domination', (p) => [or(p, trueValue), trueValue]],
  ['Domination', (p) => [and(p, falseValue), falseValue]],
  ['Idempotence', (p) => [or(p, p), p]],
  ['Idempotence', (p) => [and(p, p), p]],
  ['Double negation', (p) => [not(not(p)), p]],
  ['Commutativity', (p, q) => [and(p, q), and(q, p)]],
  ['Commutativity', (p, q) => [or(p, q), or(q, p)]],
  ['Associativity', (p, q, r) => [and(and(p, q), r), and(p, and(q, r))]],
  ['Associativity', (p, q, r) => [or(or(p, q), r), or(p, or(q, r))]],
  ['Distributivity', (p, q, r) => [and(p, or(q, r)), or(and(p, q), and(p, r))]],
  ['Distributivity', (p, q, r) => [or(p, and(q, r)), and(or(p, q), or(p, r))]],
  ['Absorption', (p, q) => [and(p, or(p, q)), p]],
  ['Absorption', (p, q) => [or(p, and(p, q)), p]],
  ['De Morgan’s laws', (p, q) => [not(and(p, q)), or(not(p), not(q))]],
  ['De Morgan’s laws', (p, q) => [not(or(p, q)), and(not(p), not(q))]],
  ['Excluded middle', (p) => [or(p, not(p)), trueValue]],
  ['Non-contradiction', (p) => [and(p, not(p)), falseValue]],
  ['Implication elimination', (p, q) => [implies(p, q), or(not(p), q)]],
  ['Contraposition', (p, q) => [implies(p, q), implies(not(q), not(p))]],
  ['Biconditional expansion', (p, q) => [binary('↔', p, q), and(implies(p, q), implies(q, p))]],
  ['XOR expansion', (p, q) => [binary('⊕', p, q), or(and(p, not(q)), and(not(p), q))]],
  ['Distribution of implication', (p, q, r) => [and(implies(p, q), implies(p, r)), implies(p, and(q, r))]],
];

const categories = [
  ['basic', 'nested', 'assignment', 'table'],
  ['basic', 'nested', 'assignment', 'table', 'equivalence', 'tautology', 'contradiction', 'contingency'],
  ['nested', 'assignment', 'table', 'equivalence', 'tautology', 'contradiction', 'contingency'],
  ['nested', 'assignment', 'table', 'equivalence', 'tautology', 'contradiction', 'contingency'],
];
const constants = ['0', '1', '⊥', '⊤'];
const pick = (items, rng) => items[Math.floor(rng() * items.length)];

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function expression(alphabet, depth, rng) {
  if (!depth) return atom(pick(alphabet, rng));
  if (rng() < 0.22) return not(expression(alphabet, depth - 1, rng));
  const leftDepth = rng() < 0.55 ? depth - 1 : 0;
  return binary(pick(connectives, rng), expression(alphabet, leftDepth, rng), expression(alphabet, depth - 1, rng));
}

function candidate(difficulty, category, desired, rng) {
  const names = variables.slice(0, difficulty + 2);
  const alphabet = [...names, ...constants];
  let left;
  let right;
  let law;
  let assignment;
  let proposed;

  switch (category) {
    case 'basic': {
      const first = atom(pick(constants, rng));
      const second = atom(pick(constants, rng));
      const a = rng() < 0.45 ? not(first) : first;
      const b = rng() < 0.45 ? not(second) : second;
      left = rng() < 0.09 ? not(a) : binary(pick(connectives, rng), a, b);
      break;
    }
    case 'nested':
      left = expression(constants, difficulty + 2, rng);
      break;
    case 'assignment':
    case 'table': {
      left = expression(alphabet, difficulty + 1, rng);
      if (!symbols(left).length) left = binary(pick(connectives, rng), atom(pick(names, rng)), left);
      assignment = pick(assignments(symbols(left)), rng);
      if (category === 'table') proposed = desired === evaluate(left, assignment);
      break;
    }
    case 'equivalence': {
      const [name, expand] = pick(laws, rng);
      const term = () => expression(names, Math.floor(rng() * difficulty), rng);
      [left, right] = expand(term(), term(), term());
      law = name;
      if (!desired) {
        right = pick([not(right), implies(right, term()), and(right, term()), or(right, term()), term()], rng);
        law = undefined;
      }
      break;
    }
    case 'tautology':
    case 'contradiction':
    case 'contingency': {
      const term = expression(names, difficulty, rng);
      const other = expression(alphabet, difficulty, rng);
      const tautology = pick([or(term, not(term)), implies(term, term), implies(and(term, other), term)], rng);
      const contradiction = pick([and(term, not(term)), not(tautology), and(implies(term, other), and(term, not(other)))], rng);
      const contingent = pick([term, implies(term, other), and(term, other), or(term, other)], rng);
      left = {
        tautology: desired ? tautology : pick([contingent, contradiction], rng),
        contradiction: desired ? contradiction : pick([contingent, tautology], rng),
        contingency: desired ? contingent : pick([tautology, contradiction], rng),
      }[category];
      break;
    }
  }
  return verifyQuestion({ category, left, right, assignment, proposed, law, difficulty });
}

export function generateQuestion(difficulty, rng = Math.random, desired = rng() < 0.5, seen = new Set(), category) {
  const options = categories[difficulty];
  for (let attempt = 0; attempt < 350; attempt += 1) {
    const question = candidate(difficulty, category ?? pick(options, rng), desired, rng);
    if (question.answer === desired && !seen.has(question.id)) return question;
  }
  return undefined;
}

let bank;
export function questionBank() {
  if (bank) return bank;
  const rng = seededRandom(0x5eaf2003);
  const seen = new Set();
  const fixed = [];
  for (const [difficulty, options] of categories.entries()) {
    for (const desired of [false, true]) {
      for (let index = 0; index < 288; index += 1) {
        const category = options[index % options.length];
        const question = generateQuestion(difficulty, rng, desired, seen, category)
          ?? generateQuestion(difficulty, rng, desired, seen);
        if (!question) throw new Error('Could not fill the question bank');
        fixed.push(question);
        seen.add(question.id);
      }
    }
  }
  bank = fixed;
  return bank;
}

export function createQuestionSource(rng = Math.random) {
  const seen = new Set();
  const pools = Array.from({ length: 4 }, () => [[], []]);
  for (const question of questionBank()) pools[question.difficulty][Number(question.answer)].push(question);
  let balance = 0;
  return (score) => {
    const expectedDifficulty = Math.min(3, score / 22);
    const difficulty = Math.min(3, Math.floor(expectedDifficulty + rng()));
    const desired = rng() < Math.max(0.3, Math.min(0.7, 0.5 - balance * 0.035));
    const pool = pools[difficulty][Number(desired)];
    const fresh = () => generateQuestion(difficulty, rng, desired, seen);
    let question = rng() < 0.28 ? fresh() : undefined;
    while (!question && pool.length) {
      const index = Math.floor(rng() * pool.length);
      const item = pool[index];
      pool[index] = pool.at(-1);
      pool.pop();
      if (!seen.has(item.id)) question = item;
    }
    question ??= fresh() ?? generateQuestion(difficulty, rng, !desired, seen);
    // Runs can continue after exhausting this tier's currently available variations.
    question ??= generateQuestion(difficulty, rng, desired);
    seen.add(question.id);
    balance += question.answer ? 1 : -1;
    return question;
  };
}
