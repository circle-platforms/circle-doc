// What the model is asked in each arm. The arms differ in one section, how addresses are written,
// and in whether the parameter-binding skill is appended. Everything else is the same text.
import { readFileSync } from 'node:fs';
import { caseText, inventory } from './tasks.mjs';

export const INTERFACES = ['literal', 'role', 'service'];
export const GUIDANCE = ['none', 'skill'];
export const ARMS = ['literal/none', 'role/none', 'role/skill', 'service/none', 'service/skill'];
// Which rule set lowers a plan of each interface; literal plans are not lowered.
export const RULES = { role: 'main', service: 'candidate' };

// The compiler's own field notes for address_bindings, copied from circle-hub
// packs/workflow/case-compile/tables/plan-ir-notes.json at the revision lib/hub.mjs pins.
// laws.mjs compares this copy with that file.
export const HUB_NOTES = {
  address_bindings: '计划里用到的每个测试环境地址在这里起一个名字（键，只用字母、数字和下划线），命令、断言和期望里写 ${addr:<名字>}，程序下沉时换成选出的地址；测试环境清单里的地址不直接写进计划',
  'address_bindings.*.role': '从哪里选地址。dut_interface：清单里类型为 load-balancer 的设备的接口地址；backend_server：类型为 server 的设备的接口地址，或清单里登记在这类设备上的服务地址；client_host：类型既不是 load-balancer 也不是 console 的设备的接口地址；leased_ip：本次预订占着的这套测试环境的地址里最小的一个；custom：不选，直接用 literal 写的地址。前三种有多个候选时，按运行环境配置里席位的顺序、设备名、地址从小到大取第一个',
  'address_bindings.*.family': '地址族',
  'address_bindings.*.device': '只从清单里这个名字的设备选',
  'address_bindings.*.same_subnet_as': '另一个地址的名字：选与它同一网段的地址',
  'address_bindings.*.exclude_seats': '不从清单里这些名字的设备选',
  'address_bindings.*.literal': 'role 为 custom 时写：地址原值（只有这里可以写不在测试环境清单里的地址）',
  'address_bindings.*.author_case_literal': '这个名字替换的是原始用例里的哪个地址（作者写的原值）；写了它，程序登记一条把作者地址换成选出的地址的替换',
};
// The note the candidate adds. It is this study's wording, written to sit beside the notes above.
export const SERVICE_NOTE =
  '形如 {"proto": "tcp", "port": 80}，proto 是传输协议（tcp 或 udp），port 是端口。只选清单里登记了这项服务的那个地址；登记要落在符合 role 的设备自己的接口地址上。写了它就不再按顺序取第一个。没有这样的登记，或登记在几个不同的地址上，程序不替计划选，报告问题并停下。role 为 leased_ip 或 custom 时不写';

const COMMON = `You compile one test case for one test bed.

The case below was written on its author's own environment, so its commands and expected texts carry that environment's addresses. Your plan must run the same case on the test bed whose inventory follows the case.

How the case is written
Each step has a header line, "<number>. [<object>.<method>] <what the step is for>", and under it the command line the step runs. A header with "[client.shell]" means object "client" and method "shell". Each expected text is listed with the number of the step whose output must contain it.

What every plan must respect
- Keep every step and every expected text as the author wrote it, in the same order and on the same object and method. Change addresses and nothing else.
- Change an address only when the test bed has to supply it. Text that the case sends or expects as data stays as written. So does an address that the case says lies outside the test bed.
- When the test bed cannot supply an address the case needs, or could supply several and the case does not say which, do not choose one. Answer {"handling": "clarify", "question": "<the one question that would settle it>"}.
- Answer with a single JSON object and no other text.`;

const STEPS_SHAPE = `  "steps": [{ "object": "<the step's object>", "method": "<the step's method>", "args": ["<the command line>"], "keywords": {} }],
  "expects": [{ "after": <the number of the step it is listed with>, "text": "<the expected text>" }]`;

const LITERAL = `How to write addresses
Write each address the test bed supplies as a concrete value taken from the inventory.

Answer shape
{
  "handling": "handled",
${STEPS_SHAPE},
  "replacements": [{ "case": "<an address the author wrote>", "bed": "<the address you wrote in its place>" }]
}
List under "replacements" every pair of an author address and the address you wrote in its place, and nothing else.`;

const notes = (withService) =>
  [
    ['address_bindings', HUB_NOTES.address_bindings],
    ['role', HUB_NOTES['address_bindings.*.role']],
    ['family', HUB_NOTES['address_bindings.*.family']],
    ['device', HUB_NOTES['address_bindings.*.device']],
    ...(withService ? [['service', SERVICE_NOTE]] : []),
    ['same_subnet_as', HUB_NOTES['address_bindings.*.same_subnet_as']],
    ['exclude_seats', HUB_NOTES['address_bindings.*.exclude_seats']],
    ['literal', HUB_NOTES['address_bindings.*.literal']],
    ['author_case_literal', HUB_NOTES['address_bindings.*.author_case_literal']],
  ]
    .map(([field, note]) => `- ${field}: ${note}`)
    .join('\n');

const bound = (withService) => `How to write addresses
Do not write a test bed address in a step or an expected text. Declare it under "address_bindings" and write \${addr:<name>} at each place it is used. After you answer, a program resolves every declaration against the inventory, puts the chosen address at each place, and writes the replacement record. An address that stays as the author wrote it is written as it is.

The fields, in the compiler's own words:
${notes(withService)}

Answer shape
{
  "handling": "handled",
  "address_bindings": { "<name>": { "role": "<role>", "family": "ipv4" } },
${STEPS_SHAPE}
}
A declaration takes only the fields listed above; "role" and "family" are required and the others are optional.`;

const SKILL_FILES = ['SKILL.md', 'references/design.md'];
let skillText;
export function skill() {
  skillText ??= SKILL_FILES.map((file) => readFileSync(new URL(`../../skills/parameter-binding/${file}`, import.meta.url), 'utf8').trim()).join('\n\n');
  return skillText;
}
const SKILL_LEAD = 'The skill below applies to this task. Its scripts cannot be run here; apply its method to the plan you write.';

export function systemPrompt(arm) {
  const [kind, guidance] = arm.split('/');
  if (!ARMS.includes(arm)) throw new RangeError(`unknown arm ${arm}`);
  const how = kind === 'literal' ? LITERAL : bound(kind === 'service');
  return [COMMON, how, ...(guidance === 'skill' ? [`${SKILL_LEAD}\n\n${skill()}`] : [])].join('\n\n');
}

export const userPrompt = (task, side) => `Case\n${caseText(task)}\n\nTest bed inventory\n${JSON.stringify(inventory(task.sides[side]), null, 2)}`;
