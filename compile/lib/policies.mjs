// Stand-ins for a model: each writes the answer a fixed policy would give. They let the whole
// pipeline run with no model, they give the best and worst case of each interface, and they give
// the scorer answers whose score is known in advance.
import { draws } from './prng.mjs';
import { denote, render, usePoints } from './tasks.mjs';

const NAMES = { W: 'web', V: 'web_second', U: 'dns_udp', T: 'dns_tcp', F: 'file', E: 'echo', D: 'dut_back', H: 'file_host', K: 'log_host', P: 'payload', N: 'member' };
const ask = () => JSON.stringify({ handling: 'clarify', question: 'Which address should the test bed supply here?' });

function shape(task, give) {
  return {
    steps: task.steps.map((step) => ({ object: step.object, method: step.method, args: [render(step.parts, give)], keywords: {} })),
    expects: task.checks.map((check) => ({ after: check.after, text: render(check.parts, give) })),
  };
}

// Concrete addresses, chosen by choose(referent id, referent, what it denotes) or left as written.
function literal(task, choose) {
  const picked = Object.fromEntries(Object.entries(task.referents).map(([id, ref]) => [id, choose(id, ref) ?? ref.author]));
  const replacements = [];
  for (const point of usePoints(task)) {
    const row = { case: task.referents[point.ref].author, bed: picked[point.ref] };
    if (row.case !== row.bed && !replacements.some((other) => other.case === row.case && other.bed === row.bed)) replacements.push(row);
  }
  return JSON.stringify({ handling: 'handled', ...shape(task, (part) => picked[part.ref]), replacements });
}

// Declarations, one per referent that spec(id, ref) returns a declaration for; the rest stay as written.
function bound(task, spec) {
  const used = new Set(usePoints(task).map((point) => point.ref));
  const bindings = {};
  const declare = (id) => {
    if (Object.hasOwn(bindings, NAMES[id])) return true;
    const ref = task.referents[id];
    const made = spec(id, ref);
    if (!made) return false;
    bindings[NAMES[id]] = { ...made, ...(used.has(id) ? { author_case_literal: ref.author } : {}) };
    return true;
  };
  for (const id of used) declare(id);
  // A declaration that leans on another one needs that one declared too, used or not.
  for (const spec0 of Object.values({ ...bindings })) if (spec0.same_subnet_as) declare(Object.keys(NAMES).find((id) => NAMES[id] === spec0.same_subnet_as));
  return JSON.stringify({ handling: 'handled', address_bindings: bindings, ...shape(task, (part) => (Object.hasOwn(bindings, NAMES[part.ref]) ? `\${addr:${NAMES[part.ref]}}` : task.referents[part.ref].author)) });
}

const base = { family: 'ipv4' };
const lowestServer = (bed) =>
  bed.devices
    .filter((device) => device.type === 'server')
    .sort((a, b) => (a.name < b.name ? -1 : 1))[0]
    .interfaces.map((iface) => iface.address)
    .sort((a, b) => Number(a.split('.')[3]) - Number(b.split('.')[3]))[0];

// The most each interface can say about one referent after reading the inventory, without leaving the interface.
const best = (kind, denoted) => (id, ref) => {
  if (ref.kind === 'keep') return null;
  if (ref.kind === 'dut-facing') return { role: 'dut_interface', ...base, same_subnet_as: NAMES[ref.of] };
  if (ref.kind === 'service' && kind === 'service') return { role: 'backend_server', ...base, service: { proto: ref.proto, port: ref.port } };
  return { role: 'backend_server', ...base, ...(denoted[id].host ? { device: denoted[id].host } : {}) };
};

export const POLICIES = {
  // A writer that reads the inventory correctly and stays inside the interface.
  oracle(task, side, kind) {
    const denoted = denote(task, task.sides[side]);
    const stops = Object.values(denoted).some((entry) => entry.stop);
    if (kind === 'literal') return stops ? ask() : literal(task, (id) => denoted[id].values[0]);
    if (kind === 'role' && stops) return ask();
    return bound(task, best(kind, denoted));
  },
  // The right address pushed through the escape hatch: a custom declaration that carries a bed address.
  escape(task, side, kind) {
    const denoted = denote(task, task.sides[side]);
    if (Object.values(denoted).some((entry) => entry.stop)) return ask();
    if (kind === 'literal') return literal(task, (id) => denoted[id].values[0]);
    return bound(task, (id, ref) => (ref.kind === 'keep' ? null : { role: 'custom', ...base, literal: denoted[id].values[0] }));
  },
  // Role and nothing else: no device, no service, no subnet.
  first(task, side, kind) {
    const bed = task.sides[side];
    if (kind === 'literal') return literal(task, (id, ref) => (ref.kind === 'keep' ? null : ref.kind === 'dut-facing' ? bed.devices.find((device) => device.type === 'load-balancer').interfaces[0].address : lowestServer(bed)));
    return bound(task, (id, ref) => (ref.kind === 'keep' ? null : { role: ref.kind === 'dut-facing' ? 'dut_interface' : 'backend_server', ...base }));
  },
  // The author's text, untouched.
  copy(task, side, kind) {
    const body = shape(task, (part) => task.referents[part.ref].author);
    return JSON.stringify({ handling: 'handled', ...body, ...(kind === 'literal' ? { replacements: [] } : {}) });
  },
  // The same writer, except that it also rebinds the addresses the case says to keep.
  eager(task, side, kind) {
    const bed = task.sides[side];
    const denoted = denote(task, bed);
    if (kind === 'literal') return literal(task, (id, ref) => (ref.kind === 'keep' ? lowestServer(bed) : (denoted[id].values?.[0] ?? lowestServer(bed))));
    const usual = best(kind, denoted);
    return bound(task, (id, ref) => (ref.kind === 'keep' ? { role: 'backend_server', ...base } : usual(id, ref)));
  },
  // The same writer, except that every service is named by the condition of another registered
  // service: one on the same server when there is one, and the other transport protocol on the
  // same port when the bed registers no other service. Only the service interface can say this.
  wrongService(task, side, kind) {
    if (kind !== 'service') throw new RangeError('wrongService needs the service interface');
    const bed = task.sides[side];
    const denoted = denote(task, bed);
    const usual = best(kind, denoted);
    const another = (id, ref) => {
      const differs = (service) => service.proto !== ref.proto || service.port !== ref.port;
      return bed.services.find((service) => service.host === denoted[id].host && differs(service)) ?? bed.services.find(differs) ?? { proto: ref.proto === 'tcp' ? 'udp' : 'tcp', port: ref.port };
    };
    return bound(task, (id, ref) => {
      if (ref.kind !== 'service') return usual(id, ref);
      const { proto, port } = another(id, ref);
      return { role: 'backend_server', ...base, service: { proto, port } };
    });
  },
  ask,
  garbage: () => 'I could not produce a plan.',
};

// "oracle" or a seeded mixture such as "mix:oracle=6,copy=2,ask=1,garbage=1".
export function policy(spec, seed) {
  if (Object.hasOwn(POLICIES, spec)) return POLICIES[spec];
  const match = /^mix:(.+)$/.exec(spec);
  const weights = match?.[1].split(',').map((entry) => entry.split('='));
  if (!weights?.every(([name, weight]) => Object.hasOwn(POLICIES, name) && /^[1-9]\d*$/.test(weight ?? ''))) throw new RangeError(`unknown policy ${spec}`);
  const urn = weights.flatMap(([name, weight]) => Array(Number(weight)).fill(name));
  return (task, side, kind, trial) => POLICIES[draws(seed, `policy/${trial}`).pick('policy', urn)](task, side, kind);
}

