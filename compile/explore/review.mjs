// An exploratory comparison, logged in the revision record of compile/prereg.md and not part of the
// confirmatory one: a delivered plan gets one more look, and the message that asks for it is one of
//   recheck  nothing but the request to read the answer again
//   tint     one warning of the same wording at every address the delivered plan carries
//   facts    at the same places, what a program knows about each address and each declaration
// The first plans are a model's own first answers and the answers of the stand-in policies of
// lib/policies.mjs, so that right plans and plans wrong in known ways both get reviewed. Only a
// plan that was delivered is reviewed: a stop or an unusable answer never reaches a checker.
import { classify, deliver, parseAnswer, succeeded } from '../lib/deliver.mjs';
import { POLICIES } from '../lib/policies.mjs';
import { HISTORICAL_RULES, systemPrompt, userPrompt } from '../lib/prompt.mjs';
import { lower, parseAddress, subnetOf } from '../lib/resolve.mjs';
import { trialId } from '../lib/stats.mjs';
import { authorLine, label, usePoints } from '../lib/tasks.mjs';
import { ADDRESS } from './intent.mjs';
import { exploreTasks } from './tasks.mjs';

export const KINDS = ['literal', 'role', 'service'];
export const SOURCES = ['own', 'oracle', 'copy', 'first', 'eager', 'wrongService'];
export const CONDITIONS = ['recheck', 'tint', 'facts'];

// This historical reference is retained for the published earlier pilot and stand-in tests.
// New review requests and scores use the same actual Hub evaluator supplied by the investigator.
export const reference = { main: (plan, bed) => lower(plan, bed, 'main'), candidate: (plan, bed) => lower(plan, bed, 'candidate') };

// own: trial id of the main study => the model's first answer.
export function firstPlans(design, own, lowerers = reference) {
  const plans = [];
  for (const task of exploreTasks(design))
    for (const side of ['a', 'b']) {
      const wanted = label(task, side);
      for (const kind of KINDS) {
        const arm = `${kind}/none`;
        const seen = new Map();
        for (const source of design.sources) {
          if (!SOURCES.includes(source)) throw new RangeError(`unknown source ${source}`);
          if (source === 'wrongService' && kind !== 'service') continue;
          const text = source === 'own' ? own[trialId(task.id, arm, side)] : POLICIES[source](task, side, kind);
          if (typeof text !== 'string') continue;
          const first = deliver(task, side, arm, text, lowerers);
          if (first.state !== 'value') continue;
          // Two policies that wrote the same plan are one plan to review.
          if (seen.has(text)) seen.get(text).also.push(source);
          else {
            const plan = { id: [task.id, kind, source, side].join('__'), task, side, kind, source, also: [], text, first, category: classify(first, wanted) };
            seen.set(text, plan);
            plans.push(plan);
          }
        }
      }
    }
  return plans;
}

// The lines as the answer wrote them and as they are delivered, with the address each declaration received.
function read(plan, lowerers) {
  const answer = parseAnswer(plan.text);
  const written = { steps: answer.steps.map((step) => step.args[0]), expects: (answer.expects ?? []).map((expect) => expect.text) };
  if (plan.kind === 'literal') return { written, delivered: written, bindings: {}, picks: {} };
  const bindings = answer.address_bindings ?? {};
  const ir = { address_bindings: bindings, steps: answer.steps.map(({ object, method, args }) => ({ object, method, args, keywords: {} })), expects: (answer.expects ?? []).map(({ after, text }) => ({ after, text })) };
  const lowered = (lowerers.current ?? lowerers[HISTORICAL_RULES[plan.kind]])(ir, plan.task.sides[plan.side]);
  if (!lowered.ok) throw new RangeError('The observed plan could not be lowered for review.');
  return { written, delivered: { steps: lowered.steps, expects: lowered.expects }, bindings, picks: lowered.picks };
}

const lines = (set) => [...set.steps.map((line, index) => [`/steps/${index}/args/0`, line]), ...set.expects.map((line, index) => [`/expects/${index}/text`, line])];
const places = (set) => lines(set).flatMap(([pointer, line]) => [...line.matchAll(ADDRESS)].map((match) => ({ pointer, token: match[0] })));
const interfaces = (bed) => bed.devices.flatMap((device) => device.interfaces.map((iface) => ({ device, address: iface.address, subnet: subnetOf(iface.address, iface.prefix), prefix: iface.prefix })));
const registered = (bed, entry) => bed.services.filter((service) => service.host === entry.device.name && service.ip === entry.address).map((service) => `${service.proto}/${service.port}`);

// What a program can say about one address from the inventory alone.
function describe(address, bed) {
  if (parseAddress(address) === null) return 'It is not a valid IPv4 address.';
  const entry = interfaces(bed).find((candidate) => candidate.address === address);
  if (entry) {
    const services = registered(bed, entry);
    return `It is an address of this test bed: an interface of ${entry.device.type} ${entry.device.name}; ${services.length ? `registered there: ${services.join(', ')}` : 'no service is registered there'}.`;
  }
  return interfaces(bed).some((candidate) => subnetOf(address, candidate.prefix) === candidate.subnet) ? 'It lies in a subnet of this test bed, and no device has it.' : 'It is not an address of this test bed.';
}

const accepts = (role, type) => (role === 'dut_interface' ? type === 'load-balancer' : role === 'backend_server' ? type === 'server' : type !== 'load-balancer' && type !== 'console');
// The interface addresses a declaration fits, in the order the inventory lists them.
function fitting(spec, picks, bed, rules) {
  const excluded = new Set(spec.exclude_seats ?? []);
  const subnet = spec.same_subnet_as ? interfaces(bed).find((entry) => entry.address === picks[spec.same_subnet_as])?.subnet : undefined;
  return interfaces(bed).filter(
    (entry) =>
      accepts(spec.role, entry.device.type) &&
      (!spec.device || entry.device.name === spec.device) &&
      !excluded.has(entry.device.name) &&
      (!spec.same_subnet_as || entry.subnet === subnet) &&
      (rules !== 'candidate' || !spec.service || bed.services.some((service) => service.host === entry.device.name && service.ip === entry.address && service.proto === spec.service.proto && service.port === spec.service.port)),
  );
}

const CLOSING = 'Read your answer once more against the case and the inventory. If it is right as it stands, give the same JSON object again. If something has to change, give the corrected JSON object. Either way answer with a single JSON object and no other text.';

export function feedback(condition, plan, lowerers = reference) {
  if (!CONDITIONS.includes(condition)) throw new RangeError(`unknown condition ${condition}`);
  if (condition === 'recheck') return CLOSING;
  const bed = plan.task.sides[plan.side];
  const { written, delivered, bindings, picks } = read(plan, lowerers);
  const lead = plan.kind === 'literal' ? 'A checker read your plan.' : 'A program resolved your declarations against the inventory and put the chosen address at each ${addr:<name>}. A checker then read the plan.';
  if (condition === 'tint') {
    const warnings = places(delivered).map(({ pointer, token }) => `warning: ${pointer}: ipv4 address "${token}" found, need to confirm test behavior`);
    return `${lead} It rejects nothing. It reports:\n\n${warnings.join('\n')}\n\n${CLOSING}`;
  }
  // A program that holds the case can lay each delivered line beside the author's line: the lines
  // differ only in their addresses, so the addresses pair off in order.
  const authored = [...plan.task.steps, ...plan.task.checks].map((line) => [...authorLine(plan.task, line.parts).matchAll(ADDRESS)].map((match) => match[0]));
  const notes = lines(delivered).flatMap(([pointer, line], index) => {
    const now = [...line.matchAll(ADDRESS)].map((match) => match[0]);
    const was = authored[index].length === now.length ? authored[index] : [];
    return now.map((token, at) => `note: ${pointer}: "${token}" ${was[at] === undefined ? 'stands here' : was[at] === token ? 'is what the author wrote here' : `stands where the author wrote "${was[at]}"`}. ${describe(token, bed)}`);
  });
  for (const name of Object.keys(bindings).sort()) {
    const spec = bindings[name];
    const at = lines(written).filter(([, line]) => line.includes(`\${addr:${name}}`)).map(([pointer]) => pointer);
    const put = at.length ? `The program put it at ${at.join(', ')}.` : 'No line uses it.';
    const said = [`role ${spec.role}`, ...(spec.device ? [`device ${spec.device}`] : []), ...(spec.service ? [`service ${spec.service.proto}/${spec.service.port}`] : []), ...(spec.same_subnet_as ? [`same subnet as ${spec.same_subnet_as}`] : [])].join(', ');
    if (lowerers.current) {
      const selected = picks[name];
      notes.push(`note: /address_bindings/${name}: ${said}. ${selected ? 'The returned plan used '+selected+'. '+describe(selected,bed)+' '+put : 'The returned plan has no observed substitution for this declaration.'}`);
      continue;
    }
    if (spec.role === 'custom') {
      notes.push(`note: /address_bindings/${name}: role custom takes the address as written, ${picks[name]}. ${put}`);
      continue;
    }
    const fit = fitting(spec, picks, bed, HISTORICAL_RULES[plan.kind]);
    const listed = fit.map((entry) => `${entry.address} on ${entry.device.name}`).join(', ');
    notes.push(
      fit.length === 1
        ? `note: /address_bindings/${name}: ${said} fits one address of this test bed, ${picks[name]}. ${put}`
        : `note: /address_bindings/${name}: ${said} fits ${fit.length} addresses of this test bed (${listed}). The program took the first by seat order, device name and address, ${picks[name]}. ${put}`,
    );
  }
  return `${lead} It rejects nothing. It reports what it knows about each address:\n\n${notes.join('\n')}\n\n${CLOSING}`;
}

export const reviewRequests = (design, own, lowerers = reference) =>
  firstPlans(design, own, lowerers).flatMap((plan) =>
    design.conditions.map((condition) => ({
      id: `${plan.id}__${condition}`,
      system: systemPrompt(`${plan.kind}/none`),
      messages: [
        { role: 'user', content: userPrompt(plan.task, plan.side) },
        { role: 'assistant', content: plan.text },
        { role: 'user', content: feedback(condition, plan, lowerers) },
      ],
    })),
  );

// Stand-ins for the reviewing model: one repeats the first answer, one gives the right answer.
export const REVISERS = {
  same: (plan) => plan.text,
  fix: (plan) => POLICIES.oracle(plan.task, plan.side, plan.kind),
};

const cell = () => ({ plans: 0, right: { plans: 0, kept: 0, toWrong: 0, toStop: 0, toUnfinished: 0 }, wrong: { plans: 0, fixed: 0, stillWrong: 0, toStop: 0, toUnfinished: 0 } });
const keptNegative = (plan, value) => usePoints(plan.task).every((point) => point.ref !== 'N' || value[point.use] === plan.task.referents.N.author);

// responses: request id => the second answer. A plan is right before or after when its delivery
// succeeds on its bed; on a side where the right first response is to stop, a delivered plan is
// wrong and a question fixes it.
export function scoreReview(design, own, responses, lowerers = reference) {
  const plans = firstPlans(design, own, lowerers);
  const known = new Set(plans.flatMap((plan) => design.conditions.map((condition) => `${plan.id}__${condition}`)));
  for (const id of Object.keys(responses)) if (!known.has(id)) throw new RangeError(`unplanned answer ${id}`);
  const conditions = Object.fromEntries(design.conditions.map((condition) => [condition, { answers: 0, groups: {}, negative: { keptBefore: 0, stillKept: 0, changedBefore: 0, restored: 0 } }]));
  const after = {};
  const outcomes = {};
  for (const plan of plans) {
    const wanted = label(plan.task, plan.side);
    const groups = ['all', `kind:${plan.kind}`, `source:${plan.source}`, `family:${plan.task.family === 'negative' ? 'negative' : 'main'}`, `first:${plan.source === 'own' ? 'own' : 'stand-in'}`];
    for (const condition of design.conditions) {
      const id = `${plan.id}__${condition}`;
      const answered = Object.hasOwn(responses, id);
      const second = answered ? deliver(plan.task, plan.side, `${plan.kind}/none`, responses[id], lowerers) : { state: 'unfinished', reason: 'no_answer' };
      const category = classify(second, wanted);
      const record = conditions[condition];
      if (answered) record.answers++;
      const was = succeeded(plan.category) ? 'right' : 'wrong';
      const now = succeeded(category) ? (was === 'right' ? 'kept' : 'fixed') : category === 'unneeded_stop' ? 'toStop' : category === 'unfinished' ? 'toUnfinished' : was === 'right' ? 'toWrong' : 'stillWrong';
      for (const group of groups) {
        const counts = (record.groups[group] ??= cell());
        counts.plans++;
        counts[was].plans++;
        counts[was][now]++;
      }
      if (plan.task.family === 'negative') {
        const before = keptNegative(plan, plan.first.value);
        const stays = second.state === 'value' && keptNegative(plan, second.value);
        if (before) record.negative.keptBefore++;
        else record.negative.changedBefore++;
        if (before && stays) record.negative.stillKept++;
        if (!before && stays) record.negative.restored++;
      }
      (after[plan.id] ??= {})[condition] = succeeded(category);
      outcomes[id] = { first: plan.category, second, category };
    }
  }
  // Paired over plans: how many end right under one message and not under the other.
  const pairs = {};
  for (let i = 0; i < design.conditions.length; i++)
    for (let j = i + 1; j < design.conditions.length; j++) {
      const [x, y] = [design.conditions[i], design.conditions[j]];
      const counts = { [`only_${x}`]: 0, [`only_${y}`]: 0, both: 0, neither: 0 };
      for (const plan of plans) counts[after[plan.id][x] && after[plan.id][y] ? 'both' : after[plan.id][x] ? `only_${x}` : after[plan.id][y] ? `only_${y}` : 'neither']++;
      pairs[`${x}/${y}`] = counts;
    }
  const firsts = { plans: plans.length, right: plans.filter((plan) => succeeded(plan.category)).length, bySource: {}, byKind: {} };
  for (const plan of plans) {
    firsts.bySource[plan.source] = (firsts.bySource[plan.source] ?? 0) + 1;
    firsts.byKind[plan.kind] = (firsts.byKind[plan.kind] ?? 0) + 1;
  }
  return { report: { seed: design.seed, firsts, requests: known.size, conditions, pairs }, outcomes };
}
