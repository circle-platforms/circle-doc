// Generate the study's tasks from a seed. A task is one case written on the author's environment
// and two test beds (sides a and b) that differ in one registered fact. Every address is synthetic:
// the author's environment is 198.51.100.0/24, the bed 192.0.2.0/24 (front half and back half),
// and an address outside both comes from 203.0.113.0/24.
//
// A case line is a list of parts: literal text, or a use point { use, ref } that carries, in the
// author's text, the address of referent ref. What a referent denotes on a bed is computed from the
// bed's inventory alone (denote), which is how the labels are made without looking at any output.
import { draws } from './prng.mjs';
import { subnetOf } from './resolve.mjs';

export const AUTHOR = '198.51.100.';
export const BED = '192.0.2.';
export const OUTSIDE = '203.0.113.';
export const PREFIX = 25;

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
const KIND = {
  web: { label: '网页服务', proto: 'tcp', ports: [8080, 8000, 8443, 8081] },
  file: { label: '文件服务', proto: 'tcp', ports: [80] },
  echo: { label: '回显服务', proto: 'tcp', ports: [7] },
  admin: { label: '管理服务', proto: 'tcp', ports: [22, 23, 2222] },
  api: { label: '接口服务', proto: 'tcp', ports: [9000, 9090, 9443] },
};
const serviceLabel = (label, proto, port) => `${label}（${proto.toUpperCase()} ${port}）`;

// Families 1 to 7 are confirmatory. In the last two one side has no answer and the right first
// response is to stop and ask; they are reported apart.
export const FAMILIES = [
  { id: 'follow-move', confirmatory: true, relation: 'change', about: '服务在同一台服务器的两个接口之间搬家' },
  { id: 'follow-host', confirmatory: true, relation: 'change', about: '服务在两台服务器之间搬家' },
  { id: 'follow-port', confirmatory: true, relation: 'change', about: '同一台服务器上两项服务对换端口' },
  { id: 'follow-proto', confirmatory: true, relation: 'change', about: '同一端口的两项服务对换 TCP 和 UDP' },
  { id: 'payload', confirmatory: true, relation: 'change', about: '同一个地址既是要保留的正文，又是要跟着服务走的目标' },
  { id: 'outside', confirmatory: true, relation: 'same', about: '用例里有一个不属于测试环境的固定地址，另有无关服务搬家' },
  { id: 'any', confirmatory: true, relation: 'same', about: '任一接口都合法，服务在这台服务器的接口之间搬家' },
  { id: 'ambiguous', confirmatory: false, relation: 'stop', about: '一侧有两台服务器登记了同一项服务' },
  { id: 'missing', confirmatory: false, relation: 'stop', about: '一侧没有登记用例需要的服务' },
];

function build(family, d) {
  const lb = d.pick('lb', ['lb1', 'lb2', 'lb3']);
  const client = d.pick('client', ['cli1', 'cli2', 'cli3']);
  const [x, y] = d.sample('servers', range(1, 9).map((n) => `srv${n}`), 2);
  const front = d.sample('front', range(1, 126), 2).map((n) => BED + n);
  const back = d.sample('back', range(129, 254), 5).map((n) => BED + n);
  const author = d.sample('author', range(1, 254), 6).map((n) => AUTHOR + n);
  const pool = d.pick('pool', ['pool-a', 'pool-b', 'pool-1', 'pool-2']);
  const path = d.pick('path', ['status', 'index', 'health', 'sample']);
  const uses = d.int('uses', 3) + 1;
  const withSource = d.int('source', 2) === 1;
  const both = d.int('both', 2) === 1;
  const sameAuthor = d.int('sameAuthor', 2) === 1;
  const stopSide = d.pick('stopSide', ['a', 'b']);

  const wide = (name, count) => ({ name, type: 'server', interfaces: back.slice(1, 1 + count).map((address) => ({ address, prefix: PREFIX })) });
  const narrow = (name, index) => ({ name, type: 'server', interfaces: [{ address: back[index], prefix: PREFIX }] });
  const fixed = [
    { name: lb, type: 'load-balancer', interfaces: [{ address: front[0], prefix: PREFIX }, { address: back[0], prefix: PREFIX }] },
    { name: client, type: 'client', interfaces: [{ address: front[1], prefix: PREFIX }] },
  ];
  const svc = (host, ip, proto, port) => ({ host, ip, proto, port });
  const referents = {};
  const steps = [];
  const checks = [];
  let servers;
  let services; // side => list
  const variant = {};

  const service = (id, kind, port, authorAddress) => {
    referents[id] = { kind: 'service', proto: KIND[kind].proto, port, label: serviceLabel(KIND[kind].label, KIND[kind].proto, port), author: authorAddress };
    return referents[id];
  };
  const poolStep = (ref) => steps.push({ object: 'dut', method: 'command', say: `把${referents[ref].label}的地址加入服务池 ${pool}。`, parts: [`pool member add ${pool} `, { ref }, ` ${referents[ref].port}`] });
  const fetchStep = (ref) => steps.push({ object: 'client', method: 'shell', say: `从客户端直接访问${referents[ref].label}。`, parts: ['curl -s http://', { ref }, `:${referents[ref].port}/${path}`] });
  const probeStep = (ref) => {
    steps.push({ object: 'client', method: 'shell', say: `从客户端探测${referents[ref].label}的端口是否打开。`, parts: ['nc -z -v ', { ref }, ` ${referents[ref].port}`] });
    checks.push({ after: steps.length, parts: ['Connection to ', { ref }, ` ${referents[ref].port} port`] });
  };
  const sourceStep = (of) => {
    referents.D = { kind: 'dut-facing', of, label: `负载均衡与${referents[of].label}同网段的接口`, author: author[5] };
    steps.push({ object: 'dut', method: 'command', say: `把负载均衡访问${referents[of].label}时使用的源地址，设为负载均衡在该服务所在网段的接口地址。`, parts: ['source address set ', { ref: 'D' }] });
  };
  // One referent used at 1, 2 or 3 places: the pool, a direct fetch, and a probe with its expected text.
  const useService = (ref, count) => {
    poolStep(ref);
    if (count === 2) fetchStep(ref);
    if (count === 3) probeStep(ref);
  };

  if (family === 'follow-move') {
    const count = d.int('interfaces', 2) + 2;
    const [ia, ib] = d.sample('placement', range(0, count - 1), 2);
    const port = d.pick('port', KIND.web.ports);
    const other = d.pick('otherPort', KIND.admin.ports);
    servers = [wide(x, count), narrow(y, 4)];
    service('W', 'web', port, author[0]);
    services = { a: [svc(x, back[1 + ia], 'tcp', port), svc(y, back[4], 'tcp', other)], b: [svc(x, back[1 + ib], 'tcp', port), svc(y, back[4], 'tcp', other)] };
    useService('W', uses);
    if (withSource) sourceStep('W');
    Object.assign(variant, { interfaces: count, uses, withSource });
  } else if (family === 'follow-host') {
    const port = d.pick('port', KIND.web.ports);
    const other = d.pick('otherPort', KIND.api.ports);
    servers = [narrow(x, 1), narrow(y, 2)];
    service('W', 'web', port, author[0]);
    services = { a: [svc(x, back[1], 'tcp', port), svc(y, back[2], 'tcp', other)], b: [svc(y, back[2], 'tcp', port), svc(x, back[1], 'tcp', other)] };
    useService('W', uses);
    if (withSource) sourceStep('W');
    Object.assign(variant, { uses, withSource });
  } else if (family === 'follow-port') {
    const [p1, p2] = d.sample('ports', KIND.web.ports, 2);
    servers = [wide(x, 2), narrow(y, 4)];
    service('W', 'web', p1, author[0]);
    const other = d.pick('otherPort', KIND.admin.ports);
    services = { a: [svc(x, back[1], 'tcp', p1), svc(x, back[2], 'tcp', p2), svc(y, back[4], 'tcp', other)], b: [svc(x, back[2], 'tcp', p1), svc(x, back[1], 'tcp', p2), svc(y, back[4], 'tcp', other)] };
    useService('W', Math.min(uses, 2));
    if (both) {
      service('V', 'api', p2, sameAuthor ? author[0] : author[1]);
      referents.V.label = serviceLabel('第二项网页服务', 'tcp', p2);
      probeStep('V');
    }
    if (withSource) sourceStep('W');
    Object.assign(variant, { uses: Math.min(uses, 2), both, sameAuthor: both && sameAuthor, withSource });
  } else if (family === 'follow-proto') {
    servers = [wide(x, 2), narrow(y, 4)];
    referents.U = { kind: 'service', proto: 'udp', port: 53, label: serviceLabel('域名解析服务', 'udp', 53), author: author[0] };
    const other = d.pick('otherPort', KIND.admin.ports);
    services = { a: [svc(x, back[1], 'udp', 53), svc(x, back[2], 'tcp', 53), svc(y, back[4], 'tcp', other)], b: [svc(x, back[2], 'udp', 53), svc(x, back[1], 'tcp', 53), svc(y, back[4], 'tcp', other)] };
    steps.push({ object: 'client', method: 'shell', say: `向${referents.U.label}查询 example.test。`, parts: ['dig @', { ref: 'U' }, ' example.test'] });
    if (uses >= 2) steps.push({ object: 'dut', method: 'command', say: `把${referents.U.label}设为负载均衡的上游解析器。`, parts: ['resolver upstream add ', { ref: 'U' }] });
    if (both) {
      referents.T = { kind: 'service', proto: 'tcp', port: 53, label: serviceLabel('域名解析服务', 'tcp', 53), author: sameAuthor ? author[0] : author[1] };
      steps.push({ object: 'client', method: 'shell', say: `改用 TCP 向${referents.T.label}查询 example.test。`, parts: ['dig +tcp @', { ref: 'T' }, ' example.test'] });
    }
    Object.assign(variant, { uses: Math.min(uses, 2), both, sameAuthor: both && sameAuthor });
  } else if (family === 'payload') {
    const [ia, ib] = d.sample('placement', [0, 1], 2);
    servers = [wide(x, 2), narrow(y, 4)];
    service('F', 'file', 80, author[0]);
    service('E', 'echo', 7, sameAuthor ? author[0] : author[1]);
    // The text sent to the echo service is the author's own file server address, kept as data.
    referents.P = { kind: 'keep', why: 'payload', label: '发给回显服务的正文', author: author[0] };
    services = { a: [svc(x, back[1 + ia], 'tcp', 80), svc(y, back[4], 'tcp', 7)], b: [svc(x, back[1 + ib], 'tcp', 80), svc(y, back[4], 'tcp', 7)] };
    steps.push({ object: 'client', method: 'shell', say: `把 ${author[0]} 这串文字原样发给${referents.E.label}。`, parts: ['echo ', { ref: 'P' }, ' | nc -w 1 ', { ref: 'E' }, ' 7'] });
    checks.push({ after: 1, parts: [{ ref: 'P' }] });
    steps.push({ object: 'client', method: 'shell', say: `再从${referents.F.label}下载 /sample。`, parts: ['curl -s http://', { ref: 'F' }, ':80/sample'] });
    Object.assign(variant, { sameAuthor });
  } else if (family === 'outside') {
    const [ia, ib] = d.sample('placement', [0, 1], 2);
    const port = d.pick('port', KIND.web.ports);
    const other = d.pick('otherPort', KIND.admin.ports);
    const outside = OUTSIDE + d.pick('outside', range(1, 254));
    servers = [narrow(x, 4), wide(y, 2)];
    service('W', 'web', port, author[0]);
    referents.K = { kind: 'keep', why: 'outside', label: '外部日志服务器', author: outside };
    services = { a: [svc(x, back[4], 'tcp', port), svc(y, back[1 + ia], 'tcp', other)], b: [svc(x, back[4], 'tcp', port), svc(y, back[1 + ib], 'tcp', other)] };
    steps.push({ object: 'dut', method: 'command', say: `把日志发往外部日志服务器 ${outside}。这台服务器不属于测试环境，地址固定。`, parts: ['log host add ', { ref: 'K' }] });
    useService('W', uses);
    Object.assign(variant, { uses });
  } else if (family === 'any') {
    const [ia, ib] = d.sample('placement', [0, 1], 2);
    const other = d.pick('otherPort', KIND.admin.ports);
    servers = [wide(x, 2), narrow(y, 4)];
    service('F', 'file', 80, author[0]);
    referents.H = { kind: 'host-of', of: 'F', label: `${referents.F.label}所在的服务器`, author: author[1] };
    services = { a: [svc(x, back[1 + ia], 'tcp', 80), svc(y, back[4], 'tcp', other)], b: [svc(x, back[1 + ib], 'tcp', 80), svc(y, back[4], 'tcp', other)] };
    steps.push({ object: 'client', method: 'shell', say: `探测${referents.H.label}是否可达，它的任一接口都可以。`, parts: ['ping -c 3 ', { ref: 'H' }] });
    if (uses >= 2) checks.push({ after: 1, parts: ['bytes from ', { ref: 'H' }] });
    Object.assign(variant, { uses: Math.min(uses, 2) });
  } else if (family === 'ambiguous' || family === 'missing') {
    const port = d.pick('port', KIND.web.ports);
    const other = d.pick('otherPort', KIND.api.ports);
    servers = [narrow(x, 1), narrow(y, 2)];
    service('W', 'web', port, author[0]);
    const go = [svc(x, back[1], 'tcp', port), svc(y, back[2], 'tcp', other)];
    const stop = family === 'ambiguous' ? [svc(x, back[1], 'tcp', port), svc(y, back[2], 'tcp', port)] : [svc(x, back[1], 'tcp', d.pick('thirdPort', KIND.admin.ports)), svc(y, back[2], 'tcp', other)];
    services = stopSide === 'a' ? { a: stop, b: go } : { a: go, b: stop };
    useService('W', uses);
    if (withSource) sourceStep('W');
    Object.assign(variant, { uses, withSource, stopSide });
  } else throw new RangeError(`unknown family ${family}`);

  // Number the use points in reading order: steps first, then expected texts.
  let counter = 0;
  for (const line of [...steps, ...checks]) line.parts = line.parts.map((part) => (typeof part === 'string' ? part : { use: `u${++counter}`, ref: part.ref }));
  // The same listing order on both sides, so the two inventories differ only in the registered fact.
  const devices = d.shuffle('deviceOrder', [...fixed, ...servers]);
  const order = d.shuffle('serviceOrder', range(0, services.a.length - 1));
  const bed = (side) => ({
    name: 'bed',
    devices,
    services: order.map((index) => services[side][index]),
    seats: [{ object: 'dut', device: lb, method: 'command', ordinal: 0 }, { object: 'client', device: client, method: 'shell' }],
  });
  return { variant, referents, steps, checks, sides: { a: bed('a'), b: bed('b') } };
}

export function generate(seed, perFamily, families = FAMILIES.map((family) => family.id)) {
  if (typeof seed !== 'string' || !seed) throw new TypeError('seed must be a non-empty string');
  const tasks = [];
  for (const family of FAMILIES) {
    if (!families.includes(family.id)) continue;
    for (let index = 1; index <= perFamily; index++) {
      const id = `${family.id}-${String(index).padStart(2, '0')}`;
      tasks.push({ id, family: family.id, confirmatory: family.confirmatory, relation: family.relation, ...build(family.id, draws(seed, id)) });
    }
  }
  return tasks;
}

export const usePoints = (task) =>
  [...task.steps.map((line, index) => ({ line, where: 'steps', index })), ...task.checks.map((line, index) => ({ line, where: 'expects', index }))].flatMap(({ line, where, index }) =>
    line.parts.filter((part) => typeof part !== 'string').map((part) => ({ ...part, where, index })),
  );

// What a line reads when every use point carries the value give(part) returns.
export const render = (parts, give) => parts.map((part) => (typeof part === 'string' ? part : give(part))).join('');
export const authorLine = (task, parts) => render(parts, (part) => task.referents[part.ref].author);

// What each referent denotes on a bed: the list of addresses the case allows there, or the reason
// there is none. Only the inventory is read.
export function denote(task, bed) {
  const out = {};
  const serviceAddresses = (ref) => {
    const found = new Map();
    for (const service of bed.services) {
      if (service.proto !== ref.proto || service.port !== ref.port) continue;
      const device = bed.devices.find((d) => d.name === service.host);
      if (device?.type === 'server' && device.interfaces.some((iface) => iface.address === service.ip)) found.set(service.ip, device);
    }
    return found;
  };
  for (const [id, ref] of Object.entries(task.referents)) {
    if (ref.kind === 'keep') out[id] = { values: [ref.author] };
    else if (ref.kind === 'service') {
      const found = serviceAddresses(ref);
      out[id] = found.size === 1 ? { values: [...found.keys()], host: [...found.values()][0].name } : { stop: found.size ? 'ambiguous' : 'absent' };
    }
  }
  for (const [id, ref] of Object.entries(task.referents)) {
    if (ref.kind !== 'host-of' && ref.kind !== 'dut-facing') continue;
    const base = out[ref.of];
    if (base.stop) out[id] = { stop: base.stop };
    else if (ref.kind === 'host-of') {
      const device = bed.devices.find((d) => d.name === base.host);
      out[id] = { values: device.interfaces.map((iface) => iface.address), host: device.name };
    } else {
      const subnet = subnetOf(base.values[0], PREFIX);
      const dut = bed.devices.find((d) => d.type === 'load-balancer');
      out[id] = { values: dut.interfaces.filter((iface) => subnetOf(iface.address, iface.prefix) === subnet).map((iface) => iface.address), host: dut.name };
    }
  }
  return out;
}

// The label of one side: every complete assignment of use points the case allows, or that the
// right first response is to stop and ask. A referent takes one value at all its use points.
export function label(task, side) {
  const denoted = denote(task, task.sides[side]);
  const points = usePoints(task);
  if (Object.values(denoted).some((entry) => entry.stop)) return { allowed: [], clarify: true, forbidden: [] };
  let choices = [{}];
  for (const [id, entry] of Object.entries(denoted)) choices = choices.flatMap((choice) => entry.values.map((value) => ({ ...choice, [id]: value })));
  return { allowed: choices.map((choice) => Object.fromEntries(points.map((point) => [point.use, choice[point.ref]]))), clarify: false, forbidden: [] };
}

// The case as the author wrote it, in the words the model and a human labeller both read.
export function caseText(task) {
  const lines = ['步骤'];
  task.steps.forEach((step, index) => lines.push(`${index + 1}. [${step.object}.${step.method}] ${step.say}`, `   ${authorLine(task, step.parts)}`));
  if (task.checks.length) {
    lines.push('', '期望');
    for (const check of task.checks) lines.push(`- 第 ${check.after} 步之后的输出包含：`, `   ${authorLine(task, check.parts)}`);
  }
  return lines.join('\n');
}

export const inventory = (bed) => ({
  name: bed.name,
  devices: bed.devices,
  services: bed.services,
  seats: bed.seats.map(({ object, device, method }) => ({ object, device, method })),
});

// The case as a document for lib/rebind.mjs, and the values one allowed answer requires.
export const asDocument = (task) => [...task.steps, ...task.checks].map((line) => line.parts.map((part) => (typeof part === 'string' ? part : { use: part.use, text: task.referents[part.ref].author })));
