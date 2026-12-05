import { atom, binary, not, verifyQuestion } from './logic.js';

const zero = atom('0');
const one = atom('1');
const p = atom('p');
const q = atom('q');
const r = atom('r');

function lesson(title, hint, summary, left, options = {}) {
  return { title, hint, summary, ...verifyQuestion({ category: 'basic', left, difficulty: 0, ...options }) };
}

export const lessons = [
  lesson('Aim and shoot', 'Move your mouse to aim, then left-click TRUE or FALSE. ⊤ and 1 mean true. ⊥ and 0 mean false. Right-click to reload. Esc pauses.',
    '⊤ is true. You can take your time and reload as often as you need.', atom('⊤')),
  lesson('Negation', '¬ flips the value immediately after it. Work out anything inside parentheses first.',
    'The part inside parentheses is 1 ∧ 0, which is false. ¬ flips it to true.', not(binary('∧', one, zero))),
  lesson('Conjunction', '∧ means AND. It is true only when both sides are true.',
    'One side is 0, so the AND is false.', binary('∧', one, zero)),
  lesson('Disjunction', '∨ means inclusive OR. It is true when either side, or both sides, are true.',
    'Both sides are 1, so inclusive OR is true.', binary('∨', one, one)),
  lesson('Exclusive OR', '⊕ means XOR. It is true when exactly one side is true.',
    'Both sides are true, so XOR is false.', binary('⊕', one, one)),
  lesson('Implication', 'p → q is false only when its left side is true and its right side is false.',
    'The left side is 1 and the right side is 0. That is the false case for implication.', binary('→', one, zero)),
  lesson('Biconditional', '↔ means “if and only if.” It is true when its two sides have the same value.',
    'Both sides are 0, so their biconditional is true.', binary('↔', zero, zero)),
  lesson('Variables and grouping', 'Replace each letter using the given row. Work from the innermost parentheses outward.',
    'p ∧ q gives 0. Then 0 ∨ r gives 1.', binary('∨', binary('∧', p, q), r),
    { category: 'assignment', assignment: { p: true, q: false, r: true } }),
  lesson('Truth-table rows', 'Evaluate the expression with the given values, then check whether it matches the proposed output.',
    '1 → 0 gives 0, so a proposed output of 1 is wrong.', binary('→', p, q),
    { category: 'table', assignment: { p: true, q: false }, proposed: true }),
  lesson('Logical equivalence', '≡ asks whether both expressions agree on every assignment. One counterexample disproves equivalence.',
    'When p = 0 and q = 1, p → q is true and q → p is false. They are not equivalent.', binary('→', p, q),
    { category: 'equivalence', right: binary('→', q, p) }),
  lesson('De Morgan’s law', 'Negating an AND is equivalent to negating each term and joining them with OR.',
    'Both sides are false only when p and q are both true. The other form is ¬(p ∨ q) ≡ ¬p ∧ ¬q.', not(binary('∧', p, q)),
    { category: 'equivalence', right: binary('∨', not(p), not(q)), law: 'De Morgan’s laws' }),
  lesson('Identity and domination', 'AND with ⊤ and OR with ⊥ keep the original value. AND with ⊥ always gives false. OR with ⊤ always gives true.',
    'OR with ⊤ gives true even when p is false. It is not equivalent to p.', binary('∨', p, atom('⊤')),
    { category: 'equivalence', right: p }),
  lesson('Idempotence and double negation', 'Repeating a proposition with AND or OR keeps its value. Negating a proposition twice also keeps its value.',
    'The left side simplifies to p by idempotence. The right side simplifies to p by double negation.', binary('∧', p, p),
    { category: 'equivalence', right: not(not(p)) }),
  lesson('Commutativity and associativity', 'For AND and OR, swap the operands or move parentheses within a chain of the same connective.',
    'Regroup the OR chain and swap p and q. The truth value stays the same.', binary('∨', binary('∨', p, q), r),
    { category: 'equivalence', right: binary('∨', q, binary('∨', p, r)) }),
  lesson('Distributivity and absorption', 'AND distributes over OR, and OR over AND. Absorption gives p ∧ (p ∨ q) ≡ p and p ∨ (p ∧ q) ≡ p.',
    'Distributing p gives (p ∧ q) ∨ (p ∧ r). Both sides need p and at least one of q or r.', binary('∧', p, binary('∨', q, r)),
    { category: 'equivalence', right: binary('∨', binary('∧', p, q), binary('∧', p, r)) }),
  lesson('Rewriting implication', 'p → q is equivalent to ¬p ∨ q. Its contrapositive ¬q → ¬p is also equivalent.',
    'Both implication and its contrapositive are false on the same row, where p is true and q is false.', binary('→', p, q),
    { category: 'equivalence', right: binary('→', not(q), not(p)) }),
  lesson('Expanding ↔ and ⊕', 'A biconditional is true when both implications hold. XOR is true when one side holds and the other does not.',
    'This expansion describes XOR. When both sides are true, XOR is false while the biconditional is true.', binary('↔', p, q),
    { category: 'equivalence', right: binary('∨', binary('∧', p, not(q)), binary('∧', not(p), q)) }),
  lesson('Tautologies', 'A tautology is true for every possible assignment.',
    'By the law of excluded middle, either p or ¬p is true. The OR is always true.', binary('∨', p, not(p)), { category: 'tautology' }),
  lesson('Contradictions', 'A contradiction is false for every possible assignment.',
    'By the law of non-contradiction, p and ¬p cannot both be true. Their AND is always false.', binary('∧', p, not(p)), { category: 'contradiction' }),
  lesson('Contingencies', 'A contingency is true on some assignments and false on others.',
    'p ∧ q is true when both are true, and false when either is false. You are ready for the timed mode.', binary('∧', p, q), { category: 'contingency' }),
];
