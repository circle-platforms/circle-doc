# How structured data keeps the original meaning

English · [中文](records.zh.md)

[Flow overview](README.md) · [Where the IDE reads and writes](ide.md) · [Runnable contrast](../examples/service-move.json)

A variable is called `server` in two files. Does that mean they point at the same device? Renaming is safe only when scope, declaration and reference relations follow too. Keys in the program should answer “this time, this action, this place, whose value”.

## How fields are fixed

The table gives a mappable minimum record. Field names are for new projects; existing protocols keep their names. Each row lists information that stays locatable, possibly by reference. Don't duplicate raw data just to mirror an example, because copies drift from their source. Choose storage fields and disclosure fields separately.

|Record|Key fields and types|Producer and check conditions|
|---|---|---|
|Task scope|scopeId, revision, subjectRef, included[], excluded[], decisionRefs[]|Authorization entry parses scope; exclusions take part in the computation. User decisions cite original words.|
|Original|sourceRef, digest, mediaType, encoding, revision|Reader is read-only and sealed. Fix bytes and encoding before segmenting.|
|Quotation|sourceRef, nodeId, span, unit, quote|Reader re-reads from the named revision. Span is start-inclusive, end-exclusive; state byte or character metering.|
|Environment snapshot|snapshotRef, buildRef, manifestRef, profileRef, runtimeRef, validAt|Resource side provides. Check capability version, validity window and permission scope.|
|Signature|grammarRef, signatureId, parameters[], options[], arity|Grammar provider parses fixed prefixes, options, repetition, overloads and native types. Record the applicable build.|
|Action|actionId, sourceRefs[], predecessors[], order, repeat, expects[]|Model or author proposes; program checks existence, order and cycles. The same action may appear more than once.|
|Parameter use site|actionId, callId, argumentPath, memberPath, sourceRef, nativeType|Parser locates. Path points at the actual first, then at an inner member. Command strings keep a rewriteable range.|
|Use claim|useRef, role, evidenceRefs[], proposedBy, alternatives[]|Separate original words, rules and model opinion. Keep every basis locatable; don't let a confidence score rewrite the source.|
|Candidate object|scopeRef, objectRef, producerRef, value, type, leaseRef|Inventory, history or a prior result provides. Same value may have different identities; merge only when evidence shows equivalence.|
|Constraint|ruleRef, appliesTo[], relation, operands[], authorityRef|Point explicit constraints at an original requirement or a valid contract. Check same, distinct, direction, scope and time separately.|
|Binding|useRef, sourceRef, value, transformRef, snapshotRef|Parser evaluates and can recompute from the same source. Runtime values first record producing step and result field.|
|Call|signatureRef, objectRef, method, args[], options, unconsumed[]|Author gives; receiver parses and checks count, order, escaping and support.|
|Criterion|actionRef, channel, relation, expectedRef, normalizationRef, counterexample|Author or reviewer gives. Fix the allowed equivalence before comparing. Don't replace missing criteria with a status code, because a status code does not verify the required content.|
|Review|candidateDigest, question, evidenceRefs[], reviewRef, finding|Check by duty. After plan, action set or criteria change, recompute the affected review scope.|
|Artifact location|artifactDigest, sheet, row, column, cellType, useRef, decodedValue|Merger writes; independent reader reads the actual file. Record row conventions and the cell’s real type.|
|Execution attempt|attemptRef, requestRef, artifactDigest, actionRef, effectRefs[], startedAt|Executor appends. Retries create new attempts; old attempts and effects stay queryable.|
|Observation|observationRef, requestRef, channel, valueRef, observer, time|An authorized observer records. The program separates missing, empty result and observation failure.|
|Judgment and accept|criterionRef, observationRefs[], verdict, basis, acceptedBy, receiptRef|Decider states the basis. When not accepted, don't invent an accepter identity or receipt, because unaccepted runs have no formal approval.|
|Disclosure|audience, scopeRef, factRefs[], missing[], actionRef|Render by reader permission. Actions come from structured decisions so wording changes leave the flow unchanged.|
|Metering|cohort, window, unit, numerator, denominator, exclusions[], rateRef|Statistics side fixes the denominator first. Separate tasks, model replies, actions and receives.|

**About missing values.** A required field absent, an empty set passed explicitly, an observation that found zero rows, and no permission to read are four different things. Keep existing status definitions. Don't collapse every case into one empty array, because each state calls for a different response. Keep counts, paths, and hints neutral so ordinary readers cannot infer whether a protected source exists.

## One binding example

The task requires looking up the file server’s TCP 80 endpoint in the service registry. One logical object has one stable reference. The example omits records unrelated to the demo; `sourceRef` and `evidenceRefs` point upstream in the example and fields are only for structure.

```json
{
  "actionId": "download",
  "callId": "read-sample",
  "argumentPath": "/args/0",
  "memberPath": "/authority/host",
  "role": "destination",
  "sourceRef": "catalog/file-service",
  "evidenceRefs": ["request/download", "environment/file-service"],
  "selector": { "device": "files", "proto": "tcp", "port": 80 },
  "value": "192.0.2.40"
}
```

The neighbouring echo action uses `/body` as its place, sourced from the bytes the author required to send. Even when the two sites are equal today, keep two references. If the service endpoint changes address, the download action re-evaluates and the echo payload stays. If the request allows any interface of a given server, don't attach a TCP 80 restriction on your own, because that rejects legal interfaces.

## Evaluation algorithm

Compile the version’s command tree or function signatures into a queryable structure first. Fixed prefixes can use an existing prefix tree. Optional, repeating, and mutually exclusive branches follow the grammar rather than space-splitting, which breaks quoted or nested arguments. For each chosen signature, record where each argument value comes from by position. URI, sheet formula or JSON string recurse only when that field declares such syntax.

```text
resolve(request, snapshot, evidence):
    uses = decode(request, snapshot.grammar)
    interpretations = supported_interpretations(uses, evidence)
    if no interpretation is supported:
        return the unresolved uses and the evidence they need
    for component in connected_uses(uses, request.constraints):
        for interpretation in interpretations:
            plans[interpretation] = legal_assignments(component, snapshot, interpretation)
        shared = intersect_by_identity_and_order(plans)
        for plan in shared:
            if required_observations_exist(plan) and check_can_express_goal(plan):
                yield plan with its sources, obligations and checks
        report unsupported observations separately from proven contradictions
```

External inputs to this pseudocode include acceptable interpretations and original constraints. A model may propose interpretations; the program can only guarantee that listed interpretations meet the conditions. When the interpretation domain is not closed, an empty intersection only means current material is not enough for a shared plan. An unfinished search cannot claim unsolvability.

### When work can be split

Connect shared objects, resource exclusion, order dependencies and compare relations into a graph. Components with no constraint, shared quota or effect dependency between them may solve separately. Index keys cover every field that changes the answer. Services look up by device, address family, transport and port, then filter by interface segment. When several different addresses remain legal, the task decides whether any may be chosen. When uniqueness is required, report which distinguishing condition is still missing.

Hitting one address does not prove unique identity. Duplicate registrations of the same endpoint of the same object may dedupe under the registration contract. Same values from different devices, leases or stages need the task itself to decide equivalence.

### When old computation may be reused

|Content|Minimum reuse conditions|Changes that force a recheck|
|---|---|---|
|Command parse and signature index|Same grammar, build, permissions and parse options|Overload or escape rules change|
|Inventory and execution capability|Same frozen snapshot and valid config|Registry, access scope or executor changes|
|Argument binding|Same use sites, evidence, candidate domain and constraints|Role, lease or prior-step output changes|
|Review|Same duty, inputs and digest of reviewed content|Actions, expectations, criteria or bases rewritten|
|Actual execution|Only facts of the original request|Another request needs its own receive record even if bytes match|

Cost of explicit enumeration depends on how many plans expand. For $n$ freely ordered actions each with $k$ optional sources, direct enumeration looks at at most $n!k^n$. Propagate constraints first and solve by independent component. When the budget is exhausted, keep the searched range, remaining candidates and stop reason. When one checkable counterexample can refute a universal claim, you need not run every combination.

## Before deleting a field, compute once

Let `key` be the fields still visible when deciding after the change, and $A_i$ the full set of outputs sample $i$ allows under the original task. If a fixed decision should follow from the remaining fields alone, every same-key group needs

$$
\bigcap_{i\mid\mathrm{key}(i)=k} A_i \ne \varnothing .
$$

For example, three scenarios allow targets {A, B}, {B, C} and {A, C}. Any two share a target. All three together share none. Pairwise trials alone miss that counterexample.

A non-empty intersection only says a choice exists. Also check that the post-change actual output lands in the intersection, and that the same key always yields that choice. If the task also requires keeping every alternative, choice probabilities or order, one shared choice is not enough. Write those requirements into acceptable outputs too.

|What you see|How to handle it|
|---|---|
|One row already has no legal output|Fix that row’s spec or capability limit first; deleting a field cannot solve it.|
|Each row has a legal output, the group has no shared choice|Keep fields that distinguish these inputs, or defer the decision.|
|One row lacks a basis for allowed results|Keep the gap. If other known inputs already conflict, the proposal can still be refuted.|
|The whole group has seen only one input once|Design a contrast where the deleted field would change the outcome.|
|A shared choice exists but candidates were not measured|Write only “a shared choice exists”.|
|Measured candidates always pick the shared result|Record compatibility in the current scope. Widening needs independent samples or a full domain proof.|

From the repository root run the example below. It deliberately includes one conflicting group and one unknown group; exit status should be 1. Use array indices in the output to look back at the original samples. Input shape is in the [checker notes](../skills/parameter-binding/references/replay.md#before-removing-a-field).

```sh
node skills/parameter-binding/scripts/check-reduction.mjs examples/reduction.json
```

**First check whether the input itself dropped information.** Ids that are text stay text. If JSON reading rounds two large integers to the same number, later compares only get false equality. Repeated fields on the same object create similar problems. Two local checkers inspect raw JSON and stop on duplicate fields or numeric forms they cannot accept directly. Digits or fields already lost by another parser cannot be recovered from nothing.

When every group’s samples pass, check whether a whole input combination never appeared. A simple array can only see existing rows. When a change has an explicit finite value set, declare each field’s `domains`, the `retain` set to keep and the observed `observations`. The tool computes group keys from complete inputs and reports total combinations, distinct inputs, duplicates and uncovered counts. When there is a gap, `firstMissingIndices` lists one unseen input’s indices into each field’s candidates.

Missing material does not erase a known violation. If one row allows only A and measurement chose B, that row enters `violations` even when another row in the group has no criterion; the latter enters `missing`. Keep per-row bases visible instead of replacing them with a group summary.

When grouping, fix the question being answered. Asking only for the next step and listing every missing item yield different valid output sets. If a read spans an update, keep each input’s revision basis. Otherwise even fields that each come from a real record may never have formed one legal state together.

Only when every field combination is truly legal is multiplying domains appropriate. When a feature appears only in certain versions, list valid ranges by applicable condition. Unknown domains, unreachable inputs, insufficient permission and not-run each get their own record. Until the input domain is proved complete, results stay limited to this sample. See the [example of four changes at once](changes.md).

Moving a runtime-obtained value into compile time is like stuffing an answer learned later in a historical record back into the question. Even when replay matches, a new request still lacks that information. Given the input set, key, allowed outputs and time order, the conditions above have a definite scope.
