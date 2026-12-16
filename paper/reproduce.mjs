// Recalculate the published contingency tables and solve the small finite example.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const groups = load('groups.json');
const answers = load('main.json').flatMap(row => {
  const [family, change, arm, state, correct, old, current, variable, named, n] = row;
  assert.ok(n === 1 || n === 2);
  assert.ok([old, current, variable, named].every(value =>
    state === 'ready' ? typeof value === 'boolean' : value === null));
  return Array(n).fill({ family, change, arm, state, correct, old, current, variable, named });
});
const count = (items, predicate) => items.filter(predicate).length;
const sum = array => array.reduce((l, r) => l + r, 0);

// Each cell is [weight, outcomes of one distinct request]. Identical patterns are pooled.
const requests = groups.inputGroups.flatMap(([weight, outcomes]) => {
  assert.ok(Number.isSafeInteger(weight) && weight > 0 && outcomes.length);
  return Array(weight).fill(outcomes);
});
const trials = requests.flat();
assert.equal(requests.length, groups.distinctInputs);
assert.equal(trials.length, 560);
for (const { group, answers, requests: expected, correct } of groups.cohorts) {
  const samples = trials.filter(([name]) => name === group);
  assert.equal(samples.length, answers);
  assert.equal(sum(samples.map(row => row[3])), correct);
  assert.equal(count(requests, list => list.some(row => row[0] === group)), expected);
}
const repeats = requests.map(list => list.filter(r => r[0] === 'main')).filter(group => group.length);
assert.equal(repeats.length, 96);
assert.ok(repeats.every(pair => pair.length === 2));
assert.equal(count(repeats, ([a,b]) => a[3] !== b[3]), 15);
const mainPattern = (arm,state,pass) => [arm,state,Number(pass)].join('/');
assert.deepEqual(
  answers.map(r => mainPattern(r.arm,r.state,r.correct)).sort(),
  repeats.flat().map(([,arm,state,pass])=>mainPattern(arm,state,pass)).sort()
);
assert.equal(sum(groups.responseFrequencies.map(([n,k]) => n*k)), trials.length);
assert.equal(sum(groups.responseFrequencies.map(([,k]) => k)), 81);
assert.equal(sum(groups.observations.map(row => row.n)), 72);
assert.equal(sum(groups.origins.map(row => row.stale)), 78);
assert.equal(sum(groups.origins.map(row => row.n)), 104);
assert.equal(groups.comparisons.find(row => !row.shouldAccept).selected, 12);
const multiplicities = [1,2,4,6].map(n => count(requests, list => list.length === n));
assert.deepEqual(multiplicities, [112,168,16,8]);
console.log(JSON.stringify({answers: trials.length, distinctRequests: requests.length,
  groupsByMultiplicity: multiplicities, mainPairsWithDifferentScores: 15}));
const delivered = answers.filter(r => r.state === 'ready');
const arms = ['M1','M2','M3','M4'];
for (const family of 'ABCD') {
  for (const change of ['base','rotate','swap','fixed','missing','same']) {
    for (const arm of arms) {
      assert.equal(count(answers, r => r.family === family && r.change === change && r.arm === arm), 2);
    }
  }
}
assert.equal(answers.length, 192);
assert.equal(delivered.length, 146);
const byArm = arms.map(arm => {
  const rows = answers.filter(r => r.arm === arm);
  return { arm, passed: count(rows, r => r.correct),
    deliveredCorrect: count(rows, r => r.correct && r.state === 'ready'),
    deliveredWrong: count(rows, r => !r.correct && r.state === 'ready'),
    withoutD: count(rows, r => r.correct && r.family !== 'D') };
});
assert.deepEqual(byArm.map(x => x.passed), [44, 32, 42, 43]);
assert.deepEqual(byArm.map(x => x.withoutD), [32, 22, 34, 33]);
const rules = {
  all: () => true,
  variable: r => r.variable,
  different: r => !r.old,
  current: r => r.current,
  known: r => r.current || r.old,
  variableInList: r => r.current && r.variable,
  named: r => r.variable && r.named,
};
const screen = rows => Object.entries(rules).map(([rule, allow]) => ({
  rule,
  kept: count(rows, r => r.correct && allow(r)),
  falseRejection: count(rows, r => r.correct && !allow(r)),
  escaped: count(rows, r => !r.correct && allow(r)),
  caught: count(rows, r => !r.correct && !allow(r)),
}));
const results = screen(delivered);
assert.deepEqual(results.map(({ rule, ...x }) => Object.values(x)), [
  [136,0,10,0], [98,38,10,0], [84,52,6,4], [109,27,2,8],
  [136,0,6,4], [79,57,2,8], [75,61,3,7],
]);
assert.equal(count(delivered, r => !r.correct && r.old && r.named), 3);
assert.equal(count(delivered, r => !r.correct && r.old && r.arm === 'M2'), 1);
assert.equal(count(delivered, r => r.old && r.correct && r.change === 'fixed'), 27);
assert.equal(count(delivered, r => r.old && r.correct && r.change === 'same'), 25);
assert.equal(sum(groups.cohorts.map(r => r.answers)), 560);
for (const row of Object.values(groups.transfer)) assert.equal(sum(row), 136);
assert.deepEqual(['direct','relative'].map(k => sum(groups.order.map(r => r[k]))), [63,35]);
console.table(byArm);
console.table(results);
console.table(screen(delivered.filter(r => r.arm !== 'M1')));
console.table(groups.order);

// Enumerate all finite input worlds. A mask bit denotes a legal plan.
// A test is a nonempty conjunction of allowed positive substrings or one exact equality.
const strings = ['a','b','ab'];
function capabilities(labels, equality) {
  const levels = [];
  for (const x of strings) for (const y of strings) for (const z of strings) {
    const outputs = [x,y,z];
    const indistinguishable = outputs.some((v,i) =>
      outputs.some((w,j) => v === w && labels[i] !== labels[j]));
    for (const command of ['', 'a', 'ab']) {
      const allowed = strings.filter(w => !command.includes(w));
      let expressed = false;
      for (let mask = 1; mask < (1 << allowed.length); mask++) {
        const chosen = allowed.filter((_, i) => mask & (1 << i));
        if (equality && chosen.length !== 1) continue;
        const matches = text => equality ? text === chosen[0] : chosen.every(w => text.includes(w));
        if (outputs.every((v, i) => matches(v) === labels[i])) expressed = true;
      }
      levels.push(indistinguishable ? 0 : expressed ? 2 : 1);
    }
  }
  return levels;
}

function census(equality) {
  const counts = [0,0,0,0,0];
  let secondOnly = 0;
  for (let pattern = 1; pattern < 7; pattern++) {
    const levels = capabilities([1,2,4].map(bit => Boolean(pattern & bit)), equality);
    for (let l = 0; l < 4; l++) for (let r = 0; r < 4; r++) {
      const common = l & r;
      for (const a of levels) for (const b of levels) {
        if (l === 0 || r === 0) counts[0]++;
        else if (!common) counts[1]++;
        else counts[2 + Math.max(common & 1 ? a : -1, common & 2 ? b : -1)]++;
        if (common === 3 && a < 2 && b === 2) secondOnly++;
      }
    }
  }
  return { counts, total: sum(counts), secondOnly };
}
let emptyIntersections = 0;
for (let left = 0; left < 256; left++) for (let right = 0; right < 256; right++) {
  if (!(left & right)) emptyIntersections++;
}
assert.equal(emptyIntersections, 3 ** 8);
assert.equal(sum(Object.values(groups.trial).map(row => row.received)), 25);
assert.ok(groups.controls.every(row => row.caught - row.false_alarm_pair === row.matched));
assert.deepEqual(groups.controls.map(row => row.matched), [15,25,50,60,85,0]);
assert.deepEqual(groups.domains.filter(row => row.rule === 'relation').map(row => row.accepted_invalid), [0,5,2,8]);
assert.deepEqual(groups.domains.filter(row => row.rule === 'source').map(row => row.accepted_invalid), [0,0,0,0]);
assert.equal(sum(groups.types.map(row => row.n)), 180);
const inclusion = census(false);
const equality = census(true);
assert.deepEqual(inclusion.counts, [275562,78732,143370,86406,45786]);
assert.equal(inclusion.secondOnly, 4962);
assert.deepEqual(equality.counts, [275562,78732,143370,75372,56820]);
console.log(JSON.stringify({ emptyIntersections, inclusion, equality }, null, 2));
console.log('Public tables and finite examples verified. Source collection and live execution are outside this check.');
