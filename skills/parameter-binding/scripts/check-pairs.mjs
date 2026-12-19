import { InputError, readCases } from './input.mjs';
import { isDeepStrictEqual as equal } from 'node:util';
import { pathToFileURL } from 'node:url';

const contains = (set, value) => set.some(entry => equal(entry, value));
const subset = (a, b) => a.every(value => contains(b, value));

function evaluate(side, path) {
  if (!Array.isArray(side?.allowed) || !side.allowed.length) {
    throw new Error('At ' + path + '/allowed, expected a nonempty array of allowed complete outcomes.');
  }
  const observation = side.observed;
  if (!['value', 'rejected', 'unobserved', 'unresolved'].includes(observation?.state)) {
    throw new Error('At ' + path + '/observed/state, expected one of value, rejected, unobserved, or unresolved.');
  }
  if (Object.hasOwn(observation, 'value') !== (observation.state === 'value')) {
    throw new Error('At ' + path + '/observed, provide value if and only if state is value.');
  }
  if (observation.state !== 'value') return observation.state;
  return contains(side.allowed, observation.value) ? 'correct' : 'wrong';
}

export function compare(pairs) {
  if (!Array.isArray(pairs) || pairs.length === 0) throw new Error('Expected a nonempty JSON array of comparison pairs.');
  const seen = new Set();
  const sides = { correct: 0, wrong: 0, unresolved: 0, rejected: 0, unobserved: 0 };
  const results = pairs.map((pair, index) => {
    const path = '/' + index;
    if (typeof pair?.id !== 'string' || !pair.id.trim() || seen.has(pair.id)) {
      throw new Error('At ' + path + '/id, expected a unique nonempty string identifier.');
    }
    seen.add(pair.id);
    const { left, right, relation } = pair;
    const a = evaluate(left, path + '/left');
    const b = evaluate(right, path + '/right');
    if (relation === 'change') {
      if (left.allowed.some(v => contains(right.allowed, v))) {
        throw new Error('At ' + path + ', relation is change, so left.allowed and right.allowed must be disjoint.');
      }
    } else if (relation === 'preserve') {
      if (!(subset(left.allowed, right.allowed) && subset(right.allowed, left.allowed))) {
        throw new Error('At ' + path + ', relation is preserve, so left.allowed and right.allowed must be equal sets.');
      }
    } else {
      throw new Error('At ' + path + '/relation, expected change or preserve.');
    }
    sides[a]++;
    sides[b]++;
    const matched = a === 'correct' && b === 'correct'
      && equal(left.observed.value, right.observed.value) === (relation === 'preserve');
    return { index, left: a, right: b, matched };
  });
  return { pairs: results.length, matched: results.filter(r => r.matched).length, sides, results };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  let input;
  try {
    if (process.argv.length !== 3) throw new Error();
    input = readCases(process.argv[2]);
  } catch (error) {
    console.error(error instanceof InputError ? error.message : 'Provide one readable UTF-8 JSON file path.');
    process.exitCode = 2;
  }
  if (!process.exitCode) {
    try {
      const result = compare(input);
      console.log(JSON.stringify(result, null, 2));
      if (result.matched !== result.pairs) process.exitCode = 1;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
