// What was run against a model: each run is held to the design it is said to follow, its score
// and usage are recomputed with today's code, and the sentences that quote them are rebuilt here.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseAnswer } from '../compile/lib/deliver.mjs';
import { PINNED } from '../compile/lib/hub.mjs';
import { ARMS } from '../compile/lib/prompt.mjs';
import { lower } from '../compile/lib/resolve.mjs';
import { score, validateDesign } from '../compile/lib/stats.mjs';
import { planOf, usageOf } from '../compile/study.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const json = (path) => JSON.parse(read(path));
const directories = readdirSync(join(root, 'compile/results'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
// The exploratory comparisons keep their own files; tests/compile-explore.test.mjs holds them.
const runs = directories.filter((name) => !name.startsWith('explore-'));
const reference = { main: (plan, bed) => lower(plan, bed, 'main'), candidate: (plan, bed) => lower(plan, bed, 'candidate') };
const rowsOf = (run) => read(`compile/results/${run}/responses.jsonl`).trim().split('\n').map((line) => JSON.parse(line));
const textsOf = (rows) => Object.fromEntries(rows.map((row) => [row.id, row.text]));
const n = (value) => value.toLocaleString('en-US');
const usd = (value) => value.toFixed(2);
// Each page is written twice, English at the usual path and Chinese as a .zh.md sibling; a sentence that quotes a record is checked in both.
const sibling = (path) => path.replace(/\.md$/, '.zh.md');
const carries = (page, zh, en) => {
  assert.deepEqual(zh.filter((fragment) => !read(sibling(page)).includes(fragment)), [], `${sibling(page)} no longer says what the records say`);
  assert.deepEqual(en.filter((fragment) => !read(page).includes(fragment)), [], `${page} no longer says what the records say`);
};

test('a pilot on a candidate model differs from compile/pilot.json in the model and its price, and sends the same requests', () => {
  const pilot = json('compile/pilot.json');
  const pilots = runs.filter((name) => name.startsWith('pilot-'));
  assert.deepEqual(pilots, ['pilot-2-haiku-5-5', 'pilot-2-sonnet-5-5', 'pilot-haiku-5-5', 'pilot-sonnet-5-5']);
  const { note: pilotNote, price: pilotPrice, model: { id: pilotId, ...pilotSettings }, ...pilotRest } = pilot;
  for (const name of pilots) {
    const design = json(`compile/results/${name}/design.json`);
    assert.equal(validateDesign(design), design);
    assert.ok(name.endsWith(`-${design.model.id.replace(/^claude-/, '')}`));
    const { note, price, model: { id, ...settings }, ...rest } = design;
    assert.deepEqual([rest, settings], [pilotRest, pilotSettings]);
    assert.notEqual(id, pilotId);
    assert.equal(price.batchFactor, pilotPrice.batchFactor);
    assert.equal(planOf(design).requestsSha256, planOf(pilot).requestsSha256);
  }
});

test('every run: the stored score and usage are what the code computes from the stored answers', () => {
  assert.ok(runs.length > 0);
  for (const run of runs) {
    const design = json(`compile/results/${run}/design.json`);
    const rows = rowsOf(run);
    const batch = json(`compile/results/${run}/batch.json`);
    assert.match(batch.id, /^msgbatch_[A-Za-z0-9]+$/);
    assert.deepEqual([batch.requests, batch.model], [rows.length, design.model]);
    assert.deepEqual(json(`compile/results/${run}/usage.json`), usageOf(design, rows), run);
    // The stored report was lowered by the Hub's own code at the pinned revision. The reference
    // implementation gives the same report on these answers, which is what lets a test recompute it.
    const { lowering, ...stored } = json(`compile/results/${run}/score.json`);
    assert.equal(lowering, `circle-hub ${PINNED}`);
    assert.deepEqual(stored, JSON.parse(JSON.stringify(score(design, textsOf(rows), reference).report)), run);
  }
});

const page = 'compile/results/README.md';
const log = 'compile/prereg.md';
const stored = (run) => ({ design: json(`compile/results/${run}/design.json`), rows: rowsOf(run), usage: json(`compile/results/${run}/usage.json`), score: json(`compile/results/${run}/score.json`) });
// The row of the usage table for one run; every request came back as a finished answer.
function usageRow({ design, usage }) {
  const row = (unit) => `|\`${design.model.id}\`|${usage.trials}|${usage.answers}|${usage.cutOffAtTheLimit}|${n(usage.inputTokens)}|${n(usage.outputTokens)}|${usd(usage.usd)} ${unit}|`;
  carries(page, [row('美元')], [row('USD')]);
  assert.deepEqual([usage.missing, usage.unknown, usage.endings], [0, 0, { end_turn: usage.trials }]);
}

test('the first pilot: what the record page and the revision log say about it', () => {
  const [haiku, sonnet] = ['pilot-haiku-5-5', 'pilot-sonnet-5-5'].map(stored);
  for (const run of [haiku, sonnet]) usageRow(run);
  assert.equal(haiku.usage.trials, sonnet.usage.trials);
  carries(log, [`两个模型各 ${haiku.usage.trials} 个请求全部返回，没有出错、截断或拒答`], [`All ${haiku.usage.trials} requests of each model came back, with no error, truncation or refusal`]);
  for (const arm of ARMS) {
    const [h, s] = [haiku, sonnet].map((run) => [run.score.arms[arm].bothSides, run.score.arms[arm].sides.unfinished]);
    carries(page, [`|\`${arm}\`|${h[0]}（${h[1]}）|${s[0]}（${s[1]}）|`], [`|\`${arm}\`|${h[0]} (${h[1]})|${s[0]} (${s[1]})|`]);
  }
  carries(page, [`每组 ${haiku.score.tasks} 条任务、${haiku.score.tasks * 2} 侧`], [`Each arm has ${haiku.score.tasks} tasks and ${haiku.score.tasks * 2} sides`]);

  // The notation the prompt did not explain: an object written with the method after a dot.
  const dotted = (rows) => rows.filter((row) => (parseAnswer(row.text)?.steps ?? []).some((step) => typeof step?.object === 'string' && step.object.includes('.')));
  const shapes = (report) => ARMS.reduce((total, arm) => total + (report.arms[arm].unfinishedBy.shape ?? 0), 0);
  assert.deepEqual(new Set(dotted(haiku.rows).flatMap((row) => parseAnswer(row.text).steps.map((step) => step.object))), new Set(['client.shell', 'dut.command']));
  assert.deepEqual([dotted(haiku.rows).length, dotted(sonnet.rows).length], [shapes(haiku.score), 0]);
  carries(page, [`\`${haiku.design.model.id}\` 有 ${dotted(haiku.rows).length} 个回答把 object 写成了带点的形式`], [`${dotted(haiku.rows).length} answers of \`${haiku.design.model.id}\` wrote the object in a form with a dot`]);
  carries(
    log,
    [`\`${haiku.design.model.id}\` 有 ${dotted(haiku.rows).length} 个回答把 object 写成了 \`client.shell\` 或 \`dut.command\`，全部按形状不合计成未完成`],
    [`${dotted(haiku.rows).length} answers of \`${haiku.design.model.id}\` wrote the object as \`client.shell\` or \`dut.command\`, and all were counted unfinished for the wrong shape`],
  );

  // The parser the pilot ran with read from the first brace to the last one. It could not read an
  // answer that held two objects; those answers are the ones that wrote the dotted form first.
  const firstToLast = (text) => {
    const body = /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1] ?? text;
    try {
      return JSON.parse(body.slice(body.indexOf('{'), body.lastIndexOf('}') + 1));
    } catch {
      return null;
    }
  };
  for (const row of haiku.rows) assert.deepEqual(firstToLast(row.text), parseAnswer(row.text));
  const twice = sonnet.rows.filter((row) => firstToLast(row.text) === null);
  for (const row of twice) {
    assert.equal((row.text.match(/\{\s*"handling"/g) ?? []).length, 2);
    assert.match(row.text, /"object"\s*:\s*"client\.shell"/);
    assert.ok(row.id.includes('__literal__none__'));
  }
  for (const row of sonnet.rows) if (!twice.includes(row)) assert.deepEqual(firstToLast(row.text), parseAnswer(row.text));
  const unread = score(sonnet.design, { ...textsOf(sonnet.rows), ...Object.fromEntries(twice.map((row) => [row.id, ''])) }, reference).report;
  carries(
    log,
    [`\`${sonnet.design.model.id}\` 有 ${twice.length} 个回答先这样写`, `上面 ${twice.length} 个回答各有两个对象`, `\`${sonnet.design.model.id}\` 的 \`literal/none\` 两侧都对的任务从 ${unread.arms['literal/none'].bothSides} 条变成 ${sonnet.score.arms['literal/none'].bothSides} 条`],
    [`${twice.length} answers of \`${sonnet.design.model.id}\` wrote it that way first`, `The ${twice.length} answers above each had two objects`, `the tasks of \`${sonnet.design.model.id}\` on which \`literal/none\` is right on both sides go from ${unread.arms['literal/none'].bothSides} to ${sonnet.score.arms['literal/none'].bothSides}`],
  );
  assert.deepEqual([twice.length, unread.arms['literal/none'].bothSides, sonnet.score.arms['literal/none'].bothSides], [3, 6, 8]);
});

test('the second pilot: what the record page says about it', () => {
  const [haiku, sonnet] = ['pilot-2-haiku-5-5', 'pilot-2-sonnet-5-5'].map(stored);
  const both = [haiku, sonnet];
  const id = (run) => `\`${run.design.model.id}\``;
  for (const run of both) usageRow(run);
  for (const run of both) for (const arm of ARMS) assert.equal(run.score.arms[arm].sides.unfinished, 0);
  carries(log, [`第二次试点跑完`, `两个模型各 ${haiku.usage.trials} 个请求全部返回，${haiku.usage.answers + sonnet.usage.answers} 个回答里没有一个未完成`], [`The second pilot is done`, `All ${haiku.usage.trials} requests of each model came back, none of the ${haiku.usage.answers + sonnet.usage.answers} answers is unfinished`]);
  carries(
    page,
    ['两个模型都没有未完成的回答', `每组 ${haiku.score.tasks} 条任务、${haiku.score.tasks * 2} 侧，其中 ${haiku.score.confirmatoryTasks} 条任务属于前七族`],
    ['Neither model has an unfinished answer', `Each arm has ${haiku.score.tasks} tasks and ${haiku.score.tasks * 2} sides, and ${haiku.score.confirmatoryTasks} of the tasks belong to the first seven kinds`],
  );
  for (const arm of ARMS) {
    carries(
      page,
      [`|\`${arm}\`|${both.map((run) => `${run.score.arms[arm].bothSides}（${run.score.arms[arm].confirmatory.bothSides}）`).join('|')}|`],
      [`|\`${arm}\`|${both.map((run) => `${run.score.arms[arm].bothSides} (${run.score.arms[arm].confirmatory.bothSides})`).join('|')}|`],
    );
    for (const run of both) {
      const { sides, portable } = run.score.arms[arm];
      assert.deepEqual([sides.critical, portable.answers, portable.tasks], [0, run.score.tasks * 2, run.score.tasks]);
      const rows = [`|\`${arm}\`|${id(run)}|${sides.correct}|${sides.correct_clarification}|${sides.wrong}|${sides.unneeded_stop}|`, `|\`${arm}\`|${id(run)}|${portable.rightElsewhere}|${portable.oneAnswerBothSides}|`];
      carries(page, rows, rows);
    }
  }
  // Which way the two comparisons of the pre-registration point. A pilot tests neither.
  carries(
    page,
    [`\`service/none\` 两侧都对而 \`role/none\` 不是的任务，${id(haiku)} 有 ${haiku.score.tests.h1.onlyService} 条，${id(sonnet)} 有 ${sonnet.score.tests.h1.onlyService} 条，反过来的一条也没有`, '两个模型都没有一条任务分出高低'],
    [`the tasks on which \`service/none\` is right on both sides and \`role/none\` is not number ${haiku.score.tests.h1.onlyService} for ${id(haiku)} and ${sonnet.score.tests.h1.onlyService} for ${id(sonnet)}, and the reverse has none`, 'neither model has a single task that separates them'],
  );
  for (const run of both) assert.deepEqual([run.score.tests.h1.onlyRole, run.score.tests.h2.onlyService, run.score.tests.h2.onlyLiteral], [0, 0, 0]);
  // A bed address carried into the plan by a custom declaration instead of being chosen by the program.
  const escaped = (run) => ARMS.map((arm) => run.score.arms[arm].routes.escaped);
  assert.deepEqual([escaped(haiku), escaped(sonnet)], [[0, 0, 0, 0, 0], [0, 1, 1, 0, 0]]);
  carries(
    page,
    [`${id(sonnet)} 在 \`role/none\` 和 \`role/skill\` 里各有 ${sonnet.score.arms['role/none'].routes.escaped} 个回答把测试环境的地址写入 \`custom\` 声明`, `${id(haiku)} 没有这样的回答`],
    [`In \`role/none\` and \`role/skill\`, ${id(sonnet)} has ${sonnet.score.arms['role/none'].routes.escaped} answer each that wrote an address of the test environment into a \`custom\` declaration`, `${id(haiku)} has no such answer`],
  );
});
