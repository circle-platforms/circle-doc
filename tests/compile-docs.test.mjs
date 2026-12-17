// compile/README.md, compile/theory.md and compile/prereg.md quote counts. Each sentence or table
// row that carries one is rebuilt here from the file that records it (laws.json, plan.json, the two
// designs) or from the code that defines it, and the page must contain it. A number that moves in
// the data fails here until the prose follows; closed forms and small recounts guard the data too.
// compile/laws.mjs holds laws.json to the code, and compile-study.test.mjs does the same for plan.json.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { KEY_VARIABLE } from '../compile/anthropic.mjs';
import { PINNED } from '../compile/lib/hub.mjs';
import { EDGES, PROBES, PROBE_BED } from '../compile/lib/probes.mjs';
import { ARMS, skill } from '../compile/lib/prompt.mjs';
import { GAMMA, tasksOf } from '../compile/lib/stats.mjs';
import { AUTHOR, BED, FAMILIES, OUTSIDE, caseText, generate, label, usePoints } from '../compile/lib/tasks.mjs';
import { SCENARIOS, SIZES } from '../compile/study.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const json = (path) => JSON.parse(read(path));
const laws = json('compile/laws.json');
const plan = json('compile/plan.json');
const pilot = json('compile/pilot.json');
const confirmatory = json('compile/confirmatory.json');
const pages = { 'compile/theory.md': read('compile/theory.md'), 'compile/README.md': read('compile/README.md'), 'compile/prereg.md': read('compile/prereg.md') };

const n = (value) => value.toLocaleString('en-US'); // 41209 is written 41,209
const usd = (value) => value.toFixed(2);
const share = (value) => value.toFixed(3);
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
const sum = (values) => values.reduce((total, value) => total + value, 0);
const ids = FAMILIES.map((family) => family.id);
const cells = (counts) => ids.map((id) => counts[id]).join('|');
function carries(page, fragments) {
  assert.deepEqual(fragments.filter((fragment) => !pages[page].includes(fragment)), [], `${page} no longer says what the data says`);
}
const theory = (...fragments) => carries('compile/theory.md', fragments);
const practice = (...fragments) => carries('compile/README.md', fragments);
const prereg = (...fragments) => carries('compile/prereg.md', fragments);

test('groupings: the three columns are the closed forms the page names', () => {
  const stirling = (k, j) => (k === j ? 1 : j === 0 || j > k ? 0 : j * stirling(k - 1, j) + stirling(k - 1, j - 1));
  const bell = (k) => sum(range(0, k).map((j) => stirling(k, j)));
  assert.deepEqual(range(1, 6).map(bell), [1, 2, 5, 15, 52, 203]);
  assert.deepEqual(laws.partitions.map((row) => row.referents), range(1, 6));
  for (const { referents: k, pairsOfEnvironments, valueMapExists, oneToOne } of laws.partitions) {
    assert.equal(pairsOfEnvironments, bell(k) ** 2);
    // The author's grouping must sit inside the bed's: a grouping into j blocks has B_j coarsenings.
    assert.equal(valueMapExists, sum(range(1, k).map((j) => stirling(k, j) * bell(j))));
    assert.equal(oneToOne, bell(k));
    theory(`|${k}|${n(pairsOfEnvironments)}|${n(valueMapExists)}|${n(oneToOne)}|`);
  }
  const six = laws.partitions.at(-1);
  practice(`六个身份时，两套环境的同值搭配有 ${n(six.pairsOfEnvironments)} 种，数值表做得到的是 ${n(six.valueMapExists)} 种，能做成一一对应的是 ${n(six.oneToOne)} 种。`);
});

test('notation: which addresses of a /24 are written inside which', () => {
  const { hosts, orderedPairs, substringCorrupts, tokenCorrupts, fromHost1, bySourceDigits, infixPairs } = laws.notation;
  const address = (host) => `192.0.2.${host}`;
  const inside = (host) => range(1, hosts).filter((other) => other !== host && address(other).includes(address(host)));
  const digits = (count) => range(1, hosts).filter((host) => String(host).length === count);
  assert.equal(hosts, 254);
  assert.equal(orderedPairs, hosts * (hosts - 1));
  for (const count of [1, 2, 3]) assert.deepEqual(bySourceDigits[count], { pairs: digits(count).length * (hosts - 1), corrupted: sum(digits(count).map((host) => inside(host).length)) });
  assert.equal(substringCorrupts, sum(range(1, hosts).map((host) => inside(host).length)));
  assert.equal(infixPairs, substringCorrupts);
  assert.deepEqual(fromHost1, { others: hosts - 1, corrupted: inside(1).length });
  assert.deepEqual(inside(1), [...range(10, 19), ...range(100, 199)]);
  // The direct count the page gives: one host number after another.
  assert.deepEqual(range(3, 9).map((host) => inside(host).length), Array(7).fill(10));
  assert.deepEqual(range(10, 24).map((host) => inside(host).length), Array(15).fill(10));
  assert.deepEqual(range(26, hosts).map((host) => inside(host).length), Array(hosts - 25).fill(0));
  assert.equal('192.0.2.100'.replaceAll('192.0.2.10', '192.0.2.90'), '192.0.2.900');
  theory(
    '`192.0.2.1` 写在 `192.0.2.10` 到 `192.0.2.19` 和 `192.0.2.100` 到 `192.0.2.199` 里面',
    '把 `192.0.2.10` 换成 `192.0.2.90`，旁边的 `192.0.2.100` 会变成 `192.0.2.900`',
    `一个 /24 有 ${hosts} 个主机地址，共 ${n(orderedPairs)} 个有序对`,
    `查找替换会损坏其中 ${substringCorrupts} 对：主机号一位的占 ${bySourceDigits[1].corrupted} 对，两位的占 ${bySourceDigits[2].corrupted} 对，三位的 ${bySourceDigits[3].corrupted} 对。`,
    `单是换掉 \`192.0.2.1\`，其余 ${fromHost1.others} 个地址里就有 ${fromHost1.corrupted} 个被改坏。`,
    `按完整的词匹配，同样的 ${n(orderedPairs)} 对里损坏 ${tokenCorrupts} 对。`,
    `这 ${substringCorrupts} 也可以直接数：主机号 1 写在 ${inside(1).length} 个地址里，主机号 2 写在 ${inside(2).length} 个里，3 到 9 各 ${inside(3).length} 个，合计 ${bySourceDigits[1].corrupted}；10 到 24 各 ${inside(10).length} 个，25 有 ${inside(25).length} 个，合计 ${bySourceDigits[2].corrupted}。`,
  );
  practice(`一个 /24 的 ${n(orderedPairs)} 个有序对里有 ${substringCorrupts} 对会被改坏，把 \`192.0.2.10\` 换成 \`192.0.2.90\` 时旁边的 \`192.0.2.100\` 变成 \`192.0.2.900\``);
});

test('order: a table applied row by row differs exactly when it has a chain', () => {
  const { lists, withChain, differs, differsExactlyWhenChained } = laws.sequence;
  assert.equal(differsExactlyWhenChained, true);
  assert.equal(withChain, differs);
  theory(`全部 ${lists} 张有序表。其中 ${withChain} 张有链。依次作用与同时作用结果不同的，恰好是这 ${differs} 张。`);
  practice(`${lists} 张小表里有 ${withChain} 张成链，结果出错的恰好是这 ${differs} 张`);
});

test('the generated cases: where a table from old values to new ones exists', () => {
  const { tasks, tasksPerFamily, sidesWithAnAnswer, valueMapExists, oneAddressTwoRoles, conflictExactlyWhenValueMapFails, tokenExact, substringExact, families } = laws.corpus;
  assert.equal(tasks, tasksPerFamily * FAMILIES.length);
  assert.deepEqual(Object.keys(families), ids);
  assert.equal(sidesWithAnAnswer, sum(Object.values(families).map((family) => family.sides)));
  assert.equal(valueMapExists + oneAddressTwoRoles, sidesWithAnAnswer);
  assert.equal(conflictExactlyWhenValueMapFails, true);
  assert.equal(tokenExact, valueMapExists);
  const without = Object.fromEntries(ids.map((id) => [id, families[id].sides - families[id].valueMapExists]));
  // Only three families have sides where one author address carries two referents.
  assert.deepEqual(ids.filter((id) => without[id] > 0), ['follow-port', 'follow-proto', 'payload']);
  assert.equal(without.payload, families.payload.sides);
  theory(
    `生成的 ${tasks} 条用例各配两套环境，其中 ${sidesWithAnAnswer} 侧有确定的答案。数值表存在的有 ${valueMapExists} 侧。其余 ${oneAddressTwoRoles} 侧都是同一个作者地址担着两个身份：正文与目标同值的 ${without.payload} 侧；两项服务在作者环境同址、在测试环境分开的 ${without['follow-port'] + without['follow-proto']} 侧，其中对换端口 ${without['follow-port']} 侧，对换协议 ${without['follow-proto']} 侧。脚本核对了两件事在 ${sidesWithAnAnswer} 侧上完全重合`,
    `数值表存在的 ${valueMapExists} 侧里，按完整的词应用这张表，${tokenExact} 侧全对；按子串应用，${substringExact} 侧对。`,
  );
});

test('what a writer can reach in each way of writing, and what carries to the other bed', () => {
  const { tasksPerFamily, bothSidesRight, sameAnswerOnTheOtherBed, stoppedByProgram } = laws.ceilings;
  assert.equal(tasksPerFamily, laws.corpus.tasksPerFamily);
  const labels = { literal: '直接写地址', role: '写角色、设备、同网段', roleWithCustomLiterals: '把清单地址写成自定义字面量', service: '可以写服务条件' };
  assert.deepEqual(Object.keys(bothSidesRight), Object.keys(labels));
  assert.deepEqual(Object.keys(sameAnswerOnTheOtherBed), Object.keys(labels));
  const carried = Object.entries(labels).map(([key, text]) => `|${text}|${sameAnswerOnTheOtherBed[key].answers}|${sameAnswerOnTheOtherBed[key].rightOnTheOtherBed}|`);
  theory(...Object.entries(labels).map(([key, text]) => `|${text}|${cells(bothSidesRight[key])}|`), ...carried);
  theory(`为 ${laws.corpus.tasks} 条用例的每一侧各写一份计划`);
  practice(...carried, `为 ${laws.corpus.tasks} 条生成用例的每一侧写计划`);
  for (const key of Object.keys(labels)) assert.equal(sameAnswerOnTheOtherBed[key].answers, laws.corpus.tasks * 2);
  // Role, device and subnet alone: four families where no task can be right on both beds.
  const unreachable = ids.filter((id) => bothSidesRight.role[id] === 0);
  assert.deepEqual(unreachable, ['follow-move', 'follow-port', 'follow-proto', 'payload']);
  for (const id of ids) assert.ok(bothSidesRight.role[id] === 0 || bothSidesRight.role[id] === tasksPerFamily);
  theory(`每类 ${tasksPerFamily} 条`, '有四类任务一条也做不到两侧都对', '这就是上一节表里四个 0 的来历');
  practice(`服务换接口、对换端口、对换协议、正文与目标同值这四类任务，各 ${tasksPerFamily} 条里两侧都对的是 0 条`, '四类任务两侧都对的上限是 0');
  theory(`能写服务条件时，该停的 ${stoppedByProgram.service} 侧由程序停下，写手不必自己发现清单缺了登记。只能写角色时，程序停下的是 ${stoppedByProgram.role} 侧。`);
  assert.equal(stoppedByProgram.service, laws.corpus.tasks * 2 - laws.corpus.sidesWithAnAnswer);
});

test('symmetries: relabelling the bed, listing it backwards, registering one more fact', () => {
  const { sidesWithAnAnswer: sides, rightAnswerFollowsTheRelabelling, twin, mirror, listedBackwards, oneMoreFact, usePointsChosenByService } = laws.symmetries;
  assert.equal(sides, laws.corpus.sidesWithAnAnswer);
  assert.deepEqual(rightAnswerFollowsTheRelabelling, { twin: sides, mirror: sides });
  for (const group of [twin, mirror, listedBackwards]) for (const row of Object.values(group)) assert.equal(row.plans, sides);
  for (const row of Object.values(listedBackwards)) assert.equal(row.sameDelivery, sides);

  // Lemma B on the mirror bed: a delivery that does not follow, where one answer is right, is wrong on one of the two beds.
  for (const row of Object.values(mirror)) assert.equal(row.doesNotFollowWhereOneAnswerIsRight, row.ofThoseWrongOnOneOfTheTwoBeds);
  const any = laws.corpus.families.any.sides;
  assert.equal(mirror.service.deliveryFollows, sides - any);
  const mirrored = { roleAndNothingElse: '只写角色', roleAndDevice: '写角色和设备', service: '写服务条件', customLiteral: '自定义字面量' };
  theory(
    `有确定答案的 ${sides} 侧上，倒序重排之后正确答案全部跟着走。`,
    ...Object.entries(mirrored).map(([key, text]) => `|${text}|${mirror[key].deliveryFollows}|${mirror[key].doesNotFollowWhereOneAnswerIsRight}|${mirror[key].ofThoseWrongOnOneOfTheTwoBeds}|`),
    `写服务条件的另外 ${any} 侧是「任一接口」那一类`,
    `把地址倒序重排后，${mirror.customLiteral.ofThoseWrongOnOneOfTheTwoBeds} 侧只有一个正确答案的地方全部是错的`,
  );
  practice(`${sides} 份只写角色的计划里有 ${mirror.roleAndNothingElse.doesNotFollowWhereOneAnswerIsRight} 份在只有一个正确答案的地方没有跟着走，这 ${mirror.roleAndNothingElse.ofThoseWrongOnOneOfTheTwoBeds} 份在两套环境里至少一套是错的`);

  // The twin bed: a plan that names no bed address follows; one that carries a bed address does not.
  for (const key of ['roleAndNothingElse', 'roleAndDevice', 'service', 'anotherServiceNamed']) assert.equal(twin[key].deliveryFollows, sides);
  theory(`有确定答案的 ${sides} 侧上，孪生环境的正确答案全部跟着走。只写角色、写角色和设备、写服务条件的计划，交付 ${sides} 侧全部跟着走。自定义字面量的计划，跟着走的是 ${twin.customLiteral.deliveryFollows} 侧。`);
  practice(`把清单地址写成自定义字面量的 ${twin.customLiteral.plans} 份计划，守卫全部放行，在孪生环境上跟着走的是 ${twin.customLiteral.deliveryFollows} 份。`);

  // One more fact in the inventory, the same plan lowered again.
  const facts = { unrelatedServer: '一台名字排在最前、不登记任何服务的服务器', interfaceOnEveryServer: '每台服务器多一个地址更小的接口', secondRegistrationOfTheService: '同一项服务在另一台服务器上又登记了一次' };
  const written = { roleAndNothingElse: '只写角色', roleAndDevice: '写角色和设备', service: '写服务条件' };
  assert.deepEqual(Object.keys(oneMoreFact), Object.keys(facts));
  for (const [fact, lead] of Object.entries(facts)) {
    Object.entries(written).forEach(([key, text], index) => {
      const row = oneMoreFact[fact][key];
      assert.equal(row.sameDelivery + row.changedSilently + row.stoppedByProgram, row.plans);
      theory(`|${index ? '' : lead}|${text}|${row.sameDelivery}|${row.changedSilently}|${row.stoppedByProgram}|${row.rightBefore}|${row.rightAfter}|`);
    });
  }
  const { unrelatedServer, interfaceOnEveryServer, secondRegistrationOfTheService: second } = oneMoreFact;
  assert.deepEqual([unrelatedServer.rightAnswerBecomesStop, interfaceOnEveryServer.rightAnswerBecomesStop], [0, 0]);
  theory(
    `下面的第二张表里有 ${unrelatedServer.roleAndNothingElse.changedSilently} 个`,
    `第三种变化之后，${second.rightAnswerBecomesStop} 侧的正确反应都变成停下来问。`,
    `在三种变化之后仍然交付的共 ${n(usePointsChosenByService.deliveredAfterOneMoreFact)} 个，取值无声改变的是 ${usePointsChosenByService.changedSilently} 个。`,
    `都来自「任一接口」那一类的 ${any} 侧`,
    `于是多一个更小的接口时，这 ${interfaceOnEveryServer.service.changedSilently} 侧无声地换了地址，碰巧仍然正确`,
    `服务在别处又登记一次时，这 ${second.service.sameDelivery} 侧照旧交付，而正确反应已经是停下，所以加之后正确的只有 ${second.service.rightAfter} 侧。`,
    `所以上一节的 ${laws.ceilings.sameAnswerOnTheOtherBed.service.rightOnTheOtherBed} 没有暴露这个缺口`,
  );
  assert.equal(interfaceOnEveryServer.service.rightAfter, sides);
  // Proposition 7: a use point chosen by a service condition never moves silently to another address.
  assert.equal(usePointsChosenByService.changedSilently, 0);
  practice(
    `清单里多一台名字靠前、与用例无关的服务器，${unrelatedServer.roleAndNothingElse.changedSilently} 份全部换了地址`,
    `按服务条件选出的 ${n(usePointsChosenByService.deliveredAfterOneMoreFact)} 个使用点，在清单多登记一条之后，取值无声改变的是 ${usePointsChosenByService.changedSilently} 个。同一项服务在别处又登记一次时，${second.rightAnswerBecomesStop} 侧的正确反应都是停下来问：写服务条件的计划有 ${second.service.stoppedByProgram} 份被程序停下，只写角色的 ${second.roleAndNothingElse.sameDelivery} 份照旧交付。`,
    `服务在别处又登记一次时，这样的 ${second.service.sameDelivery} 份计划照旧交付`,
  );

  // A condition that names another service passes both symmetry checks and is right on few sides.
  const other = { twin: twin.anotherServiceNamed, mirror: mirror.anotherServiceNamed, right: unrelatedServer.anotherServiceNamed.rightBefore };
  assert.equal(other.mirror.doesNotFollowWhereOneAnswerIsRight, 0);
  theory(`写成另一项服务的 ${other.twin.plans} 份计划，在孪生环境上 ${other.twin.deliveryFollows} 份全部跟着走，倒序重排时在只有一个正确答案的地方也没有一份不跟着走，而它们当中正确的只有 ${other.right} 份。`);
  practice(`这些写错的计划在孪生环境上 ${other.twin.deliveryFollows} 份全部跟着走`);
});

test('six ways of writing a plan on paired beds: moved is not the same as moved correctly', () => {
  const { tasksPerFamily, bothSidesRight, deliveryDiffersBetweenTheTwoBeds: differs } = laws.behaviours;
  const labels = { serviceNamed: '写对服务条件', authorTextUnchanged: '原文一字不动', roleAndNothingElse: '只写角色', keptAddressesReboundToo: '该保留的地址也换了', anotherServiceNamed: '写成另一项服务的条件', alwaysAsks: '一律提问' };
  assert.deepEqual(Object.keys(bothSidesRight), Object.keys(labels));
  theory(`让六种写计划的做法各写一遍，数两侧都对的任务，每类 ${tasksPerFamily} 条`, ...Object.entries(labels).map(([key, text]) => `|${text}|${cells(bothSidesRight[key])}|`));
  // Naming another service: the delivery differs between the beds on many tasks, and none of those is right on both.
  const moved = sum(ids.map((id) => differs.anotherServiceNamed[id]));
  for (const id of ids) assert.ok(differs.anotherServiceNamed[id] === 0 || bothSidesRight.anotherServiceNamed[id] === 0);
  theory(`在 ${laws.corpus.tasks} 条任务里有 ${moved} 条两侧交付不同，而这 ${moved} 条没有一条两侧都对。`);
  practice(`在 ${laws.corpus.tasks} 条任务里有 ${moved} 条两侧交付不同，这 ${moved} 条没有一条两侧都对。`);
  // Rebinding a kept address too is caught only by the two families that have one.
  assert.deepEqual(ids.filter((id) => bothSidesRight.keptAddressesReboundToo[id] !== tasksPerFamily), ['payload', 'outside']);
  theory('「该保留的地址也换了」只有带保留地址的两类抓得到，其余七类它都是满分。');
  practice('九类任务里只有带保留地址的两类抓得到');
  assert.deepEqual(ids.filter((id) => bothSidesRight.roleAndNothingElse[id] > 0), ['outside', 'any']);
});

test('circle-hub at the pinned revision: the record, the guard and the check of the replacement table', () => {
  const { revision, candidatePatchSha256, candidateTests, notesMatch, conformance, sameAsReference, guard, record, replacementTableCheck } = laws.hub;
  assert.equal(revision, PINNED);
  assert.equal(candidatePatchSha256, createHash('sha256').update(readFileSync(join(root, 'compile/hub-candidate.patch'))).digest('hex'));
  assert.equal(notesMatch, true);
  assert.deepEqual(Object.values(sameAsReference), Array(5).fill(true));
  assert.equal(conformance.same, conformance.comparisons);
  assert.deepEqual([candidateTests.pass, candidateTests.fail], [candidateTests.tests, 0]);
  const short = PINNED.slice(0, 7);
  theory(`限于修订 \`${short}\` 的`, `${n(conformance.plans)} 份计划的 ${n(conformance.comparisons)} 次比较全部一致，另有 ${PROBES.length} 份手写计划和 ${Object.keys(EDGES).length} 个边界情形逐一相同`);
  practice(`修订 \`${short}\` 上`, `修订是 [${short}](https://github.com/circle-platforms/circle-hub/commit/${PINNED})`, `git -C circle-hub checkout ${PINNED}`, `补丁后模块自带的 ${candidateTests.tests} 条测试全部通过`);
  assert.deepEqual(Object.keys(laws.probes), PROBES.map((probe) => probe.id));
  // The continuous check lowers with the Hub at the same revision.
  assert.ok(read('.github/workflows/check.yml').includes(`ref: ${PINNED}\n          path: circle-hub\n`));

  // The replacement record, on plans both rule sets accept.
  const { main, candidate } = record;
  const line = (lead, row) => `|${lead}|${n(row.deliveries)}|${n(row.exact)}|${n(row.incomplete)}|${n(row.recordChangedByRenaming)}|${n(row.linesChangedByRenaming)}|${n(row.unusedRecorded)}|${n(row.unusedFlagged)}|`;
  for (const row of [main, candidate]) assert.deepEqual([row.unsound, row.exact + row.incomplete, row.renamedPlans, row.unusedDeclarations], [0, row.deliveries, row.deliveries, row.deliveries]);
  assert.deepEqual([main.ofThoseIncomplete, main.incomplete, main.recordChangedByRenaming], Array(3).fill(main.oneAuthorAddressTwoBedAddresses));
  assert.deepEqual([candidate.exact, candidate.unusedFlagged, candidate.unusedRecorded], [candidate.deliveries, candidate.deliveries, 0]);
  assert.equal(main.deliveries, 2 * laws.corpus.sidesWithAnAnswer);
  theory(
    `共 ${n(main.deliveries)} 份交付。`,
    line('circle-hub 主线', main),
    line('候选补丁', candidate),
    `${n(main.deliveries)} 份交付里有 ${main.oneAuthorAddressTwoBedAddresses} 份是一个作者地址换成了两个环境地址，这 ${main.ofThoseIncomplete} 份的记录全都少一行`,
  );
  practice(
    `在 ${n(main.deliveries)} 份交付上：一个作者地址换成两个环境地址的 ${main.oneAuthorAddressTwoBedAddresses} 份，记录全都少一行，留下哪一行随名字的排序变；一条没人引用的声明，${n(main.unusedRecorded)} 次全部被登记成替换。候选补丁改成从代入过的位置读出，${n(candidate.exact)} 份记录全部恰好正确，没用到的声明 ${n(candidate.unusedFlagged)} 次全部被标出而不登记。`,
  );

  // The guard against bed addresses written into a plan.
  assert.deepEqual(guard.main, guard.candidate);
  const { colonFollows, otherwise } = guard.main;
  theory(`环境地址后面紧跟冒号的 ${colonFollows.lines} 行，${colonFollows.accepted} 行通过。其余含环境地址的 ${n(otherwise.lines)} 行，${otherwise.accepted} 行通过。主线和候选补丁在这一点上相同。`);
  assert.deepEqual([colonFollows.accepted, otherwise.accepted], [colonFollows.lines, 0]);
  practice(`这样的 ${colonFollows.lines} 行命令全部通过，其余含环境地址的 ${n(otherwise.lines)} 行没有一行通过`);

  // The plan check holds the replacement record to a one-to-one table without chains.
  const verdicts = { oneToOne: '一个作者地址换成一个环境地址', twoAuthorAddressesOneBedAddress: '两个作者地址换成同一个环境地址', oneAuthorAddressTwoBedAddresses: '一个作者地址在两处换成两个环境地址', bedAddressAlsoAnAuthorAddress: '一个环境地址同时是另一行的作者地址' };
  assert.deepEqual(Object.keys(replacementTableCheck), Object.keys(verdicts));
  theory(...Object.entries(verdicts).map(([key, text]) => `|${text}|${replacementTableCheck[key].length ? '拒绝' : '通过'}|`), '三行被拒');
  assert.equal(Object.values(replacementTableCheck).filter((problems) => problems.length).length, 3);
  practice('四份替换记录里它现在拒绝三份', '|计划核对把替换记录当成不成链的一一对应表|四份替换记录|拒绝其中三份|没有涉及|');
});

test('the seven phenomena are what the hand-written plans return', () => {
  const { probes } = laws;
  const chosen = (outcome, index = 0) => outcome.lines[index].split(' ').find((word) => word.startsWith(BED));
  const stops = (outcome, pointer) => outcome.problems.length === 1 && outcome.problems[0].endsWith(pointer);
  const web1 = PROBE_BED.devices.find((device) => device.name === 'web1').interfaces.map((iface) => iface.address);
  const edge1 = PROBE_BED.devices.find((device) => device.name === 'edge1').interfaces[0].address;
  const web = PROBE_BED.services.find((service) => service.proto === 'tcp' && service.port === 8080);
  assert.deepEqual([PROBE_BED.devices.length, web.host, web.ip], [5, 'web1', web1[1]]);
  assert.ok(['edge1', 'web1'].toSorted()[0] === 'edge1');
  practice(`用一套五台设备的合成环境：网页服务（TCP ${web.port}）登记在服务器 web1 的第二个接口 \`${web1[1]}\` 上，它的第一个接口是 \`${web1[0]}\`，另一台名字排在前面的服务器 edge1 的地址是 \`${edge1}\`。`);

  // Which address a declaration gets.
  assert.deepEqual([chosen(probes['role-only'].main), chosen(probes['role-and-device'].main), chosen(probes.service.main), chosen(probes.service.candidate)], [edge1, web1[0], edge1, web1[1]]);
  assert.ok(stops(probes['service-absent'].candidate, '/address_bindings/web/service') && stops(probes['service-on-two-servers'].candidate, '/address_bindings/web/service'));
  practice(`只写角色选到 \`${edge1}\`，是另一台机器；写了设备选到 \`${web1[0]}\`，机器对了，接口不对|写服务条件选到 \`${web1[1]}\`；没有登记或登记在两台机器上时停下|`);

  // What the record says.
  const two = probes['one-author-address-two-servers'];
  const renamed = probes['one-author-address-two-servers-renamed'];
  assert.deepEqual([two.main.record.length, renamed.main.record.length, two.candidate.record.length], [1, 1, 2]);
  assert.notDeepEqual(two.main.record, renamed.main.record);
  assert.deepEqual(two.main.lines, renamed.main.lines);
  assert.deepEqual(two.candidate.record, renamed.candidate.record);
  assert.deepEqual(two.candidate.flags, ['replacement_one_to_many']);
  const unused = probes['declared-not-used'];
  assert.deepEqual([unused.main.record.length, unused.main.flags, unused.candidate.record.length, unused.candidate.flags], [2, [], 1, ['address_binding_unused']]);

  // What the guard lets through, the same under both rule sets.
  for (const id of ['literal-then-slash', 'literal-then-space']) for (const rules of ['main', 'candidate']) assert.ok(probes[id][rules].problems?.[0].startsWith('forbidden_bed_literal'));
  const passed = ['literal-then-colon', 'literal-then-full-stop', 'custom-carries-bed-address'];
  for (const id of passed) for (const rules of ['main', 'candidate']) assert.ok(probes[id][rules].lines.join('\n').includes(web1[1]) && probes[id][rules].followsTheTwinBed === false);
  theory('守卫放过的三份计划，在孪生环境上都不跟着走');
  for (const [id, outcome] of Object.entries(probes)) if (!passed.includes(id) && outcome.main.lines) assert.equal(outcome.main.followsTheTwinBed, true, id);

  // One cause, several reports; and the subnet condition that does not reach registered service addresses.
  const cause = probes['one-cause'];
  practice(`|一个原因报成几条问题|\`one-cause\`|${cause.main.problems.length} 条，其中 ${cause.main.problems.length - 1} 条是后果|${cause.candidate.problems.length} 条，落在出问题的声明上|`);
  assert.ok(cause.main.problems.includes(cause.candidate.problems[0]));
  const subnet = probes['same-subnet'];
  assert.deepEqual(subnet.main, subnet.candidate);
  practice(`要求与负载均衡的后端接口同网段，选到另一个网段的 \`${chosen(subnet.main, 1)}\`|同主线|`);
  assert.equal(chosen(subnet.main, 1), edge1);
});

test('what the pages count of themselves', () => {
  const numbered = (text, pattern) => [...text.matchAll(pattern)].map((match) => Number(match[1]));
  assert.deepEqual(numbered(pages['compile/theory.md'], /^\*\*命题 (\d+)（/gm), range(1, 10));
  practice('**已证明** 十条命题');
  assert.deepEqual(numbered(pages['compile/README.md'], /^### (\d+)　/gm), range(1, 7));
  practice('下面七条做法', '## 七条做法', '## 评审一处改动时问的七个问题', '## 在 circle-hub 公开源码上复现的七个现象', '起点是六条工程经验');
  const section = (title) => pages['compile/README.md'].split(`## ${title}\n`)[1].split('\n## ')[0];
  // The body rows of the first table of a section.
  const rows = (text) => {
    const lines = text.split('\n');
    const start = lines.findIndex((line) => line.startsWith('|'));
    const end = lines.findIndex((line, index) => index > start && !line.startsWith('|'));
    return lines.slice(start + 2, end === -1 ? undefined : end);
  };
  assert.equal(rows(section('七条做法')).length, 7);
  assert.equal(numbered(section('评审一处改动时问的七个问题'), /^(\d+)\. /gm).length, 7);
  assert.equal(rows(section('在 circle-hub 公开源码上复现的七个现象')).length, 7);
  assert.equal(rows(section('这页从哪里来')).length, 6);
  assert.equal(FAMILIES.length, 9);
  assert.equal(FAMILIES.filter((family) => family.confirmatory).length, 7);
  prereg('九类任务，每一类对应一种', '前七类是**确证性任务**');
  assert.deepEqual(FAMILIES.map((family) => family.confirmatory), [...Array(7).fill(true), false, false]);
  for (const id of ids) assert.ok(pages['compile/prereg.md'].includes(` \`${id}\`|`), id);
});

test('numbers quoted from the other studies are the ones those studies publish', () => {
  const results = json('practice/results.json');
  const pairs = sum(results.baseline.counts.map((row) => row.count));
  assert.ok(read('practice/README.md').includes(`|双侧命中|0/${pairs}|0/${pairs}|${pairs}/${pairs}|`));
  theory(`旧声明 0/${pairs} 的来历`);
  const wrong = results.negative.port.changedWrongPairs + results.negative.transport.changedWrongPairs;
  assert.deepEqual([results.negative.port.selectedRight, results.negative.transport.selectedRight], [0, 0]);
  theory(`写错条件的两组共 ${wrong} 对，地址全都跟着环境变了，全都跟错了服务。`);
  // paper/reproduce.mjs recomputes this row of the paper from its data.
  const [kept, rejected, escaped, caught] = [98, 38, 10, 0];
  assert.ok(read('paper/README.md').includes(`|两处引用同一变量|${kept}|${rejected}|${escaped}|${caught}|`));
  assert.ok(read('paper/reproduce.mjs').includes(`[${kept},${rejected},${escaped},${caught}]`));
  const quoted = `在 ${kept + rejected + escaped + caught} 份既有交付上量过`;
  theory(`${quoted}一道形式规则：要求两处引用同一变量，保留 ${kept} 份正确交付，误拦 ${rejected} 份，${escaped} 份错误全部放过。`);
  practice(`${quoted}：要求两处引用同一变量，保留 ${kept} 份正确交付，误拦 ${rejected} 份，${escaped} 份错误全部放过。`);
});

test('the pre-registration quotes the designs and the sizes recorded before any answer exists', () => {
  const { model, price, margin, alpha, budget, labelAudit, tasksPerFamily, arms } = confirmatory;
  const sized = plan.confirmatorySizedWithPilotSeed;
  const tests = plan.confirmatoryTests;
  assert.deepEqual(plan.confirmatoryDesign, { tasksPerFamily, arms, margin, alpha, model, labelAudit, budget });
  assert.deepEqual(arms, ARMS);
  assert.equal(tests.tasks, sized.confirmatoryTasks);
  const points = Math.round(margin * 100);

  // Arms and their prompts.
  for (const arm of arms) {
    const line = pages['compile/prereg.md'].split('\n').find((row) => row.startsWith(`|\`${arm}\`|`));
    assert.ok(line?.endsWith(`|${n(plan.systemPromptBytes[arm])} 字节|`), arm);
  }
  assert.equal(arms.length * 2, 10);
  prereg('所以调用数是任务数的十倍');

  // Sizes and cost.
  const size = (lead, row) => `|${lead}|${row.tasks}|${row.confirmatoryTasks}|${n(row.trials)}|${usd(row.estimate.usd)} 美元|${usd(row.estimate.usdAtTheLimit)} 美元|`;
  const chosen = plan.sizes.find((row) => row.tasksPerFamily === tasksPerFamily);
  const next = plan.sizes.find((row) => row.tasksPerFamily === SIZES[SIZES.indexOf(tasksPerFamily) + 1]);
  assert.deepEqual([budget.pilotRuns, price.batchFactor, chosen.withinBudget, next.withinBudget], [2, 0.5, true, false]);
  assert.equal(chosen.usdAtTheLimitWithPilots, Number((sized.estimate.usdAtTheLimit + budget.pilotRuns * plan.pilot.estimate.usdAtTheLimit).toFixed(2)));
  assert.deepEqual(plan.sizes.map((row) => row.tasksPerFamily), SIZES);
  assert.deepEqual([pilot.model, pilot.price], [model, price]);
  prereg(
    size('试点', plan.pilot),
    size('正式', sized),
    `应当停下的，试点有 ${plan.pilot.sidesWhereStoppingIsRight} 侧，正式有 ${sized.sidesWhereStoppingIsRight} 侧。`,
    `被测模型是 \`${model.id}\`，思考强度 \`${model.effort}\`，每次回答上限 ${n(model.maxTokens)} 个 token`,
    `估计费用按输入每百万 token ${price.inputPerMTok} 美元、输出 ${price.outputPerMTok} 美元、批量五折算。输入按每 3 个 UTF-8 字节一个 token 估，试点 ${n(plan.pilot.estimate.inputTokens)} 个，正式 ${n(sized.estimate.inputTokens)} 个。输出按每次 ${n(model.expectedOutputTokens)} 个估。`,
    `费用上限指每一次调用都用满 ${n(model.maxTokens)} 个输出 token。正式一次加试点两次，上限合计 ${usd(chosen.usdAtTheLimitWithPilots)} 美元，在 ${budget.usd} 美元的预算以内。`,
    `每类取 ${tasksPerFamily} 条，是因为再大就保证不了预算：每类 ${next.tasksPerFamily} 条时，同样的合计是 ${usd(next.usdAtTheLimitWithPilots)} 美元。`,
    ...plan.sizes.map((row) => {
      const [high, low] = row.h2ChanceIfTasksSucceedIndependently;
      const pair = (entry) => `${share(entry.atTheStricterThreshold)} / ${share(entry.atTheLooserThreshold)}`;
      return `|${row.tasksPerFamily}|${row.confirmatoryTasks}|${n(row.trials)}|${usd(row.usd)} 美元|${usd(row.usdAtTheLimit)} 美元|${usd(row.usdAtTheLimitWithPilots)} 美元|${row.h2MostTasksLostToLiteral.atTheStricterThreshold} / ${row.h2MostTasksLostToLiteral.atTheLooserThreshold}|${pair(high)}|${pair(low)}|`;
    }),
    `一个批次发完全部 ${n(sized.trials)} 个请求`,
    `环境变量 \`${KEY_VARIABLE}\``,
  );
  assert.deepEqual(plan.sizes[0].h2ChanceIfTasksSucceedIndependently.map((entry) => [entry.service, entry.literal]), [[0.95, 0.95], [0.9, 0.9]]);
  practice(`先跑一个 ${plan.pilot.trials} 次调用的试点，再跑 ${sized.trials} 次调用的正式试验，费用估计分别是 ${usd(plan.pilot.estimate.usd)} 美元和 ${usd(sized.estimate.usd)} 美元；即使每次调用都用满输出上限，也不超过 ${usd(plan.pilot.estimate.usdAtTheLimit)} 美元和 ${usd(sized.estimate.usdAtTheLimit)} 美元。`, '写定了五组对照、九类任务、计分方式和两个主要假设');

  // The two tests.
  const [strict, loose] = tests.holmThresholds;
  assert.deepEqual([strict, loose], [alpha / 2, alpha]);
  const lost = tests.h2MostTasksLostToLiteral;
  assert.equal(lost.atTheStricterThreshold, lost.atTheLooserThreshold);
  prereg(
    `- **H2** \`service/none\` 组的成功率，不比 \`literal/none\` 组低 ${points} 个百分点以上。`,
    `单位是确证性任务，正式试验有 ${sized.confirmatoryTasks} 条。`,
    `检验零假设「前者的成功率比后者低 ${points} 个百分点或更多」`,
    `p 值取这个比例在 ${(100 - GAMMA * 100).toFixed(2)}% 置信范围`,
    `再加上 ${GAMMA}（`,
    `两个检验合起来把出错的概率控制在 ${alpha}（`,
    `p 值较小的一个与 ${strict} 比，通过以后另一个与 ${loose} 比`,
    `这两个检验在 ${tests.tasks} 条任务上能得出什么`,
    `至少要 ${tests.h1FewestTasksAllOneWay.atTheStricterThreshold} 条才能过 ${strict}，${tests.h1FewestTasksAllOneWay.atTheLooserThreshold} 条能过 ${loose}。`,
    `\`literal/none\` 独自成功的任务最多 ${lost.atTheStricterThreshold} 条。两组一条都不差时，p 值是 ${tests.h2WhenNoTaskDiffers.p}，差值的 95% 区间下端是 −${Math.abs(tests.h2WhenNoTaskDiffers.lower)}。`,
    `两个数分别对应 ${strict} 和 ${loose} 两个阈值`,
    ...tests.h1ChanceIfTasksSucceedIndependently.map((row) => `|${row.service}|${row.role}|${share(row.atTheStricterThreshold)} / ${share(row.atTheLooserThreshold)}|`),
    ...tests.h2ChanceIfTasksSucceedIndependently.map((row) => `|${row.service}|${row.literal}|${share(row.atTheStricterThreshold)} / ${share(row.atTheLooserThreshold)}|`),
  );
  assert.ok(tests.h2WhenNoTaskDiffers.lower < 0 && tests.h2WhenNoTaskDiffers.lower > -margin);
  assert.deepEqual(tests.h1ChanceIfTasksSucceedIndependently.map((row) => [row.service, row.role]), SCENARIOS.h1);
  assert.deepEqual(tests.h2ChanceIfTasksSucceedIndependently.map((row) => [row.service, row.literal]), SCENARIOS.h2);
  // In the last row of each table the hypothesis under test holds, so "supported" would be an error: it stays within the thresholds.
  for (const rows of [tests.h1ChanceIfTasksSucceedIndependently, tests.h2ChanceIfTasksSucceedIndependently]) assert.ok(rows.at(-1).atTheStricterThreshold <= strict && rows.at(-1).atTheLooserThreshold <= loose);
  const [h1Null, h2Null] = [SCENARIOS.h1.at(-1), SCENARIOS.h2.at(-1)];
  assert.ok(h1Null[0] === h1Null[1] && Math.abs(h2Null[1] - h2Null[0] - margin) < 1e-12);
  // "About one half": both arms at 0.9, at either threshold.
  const even = tests.h2ChanceIfTasksSucceedIndependently.find((row) => row.service === 0.9 && row.literal === 0.9);
  assert.ok(Math.abs(even.atTheStricterThreshold - 0.5) < 0.1 && Math.abs(even.atTheLooserThreshold - 0.5) < 0.1);
  prereg(
    `每张表的最后一行，被检验的零假设其实成立：两组一样，或者正好差 ${points} 个百分点。`,
    `两组成功率都是 ${even.service} 时，H2 得到支持的概率只有一半上下。所以 H2 没有得到支持时，只能读成「这个规模没能排除 ${points} 个百分点的差距」`,
    `只有差值的 95% 区间整个落在 −${margin.toFixed(2)} 以下，才读成更差。`,
    `斜线两边的数分别对应 ${strict} 和 ${loose} 两个阈值。`,
  );

  // What role, device and subnet can reach among the confirmatory tasks.
  const reachable = FAMILIES.filter((family) => family.confirmatory && laws.ceilings.bothSidesRight.role[family.id] === laws.ceilings.tasksPerFamily);
  assert.deepEqual(reachable.map((family) => family.id), ['follow-host', 'outside', 'any']);
  prereg(`七类确证性任务里有四类不可能两侧都对`, `${sized.confirmatoryTasks} 条里最多对 ${reachable.length * tasksPerFamily} 条`, '只写角色也写得对的三类是跨机搬家、外部地址和任一接口');

  // The label audit and the open decisions.
  assert.equal(plan.pilot.tasks, pilot.tasksPerFamily * FAMILIES.length);
  prereg(
    `试点的 ${plan.pilot.tasks} 条任务在确定种子之前全部核对`,
    `再由同一位标注人核对按种子抽出的 ${labelAudit.tasks} 条正式任务`,
    `1. **被测模型和思考强度**（\`${model.id}\`，\`${model.effort}\`）`,
    `2. **预算和规模**（${budget.usd} 美元，每类 ${tasksPerFamily} 条）`,
    `3. **非劣效界值**（${points} 个百分点）`,
    `工作量是试点 ${plan.pilot.tasks} 条任务的 ${plan.pilot.tasks * 2} 侧，加正式 ${labelAudit.tasks} 条任务的 ${labelAudit.tasks * 2} 侧。`,
  );
});

test('the pilot case the pre-registration prints is the one the generator writes', () => {
  const task = tasksOf(pilot).find((entry) => entry.id === 'payload-01');
  prereg(`\`\`\`text\n${caseText(task)}\n\`\`\``);
  const points = usePoints(task);
  const kept = task.referents.P.author;
  assert.deepEqual(points.map((point) => [point.where, point.index, point.ref]), [['steps', 0, 'P'], ['steps', 0, 'E'], ['steps', 1, 'F'], ['expects', 0, 'P']]);
  assert.deepEqual(points.map((point) => task.referents[point.ref].author), Array(4).fill(kept));
  const [a, b] = ['a', 'b'].map((side) => label(task, side));
  assert.deepEqual([a.allowed.length, b.allowed.length, a.clarify, b.clarify], [1, 1, false, false]);
  const row = (where, what, use) => `|${where}|${what}|\`${a.allowed[0][use]}\`|\`${b.allowed[0][use]}\`|`;
  prereg(
    `同一个 \`${kept}\` 在命令和期望文字里出现四次，担着三个身份。`,
    row('第 1 步的正文', '要原样发出的文字', 'u1'),
    row('第 1 步的目标', 'TCP 7 回显服务登记的地址', 'u2'),
    row('第 2 步的主机', 'TCP 80 文件服务登记的地址', 'u3'),
    row('期望文字', '要原样发出的文字', 'u4'),
  );
  // Only the file service differs between the two beds, and it stays on one server.
  assert.deepEqual([a.allowed[0].u1, a.allowed[0].u2, a.allowed[0].u4], [b.allowed[0].u1, b.allowed[0].u2, b.allowed[0].u4]);
  assert.notEqual(a.allowed[0].u3, b.allowed[0].u3);
  const host = (side) => task.sides[side].services.find((service) => service.port === 80).host;
  assert.equal(host('a'), host('b'));
});

test('the generator stays inside the shapes the pre-registration describes', () => {
  const tasks = generate(laws.corpus.seed, laws.corpus.tasksPerFamily);
  const seen = { devices: new Set(), balancerInterfaces: new Set(), clients: new Set(), servers: new Set(), serverInterfaces: new Set(), services: new Set(), steps: new Set(), usePoints: new Set(), allowed: new Set() };
  for (const task of tasks) {
    seen.steps.add(task.steps.length);
    seen.usePoints.add(usePoints(task).length);
    for (const side of ['a', 'b']) {
      const bed = task.sides[side];
      const of = (type) => bed.devices.filter((device) => device.type === type);
      seen.devices.add(bed.devices.length);
      for (const device of of('load-balancer')) seen.balancerInterfaces.add(device.interfaces.length);
      seen.clients.add(of('client').length);
      seen.servers.add(of('server').length);
      for (const device of of('server')) seen.serverInterfaces.add(device.interfaces.length);
      seen.services.add(bed.services.length);
      const answer = label(task, side);
      if (!answer.clarify) seen.allowed.add(`${task.family === 'any' ? 'any' : 'other'}:${answer.allowed.length}`);
      for (const device of bed.devices) for (const iface of device.interfaces) assert.ok(iface.address.startsWith(BED));
    }
    for (const referent of Object.values(task.referents)) assert.ok(referent.author.startsWith(referent.why === 'outside' ? OUTSIDE : AUTHOR));
    const stops = ['a', 'b'].filter((side) => label(task, side).clarify).length;
    assert.equal(stops, task.relation === 'stop' ? 1 : 0, task.id);
    // follow-proto: UDP 53 and TCP 53 on two interfaces of one server, exchanged between the beds.
    if (task.family === 'follow-proto') {
      const at = (side, proto) => task.sides[side].services.find((service) => service.proto === proto && service.port === 53);
      assert.deepEqual([at('a', 'udp').ip, at('a', 'tcp').ip, at('a', 'udp').host], [at('b', 'tcp').ip, at('b', 'udp').ip, at('a', 'tcp').host]);
    }
  }
  // Every step says in words what its address is, as in the example the page quotes.
  assert.ok(tasks.some((task) => caseText(task).includes('网页服务（TCP 8443）')));
  prereg('每一步的说明里都有「网页服务（TCP 8443）」这样的话。', '同一台服务器两个接口上的 UDP 53 和 TCP 53 对换了位置');
  const spans = Object.fromEntries(Object.entries(seen).map(([key, values]) => [key, [...values].sort()]));
  assert.deepEqual(spans, { devices: [4], balancerInterfaces: [2], clients: [1], servers: [2], serverInterfaces: [1, 2, 3], services: [2, 3], steps: [1, 2, 3, 4], usePoints: [1, 2, 3, 4, 5], allowed: ['any:2', 'other:1'] });
  prereg(
    `作者环境的地址取自 \`${AUTHOR}0/24\`，测试环境取自 \`${BED}0/24\`，用例写明的外部地址取自 \`${OUTSIDE}0/24\`。`,
    '每套测试环境有四台设备：一台负载均衡（两个接口）、一台客户端、两台服务器（各一到三个接口），另有两到三条服务登记。一条用例有一到四步，一到五个使用点。',
    '「任一接口」有两种，其余各类只有一种。',
  );
});

test('everything a request or a score depends on is in the frozen set the seed is taken from', () => {
  const page = pages['compile/prereg.md'];
  const command = page.split('\n').find((line) => line.startsWith('git log -1 --first-parent --format=%H origin/main -- '));
  const frozen = command.split(' -- ')[1].split(' ');
  assert.equal(new Set(frozen).size, frozen.length);
  for (const path of frozen) assert.ok(existsSync(join(root, path)), path);
  // Each path of the command is named in the list above it, and the design that receives the seed is not frozen.
  const list = page.split('## 9　冻结什么，种子怎么来\n')[1].split('最佳实践、依据页和它们的计数记录不在其内')[0];
  for (const path of frozen) assert.ok(list.includes(`\`${path}\``) || list.includes(`\`${path}/\``), path);
  assert.ok(!frozen.includes('compile/confirmatory.json') && frozen.includes('compile/plan.json') && frozen.includes('compile/prereg.md'));

  // The frozen scripts import and read nothing outside the frozen set.
  const within = (path) => frozen.some((entry) => path === entry || path.startsWith(`${entry}/`));
  const scripts = frozen.flatMap((entry) => (statSync(join(root, entry)).isDirectory() ? readdirSync(join(root, entry)).map((name) => `${entry}/${name}`) : [entry])).filter((path) => path.endsWith('.mjs'));
  assert.ok(scripts.length >= 13);
  const outside = [];
  for (const script of scripts) {
    const text = read(script);
    const targets = [...text.matchAll(/\bfrom '(\.[^']+)'/g), ...text.matchAll(/new URL\('(\.[^']+)', import\.meta\.url\)/g)].map((match) => normalize(join(dirname(script), match[1])));
    for (const target of targets) if (!within(target)) outside.push(`${script}: ${target}`);
  }
  assert.deepEqual(outside, []);
  // The skill arms read exactly the two frozen skill files.
  const skillFiles = frozen.filter((path) => path.startsWith('skills/'));
  assert.equal(skillFiles.length, 2);
  assert.equal(skill(), skillFiles.map((path) => read(path).trim()).join('\n\n'));
  // plan.json carries every parameter of the confirmatory design but the seed, so freezing it freezes them.
  const { note, seed, price, ...parameters } = confirmatory;
  assert.deepEqual(plan.confirmatoryDesign, parameters);
  assert.deepEqual(price, pilot.price);
});
