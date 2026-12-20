// Schedule, score and test the study. The unit of every comparison is the task: one case with its
// two beds. A task succeeds in an arm when the first delivery is right on both beds.
import { createHash } from 'node:crypto';
import { classify, deliver, succeeded } from './deliver.mjs';
import { ARMS } from './prompt.mjs';
import { FAMILIES, generate, label } from './tasks.mjs';

export class DesignError extends Error {}
const fail = (message) => {
  throw new DesignError(message);
};

export function validateDesign(design) {
  if (!design || typeof design !== 'object' || Array.isArray(design)) fail('设计文件必须是对象。');
  if (typeof design.seed !== 'string' || !design.seed) fail('seed 必须是非空字符串。正式试验的种子在预注册合并后才能填。');
  if (!Number.isSafeInteger(design.tasksPerFamily) || design.tasksPerFamily < 1 || design.tasksPerFamily > 99) fail('tasksPerFamily 必须是 1 到 99 的整数。');
  if (!Array.isArray(design.arms) || !design.arms.length || new Set(design.arms).size !== design.arms.length || !design.arms.every((arm) => ARMS.includes(arm))) fail(`arms 只能取 ${ARMS.join('、')}，不能重复。`);
  if (design.families !== undefined && !(Array.isArray(design.families) && design.families.length && design.families.every((id) => FAMILIES.some((family) => family.id === id)))) fail('families 只能取出题器里的任务族。');
  if (!(design.margin > 0 && design.margin < 1)) fail('margin 必须在 0 和 1 之间。');
  if (!(design.alpha > 0 && design.alpha < 1)) fail('alpha 必须在 0 和 1 之间。');
  // Two optional planning figures. Neither touches a request or a score.
  if (design.labelAudit !== undefined && !(Number.isSafeInteger(design.labelAudit?.tasks) && design.labelAudit.tasks >= 1)) fail('labelAudit.tasks 必须是正整数。');
  if (design.budget !== undefined && !(design.budget?.usd > 0 && Number.isSafeInteger(design.budget.pilotRuns) && design.budget.pilotRuns >= 0)) fail('budget 需要正数 usd 和非负整数 pilotRuns。');
  return design;
}

export const tasksOf = (design) => generate(design.seed, design.tasksPerFamily, design.families);
export const trialId = (task, arm, side) => [task, ...arm.split('/'), side].join('__');

// The order comes from the seed alone, so anyone can recompute it and nobody chooses it.
export function schedule(design, tasks = tasksOf(validateDesign(design))) {
  const trials = [];
  for (const task of tasks) for (const arm of design.arms) for (const side of ['a', 'b']) trials.push({ id: trialId(task.id, arm, side), task: task.id, arm, side });
  const rank = (id) => createHash('sha256').update(`${design.seed}\0${id}`).digest('hex');
  return trials.sort((x, y) => (rank(x.id) < rank(y.id) ? -1 : 1)).map((trial, index) => ({ order: index + 1, ...trial }));
}

export const labelsOf = (tasks) => Object.fromEntries(tasks.flatMap((task) => ['a', 'b'].map((side) => [`${task.id}__${side}`, label(task, side)])));

// Paired binary outcomes on n tasks: b tasks succeed only in the first arm, c only in the second.
// The exact two-sided sign test on the tasks that tell the two arms apart. It is the test of
// paper/study.mjs, written out here so that everything a score depends on sits under compile/;
// the test suite holds the two to the same values.
export function signTest(b, c) {
  const n = b + c;
  if (!n) return 1;
  let tail = 0;
  let term = 1; // C(n, 0)
  for (let i = 0; i <= Math.min(b, c); i++) {
    if (i > 0) term = (term * (n - i + 1)) / i;
    tail += term;
  }
  return Math.min(1, (2 * tail) / 2 ** n);
}

// Tango's score statistic (1998) for the hypothesis that the first arm's success rate minus the
// second's equals delta. Its variance is taken where the hypothesis holds, at the constrained
// maximum-likelihood estimate q of the chance that a task succeeds only in the second arm.
export function tangoScore(b, c, n, delta) {
  const B = -b - c + (2 * n - b + c) * delta;
  const C = -c * delta * (1 - delta);
  const q = (Math.sqrt(Math.max(B * B - 8 * n * C, 0)) - B) / (4 * n);
  const variance = n * (2 * q + delta * (1 - delta));
  return variance > 0 ? (b - c - n * delta) / Math.sqrt(variance) : 0;
}

// The interval the score statistic gives for the difference, two-sided, 95% by default. It is
// approximate and is reported as a description; the decision is taken by the exact test below.
export function scoreInterval(b, c, n, z = 1.959964) {
  const where = (target) => {
    let low = -1;
    let high = 1;
    for (let i = 0; i < 60; i++) {
      const middle = (low + high) / 2;
      if (tangoScore(b, c, n, middle) > target) low = middle;
      else high = middle;
    }
    return (low + high) / 2;
  };
  return { lower: where(z), upper: where(-z) };
}

const logFactorials = (n) => {
  const out = [0];
  for (let i = 1; i <= n; i++) out[i] = out[i - 1] + Math.log(i);
  return out;
};
const times = (count, probability) => (count === 0 ? 0 : count * Math.log(probability));

// Clopper and Pearson's interval for a binomial probability after k of n, each tail at most half of gamma.
export function clopperPearson(k, n, gamma) {
  const f = logFactorials(n);
  // The chance of a count between from and to. Each tail is summed directly, so a small one keeps its digits.
  const between = (from, to, probability) => {
    let sum = 0;
    for (let i = from; i <= to; i++) sum += Math.exp(f[n] - f[i] - f[n - i] + times(i, probability) + times(n - i, 1 - probability));
    return sum;
  };
  // The bracket around the largest probability for which holds(probability) is still true; holds is true near 0.
  const edge = (holds) => {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 60; i++) {
      const middle = (low + high) / 2;
      if (holds(middle)) low = middle;
      else high = middle;
    }
    return [low, high];
  };
  // Each end is taken on the outside of its bracket, so the interval is never too narrow.
  const lower = k === 0 ? 0 : edge((probability) => between(k, n, probability) <= gamma / 2)[0];
  const upper = k === n ? 1 : edge((probability) => between(0, k, probability) > gamma / 2)[1];
  return [lower, upper];
}

// An exact test of non-inferiority: is the first arm worse than the second by margin or more?
// Tables are ordered by the score statistic. On the edge of that hypothesis one number stays
// unknown, the chance q that a task succeeds only in the second arm, and a p-value has to hold
// whatever it is. Following Berger and Boos (1994), the tail probability is maximized over a
// 1 - GAMMA confidence interval for q, read off the number of tasks on which the arms differ
// (which is binomial), and GAMMA is added. The maximum is taken on GRID steps and at the ends of
// each interval. tests/compile-study.test.mjs checks the level over the whole hypothesis.
export const GAMMA = 0.0001;
const GRID = 2000;
const exactTables = new Map();
function exactTable(n, margin) {
  const key = `${n}/${margin}`;
  if (exactTables.has(key)) return exactTables.get(key);
  const f = logFactorials(n);
  const tables = [];
  for (let b = 0; b <= n; b++) for (let c = 0; b + c <= n; c++) tables.push({ b, c, t: tangoScore(b, c, n, -margin) });
  tables.sort((x, y) => y.t - x.t);
  const coefficient = tables.map(({ b, c }) => f[n] - f[b] - f[c] - f[n - b - c]);
  // On the edge the first arm alone succeeds with chance q - margin, so q runs from margin to (1 + margin) / 2.
  const [least, most] = [margin, (1 + margin) / 2];
  const range = [];
  for (let differing = 0; differing <= n; differing++) {
    const [low, high] = clopperPearson(differing, n, GAMMA);
    range.push([Math.max(least, (low + margin) / 2), Math.min(most, (high + margin) / 2)]);
  }
  const points = new Set();
  for (let k = 0; k <= GRID; k++) points.add(least + ((most - least) * k) / GRID);
  for (const [low, high] of range) if (low <= high) points.add(low).add(high);
  const worst = new Float64Array(tables.length);
  for (const q of points) {
    const onlyFirst = Math.max(q - margin, 0);
    const alike = Math.max(1 - 2 * q + margin, 0);
    let tail = 0;
    for (let i = 0; i < tables.length; ) {
      let j = i;
      // Tables with the same statistic enter the tail together.
      for (; j < tables.length && tables[i].t - tables[j].t < 1e-9; j++) tail += Math.exp(coefficient[j] + times(tables[j].b, onlyFirst) + times(tables[j].c, q) + times(n - tables[j].b - tables[j].c, alike));
      for (let m = i; m < j; m++) {
        const [low, high] = range[tables[m].b + tables[m].c];
        if (q >= low && q <= high && tail > worst[m]) worst[m] = tail;
      }
      i = j;
    }
  }
  const p = new Map(tables.map((table, index) => [table.b * (n + 1) + table.c, Math.min(1, worst[index] + GAMMA)]));
  exactTables.set(key, p);
  return p;
}
export const nonInferiorityP = (b, c, n, margin) => exactTable(n, margin).get(b * (n + 1) + c);

export function nonInferiority(b, c, n, margin) {
  return { difference: (b - c) / n, ...scoreInterval(b, c, n), statistic: tangoScore(b, c, n, -margin), p: nonInferiorityP(b, c, n, margin) };
}

// Holm's step-down over named p-values: the smallest is held to alpha / m, the next to alpha / (m - 1), and so on.
export function holm(named, alpha) {
  const sorted = Object.entries(named).sort((x, y) => x[1] - y[1]);
  const out = {};
  let open = true;
  sorted.forEach(([name, p], index) => {
    const threshold = alpha / (sorted.length - index);
    open = open && p <= threshold;
    out[name] = { p, threshold, rejected: open };
  });
  return out;
}

const blank = () => ({ correct: 0, correct_clarification: 0, wrong: 0, critical: 0, unneeded_stop: 0, unfinished: 0 });
const round = (value) => Number(value.toFixed(4));
const small = (p) => Number(p.toPrecision(3));

export function score(design, responses, lowerers) {
  validateDesign(design);
  const tasks = tasksOf(design);
  const trials = schedule(design, tasks);
  const known = new Set(trials.map((trial) => trial.id));
  for (const id of Object.keys(responses)) if (!known.has(id)) fail(`结果里有计划外的试次 ${id}。`);
  const byTask = new Map(tasks.map((task) => [task.id, task]));
  const labels = labelsOf(tasks);
  const outcomes = {};
  for (const trial of trials) {
    const task = byTask.get(trial.task);
    // A trial with no answer stays in every denominator as unfinished.
    const first = Object.hasOwn(responses, trial.id) ? deliver(task, trial.side, trial.arm, responses[trial.id], lowerers) : { state: 'unfinished', reason: 'no_answer' };
    outcomes[trial.id] = { first, category: classify(first, labels[`${trial.task}__${trial.side}`]) };
  }
  const other = { a: 'b', b: 'a' };
  const arms = {};
  const pair = {}; // arm => task => both sides right
  for (const arm of design.arms) {
    const sides = blank();
    const families = {};
    const stops = { model: 0, program: 0 };
    const unfinishedBy = {};
    const routes = { escaped: 0, leaked: 0, inconsistent: 0, of: 0 };
    const record = { exact: 0, unsound: 0, incomplete: 0, of: 0 };
    const portable = { answers: 0, rightElsewhere: 0, oneAnswerBothSides: 0, tasks: 0 };
    pair[arm] = {};
    for (const task of tasks) {
      const family = (families[task.family] ??= { tasks: 0, bothSides: 0, sides: 0, sidesRight: 0 });
      let both = true;
      let carried = false;
      for (const side of ['a', 'b']) {
        const { first, category } = outcomes[trialId(task.id, arm, side)];
        sides[category]++;
        family.sides++;
        if (succeeded(category)) family.sidesRight++;
        else both = false;
        if (first.state === 'clarify') stops[first.by]++;
        if (first.state === 'unfinished') unfinishedBy[first.reason] = (unfinishedBy[first.reason] ?? 0) + 1;
        if (first.state === 'value') {
          routes.of++;
          if (first.escaped) routes.escaped++;
          if (first.leaked) routes.leaked++;
          if (!first.consistent) routes.inconsistent++;
          record.of++;
          if (first.recordSound && first.recordComplete) record.exact++;
          if (!first.recordSound) record.unsound++;
          if (!first.recordComplete) record.incomplete++;
        }
        // The same answer, delivered on the other bed with no further model call.
        const text = responses[trialId(task.id, arm, side)];
        if (text !== undefined) {
          portable.answers++;
          const elsewhere = classify(deliver(task, other[side], arm, text, lowerers), labels[`${task.id}__${other[side]}`]);
          if (succeeded(elsewhere)) portable.rightElsewhere++;
          if (side === 'a' && succeeded(category) && succeeded(elsewhere)) carried = true;
        }
      }
      family.tasks++;
      if (both) family.bothSides++;
      portable.tasks++;
      if (carried) portable.oneAnswerBothSides++;
      pair[arm][task.id] = both;
    }
    const confirmatory = tasks.filter((task) => task.confirmatory);
    arms[arm] = {
      sides,
      tasks: tasks.length,
      bothSides: tasks.filter((task) => pair[arm][task.id]).length,
      confirmatory: { tasks: confirmatory.length, bothSides: confirmatory.filter((task) => pair[arm][task.id]).length },
      families,
      stops,
      unfinishedBy,
      routes,
      record,
      portable,
    };
  }
  const units = tasks.filter((task) => task.confirmatory).map((task) => task.id);
  const has = (...names) => names.every((name) => design.arms.includes(name));
  const y = (arm, task) => (pair[arm][task] ? 1 : 0);
  const discordant = (first, second) => {
    let b = 0;
    let c = 0;
    for (const task of units) {
      const d = first(task) - second(task);
      if (d > 0) b++;
      if (d < 0) c++;
    }
    return { b, c };
  };
  const tests = {};
  // Decisions are taken on the p-values as computed; the report shows them to three digits.
  const exact = {};
  if (has('service/none', 'role/none')) {
    const { b, c } = discordant((t) => y('service/none', t), (t) => y('role/none', t));
    exact.h1 = signTest(b, c);
    tests.h1 = { claim: 'service/none 的双侧正确任务数高于 role/none', tasks: units.length, onlyService: b, onlyRole: c, p: small(exact.h1) };
  }
  if (has('service/none', 'literal/none')) {
    const { b, c } = discordant((t) => y('service/none', t), (t) => y('literal/none', t));
    const ni = nonInferiority(b, c, units.length, design.margin);
    exact.h2 = ni.p;
    tests.h2 = { claim: `service/none 的双侧正确率不比 literal/none 低 ${design.margin} 以上`, tasks: units.length, onlyService: b, onlyLiteral: c, difference: round(ni.difference), interval95: [round(ni.lower), round(ni.upper)], statistic: round(ni.statistic), p: small(ni.p) };
  }
  if (tests.h1 && tests.h2) {
    const decided = holm(exact, design.alpha);
    for (const name of ['h1', 'h2']) Object.assign(tests[name], { threshold: decided[name].threshold, supported: decided[name].rejected && (name === 'h2' || tests.h1.onlyService > tests.h1.onlyRole) });
  }
  if (has('service/none', 'service/skill', 'role/none', 'role/skill')) {
    const main = discordant((t) => y('service/skill', t) + y('role/skill', t), (t) => y('service/none', t) + y('role/none', t));
    const cross = discordant((t) => y('service/skill', t) - y('service/none', t), (t) => y('role/skill', t) - y('role/none', t));
    tests.skill = { claim: '附带技能文本后双侧正确任务数的变化（次要，不做多重校正）', moreWithSkill: main.b, fewerWithSkill: main.c, p: small(signTest(main.b, main.c)) };
    tests.skillByInterface = { claim: '技能文本的作用在 service 与 role 之间是否不同（次要）', largerInService: cross.b, largerInRole: cross.c, p: small(signTest(cross.b, cross.c)) };
  }
  return { report: { seed: design.seed, trials: trials.length, answered: Object.keys(responses).length, tasks: tasks.length, confirmatoryTasks: units.length, arms, tests }, outcomes };
}
