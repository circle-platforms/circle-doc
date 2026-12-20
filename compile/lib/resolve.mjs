// A small executable statement of how a plan's addresses are resolved, for IPv4 and for the part of
// a plan this study uses: address_bindings, steps and expects. Two rule sets:
//   main       what circle-hub's plan lowering does at the pinned revision (see ../laws.json)
//   candidate  the same with ../hub-candidate.patch applied
// laws.mjs runs both against the real modules on generated plans and requires the same answers, so
// this file is a checked reading of that code, not a second implementation to trust on its own.

const quad = (text) => {
  const parts = String(text).split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part) || (part.length > 1 && part.startsWith('0')) || Number(part) > 255) return null;
    value = value * 256 + Number(part);
  }
  return value;
};
export const parseAddress = quad;
export const formatAddress = (value) => [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join('.');
export const subnetOf = (address, prefix) => {
  const value = quad(address);
  const size = 2 ** (32 - prefix);
  return `${formatAddress(Math.floor(value / size) * size)}/${prefix}`;
};

// The tokens the lowering treats as possible addresses. The pattern is the Hub's own; note that it
// does not see an IPv4 address that is directly followed by a colon, a dot or a hex digit.
const TOKEN = /(?<![0-9a-fA-F:.])((?:\d{1,3}\.){3}\d{1,3}|[0-9a-fA-F:]*:[0-9a-fA-F:.]*)(?![0-9a-fA-F:.])/g;
const PLACEHOLDER = /\$\{addr:([a-zA-Z0-9_]+)\}/g;
const BINDING_FIELDS = ['role', 'family', 'device', 'same_subnet_as', 'exclude_seats', 'literal', 'author_case_literal'];
const ROLES = ['dut_interface', 'backend_server', 'client_host', 'leased_ip', 'custom'];

const roleAccepts = (role, type) =>
  role === 'dut_interface' ? type === 'load-balancer' : role === 'backend_server' ? type === 'server' : type !== 'load-balancer' && type !== 'console';

// What the plan schema accepts for address_bindings under each rule set. The lowering itself does
// not validate the schema; the pipeline does before it lowers, and so does the study.
export function bindingSchemaProblems(bindings, rules) {
  const problems = [];
  if (bindings === undefined) return problems;
  if (typeof bindings !== 'object' || bindings === null || Array.isArray(bindings)) return [{ code: 'schema', pointer: '/address_bindings' }];
  const fields = rules === 'candidate' ? [...BINDING_FIELDS, 'service'] : BINDING_FIELDS;
  for (const [key, spec] of Object.entries(bindings)) {
    const at = `/address_bindings/${key}`;
    const bad = (field) => problems.push({ code: 'schema', pointer: field ? `${at}/${field}` : at });
    if (!/^[a-zA-Z0-9_]+$/.test(key) || typeof spec !== 'object' || spec === null || Array.isArray(spec)) {
      bad();
      continue;
    }
    for (const field of Object.keys(spec)) if (!fields.includes(field)) bad(field);
    if (!ROLES.includes(spec.role)) bad('role');
    if (spec.family !== 'ipv4' && spec.family !== 'ipv6') bad('family');
    for (const field of ['device', 'same_subnet_as', 'literal', 'author_case_literal'])
      if (spec[field] !== undefined && (typeof spec[field] !== 'string' || !spec[field])) bad(field);
    if (spec.exclude_seats !== undefined && !(Array.isArray(spec.exclude_seats) && spec.exclude_seats.every((s) => typeof s === 'string' && s))) bad('exclude_seats');
    if (spec.service !== undefined && fields.includes('service')) {
      const s = spec.service;
      const ok = s && typeof s === 'object' && Object.keys(s).every((k) => k === 'proto' || k === 'port') && (s.proto === 'tcp' || s.proto === 'udp') && Number.isInteger(s.port) && s.port >= 1 && s.port <= 65535;
      if (!ok) bad('service');
    }
  }
  return problems;
}

function bedAddresses(bed) {
  const set = new Set();
  for (const device of bed.devices) for (const iface of device.interfaces) set.add(quad(iface.address));
  for (const service of bed.services) if (quad(service.ip) !== null) set.add(quad(service.ip));
  return set;
}

function guard(plan, bed) {
  const problems = [];
  const known = bedAddresses(bed);
  const scan = (node, pointer, check) => {
    if (typeof node === 'string') {
      if (check) for (const [, token] of node.matchAll(TOKEN)) if (known.has(quad(token))) problems.push({ code: 'forbidden_bed_literal', pointer });
      return;
    }
    if (Array.isArray(node)) return node.forEach((value, index) => scan(value, `${pointer}/${index}`, check));
    if (typeof node !== 'object' || node === null) return;
    for (const [key, value] of Object.entries(node)) {
      if (key === 'author_case_literal') continue;
      scan(value, `${pointer}/${key}`, check && !(pointer.startsWith('/address_bindings') && key === 'literal' && node.role === 'custom'));
    }
  };
  for (const key of ['address_bindings', 'steps', 'expects']) if (plan[key] !== undefined) scan(plan[key], `/${key}`, true);
  return problems;
}

function byRole(spec, subnet, bed) {
  if (spec.role === 'custom') return spec.literal && quad(spec.literal) !== null && spec.family === 'ipv4' ? { ip: spec.literal, subnet: null } : null;
  if (spec.role === 'leased_ip' || spec.family !== 'ipv4') return null;
  const excluded = new Set(spec.exclude_seats ?? []);
  const ordinal = new Map((bed.seats ?? []).map((seat) => [seat.device, seat.ordinal]));
  const candidates = [];
  for (const device of bed.devices) {
    if ((spec.device && device.name !== spec.device) || excluded.has(device.name) || !roleAccepts(spec.role, device.type)) continue;
    for (const iface of device.interfaces) {
      const own = subnetOf(iface.address, iface.prefix);
      if (!subnet || own === subnet) candidates.push({ ordinal: ordinal.get(device.name) ?? 9999, device: device.name, value: quad(iface.address), ip: iface.address, subnet: own });
    }
  }
  // A registered service of a server is a candidate too, whatever its subnet, and it carries the
  // requested subnet forward instead of its own.
  if (spec.role === 'backend_server')
    for (const service of bed.services) {
      if ((spec.device && service.host !== spec.device) || excluded.has(service.host)) continue;
      const host = bed.devices.find((device) => device.name === service.host);
      if ((host && host.type !== 'server') || quad(service.ip) === null) continue;
      candidates.push({ ordinal: 9999, device: service.host, value: quad(service.ip), ip: service.ip, subnet });
    }
  candidates.sort((a, b) => a.ordinal - b.ordinal || (a.device < b.device ? -1 : a.device > b.device ? 1 : 0) || a.value - b.value);
  return candidates[0] ? { ip: candidates[0].ip, subnet: candidates[0].subnet } : null;
}

function byService(spec, subnet, bed) {
  const excluded = new Set(spec.exclude_seats ?? []);
  const found = new Map();
  for (const service of bed.services) {
    if (service.proto !== spec.service.proto || service.port !== spec.service.port || (spec.device && service.host !== spec.device) || excluded.has(service.host)) continue;
    const device = bed.devices.find((d) => d.name === service.host);
    const value = quad(service.ip);
    if (!device || value === null || spec.family !== 'ipv4' || !roleAccepts(spec.role, device.type)) continue;
    const iface = device.interfaces.find((i) => quad(i.address) === value);
    if (iface && (!subnet || subnetOf(iface.address, iface.prefix) === subnet)) found.set(value, { ip: iface.address, subnet: subnetOf(iface.address, iface.prefix) });
  }
  return found.size === 1 ? [...found.values()][0] : found.size === 0 ? 'absent' : 'ambiguous';
}

function resolveBindings(bindings, bed, rules) {
  const resolved = new Map();
  const problems = [];
  const declaredRecord = [];
  const remaining = new Set(Object.keys(bindings).sort());
  while (remaining.size) {
    let progressed = false;
    for (const key of [...remaining]) {
      const spec = bindings[key];
      if (spec.same_subnet_as && remaining.has(spec.same_subnet_as)) continue;
      if (spec.same_subnet_as && !resolved.has(spec.same_subnet_as)) {
        // main reports the leaning declaration as well; candidate reports only a name nobody declared.
        if (rules === 'main' || !Object.hasOwn(bindings, spec.same_subnet_as)) problems.push({ code: 'address_binding_unresolved', pointer: `/address_bindings/${key}/same_subnet_as` });
      } else {
        const subnet = spec.same_subnet_as ? resolved.get(spec.same_subnet_as).subnet : null;
        const withService = rules === 'candidate' && spec.service;
        const pick = !withService ? byRole(spec, subnet, bed) : spec.role === 'leased_ip' || spec.role === 'custom' ? 'invalid' : byService(spec, subnet, bed);
        if (pick === 'invalid') problems.push({ code: 'address_binding_invalid', pointer: `/address_bindings/${key}/service` });
        else if (pick === 'absent') problems.push({ code: 'address_binding_unresolved', pointer: `/address_bindings/${key}/service` });
        else if (pick === 'ambiguous') problems.push({ code: 'address_binding_ambiguous', pointer: `/address_bindings/${key}/service` });
        else if (!pick) problems.push({ code: 'address_binding_unresolved', pointer: `/address_bindings/${key}` });
        else {
          resolved.set(key, pick);
          // main: the record is written here, from the declarations, first declaration per author address.
          if (spec.author_case_literal && quad(spec.author_case_literal) !== null && !declaredRecord.some((row) => row.case === spec.author_case_literal))
            declaredRecord.push({ case: spec.author_case_literal, bed: pick.ip });
        }
      }
      remaining.delete(key);
      progressed = true;
    }
    if (!progressed) {
      for (const key of remaining) problems.push({ code: 'address_binding_unresolved', pointer: `/address_bindings/${key}` });
      break;
    }
  }
  return { resolved, problems, declaredRecord };
}

// candidate: the record is read off the use points that were substituted.
function usedRecord(bindings, resolved, uses) {
  const rows = new Map();
  const flags = [];
  for (const key of Object.keys(bindings).sort()) {
    const spec = bindings[key];
    const pick = resolved.get(key);
    const at = uses.get(key) ?? [];
    if (!spec.author_case_literal || !pick) continue;
    const from = quad(spec.author_case_literal);
    const to = quad(pick.ip);
    if (from === null || to === null || from === to) continue;
    if (!at.length) {
      flags.push({ code: 'address_binding_unused', at: `/address_bindings/${key}` });
      continue;
    }
    const id = `${from}>${to}`;
    const row = rows.get(id) ?? { case: spec.author_case_literal, bed: pick.ip, from, to, at: [] };
    row.at.push(...at);
    rows.set(id, row);
  }
  const sorted = [...rows.values()].sort((a, b) => a.from - b.from || a.to - b.to);
  for (const row of sorted) {
    const same = sorted.filter((other) => other.from === row.from);
    if (same.length > 1 && same[0] === row) flags.push({ code: 'replacement_one_to_many', at: [...row.at].sort()[0] });
  }
  return { replacements: sorted.map((row) => ({ case: row.case, bed: row.bed })), flags };
}

export function lower(plan, bed, rules) {
  if (rules !== 'main' && rules !== 'candidate') throw new RangeError(`unknown rule set ${rules}`);
  const guarded = guard(plan, bed);
  if (guarded.length) return { ok: false, problems: guarded };
  const bindings = plan.address_bindings ?? {};
  const { resolved, problems, declaredRecord } = resolveBindings(bindings, bed, rules);
  const uses = new Map();
  const substitute = (value, pointer) => {
    if (typeof value === 'string')
      return value.replace(PLACEHOLDER, (whole, key) => {
        const pick = resolved.get(key);
        if (pick) uses.set(key, [...(uses.get(key) ?? []), pointer]);
        // main reports every unresolved name at the use point; candidate reports a declared one once, at its declaration.
        else if (rules === 'main' || !Object.hasOwn(bindings, key)) problems.push({ code: 'address_binding_unresolved', pointer, name: key });
        return pick?.ip ?? whole;
      });
    if (Array.isArray(value)) return value.map((item, index) => substitute(item, `${pointer}/${index}`));
    if (typeof value === 'object' && value !== null) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, substitute(v, `${pointer}/${k}`)]));
    return value;
  };
  const steps = substitute(plan.steps ?? [], '/steps');
  const expects = substitute(plan.expects ?? [], '/expects');
  if (problems.length) return { ok: false, problems };
  const record = rules === 'candidate' ? usedRecord(bindings, resolved, uses) : { replacements: declaredRecord, flags: [] };
  return {
    ok: true,
    steps: steps.map((step) => step.args?.[0] ?? ''),
    expects: expects.map((expect) => expect.text ?? ''),
    replacements: record.replacements,
    flags: record.flags,
    picks: Object.fromEntries([...resolved].map(([key, pick]) => [key, pick.ip])),
  };
}
