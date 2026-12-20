// Run only against a trusted, dependency-ready Circle Hub checkout. All values here are synthetic.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { renameObservation } from './rename-observation.mjs';

const root = process.argv[2];
if (!root) throw new Error('请指定已安装依赖的可信 Circle Hub 工作树。');
const load = (relative) =>
  import(pathToFileURL(resolve(root, 'packs/workflow/case-compile', relative)).href);
const { cellFixture, cellPlan, fixture, positiveBlocks, plan, assertion } =
  await load('testing/blocks.ts');
const { entry } = await load('testing/runtime.ts');
const { signTypedRuntime } = await load('testing/typed-fixtures.ts');
const { parseRuntimeContract } = await load('functions/runtime-contract.ts');
const { parseManifest } = await load('functions/manifest.ts');
const { parseProfile } = await load('functions/profile.ts');
const { generateWorkbook } = await load('functions/generate.ts');
const { readWorkbook } = await load('functions/workbook.ts');
const { coreModel } = await load('testing/workbook-model.ts');
const { readSlots } = await load('functions/slots.ts');
const { decodeG, encodeG } = await load(
  'functions/generated/skills/runner-workbook/workbook-writer/g-syntax.ts',
);
const base = cellFixture();
const rule = structuredClone(base.contractDoc);
const profileSource = structuredClone(base.profileDoc);
const source = 'src:' + 'e'.repeat(64) + '/json@1/p';
const field = (name, role, type, required = true) => ({ name, role, type, required });
const option = field('timeout', 'runner_option', 'integer', false);
const omitted = field('omitted', null, null, false);

for (const role of ['ssl_material', 'runner_option'])
  rule.roles[role] = { source: source + '/role/' + role };
rule.effects.material = {
  source: source + '/effect/material',
  roles: ['ssl_material'],
  budget: 24,
  allowed_literals: [],
  command_roles: [],
};
for (const key of ['command', 'host']) rule.effects[key].roles.push('runner_option');

const materials = ['key', 'certificate', 'root'];
for (const name of materials) {
  rule.types[name] = {
    declaration: { ...rule.types.text.declaration, name: 'demo-' + name, catalog_type: 'enum' },
    values: [name + '.sample', name + '-alt.sample'],
  };
}
rule.types.origin = { ...rule.types.text, pattern: '^[a-z]+$' };

function define(object, method, params, effect, dispatch = 'direct_method_call') {
  const signature = params.map(({ name, required }) => ({
    name,
    required,
    kind: 'positional_or_keyword',
    default: null,
  }));
  const typed = params.filter((p) => p.role);
  const fields = Object.fromEntries(typed.map(({ name, type, role }) => [name, { type, role }]));
  const spec = {
    ...entry(object, method, signature),
    dispatch,
    typed_authority: {
      source: source + '/method/' + method,
      parameters: fields,
      effects: [effect],
    },
  };
  const allowed = {
    object,
    method,
    reviewed: true,
    parameters: Object.fromEntries(typed.map((p) => [p.name, p.role])),
    unsupplied: params.filter((p) => !p.role).map((p) => p.name),
  };
  const found = rule.entries.findIndex((r) => r.e === object && r.f === method);
  if (found >= 0) {
    rule.entries[found] = spec;
    const i = profileSource.allowed.findIndex((r) => r.object === object && r.method === method);
    assert.ok(i >= 0);
    profileSource.allowed[i] = allowed;
  } else {
    rule.entries.push(spec);
    profileSource.allowed.push(allowed);
  }
}
define(
  'device0',
  'command',
  [field('line', 'device_cli', 'text'), field('prompt', 'runner_option', 'text', false), option],
  'command',
  'cmd_primitive',
);
define('client', 'shell', [field('line', 'host_shell', 'text'), omitted, option], 'host');
for (const kind of materials) {
  const params = [field('host', 'ssl_material', 'origin'), field('file', 'ssl_material', kind), omitted];
  if (kind !== 'root') params.push(field('index', 'ssl_material', 'integer', false));
  define('device0', 'load_' + kind, params, 'material');
}
for (const r of rule.entries) {
  if (r.f === 'table_cell') r.signature.parameters[0].kind = 'positional_or_keyword';
  if (r.dispatch === 'checkpoint_two_argument')
    for (const p of r.signature.parameters) {
      if (p.kind === 'positional_only') p.kind = 'positional_or_keyword';
    }
}
const rt = parseRuntimeContract(signTypedRuntime(rule));
assert.ok(rt.ok, JSON.stringify(rt.problems));
const inventory = parseManifest(base.inventory);
assert.ok(inventory.ok);
const bound = parseProfile(profileSource, rt.contract, inventory.beds);
assert.ok(bound.ok, JSON.stringify(bound.problems));
const scenario = { ...base, contract: rt.contract, profile: bound.profile };
const device = (args = ['demo show'], keywords = {}) => ({
  object: 'device0',
  method: 'command',
  args,
  keywords,
});
const observe = () => ({
  kind: 'OBSERVE_ASSERT',
  id: 'observe',
  call: device(),
  assertions: [assertion()],
});
const action = (call) => plan([{ kind: 'STEP', id: 'first', call }, observe()]);
const material = (kind) => ({
  object: 'device0',
  method: 'load_' + kind,
  args: ['demo', kind + '.sample'],
  keywords: kind === 'root' ? {} : { index: 2 },
});
const examples = {
  command: action(device(['demo show'], { timeout: 5 })),
  shell: action({
    object: 'client',
    method: 'shell',
    args: ['echo SYNTHETIC_READY'],
    keywords: { timeout: 2 },
  }),
  checkpoint: plan([observe()]),
  wait: plan([
    {
      kind: 'SLEEP',
      id: 'pause',
      call: { object: 'clock', method: 'pause', args: ['1'], keywords: {} },
    },
    observe(),
  ]),
  ...Object.fromEntries(materials.map((kind) => [kind, action(material(kind))])),
  cell: cellPlan(),
};
function evaluate(f, slots) {
  const input = {
    contract: f.contract,
    profile: f.profile,
    fields: f.fields,
    slots,
    plan_run: 'run_demo_probe',
    build: 'SYN-BUILD-A',
  };
  const parsed = readSlots(slots);
  if (!parsed.ok) return { stage: 'slots', reason: parsed.problems[0] };
  let bytes;
  try {
    bytes = generateWorkbook(input);
  } catch (error) {
    if (error.name !== 'GenerationError' && error.constructor.name !== 'GenerationError') throw error;
    return { stage: 'generate', reason: error.message };
  }
  const model = coreModel(bytes);
  const result = readWorkbook(model, input);
  if (!result.ok) return { stage: 'read', model, reason: result.problems[0] };
  return { stage: 'ok', model, rows: result.executions };
}

// This mode prints only invented examples and the generated cells from the trusted fixture.
function surfaces() {
  const samples = [
    ['plain', 'ok'],
    ['comma', 'A,B'],
    ['embeddedQuote', "'a'"],
    ['internalEquals', 'a=b'],
    ['unicode', '中文,样例'],
    ['singleQuote', "can't"],
    ['doubleQuote', 'foo"bar'],
    ['backslash', 'path\\'],
    ['mixedComma', 'a, "b"'],
    ['numeric', '003'],
    ['underscore', 'a_b'],
    ['empty', ''],
    ['space', 'a b'],
  ];
  const alphabet = ['a', '0', '中', ',', '=', "'", '"', '\\', ' '];
  const words = [];
  function enumerate(s) {
    if (s.length) words.push(s);
    if (s.length < 3) for (const c of alphabet) enumerate(s + c);
  }
  enumerate('');
  assert.equal(new Set(words).size, 819);
  function emit(value, positional, full) {
    const request = positional ? device(['demo show', value]) : device(['demo show'], { prompt: value });
    if (full) {
      const answer = evaluate(scenario, action(request));
      if (answer.stage !== 'ok') return { stage: answer.stage };
      const row = answer.rows[0];
      assert.deepEqual(row.args, request.args);
      assert.deepEqual({ ...row.keywords }, request.keywords);
      const cells = answer.model.sheets[0].rows.find((v) => v.number === row.row).cells;
      return { stage: 'ok', g: cells.find((v) => v.reference === 'G' + row.row).text };
    }
    try {
      const g = encodeG(request, { keywordNames: ['line', 'prompt', 'timeout'] });
      return { stage: 'ok', g };
    } catch (error) {
      if (error.constructor.name !== 'GSyntaxError') throw error;
      return { stage: 'format' };
    }
  }
  // Hypothetical positional spelling only. This bypasses the writer, never the reader.
  function quoteProbe(value, mark) {
    const g = 'demo show,' + mark + value + mark;
    try {
      const parsed = decodeG(g);
      if (
        parsed.args.length === 2 &&
        parsed.args[0] === 'demo show' &&
        parsed.args[1] === value &&
        Object.keys(parsed.keywords).length === 0
      ) {
        return { stage: 'ok', g };
      }
    } catch (error) {
      if (error.constructor.name !== 'GSyntaxError') throw error;
    }
    return { stage: 'read' };
  }
  // The complete, explicitly bounded spelling family in practice/limits.md.
  function formMask(value) {
    const forms = [value];
    for (const mark of ["'", '"'])
      for (const left of ['', ' '])
        for (const right of ['', ' ']) {
          forms.push(mark + left + value + right + mark);
        }
    for (const key of ['prompt=', 'prompt =', 'prompt= ', 'prompt = ']) forms.push(key + value);
    return forms.map((fragment) => {
      const g = 'demo show,' + fragment;
      try {
        const { args, keywords } = decodeG(g);
        if (args[0] !== 'demo show') return { stage: 'read' };
        const positional = args.length === 2 && args[1] === value && !Object.keys(keywords).length;
        const named =
          args.length === 1 && keywords.prompt === value && Object.keys(keywords).length === 1;
        if (positional || named) return { stage: 'ok', g };
      } catch (error) {
        if (error.constructor.name !== 'GSyntaxError') throw error;
      }
      return { stage: 'read' };
    });
  }
  const bundle = (value, full) => ({
    value,
    named: emit(value, false, full),
    positional: emit(value, true, full),
    ...(!full
      ? { forms: formMask(value), double: quoteProbe(value, '"'), single: quoteProbe(value, "'") }
      : {}),
  });
  return {
    workbook: samples.map(([label, v]) => ({ label, ...bundle(v, true) })),
    codec: words.map((v) => bundle(v, false)),
  };
}

if (process.argv[3] === '--surface') {
  console.log(JSON.stringify(surfaces()));
} else {
  await runComparisons();
}

async function runComparisons() {
  // A strict pair needs an accepted original and a rejected edit for the same input.
  const tally = { shapes: [], blockFamilies: [], unexpected: [] };
  function checkPair(name, input, target, alter) {
    const attempt = evaluate(input, target);
    const slotFamily = Object.hasOwn(examples, name) ? 'shapes' : 'blockFamilies';
    const metric = { name, original: attempt.stage, edit: 'unmeasured' };
    tally[slotFamily].push(metric);
    const recipe = {
      contract: input.contract,
      profile: input.profile,
      fields: input.fields,
      slots: target,
      plan_run: 'run_demo_probe',
      build: 'SYN-BUILD-A',
    };
    // A generation or slot refusal is itself observed. No artifact exists to alter in that case.
    // Keep the comparison incomplete and named in the report instead of inventing a negative check.
    if (!attempt.model) {
      metric.matched = false;
      tally.unexpected.push(name);
      return;
    }
    const model = attempt.model;
    const rows = model.sheets[0].rows;
    const locate = (row, field) => row.cells.find((c) => c.reference === field + row.number);
    const candidates = rows.filter((r) => locate(r, 'F')?.text && locate(r, 'E')?.text);
    const row = candidates.find((r) => locate(r, 'F').text === alter.method);
    assert.ok(row, name);
    const field = locate(row, alter.column);
    assert.ok(field, name);
    const previous = field.text;
    field.text = alter.edit(previous);
    assert.notEqual(previous, field.text);
    const modified = readWorkbook(model, recipe);
    metric.edit = modified.ok ? 'accepted' : 'rejected';
    metric.matched = metric.original === 'ok' && metric.edit === 'rejected';
    if (!metric.matched) tally.unexpected.push(name);
  }
  const changeCell = (method, column = 'G', edit = (x) => x + 'x') => ({ method, column, edit });
  const targets = {
    command: changeCell('command', 'G', (x) => x.replace('timeout=5', 'timeout=6')),
    shell: changeCell('shell', 'G', (x) => x.replace('timeout=2', 'timeout=3')),
    checkpoint: changeCell('abs_found'),
    wait: changeCell('pause', 'G', () => '2'),
    cell: changeCell('table_cell', 'I', () => 'absent'),
    ...Object.fromEntries(
      materials.map((k) => [
        k,
        changeCell('load_' + k, 'G', (s) => s.replace(k + '.sample', k + '-alt.sample')),
      ]),
    ),
  };
  for (const [name, slots] of Object.entries(examples)) checkPair(name, scenario, slots, targets[name]);
  const blockControls = positiveBlocks();
  for (const name of ['CONFIG', 'OBSERVE_ASSERT', 'OBSERVE_ONLY', 'CAPTURE', 'CAPTURE_COMPARE', 'EXPECT_FROM', 'SLEEP', 'STEP', 'RESTORE_FROM'])
    assert.ok(Object.hasOwn(blockControls, name), `Missing the ${name} block control`);
  for (const [name, slots] of Object.entries(blockControls)) {
    const edit =
      name === 'RESTORE_FROM'
        ? changeCell('restore_checked', 'G', (v) => v.replace('demo/set', 'demo/other'))
        : changeCell('command');
    checkPair(name, fixture(), slots, edit);
  }

  const badPlan = {
    command: (call) => {
      call.keywords.timeout = 0;
    },
    shell: (call) => {
      call.keywords.omitted = 'forbidden';
    },
    wait: (call) => {
      call.args[0] = '0';
    },
    cell: (_, p) => {
      p.blocks[1].from = 'missing';
    },
    checkpoint: (_, p) => {
      p.blocks[0].assertions[0].output = 'missing';
    },
    ...Object.fromEntries(
      materials.map((kind) => [
        kind,
        (call) => {
          call.args[1] = 'unknown.sample';
        },
      ]),
    ),
  };
  for (const family of tally.shapes) {
    const copy = structuredClone(examples[family.name]);
    badPlan[family.name](copy.blocks[0].call, copy);
    family.invalidPlan = evaluate(scenario, copy).stage;
    if (family.invalidPlan === 'ok') tally.unexpected.push('invalid-' + family.name);
  }

  const sameCell = decodeG('a,b', { literalAssertion: true });
  const ordinary = decodeG('a,b');
  assert.deepEqual(sameCell.args, ['a,b']);
  assert.deepEqual(ordinary.args, ['a', 'b']);
  assert.equal(encodeG(sameCell, { literalAssertion: true }), encodeG(ordinary));
  // Compare the observable arguments and the recorded mapping separately.
  const { lowerPlanIr } = await load('functions/generated/skills/command-tools/plan-lowering/index.ts');
  const proxyDevice = (id, address, value) => ({
    name: id,
    type: 'server',
    ipv6: [],
    ipv4: [{ family: 'ipv4', prefix: 24, subnet: '192.0.2.0/24', address, value }],
  });
  const devices = [
    proxyDevice('x', '192.0.2.31', 0xc000021fn),
    proxyDevice('y', '192.0.2.32', 0xc0000220n),
  ];
  const context = {
    profileBed: 'book',
    knowledgeRoot: '0'.repeat(64),
    knowledgeTexts: new Map(),
    // The plan receives a synthetic recomposition receipt. Observe the per-use evidence as well as the
    // compatibility replacement table, which cannot represent an author address with two targets.
    recomposition: { receipt: 'rec:' + 'c'.repeat(64), case_id: 'demo', expected_slots: [] },
    bed: {
      name: 'book',
      devices,
      services: devices.map((d) => ({ host: d.name, ip: d.ipv4[0].address, port: 80, proto: 'tcp' })),
    },
  };
  function compile(left, right, share) {
    const bind = (device, author_case_literal) => ({
      role: 'backend_server',
      family: 'ipv4',
      device,
      author_case_literal,
    });
    const ir = {
      schema: 'plan-ir@1',
      item: 'demo',
      handling: 'handled',
      text: 'two roles',
      address_bindings: {
        [left]: bind('x', '198.51.100.9'),
        [right]: bind('y', share ? '198.51.100.9' : '198.51.100.10'),
      },
      steps: [left, right].map((name) => ({
        object: 'reader',
        method: 'read',
        args: ['${addr:' + name + '}'],
        keywords: {},
      })),
      expects: [],
    };
    const result = lowerPlanIr(ir, context);
    if (!result.ok) {
      return { rejected: true, problems: result.problems.map(({ code, pointer }) => ({ code, pointer })) };
    }
    const data = result.payload.slots.plan[0].data;
    return {
      rejected: false,
      targets: data.steps.map((t) => t.args[0]),
      replacements: data.replacements,
      rebindings: data.recomposition?.rebindings ?? null,
    };
  }

  const split = [compile('early', 'late', true), compile('late', 'early', true)];
  const distinct = [compile('early', 'late', false), compile('late', 'early', false)];
  tally.rename = renameObservation(split, distinct);
  if (!tally.rename.matched) tally.unexpected.push('ambiguous_mapping');
  const seen = Object.values(examples).length;
  assert.equal(seen, 8);
  console.log(JSON.stringify(tally, null, 2));
  if (tally.unexpected.length) process.exitCode = 1;
}
