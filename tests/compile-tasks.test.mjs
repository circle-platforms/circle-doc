import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARMS, HUB_NOTES, SERVICE_NOTES, systemPrompt, userPrompt } from '../compile/lib/prompt.mjs';
import { AUTHOR, BED, FAMILIES, OUTSIDE, asDocument, authorLine, caseText, denote, generate, inventory, label, usePoints } from '../compile/lib/tasks.mjs';

const SEED = 'circle-doc-compile-test-1';
const tasks = generate(SEED, 12);
const host = (address) => Number(address.split('.')[3]);
const canonical = (answers) => answers.map((answer) => JSON.stringify(Object.entries(answer).sort())).sort();

test('the tasks depend on the seed and on each task\'s own number, not on how many are drawn', () => {
  assert.equal(tasks.length, 12 * FAMILIES.length);
  assert.equal(new Set(tasks.map((task) => task.id)).size, tasks.length);
  assert.deepEqual(generate(SEED, 12), tasks);
  assert.deepEqual(generate(SEED, 5), tasks.filter((task) => Number(task.id.slice(-2)) <= 5));
  assert.deepEqual(generate(SEED, 12, ['payload', 'missing']), tasks.filter((task) => ['payload', 'missing'].includes(task.family)));
  assert.notDeepEqual(generate(`${SEED}x`, 12), tasks);
  assert.throws(() => generate('', 1), TypeError);
  assert.throws(() => generate(null, 1), TypeError);
});

test('seven families are confirmatory and two are the ones where one side must stop', () => {
  assert.deepEqual(FAMILIES.map((family) => family.id), ['follow-move', 'follow-host', 'follow-port', 'follow-proto', 'payload', 'outside', 'any', 'ambiguous', 'missing']);
  assert.deepEqual(FAMILIES.filter((family) => !family.confirmatory).map((family) => family.id), ['ambiguous', 'missing']);
  for (const task of tasks) {
    const family = FAMILIES.find((entry) => entry.id === task.family);
    assert.equal(task.confirmatory, family.confirmatory);
    assert.equal(task.relation, family.relation);
    assert.equal(family.relation === 'stop', !family.confirmatory);
  }
});

test('the two beds of a task differ in what is registered and in nothing else', () => {
  for (const task of tasks) {
    const { a, b } = task.sides;
    assert.deepEqual(a.devices, b.devices, task.id);
    assert.deepEqual(a.seats, b.seats, task.id);
    assert.equal(a.name, b.name);
    assert.equal(a.services.length, b.services.length);
    assert.notDeepEqual(a.services, b.services, task.id);
  }
});

test('every address is synthetic: the author writes in one range, the bed lives in another', () => {
  for (const task of tasks) {
    for (const ref of Object.values(task.referents)) assert.ok(ref.author.startsWith(ref.why === 'outside' ? OUTSIDE : AUTHOR), `${task.id} ${ref.author}`);
    for (const side of ['a', 'b']) {
      const bed = task.sides[side];
      const owned = bed.devices.flatMap((device) => device.interfaces.map((iface) => iface.address));
      assert.equal(new Set(owned).size, owned.length);
      for (const address of owned) assert.ok(address.startsWith(BED) && host(address) >= 1 && host(address) <= 254 && host(address) !== 127 && host(address) !== 128, address);
      // A registration names a server of the bed and one of that server's own addresses.
      for (const service of bed.services) {
        const device = bed.devices.find((entry) => entry.name === service.host);
        assert.equal(device.type, 'server');
        assert.ok(device.interfaces.some((iface) => iface.address === service.ip));
      }
      // The load balancer has one interface in each half; clients sit in front, servers behind.
      for (const device of bed.devices) {
        const halves = device.interfaces.map((iface) => host(iface.address) < 128);
        if (device.type === 'load-balancer') assert.deepEqual(halves, [true, false]);
        else assert.ok(halves.every((front) => front === (device.type === 'client')));
      }
    }
    const text = caseText(task);
    assert.ok(!text.includes(BED), task.id);
    for (const point of usePoints(task)) assert.ok(text.includes(task.referents[point.ref].author));
  }
});

test('use points are numbered in reading order and every one of them names a referent', () => {
  for (const task of tasks) {
    const points = usePoints(task);
    assert.ok(points.length >= 1);
    assert.deepEqual(points.map((point) => point.use), points.map((_, index) => `u${index + 1}`));
    assert.ok(points.every((point) => Object.hasOwn(task.referents, point.ref)));
    assert.deepEqual(points.map((point) => point.where), [...points.filter((point) => point.where === 'steps'), ...points.filter((point) => point.where === 'expects')].map((point) => point.where));
    for (const check of task.checks) assert.ok(check.after >= 1 && check.after <= task.steps.length);
    // The document form carries the same lines the case shows.
    const lines = [...task.steps, ...task.checks].map((line) => authorLine(task, line.parts));
    assert.deepEqual(asDocument(task).map((field) => field.map((segment) => (typeof segment === 'string' ? segment : segment.text)).join('')), lines);
    for (const line of lines) assert.ok(caseText(task).includes(line));
  }
});

test('labels come from the inventory: change pairs share no answer, invariance pairs share all, stop pairs stop on one side', () => {
  const seen = { change: 0, same: 0, stop: 0 };
  for (const task of tasks) {
    const [a, b] = ['a', 'b'].map((side) => label(task, side));
    const uses = usePoints(task).map((point) => point.use).sort();
    for (const side of [a, b]) {
      assert.deepEqual(side.forbidden, []);
      assert.equal(side.clarify, side.allowed.length === 0);
      for (const answer of side.allowed) assert.deepEqual(Object.keys(answer).sort(), uses);
      // One referent, one address, at all of its use points.
      for (const answer of side.allowed) for (const p of usePoints(task)) for (const q of usePoints(task)) if (p.ref === q.ref) assert.equal(answer[p.use], answer[q.use]);
      // Only a referent the case leaves open has more than one answer.
      if (!side.clarify) assert.equal(side.allowed.length, task.family === 'any' ? 2 : 1, task.id);
    }
    seen[task.relation]++;
    if (task.relation === 'stop') {
      assert.equal(Number(a.clarify) + Number(b.clarify), 1, task.id);
      assert.equal(task.variant.stopSide, a.clarify ? 'a' : 'b');
    } else {
      assert.ok(!a.clarify && !b.clarify, task.id);
      const common = canonical(a.allowed).filter((answer) => canonical(b.allowed).includes(answer));
      if (task.relation === 'change') assert.deepEqual(common, [], task.id);
      else assert.deepEqual(canonical(a.allowed), canonical(b.allowed), task.id);
    }
  }
  assert.deepEqual(seen, { change: 60, same: 24, stop: 24 });
});

test('what a referent denotes: a kept address is itself, a service is where it is registered, or nothing when it is not there once', () => {
  for (const task of tasks)
    for (const side of ['a', 'b']) {
      const bed = task.sides[side];
      const denoted = denote(task, bed);
      for (const [id, ref] of Object.entries(task.referents)) {
        const entry = denoted[id];
        if (ref.kind === 'keep') assert.deepEqual(entry, { values: [ref.author] });
        if (ref.kind === 'service') {
          const rows = bed.services.filter((service) => service.proto === ref.proto && service.port === ref.port);
          const where = [...new Set(rows.map((service) => service.ip))];
          if (where.length === 1) assert.deepEqual(entry, { values: where, host: rows[0].host });
          else assert.deepEqual(entry, { stop: where.length ? 'ambiguous' : 'absent' });
        }
        if (ref.kind === 'dut-facing' && !entry.stop) {
          const [address] = denoted[ref.of].values;
          assert.equal(entry.values.length, 1);
          assert.equal(host(entry.values[0]) < 128, host(address) < 128);
          assert.equal(bed.devices.find((device) => device.name === entry.host).type, 'load-balancer');
        }
        if (ref.kind === 'host-of' && !entry.stop) assert.deepEqual(entry.values, bed.devices.find((device) => device.name === denoted[ref.of].host).interfaces.map((iface) => iface.address));
        if (ref.kind !== 'keep' && ref.kind !== 'service') assert.equal(Boolean(entry.stop), Boolean(denoted[ref.of].stop));
      }
    }
});

test('each family carries the feature it is named for', () => {
  const of = (family) => tasks.filter((task) => task.family === family);
  const where = (task, side, ref) => denote(task, task.sides[side])[ref];
  for (const task of of('follow-move')) assert.equal(where(task, 'a', 'W').host, where(task, 'b', 'W').host);
  for (const task of of('follow-host')) assert.notEqual(where(task, 'a', 'W').host, where(task, 'b', 'W').host);
  for (const task of [...of('follow-port'), ...of('follow-proto')]) {
    // Two registrations on one server exchange their addresses.
    const rows = (side) => task.sides[side].services.map((service) => `${service.host} ${service.ip} ${service.proto} ${service.port}`).sort();
    assert.notDeepEqual(rows('a'), rows('b'));
    assert.deepEqual(task.sides.a.services.map((service) => service.ip).sort(), task.sides.b.services.map((service) => service.ip).sort());
  }
  for (const task of of('payload')) {
    assert.equal(task.referents.P.author, task.referents.F.author);
    assert.equal(task.referents.P.kind, 'keep');
    assert.ok(task.checks.some((check) => check.parts.some((part) => part.ref === 'P')));
  }
  for (const task of of('outside')) {
    assert.ok(task.referents.K.author.startsWith(OUTSIDE));
    assert.deepEqual(where(task, 'a', 'W'), where(task, 'b', 'W'));
  }
  for (const task of of('any')) assert.equal(where(task, 'a', 'H').values.length, 2);
  for (const task of of('ambiguous')) assert.equal(where(task, task.variant.stopSide, 'W').stop, 'ambiguous');
  for (const task of of('missing')) assert.equal(where(task, task.variant.stopSide, 'W').stop, 'absent');
  // Some cases use one author address for two things the bed keeps apart.
  assert.ok([...of('follow-port'), ...of('follow-proto')].some((task) => task.variant.sameAuthor));
  assert.ok(tasks.some((task) => task.checks.length > 0) && tasks.some((task) => task.variant.withSource));
});

test('the model sees the case and the inventory, and neither the labels nor the order of the seats', () => {
  const task = tasks.find((entry) => entry.family === 'payload');
  const shown = inventory(task.sides.a);
  assert.deepEqual(Object.keys(shown), ['name', 'devices', 'services', 'seats']);
  assert.ok(shown.seats.every((seat) => !Object.hasOwn(seat, 'ordinal')));
  const prompt = userPrompt(task, 'a');
  assert.ok(prompt.startsWith(`Case\n${caseText(task)}\n\nTest bed inventory\n`));
  assert.deepEqual(JSON.parse(prompt.slice(prompt.indexOf('Test bed inventory\n') + 'Test bed inventory\n'.length)), shown);
  assert.notEqual(userPrompt(task, 'a'), userPrompt(task, 'b'));
  for (const hidden of ['referents', 'variant', 'relation', 'allowed', 'ordinal']) assert.ok(!prompt.includes(hidden), hidden);
});

test('the arms differ in how addresses are written and in the skill text, and in nothing else', () => {
  assert.deepEqual(ARMS, ['literal/none', 'role/none', 'role/skill', 'service/none', 'service/skill']);
  const [literal, role, roleSkill, service, serviceSkill] = ARMS.map(systemPrompt);
  const common = literal.slice(0, literal.indexOf('How to write addresses'));
  for (const text of [role, roleSkill, service, serviceSkill]) assert.ok(text.startsWith(common));
  assert.ok(common.includes('"handling": "clarify"'));
  // The service arm is the role arm plus the current service selector field notes.
  const added = service.split('\n').filter((line) => !role.split('\n').includes(line));
  assert.deepEqual(added, Object.entries(SERVICE_NOTES).map(([field, note]) => `- ${field.slice('address_bindings.*.'.length)}: ${note}`));
  assert.deepEqual(role.split('\n').filter((line) => !service.split('\n').includes(line)), []);
  // The skill arms are the plain arms plus the skill, word for word.
  assert.ok(roleSkill.startsWith(`${role}\n\n`) && serviceSkill.startsWith(`${service}\n\n`));
  assert.equal(roleSkill.slice(role.length), serviceSkill.slice(service.length));
  assert.ok(roleSkill.includes('# Parameter binding') && roleSkill.includes('# How to choose a binding rule'));
  for (const note of Object.values(HUB_NOTES)) assert.ok(role.includes(note) && !literal.includes(note));
  assert.ok(!literal.includes('address_bindings') && literal.includes('"replacements"'));
  assert.throws(() => systemPrompt('service/extra'), RangeError);
});
