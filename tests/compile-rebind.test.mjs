import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressesOf, listedBackwards, mirror, moved, twin, withInterfaceOnEveryServer, withSecondRegistration, withUnrelatedServer } from '../compile/lib/beds.mjs';
import { PROBE_BED } from '../compile/lib/probes.mjs';
import { draws } from '../compile/lib/prng.mjs';
import { ADDRESS, byPosition, bySubstring, byToken, byValue, flatten, infixPairs, isIpv4, valueMap } from '../compile/lib/rebind.mjs';

const host = (address) => Number(address.split('.')[3]);

test('one author address that must stay in one place and change in another has no value map', () => {
  // The address is sent as text to the echo service and is also the host of the download.
  const document = [
    ['echo ', { use: 'u1', text: '198.51.100.8' }, ' | nc -w 1 ', { use: 'u2', text: '198.51.100.9' }, ' 7'],
    ['curl -s http://', { use: 'u3', text: '198.51.100.8' }, '/sample'],
  ];
  const required = { u2: '192.0.2.150', u3: '192.0.2.140' };
  const want = ['echo 198.51.100.8 | nc -w 1 192.0.2.150 7', 'curl -s http://192.0.2.140/sample'];
  assert.deepEqual(flatten(document), ['echo 198.51.100.8 | nc -w 1 198.51.100.9 7', 'curl -s http://198.51.100.8/sample']);
  assert.deepEqual(byPosition(document, required), want);
  const { map, conflict } = valueMap(document, required);
  assert.deepEqual(conflict, ['198.51.100.8']);
  // Whatever the one entry for that address says, one of the two places is wrong: here the text went with the host.
  assert.deepEqual(byValue(document, map), ['echo 192.0.2.140 | nc -w 1 192.0.2.150 7', want[1]]);
  assert.deepEqual(byValue(document, new Map([['198.51.100.9', '192.0.2.150']])), [want[0], 'curl -s http://198.51.100.8/sample']);
});

test('a value map is enough when equal author addresses need equal results', () => {
  const document = [['pool member add p ', { use: 'u1', text: '198.51.100.8' }, ' 80'], ['Connection to ', { use: 'u2', text: '198.51.100.8' }, ' 80 port']];
  const required = { u1: '192.0.2.140', u2: '192.0.2.140' };
  const { map, conflict } = valueMap(document, required);
  assert.deepEqual(conflict, []);
  assert.deepEqual(byValue(document, map), byPosition(document, required));
  assert.deepEqual(byToken(document, map), byPosition(document, required));
});

test('search and replace rewrites an address written inside another one; whole tokens do not', () => {
  const document = [[{ use: 'u1', text: '192.0.2.1' }, ' and ', { use: 'u2', text: '192.0.2.100' }]];
  const map = new Map([['192.0.2.1', '192.0.2.9']]);
  assert.deepEqual(bySubstring(document, map), ['192.0.2.9 and 192.0.2.900']);
  assert.deepEqual(byToken(document, map), ['192.0.2.9 and 192.0.2.100']);
  assert.deepEqual(infixPairs(['192.0.2.1', '192.0.2.100', '192.0.2.21']), [['192.0.2.1', '192.0.2.100']]);
  // Words of one length cannot lie inside one another.
  assert.deepEqual(infixPairs(['192.0.2.101', '192.0.2.110', '192.0.2.211']), []);
});

test('entry by entry equals all at once unless a target is a later source', () => {
  const document = [[{ use: 'u1', text: '192.0.2.201' }, ' ', { use: 'u2', text: '192.0.2.202' }]];
  const chained = new Map([['192.0.2.201', '192.0.2.202'], ['192.0.2.202', '192.0.2.203']]);
  assert.deepEqual(byValue(document, chained), ['192.0.2.202 192.0.2.203']);
  assert.deepEqual(bySubstring(document, chained), ['192.0.2.203 192.0.2.203']);
  assert.deepEqual(bySubstring(document, new Map([...chained].reverse())), ['192.0.2.202 192.0.2.203']);
});

test('an address token ends where the address ends, whatever follows it', () => {
  const found = (text) => text.match(ADDRESS) ?? [];
  assert.deepEqual(found('curl -s http://192.0.2.141:8080/x'), ['192.0.2.141']);
  assert.deepEqual(found('Connected to 192.0.2.141.'), ['192.0.2.141']);
  assert.deepEqual(found('192.0.2.141, 192.0.2.150'), ['192.0.2.141', '192.0.2.150']);
  assert.deepEqual(found('192.0.2.141.5'), []);
  assert.deepEqual(found('x192.0.2.141'), []);
  assert.deepEqual(found('192.0.2.141x'), []);
  assert.equal(isIpv4('192.0.2.141'), true);
  for (const text of ['192.0.2.256', '192.0.2.01', '192.0.2', '192.0.2.1.1', 'a.b.c.d']) assert.equal(isIpv4(text), false, text);
});

test('a draw depends on the seed, the scope and its own label only', () => {
  const first = draws('seed', 'scope');
  const values = [first.int('x', 1000), first.int('x', 1000), first.int('x', 1000)];
  const second = draws('seed', 'scope');
  second.int('y', 1000); // a draw under another label does not move the stream of x
  assert.deepEqual([second.int('x', 1000), second.int('x', 1000), second.int('x', 1000)], values);
  const run = (seed, scope) => {
    const stream = draws(seed, scope);
    return Array.from({ length: 8 }, () => stream.int('x', 1e9));
  };
  assert.deepEqual(run('seed', 'scope'), run('seed', 'scope'));
  assert.notDeepEqual(run('seed', 'scope'), run('seed', 'other'));
  assert.notDeepEqual(run('seed', 'scope'), run('seed2', 'scope'));
  const list = ['a', 'b', 'c', 'd', 'e', 'f'];
  const d = draws('seed', 'lists');
  assert.deepEqual([...d.shuffle('s', list)].sort(), list);
  const sample = d.sample('k', list, 4);
  assert.equal(new Set(sample).size, 4);
  assert.ok(sample.every((item) => list.includes(item)));
  assert.throws(() => d.int('n', 0), RangeError);
  assert.throws(() => d.sample('k', list, 7), RangeError);
});

test('every value of a small range comes up, and none outside it', () => {
  const d = draws('seed', 'range');
  const seen = new Set(Array.from({ length: 400 }, () => d.int('n', 7)));
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4, 5, 6]);
});

test('the twin bed has other addresses in the same order; the mirror has them in the opposite order', () => {
  const original = addressesOf(PROBE_BED);
  const sameHalf = (x, y) => host(x) < 128 === host(y) < 128;
  const t = twin(PROBE_BED);
  assert.deepEqual(addressesOf(t.bed).filter((address) => original.includes(address)), []);
  assert.equal(new Set(t.map.values()).size, original.length);
  const m = mirror(PROBE_BED);
  for (const x of original) {
    assert.ok(sameHalf(x, t.map.get(x)) && sameHalf(x, m.map.get(x)));
    for (const y of original) {
      assert.equal(host(x) < host(y), host(t.map.get(x)) < host(t.map.get(y)));
      if (sameHalf(x, y)) assert.equal(host(x) < host(y), host(m.map.get(x)) > host(m.map.get(y)));
    }
  }
  assert.deepEqual(mirror(m.bed).bed, PROBE_BED);
  // Device names, types, prefixes, ports and seats are untouched.
  const shape = (bed) => JSON.stringify(bed).replace(/\d+\.\d+\.\d+\.\d+/g, 'A');
  assert.equal(shape(t.bed), shape(PROBE_BED));
  assert.equal(shape(m.bed), shape(PROBE_BED));
  assert.equal(moved('curl -s http://192.0.2.141:8080/x from 198.51.100.7', t.map), `curl -s http://${t.map.get('192.0.2.141')}:8080/x from 198.51.100.7`);
});

test('one more fact adds to a bed and takes nothing away', () => {
  const names = (bed) => bed.devices.map((device) => device.name);
  const more = withUnrelatedServer(PROBE_BED);
  assert.deepEqual(names(more), [...names(PROBE_BED), 'aaa0']);
  assert.deepEqual(more.services, PROBE_BED.services);
  assert.ok(!addressesOf(PROBE_BED).includes(more.devices.at(-1).interfaces[0].address));
  assert.ok(host(more.devices.at(-1).interfaces[0].address) > 128);

  const wider = withInterfaceOnEveryServer(PROBE_BED);
  for (const [index, device] of PROBE_BED.devices.entries()) {
    const now = wider.devices[index].interfaces;
    assert.deepEqual(now.slice(0, device.interfaces.length), device.interfaces);
    assert.equal(now.length, device.interfaces.length + (device.type === 'server' ? 1 : 0));
    if (device.type === 'server') assert.ok(host(now.at(-1).address) < Math.min(...device.interfaces.map((iface) => host(iface.address))));
  }
  assert.equal(new Set(addressesOf(wider)).size, addressesOf(PROBE_BED).length + 3);

  const twice = withSecondRegistration(PROBE_BED, { proto: 'tcp', port: 8080 });
  assert.deepEqual(twice.services.slice(0, -1), PROBE_BED.services);
  assert.deepEqual(twice.services.at(-1), { host: 'edge1', ip: '192.0.2.30', proto: 'tcp', port: 8080 });
  const everywhere = { ...PROBE_BED, services: PROBE_BED.devices.filter((device) => device.type === 'server').map((device) => ({ host: device.name, ip: device.interfaces[0].address, proto: 'tcp', port: 7 })) };
  assert.equal(withSecondRegistration(everywhere, { proto: 'tcp', port: 7 }), null);

  const backwards = listedBackwards(PROBE_BED);
  assert.deepEqual(names(backwards), names(PROBE_BED).reverse());
  assert.deepEqual(addressesOf(backwards).sort(), addressesOf(PROBE_BED).sort());
});
