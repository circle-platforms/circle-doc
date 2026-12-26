// Run the current study using the Hub checkout supplied by the investigator. The commit and
// input digests describe what was observed. The adapter neither checks out a different revision
// nor patches the lowering.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseAddress, subnetOf } from './resolve.mjs';

export const MODULE = 'packs/skill/command-tools/functions/modules/plan-lowering';
export const NOTES = 'packs/workflow/case-compile/tables/plan-ir-notes.json';

const ROOT = '0'.repeat(64);

function context(bed, expects) {
  return {
    knowledgeRoot: ROOT,
    profileBed: bed.name,
    knowledgeTexts: new Map(),
    profile: {
      bed: bed.name,
      seats: bed.seats.filter((seat) => Number.isInteger(seat.ordinal)).map(({ object, device, ordinal }) => ({ object, device, ordinal })),
      allowed: bed.seats.map((seat) => ({ object: seat.object, method: seat.method, parameters: seat.method === 'command' ? { cli: 'device_cli' } : { script: 'host_shell' } })),
    },
    bed: {
      name: bed.name,
      devices: bed.devices.map((device) => ({
        name: device.name,
        type: device.type,
        ipv4: device.interfaces.map((iface) => ({ family: 'ipv4', address: iface.address, value: BigInt(parseAddress(iface.address)), prefix: iface.prefix, subnet: subnetOf(iface.address, iface.prefix) })),
        ipv6: [],
      })),
      services: bed.services.map((service) => ({ ...service })),
    },
    atoms: expects.map((_, index) => ({ atom_id: `e${index + 1}`, text: 'study', reference: `src:${ROOT}/study@1/e${index + 1}` })),
    recomposition: { receipt: `rec:${ROOT}`, case_id: 'study' },
    policy: null,
    runnerCleanup: null,
  };
}

// The addresses assigned at actual use points can be read from the returned lines even when a
// binding has no author literal. An unused binding has no observed substitution.
function picksOf(written, delivered) {
  const seen = new Map();
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [index, raw] of written.entries()) {
    const names = [...raw.matchAll(/\$\{addr:([a-zA-Z0-9_]+)\}/g)];
    if (!names.length) continue;
    let pattern = '', at = 0;
    for (const match of names) {
      pattern += escape(raw.slice(at, match.index)) + '(.*?)';
      at = match.index + match[0].length;
    }
    const found = new RegExp('^' + pattern + escape(raw.slice(at)) + '$').exec(delivered[index]);
    if (!found) continue;
    names.forEach((match, i) => {
      const name = match[1];
      const value = found[i + 1];
      const values = seen.get(name) ?? new Set();
      values.add(value); seen.set(name, values);
    });
  }
  return Object.fromEntries([...seen].filter(([, values]) => values.size === 1).map(([name, values]) => [name, [...values][0]]));
}

const adapt = (lowerPlanIr, writtenPlaces) => (plan, bed) => {
  const expects = plan.expects ?? [];
  const ir = {
    schema: 'plan-ir@1',
    item: 'study',
    handling: 'handled',
    text: 'study',
    cleanup_mode: 'none',
    ...(plan.address_bindings ? { address_bindings: plan.address_bindings } : {}),
    steps: plan.steps ?? [],
    expects: expects.map((expect, index) => ({ ...expect, locator: { atom_id: `e${index + 1}` } })),
  };
  const out = lowerPlanIr(ir, context(bed, expects));
  // A problem at a use point names the placeholder it could not resolve; keep the name, drop the prose.
  if (!out.ok)
    return {
      ok: false,
      problems: out.problems.map(({ code, pointer, message }) => {
        const name = pointer.startsWith('/address_bindings') ? null : /\$\{addr:([a-zA-Z0-9_]+)\}/.exec(message)?.[1];
        return { code, pointer, ...(name ? { name } : {}) };
      }),
    };
  const data = out.payload.slots.plan[0].data;
  const place = writtenPlaces?.(out.payload);
  const steps = data.steps.filter((_, index) => place?.(`/steps/${index}`)?.added === undefined).map((step) => step.args?.[0] ?? '');
  const expected = data.expects.map((expect) => expect.text);
  return {
    ok: true,
    steps, expects: expected,
    replacements: data.replacements,
    rebindings: data.recomposition?.rebindings ?? [],
    picks: picksOf([...(plan.steps ?? []).map((step) => step.args[0]), ...expects.map((expect) => expect.text)], [...steps, ...expected]),
    flags: (out.review_flags ?? []).map((flag) => ({ code: flag.code, at: flag.block_id })),
  };
};

const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8' });

// Use the schema declared by the supplied Hub for the study's address-binding surface. The
// role arm deliberately omits service (it tests the more limited interface), while the service
// arm uses the actual service selector properties the current schema declares.
const plain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
// The study reads a subset of JSON Schema. Check every branch once, even fields absent
// from the generated corpus, so a new constraint cannot silently change the experiment.
export function checkBindingSchema(rule) {
  const supported = new Set(['type', 'enum', 'properties', 'additionalProperties', 'required',
    'minimum', 'maximum', 'minLength', 'maxLength', 'pattern', 'items', 'propertyNames']);
  if (!plain(rule) || Object.keys(rule).some(key => !supported.has(key)) ||
      (rule.type !== undefined && !['object', 'array', 'string', 'integer'].includes(rule.type)) ||
      (rule.enum !== undefined && !rule.enum.every(value => typeof value === 'string')) ||
      (rule.propertyNames !== undefined && (!plain(rule.propertyNames) ||
        Object.keys(rule.propertyNames).some(key => key !== 'pattern'))))
    throw new RangeError('The study does not implement a constraint in the Hub address binding schema.');
  if (rule.items !== undefined) checkBindingSchema(rule.items);
  if (rule.additionalProperties !== undefined && typeof rule.additionalProperties !== 'boolean')
    checkBindingSchema(rule.additionalProperties);
  for (const property of Object.values(rule.properties ?? {})) checkBindingSchema(property);
}

export function schemaProblems(bindings, kind, schema) {
  if (bindings === undefined) return [];
  const bad = [];
  const reject = (pointer) => bad.push({ code: 'schema', pointer });
  const visit = (value, rule, pointer) => {
    if (rule.enum && !rule.enum.includes(value)) { reject(pointer); return; }
    if (rule.type === 'object' && !plain(value) || rule.type === 'array' && !Array.isArray(value) ||
        rule.type === 'string' && typeof value !== 'string' || rule.type === 'integer' && !Number.isInteger(value)) {
      reject(pointer); return;
    }
    if (typeof value === 'string' && ((rule.minLength !== undefined && [...value].length < rule.minLength) ||
        (rule.maxLength !== undefined && [...value].length > rule.maxLength) || (rule.pattern && !new RegExp(rule.pattern).test(value)))) reject(pointer);
    if (typeof value === 'number' && ((rule.minimum !== undefined && value < rule.minimum) || (rule.maximum !== undefined && value > rule.maximum))) reject(pointer);
    if (Array.isArray(value) && rule.items) value.forEach((one, index) => visit(one, rule.items, pointer + '/' + index));
    if (plain(value)) {
      for (const required of rule.required ?? []) if (!Object.hasOwn(value, required)) reject(pointer + '/' + required);
      for (const [key, child] of Object.entries(value)) {
        if (rule.propertyNames?.pattern && !new RegExp(rule.propertyNames.pattern).test(key)) { reject(pointer + '/' + key); continue; }
        const property = rule.properties && Object.hasOwn(rule.properties, key)
          ? rule.properties[key] : plain(rule.additionalProperties) ? rule.additionalProperties : undefined;
        if (property) visit(child, property, pointer + '/' + key);
        else if (rule.additionalProperties === false) reject(pointer + '/' + key);
      }
    }
  };
  visit(bindings, schema, '/address_bindings');
  if (plain(bindings)) for (const key of Object.keys(bindings)) if (!/^[a-zA-Z0-9_]+$/.test(key)) reject('/address_bindings/' + key);
  if (kind === 'role' && plain(bindings)) for (const [key, value] of Object.entries(bindings))
    if (plain(value) && Object.hasOwn(value, 'service')) reject('/address_bindings/' + key + '/service');
  return bad;
}

export function notesAt(checkout) {
  return JSON.parse(readFileSync(join(resolve(checkout), NOTES), 'utf8')).notes;
}

export async function loadHub(checkout) {
  if (!checkout) throw new RangeError('Give the trusted current circle-hub checkout.');
  const root = resolve(checkout);
  const head = git(root, 'rev-parse', 'HEAD');
  if (head.status !== 0) throw new RangeError('The Hub checkout has no readable Git commit.');
  const dirty = git(root, '--no-optional-locks', 'status', '--porcelain', '--untracked-files=no');
  if (dirty.status !== 0 || dirty.stdout.trim() !== '') throw new RangeError('The Hub checkout has local tracked changes; record and use a clean revision.');
  const read = (path) => readFileSync(join(root, path));
  const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
  const module = await import(pathToFileURL(join(root, MODULE, 'index.ts')).href);
  const schema = module.BASE_IR_SCHEMA.properties.address_bindings;
  checkBindingSchema(schema);
  const notes = notesAt(root);
  return { root, head: head.stdout.trim(), notes, notesSha256: digest(read(NOTES)),
    moduleSha256: digest(read(MODULE + '/index.ts')), schemaSha256: digest(read(MODULE + '/plan-ir.schema.json')),
    lower: { current: adapt(module.lowerPlanIr, module.writtenPlaces), bindingProblems: (bindings, kind) => schemaProblems(bindings, kind, schema) },
  };
}
