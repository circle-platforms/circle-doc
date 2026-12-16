// Plan and score the unseen-task study described in paper/next-study.md. Standard library only.
//   node paper/study.mjs plan <design.json>                         print the randomized schedule
//   node paper/study.mjs score <design.json> <labels.json> <outcomes.json>
//   node paper/study.mjs agree <design.json> <labels.json> <second-labels.json>
//   node paper/study.mjs size <design.json> <labels.json> <outcomes.json> [--alpha 0.05] [--power 0.8] [--reversal-share 0.1]
// Exit 0: valid input (score also requires every outcome to be scorable); 2: input or usage error.
// agree reports disagreements and size reports a shortfall with status 0: both inform a decision
// the owner records in advance; neither is a gate.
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

function normalizeLabel(id, label) {
  if (!label || !Array.isArray(label.allowed) || typeof label.clarify !== 'boolean' || !Array.isArray(label.forbidden ?? []))
    fail(`${id} 的标注需要 allowed 数组、clarify 布尔值和可选的 forbidden 数组。`);
  return { allowed: label.allowed, clarify: label.clarify, forbidden: label.forbidden ?? [] };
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

// For each factor, pair every trial at the first level with the trial that differs in that factor
// alone. b counts pairs where only the first level succeeded, c pairs where only the second did.
function discordance(design, schedule, success) {
  const out = {};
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
    out[name] = { pairs, b, c };
  }
  return out;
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
    const normalized = normalizeLabel(trial.id, label);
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
  for (const [name, { pairs, b, c }] of Object.entries(discordance(design, schedule, success))) {
    const [low, high] = design.factors[name];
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
    // Internal: the per-trial first-attempt success that size() reuses. Not printed.
    [SUCCESS]: success,
  };
}

const SUCCESS = Symbol('success');

// Answers are compared as unordered sets of canonical JSON, so key order and listing order do not
// count as disagreement.
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
const answerSet = (answers) => new Set(answers.map(canonical));
const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

// Two reviewers label the same trials without seeing each other or any output. Report every
// disagreement field by field; an answer one reviewer allows and the other forbids is a conflict,
// the disagreement that decides whether a result is a critical misplacement.
export function agree(design, first, second) {
  const ids = new Set(plan(design).map((trial) => trial.id));
  for (const [name, labels] of [['第一份', first], ['第二份', second]])
    for (const id of Object.keys(labels)) if (!ids.has(id)) fail(`${name}标注里有计划外的试次 ${id}。`);
  const shared = [...ids].filter((id) => id in first && id in second);
  const disagreements = { allowed: 0, clarify: 0, forbidden: 0, any: 0 };
  const trials = [];
  let conflicts = 0;
  for (const id of shared) {
    const a = normalizeLabel(id, first[id]);
    const b = normalizeLabel(id, second[id]);
    const [aAllowed, bAllowed, aForbidden, bForbidden] = [a.allowed, b.allowed, a.forbidden, b.forbidden].map(answerSet);
    const fields = [];
    if (!sameSet(aAllowed, bAllowed)) fields.push('allowed');
    if (a.clarify !== b.clarify) fields.push('clarify');
    if (!sameSet(aForbidden, bForbidden)) fields.push('forbidden');
    const conflict = [...aAllowed].filter((x) => bForbidden.has(x)).concat([...bAllowed].filter((x) => aForbidden.has(x)));
    if (!fields.length) continue;
    for (const field of fields) disagreements[field]++;
    disagreements.any++;
    conflicts += conflict.length ? 1 : 0;
    trials.push({ id, fields, ...(conflict.length ? { conflicts: [...new Set(conflict)].map((x) => JSON.parse(x)) } : {}) });
  }
  return {
    compared: shared.length,
    onlyFirst: Object.keys(first).length - shared.length,
    onlySecond: Object.keys(second).length - shared.length,
    disagreements,
    conflictingTrials: conflicts,
    trials,
  };
}

// ln n! for n = 0..max, so binomial terms stay finite where 2 ** n would not.
function logFactorials(max) {
  const table = new Float64Array(max + 1);
  for (let i = 2; i <= max; i++) table[i] = table[i - 1] + Math.log(i);
  return table;
}
const logChoose = (lf, n, k) => lf[n] - lf[k] - lf[n - k];
function logSumExp(values) {
  const top = Math.max(...values);
  if (top === -Infinity) return top;
  return top + Math.log(values.reduce((sum, v) => sum + Math.exp(v - top), 0));
}

// The largest minority count k for which n discordant pairs still give a two-sided sign test below
// alpha, or -1 when none does. Exact for small n through signTest; log-space beyond.
export function rejectionBound(n, alpha, lf = logFactorials(n)) {
  let k = -1;
  // Running tail sum of C(n, i), kept as exact doubles while 2 ** n is finite, as in signTest.
  let term = 1;
  let tail = 0;
  let logTail = -Infinity;
  for (let i = 0; 2 * i < n; i++) {
    let p;
    if (n <= 1000) {
      if (i > 0) term = (term * (n - i + 1)) / i;
      tail += term;
      p = Math.min(1, (2 * tail) / 2 ** n);
    } else {
      const t = logChoose(lf, n, i);
      logTail = logTail === -Infinity ? t : Math.max(logTail, t) + Math.log1p(Math.exp(-Math.abs(logTail - t)));
      p = Math.min(1, Math.exp(logTail + Math.log(2) - n * Math.log(2)));
    }
    if (p >= alpha) break;
    k = i;
  }
  return k;
}

// The fewest discordant pairs that reach significance when `reversals` of them point the other way.
export function minDiscordant(reversals, alpha) {
  for (let n = 2 * reversals + 1; ; n++) if (rejectionBound(n, alpha) >= reversals) return n;
}

// Exact power of the sign test on N pairs when each pair is discordant with probability `rate` and a
// discordant pair favours one level with probability `share`.
export function powerCurve(maxPairs, rate, share, alpha) {
  const lf = logFactorials(maxPairs);
  // reject[d]: probability the sign test rejects given d discordant pairs.
  const reject = new Float64Array(maxPairs + 1);
  for (let d = 1; d <= maxPairs; d++) {
    const k = rejectionBound(d, alpha, lf);
    if (k < 0) continue;
    const low = [];
    const high = [];
    for (let i = 0; i <= k; i++) {
      low.push(logChoose(lf, d, i) + i * Math.log(share) + (d - i) * Math.log1p(-share));
      high.push(logChoose(lf, d, i) + (d - i) * Math.log(share) + i * Math.log1p(-share));
    }
    reject[d] = Math.min(1, Math.exp(logSumExp(low)) + Math.exp(logSumExp(high)));
  }
  return (pairs) => {
    let power = 0;
    for (let d = 1; d <= pairs; d++)
      power += Math.exp(logChoose(lf, pairs, d) + d * Math.log(rate) + (pairs - d) * Math.log1p(-rate)) * reject[d];
    return Math.min(1, power);
  };
}

const MAX_REPLICATES = 100;

// Plan replicates from a pilot: per factor, the discordant-pair rate and the share of discordant
// pairs that favour the leading level, then the fewest replicates whose exact sign-test power reaches
// the target. A pilot with no reversals gives share 1, which is optimistic; reversalShare overrides it.
export function size(design, labels, outcomes, { alpha = 0.05, power = 0.8, reversalShare } = {}) {
  if (!(alpha > 0 && alpha < 1)) fail('alpha 必须在 0 和 1 之间。');
  if (!(power > 0 && power < 1)) fail('power 必须在 0 和 1 之间。');
  if (reversalShare !== undefined && !(reversalShare >= 0 && reversalShare < 0.5)) fail('reversal-share 必须不小于 0 且小于 0.5。');
  const scored = score(design, labels, outcomes);
  const families = design.families.length;
  const pairsPerReplicate = families * (arms(design.factors).length / 2);
  const pilot = discordance(design, plan(design), scored[SUCCESS]);
  const factors = {};
  for (const [name, { pairs, b, c }] of Object.entries(pilot)) {
    const [low, high] = design.factors[name];
    const discordant = b + c;
    const entry = { pilotPairs: pairs, pilotDiscordant: discordant };
    if (!pairs || !discordant) {
      factors[name] = { ...entry, replicates: null, reason: pairs ? '试点没有不一致对，无法估计所需次数。' : '试点没有可配对的已标注试次。' };
      continue;
    }
    const rate = discordant / pairs;
    const share = reversalShare === undefined ? Math.max(b, c) / discordant : 1 - reversalShare;
    const curve = powerCurve(pairsPerReplicate * MAX_REPLICATES, rate, share, alpha);
    let replicates = null;
    let reached = 0;
    for (let r = 1; r <= MAX_REPLICATES; r++) {
      reached = curve(pairsPerReplicate * r);
      if (reached >= power) {
        replicates = r;
        break;
      }
    }
    factors[name] = {
      ...entry,
      favoured: b >= c ? low : high,
      discordantRate: Number(rate.toFixed(4)),
      favouredShare: Number(share.toFixed(4)),
      ...(replicates
        ? { replicates, pairs: pairsPerReplicate * replicates, expectedDiscordant: Number((pairsPerReplicate * replicates * rate).toFixed(1)), power: Number(reached.toFixed(4)) }
        : { replicates: null, reason: `${MAX_REPLICATES} 次重复内达不到目标功效。`, power: Number(reached.toFixed(4)) }),
    };
  }
  return {
    alpha,
    power,
    families,
    pairsPerReplicate,
    thresholds: [0, 1, 2].map((reversals) => ({ reversals, minDiscordant: minDiscordant(reversals, alpha) })),
    factors,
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
    } else if (command === 'agree' && files.length === 3) {
      const [design, first, second] = files.map(readCases);
      console.log(JSON.stringify(agree(design, first, second), null, 2));
    } else if (command === 'size' && files.length >= 3) {
      const [design, labels, outcomes] = files.slice(0, 3).map(readCases);
      const options = {};
      const flags = { '--alpha': 'alpha', '--power': 'power', '--reversal-share': 'reversalShare' };
      const rest = files.slice(3);
      for (let i = 0; i < rest.length; i += 2) {
        const key = flags[rest[i]];
        const value = Number(rest[i + 1]);
        if (!key || key in options || rest[i + 1] === undefined || !Number.isFinite(value)) fail(`无法识别的选项 ${rest[i]}。`);
        options[key] = value;
      }
      console.log(JSON.stringify(size(design, labels, outcomes, options), null, 2));
    } else {
      fail(
        '用法：node paper/study.mjs plan <design.json>、score <design.json> <labels.json> <outcomes.json>、' +
          'agree <design.json> <labels.json> <second-labels.json> 或 size <design.json> <labels.json> <outcomes.json> [--alpha a] [--power p] [--reversal-share s]',
      );
    }
  } catch (error) {
    if (!(error instanceof InputError) && !(error instanceof SyntaxError)) throw error;
    console.error(error.message);
    process.exitCode = 2;
  }
}
