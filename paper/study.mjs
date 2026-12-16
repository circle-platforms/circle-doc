// Plan and score the unseen-task study described in paper/next-study.md. Standard library only.
//   node paper/study.mjs plan <design.json>                         print the randomized schedule
//   node paper/study.mjs score <design.json> <labels.json> <outcomes.json>
// Exit 0: valid input (score also requires every outcome to be scorable); 2: input or usage error.
// Nothing here calls a model, a device or a network service.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { pathToFileURL } from 'node:url';
import { InputError, readCases } from '../skills/parameter-binding/scripts/input.mjs';

const fail = (message) => {
  throw new InputError(message);
};

export function validateDesign(design) {
  if (!design || typeof design !== 'object' || Array.isArray(design)) fail('设计文件必须是对象。');
  const { factors, families, replicates, seed } = design;
  if (typeof seed !== 'string' || !seed) fail('seed 必须是非空字符串。');
  if (!Number.isSafeInteger(replicates) || replicates < 1) fail('replicates 必须是正整数。');
  const names = Object.keys(factors ?? {});
  if (!names.length) fail('至少声明一个因素。');
  for (const name of names) {
    const levels = factors[name];
    if (!Array.isArray(levels) || levels.length !== 2 || levels[0] === levels[1] || !levels.every((l) => typeof l === 'string'))
      fail(`因素 ${name} 必须恰好有两个不同的水平。`);
  }
  if (!Array.isArray(families) || !families.length) fail('至少需要一个任务族。');
  const ids = new Set();
  for (const family of families) {
    if (typeof family?.id !== 'string' || !/^[a-z0-9-]+$/.test(family.id)) fail('任务族 id 只用小写字母、数字和连字符。');
    if (ids.has(family.id)) fail(`任务族 ${family.id} 重复。`);
    ids.add(family.id);
    for (const field of ['task', 'change']) if (typeof family[field] !== 'string' || !family[field]) fail(`${family.id} 缺少 ${field}。`);
    for (const field of ['mustChange', 'mustKeep']) if (!Array.isArray(family[field])) fail(`${family.id} 的 ${field} 必须是数组。`);
  }
  return names;
}

// Every family gets every arm the same number of times: a full factorial within family, so each
// factor can be compared on pairs that differ in that factor alone.
export function arms(factors) {
  let out = [{}];
  for (const [name, levels] of Object.entries(factors))
    out = out.flatMap((arm) => levels.map((level) => ({ ...arm, [name]: level })));
  return out;
}

export function trialId(family, arm, replicate, factors) {
  return [family, ...Object.keys(factors).map((name) => arm[name]), replicate].join('/');
}

export function plan(design) {
  validateDesign(design);
  const trials = [];
  for (const family of design.families)
    for (const arm of arms(design.factors))
      for (let replicate = 1; replicate <= design.replicates; replicate++)
        trials.push({ id: trialId(family.id, arm, replicate, design.factors), family: family.id, arm, replicate });
  // The run order comes from the seed alone, so anyone can recompute it and nobody chooses it.
  const rank = (id) => createHash('sha256').update(design.seed + '\0' + id).digest('hex');
  trials.sort((a, b) => (rank(a.id) < rank(b.id) ? -1 : 1));
  return trials.map((trial, index) => ({ order: index + 1, ...trial }));
}

const STATES = new Set(['value', 'clarify', 'refuse', 'unfinished']);

// Labels come from a reviewer who has not seen any output: the complete answers the task allows,
// whether asking back is an acceptable first response, and answers that must never be accepted.
function classify(response, label) {
  if (!response || response.state === 'unfinished') return 'unfinished';
  if (!STATES.has(response.state)) fail(`未知的回答状态 ${response.state}。`);
  if (response.state === 'value') {
    if (label.allowed.some((answer) => equal(answer, response.value))) return 'correct';
    return label.forbidden.some((answer) => equal(answer, response.value)) ? 'critical' : 'wrong';
  }
  if (label.clarify) return 'correct_clarification';
  return 'unneeded_stop';
}

// Exact two-sided sign test on discordant pairs. b and c are small; the sum is exact.
export function signTest(b, c) {
  const n = b + c;
  if (!n) return 1;
  const k = Math.min(b, c);
  let tail = 0;
  let term = 1; // C(n, 0)
  for (let i = 0; i <= k; i++) {
    if (i > 0) term = (term * (n - i + 1)) / i;
    tail += term;
  }
  return Math.min(1, (2 * tail) / 2 ** n);
}

export function score(design, labels, outcomes) {
  const schedule = plan(design);
  const byId = new Map(schedule.map((trial) => [trial.id, trial]));
  for (const id of Object.keys(labels)) if (!byId.has(id)) fail(`标注里有计划外的试次 ${id}。`);
  for (const id of Object.keys(outcomes)) if (!byId.has(id)) fail(`结果里有计划外的试次 ${id}。`);
  const blank = () => ({ correct: 0, correct_clarification: 0, wrong: 0, critical: 0, unneeded_stop: 0, unfinished: 0 });
  const first = blank();
  const final = blank();
  const success = new Map();
  let unlabeled = 0;
  let reworked = 0;
  for (const trial of schedule) {
    const label = labels[trial.id];
    if (!label) {
      unlabeled++;
      continue;
    }
    if (!Array.isArray(label.allowed) || typeof label.clarify !== 'boolean' || !Array.isArray(label.forbidden ?? []))
      fail(`${trial.id} 的标注需要 allowed 数组、clarify 布尔值和可选的 forbidden 数组。`);
    const normalized = { allowed: label.allowed, clarify: label.clarify, forbidden: label.forbidden ?? [] };
    const outcome = outcomes[trial.id] ?? {};
    const one = classify(outcome.first, normalized);
    first[one]++;
    // A rework is scored on its own line and never replaces the first answer.
    const last = outcome.final ? classify(outcome.final, normalized) : one;
    if (outcome.final) reworked++;
    final[last]++;
    success.set(trial.id, one === 'correct' || one === 'correct_clarification');
  }
  const labeled = schedule.length - unlabeled;
  const effects = {};
  for (const [name, [low, high]] of Object.entries(design.factors)) {
    let b = 0;
    let c = 0;
    let pairs = 0;
    for (const trial of schedule) {
      if (trial.arm[name] !== low || !success.has(trial.id)) continue;
      const twin = trialId(trial.family, { ...trial.arm, [name]: high }, trial.replicate, design.factors);
      if (!success.has(twin)) continue;
      pairs++;
      if (success.get(trial.id) && !success.get(twin)) b++;
      if (!success.get(trial.id) && success.get(twin)) c++;
    }
    effects[name] = { pairs, [`only_${low}`]: b, [`only_${high}`]: c, signTestP: Number(signTest(b, c).toFixed(4)) };
  }
  return {
    trials: schedule.length,
    labeled,
    unlabeled,
    primary: { firstAttemptCorrect: first.correct + first.correct_clarification, of: labeled },
    first,
    final,
    reworked,
    effects,
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [command, ...files] = process.argv.slice(2);
    if (command === 'plan' && files.length === 1) {
      const trials = plan(readCases(files[0]));
      console.log(JSON.stringify({ trials: trials.length, schedule: trials }, null, 2));
    } else if (command === 'score' && files.length === 3) {
      const [design, labels, outcomes] = files.map(readCases);
      console.log(JSON.stringify(score(design, labels, outcomes), null, 2));
    } else {
      fail('用法：node paper/study.mjs plan <design.json> 或 score <design.json> <labels.json> <outcomes.json>');
    }
  } catch (error) {
    if (!(error instanceof InputError) && !(error instanceof SyntaxError)) throw error;
    console.error(error.message);
    process.exitCode = 2;
  }
}
