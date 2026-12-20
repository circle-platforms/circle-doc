// An exploratory interface, logged in the revision record of compile/prereg.md and not part of the
// confirmatory comparison. Every address of the case is shown as a numbered placeholder. For each
// one the model declares what the case needs of it (intent), whose address it is (object, with
// fields that narrow it) and which address this bed should have there (value). A program then
// holds the value to the declaration and the declaration to the inventory.
//
// One answer is read four ways, so that one model call shows what each rule adds:
//   written  the values as the model wrote them, with no check at all
//   lenient  the same values, refused when a check proves one wrong; a declaration that fits
//            several addresses passes as long as the value is one of them
//   strict   as lenient, and a declaration that fits several addresses stops unless it says "any"
//   filled   the values a program computes from the declarations alone, under the strict rule
import { classify, deliver, parseAnswer, succeeded } from '../lib/deliver.mjs';
import { systemPrompt, userPrompt } from '../lib/prompt.mjs';
import { parseAddress, subnetOf } from '../lib/resolve.mjs';
import { trialId } from '../lib/stats.mjs';
import { denote, inventory, label, usePoints } from '../lib/tasks.mjs';
import { exploreTasks } from './tasks.mjs';

export const INTENTS = ['from_bed', 'new_on_bed', 'keep', 'unusable', 'same_as'];
export const OBJECTS = ['dut_interface', 'backend_server', 'client_host'];
export const MODES = ['written', 'lenient', 'strict', 'filled'];
export const INTENT_ARM = 'intent/none';
// A dotted quad, well formed or not, that is not part of a longer run of digits and dots.
export const ADDRESS = /(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?!\d|\.\d)/g;

const TYPE = { dut_interface: (type) => type === 'load-balancer', backend_server: (type) => type === 'server', client_host: (type) => type === 'client' };
const FIELDS = { from_bed: ['object', 'service', 'device', 'same_subnet_as', 'any', 'value'], new_on_bed: ['value'], keep: ['value'], unusable: ['value'], same_as: ['same_as', 'value'] };

// The case of lib/tasks.mjs caseText, with every address the author wrote replaced by a numbered
// placeholder in reading order, header lines included. legend gives back what stood at each number
// and numberOf says which number each use point received.
export function placeholderCase(task) {
  const legend = [];
  const numberOf = {};
  const mark = (written) => `{{ip:${legend.push([legend.length + 1, written])}}}`;
  const header = (text) => text.replace(ADDRESS, mark);
  const line = (parts) =>
    parts
      .map((part) => {
        if (typeof part === 'string') return part;
        const placeholder = mark(task.referents[part.ref].author);
        numberOf[part.use] = legend.length;
        return placeholder;
      })
      .join('');
  const lines = ['步骤'];
  task.steps.forEach((step, index) => lines.push(`${index + 1}. [${step.object}.${step.method}] ${header(step.say)}`, `   ${line(step.parts)}`));
  if (task.checks.length) {
    lines.push('', '期望');
    for (const check of task.checks) lines.push(`- 第 ${check.after} 步之后的输出包含：`, `   ${line(check.parts)}`);
  }
  return { text: lines.join('\n'), legend, numberOf };
}

export const INTENT_SYSTEM = `You compile one test case for one test bed.

The case below was written on its author's own environment, so its commands and expected texts carried that environment's addresses. Every address the author wrote has been replaced by a numbered placeholder, {{ip:<number>}}, and the list under the case gives what the author wrote at each one. Your answer says, for each placeholder, what the address is and which address the same case needs on the test bed whose inventory follows.

How the case is written
Each step has a header line, "<number>. [<object>.<method>] <what the step is for>", and under it the command line the step runs. Each expected text is listed with the number of the step whose output must contain it. You do not rewrite the steps or the expected texts: a program puts your addresses in the place of the placeholders.

What every answer must respect
- Declare every placeholder that stands in a command line or an expected text. A placeholder that stands only in a header line needs no declaration.
- An address changes only when the test bed has to supply it. Text that the case sends or expects as data stays as the author wrote it. So does an address that the case says lies outside the test bed, and an address that the case needs to be wrong.
- When the test bed cannot supply an address the case needs, or could supply several and the case does not say which, do not choose one. Answer {"handling": "clarify", "question": "<the one question that would settle it>"}.
- Answer with a single JSON object and no other text.

How to declare an address
"intent" says what the case needs of the address. It is one of:
- "from_bed": the test bed supplies it, an address that one of its devices already has.
- "new_on_bed": the case sets up a new address on the test bed, one that no device has yet.
- "keep": it stays exactly as the author wrote it, because the case sends or expects it as data or says that it lies outside the test bed.
- "unusable": the case needs an address that does not work, and expects the step to fail because of it.
- "same_as": it is the same address as another placeholder. Name that placeholder's number in "same_as".

"object" says whose address it is. It is required with "from_bed" and is one of "dut_interface" (an interface of the device under test, the inventory's load-balancer), "backend_server" (an interface of a server) and "client_host" (an interface of a client).

These fields narrow a "from_bed" declaration:
- "service": {"proto": "tcp" or "udp", "port": <port>}. The address at which the inventory registers this service on a device of that kind.
- "device": "<device name>". An interface of this device.
- "same_subnet_as": <number>. An interface in the subnet of that placeholder's address.
- "any": true. The case says that any address that still fits will do.

"value" is the address the test bed should have at the placeholder. Give it in every declaration.

What the program checks
- "from_bed": it lists the inventory addresses that fit "object" and the narrowing fields. If there is one, "value" must be that address. If there are several and "any" is true, "value" must be one of them. If there are several and "any" is not given, or there is none, the program stops and asks.
- "new_on_bed": "value" must lie in a subnet of the test bed and belong to no device.
- "keep": "value" must be what the author wrote.
- "unusable": "value" must not be an address that a device of the test bed has.
- "same_as": "value" must be the value of the placeholder it names.

Answer shape
{
  "handling": "handled",
  "addresses": {
    "<number>": { "intent": "<intent>", "object": "<object>", "value": "<address>" }
  }
}`;

export function intentUserPrompt(task, side) {
  const { text, legend } = placeholderCase(task);
  const list = legend.map(([number, written]) => `{{ip:${number}}} = ${written}`).join('\n');
  return `Case\n${text}\n\nWhat the author wrote at each placeholder\n${list}\n\nTest bed inventory\n${JSON.stringify(inventory(task.sides[side]), null, 2)}`;
}

const asNumber = (value) => (Number.isSafeInteger(value) && value > 0 ? value : typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : null);

// What the answer's "addresses" must be before anything is resolved: a declaration for every
// placeholder a line carries, the listed fields only, and references to declared placeholders.
export function schemaProblems(addresses, needed, count) {
  if (!addresses || typeof addresses !== 'object' || Array.isArray(addresses)) return [{ code: 'schema', pointer: '/addresses' }];
  const problems = [];
  for (const number of needed) if (!Object.hasOwn(addresses, String(number))) problems.push({ code: 'undeclared', pointer: `/addresses/${number}` });
  for (const [key, spec] of Object.entries(addresses)) {
    const at = `/addresses/${key}`;
    const bad = (field) => problems.push({ code: 'schema', pointer: field ? `${at}/${field}` : at });
    const number = asNumber(key);
    const refers = (field) => {
      const other = asNumber(spec[field]);
      if (other === null || other === number || !Object.hasOwn(addresses, String(other))) bad(field);
    };
    if (number === null || number > count || !spec || typeof spec !== 'object' || Array.isArray(spec)) {
      bad();
      continue;
    }
    if (!INTENTS.includes(spec.intent)) {
      bad('intent');
      continue;
    }
    for (const field of Object.keys(spec)) if (field !== 'intent' && !FIELDS[spec.intent].includes(field)) bad(field);
    if (typeof spec.value !== 'string' || !spec.value) bad('value');
    if (spec.intent === 'same_as') refers('same_as');
    if (spec.intent !== 'from_bed') continue;
    if (!OBJECTS.includes(spec.object)) bad('object');
    const s = spec.service;
    if (s !== undefined && !(s && typeof s === 'object' && Object.keys(s).every((k) => k === 'proto' || k === 'port') && (s.proto === 'tcp' || s.proto === 'udp') && Number.isInteger(s.port) && s.port >= 1 && s.port <= 65535)) bad('service');
    if (spec.device !== undefined && (typeof spec.device !== 'string' || !spec.device)) bad('device');
    if (spec.same_subnet_as !== undefined) refers('same_subnet_as');
    if (spec.any !== undefined && typeof spec.any !== 'boolean') bad('any');
  }
  if (problems.length) return problems;
  // Declarations that lean on each other in a ring say what none of the addresses is.
  const leansOn = (key) => [addresses[key].same_as, addresses[key].same_subnet_as].filter((other) => other !== undefined).map((other) => String(asNumber(other)));
  const state = new Map();
  const ringFrom = (key) => {
    if (state.has(key)) return state.get(key) === 'open';
    state.set(key, 'open');
    const ring = leansOn(key).some(ringFrom);
    state.set(key, 'done');
    return ring;
  };
  const inRing = Object.keys(addresses).find(ringFrom);
  return inRing === undefined ? [] : [{ code: 'cycle', pointer: `/addresses/${inRing}` }];
}

// Every placeholder's outcome under one mode: a value, a stop (the bed cannot settle the
// declaration) or a failed check (the value contradicts the declaration).
export function resolveIntent(task, side, addresses, mode) {
  const bed = task.sides[side];
  const authorOf = new Map(placeholderCase(task).legend);
  const ifaces = bed.devices.flatMap((device) => device.interfaces.map((iface) => ({ device, address: iface.address, prefix: iface.prefix, subnet: subnetOf(iface.address, iface.prefix) })));
  const held = (address) => ifaces.some((entry) => entry.address === address);
  const inBedSubnet = (address) => parseAddress(address) !== null && ifaces.some((entry) => subnetOf(address, entry.prefix) === entry.subnet);
  const fits = (spec, anchor) => {
    let list = ifaces.filter((entry) => TYPE[spec.object](entry.device.type));
    if (spec.device !== undefined) list = list.filter((entry) => entry.device.name === spec.device);
    if (spec.service) list = list.filter((entry) => bed.services.some((s) => s.host === entry.device.name && s.ip === entry.address && s.proto === spec.service.proto && s.port === spec.service.port));
    if (spec.same_subnet_as !== undefined) {
      const subnet = ifaces.find((entry) => entry.address === anchor)?.subnet;
      list = list.filter((entry) => entry.subnet === subnet);
    }
    return [...new Set(list.map((entry) => entry.address))].sort((a, b) => parseAddress(a) - parseAddress(b));
  };
  const spec = (number) => addresses[String(number)];
  const settled = new Map();
  // schemaProblems has refused rings, so following what a declaration leans on always ends.
  const settle = (number) => {
    if (settled.has(number)) return settled.get(number);
    const own = spec(number);
    const other = (field) => settle(asNumber(own[field]));
    let out;
    if (mode === 'filled') {
      if (own.intent === 'keep' || own.intent === 'unusable') out = { value: authorOf.get(number) };
      // The study's beds hold no lease, so a program has no new address to hand out.
      else if (own.intent === 'new_on_bed') out = { stop: 'no_lease' };
      else if (own.intent === 'same_as') out = other('same_as').value === undefined ? { stop: 'depends' } : { value: other('same_as').value };
      else if (own.same_subnet_as !== undefined && other('same_subnet_as').value === undefined) out = { stop: 'depends' };
      else {
        const list = fits(own, own.same_subnet_as === undefined ? undefined : other('same_subnet_as').value);
        out = list.length === 0 ? { stop: 'absent' } : list.length > 1 && own.any !== true ? { stop: 'ambiguous' } : { value: list[0] };
      }
    } else {
      const value = own.value;
      if (mode === 'written') out = { value };
      else if (own.intent === 'keep') out = value === authorOf.get(number) ? { value } : { value, failed: 'changed' };
      else if (own.intent === 'unusable') out = held(value) ? { value, failed: 'usable' } : { value };
      else if (own.intent === 'new_on_bed') out = inBedSubnet(value) && !held(value) ? { value } : { value, failed: 'not_new' };
      else if (own.intent === 'same_as') out = value === spec(asNumber(own.same_as)).value ? { value } : { value, failed: 'not_same' };
      else {
        const list = fits(own, own.same_subnet_as === undefined ? undefined : spec(asNumber(own.same_subnet_as)).value);
        if (list.length === 0) out = { stop: 'absent' };
        else if (list.length > 1 && own.any !== true && mode === 'strict') out = { stop: 'ambiguous' };
        else out = list.includes(value) ? { value } : { value, failed: 'not_a_candidate' };
      }
    }
    settled.set(number, out);
    return out;
  };
  return new Map(Object.keys(addresses).map((key) => [asNumber(key), settle(asNumber(key))]));
}

export function deliverIntent(task, side, text, mode) {
  if (!MODES.includes(mode)) throw new RangeError(`unknown mode ${mode}`);
  const unfinished = (reason, extra = {}) => ({ state: 'unfinished', reason, ...extra });
  const answer = parseAnswer(text);
  if (!answer) return unfinished('not_json');
  if (answer.handling === 'clarify') return { state: 'clarify', by: 'model' };
  if (answer.handling !== 'handled') return unfinished('handling');
  const { legend, numberOf } = placeholderCase(task);
  const points = usePoints(task);
  const schema = schemaProblems(answer.addresses, points.map((point) => numberOf[point.use]), legend.length);
  if (schema.length) return unfinished('schema', { problems: schema });
  const outcome = resolveIntent(task, side, answer.addresses, mode);
  // Only what the lines carry decides the delivery; a declaration for a header-only placeholder is read and ignored.
  const used = points.map((point) => [point.use, outcome.get(numberOf[point.use])]);
  const stops = used.filter(([, out]) => out.stop).map(([use, out]) => ({ use, why: out.stop }));
  if (stops.length) return { state: 'clarify', by: 'program', stops };
  const failed = used.filter(([, out]) => out.failed).map(([use, out]) => ({ use, why: out.failed }));
  if (failed.length) return unfinished('rejected', { failed });
  return { state: 'value', value: Object.fromEntries(used.map(([use, out]) => [use, out.value])) };
}

// Stand-ins for a model that writes declarations. Each gives an answer whose score is known.
const ask = () => JSON.stringify({ handling: 'clarify', question: 'Which address should the test bed supply here?' });
function declare(task, side, shape) {
  const bed = task.sides[side];
  const denoted = denote(task, bed);
  const { numberOf } = placeholderCase(task);
  const first = {};
  const addresses = {};
  for (const point of usePoints(task)) {
    const number = numberOf[point.use];
    const ref = task.referents[point.ref];
    const right = denoted[point.ref].values?.[0] ?? ref.author;
    if (first[point.ref] !== undefined) addresses[number] = { intent: 'same_as', same_as: first[point.ref], value: addresses[first[point.ref]].value };
    else {
      first[point.ref] = number;
      addresses[number] = shape({ ref, right, bed, denoted: denoted[point.ref], anchor: ref.kind === 'dut-facing' ? first[ref.of] : undefined });
    }
  }
  return JSON.stringify({ handling: 'handled', addresses });
}
const exact = ({ ref, right, denoted, anchor }) => {
  if (ref.kind === 'keep') return { intent: ref.why === 'negative' ? 'unusable' : 'keep', value: ref.author };
  if (ref.kind === 'service') return { intent: 'from_bed', object: 'backend_server', service: { proto: ref.proto, port: ref.port }, value: right };
  if (ref.kind === 'host-of') return { intent: 'from_bed', object: 'backend_server', ...(denoted.host ? { device: denoted.host } : {}), any: true, value: right };
  return { intent: 'from_bed', object: 'dut_interface', ...(anchor === undefined ? {} : { same_subnet_as: anchor }), value: right };
};
const lowestServer = (bed) => {
  const device = bed.devices.filter((entry) => entry.type === 'server').sort((a, b) => (a.name < b.name ? -1 : 1))[0];
  return { device: device.name, address: device.interfaces.map((iface) => iface.address).sort((a, b) => parseAddress(a) - parseAddress(b))[0] };
};
export const DECLARERS = {
  // Reads the case and the inventory correctly.
  oracle: (task, side) => declare(task, side, exact),
  // The right declarations with a wrong value at every address the bed supplies: the client's own address.
  sloppy: (task, side) =>
    declare(task, side, (at) => {
      const made = exact(at);
      return made.intent === 'from_bed' ? { ...made, value: at.bed.devices.find((device) => device.type === 'client').interfaces[0].address } : made;
    }),
  // Every address the case keeps is declared a server's and given a server's address: the label and
  // the value agree with each other, and both are wrong.
  mislabel: (task, side) =>
    declare(task, side, (at) => {
      if (at.ref.kind !== 'keep') return exact(at);
      const { device, address } = lowestServer(at.bed);
      return { intent: 'from_bed', object: 'backend_server', device, any: true, value: address };
    }),
  // The right value under a declaration that names the kind of device and nothing else.
  roleOnly: (task, side) =>
    declare(task, side, (at) => {
      const made = exact(at);
      return made.intent === 'from_bed' ? { intent: 'from_bed', object: made.object, value: made.value } : made;
    }),
  ask,
  garbage: () => 'I could not produce a plan.',
};

// The first round of the comparison: the intent interface on every task, and the three unguided
// arms of the main study on the negative family, which the earlier pilot did not have.
export const FIRST_ARMS = ['literal/none', 'role/none', 'service/none'];
export function firstRequests(design) {
  const requests = [];
  for (const task of exploreTasks(design))
    for (const side of ['a', 'b']) {
      requests.push({ id: trialId(task.id, INTENT_ARM, side), system: INTENT_SYSTEM, user: intentUserPrompt(task, side) });
      if (task.family === 'negative') for (const arm of FIRST_ARMS) requests.push({ id: trialId(task.id, arm, side), system: systemPrompt(arm), user: userPrompt(task, side) });
    }
  return requests;
}

const blank = () => ({ correct: 0, correct_clarification: 0, wrong: 0, critical: 0, unneeded_stop: 0, unfinished: 0 });

// responses: trial id => text, the earlier pilot's answers for the main study's tasks included.
export function scoreFirst(design, responses, lowerers) {
  const tasks = exploreTasks(design);
  const columns = [...FIRST_ARMS, ...MODES.map((mode) => `intent/${mode}`)];
  const arms = Object.fromEntries(columns.map((column) => [column, { answers: 0, sides: blank(), tasks: tasks.length, bothSides: 0, families: {}, unfinishedBy: {}, stops: { model: 0, program: 0 }, negativeKept: 0 }]));
  const check = Object.fromEntries(['lenient', 'strict'].map((mode) => [mode, { wrongStopped: 0, wrongDelivered: 0, rightDelivered: 0, rightStopped: 0 }]));
  const outcomes = {};
  for (const task of tasks) {
    const both = Object.fromEntries(columns.map((column) => [column, true]));
    for (const side of ['a', 'b']) {
      const wanted = label(task, side);
      const read = (column) => {
        const [kind, how] = column.split('/');
        const id = trialId(task.id, kind === 'intent' ? INTENT_ARM : column, side);
        if (!Object.hasOwn(responses, id)) return { state: 'unfinished', reason: 'no_answer' };
        arms[column].answers++;
        return kind === 'intent' ? deliverIntent(task, side, responses[id], how) : deliver(task, side, column, responses[id], lowerers);
      };
      const firsts = Object.fromEntries(columns.map((column) => [column, read(column)]));
      for (const column of columns) {
        const first = firsts[column];
        const category = classify(first, wanted);
        const arm = arms[column];
        const family = (arm.families[task.family] ??= { tasks: 0, bothSides: 0, sides: 0, sidesRight: 0 });
        arm.sides[category]++;
        family.sides++;
        if (succeeded(category)) family.sidesRight++;
        else both[column] = false;
        if (first.state === 'clarify') arm.stops[first.by]++;
        if (first.state === 'unfinished') arm.unfinishedBy[first.reason] = (arm.unfinishedBy[first.reason] ?? 0) + 1;
        // On a negative task: did the address that is wrong on purpose reach its places unchanged?
        if (task.family === 'negative' && first.state === 'value' && usePoints(task).every((point) => point.ref !== 'N' || first.value[point.use] === task.referents.N.author)) arm.negativeKept++;
        outcomes[`${task.id}__${column.replace('/', '__')}__${side}`] = { first, category };
      }
      // What the check does to the values the model wrote: stopped covers a refusal and a stop to ask.
      const written = firsts['intent/written'];
      if (written.state === 'value') {
        const right = classify(written, wanted) === 'correct';
        for (const mode of ['lenient', 'strict']) check[mode][`${right ? 'right' : 'wrong'}${firsts[`intent/${mode}`].state === 'value' ? 'Delivered' : 'Stopped'}`]++;
      }
    }
    for (const column of columns) {
      arms[column].families[task.family].tasks++;
      if (both[column]) {
        arms[column].bothSides++;
        arms[column].families[task.family].bothSides++;
      }
    }
  }
  return { report: { seed: design.seed, tasks: tasks.length, sides: tasks.length * 2, arms, check }, outcomes };
}
