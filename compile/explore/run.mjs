// Run the two exploratory comparisons up to, and after, the model. Standard library only.
//   node compile/explore/run.mjs first <design.json> <requests.jsonl> <circle-hub>
//   node compile/explore/run.mjs first-fake <design.json> <declarer> <policy> <responses.jsonl>
//   node compile/explore/run.mjs first-score <design.json> <responses.jsonl> <circle-hub>
//   node compile/explore/run.mjs review <design.json> <first-responses.jsonl> <requests.jsonl> <circle-hub>
//   node compile/explore/run.mjs review-fake <design.json> <first-responses.jsonl> <reviser> <responses.jsonl> <circle-hub>
//   node compile/explore/run.mjs review-score <design.json> <first-responses.jsonl> <responses.jsonl> <circle-hub>
//   node compile/explore/run.mjs usage <design.json> <responses.jsonl>
// first is the intent interface on every task and the three unguided arms on the negative family.
// review asks for one more look at each delivered first plan: the model's own first answers (the
// earlier pilot the design names, and the first round here) and the stand-in policies' plans.
// Nothing here calls a model: compile/anthropic.mjs sends a request file and fetches the answers.
// Review requests and current study scores use the actual Hub checkout supplied by the researcher.
// Exit 0: done. 2: input or usage error.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DesignError } from '../lib/stats.mjs';
import { loadStudyHub, hubProvenance } from '../study.mjs';
import { POLICIES } from '../lib/policies.mjs';
import { trialId } from '../lib/stats.mjs';
import { DECLARERS, FIRST_ARMS, INTENT_ARM, firstRequests, scoreFirst } from './intent.mjs';
import { CONDITIONS, REVISERS, SOURCES, firstPlans, reviewRequests, scoreReview } from './review.mjs';
import { exploreTasks } from './tasks.mjs';

class UsageError extends Error {}
const fail = (message) => {
  throw new UsageError(message);
};

export function validateExplore(design) {
  if (!design || typeof design !== 'object' || Array.isArray(design)) fail('设计文件必须是对象。');
  if (typeof design.seed !== 'string' || !design.seed) fail('seed 必须是非空字符串。');
  if (!Number.isSafeInteger(design.tasksPerFamily) || design.tasksPerFamily < 1 || design.tasksPerFamily > 99) fail('tasksPerFamily 必须是 1 到 99 的整数。');
  if (typeof design.earlier !== 'string' || !design.earlier) fail('earlier 必须指向同一模型在这些任务上的第一轮回答。');
  if (!Array.isArray(design.sources) || !design.sources.length || !design.sources.every((source) => SOURCES.includes(source))) fail(`sources 只能取 ${SOURCES.join('、')}。`);
  if (!Array.isArray(design.conditions) || !design.conditions.length || !design.conditions.every((condition) => CONDITIONS.includes(condition))) fail(`conditions 只能取 ${CONDITIONS.join('、')}。`);
  return design;
}

const readLines = (file) =>
  readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
const writeLines = (file, rows) => writeFileSync(file, rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
const texts = (rows) => Object.fromEntries(rows.map((row) => [row.id, row.text]));

// The first answers a design builds on: the earlier pilot's, and on top of them the given rows.
export function firstAnswers(designFile, design, rows = []) {
  return { ...texts(readLines(join(dirname(designFile), design.earlier))), ...texts(rows) };
}

// What a set of answers used and what it cost at the design's prices, read off the usage that came back.
export function usageOf(design, rows) {
  const used = rows.filter((row) => row.usage);
  const sum = (field) => used.reduce((total, row) => total + (row.usage[field] ?? 0), 0);
  const input = sum('input_tokens');
  const output = sum('output_tokens');
  const cached = sum('cache_creation_input_tokens') + sum('cache_read_input_tokens');
  const endings = {};
  for (const row of rows) endings[row.stop ?? row.result ?? 'unknown'] = (endings[row.stop ?? row.result ?? 'unknown'] ?? 0) + 1;
  const price = design.price;
  return {
    answers: rows.length,
    endings,
    cutOffAtTheLimit: rows.filter((row) => row.stop === 'max_tokens').length,
    inputTokens: input,
    outputTokens: output,
    cachedInputTokens: cached,
    usd: price && cached === 0 ? Number((((input * price.inputPerMTok + output * price.outputPerMTok) / 1e6) * (price.batchFactor ?? 1)).toFixed(4)) : null,
  };
}

async function lowerersOf(checkout) {
  const hub = await loadStudyHub(checkout);
  return { lowerers: hub.lower, lowering: `circle-hub ${hub.head}`, provenance: hubProvenance(hub) };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [command, designFile, ...rest] = process.argv.slice(2);
    const design = designFile ? validateExplore(JSON.parse(readFileSync(designFile, 'utf8'))) : null;
    const print = (value) => console.log(JSON.stringify(value, null, 2));
    if (command === 'first' && design && rest.length === 2) {
      const hub = await loadStudyHub(rest[1]);
      const requests = firstRequests(design);
      writeLines(rest[0], requests);
      print({ written: rest[0], requests: requests.length, hub: hubProvenance(hub) });
    } else if (command === 'first-fake' && design && rest.length === 3) {
      const [declarer, policy, out] = rest;
      if (!Object.hasOwn(DECLARERS, declarer) || !Object.hasOwn(POLICIES, policy)) fail('没有这个替身。');
      const rows = [];
      for (const task of exploreTasks(design))
        for (const side of ['a', 'b']) {
          rows.push({ id: trialId(task.id, INTENT_ARM, side), text: DECLARERS[declarer](task, side) });
          if (task.family === 'negative') for (const arm of FIRST_ARMS) rows.push({ id: trialId(task.id, arm, side), text: POLICIES[policy](task, side, arm.split('/')[0]) });
        }
      writeLines(out, rows);
      print({ written: out, answers: rows.length });
    } else if (command === 'first-score' && design && (rest.length === 1 || rest.length === 2)) {
      const { lowerers, lowering, provenance } = await lowerersOf(rest[1]);
      print({ lowering, hub: provenance, ...scoreFirst(design, firstAnswers(designFile, design, readLines(rest[0])), lowerers).report });
    } else if (command === 'review' && design && rest.length === 3) {
      const { lowerers, provenance } = await lowerersOf(rest[2]);
      const requests = reviewRequests(design, firstAnswers(designFile, design, readLines(rest[0])), lowerers);
      writeLines(rest[1], requests);
      print({ written: rest[1], requests: requests.length, hub: provenance });
    } else if (command === 'review-fake' && design && rest.length === 4) {
      const [first, reviser, out, checkout] = rest;
      const { lowerers, provenance } = await lowerersOf(checkout);
      if (!Object.hasOwn(REVISERS, reviser)) fail('没有这个替身。');
      const rows = firstPlans(design, firstAnswers(designFile, design, readLines(first)), lowerers).flatMap((plan) => design.conditions.map((condition) => ({ id: `${plan.id}__${condition}`, text: REVISERS[reviser](plan) })));
      writeLines(out, rows);
      print({ written: out, answers: rows.length, hub: provenance });
    } else if (command === 'review-score' && design && (rest.length === 2 || rest.length === 3)) {
      const { lowerers, lowering, provenance } = await lowerersOf(rest[2]);
      print({ lowering, hub: provenance, ...scoreReview(design, firstAnswers(designFile, design, readLines(rest[0])), texts(readLines(rest[1])), lowerers).report });
    } else if (command === 'usage' && design && rest.length === 1) print(usageOf(design, readLines(rest[0])));
    else fail('用法见 compile/explore/run.mjs 开头的注释：first、first-fake、first-score、review、review-fake、review-score、usage。');
  } catch (error) {
    if (!(error instanceof UsageError) && !(error instanceof RangeError) && !(error instanceof DesignError)) throw error;
    console.error(error.message);
    process.exitCode = 2;
  }
}
