# Circle Doc

English · [中文](README.zh.md)

**The same IP must stay in the payload, yet change in the download URL. Which sentence should the compiler follow?**

That question led us to study how far the model, the IDE and the executor can each decide. This repository maintains a deidentified parameter-binding study, an engineering and agent-message guide (covering English model instructions and Chinese user disclosure), and a standalone `parameter-binding` skill with dependency-free replay and field-reduction checkers. Counts from the same underlying data appear once.

|What you want|Start here|
|---|---|
|Read the paper|[Why does the model keep copying my IP?](paper/README.md)|
|Check the data and derivations|[Public data, recomputation and evidence limits](paper/data.md)|
|Where to change when a device gains a feature, Excel gains an action, or the environment or Hub updates|[Change guide and review table](engineering/changes.md)|
|Design or review a flow|[20 check points from source text to delivery](engineering/README.md)|
|Design parameters, sources and criteria|[Fields, algorithms, cache and invalidation](engineering/records.md)|
|Write tool text, skills, receipts and errors|[English templates and Chinese wording](engineering/writing.md)|
|Find out why a model is slow or goes round in circles|[Look first at what it was given and what it was asked](engineering/disclosure.md)|
|IDE completion and repair|[From locating a parameter to contrasting a bad edit](engineering/ide.md)|
|Mindmap compilation experiment|[Change one address condition: does the file request follow the service?](practice/README.md)|
|Decide who fixes each address in a case, and at which step|[Seven practices for case compilation, their proofs and a pre-registered model study](compile/README.md)|
|Decide whether a parameter can be dropped|[Workbook I/O, restore actions and cell-read counterexamples](practice/limits.md)|
|Validate a change|[Contrasts, acceptance and release](engineering/evaluation.md)|
|Plan the next study|[Draft protocol and scoring script for unseen tasks](paper/next-study.md)|
|Give a coding assistant the rules|[parameter-binding skill](skills/parameter-binding/SKILL.md)|
|Read the skill in Chinese|[The parallel Chinese–English pages of the skill](bilingual/README.md)|

## One sample case

```text
原文    把 192.0.2.8 原样发给回显服务，再下载文件。
旧样例  http://192.0.2.8/sample
新登记  文件服务改到 192.0.2.40
应改变  下载请求的主机
应保留  回显正文、文件路径、动作顺序
```

When the task names a service, the parser must separate that service from other interfaces on the same machine. When the task only requires any legal interface, that choice must stay open. The two cases need different acceptance evidence.

## An easy-to-misread perfect score

With the service condition written correctly, all 174 environment pairs pick the right address on both sides. With a wrong condition, the 116 pairs that still have another service available still move every time — and every time they follow the wrong service. The [full contrast](practice/README.md) explains why checking only “did the address change” is not enough.

Question the checker’s own answers too. In the earlier experiment all nine corrupted block fixtures were rejected, and one genuine restore fixture was rejected as well. Bringing that fixture back into the trial turns the old perfect score into 8/9. [See that counterexample and the separately recorded current observation](practice/limits.md).

## Recompute locally

These commands use only the Node.js 24 standard library. They recompute the paper tables and finite enumerations, rebuild the address-selection contrasts, recompute the counts of case compilation, check five synthetic examples, then run the tests that include deliberate faults.

```sh
node paper/reproduce.mjs
node practice/reproduce.mjs
node compile/laws.mjs
node skills/parameter-binding/scripts/check-pairs.mjs examples/service-move.json
node --test tests/*.test.mjs
```

`npm test` runs the five commands above, the two counterexamples below and the documentation checks, and holds each command to the exit status this page lists. [Continuous check](.github/workflows/check.yml) does the same on every push. It [observes workbook behaviour on the current public Hub and reproduces the separate historical cell control](practice/limits.md#6-recompute-entry), and checks the [case compilation research](compile/README.md#seven-behaviours-reproduced-on-the-public-circle-hub-source) against the same current Hub source.

To decide whether a field can be dropped, run the counterexample below. It is expected to exit with status 1, because the third requirement makes the shared answer of the first two invalid. Inputs and reading are in [field-reduction conditions](engineering/records.md).

```sh
node skills/parameter-binding/scripts/check-reduction.mjs examples/reduction.json
```

When several changes ship together, start with the [combination trial in the change guide](engineering/changes.md). The example’s 16 rows cover every pairwise combination yet only 15 complete inputs. Fields a function must keep can be read late by branch. Use the command below to check the deliberately kept bad fixture and the field-deletion conflict; it is expected to exit with status 1.

```sh
node skills/parameter-binding/scripts/check-reduction.mjs examples/change-matrix.json
```

## For coding assistants

Install the whole [skills/parameter-binding](skills/parameter-binding) directory into the client’s skill directory, keeping its references and scripts. A skill-capable client can start with this task:

> Please use $parameter-binding to review this spreadsheet function. Both parameters equal 3 today; one is row 3 and the other is a task id. After inserting a row, which one should change? Verify with an actual read-back.

For a change review, you can also ask:

> Please use $parameter-binding to review a file-service migration. First confirm whether the booking list can express a service, then list which layers change, which stay the same, what the model should know and what users will see. Review only; do not deploy or re-run.

## Public scope

The repository holds only the deidentified study, filtered classification counts, synthetic examples and verification code. Examples use documentation addresses. Prior drafts, raw sessions, raw workbooks and restricted business material are not published. Findings apply only to the samples and assumptions stated in the text. The engineering guide describes suggested designs and acceptance conditions; it does not claim that any version has shipped.

Code, the skill and the engineering guide use [Apache-2.0](LICENSE); the study text in `paper/` and `practice/` uses CC BY 4.0 — see [NOTICE](NOTICE). How to contribute is in [CONTRIBUTING.md](CONTRIBUTING.md).
