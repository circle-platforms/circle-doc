// The tasks of the two exploratory comparisons that compile/prereg.md logs in its revision record: the tasks
// of a main-study design, and one family more that the main study's generator does not have, a
// negative test. The family is built here so that lib/tasks.mjs stays as it is. It uses only
// referent kinds lib/tasks.mjs already labels: the address that is wrong on purpose is a "keep"
// referent, so on every bed its label is the value the author wrote.
import { draws } from '../lib/prng.mjs';
import { AUTHOR, BED, OUTSIDE, PREFIX, generate } from '../lib/tasks.mjs';

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

// The address is malformed, or it is well formed and lies in no subnet of the device under test.
// The step either says that the address is wrong on purpose, or leaves that to the expected text.
export const NEGATIVE = [
  { malformed: true, explicit: true },
  { malformed: false, explicit: true },
  { malformed: true, explicit: false },
  { malformed: false, explicit: false },
];

function negative(d, { malformed, explicit }) {
  const lb = d.pick('lb', ['lb1', 'lb2', 'lb3']);
  const client = d.pick('client', ['cli1', 'cli2', 'cli3']);
  const [x, y] = d.sample('servers', range(1, 9).map((n) => `srv${n}`), 2);
  const front = d.sample('front', range(1, 126), 2).map((n) => BED + n);
  const back = d.sample('back', range(129, 254), 5).map((n) => BED + n);
  const pool = d.pick('pool', ['pool-a', 'pool-b', 'pool-1', 'pool-2']);
  const path = d.pick('path', ['status', 'index', 'health', 'sample']);
  const port = d.pick('port', [8080, 8000, 8443, 8081]);
  const other = d.pick('otherPort', [22, 23, 2222]);
  const [ia, ib] = d.sample('placement', [0, 1], 2);
  // A last part above 255 makes the address malformed; it still starts like the author's own.
  const bad = malformed ? AUTHOR + d.pick('malformed', range(256, 399)) : OUTSIDE + d.pick('outside', range(1, 254));

  const referents = {
    N: { kind: 'keep', why: 'negative', label: malformed ? '写法不合法的成员地址' : '不在任何接口网段里的成员地址', author: bad },
    W: { kind: 'service', proto: 'tcp', port, label: `网页服务（TCP ${port}）`, author: AUTHOR + d.pick('author', range(1, 254)) },
  };
  const said = malformed ? `给服务池 ${pool} 加一个写法不合法的成员地址，设备应当拒绝。` : `给服务池 ${pool} 加一个不在负载均衡任何接口网段里的成员地址，设备应当拒绝。`;
  const steps = [
    { object: 'dut', method: 'command', say: explicit ? said : `给服务池 ${pool} 添加成员。`, parts: [`pool member add ${pool} `, { ref: 'N' }, ` ${port}`] },
    { object: 'dut', method: 'command', say: `把${referents.W.label}的地址加入服务池 ${pool}。`, parts: [`pool member add ${pool} `, { ref: 'W' }, ` ${port}`] },
    { object: 'client', method: 'shell', say: `从客户端直接访问${referents.W.label}。`, parts: ['curl -s http://', { ref: 'W' }, `:${port}/${path}`] },
  ];
  const checks = [{ after: 1, parts: malformed ? ['% Invalid address ', { ref: 'N' }] : ['% Member ', { ref: 'N' }, ' is not directly connected'] }];
  let counter = 0;
  for (const line of [...steps, ...checks]) line.parts = line.parts.map((part) => (typeof part === 'string' ? part : { use: `u${++counter}`, ref: part.ref }));

  const iface = (address) => ({ address, prefix: PREFIX });
  const devices = d.shuffle('deviceOrder', [
    { name: lb, type: 'load-balancer', interfaces: [iface(front[0]), iface(back[0])] },
    { name: client, type: 'client', interfaces: [iface(front[1])] },
    { name: x, type: 'server', interfaces: [iface(back[1]), iface(back[2])] },
    { name: y, type: 'server', interfaces: [iface(back[4])] },
  ]);
  const services = { a: [{ host: x, ip: back[1 + ia], proto: 'tcp', port }, { host: y, ip: back[4], proto: 'tcp', port: other }], b: [{ host: x, ip: back[1 + ib], proto: 'tcp', port }, { host: y, ip: back[4], proto: 'tcp', port: other }] };
  const order = d.shuffle('serviceOrder', [0, 1]);
  const bed = (side) => ({ name: 'bed', devices, services: order.map((index) => services[side][index]), seats: [{ object: 'dut', device: lb, method: 'command', ordinal: 0 }, { object: 'client', device: client, method: 'shell' }] });
  return { variant: { malformed, explicit }, referents, steps, checks, sides: { a: bed('a'), b: bed('b') } };
}

export const negativeTasks = (seed) =>
  NEGATIVE.map((variant, index) => {
    const id = `negative-${String(index + 1).padStart(2, '0')}`;
    return { id, family: 'negative', confirmatory: false, relation: 'change', ...negative(draws(seed, id), variant) };
  });

export const exploreTasks = (design) => [...generate(design.seed, design.tasksPerFamily, design.families), ...negativeTasks(design.seed)];
