import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { compare } from '../skills/parameter-binding/scripts/check-pairs.mjs';

const input = JSON.parse(readFileSync(new URL('results.json', import.meta.url), 'utf8'));
const value = (value) => ({ state: 'value', value });
const side = (allowed, observation) => ({ allowed: [allowed], observed: observation });
function summarize(arm) {
  const rows = [];
  for (const { group, left, right, count } of input[arm].counts) {
    assert.ok(Number.isInteger(count) && count > 0);
    for (let i = 0; i < count; i++)
      rows.push({
        id: group + '-' + rows.length,
        relation: 'change',
        left: side('A', value(left)),
        right: side('B', value(right)),
      });
  }
  const { pairs, matched, sides } = compare(rows);
  assert.equal(pairs, 174);
  return { arm, pairs, matched, ...sides };
}
const review = ['baseline', 'control', 'qualified'].map(summarize);
console.table(review);
assert.deepEqual(input.baseline.counts, input.control.counts);
assert.deepEqual(
  review.map((x) => x.matched),
  [0, 0, 174],
);
assert.deepEqual(
  review.map((x) => x.correct),
  [174, 174, 348],
);
assert.equal(input.negative.port.selectedWrong + input.negative.transport.selectedWrong, 232);
assert.equal(input.negative.single.unresolved, 116);

// These are descriptive counts over deliberately selected inputs, not frequency estimates.
for (const [batch, expected] of Object.entries({
  workbook: [13, 6, 4, 2, 1, 5, 2],
  codec: [819, 215, 191, 216, 197, 188, 416],
})) {
  const pairs = input.readerPairs[batch];
  const total = (test) => pairs.reduce((n, r) => n + (test(r) ? r.weight : 0), 0);
  const counts = ['same', 'different', 'parser_or_binding_rejected', 'not_generated'].map((s) =>
    total((r) => r.named === s),
  );
  const recovered = total((r) => r.named !== 'same' && r.positional === 'same');
  const unresolved = total((r) => r.named !== 'same' && r.positional !== 'same');
  const unsafe = total(
    (r) => r.named !== 'same' && ['different', 'parser_or_binding_rejected'].includes(r.positional),
  );
  assert.deepEqual([total(() => true), ...counts, recovered, unresolved], expected);
  assert.equal(unsafe, batch === 'codec' ? 74 : 2);
  console.log({ batch, initial: counts[0], recovered, unresolved, unsafe });
}
const proposed = input.proposedSpellings;
assert.equal(
  Object.values(proposed).reduce((n, x) => n + x, 0),
  819,
);
assert.equal(proposed.named + proposed.positional, 403);
assert.equal(proposed.double + proposed.single, 91);
assert.equal(proposed.trimmed + proposed.unresolved, 325);
assert.deepEqual(input.restricted, { n: 180, same: 180 });
const bounded = input.bounded;
assert.equal(bounded.already, proposed.named + proposed.positional + proposed.double + proposed.single);
assert.equal(bounded.already + bounded.additional, 506);
assert.equal(bounded.trimmed + bounded.equals + bounded.mixed_quotes, 313);
assert.equal(
  Object.values(bounded).reduce((n, x) => n + x, 0),
  819,
);
assert.equal(Object.keys(input.signatures).length, 8);
for (const [original, edited, invalid] of Object.values(input.signatures)) {
  assert.ok(original === 'ok' && edited === 'rejected' && ['slots', 'generate'].includes(invalid));
}
assert.deepEqual(input.blockPairs.public, { accepted: 8, editsRejected: 9, paired: 8 });
assert.deepEqual(input.blockPairs.candidate, { accepted: 9, editsRejected: 9, paired: 9 });
assert.deepEqual(input.rename.public, {
  sameArguments: true,
  sameMapping: false,
  kept: [1, 1],
  rejected: 0,
});
assert.equal(input.rename.candidate.rejected, 2);
assert.equal(input.cells.valid - input.cells.correctlyCalled, 2);
assert.equal(input.cells.correctlySkipped, input.cells.invalid);
assert.equal(input.cells.statusControl, input.cells.invalid + input.cells.valid);

// Optional: invoke a trusted checkout's pure lowering function on new synthetic fixtures.
// No requests, workbook, execution or live resources are required for these probes.
function additionalPairs(lower, mode) {
  const rows = [];
  for (const family of ['ipv4', 'ipv6'])
    for (const proto of ['tcp', 'udp']) {
      for (const port of [1, 443, 5353, 65535])
        for (const axis of ['port', 'protocol']) {
          const prefix = family === 'ipv4' ? 24 : 64;
          const root = family === 'ipv4' ? 0xc0000200n : 0x20010db8000000000000000000000000n;
          const address = (n) => (family === 'ipv4' ? '192.0.2.' + n : '2001:db8::' + n.toString(16));
          const subnet = family === 'ipv4' ? '192.0.2.0/24' : '2001:db8::/64';
          const interfaces = [3, 7].map((n) => ({
            address: address(n),
            family,
            subnet,
            prefix,
            value: root + BigInt(n),
          }));
          const machine = { name: 'storage', type: 'server', ipv4: [], ipv6: [], [family]: interfaces };
          const service = { proto, port };
          const other =
            axis === 'port'
              ? { proto, port: port === 1 ? 2 : port - 1 }
              : { proto: proto === 'tcp' ? 'udp' : 'tcp', port };
          const target = {
            role: 'backend_server',
            device: machine.name,
            family,
            ...(mode === 'qualified' ? { service } : {}),
          };
          const ir = {
            schema: 'plan-ir@1',
            item: 'probe',
            handling: 'handled',
            text: 'read',
            address_bindings: { target },
            steps: [
              { object: 'reader', method: 'read', args: ['${addr:target}', '0003'], keywords: {} },
            ],
            expects: [],
          };
          const point = (n, m) => {
            const services = [
              { host: machine.name, ip: address(n), ...service },
              { host: machine.name, ip: address(m), ...other },
            ];
            const bed = { name: 'demo', devices: [machine], services };
            const answer = lower(ir, {
              bed,
              profileBed: bed.name,
              knowledgeRoot: '0'.repeat(64),
              knowledgeTexts: new Map(),
            });
            const result = answer.ok
              ? value(answer.payload.slots.plan[0].data.steps[0].args)
              : { state: 'unresolved' };
            return side([address(n), '0003'], result);
          };
          rows.push({
            id: [family, proto, port, axis].join('-'),
            relation: 'change',
            left: point(3, 7),
            right: point(7, 3),
          });
        }
    }
  return compare(rows);
}
if (process.argv.length > 2) {
  const [mode, modulePath] = process.argv.slice(2);
  assert.ok(['basic', 'qualified'].includes(mode) && modulePath && process.argv.length === 4);
  const { lowerPlanIr } = await import(pathToFileURL(resolve(modulePath)).href);
  const { pairs, matched, sides } = additionalPairs(lowerPlanIr, mode);
  console.log(JSON.stringify({ mode, pairs, matched, sides }));
  if (mode === 'qualified' && matched !== pairs) process.exitCode = 1;
}
