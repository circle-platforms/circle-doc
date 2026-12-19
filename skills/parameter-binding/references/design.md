# How to choose a binding rule

Inspect the existing representation before proposing a new field. A grammar supplies legal positions and types. The author or an authorized specification supplies intent. The environment supplies available resources. A runtime supplies observations. Preserve the origin of each fact.

## Examples that discriminate

|Source requirement|What to bind|Counterexample|
|---|---|---|
|Fetch a document and echo its old host as data|Resolve the host from the current service registration. Preserve the payload.|Change only the registration. A global substitution corrupts the payload.|
|Use any interface on the designated machine|Accept the interfaces allowed by the explicit constraints.|The service moved, yet the previously legal interface is still legal. Don't require a specific service when the task permits any legal interface.|
|Read back a file created by a previous action|Bind the producer step and result field, with its lifetime.|Two files have equal contents and different owners.|
|Read one cell, then use it in a later call|Track the producing action and its result status before rendering the next argument.|A valid name contains the text also used for failed selection. A text comparison suppresses a valid action.|
|Check a restore operation|Recompute its guard from the original configuration, approved inverse and locked snapshot.|A reader that omits the guard rejects both the correct workbook and a modified one.|
|Exercise an invalid parameter|Preserve the deliberately invalid value if the authorized test channel can carry it.|A helper normalizes the invalid value and silently changes the test.|
|Allocate two distinct identifiers|Choose a legal pair and retain the inequality.|Both scalar domain checks pass when the two values are identical.|

## Resolution

Keep the occurrence key stable under renaming. Use the smallest available tuple that distinguishes the task, action, call, argument, and nested field. Enforce ownership, scope, family, ordering, resource exclusions, and lifetime only where declared. Intersect complete assignments across supported interpretations. Don't infer the absence of a resource from an incomplete catalog, because an unregistered resource can still exist.

A missing required selector, no matching registration, and multiple distinct endpoints have different remedies. Repeated rows for the same identity are equivalent only under the source contract. If several choices are legitimate, apply the specified selection policy. When a unique answer is required but not established, give the missing fact to the responsible reader.

Read back the artifact using the consumer's actual grammar. Verify the intended effect on the intended channel. Construct one output that the proposed test would accept even though the original expectation would fail. A success status alone cannot prove an exact response body.

Cache only immutable inputs keyed by relevant revisions and scope. If a change can alter an interpretation, binding, check, or authorization, invalidate the affected dependents. Don't treat reusing a plan as evidence of another execution, because each dispatch needs its own execution record.
