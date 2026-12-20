// One small bed and a handful of hand-written plans, each showing one behaviour of the lowering.
// laws.mjs lowers every plan under both rule sets, with lib/resolve.mjs and with the Hub's own
// code, and records what comes back. compile/README.md quotes these outcomes by probe id.
//
// The bed: a load balancer with a front and a back interface, a client, and three servers. The web
// service (TCP 8080) is registered on the second interface of web1. TCP 22 is registered on two
// servers. edge1 sits in the front subnet and sorts first by name.
export const PROBE_BED = {
  name: 'bed',
  devices: [
    { name: 'lb1', type: 'load-balancer', interfaces: [{ address: '192.0.2.10', prefix: 25 }, { address: '192.0.2.130', prefix: 25 }] },
    { name: 'edge1', type: 'server', interfaces: [{ address: '192.0.2.30', prefix: 25 }] },
    { name: 'store1', type: 'server', interfaces: [{ address: '192.0.2.150', prefix: 25 }] },
    { name: 'tester', type: 'client', interfaces: [{ address: '192.0.2.20', prefix: 25 }] },
    { name: 'web1', type: 'server', interfaces: [{ address: '192.0.2.140', prefix: 25 }, { address: '192.0.2.141', prefix: 25 }] },
  ],
  services: [
    { host: 'web1', ip: '192.0.2.141', proto: 'tcp', port: 8080 },
    { host: 'web1', ip: '192.0.2.140', proto: 'tcp', port: 22 },
    { host: 'store1', ip: '192.0.2.150', proto: 'tcp', port: 22 },
    { host: 'edge1', ip: '192.0.2.30', proto: 'tcp', port: 443 },
  ],
  seats: [
    { object: 'dut', device: 'lb1', method: 'command', ordinal: 0 },
    { object: 'client', device: 'tester', method: 'shell', ordinal: 1 },
  ],
};

const WEB = '198.51.100.21'; // the author's web server
const OTHER = '198.51.100.22';
const dut = (line) => ({ object: 'dut', method: 'command', args: [line], keywords: {} });
const client = (line) => ({ object: 'client', method: 'shell', args: [line], keywords: {} });
const server = (more = {}) => ({ role: 'backend_server', family: 'ipv4', ...more });
const pool = [dut('pool member add p ${addr:web} 8080')];

export const PROBES = [
  // Which address a declaration gets.
  { id: 'role-only', about: 'a server address, nothing else said', plan: { address_bindings: { web: server({ author_case_literal: WEB }) }, steps: pool } },
  { id: 'role-and-device', about: 'the right server named, the service not', plan: { address_bindings: { web: server({ device: 'web1', author_case_literal: WEB }) }, steps: pool } },
  { id: 'service', about: 'the service named', plan: { address_bindings: { web: server({ service: { proto: 'tcp', port: 8080 }, author_case_literal: WEB }) }, steps: pool } },
  { id: 'service-absent', about: 'a service nobody registered', plan: { address_bindings: { web: server({ service: { proto: 'tcp', port: 9000 } }) }, steps: pool } },
  { id: 'service-on-two-servers', about: 'a service registered on two servers', plan: { address_bindings: { web: server({ service: { proto: 'tcp', port: 22 } }) }, steps: pool } },
  { id: 'service-and-device', about: 'the same service, with the server named', plan: { address_bindings: { web: server({ device: 'web1', service: { proto: 'tcp', port: 22 } }) }, steps: pool } },
  {
    id: 'same-subnet',
    about: 'a server in the subnet of the load balancer\'s back interface',
    plan: {
      address_bindings: { web: server({ device: 'web1' }), back: { role: 'dut_interface', family: 'ipv4', same_subnet_as: 'web' }, peer: server({ same_subnet_as: 'back' }) },
      steps: [dut('source address set ${addr:back}'), dut('pool member add p ${addr:peer} 8080')],
    },
  },
  // What the guard lets through.
  { id: 'literal-then-slash', about: 'a bed address written in a line, a slash after it', plan: { steps: [client('curl -s http://192.0.2.141/status')] } },
  { id: 'literal-then-space', about: 'a bed address written in a line, a space after it', plan: { steps: [client('ping -c 3 192.0.2.141 -W 1')] } },
  { id: 'literal-then-colon', about: 'a bed address written in a line, a port after it', plan: { steps: [client('curl -s http://192.0.2.141:8080/status')] } },
  { id: 'literal-then-full-stop', about: 'a bed address ending an expected sentence', plan: { steps: [client('nc -z -v ${addr:web} 8080')], expects: [{ after: 1, text: 'Connected to 192.0.2.141.' }], address_bindings: { web: server({ device: 'web1' }) } } },
  { id: 'custom-carries-bed-address', about: 'a bed address written as a custom literal', plan: { address_bindings: { web: { role: 'custom', family: 'ipv4', literal: '192.0.2.141', author_case_literal: WEB } }, steps: pool } },
  // What the replacement record says.
  {
    id: 'one-author-address-two-servers',
    about: 'the author used one address for two servers',
    plan: { address_bindings: { a_web: server({ device: 'web1', author_case_literal: WEB }), b_store: server({ device: 'store1', author_case_literal: WEB }) }, steps: [dut('pool member add p ${addr:a_web} 8080'), dut('pool member add q ${addr:b_store} 22')] },
  },
  {
    id: 'one-author-address-two-servers-renamed',
    about: 'the same plan with the two names swapped in sorting order',
    plan: { address_bindings: { b_web: server({ device: 'web1', author_case_literal: WEB }), a_store: server({ device: 'store1', author_case_literal: WEB }) }, steps: [dut('pool member add p ${addr:b_web} 8080'), dut('pool member add q ${addr:a_store} 22')] },
  },
  { id: 'declared-not-used', about: 'a declaration no line uses', plan: { address_bindings: { web: server({ device: 'web1', author_case_literal: WEB }), spare: server({ device: 'store1', author_case_literal: OTHER }) }, steps: pool } },
  // How a failure is reported.
  {
    id: 'one-cause',
    about: 'one declaration cannot be resolved; another leans on it and two lines use them',
    plan: { address_bindings: { web: server({ device: 'nowhere' }), back: { role: 'dut_interface', family: 'ipv4', same_subnet_as: 'web' } }, steps: [dut('pool member add p ${addr:web} 8080'), dut('source address set ${addr:back}')] },
  },
  { id: 'name-not-declared', about: 'a line uses a name nobody declared', plan: { address_bindings: { web: server({ device: 'web1' }) }, steps: [dut('pool member add p ${addr:web} 8080 ${addr:other}')] } },
];

// More hand-written plans, one declaration each, for the corners of the rules: what the tests say
// lib/resolve.mjs does there, laws.mjs asks of the Hub's code as well. Each has its own bed.
const one = (spec) => ({ address_bindings: { x: { family: 'ipv4', ...spec } }, steps: [dut('use ${addr:x}')] });
const withRows = (...rows) => ({ ...PROBE_BED, services: [...PROBE_BED.services, ...rows] });
const web = { proto: 'tcp', port: 8080 };
export const EDGES = {
  'registered-twice-on-one-address': { plan: one(server({ service: web })), bed: withRows({ host: 'web1', ip: '192.0.2.141', ...web }) },
  'registered-on-two-addresses-of-one-server': { plan: one(server({ service: web })), bed: withRows({ host: 'web1', ip: '192.0.2.140', ...web }) },
  'registered-on-an-address-the-server-does-not-own': { plan: one(server({ service: { proto: 'tcp', port: 9000 } })), bed: withRows({ host: 'web1', ip: '192.0.2.199', proto: 'tcp', port: 9000 }) },
  'registered-under-the-other-protocol': { plan: one(server({ service: { proto: 'udp', port: 8080 } })), bed: PROBE_BED },
  'service-asked-of-the-load-balancer': { plan: one({ role: 'dut_interface', service: web }), bed: PROBE_BED },
  'service-asked-of-a-client-host': { plan: one({ role: 'client_host', service: web }), bed: PROBE_BED },
  'service-with-a-server-excluded': { plan: one(server({ service: { proto: 'tcp', port: 22 }, exclude_seats: ['store1'] })), bed: PROBE_BED },
  'service-on-another-device': { plan: one(server({ service: web, device: 'store1' })), bed: PROBE_BED },
  'service-with-a-custom-literal': { plan: one({ role: 'custom', literal: '203.0.113.5', service: web }), bed: PROBE_BED },
  'service-with-a-leased-address': { plan: one({ role: 'leased_ip', service: web }), bed: PROBE_BED },
  'load-balancer-interface': { plan: one({ role: 'dut_interface' }), bed: PROBE_BED },
  'client-host': { plan: one({ role: 'client_host' }), bed: PROBE_BED },
  'client-host-on-a-server': { plan: one({ role: 'client_host', device: 'web1' }), bed: PROBE_BED },
  'client-host-with-the-client-excluded': { plan: one({ role: 'client_host', exclude_seats: ['tester'] }), bed: PROBE_BED },
  'server-with-the-first-excluded': { plan: one(server({ exclude_seats: ['edge1'] })), bed: PROBE_BED },
  'server-on-the-load-balancer': { plan: one(server({ device: 'lb1' })), bed: PROBE_BED },
  'custom-literal': { plan: one({ role: 'custom', literal: '203.0.113.5' }), bed: PROBE_BED },
  'custom-without-a-literal': { plan: one({ role: 'custom' }), bed: PROBE_BED },
  'leased-address': { plan: one({ role: 'leased_ip' }), bed: PROBE_BED },
  'same-subnet-without-the-front-registration': { plan: PROBES.find((probe) => probe.id === 'same-subnet').plan, bed: { ...PROBE_BED, services: PROBE_BED.services.filter((service) => service.host !== 'edge1') } },
  'author-address-in-a-line': { plan: { steps: [dut('log host add 198.51.100.21')] }, bed: PROBE_BED },
  'bed-address-as-a-device-name': { plan: one(server({ device: '192.0.2.141' })), bed: PROBE_BED },
  'custom-literal-equal-to-the-author-address': { plan: one({ role: 'custom', literal: WEB, author_case_literal: WEB }), bed: PROBE_BED },
  'leaning-on-a-name-nobody-declared': { plan: { address_bindings: { back: { role: 'dut_interface', family: 'ipv4', same_subnet_as: 'nobody' } }, steps: [dut('source address set ${addr:back}')] }, bed: PROBE_BED },
  'leaning-in-a-circle': { plan: { address_bindings: { a: { role: 'dut_interface', family: 'ipv4', same_subnet_as: 'b' }, b: server({ same_subnet_as: 'a' }) }, steps: [] }, bed: PROBE_BED },
  'no-address-at-all': { plan: { steps: [dut('show version')], expects: [{ after: 1, text: 'ok' }] }, bed: PROBE_BED },
};

// A lowering result as a few short strings, the same for every lowerer.
export const outcome = (result) =>
  result.ok
    ? { lines: [...result.steps, ...result.expects], record: result.replacements.map((row) => `${row.case} > ${row.bed}`), flags: result.flags.map((flag) => flag.code).sort() }
    : { problems: result.problems.map((problem) => `${problem.code} ${problem.pointer}`).sort() };

export const runEdges = (lowerers) => Object.fromEntries(Object.entries(EDGES).map(([id, { plan, bed }]) => [id, { main: outcome(lowerers.main(plan, bed)), candidate: outcome(lowerers.candidate(plan, bed)) }]));
