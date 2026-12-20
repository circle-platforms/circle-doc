// Lower a study plan with circle-hub's own plan lowering: the module as it stands in a checkout
// (main), and a copy of it with hub-candidate.patch applied (candidate). The checkout is only read;
// the patched copy lives in a temporary directory. Both return the shape lib/resolve.mjs returns.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseAddress, subnetOf } from './resolve.mjs';

export const PINNED = '39fff84182ae42ecde127e58c60f24b2a6660d84';
export const MODULE = 'packs/skill/command-tools/functions/modules/plan-lowering';
export const NOTES = 'packs/workflow/case-compile/tables/plan-ir-notes.json';
// The field notes of lib/prompt.mjs are copied from this later revision (circle-hub 0.5.35), where they are in
// English, and not from PINNED. The plan-lowering module changed after PINNED: circle-hub now has a service-qualified
// lowering of its own, so hub-candidate.patch no longer applies to it. The observations and the patch stay on PINNED;
// only the notes the model reads are taken from here.
export const NOTES_REVISION = '6a42dc6cbf928f6f3426d2614b1856808f8af7a9';
export const PATCH = fileURLToPath(new URL('../hub-candidate.patch', import.meta.url));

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
    policy: null,
    runnerCleanup: null,
  };
}

const adapt = (lowerPlanIr) => (plan, bed) => {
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
  return {
    ok: true,
    steps: data.steps.map((step) => step.args?.[0] ?? ''),
    expects: data.expects.map((expect) => expect.text),
    replacements: data.replacements,
    flags: out.review_flags.map((flag) => ({ code: flag.code, at: flag.block_id })),
  };
};

const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8' });

// The field notes at NOTES_REVISION, read from the objects of a checkout, which need not have that commit checked out.
// null when the checkout does not hold the commit.
export function notesAt(checkout) {
  const shown = git(resolve(checkout), 'show', `${NOTES_REVISION}:${NOTES}`);
  return shown.status === 0 ? JSON.parse(shown.stdout).notes : null;
}

export async function loadHub(checkout) {
  const root = resolve(checkout);
  const head = git(root, 'rev-parse', 'HEAD').stdout.trim();
  const dirty = git(root, 'status', '--porcelain', '--', MODULE).stdout.trim() !== '';
  const main = await import(pathToFileURL(join(root, MODULE, 'index.ts')).href);
  const work = mkdtempSync(join(tmpdir(), 'circle-doc-candidate-'));
  mkdirSync(join(work, MODULE), { recursive: true });
  for (const file of ['index.ts', 'index.test.ts', 'plan-ir.schema.json']) cpSync(join(root, MODULE, file), join(work, MODULE, file));
  const applied = git(work, 'apply', '-p1', PATCH);
  if (applied.status !== 0) throw new Error(`hub-candidate.patch does not apply to ${head}:\n${applied.stderr}`);
  const candidate = await import(pathToFileURL(join(work, MODULE, 'index.ts')).href);
  return { root, head, pinned: head === PINNED && !dirty, candidateDirectory: join(work, MODULE), lower: { main: adapt(main.lowerPlanIr), candidate: adapt(candidate.lowerPlanIr) } };
}
