// What the model is asked in each arm. The arms differ in one section, how addresses are written,
// and in whether the parameter-binding skill is appended. Everything else is the same text.
import { readFileSync } from 'node:fs';
import { caseText, inventory } from './tasks.mjs';

export const INTERFACES = ['literal', 'role', 'service'];
export const GUIDANCE = ['none', 'skill'];
export const ARMS = ['literal/none', 'role/none', 'role/skill', 'service/none', 'service/skill'];
// Which rule set lowers a plan of each interface; literal plans are not lowered.
export const RULES = { role: 'main', service: 'candidate' };

// The compiler's own field notes for address_bindings, copied word for word from circle-hub
// packs/workflow/case-compile/tables/plan-ir-notes.json at the revision NOTES_REVISION of lib/hub.mjs.
// laws.mjs compares this copy with that file. They are in English, like every text a model reads: the notes
// of the revision the study first pinned were in Chinese, and circle-hub has since written them in English.
export const HUB_NOTES = {
  address_bindings: "Name each test-environment address used in the plan here (keys use letters, digits, and underscores only), then reference ${addr:<key>} in commands, assertions, and expectations so lowering substitutes the selected address; don't hardcode inventory addresses directly in the plan",
  'address_bindings.*.role': "Where to select the address. dut_interface: interface IP of a load-balancer device in the inventory; backend_server: interface IP of a server device or a service IP registered on one; client_host: interface IP of a device whose type is neither load-balancer nor console; leased_ip: lowest leased IP of the booked test environment; custom: don't select—use literal directly. When multiple candidates match the first three roles, selection picks the first by runtime-profile seat order, then device name, then ascending address",
  'address_bindings.*.family': 'Address family',
  'address_bindings.*.device': 'Restrict selection to this device name from the inventory',
  'address_bindings.*.same_subnet_as': 'Key of another address binding: choose an address on the same subnet',
  'address_bindings.*.exclude_seats': 'Exclude these inventory device names from selection',
  'address_bindings.*.literal': 'Required when role is custom: literal address (the only place non-inventory addresses can appear)',
  'address_bindings.*.author_case_literal': "Author's original address from the test case replaced by this binding; setting it records a replacement entry from the author literal to the chosen address",
};
// The note the candidate adds. It is this study's own wording, written in English to sit beside the notes above.
export const SERVICE_NOTE =
  'Shaped like {"proto": "tcp", "port": 80}; proto is the transport protocol (tcp or udp) and port is the port. Only the address at which the inventory registers this service is selected, and the registration must fall on an interface address of a device that matches role. Once it is written, selection no longer takes the first candidate in order. If there is no such registration, or it is on several different addresses, the program does not choose for the plan; it reports a problem and stops. Do not write it when role is leased_ip or custom';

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
