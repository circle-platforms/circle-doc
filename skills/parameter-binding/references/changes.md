# Review a change to an existing capability

Use this reference for new device features, callable methods, objects, deployments and environment changes. Work from one requested outcome and one example that would be wrong if the new behavior were missing. Respect any request to review only. A design, a passing test or a published document does not authorize deployment, booking, device operations or a workflow restart.

## Identify the first missing fact

Write the intended action, which fields stay literal, acceptable observations, and residual effects. Compare the applicable source, locked catalog, caller-visible evidence, candidate plan, decoded arguments, actual effect, and accepted result. At the first difference, record what the producer supplied and what the consumer needed. Distinguish a missing fact from a fact hidden by access control. Don't reveal a protected resource through names, counts, or remediation details, because that leaks its existence to unauthorized callers.

Ask what would happen with a known-correct plan. If it still fails, investigate the contract, consumer or environment first. If it succeeds, inspect the actual model input and its return. If even the original task permits two incompatible outcomes, identify the evidence needed to choose. Keep the original scope and avoid adding a global restriction for an ambiguous example.

## Choose the owner

|Observation|First change to consider|Keep unchanged unless another discrepancy warrants it|
|---|---|---|
|A released feature is missing from the applicable catalog|Check vendor definitions, build selection, imports, indexing, permissions and the product producer. Preserve applicability and version evidence.|Common execution method, model, protocol|
|The catalog is correct but the agent did not see it|Verify the exact reference, retrieval, tool reply, truncation and task brief under the caller's identity.|Model weights and executable behavior|
|Correct evidence reaches the model but it confuses roles|Improve the specific role instruction, contrastive example or field description. Test on held-out tasks.|Infrastructure and unrelated prompts|
|A valid call fails in the consumer|Locate the first mismatch in the implementer, signature, defaults, workbook channel, binding, runtime dependency or authorization.|Model reasoning settings|
|A current resource changed|Update its authoritative registration and verify the snapshot actually bound to a new request. If the writer drops the field, repair that producer first.|Permanent knowledge, prompt literals, all-purpose tool schema|
|A caller needs a new observation or operation|Use an existing authorized API or component first. Extend its contract only if necessary. Account for permissions, idempotency and readback.|Unrelated clients, global workflow controls|
|An operation has its own trust, lifecycle, state, contention or external effects|Evaluate a dedicated component with a narrow capability, audit records and recovery. A local deterministic transformation belongs in the existing library.|Global model instructions|
|A call completes but its check cannot tell a correct result from a wrong one|Add the missing observation channel, comparison or independent criterion. Show that the intact result passes and a precisely changed one fails.|Retry counts, model settings|
|A restart disrupts an in-flight request|Recover its original identity, receive record, and effect before considering a retry. Separate service readiness from outcome confirmation.|The original action and historical outcomes|

## Apply the relevant branch

- **New feature.** Distinguish a new command expressible by the existing executor from new syntax, a new output channel, or a new kind of effect. Test licensed and inapplicable builds, malformed input, the expected observation, and cleanup. Don't infer capability from a manual alone, because prose can lag behind or outpace the installed build.
- **New object or method.** Separate an additional instance from a new type. Verify the factory, mapping, allowed roles, required and omitted parameters, optional values, return ownership and execution rights. In a workbook, verify E/F selection, G argument interpretation and any H/I register or count semantics. Test that intact files pass and precisely changed files fail for the intended reason.
- **Moved service.** Distinguish a permitted interface from a required service endpoint. Trace the owner, protocol, port and address through the booking and actual argument. Keep payloads unchanged. Test no registration, multiple targets, duplicate rows, protocol swaps, role reversal and equivalent renaming.
- **Redeployment.** Determine which of the endpoint, certificates, identities, tool semantics, package bytes, embedded copies, runtime implementation or knowledge scope changed. Check a new request and the recovery of an old one independently. A command to restart a service is not a request to issue another business action.

For Circle Hub, inspect the pack manifest, source generator, embedded skill declarations, and actual installed digest. The main MCP endpoint stays separate from hosted components; don't add application-specific tools there, because the six core tools remain generic across products. The Hub verifies results, and the client invokes the model. A published example can be ahead of the installed release, so verify both the inventory producer and the plan schema before relying on a service selector.

## When to change a model

Separate missing material, unclear tool choice, unclear responsibility and an execution gap. Vary exactly one of retrieved evidence, brief wording, model, reasoning setting or decoding controls in each comparison. Use independent labels and frozen inputs. Track first-attempt correctness, critical false acceptance, unnecessary refusal, unanswered tasks, cost and elapsed time. Compare repeated baseline calls. Switch models only if the gain persists on representative held-out families and respects the user's constraints. Consider training only with permission to use the data, stable labels, a withheld evaluation and a rollback plan.

## Interactions between changes

Write the decision to be made and its independent expected outputs before minimizing the inputs. Cross the factors that can change the decision. For a small closed set, enumerate the legal combinations. Each field and even each pair of fields can occur while a decisive combination is missing. Account for repeated observations and jointly unreachable states. Inspect disagreement within each key, missing groups, unknown evidence and unmeasured choices separately.

When evaluating removal, compare it to a branch that reads the field only when necessary. For a request already accepted before a restart, first recover the original receive record. For a fresh operation, verify feature applicability and executor capability before selecting a service endpoint. This ordering assumes those requirements hold for the task. It does not itself establish that a lookup may be skipped, nor does it authorize a call. Avoid introducing a second service or another model turn to reconstruct facts the program already has.

### Before claiming a saving

Name the exact decision. A caller asking for the next step can often stop at the first decisive failure. A caller asking for all missing prerequisites still needs evidence for the remaining checks. With a finite domain, compare states that differ in just one fact and require disjoint decisions. If no other input distinguishes those two states, inspect that fact in both states so the decision can tell them apart. A count of field accesses says nothing about request count or time when a single read supplies several fields.

Separate deferred use from deferred retrieval. Use one compatible set of revisions for each decision. If a later lookup only exposes current data, test a change that moves the service and removes a capability between reads. Compare the combined answer with both complete states. If revisions cannot be reconciled, refresh the affected facts together or report the missing evidence. A locked plan does not renew a lease, restore permission, or authorize resubmission.

## Rollout and rollback review

For a reviewed design, identify the old revision and the in-flight work to protect. Make the consumer capable of interpreting the new representation before a producer can select it. Then plan how to enable the capability for a small authorized scope, inspect a new binding, and resume an existing request. Don't expose a new method to the model while a required reader still ignores it, or generated plans will silently drop or misread the call. Account for actions already taken when planning a rollback. Don't overwrite immutable releases or replay external operations to undo a deployment, because published digests stay traceable and past external effects cannot be undone by re-running them.

## Review output

For each proposed change provide the concrete first mismatch, applicable revision, owner, files or contracts to inspect, what can stay unchanged and why, the smallest example, positive and negative checks, effect on old runs, rollout order, rollback condition and missing authorization. Use one row per affected decision. Include a row for a layer that looks relevant but should stay unchanged. Separate observed behavior from proposed behavior. Give an English instruction only if the model has a decision to make. Give a Chinese user-facing statement of the actual result and the remaining gap. Don't report a deployment or successful action based only on a design, because a review does not execute changes.
