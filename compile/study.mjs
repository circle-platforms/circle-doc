// Run the compile study of compile/prereg.md up to, and after, the model. Standard library only.
//   node compile/study.mjs plan <design.json> [<stand-in seed>]       what will be run, and the digests of the tasks and labels
//   node compile/study.mjs requests <design.json> <requests.jsonl> <circle-hub>  one request per trial, in the seeded order
//   node compile/study.mjs fake <design.json> <policy> <responses.jsonl>   answers of a stand-in policy (lib/policies.mjs)
//   node compile/study.mjs score <design.json> <responses.jsonl> <circle-hub>
//   node compile/study.mjs usage <design.json> <responses.jsonl>      what the answers used and what that cost
//   node compile/study.mjs sheet <design.json> <sheet.json> [<tasks>]  a blank label sheet for a reviewer who sees no answer;
//                                                                     as many tasks as the design's labelAudit says, or all of them
//   node compile/study.mjs agree <design.json> <sheet.json>            the filled sheet against the generated labels
//   node compile/study.mjs record <confirmatory.json> <pilot.json> <plan.json>   the sizes compile/prereg.md quotes
// Nothing here calls a model, a device or a network service. Scoring a current study requires the
// trusted Hub checkout supplied by the researcher. Both bound arms use its actual lowering.
// Exit 0: done. 2: input or usage error.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadHub } from './lib/hub.mjs';
import { policy } from './lib/policies.mjs';
import { HUB_NOTES_PROVENANCE, matchesHubNotes, systemPrompt, userPrompt } from './lib/prompt.mjs';
import { DesignError, labelsOf, nonInferiorityP, scoreInterval, schedule, score, signTest, tasksOf, validateDesign } from './lib/stats.mjs';
import { FAMILIES, caseText, inventory, usePoints } from './lib/tasks.mjs';

const fail = (message) => {
  throw new DesignError(message);
};
const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    return fail(`${file} 读不出来：${error.message}`);
  }
};
const readLines = (file) => {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    return fail(`${file} 读不出来：${error.message}`);
  }
  return text.split('\n').filter((line) => line.trim()).map((line, index) => {
    try {
      return JSON.parse(line);
    } catch {
      return fail(`${file} 第 ${index + 1} 行不是 JSON。`);
    }
  });
};
const writeLines = (file, rows) => writeFileSync(file, rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export async function loadStudyHub(checkout) {
  const hub = await loadHub(checkout);
  if (!matchesHubNotes(hub.notes)) fail('Refresh the recorded field notes and study plan from this Hub before preparing or scoring the current study.');
  return hub;
}

export const hubProvenance = (hub) => ({
  revision: hub.head, moduleSha256: hub.moduleSha256, schemaSha256: hub.schemaSha256, notesSha256: hub.notesSha256,
});

export function requestsOf(design) {
  const tasks = tasksOf(validateDesign(design));
  const byId = new Map(tasks.map((task) => [task.id, task]));
  return schedule(design, tasks).map((trial) => ({ id: trial.id, system: systemPrompt(trial.arm), user: userPrompt(byId.get(trial.task), trial.side) }));
}

// A rough size, for budgeting before a key exists: three UTF-8 bytes to a token. The answer size is
// the design's own guess; real usage comes back with the responses. The second pair of numbers is
// the most the batch can cost: every request spending its whole max_tokens, thinking included.
export function estimate(design, requests) {
  const input = requests.reduce((sum, request) => sum + Math.ceil(Buffer.byteLength(request.system + request.user) / 3), 0);
  const output = requests.length * (design.model?.expectedOutputTokens ?? 0);
  const limit = requests.length * (design.model?.maxTokens ?? 0);
  const price = design.price;
  const usd = (out) => (price ? Number((((input * price.inputPerMTok + out * price.outputPerMTok) / 1e6) * (price.batchFactor ?? 1)).toFixed(2)) : null);
  return { requests: requests.length, inputTokens: input, outputTokens: output, usd: usd(output), outputTokensAtTheLimit: limit, usdAtTheLimit: usd(limit) };
}

export function planOf(design) {
  const tasks = tasksOf(validateDesign(design));
  const labels = labelsOf(tasks);
  const requests = requestsOf(design);
  return {
    seed: design.seed,
    hubNotes: HUB_NOTES_PROVENANCE,
    tasks: tasks.length,
    confirmatoryTasks: tasks.filter((task) => task.confirmatory).length,
    families: Object.fromEntries(FAMILIES.filter((family) => tasks.some((task) => task.family === family.id)).map((family) => [family.id, tasks.filter((task) => task.family === family.id).length])),
    arms: design.arms,
    trials: requests.length,
    sidesWhereStoppingIsRight: Object.values(labels).filter((label) => label.clarify).length,
    tasksSha256: digest(tasks),
    labelsSha256: digest(labels),
    requestsSha256: digest(requests),
    estimate: estimate(design, requests),
  };
}

// What a finished batch used and what it cost at the design's prices, read off the usage that
// came back with each answer. A request without a message (an error, an expiry) used nothing.
// Answers cut off at max_tokens are counted, because the pre-registration raises the limit when a
// pilot shows one. The design's price knows nothing of cached input, so cached tokens are counted
// apart and leave the cost unknown. Nothing here depends on the wording of a prompt, so a run
// stays recomputable after the prompts are revised.
export function usageOf(design, rows) {
  const trials = new Set(schedule(validateDesign(design)).map((trial) => trial.id));
  const answered = new Set(rows.map((row) => row.id));
  const used = rows.filter((row) => row.usage);
  const sum = (field) => used.reduce((total, row) => total + (row.usage[field] ?? 0), 0);
  const input = sum('input_tokens');
  const output = sum('output_tokens');
  const cached = sum('cache_creation_input_tokens') + sum('cache_read_input_tokens');
  const outputs = used.map((row) => row.usage.output_tokens ?? 0).sort((a, b) => a - b);
  const endings = {};
  for (const row of rows) endings[row.stop ?? row.result ?? 'unknown'] = (endings[row.stop ?? row.result ?? 'unknown'] ?? 0) + 1;
  const price = design.price;
  return {
    trials: trials.size,
    answers: rows.length,
    missing: [...trials].filter((id) => !answered.has(id)).length,
    unknown: rows.filter((row) => !trials.has(row.id)).length,
    endings,
    cutOffAtTheLimit: rows.filter((row) => row.stop === 'max_tokens').length,
    inputTokens: input,
    outputTokens: output,
    cachedInputTokens: cached,
    outputTokensPerAnswer: outputs.length ? { least: outputs[0], median: outputs[Math.floor((outputs.length - 1) / 2)], most: outputs.at(-1) } : null,
    usd: price && cached === 0 ? Number((((input * price.inputPerMTok + output * price.outputPerMTok) / 1e6) * (price.batchFactor ?? 1)).toFixed(4)) : null,
  };
}

// The chance that a decision rule over (tasks won only by the first arm, tasks won only by the
// second) comes out true, when every task succeeds in the two arms independently with the given
// probabilities. Exact: the two counts and the rest are trinomial.
export function chance(tasks, first, second, decide) {
  const onlyFirst = first * (1 - second);
  const onlySecond = second * (1 - first);
  const times = (count, probability) => (count === 0 ? 0 : count * Math.log(probability));
  const logFactorial = [0];
  for (let i = 1; i <= tasks; i++) logFactorial[i] = logFactorial[i - 1] + Math.log(i);
  let total = 0;
  for (let b = 0; b <= tasks; b++)
    for (let c = 0; b + c <= tasks; c++) {
      if (!decide(b, c)) continue;
      const rest = tasks - b - c;
      total += Math.exp(logFactorial[tasks] - logFactorial[b] - logFactorial[c] - logFactorial[rest] + times(b, onlyFirst) + times(c, onlySecond) + times(rest, 1 - onlyFirst - onlySecond));
    }
  return total;
}

// The success rates the pre-registration works through. They are assumptions, not expectations:
// nothing is known about the model yet. In H1 the second number is role; in H2 it is literal.
export const SCENARIOS = {
  h1: [[0.9, 0.4], [0.7, 0.4], [0.6, 0.4], [0.4, 0.4]],
  h2: [[0.95, 0.95], [0.9, 0.9], [0.8, 0.8], [0.9, 0.95], [0.85, 0.95]],
};

// The sizes compile/plan.json lays side by side, in tasks per family.
export const SIZES = [8, 10, 12, 16];

// What the two confirmatory tests can conclude at a given number of tasks, before any answer exists.
export function operating(design, tasks) {
  const [first, second] = [design.alpha / 2, design.alpha];
  const fewest = (threshold) => {
    let n = 1;
    while (signTest(n, 0) > threshold) n++;
    return n;
  };
  const most = (threshold) => {
    let lost = 0;
    while (lost < tasks && nonInferiorityP(0, lost + 1, tasks, design.margin) <= threshold) lost++;
    return lost;
  };
  const share = (value) => Number(value.toFixed(3));
  const h1 = (threshold) => (b, c) => b > c && signTest(b, c) <= threshold;
  const h2 = (threshold) => (b, c) => nonInferiorityP(b, c, tasks, design.margin) <= threshold;
  return {
    tasks,
    holmThresholds: [first, second],
    // H1: every task that tells the two arms apart favours service. How many such tasks are needed?
    h1FewestTasksAllOneWay: { atTheStricterThreshold: fewest(first), atTheLooserThreshold: fewest(second) },
    // H2: no task is won by service alone. How many may be won by literal alone?
    h2MostTasksLostToLiteral: { atTheStricterThreshold: most(first), atTheLooserThreshold: most(second) },
    h2WhenNoTaskDiffers: { lower: Number(scoreInterval(0, 0, tasks).lower.toFixed(4)), p: Number(nonInferiorityP(0, 0, tasks, design.margin).toPrecision(3)) },
    // How often each test would come out supported under assumed success rates. Holm holds a test to
    // the stricter threshold, or to the looser one once the other test has passed the stricter.
    h1ChanceIfTasksSucceedIndependently: SCENARIOS.h1.map(([service, role]) => ({ service, role, atTheStricterThreshold: share(chance(tasks, service, role, h1(first))), atTheLooserThreshold: share(chance(tasks, service, role, h1(second))) })),
    h2ChanceIfTasksSucceedIndependently: SCENARIOS.h2.map(([service, literal]) => ({ service, literal, atTheStricterThreshold: share(chance(tasks, service, literal, h2(first))), atTheLooserThreshold: share(chance(tasks, service, literal, h2(second))) })),
  };
}

export function sheetOf(design, count) {
  const tasks = tasksOf(validateDesign(design));
  // The sample is seeded like the schedule: the tasks whose digests sort first.
  const rank = (id) => createHash('sha256').update(`${design.seed}\0sheet\0${id}`).digest('hex');
  const chosen = [...tasks].sort((x, y) => (rank(x.id) < rank(y.id) ? -1 : 1)).slice(0, count ?? tasks.length);
  return {
    note: '每一项写出这份清单上用例允许的全部完整答案。allowed 里每个对象给每个位置一个地址；若清单给不出某个地址、或给得出几个而用例没说用哪个，allowed 留空并把 clarify 写成 true。填写前不要看任何系统输出，也不要看出题器。',
    items: chosen.flatMap((task) =>
      ['a', 'b'].map((side) => ({
        id: `${task.id}__${side}`,
        case: caseText(task),
        positions: Object.fromEntries(usePoints(task).map((point) => [point.use, `${point.where === 'steps' ? `第 ${point.index + 1} 步` : `第 ${point.index + 1} 条期望`}里作者写的 ${task.referents[point.ref].author}`])),
        inventory: inventory(task.sides[side]),
        allowed: null,
        clarify: null,
      })),
    ),
  };
}

export function agreement(design, sheet) {
  const labels = labelsOf(tasksOf(validateDesign(design)));
  const canonical = (answers) => answers.map((answer) => JSON.stringify(Object.fromEntries(Object.entries(answer).sort()))).sort();
  const out = { items: 0, unfilled: 0, same: 0, different: [] };
  for (const item of sheet.items ?? []) {
    const label = labels[item.id];
    if (!label) fail(`标注表里有计划外的条目 ${item.id}。`);
    out.items++;
    if (!Array.isArray(item.allowed) || typeof item.clarify !== 'boolean') {
      out.unfilled++;
      continue;
    }
    if (item.clarify === label.clarify && JSON.stringify(canonical(item.allowed)) === JSON.stringify(canonical(label.allowed))) out.same++;
    else out.different.push({ id: item.id, reviewer: { allowed: item.allowed, clarify: item.clarify }, generated: { allowed: label.allowed, clarify: label.clarify } });
  }
  return out;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [command, designFile, ...rest] = process.argv.slice(2);
    const design = designFile ? readJson(designFile) : null;
    if (command === 'plan' && design && rest.length <= 1) {
      // A stand-in seed sizes a design whose own seed does not exist yet; it is never the seed of a run.
      const sized = rest[0] === undefined ? planOf(design) : { standInSeed: true, ...planOf({ ...design, seed: rest[0] }) };
      console.log(JSON.stringify(sized, null, 2));
    }
    else if (command === 'record' && design && rest.length === 2) {
      // The sizes the pre-registration quotes: the pilot as it will run, and the confirmatory design sized with the pilot's seed.
      const pilot = readJson(rest[0]);
      const sized = planOf({ ...design, seed: pilot.seed });
      const piloted = planOf(pilot);
      // Every parameter of the confirmatory design but its seed, so that a later change to one of them shows as a change to this file.
      const { tasksPerFamily, arms, margin, alpha, model, labelAudit, budget } = design;
      if (!budget) fail(`${designFile} 需要 budget：预算和它要容下的试点次数。`);
      const systemPromptBytes = Object.fromEntries(arms.map((arm) => [arm, Buffer.byteLength(systemPrompt(arm))]));
      // The same design at other sizes, for whoever sets the budget: what each costs and what H2 could then conclude.
      // The most a size can cost is one confirmatory run and the budgeted pilot runs, every request at its output limit.
      const sizes = SIZES.map((perFamily) => {
        const plan = perFamily === tasksPerFamily ? sized : planOf({ ...design, tasksPerFamily: perFamily, seed: pilot.seed });
        const at = operating(design, plan.confirmatoryTasks);
        const withPilots = Number((plan.estimate.usdAtTheLimit + budget.pilotRuns * piloted.estimate.usdAtTheLimit).toFixed(2));
        return { tasksPerFamily: perFamily, confirmatoryTasks: plan.confirmatoryTasks, trials: plan.trials, usd: plan.estimate.usd, usdAtTheLimit: plan.estimate.usdAtTheLimit, usdAtTheLimitWithPilots: withPilots, withinBudget: withPilots <= budget.usd, h2MostTasksLostToLiteral: at.h2MostTasksLostToLiteral, h2ChanceIfTasksSucceedIndependently: at.h2ChanceIfTasksSucceedIndependently.slice(0, 2) };
      });
      const record = { pilot: piloted, confirmatoryDesign: { tasksPerFamily, arms, margin, alpha, model, labelAudit, budget }, systemPromptBytes, confirmatorySizedWithPilotSeed: sized, confirmatoryTests: operating(design, sized.confirmatoryTasks), sizes };
      writeFileSync(rest[1], `${JSON.stringify(record, null, 2)}\n`);
      console.log(JSON.stringify({ written: rest[1] }, null, 2));
    } else if (command === 'requests' && design && rest.length === 2) {
      const hub = await loadStudyHub(rest[1]);
      const requests = requestsOf(design);
      writeLines(rest[0], requests);
      console.log(JSON.stringify({ written: rest[0], hub: hubProvenance(hub), requestsSha256: digest(requests), ...estimate(design, requests) }, null, 2));
    } else if (command === 'fake' && design && rest.length === 2) {
      const tasks = tasksOf(validateDesign(design));
      const byId = new Map(tasks.map((task) => [task.id, task]));
      const give = policy(rest[0], design.seed);
      const rows = schedule(design, tasks).map((trial) => ({ id: trial.id, text: give(byId.get(trial.task), trial.side, trial.arm.split('/')[0], trial.id) }));
      writeLines(rest[1], rows);
      console.log(JSON.stringify({ written: rest[1], answers: rows.length, policy: rest[0] }, null, 2));
    } else if (command === 'score' && design && (rest.length === 1 || rest.length === 2)) {
      const responses = {};
      for (const row of readLines(rest[0])) {
        if (typeof row.id !== 'string' || typeof row.text !== 'string') fail(`${rest[0]} 的每一行需要 id 和 text。`);
        if (Object.hasOwn(responses, row.id)) fail(`${rest[0]} 里 ${row.id} 出现了两次。`);
        responses[row.id] = row.text;
      }
      if (!rest[1]) fail('Scoring the current study requires a circle-hub checkout.');
      const hub = await loadStudyHub(rest[1]);
      const { report } = score(design, responses, hub.lower);
      console.log(JSON.stringify({ lowering: `circle-hub ${hub.head}`, hub: hubProvenance(hub), currentRequestsSha256: planOf(design).requestsSha256, responsesSha256: createHash('sha256').update(readFileSync(rest[0])).digest('hex'), ...report }, null, 2));
    } else if (command === 'usage' && design && rest.length === 1) {
      console.log(JSON.stringify(usageOf(design, readLines(rest[0])), null, 2));
    } else if (command === 'sheet' && design && (rest.length === 1 || rest.length === 2)) {
      const count = rest[1] === undefined ? design.labelAudit?.tasks : Number(rest[1]);
      if (count !== undefined && !(Number.isSafeInteger(count) && count > 0)) fail('任务数必须是正整数。');
      const sheet = sheetOf(design, count);
      writeFileSync(rest[0], `${JSON.stringify(sheet, null, 2)}\n`);
      console.log(JSON.stringify({ written: rest[0], items: sheet.items.length }, null, 2));
    } else if (command === 'agree' && design && rest.length === 1) console.log(JSON.stringify(agreement(design, readJson(rest[0])), null, 2));
    else fail('用法见 compile/study.mjs 开头的注释：plan、requests、fake、score、usage、sheet、agree、record。');
  } catch (error) {
    if (!(error instanceof DesignError) && !(error instanceof RangeError)) throw error;
    console.error(error.message);
    process.exitCode = 2;
  }
}
