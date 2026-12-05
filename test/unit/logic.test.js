import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atom, binary, connectives, evaluate, not, variables, verifyQuestion } from '../../src/logic.js';
import { createQuestionSource, generateQuestion, laws, questionBank, seededRandom } from '../../src/questions.js';

const truth = {
  '∧': [0, 0, 0, 1],
  '∨': [0, 1, 1, 1],
  '⊕': [0, 1, 1, 0],
  '→': [1, 1, 0, 1],
  '↔': [1, 0, 0, 1],
};
const rows = Array.from({ length: 32 }, (_, row) => Object.fromEntries(
  variables.map((name, index) => [name, Boolean((row >> index) & 1)]),
));

function oracle(node, row) {
  if (node.type === 'not') return Number(!oracle(node.operand, row));
  if (node.type === 'binary') return truth[node.operator][2 * oracle(node.left, row) + oracle(node.right, row)];
  return { '⊤': 1, '⊥': 0, 0: 0, 1: 1 }[node.symbol] ?? Number(row[node.symbol]);
}

function verify(question) {
  let expected;
  if (question.category === 'equivalence') {
    expected = rows.every((row) => oracle(question.left, row) === oracle(question.right, row));
    if (!expected) {
      assert.ok(question.counterexample, question.id);
      assert.notEqual(oracle(question.left, question.counterexample), oracle(question.right, question.counterexample));
    }
  } else if (['tautology', 'contradiction', 'contingency'].includes(question.category)) {
    const outputs = new Set(rows.map((row) => oracle(question.left, row)));
    expected = { tautology: !outputs.has(0), contradiction: !outputs.has(1), contingency: outputs.size === 2 }[question.category];
    if (!expected && question.category !== 'contingency') {
      assert.equal(oracle(question.left, question.counterexample), Number(question.category === 'contradiction'));
    }
  } else {
    const value = Boolean(oracle(question.left, question.assignment));
    expected = question.category === 'table' ? value === question.proposed : value;
  }
  assert.equal(question.answer, expected, question.id);
  assert.ok(question.explanation);
  assert.ok(question.difficulty >= 0 && question.difficulty <= 3);
}

test('every connective, both constant notations, and missing assignments', () => {
  for (const op of connectives) {
    for (const left of [0, 1]) {
      for (const right of [0, 1]) {
        assert.equal(evaluate(binary(op, atom(String(left)), atom(String(right)))), Boolean(truth[op][2 * left + right]));
      }
    }
  }
  for (const [symbol, value] of Object.entries({ '⊤': true, '⊥': false, 0: false, 1: true })) {
    assert.equal(evaluate(atom(symbol)), value);
    assert.equal(evaluate(not(atom(symbol))), !value);
  }
  assert.throws(() => evaluate(atom('p')), /Missing Boolean/);
});

test('every equivalence-law template and a false converse', () => {
  for (const [law, expand] of laws) {
    const [left, right] = expand(atom('p'), not(atom('q')), binary('∧', atom('s'), atom('t')));
    const question = verifyQuestion({ category: 'equivalence', left, right, law, difficulty: 2 });
    verify(question);
    assert.equal(question.answer, true, law);
  }
  const p = atom('p');
  const q = atom('q');
  const question = verifyQuestion({
    category: 'equivalence', left: binary('→', p, q), right: binary('→', q, p), difficulty: 1,
  });
  verify(question);
  assert.equal(question.answer, false);
});

test('validate all 2,304 fixed questions and every category with a separate truth-table oracle', () => {
  const bank = questionBank();
  assert.equal(bank.length, 2304);
  assert.equal(new Set(bank.map((q) => q.id)).size, bank.length);
  assert.equal(bank.filter((q) => q.answer).length, bank.length / 2);
  assert.equal(new Set(bank.map((q) => q.category)).size, 8);
  for (const [name] of laws) assert.ok(bank.some((question) => question.law === name), name);
  for (const question of bank) verify(question);
});

test('validate 12,000 procedural questions and thousands of variations outside the fixed bank', () => {
  const rng = seededRandom(0xdec52003);
  const fixed = new Set(questionBank().map((q) => q.id));
  const fresh = new Set();
  let positives = 0;
  for (let index = 0; index < 12_000; index += 1) {
    const question = generateQuestion(index % 4, rng);
    assert.ok(question);
    verify(question);
    if (!fixed.has(question.id)) fresh.add(question.id);
    positives += Number(question.answer);
  }
  assert.ok(fresh.size > 2500, `observed ${fresh.size} fresh variations`);
  assert.ok(positives / 12_000 > 0.46 && positives / 12_000 < 0.54, `observed ${positives} TRUE answers`);
});

test('a run does not repeat questions and retains a balanced answer distribution', () => {
  const next = createQuestionSource(seededRandom(274659));
  const questions = Array.from({ length: 400 }, (_, score) => next(score));
  assert.equal(new Set(questions.map((q) => q.id)).size, questions.length);
  const correct = questions.filter((q) => q.answer).length;
  assert.ok(correct > 175 && correct < 225);
});
