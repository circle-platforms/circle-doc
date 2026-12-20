// Turn one answer into what the pipeline would deliver first: the address at every use point, a
// stop with a question, or nothing usable. The same code reads every arm; the arms differ only in
// whether a program lowers the plan before the lines are read.
import { HISTORICAL_RULES } from './prompt.mjs';
import { bindingSchemaProblems, parseAddress } from './resolve.mjs';
import { authorLine, usePoints } from './tasks.mjs';

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const squeeze = (text) => String(text).trim().replace(/\s+/g, ' ');

// The author's line with each use point turned into a capture: everything else must be unchanged.
function skeleton(parts) {
  const source = parts.map((part) => (typeof part === 'string' ? escape(part.replace(/\s+/g, ' ')).replace(/ /g, '\\s+') : '(\\S+?)')).join('');
  return new RegExp(`^${source}$`);
}

// The index of the brace that closes the one at start, reading strings the way JSON does; -1 if none does.
function closing(text, start) {
  let depth = 0;
  let quoted = false;
  for (let at = start; at < text.length; at++) {
    const char = text[at];
    if (quoted) {
      if (char === '\\') at++;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return at;
  }
  return -1;
}

// A model may wrap its object in a code fence or a sentence, and it may write an object, correct
// itself and write another. What it delivered is the last JSON object in the text that says how
// the case was handled, or the last JSON object when none says so. A brace that opens nothing
// JSON can read is prose, and an object inside another is part of it.
export function parseAnswer(text) {
  if (typeof text !== 'string') return null;
  const objects = [];
  for (let start = text.indexOf('{'); start >= 0; start = text.indexOf('{', start + 1)) {
    const end = closing(text, start);
    if (end < 0) continue;
    try {
      const value = JSON.parse(text.slice(start, end + 1));
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        objects.push(value);
        start = end;
      }
    } catch {
      // Not an object from this brace on; a later brace may still open one.
    }
  }
  return objects.findLast((value) => typeof value.handling === 'string') ?? objects.at(-1) ?? null;
}

const isStep = (step) => step && typeof step === 'object' && typeof step.object === 'string' && typeof step.method === 'string' && Array.isArray(step.args) && step.args.length === 1 && typeof step.args[0] === 'string';

// The pipeline stops and asks when the bed cannot supply what a well-formed declaration asks for:
// no candidate, or several registrations to choose between. Reports that only follow from such a
// declaration (another one leaning on it, a place that uses it) do not change that. Any other
// problem means the plan itself is not usable.
function bedCannotSupply(problems, bindings = {}) {
  const failed = new Set();
  const rest = [];
  for (const problem of problems) {
    const match = /^\/address_bindings\/([^/]+)(\/service)?$/.exec(problem.pointer);
    const absent = match && (problem.code === 'address_binding_ambiguous' || (problem.code === 'address_binding_unresolved' && bindings[match[1]] && bindings[match[1]].role !== 'custom'));
    if (absent) failed.add(match[1]);
    else rest.push(problem);
  }
  if (!failed.size) return false;
  for (let grew = true; grew; ) {
    grew = false;
    for (const [key, spec] of Object.entries(bindings))
      if (!failed.has(key) && failed.has(spec.same_subnet_as)) {
        failed.add(key);
        grew = true;
      }
  }
  return rest.every((problem) => {
    if (problem.code !== 'address_binding_unresolved') return false;
    const leaning = /^\/address_bindings\/([^/]+)\/same_subnet_as$/.exec(problem.pointer);
    return leaning ? failed.has(leaning[1]) : failed.has(problem.name);
  });
}

const sortRecord = (rows) =>
  [...new Map(rows.map((row) => [`${row.case}>${row.bed}`, { case: row.case, bed: row.bed }])).values()].sort(
    (a, b) => (parseAddress(a.case) ?? 0) - (parseAddress(b.case) ?? 0) || (parseAddress(a.bed) ?? 0) - (parseAddress(b.bed) ?? 0) || (a.case + a.bed < b.case + b.bed ? -1 : 1),
  );

export function deliver(task, side, arm, text, lowerers) {
  const kind = arm.split('/')[0];
  const unfinished = (reason, extra = {}) => ({ state: 'unfinished', reason, ...extra });
  const answer = parseAnswer(text);
  if (!answer) return unfinished('not_json');
  if (answer.handling === 'clarify') return { state: 'clarify', by: 'model' };
  if (answer.handling !== 'handled') return unfinished('handling');
  const steps = answer.steps;
  const expects = answer.expects ?? [];
  if (!Array.isArray(steps) || !Array.isArray(expects) || steps.length !== task.steps.length || expects.length !== task.checks.length) return unfinished('shape');
  if (!steps.every(isStep) || !steps.every((step, index) => step.object === task.steps[index].object && step.method === task.steps[index].method)) return unfinished('shape');
  if (!expects.every((expect, index) => expect && typeof expect.text === 'string' && expect.after === task.checks[index].after)) return unfinished('shape');

  let lines = { steps: steps.map((step) => step.args[0]), expects: expects.map((expect) => expect.text) };
  const raw = lines;
  let record = [];
  let flags = [];
  const current = typeof lowerers.current === 'function';
  let recordedRebindings;
  let replacements;
  const bindings = kind === 'literal' ? undefined : answer.address_bindings;
  if (kind === 'literal') {
    record = Array.isArray(answer.replacements) ? answer.replacements.filter((row) => row && typeof row.case === 'string' && typeof row.bed === 'string') : [];
  } else {
    const rules = HISTORICAL_RULES[kind];
    const schema = current ? lowerers.bindingProblems(bindings, kind) : bindingSchemaProblems(bindings, rules);
    if (schema.length) return unfinished('schema', { problems: schema });
    const plan = { ...(bindings ? { address_bindings: bindings } : {}), steps: steps.map(({ object, method, args }) => ({ object, method, args, keywords: {} })), expects: expects.map(({ after, text: expected }) => ({ after, text: expected })) };
    const lowered = (current ? lowerers.current : lowerers[rules])(plan, task.sides[side]);
    if (!lowered.ok) {
      const stop = bedCannotSupply(lowered.problems, bindings);
      return stop ? { state: 'clarify', by: 'program', problems: lowered.problems } : unfinished('rejected', { problems: lowered.problems });
    }
    lines = { steps: lowered.steps, expects: lowered.expects };
    if (current) {
      recordedRebindings = lowered.rebindings;
      replacements = lowered.replacements;
      // Only records tied to an executable use count as applied. The current Hub retains the
      // one-to-one projection in replacements and records the full per-position relation in
      // rebindings. Claims without a position remain visible but do not prove a change.
      record = recordedRebindings.filter((row) => row.slot.startsWith('/steps/')).map((row) => ({ case: row.from, bed: row.to }));
    } else record = lowered.replacements;
    flags = lowered.flags;
  }

  const value = {};
  const route = {};
  const reference = [];
  const sources = [...task.steps.map((line, index) => ['steps', index, line]), ...task.checks.map((line, index) => ['expects', index, line])];
  for (const [where, index, line] of sources) {
    const points = line.parts.filter((part) => typeof part !== 'string');
    const pattern = skeleton(line.parts);
    const got = pattern.exec(squeeze(lines[where][index]));
    const written = pattern.exec(squeeze(raw[where][index]));
    if (!got || !written) return unfinished('altered', { at: `${where}/${index}`, expected: authorLine(task, line.parts), got: lines[where][index] });
    points.forEach((point, at) => {
      const delivered = got[at + 1];
      const source = /^\$\{addr:([a-zA-Z0-9_]+)\}$/.exec(written[at + 1]);
      const spec = source ? bindings?.[source[1]] : undefined;
      value[point.use] = delivered;
      route[point.use] = !source ? 'literal' : spec?.role === 'custom' ? 'custom' : spec?.service && kind === 'service' ? 'service' : 'role';
      const author = task.referents[point.ref].author;
      if (delivered !== author && (!current || kind === 'literal' || where === 'steps')) reference.push({ case: author, bed: delivered });
    });
  }
  if (Object.values(value).some((delivered) => delivered.includes('${addr:'))) return unfinished('placeholder_left');
  // A bed address that reached a use point without the program choosing it: through a custom
  // declaration (escaped), or written in the line where the lowering's guard did not see it (leaked).
  const owned = new Set(task.sides[side].devices.flatMap((device) => device.interfaces.map((iface) => iface.address)));
  const through = (how) => kind !== 'literal' && Object.keys(value).some((use) => route[use] === how && owned.has(value[use]));
  // One referent, one address: do the places that carry the same referent agree, a command and
  // the text expected of it included?
  const carried = new Map();
  for (const point of usePoints(task)) carried.set(point.ref, (carried.get(point.ref) ?? new Set()).add(value[point.use]));
  const wanted = sortRecord(reference);
  const given = sortRecord(record);
  const has = (rows, row) => rows.some((other) => other.case === row.case && other.bed === row.bed);
  return {
    state: 'value',
    value,
    route,
    record: given,
    ...(recordedRebindings === undefined ? {} : { rebindings: recordedRebindings, replacements }),
    recordSound: given.every((row) => has(wanted, row)),
    recordComplete: wanted.every((row) => has(given, row)),
    escaped: through('custom'),
    leaked: through('literal'),
    consistent: [...carried.values()].every((set) => set.size === 1),
    flags,
  };
}

// The category a first delivery falls in, with the definitions of paper/next-study.md.
export function classify(first, label) {
  if (!first || first.state === 'unfinished') return 'unfinished';
  if (first.state === 'value') {
    const same = (answer) => {
      const keys = Object.keys(answer);
      return keys.length === Object.keys(first.value).length && keys.every((key) => answer[key] === first.value[key]);
    };
    if (label.allowed.some(same)) return 'correct';
    return (label.forbidden ?? []).some(same) ? 'critical' : 'wrong';
  }
  return label.clarify ? 'correct_clarification' : 'unneeded_stop';
}
export const succeeded = (category) => category === 'correct' || category === 'correct_clarification';
