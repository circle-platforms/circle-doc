# How to accept a parameter change

English · [中文](evaluation.zh.md)

[Flow](README.md) · [Paper data](../paper/data.md) · [Runnable contrast example](../examples/service-move.json)

Before you change anything, answer one question. If someone quietly replaced the host of a correct request with another server on the same network, which layer would notice? Let the existing program answer first, then change that layer. Changing only the prompt and rewriting the binder at the same time are two separate experiments.

## Write these conditions before the trial

|Item|Convention for this project's first local trial|
|---|---|
|Input|The same frozen set of synthetic cases, saved plans, executor definitions, original quotations and environment layouts. Keep the plan's actions, payloads and expectations.|
|Only added information|When the task already names the target service, give the binder the device, transport and port explicitly. The baseline gave only the device role.|
|Reference answer|Independently, from the trial design, which device provides the TCP 80 service. Don't use the function under test as the answer, because circular references hide bugs.|
|Positive change|Move the service, or swap ports or transports across two addresses on the same device. The target host follows the moved service.|
|Invariants|Reordering interfaces and registrations, or renaming a variable without changing meaning, leaves the result unchanged. Query strings, payloads, other services, expectations and action order stay.|
|Boundaries|No registration, more than one target, wrong type, wrong network segment, duplicate registration. Count unknowns separately from clear violations.|
|Primary metric|Number of environment pairs correct on both sides. Also report per-side correct, unresolved, false reject, false accept and unobserved.|
|Stop|Unexplained payload changes, wrong attribution, unauthorized operations or unresolved regressions block a release recommendation.|

This trial only asks whether the compiler uses a service condition correctly once it is given. Handing it the correct condition changes what information is available. It does not support a claim that the model learned to extract that condition from natural language on its own. When the original business allows any server interface, not following the service is not an error for that business.

## Layered verification

1. Keep the original problem, then make the smallest transform. Record the use site, allowed outcomes and why a value changes or stays fixed. Check extrapolation on another unknown build and independent business scenarios.
2. For every version, read back the actual artifact. Check the matching cells, argument order, escaping, assertions and cleanup. Different file digests only prove bytes changed; matching digests do not prove correct behaviour.
3. When a live check is required, get separate authorization first. Confirm the executor version and the read permissions needed for a formal decision. Keep a unique request id per dispatch; an independent receiver records the actual host, port, path, input and response. Unauthorized devices do not take part.
4. Keep every planned action in the report. Count not attempted, explicit reject, actual receive, client check and formal accept separately. When a receive record is missing, first verify the effect of the original request and the idempotency rules.
5. Report originals and corrupted fixtures together. Accepting the original and rejecting the corrupted copy counts as recognizing a pair. Blocking both once does not count as correct. State the effect of unresolved items; don't drop them from the denominator, because omitting them inflates pass rates.

## How evidence is kept

Each round pins the source revision, input digests, executor contract, reference-answer source, random assignment and statistics window. List facts, model interpretations and engineering proposals separately. Record retries and interruptions. When comparing cost, recompute under the same window, price table and metering unit. Local speed-ups need output-equivalence checks, same-method contrasts and repeated rounds. Report local CPU time separately instead of substituting it for end-to-end delivery time.

Audit or cache validity moves when dependencies change. Confirm the original records still hold and the reader is allowed to see them before reuse. Keep tuning samples separate from independent acceptance samples so evaluation stays unbiased. Keep live results and software replays separate; neither stands in for the other.

## Release and maintenance

Raw material stays inside its existing permissions. The public repository is generated from an empty tree with allowed fields only, using documentation addresses and synthetic objects. Refuse to move raw sessions, environment inventories, personal identity, secrets, raw business tickets, correlatable addresses, private links or original attachments with metadata into the commit history. Check text, images, archive members, file metadata and commit identity. When a small combination of samples can still identify a person, keep merging or withhold publication.

When a formal contract changes, say how old inputs are handled, who supplies new values, which consumers need to upgrade together and how to roll back. Templates and skills ship with the same version. Run positive and negative cases first, then replay the public steps from a clean directory. When revising a conclusion, keep the old reading recoverable and leave a single recommended entry on the home page.

## When there is reason to widen scope

An optimization needs one reviewable conclusion. At least name which build, which operation and which input were omitted, which independent facts still recover the answer, and what would invalidate that decision.

|Evidence|At most supports|Where the next rebuttal starts|
|---|---|---|
|Signature matches the source digest|The matching definition was found|Defaults, runtime injection, a same-name implementation or a wrapper changing use|
|Synthetic arguments pass the signature check|The call shape can be expressed|Real argument domains, call permissions and execution effects|
|Historical workbooks match row by row|Seen calls can be rebuilt from the record|Methods that never appeared, cross-version changes, dynamic inputs and branches without history|
|Executor and writer agree on arguments|Those inputs mean the same at both ends|Escaping, nulls, quote placement, reserved words and runtime sources|
|A test invoked a function|That function was called in this test batch|Paths without assertions, missed branches and different real inputs|
|Receive record and independent criteria agree|That request met the conditions in that environment|Environment moves, other executors and unseen business scenarios|

Before deleting a field that affects a decision, look for conflicts with the [intersection check](records.md). Keep the [measured counterexamples](../practice/limits.md) for cell read and restore alongside the positive cases. When sampling finds no difference, state the sample scope. Only when the domain is complete, constraint sources are checkable, every observation that affects the result is covered, and there is matching proof, can you state a universal conclusion inside that domain.

## Check the trial itself before acceptance

Keep one input that can make a candidate fail, then deliberately drop it and duplicate another correct input. If the new check still claims full coverage, it lacks an independent coverage list. Also try putting a known wrong choice and a sample without a reference answer in the same group, and check whether the report can name the known error and the unknown separately.

Report “every condition appeared”, “every pair of conditions appeared” and “every complete business state appeared” separately. The [four-change example](changes.md) shows the first two kinds of full coverage while the third exactly misses the only error.
