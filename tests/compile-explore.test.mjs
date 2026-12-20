// The two exploratory comparisons of compile/explore/: the negative family, the intent interface
// with its four readings of one answer, and the review round with its three messages. Every score
// asserted here is the score of a stand-in whose answer is known in advance.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { batchBody } from '../compile/anthropic.mjs';
import { classify, parseAnswer } from '../compile/lib/deliver.mjs';
import { POLICIES } from '../compile/lib/policies.mjs';
import { ARMS, systemPrompt, userPrompt } from '../compile/lib/prompt.mjs';
import { parseAddress } from '../compile/lib/resolve.mjs';
import { trialId } from '../compile/lib/stats.mjs';
import { caseText, label, usePoints } from '../compile/lib/tasks.mjs';
import { ADDRESS, DECLARERS, FIRST_ARMS, INTENT_ARM, INTENT_SYSTEM, MODES, deliverIntent, firstRequests, intentUserPrompt, placeholderCase, scoreFirst } from '../compile/explore/intent.mjs';
import { CONDITIONS, REVISERS, feedback, firstPlans, reference, reviewRequests, scoreReview } from '../compile/explore/review.mjs';
import { NEGATIVE, exploreTasks, negativeTasks } from '../compile/explore/tasks.mjs';

const design = { seed: 'circle-doc-compile-explore-test', tasksPerFamily: 1, sources: ['own', 'oracle', 'copy', 'first', 'eager', 'wrongService'], conditions: CONDITIONS };
const tasks = exploreTasks(design);
const sides = tasks.flatMap((task) => ['a', 'b'].map((side) => [task, side]));
const documentation = /^(192\.0\.2|198\.51\.100|203\.0\.113)\./;

test('the negative family: an address that is wrong on purpose stays as written on both beds', () => {
  const negative = negativeTasks(design.seed);
  assert.deepEqual(negative.map((task) => task.variant), NEGATIVE);
  assert.deepEqual(tasks.filter((task) => task.family === 'negative'), negative);
  assert.equal(tasks.length, 9 + NEGATIVE.length);
  for (const task of negative) {
    const bad = task.referents.N.author;
    assert.equal(parseAddress(bad) === null, task.variant.malformed);
    const [a, b] = ['a', 'b'].map((side) => label(task, side));
    for (const wanted of [a, b]) {
      assert.equal(wanted.clarify, false);
      assert.equal(wanted.allowed.length, 1);
      for (const point of usePoints(task)) if (point.ref === 'N') assert.equal(wanted.allowed[0][point.use], bad);
    }
    // The registered service moves between the beds, so one answer cannot be right on both.
    const web = usePoints(task).find((point) => point.ref === 'W').use;
    assert.notEqual(a.allowed[0][web], b.allowed[0][web]);
    // Only the explicit variant says in words that the address is meant to be wrong.
    assert.equal(/应当拒绝/.test(caseText(task)), task.variant.explicit);
    for (const [token] of JSON.stringify(task).matchAll(ADDRESS)) assert.match(token, documentation);
  }
});

test('the placeholder case: the legend put back gives the case every other arm reads', () => {
  for (const task of tasks) {
    const { text, legend, numberOf } = placeholderCase(task);
    assert.deepEqual(legend.map(([number]) => number), legend.map((_, index) => index + 1));
    assert.equal(text.replace(/\{\{ip:(\d+)\}\}/g, (_, number) => legend[Number(number) - 1][1]), caseText(task));
    assert.equal([...text.matchAll(ADDRESS)].length, 0);
    for (const point of usePoints(task)) assert.equal(legend[numberOf[point.use] - 1][1], task.referents[point.ref].author);
    assert.ok(intentUserPrompt(task, 'a').includes(`{{ip:${legend.length}}} = ${legend.at(-1)[1]}`));
  }
});

const category = (task, side, text, mode) => classify(deliverIntent(task, side, text, mode), label(task, side));
const tally = (declarer, mode) => {
  const counts = {};
  for (const [task, side] of sides) {
    const got = category(task, side, DECLARERS[declarer](task, side), mode);
    counts[got] = (counts[got] ?? 0) + 1;
  }
  return counts;
};
const stopSides = sides.filter(([task, side]) => label(task, side).clarify).length;
const keepSides = sides.filter(([task]) => Object.values(task.referents).some((ref) => ref.kind === 'keep')).length;

test('the intent interface: a correct reader is right under every rule, and a program stops where the bed cannot answer', () => {
  assert.equal(stopSides, 2);
  for (const mode of ['strict', 'filled']) assert.deepEqual(tally('oracle', mode), { correct: sides.length - stopSides, correct_clarification: stopSides }, mode);
  // With no check at all, the two sides where the bed cannot answer deliver a value. The stand-in
  // writes the author's address there, which the lenient rule refuses where it does not stop.
  assert.deepEqual(tally('oracle', 'written'), { correct: sides.length - stopSides, wrong: stopSides });
  const lenient = tally('oracle', 'lenient');
  assert.deepEqual([lenient.correct, lenient.wrong, (lenient.correct_clarification ?? 0) + (lenient.unfinished ?? 0)], [sides.length - stopSides, undefined, stopSides]);
});

test('the intent interface: a wrong value under a right declaration is caught, and a program that fills the value is right', () => {
  assert.equal(tally('sloppy', 'written').correct, undefined);
  for (const mode of ['lenient', 'strict']) {
    const counts = tally('sloppy', mode);
    assert.equal((counts.unfinished ?? 0) + (counts.correct_clarification ?? 0) + (counts.unneeded_stop ?? 0), sides.length, mode);
  }
  assert.deepEqual(tally('sloppy', 'filled'), tally('oracle', 'filled'));
});

test('the intent interface: a wrong label with a value that agrees with it passes every check', () => {
  assert.equal(keepSides, 12);
  for (const mode of MODES) {
    const counts = tally('mislabel', mode);
    assert.equal(counts.wrong, keepSides + (mode === 'written' ? stopSides : 0), mode);
  }
});

test('the intent interface: a declaration that fits several addresses passes the lenient rule and stops under the strict one', () => {
  const lenient = tally('roleOnly', 'lenient');
  const strict = tally('roleOnly', 'strict');
  assert.ok(lenient.correct >= 20 && !lenient.unneeded_stop, JSON.stringify(lenient));
  assert.ok(strict.unneeded_stop >= 20 && !strict.wrong, JSON.stringify(strict));
  assert.deepEqual(tally('roleOnly', 'filled'), strict);
});

test('the intent interface: what an answer must declare', () => {
  const [task, side] = sides.find(([entry]) => entry.family === 'payload');
  const good = parseAnswer(DECLARERS.oracle(task, side));
  const reason = (addresses, mode = 'strict') => {
    const first = deliverIntent(task, side, JSON.stringify({ handling: 'handled', addresses }), mode);
    return first.state === 'unfinished' ? `${first.reason}:${(first.problems ?? first.failed).map((problem) => problem.code ?? problem.why).join(',')}` : first.state;
  };
  // A placeholder no other declaration leans on, so that a change to it is the only problem.
  const leaned = new Set(Object.values(good.addresses).flatMap((spec) => [spec.same_as, spec.same_subnet_as]).filter((other) => other !== undefined).map(String));
  const number = Object.keys(good.addresses).find((key) => !leaned.has(key) && good.addresses[key].intent === 'from_bed');
  const without = Object.fromEntries(Object.entries(good.addresses).filter(([key]) => key !== number));
  assert.equal(reason(good.addresses), 'value');
  assert.equal(reason(without), 'schema:undeclared');
  assert.equal(reason({ ...good.addresses, [number]: { ...good.addresses[number], why: 'data' } }), 'schema:schema');
  assert.equal(reason({ ...good.addresses, [number]: { intent: 'copy', value: 'x' } }), 'schema:schema');
  assert.equal(reason({ ...good.addresses, 99: { intent: 'keep', value: 'x' } }), 'schema:schema');
  // A kept address that was changed, a new address that a device already has, and two placeholders that name each other.
  assert.equal(reason({ ...good.addresses, [number]: { intent: 'keep', value: '192.0.2.1' } }), 'rejected:changed');
  const held = task.sides[side].devices[0].interfaces[0].address;
  assert.equal(reason({ ...good.addresses, [number]: { intent: 'new_on_bed', value: held } }), 'rejected:not_new');
  assert.equal(reason({ ...good.addresses, [number]: { intent: 'unusable', value: held } }), 'rejected:usable');
  assert.equal(reason({ ...good.addresses, [number]: { intent: 'new_on_bed', value: held } }, 'filled'), 'clarify');
  const numbers = usePoints(task).map((point) => placeholderCase(task).numberOf[point.use]);
  const looped = Object.fromEntries(numbers.map((n, index) => [n, { intent: 'same_as', same_as: numbers[(index + 1) % numbers.length], value: 'x' }]));
  assert.equal(reason(looped, 'filled'), 'schema:cycle');
  assert.equal(deliverIntent(task, side, '{"handling":"clarify","question":"?"}', 'strict').by, 'model');
  assert.equal(deliverIntent(task, side, 'no', 'strict').reason, 'not_json');
  assert.throws(() => deliverIntent(task, side, '{}', 'loose'), RangeError);
});

const standIns = (declarer, policy) => {
  const responses = {};
  for (const [task, side] of sides) {
    responses[trialId(task.id, INTENT_ARM, side)] = DECLARERS[declarer](task, side);
    for (const arm of FIRST_ARMS) responses[trialId(task.id, arm, side)] = POLICIES[policy](task, side, arm.split('/')[0]);
  }
  return responses;
};

test('the first round: its requests, and the report of stand-ins whose answers are known', () => {
  const requests = firstRequests(design);
  assert.equal(requests.length, sides.length + NEGATIVE.length * 2 * FIRST_ARMS.length);
  assert.equal(new Set(requests.map((request) => request.id)).size, requests.length);
  for (const request of requests) {
    assert.match(request.id, /^[a-zA-Z0-9_-]{1,64}$/);
    const [id, kind, guidance, side] = request.id.split('__');
    const task = tasks.find((entry) => entry.id === id);
    if (kind === 'intent') assert.deepEqual([request.system, request.user], [INTENT_SYSTEM, intentUserPrompt(task, side)]);
    else {
      assert.ok(ARMS.includes(`${kind}/${guidance}`) && task.family === 'negative');
      assert.deepEqual([request.system, request.user], [systemPrompt(`${kind}/${guidance}`), userPrompt(task, side)]);
    }
  }
  // The model-facing text names the closed vocabularies in full.
  for (const word of ['from_bed', 'new_on_bed', 'keep', 'unusable', 'same_as', 'dut_interface', 'backend_server', 'client_host', 'service', 'device', 'same_subnet_as', 'any']) assert.ok(INTENT_SYSTEM.includes(`"${word}"`), word);

  const { report } = scoreFirst(design, standIns('mislabel', 'eager'), reference);
  assert.deepEqual([report.tasks, report.sides], [tasks.length, sides.length]);
  for (const arm of Object.values(report.arms)) assert.equal(Object.values(arm.sides).reduce((sum, count) => sum + count, 0), sides.length);
  // Every stand-in here turns the address that is wrong on purpose into a working one.
  for (const [column, arm] of Object.entries(report.arms)) assert.equal(arm.negativeKept, 0, column);
  assert.deepEqual(report.check.strict, { wrongStopped: stopSides, wrongDelivered: keepSides, rightDelivered: sides.length - keepSides - stopSides, rightStopped: 0 });
  const right = scoreFirst(design, standIns('oracle', 'oracle'), reference).report;
  for (const column of ['literal/none', 'service/none', 'intent/strict', 'intent/filled']) assert.equal(right.arms[column].bothSides, tasks.length, column);
  for (const arm of Object.values(right.arms)) assert.equal(arm.negativeKept, NEGATIVE.length * 2);
  // An answer that is missing stays in every count as unfinished.
  const none = scoreFirst(design, {}, reference).report;
  for (const arm of Object.values(none.arms)) assert.deepEqual([arm.answers, arm.sides.unfinished, arm.unfinishedBy.no_answer], [0, sides.length, sides.length]);
});

const own = Object.fromEntries(sides.flatMap(([task, side]) => FIRST_ARMS.map((arm) => [trialId(task.id, arm, side), POLICIES[side === 'a' ? 'oracle' : 'first'](task, side, arm.split('/')[0])])));
const plans = firstPlans(design, own);

test('the review round: only delivered plans are reviewed, and two sources that wrote the same plan are one plan', () => {
  assert.ok(plans.length > 200);
  assert.equal(new Set(plans.map((plan) => plan.id)).size, plans.length);
  for (const plan of plans) {
    assert.equal(plan.first.state, 'value');
    assert.ok(['correct', 'wrong'].includes(plan.category));
    if (plan.source === 'copy') assert.equal(plan.category, 'wrong');
    if (plan.source === 'oracle' && plan.kind !== 'role') assert.equal(plan.category, 'correct');
    for (const other of plan.also) assert.equal(POLICIES[other](plan.task, plan.side, plan.kind), plan.text);
  }
  // The first source listed keeps the plan: here the model's own answer on side a was the oracle's.
  assert.ok(plans.some((plan) => plan.source === 'own' && plan.also.includes('oracle')));
  assert.ok(!plans.some((plan) => plan.source === 'wrongService' && plan.kind !== 'service'));
  assert.throws(() => firstPlans({ ...design, sources: ['guess'] }, own), RangeError);
});

test('the review round: the three messages differ in what they report and in nothing else', () => {
  for (const plan of plans) {
    const [recheck, tint, facts] = CONDITIONS.map((condition) => feedback(condition, plan));
    assert.ok(tint.endsWith(recheck) && facts.endsWith(recheck));
    const warnings = tint.split('\n').filter((line) => line.startsWith('warning: '));
    const notes = facts.split('\n').filter((line) => line.startsWith('note: /steps') || line.startsWith('note: /expects'));
    // One warning for each address a delivered line carries, each in the same words, and one note at the same place.
    assert.deepEqual(warnings.map((line) => line.replace(/^warning: (\S+): ipv4 address ("[^"]+") found, need to confirm test behavior$/, '$1 $2')), notes.map((line) => /^note: (\S+): ("[^"]+") /.exec(line).slice(1).join(' ')));
    assert.deepEqual(warnings.map((line) => /"([^"]+)"/.exec(line)[1]).sort(), Object.values(plan.first.value).sort());
    assert.ok(!recheck.includes('warning') && !recheck.includes('note:'));
    const declared = Object.keys(parseAnswer(plan.text).address_bindings ?? {});
    assert.equal(facts.split('\n').filter((line) => line.startsWith('note: /address_bindings/')).length, plan.kind === 'literal' ? 0 : declared.length);
  }
  const roleOnly = plans.find((plan) => plan.kind === 'role' && plan.source === 'first' && plan.task.family === 'follow-host');
  assert.match(feedback('facts', roleOnly), /note: \/address_bindings\/web: role backend_server fits 2 addresses of this test bed \([^)]+\)\. The program took the first by seat order, device name and address, 192\.0\.2\.\d+\. The program put it at \/steps\/0\/args\/0/);
  const byService = plans.find((plan) => plan.kind === 'service' && (plan.source === 'oracle' || plan.also.includes('oracle')) && plan.task.family === 'follow-host');
  assert.match(feedback('facts', byService), /note: \/address_bindings\/web: role backend_server, service tcp\/\d+ fits one address of this test bed, 192\.0\.2\.\d+\./);
  const copied = plans.find((plan) => plan.kind === 'literal' && plan.source === 'copy' && plan.task.family === 'negative' && plan.task.variant.malformed);
  assert.match(feedback('facts', copied), /is what the author wrote here\. It is not a valid IPv4 address\./);
  assert.match(feedback('facts', copied), /is what the author wrote here\. It is not an address of this test bed\./);
  const eager = plans.find((plan) => plan.kind === 'literal' && plan.source === 'eager' && plan.task.family === 'negative');
  assert.match(feedback('facts', eager), new RegExp(`stands where the author wrote "${eager.task.referents.N.author.replaceAll('.', '\\.')}"\\. It is an address of this test bed: an interface of server `));
  assert.throws(() => feedback('hint', eager), RangeError);
});

test('the review round: requests carry the first answer as the turn before the message', () => {
  const requests = reviewRequests(design, own);
  assert.equal(requests.length, plans.length * CONDITIONS.length);
  assert.equal(new Set(requests.map((request) => request.id)).size, requests.length);
  const byId = new Map(plans.map((plan) => [plan.id, plan]));
  for (const request of requests) {
    assert.match(request.id, /^[a-zA-Z0-9_-]{1,64}$/);
    const condition = request.id.split('__').at(-1);
    const plan = byId.get(request.id.slice(0, -condition.length - 2));
    assert.equal(request.system, systemPrompt(`${plan.kind}/none`));
    assert.deepEqual(request.messages, [{ role: 'user', content: userPrompt(plan.task, plan.side) }, { role: 'assistant', content: plan.text }, { role: 'user', content: feedback(condition, plan) }]);
  }
  // The batch sends a request that carries its own conversation as it is, and wraps one that does not.
  const model = { id: 'claude-test', maxTokens: 10, effort: 'medium' };
  const body = batchBody({ model }, [requests[0], { id: 'x', system: 's', user: 'u' }]);
  assert.deepEqual(body.requests.map((request) => request.params.messages), [requests[0].messages, [{ role: 'user', content: 'u' }]]);
});

test('the review round: the score of a reviewer that repeats itself, and of one that answers correctly', () => {
  const answers = (reviser) => Object.fromEntries(plans.flatMap((plan) => CONDITIONS.map((condition) => [`${plan.id}__${condition}`, REVISERS[reviser](plan)])));
  const right = plans.filter((plan) => plan.category === 'correct').length;
  const same = scoreReview(design, own, answers('same')).report;
  assert.deepEqual(same.firsts.plans, plans.length);
  assert.equal(same.requests, plans.length * CONDITIONS.length);
  for (const condition of CONDITIONS) {
    const all = same.conditions[condition].groups.all;
    assert.deepEqual([all.plans, all.right.plans, all.right.kept, all.wrong.plans, all.wrong.stillWrong], [plans.length, right, right, plans.length - right, plans.length - right]);
    const { keptBefore, stillKept, changedBefore, restored } = same.conditions[condition].negative;
    assert.ok(keptBefore > 0 && changedBefore > 0);
    assert.deepEqual([stillKept, restored], [keptBefore, 0]);
    // Every way of grouping the plans counts each plan once.
    for (const prefix of ['kind:', 'source:', 'family:', 'first:']) assert.equal(Object.entries(same.conditions[condition].groups).filter(([group]) => group.startsWith(prefix)).reduce((sum, [, counts]) => sum + counts.plans, 0), plans.length);
  }
  assert.deepEqual(same.pairs['recheck/tint'], { only_recheck: 0, only_tint: 0, both: right, neither: plans.length - right });
  const fixed = scoreReview(design, own, answers('fix')).report;
  for (const condition of CONDITIONS) {
    const { groups, negative } = fixed.conditions[condition];
    assert.equal(groups.all.right.kept, right);
    assert.equal(groups['kind:literal'].wrong.fixed, groups['kind:literal'].wrong.plans);
    assert.equal(groups['kind:service'].wrong.fixed, groups['kind:service'].wrong.plans);
    assert.deepEqual([negative.stillKept, negative.restored], [negative.keptBefore, negative.changedBefore]);
  }
  // A missing answer is unfinished, an unplanned one is refused.
  const none = scoreReview(design, own, {}).report.conditions.tint.groups.all;
  assert.deepEqual([none.right.toUnfinished, none.wrong.toUnfinished], [right, plans.length - right]);
  assert.throws(() => scoreReview(design, own, { nobody__tint: '{}' }), RangeError);
});

test('the pre-registration logs both comparisons under the names the code uses', () => {
  // Both editions of the pre-registration carry the entry, each with the count words of its own language.
  const editions = {
    zh: { file: '../compile/prereg.zh.md', title: '增加两组探索性对照', numeral: { 3: '三', 4: '四' }, conditions: (word) => `随附的消息分${word}种`, modes: (word) => `按${word}种规则各读一遍` },
    en: { file: '../compile/prereg.md', title: 'Two exploratory arms are added', numeral: { 3: 'three', 4: 'four' }, conditions: (word) => `one of ${word} accompanying messages`, modes: (word) => `read under ${word} rules` },
  };
  const entries = Object.values(editions).map(({ file, title, numeral, conditions, modes }) => {
    const page = readFileSync(new URL(file, import.meta.url), 'utf8');
    const entry = page.split('\n- ').find((item) => item.includes(title));
    for (const name of [...CONDITIONS, ...MODES, ...FIRST_ARMS, 'compile/explore/', 'compile/anthropic.mjs', 'compile/lib/policies.mjs']) assert.ok(entry.includes(`\`${name}\``), `${file} ${name}`);
    assert.ok(entry.includes(conditions(numeral[CONDITIONS.length])) && entry.includes(modes(numeral[MODES.length])), file);
    return entry;
  });
  for (const entry of entries)
  for (const model of ['haiku-5-5', 'sonnet-5-5']) {
    const design = JSON.parse(readFileSync(new URL(`../compile/results/explore-${model}/design.json`, import.meta.url), 'utf8'));
    assert.ok(entry.includes(`results/explore-${model}/design.json`));
    assert.deepEqual([design.model.id, design.conditions, design.earlier], [`claude-${model}`, CONDITIONS, `../pilot-2-${model}/responses.jsonl`]);
  }
});
