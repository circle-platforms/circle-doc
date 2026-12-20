// Keep the original two study arms reproducible. New studies use the current checkout through lib/hub.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBindingSchema, schemaProblems } from '../compile/lib/hub.mjs';
import { EDGES, PROBES, PROBE_BED, outcome } from '../compile/lib/probes.mjs';
import { bindingSchemaProblems, formatAddress, lower, parseAddress, subnetOf } from '../compile/lib/resolve.mjs';

const probe = (id, rules) => outcome(lower(PROBES.find((entry) => entry.id === id).plan, PROBE_BED, rules));
const both = (id) => [probe(id, 'main'), probe(id, 'candidate')];
const edge = (id, rules = 'candidate') => outcome(lower(EDGES[id].plan, EDGES[id].bed, rules));
const dut = (line) => ({ object: 'dut', method: 'command', args: [line], keywords: {} });

test('addresses parse, print and fall into subnets', () => {
  assert.equal(parseAddress('192.0.2.141'), 192 * 2 ** 24 + 2 * 256 + 141);
  assert.equal(formatAddress(parseAddress('192.0.2.141')), '192.0.2.141');
  for (const text of ['192.0.2.256', '192.0.2.01', '192.0.2', '192.0.2.1.1', '', 'web']) assert.equal(parseAddress(text), null, text);
  assert.equal(subnetOf('192.0.2.141', 25), '192.0.2.128/25');
  assert.equal(subnetOf('192.0.2.10', 25), '192.0.2.0/25');
  assert.equal(subnetOf('192.0.2.141', 24), '192.0.2.0/24');
});

test('every probe has its own name and its plan uses only the probe bed and the author\'s range', () => {
  assert.equal(new Set(PROBES.map((entry) => entry.id)).size, PROBES.length);
  const owned = PROBE_BED.devices.flatMap((device) => device.interfaces.map((iface) => iface.address));
  for (const service of PROBE_BED.services) assert.ok(owned.includes(service.ip));
  for (const entry of PROBES) for (const [address] of JSON.stringify(entry.plan).matchAll(/\d+\.\d+\.\d+\.\d+/g)) assert.ok(owned.includes(address) || address.startsWith('198.51.100.'), `${entry.id} ${address}`);
});

test('a role alone takes the first server by name; a device narrows it to that server\'s lowest address', () => {
  // The web service is on 192.0.2.141. Neither declaration says so, and neither gets it.
  for (const result of both('role-only')) assert.deepEqual(result.lines, ['pool member add p 192.0.2.30 8080']);
  for (const result of both('role-and-device')) assert.deepEqual(result.lines, ['pool member add p 192.0.2.140 8080']);
});

test('a service condition picks the registration, and the main rules do not read it', () => {
  assert.deepEqual(probe('service', 'candidate'), { lines: ['pool member add p 192.0.2.141 8080'], record: ['198.51.100.21 > 192.0.2.141'], flags: [] });
  assert.deepEqual(probe('service', 'main'), probe('role-only', 'main'));
  assert.deepEqual(probe('service-and-device', 'candidate').lines, ['pool member add p 192.0.2.140 8080']);
});

test('with a service condition the program stops when the bed registers the service nowhere or on two addresses', () => {
  assert.deepEqual(probe('service-absent', 'candidate'), { problems: ['address_binding_unresolved /address_bindings/web/service'] });
  assert.deepEqual(probe('service-on-two-servers', 'candidate'), { problems: ['address_binding_ambiguous /address_bindings/web/service'] });
  // Without one, an address is delivered all the same.
  assert.deepEqual(probe('service-absent', 'main').lines, ['pool member add p 192.0.2.30 8080']);
  assert.deepEqual(probe('service-on-two-servers', 'main').lines, ['pool member add p 192.0.2.30 8080']);
});

test('a service counts once per address, on an address its server owns, and on a device the role accepts', () => {
  const stops = (id, code) => assert.deepEqual(edge(id).problems, [`${code} /address_bindings/x/service`], id);
  assert.deepEqual(edge('registered-twice-on-one-address').lines, ['use 192.0.2.141']);
  stops('registered-on-two-addresses-of-one-server', 'address_binding_ambiguous');
  stops('registered-on-an-address-the-server-does-not-own', 'address_binding_unresolved');
  stops('registered-under-the-other-protocol', 'address_binding_unresolved');
  stops('service-asked-of-the-load-balancer', 'address_binding_unresolved');
  stops('service-on-another-device', 'address_binding_unresolved');
  assert.deepEqual(edge('service-asked-of-a-client-host').lines, ['use 192.0.2.141']);
  assert.deepEqual(edge('service-with-a-server-excluded').lines, ['use 192.0.2.140']);
  stops('service-with-a-custom-literal', 'address_binding_invalid');
  stops('service-with-a-leased-address', 'address_binding_invalid');
});

test('roles without a service condition: which devices count, in which order', () => {
  assert.deepEqual(edge('load-balancer-interface').lines, ['use 192.0.2.10']);
  // A client host is any device that is neither a load balancer nor a console; the seat order puts the tester first.
  assert.deepEqual(edge('client-host').lines, ['use 192.0.2.20']);
  assert.deepEqual(edge('client-host-on-a-server').lines, ['use 192.0.2.140']);
  assert.deepEqual(edge('client-host-with-the-client-excluded').lines, ['use 192.0.2.30']);
  assert.deepEqual(edge('server-with-the-first-excluded').lines, ['use 192.0.2.150']);
  assert.deepEqual(edge('server-on-the-load-balancer').problems, ['address_binding_unresolved /address_bindings/x']);
  assert.deepEqual(edge('custom-literal').lines, ['use 203.0.113.5']);
  assert.deepEqual(edge('custom-without-a-literal').problems, ['address_binding_unresolved /address_bindings/x']);
  // This study gives the lowering no lease, so a leased address has no candidate.
  assert.deepEqual(edge('leased-address').problems, ['address_binding_unresolved /address_bindings/x']);
  // Where no service condition is written the two rule sets pick alike.
  for (const id of ['load-balancer-interface', 'client-host', 'client-host-on-a-server', 'client-host-with-the-client-excluded', 'server-with-the-first-excluded', 'custom-literal']) assert.deepEqual(edge(id, 'main'), edge(id), id);
  // Where nothing is picked, the main rules also report the line that uses the name.
  assert.deepEqual(edge('leased-address', 'main').problems, ['address_binding_unresolved /address_bindings/x', 'address_binding_unresolved /steps/0/args/0']);
});

test('the same subnet is asked of interfaces and not of registered services, under both rule sets', () => {
  // back is the load balancer's interface in web1's subnet. peer should be a server there; edge1 is in the front subnet.
  for (const result of both('same-subnet')) assert.deepEqual(result.lines, ['source address set 192.0.2.130', 'pool member add p 192.0.2.30 8080']);
  assert.equal(subnetOf('192.0.2.30', 25) === subnetOf('192.0.2.130', 25), false);
  // Without edge1's registration the interface rule applies and the answer is in the subnet.
  for (const rules of ['main', 'candidate']) assert.deepEqual(edge('same-subnet-without-the-front-registration', rules).lines, ['source address set 192.0.2.130', 'pool member add p 192.0.2.150 8080']);
});

test('the guard refuses a bed address in a line unless a colon or a full stop follows it', () => {
  for (const id of ['literal-then-slash', 'literal-then-space']) for (const result of both(id)) assert.deepEqual(result.problems, ['forbidden_bed_literal /steps/0/args/0']);
  for (const result of both('literal-then-colon')) assert.deepEqual(result.lines, ['curl -s http://192.0.2.141:8080/status']);
  for (const result of both('literal-then-full-stop')) assert.deepEqual(result.lines.at(-1), 'Connected to 192.0.2.141.');
  // An address of the author's is not the bed's and passes; a bed address in a custom literal passes too.
  for (const rules of ['main', 'candidate']) assert.deepEqual(edge('author-address-in-a-line', rules).lines, ['log host add 198.51.100.21']);
  for (const result of both('custom-carries-bed-address')) assert.deepEqual(result.lines, ['pool member add p 192.0.2.141 8080']);
  for (const rules of ['main', 'candidate']) assert.deepEqual(edge('bed-address-as-a-device-name', rules).problems, ['forbidden_bed_literal /address_bindings/x/device']);
});

test('the main record follows the names of the declarations; the candidate record follows the lines', () => {
  const lines = ['pool member add p 192.0.2.140 8080', 'pool member add q 192.0.2.150 22'];
  const [main, candidate] = both('one-author-address-two-servers');
  const [mainRenamed, candidateRenamed] = both('one-author-address-two-servers-renamed');
  for (const result of [main, candidate, mainRenamed, candidateRenamed]) assert.deepEqual(result.lines, lines);
  assert.deepEqual(main.record, ['198.51.100.21 > 192.0.2.140']);
  assert.deepEqual(mainRenamed.record, ['198.51.100.21 > 192.0.2.150']);
  assert.deepEqual(candidate.record, ['198.51.100.21 > 192.0.2.140', '198.51.100.21 > 192.0.2.150']);
  assert.deepEqual(candidateRenamed, candidate);
  assert.deepEqual(candidate.flags, ['replacement_one_to_many']);
  assert.deepEqual(main.flags, []);
});

test('a declaration no line uses is recorded by the main rules and flagged by the candidate', () => {
  const [main, candidate] = both('declared-not-used');
  assert.deepEqual(main.lines, candidate.lines);
  assert.deepEqual(main.record, ['198.51.100.22 > 192.0.2.150', '198.51.100.21 > 192.0.2.140']);
  assert.deepEqual(candidate.record, ['198.51.100.21 > 192.0.2.140']);
  assert.deepEqual(candidate.flags, ['address_binding_unused']);
  // An address that stays what the author wrote is no replacement.
  assert.deepEqual(edge('custom-literal-equal-to-the-author-address', 'candidate').record, []);
  assert.deepEqual(edge('custom-literal-equal-to-the-author-address', 'main').record, ['198.51.100.21 > 198.51.100.21']);
});

test('one cause, one report under the candidate; four under the main rules', () => {
  const [main, candidate] = both('one-cause');
  assert.deepEqual(candidate.problems, ['address_binding_unresolved /address_bindings/web']);
  assert.deepEqual(main.problems, ['address_binding_unresolved /address_bindings/back/same_subnet_as', 'address_binding_unresolved /address_bindings/web', 'address_binding_unresolved /steps/0/args/0', 'address_binding_unresolved /steps/1/args/0']);
  // A name nobody declared is reported where it is used, under both.
  for (const result of both('name-not-declared')) assert.deepEqual(result.problems, ['address_binding_unresolved /steps/0/args/0']);
  assert.deepEqual(edge('leaning-on-a-name-nobody-declared', 'candidate').problems, ['address_binding_unresolved /address_bindings/back/same_subnet_as']);
  for (const rules of ['main', 'candidate']) assert.deepEqual(edge('leaning-in-a-circle', rules).problems, ['address_binding_unresolved /address_bindings/a', 'address_binding_unresolved /address_bindings/b']);
});

test('the plan schema: the main rules refuse a service condition, the candidate accepts a well-formed one', () => {
  const pointers = (bindings, rules) => bindingSchemaProblems(bindings, rules).map((problem) => problem.pointer);
  const web = { role: 'backend_server', family: 'ipv4' };
  for (const rules of ['main', 'candidate']) {
    assert.deepEqual(pointers(undefined, rules), []);
    assert.deepEqual(pointers({ web: { ...web, device: 'web1', same_subnet_as: 'back', exclude_seats: ['a'], author_case_literal: '198.51.100.21' } }, rules), []);
    assert.deepEqual(pointers([], rules), ['/address_bindings']);
    assert.deepEqual(pointers({ 'web-1': web }, rules), ['/address_bindings/web-1']);
    assert.deepEqual(pointers({ web: { role: 'server', family: 'ipv4' } }, rules), ['/address_bindings/web/role']);
    assert.deepEqual(pointers({ web: { role: 'backend_server' } }, rules), ['/address_bindings/web/family']);
    assert.deepEqual(pointers({ web: { ...web, port: 80 } }, rules), ['/address_bindings/web/port']);
    assert.deepEqual(pointers({ web: { ...web, device: '' } }, rules), ['/address_bindings/web/device']);
    assert.deepEqual(pointers({ web: { ...web, exclude_seats: 'a' } }, rules), ['/address_bindings/web/exclude_seats']);
  }
  const service = { proto: 'tcp', port: 8080 };
  assert.deepEqual(pointers({ web: { ...web, service } }, 'main'), ['/address_bindings/web/service']);
  assert.deepEqual(pointers({ web: { ...web, service } }, 'candidate'), []);
  for (const bad of [{ proto: 'http', port: 80 }, { proto: 'tcp', port: 0 }, { proto: 'tcp', port: 70000 }, { proto: 'tcp', port: '80' }, { proto: 'tcp' }, { proto: 'tcp', port: 80, host: 'web1' }, 'tcp/80', null])
    assert.deepEqual(pointers({ web: { ...web, service: bad } }, 'candidate'), ['/address_bindings/web/service'], JSON.stringify(bad));
});

test('a rule set is main or candidate', () => {
  assert.throws(() => lower({ steps: [] }, PROBE_BED, 'next'), RangeError);
  assert.deepEqual(lower(EDGES['no-address-at-all'].plan, PROBE_BED, 'main'), { ok: true, steps: ['show version'], expects: ['ok'], replacements: [], flags: [], picks: {} });
  assert.deepEqual(lower({ steps: [dut('show ${addr:x}')] }, PROBE_BED, 'candidate'), { ok: false, problems: [{ code: 'address_binding_unresolved', pointer: '/steps/0/args/0', name: 'x' }] });
});


test('only declared fields count as properties in a binding from a current study response', () => {
  const schema = { type: 'object', additionalProperties: {
    type: 'object', additionalProperties: false, required: ['role'],
    properties: { role: { enum: ['client_host'] } },
  } };
  const value = { role: 'client_host' };
  assert.deepEqual(schemaProblems({ x: value }, 'service', schema), []);
  for (const key of ['toString', 'constructor', '__proto__', 'extra']) {
    const response = JSON.parse(JSON.stringify({ x: { ...value, [key]: 'synthetic' } }));
    assert.deepEqual(schemaProblems(response, 'service', schema), [{ code: 'schema', pointer: '/address_bindings/x/' + key }]);
    assert.deepEqual(schemaProblems({ [key]: {} }, 'service', schema), [{ code: 'schema', pointer: '/address_bindings/' + key + '/role' }]);
  }
});

test('a new constraint in an unused selector cannot silently change study scoring', () => {
  const selector = { type: 'object', properties: { port: { type: 'integer', minimum: 1 } } };
  const schema = { type: 'object', additionalProperties: { type: 'object', properties: { service: selector } } };
  assert.doesNotThrow(() => checkBindingSchema(schema));
  selector.allOf = [{ required: ['port'] }];
  assert.throws(() => checkBindingSchema(schema), RangeError);
});
