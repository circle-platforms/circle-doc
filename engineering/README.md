# Engineering guide: from one source sentence to one verifiable operation

English · [中文](README.zh.md)

[New features and upgrades](changes.md) · [Structure and algorithms](records.md) · [Model instructions and Chinese disclosure](writing.md) · [What to give a model and what to ask it](disclosure.md) · [IDE](ide.md) · [Acceptance and release](evaluation.md) · [Developer skill](../skills/parameter-binding/SKILL.md)

A case writes `192.0.2.8` twice. The first time it sends that text verbatim; the second time it only illustrates how to download a file. When changing the compiler, ask first: “when may these two sites become different values?”

In this guide, rules state the condition and consequence directly—what a conclusion requires or what breaks if a step is skipped—rather than relying on RFC-style modal keywords. Names in the tables identify responsibilities rather than required modules: an existing system can combine several duties in one function or split one duty across processes. Keep existing protocols, identifiers, vocabularies, and review records; don't add services, tables, or states just to mirror a table layout.

For a concrete change today, start with the [change guide](changes.md). It covers maintenance entry points and acceptance for device capability, Excel objects and methods, environment services and Hub deployment.

## Who decides what

|Question|Who can answer|When the basis is not enough|
|---|---|---|
|Which formals a command allows, and which column a field is in|The program, against a locked version|List unrecognized constructions; don't guess a signature, because a guessed signature can misbind arguments|
|What “it” refers to as a service, and which action stays unchanged|Model or person proposes an interpretation with a source quotation and a condition that would refute it|Keep disagreements that could change the plan|
|Which candidates in the environment meet the conditions|The program, against an authorized snapshot|Separate no registration, missing access basis and mutually exclusive requirements|
|Where this request went, and what the body was|Actual receive, execution and read-back records|State the last fact that can be verified|
|Whether it formally passes|An authorized judgment and acceptance process|Report only the intermediate results obtained so far|

**Rejection needs an explicit basis.** For example, a fixed signature that requires two arguments and receives one can name the missing item. If the environment has no registration for a service, at most you can say that no service address can be chosen from this inventory. If old rules allow keeping the author’s address with disclosure, keep doing so. Only when the task requires selection from registered services and current material cannot complete the binding does that binding stay unresolved. When the user explicitly wants to test illegal input, keep the negative goal.

## Twenty check points

The walk-through follows the download-and-echo example. Numbers help reviews locate a step. Each row ends with a trial that can overturn a wrong implementation. Tools that do not attach an executor stop at the steps they actually own.

### Prepare and scope

|Step|Inputs obtained|Processing and delivery|How to find faults|
|---|---|---|---|
|01 Lock scope|Session authorization, original request, existing tasks|Select objects you may handle; fix task, revision, capability and inheritance|Same-named files with different bytes remain distinguishable inputs|
|02 Read the original|Mindmap, ticket, script or sheet|Keep the original; parse nodes, parent/child, order, negation and quotation coordinates; record pre/post normalization|Swapping sibling nodes leaves numbering and quotations intact|
|03 Fix the environment|Booking, build, signatures, runtime config, resource inventory|Check scope against actual execution capability; deliver config references valid at one moment|Same version name with different content invalidates the cache|
|04 Confirm premises|Dependency notes, manuals, user rulings|Mark satisfied, clear violation and missing-material conditions with separate bases|An unregistered file in the inventory does not imply the file is absent|

### Recompose and author

|Step|Inputs obtained|Processing and delivery|How to find faults|
|---|---|---|---|
|05 Split actions|Source text, quotations, preconditions|Build action identity, dependency, order, repetition, expectation and cleanup|When two same-named actions swap, dependencies still point at the right instance|
|06 Interpret parameters|Actions, reference sites, bases that allow change|Recognize fixed payload, environment resource, historical object, prior result and still-open use|Same value as payload and download host: only the host may follow the service|
|07 Parse format|Build version, command tree, function signatures, executor capability|Choose syntax and overload; decode actuals; keep unconsumed options and subfield positions|A URL inside a string: parsing only the outer command does not prove the target|
|08 Evaluate|Each use site, candidate sources, constraints, scope|Filter candidates that meet explicit requirements; keep object identity; recheck cross-argument relations|Swap only the service port: the target follows the named service|
|09 Arrange resources|Plan, bookings, prior results, release conditions|Bind create and use; separate concurrent exclusion from reuse after release|Two creates returning the same id: the second read still traces to the second create|
|10 Write criteria|Author expectation, output channel, actual compare ability|Name compare object, relation, expected source and needed observation. Record unsolvable or not-yet-known reasons|One extra character at the end of the response body fails a full-equality check|
|11 Independent review|Original basis, candidate plan, restricted review material|Separately review whether actions are kept and whether criteria can tell right from wrong. Bind findings to a concrete revision|Changing only the assertion may leave actions unchanged; an old criteria review cannot stand in|
|12 Recompute before submit|Reviewed plan, locked material, executor definition|At the accept boundary recompute references, arguments and constraints; return locatable problems or an accept record|Changing one field after approval surfaces dependent changes|

### Artifact and execution

|Step|Inputs obtained|Processing and delivery|How to find faults|
|---|---|---|---|
|13 Merge and read back|Accepted plan, sheet recipe, generator version|Write the actual file, then read back by row, column, type and argument position. Keep the action-to-cell map|A wrong row with unchanged total rows still locates that row|
|14 Check before dispatch|Artifact digest, bookings, executor version, evidence-read permission|Check execution conditions and receive-record read ability only inside the agreed scope; list what is not covered|Legal arguments with an executor that lacks the option are not “executable”|
|15 Submit and receive|Request identity, actual arguments, receive records|Submit under idempotency rules. Acceptance, actual send, receive and return live in separate records|After a lost response, query by the original request first; don't resend on local timeout alone, because the first dispatch may have landed|
|16 Judge and accept|Receive evidence, return values, criteria, accept authority|Compare original requirements with actual results; register executor conclusion, review opinion and formal decision separately|Executor pass with unclear evidence ownership leaves the formal conclusion undecided|

### Rework and delivery

|Step|Inputs obtained|Processing and delivery|How to find faults|
|---|---|---|---|
|17 Locate drift|Layered records, first inconsistency, success contrast|Trace from the original action to the earliest field that differs; separate fact from attribution hypothesis|Seeing an old IP: first check whether the model output a number or a reference|
|18 Rework by dependency|Changed items, old evidence, budget, effects that already happened|Recompute only what is affected. Keep each round’s submit, completed actions and restore boundary|A later round that did not dispatch preserves an earlier round’s real effects|
|19 Deliver|Files, per-item results, gaps and accessible evidence|Answer the user’s question first, then list the actual denominator, failure sites and still-missing material|Counting only delivered requests drops actions that never left|
|20 Release and retain|Resource ownership, retention requirements, metering window|Release only resources this run may release; keep needed credentials and same-window cost|Prior bookings stay intact when releasing this run’s temporary resources|

## How to start in an existing project

Pick a use site that already has a counterexample. Write the old implementation’s inputs, outputs and error conditions into the [acceptance protocol](evaluation.md). If two inputs with different requirements become identical after a step, check at that step which information was dropped. See whether existing fields can express it. Only then extend the protocol, and say how old records are read, who consumes them and how to migrate.

Run a [field-deletion check](records.md) first. If two executions look the same only because an option was dropped, don't merge them on that basis, because the dropped option can change behavior. Use the [independent-reader contrast](../practice/limits.md) for what happens at the end. Check originals and corrupted copies separately.

When there is no evidence that a prompt changes model behaviour, leave it in the review draft. When no state needs distinguishing, don't add a branch, because unused branches complicate maintenance without helping readers. For constraints a program can verify, accept with counterexamples. For parts that still rely on people or models to interpret, record their bases and disagreements, and evaluate separately on unseen tasks.

## How much of the guide’s examples came from measurement

An earlier guide split the work into 62 modules. The 20 steps above reorder by what a reader does; they are not 20 system states. The table counts evidence sources for the original modules. 30 cards with excerpts read back from 16 different originals. An excerpt only supports that the matching action happened; it does not replace acceptance for the whole module.

|Stage|Modules|Original excerpts|Summary or locate|Interface examples|Candidate examples|Design suggestions|
|---|---:|---:|---:|---:|---:|---:|
|Prepare and book|10|7|1|2|0|0|
|Case recompose|8|4|0|3|0|1|
|Script authoring|17|5|1|6|3|2|
|Script merge|6|6|0|0|0|0|
|Test execution|8|5|0|1|0|2|
|Failure analysis and rework|7|2|2|1|0|2|
|Delivery|6|1|2|2|1|0|
|Total|62|30|6|15|4|7|

The [compilation experiment](../practice/README.md) only validates one argument path from steps 8–13. Who recognizes the service requirement at step 6, and whether step 15 actually delivers, still need separate validation.
