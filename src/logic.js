export const variables = ['p', 'q', 'r', 's', 't'];
export const connectives = ['∧', '∨', '⊕', '→', '↔'];

export const atom = (symbol) => ({ type: 'atom', symbol });
export const not = (operand) => ({ type: 'not', operand });
export const binary = (operator, left, right) => ({ type: 'binary', operator, left, right });

export function evaluate(node, assignment = {}) {
  if (node.type === 'atom') {
    const { symbol } = node;
    if (symbol === '1' || symbol === '⊤') return true;
    if (symbol === '0' || symbol === '⊥') return false;
    if (variables.includes(symbol) && typeof assignment[symbol] === 'boolean') {
      return assignment[symbol];
    }
    throw new Error(`Missing Boolean value for ${symbol}`);
  }
  if (node.type === 'not') return !evaluate(node.operand, assignment);
  if (node.type !== 'binary') throw new Error(`Unknown node type ${node.type}`);
  const left = evaluate(node.left, assignment);
  const right = evaluate(node.right, assignment);
  switch (node.operator) {
    case '∧': return left && right;
    case '∨': return left || right;
    case '⊕': return left !== right;
    case '→': return !left || right;
    case '↔': return left === right;
    default: throw new Error(`Unknown connective ${node.operator}`);
  }
}

export function format(node, nested = false) {
  if (node.type === 'atom') return node.symbol;
  if (node.type === 'not') return `¬${format(node.operand, true)}`;
  const expression = `${format(node.left, true)} ${node.operator} ${format(node.right, true)}`;
  return nested ? `(${expression})` : expression;
}

export function symbols(...nodes) {
  const found = new Set();
  function visit(node) {
    if (node.type === 'binary') {
      visit(node.left);
      visit(node.right);
    } else if (node.type === 'not') {
      visit(node.operand);
    } else if (variables.includes(node.symbol)) {
      found.add(node.symbol);
    }
  }
  nodes.forEach(visit);
  return variables.filter((symbol) => found.has(symbol));
}

export function assignments(names) {
  return Array.from({ length: 2 ** names.length }, (_, mask) =>
    Object.fromEntries(names.map((name, index) => [name, Boolean(mask & (1 << index))])),
  );
}

export function formatAssignment(assignment) {
  return Object.entries(assignment).map(([name, value]) => `${name} = ${Number(value)}`).join(', ');
}

export const categoryLabels = {
  basic: '',
  nested: '',
  assignment: '',
  equivalence: 'Are these logically equivalent?',
  tautology: 'Is this a tautology?',
  contradiction: 'Is this a contradiction?',
  contingency: 'Is this a contingency?',
  table: 'Is this truth-table row correct?',
};

export function verifyQuestion({ category, left, right, assignment, proposed, law, difficulty }) {
  const expression = category === 'equivalence'
    ? `${format(left)} ≡ ${format(right)}`
    : format(left);
  let answer;
  let counterexample;
  let explanation;
  switch (category) {
    case 'equivalence': {
      const rows = assignments(symbols(left, right)).map((given) => ({
        given, left: evaluate(left, given), right: evaluate(right, given),
      }));
      const mismatch = rows.find((row) => row.left !== row.right);
      answer = !mismatch;
      counterexample = mismatch?.given;
      explanation = mismatch
        ? `With ${formatAssignment(mismatch.given) || 'these constants'}, the left side gives ${Number(mismatch.left)} and the right side gives ${Number(mismatch.right)}.`
        : `Both sides agree on all ${rows.length} truth-table rows.`;
      break;
    }
    case 'tautology':
    case 'contradiction':
    case 'contingency': {
      const rows = assignments(symbols(left)).map((given) => ({ given, value: evaluate(left, given) }));
      const trueCount = rows.filter((row) => row.value).length;
      const falseCount = rows.length - trueCount;
      answer = { tautology: !falseCount, contradiction: !trueCount, contingency: Boolean(trueCount && falseCount) }[category];
      if (!answer && category === 'tautology') counterexample = rows.find((row) => !row.value).given;
      if (!answer && category === 'contradiction') counterexample = rows.find((row) => row.value).given;
      explanation = `Across all assignments, the expression is true on ${trueCount} of ${rows.length} rows and false on ${falseCount}.`;
      if (counterexample && Object.keys(counterexample).length) {
        explanation += ` For example, try ${formatAssignment(counterexample)}.`;
      }
      break;
    }
    case 'basic':
    case 'nested':
    case 'assignment':
    case 'table': {
      const value = evaluate(left, assignment);
      answer = category === 'table' ? value === proposed : value;
      explanation = `The expression evaluates to ${Number(value)} (${value ? 'TRUE' : 'FALSE'}).`;
      if (category === 'table') explanation += ` The proposed output was ${Number(proposed)}.`;
      break;
    }
    default: throw new Error(`Unknown question category ${category}`);
  }

  const instruction = categoryLabels[category];
  const context = assignment ? `Given ${formatAssignment(assignment)}` : '';
  const prompt = category === 'table' ? `${context}  ·  Proposed output = ${Number(proposed)}` : context;
  const id = [category, expression, prompt].join('|');
  return {
    id, category, expression, instruction, prompt, answer, difficulty, explanation,
    left, right, assignment, proposed, law, counterexample,
  };
}
