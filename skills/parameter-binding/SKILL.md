---
name: parameter-binding
description: Design, implement, or review how a fixed grammar, command, template, spreadsheet, or tool call binds variable arguments from source text, a resource inventory, or prior outputs. Use for ambiguous bindings, constraint checks, IDE feedback, agent-message and terminology reviews, and deciding whether a new feature, spreadsheet method, or test-environment service change needs model, catalog, tool, runtime, or component work. Triggers on Chinese phrases like “评审参数绑定”, “为什么总是填旧 IP”, “改一个功能要动哪几层”, “服务迁移评审”, “这个参数能不能删掉”, or “检查表格参数绑定”. Skip ordinary text substitution with no question about meaning or provenance.
---

# Parameter binding

Start from the actual task, one original input, and the artifact the consumer reads. Follow the selected project's contracts and authority boundaries. A request to design or replay a pipeline grants no permission to execute it against external resources.

## Review a change

For a feature, object, method, environment change or redeployment, use [change review](references/changes.md). Start with the first fact the consumer cannot obtain or use. Separate a new instance from a new operation, and a changed implementation from a changed interface. State which layers can stay unchanged. In review-only work, report the rollout plan without carrying it out.

## Trace a decision

1. Name the intended operation, which values stay literal, which resources can change, and how success is observed. Cite the controlling source. Keep multiple valid answers when the source permits them.
2. Resolve the versioned grammar and actual runtime. Identify the action, call, argument, and nested member for each affected use. Keep raw text and normalized values distinct. The same spelling can denote a destination, payload, expected response, or historical object.
3. Trace each value from its declaration through the plan and serialized artifact to the decoded argument. Record the first missing distinction. Check observations and formal acceptance separately.
4. Use the existing types and parser first. Enforce only explicit constraints backed by applicable authority. Preserve allowed literals and disclose unresolved uses under the existing policy. Don't infer operational roles from keywords, variable names, or membership in an address range, because unrelated literals can share the same spelling or subnet.
5. Ask a model to interpret only the remaining semantic choice. Require source evidence and a possible disconfirming observation. A model claim does not grant authority to execute or certify a result.

For implementation choices, including ambiguity, dependent values, and testing negative inputs, see [design notes](references/design.md). For Structured English model instructions, bilingual skill descriptions, and Chinese user-facing terminology and quotation rules, use [writing guidelines](references/writing.md).

## Validate the change

Freeze a baseline. Change one relevant fact so the expected argument moves; change one irrelevant fact so the same argument stays put. Define the acceptable complete outputs before evaluating either version. Add a missing or ambiguous resource and verify that the resolver reports the ambiguity instead of inventing a unique answer.

Before dropping a field, merging two stages, or moving a decision earlier, look for incompatible outcomes that the surviving fields can no longer distinguish. Distinguish deciding the next step from reporting every unmet condition. Read a fact only when needed for that decision, keeping the applicable revisions consistent across lookups. Use the finite check in [reduction analysis](references/replay.md#before-removing-a-field). Include absent inputs, rejected actions, and legal data that coincides with a failure marker. Retain the field when the remaining evidence is insufficient.

When several changes can coincide, review their joint coverage. Use the [declared matrix](references/replay.md#declared-matrix) only for a justified finite product of inputs. Retain every known violation even if adjacent labels are missing. Don't infer deployment readiness from a passing sample, because a sample only covers the inputs it exercised.

For deterministic comparisons use [the paired replay format](references/replay.md) and run the bundled, dependency-free checker with Node.js 24. Supply an explicit local JSON file. It neither calls a model nor executes any command from the input.

```sh
node scripts/check-pairs.mjs path/to/pairs.json
node scripts/check-reduction.mjs path/to/decisions.json
```

Report what changed, the affected use, the evidence for the decision, observed counts with denominators, remaining ambiguity, and the next observation that would change the conclusion. Provide Structured English model instructions only when a semantic choice remains, and write Chinese user-facing disclosures with registered vocabulary and curved quotes `“”` per [writing guidelines](references/writing.md). Separate historical evidence, synthetic replay, live effects, and accepted outcomes. Stop at the requested layer. Preserve prior effects and approvals when revising an artifact.
