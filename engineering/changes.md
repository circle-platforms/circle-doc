# After adding a feature, what actually changes in the project?

English · [中文](changes.zh.md)

[Flow overview](README.md) · [Structure and algorithms](records.md) · [English instructions and Chinese disclosure](writing.md) · [Change review skill](../skills/parameter-binding/references/changes.md)

The device gained a “view connection pool” feature. The authoring assistant says it is unsupported. Should you update the manual, change MCP, change Python, or switch models?

First find one correct call confirmed by the product owner, then ask three concrete questions. Is it in the materials for the current build? What did the author actually receive? If you hand the correct parameters straight to the existing executor, can it finish as required and return a result that can be judged?

Those three questions often rule out most of the change. **Repair the first place the data is distorted, then follow every entry that consumes that data.**

The file entry points in this guide follow the [public Hub mainline](https://github.com/circle-platforms/circle-hub/tree/main). For a particular investigation, record the actual revision and read the code at that revision. Verify the deployed version, applicable contract and environment before using any capability. Every release, redeployment, resource change and device operation requires the matching authorization.

## 1　Check this table when a request arrives

|What you see|Evidence to collect first|Change first|Leave alone for now|
|---|---|---|---|
|The new command works on the new build, but is missing from the locked catalog|Device build, vendor definition, command catalog for that build|Authorized original definitions, sync configuration or product-pack producer|Model, Excel, common MCP|
|Knowledge has it, but the authoring assistant did not see it|Read results under the same identity, the brief and the message the model actually received|Knowledge path, version selection, retrieval, truncation or disclosure|Model weights, executor|
|The assistant saw two equally legal objects, yet often swaps purpose and source|Original wording, both bases, first answer and a known-correct plan|Links between actions and use sites, task brief, role instructions and examples|New tools, new services|
|Even a handwritten correct plan fails validation|Signature, validation site, received values versus allowed values|Decide whether the signature is wrong, a parameter role was never registered, or the validator is wrong|Raise model reasoning strength|
|Validation passes, yet the actual Excel parameters changed|Plan, cells, formals and values decoded on both sides|Workbook write path, template, reader and version compatibility|Knowledge base, model|
|Both readers can read it, but the real call cannot run|Executor method, dependencies, permissions, receive record|Executor implementation, environment capability or authorization registration|Add prompt compensation|
|After a service move it still picks the old host|Registration in the inventory, binding result, request target|The earliest layer that drops information among environment data, inventory producer or address selection|Write the new address into a skill|
|A live status needs to be read, and no existing entry can supply it|Data ownership, existing APIs, caller permissions, required freshness|Read-only query on an existing connector or component; add a component only when the duty is truly separate|Write the current value into long-lived knowledge|
|The same request runs again after redeployment|Original request id, receive record, task state and recovery logs|Dispatch, idempotency keys and state recovery|Regenerate the case|
|The call finished, but the criterion cannot tell good from bad|Results of a correct response and a wrong artifact under the existing checks|Add an observation channel, comparison capability or independent criterion|Raise retry counts|

The table states priority. One request may touch several layers at once. Adding cell selection, for example, needs Python that can actually take one cell, and a compiler that knows which cell, where to put it, and which later actions to stop when selection fails.

### Who should own a change

|Material or capability|Natural maintenance place|An easy wrong decision|
|---|---|---|
|Syntax, parameter ranges and feature licenses that a build begins to support|Versioned product definitions, command trees and the matching manuals. Structure and prose each have their own source.|Treat a vendor change as model memory and reuse it on another version.|
|Usage experience and verified limits for that version|Knowledge entries with source, applicability and revision. Experience without evidence stays a hypothesis first.|Replace signatures, permissions or execution proof with experience entries.|
|Device occupancy, registration, licenses and the actual build right now|Live reads from the authorization service and this run’s snapshot.|Write today’s state into long-lived knowledge or prompts.|
|Who is the target in one task, and which value stays fixed|Original description, task brief, use sites and judgments with evidence.|Turn one case’s choice into a global default.|
|How to pass, execute, retrieve and clean up|Function contracts, compiler, Python implementation and executor-side tests.|Rely on prompts to remind the model not to hit known executor bugs.|
|Shared queries, bookings and idempotent operations across users|Permission-controlled connectors or MCP components that keep call and effect evidence.|Let every client keep its own copy of shared resource state.|

Start the split with one question. **Without the model, given the same version and a verified correct plan, does it still fail?** For plans with external effects, answer from original records or a synthetic replay first. Without execution authorization, don't send a request just to make that judgment, because unauthorized live calls cause external side effects.

## 2　When to touch the LLM

Split “change the LLM” into parts. Engineers can run the four contrasts below first.

|Contrast|Change only this|How the result sets the next step|
|---|---|---|
|Hand in a correct plan|Temporarily replace model authoring with a known-correct plan; leave every other condition fixed|If it still fails, inspect the engineering chain. The handwritten plan itself needs an independent basis.|
|Supply the missing fact|Keep the original model and instructions; add verified materials for the matching build|If correctness returns, first ask why retrieval and the brief omitted the content. Don't treat stuffing the answer in as proof that the model understood, because that bypasses retrieval.|
|Rephrase the task|Leave materials, candidates, output shape and model fixed; change only one instruction or one example|Adopt the wording only after it repeatedly cuts the same class of error on unseen cases and does not raise false refusals.|
|Change the model or reasoning settings|Freeze input bytes, tools, budget and scoring. Change only one of model, reasoning strength or sampling per round|Compare first complete delivery, critical misplacement, necessary clarification, cost and time on independent business families. Keep the prior setup unless the gain is stable.|

**Change a standing prompt** when the same duty error recurs—for example, the author keeps treating action retention as criterion equivalence. **Change an on-demand brief** for facts about one build, one environment or one parameter—for example, only one file endpoint qualifies this time. **Change a tool description** when the material already exists but the author keeps picking the wrong read entry or confusing parameters. **Switch models** only after the first three and the program chain have been contrasted. Fine-tuning further needs authorized labels, a held-out set, a stable task distribution and a rollback plan.

No model can reliably guess which of two mutually exclusive user intents is right when the only remaining records share one old address. Add evidence that distinguishes them, or keep the item pending confirmation. Hub validates and records results; the model call stays in the client. Keep independent review separate from the producer’s own explanation rather than treating the producer’s account as the correct answer.

## 3　The device gains a feature module

Take “view connection pool” as the example. The feature names below are synthetic.

### 3.1　The device already has the new command, and the old execution path is enough

1. From product release materials, obtain the applicable build, license, command signature, parameter ranges, access level and output examples. If configuration can change, also obtain preconditions, the inverse operation and cleanup basis.
2. Compare the raw XML or product declaration chosen for the build, the produced command catalog, the manual and the actual brief. If the definition itself is missing, add the definition. If the definition exists but import dropped it, inspect the producer. If the catalog already includes it but the current account cannot see it, check access rights first.
3. On the new build, verify that the command appears, parameter bounds hold and legal counterexamples behave; on the old build, verify it is not opened early. Build contrasts for same-name overloads, wrong direction, missing required fields and illegal input that still needs to be rejected.
4. If the existing device-command method can already express, execute and observe the result, keep using it. Don't add one Excel function per new command or one MCP tool to Hub for each, because generic command execution keeps the surface small.

**File entry points.** Using the [FAMX product pack](https://github.com/circle-platforms/circle-hub/tree/main/packs/product/famx) as an example, start from the sources of `product.json` and `functions/sync.ts`, then inspect the products of `functions/command-tree.ts`, `commands.ts`, `manual.ts` and `producers.ts`. Other products enter through their own product packs. Only when a new syntactic construction cannot be expressed by the shared parser across products should you consider changing `packs/skill/command-tools/functions/modules/command-check/`. Product-specific senses stay in the product declaration.

**Bounds on knowledge updates.** Manual explanations and version applicability can be expressed as knowledge materials. Structured command signatures, permissions, effects and value domains come from their authoritative declarations. Knowledge reinjection needs a locked root, verbatim basis and a readable source. Reinjection records themselves do not rewrite originals or add capability to the executor.

### 3.2　The feature reads an identifier produced at runtime first

For example: “find a matching connection pool, read one identifier from it, then inspect details.” First check registered capture, cell-selection, register and value-passing capabilities. If those suffice, only orchestrate existing actions. The model can propose row-selection conditions, while compile-time authoring leaves runtime identifiers unbound instead of copying a previous round’s value.

If the executor can only return a whole text block, first decide how it will obtain reliable fields. Fixed tables use explicit columns, separators and row-selection conditions. When output has no stable structure, obtain a trustworthy structured source first. Don't pick the first row just to make a sample pass, because row order can shift across runs. Test zero rows, two rows, leading zeros, a legal value equal to the failure marker, and two consecutive identical identifiers. When cell selection fails, only the dependency graph and existing policy can decide which steps stop.

**用户披露**　“当前构建已收录查看连接池的命令。执行器只能返回整张表，尚不能按用例要求取出唯一编号。”

**模型输入**　`Use the selected build's command signature. Read the pool ID from the preceding observation. If the selection is not unique, report the missing discriminator. Don't reuse an ID from a previous run, because runtime identifiers are scoped to each execution.`

## 4　Excel gains an object, action or parameter

First locate whether the change lands in column E (object), F (method), G (parameters), H (save location), I (input) or check counts. E and F together make one method selection. The meanings of H and I also depend on the action type and cannot be treated uniformly as ordinary formals.

|Concrete change|What changes|Done when|
|---|---|---|
|Add another instance of the same device kind|Environment device inventory, booking scope and instance mapping. Reuse the existing object factory when it can produce the instance.|The workbook’s E column actually lands on the new instance; old instances remain selectable; reordering does not cross wires.|
|Add a new object kind|Executor object creation, registration, dependencies and licenses; export the method contract; then verify instances and capacity in the runtime environment configuration.|Existence, authorization, enablement and instantiability each have evidence. Empty environments and over-capacity each have a clear result.|
|Add an optional parameter to an old method|Python signature and default behavior, parameter types and roles, environment-passable range, G encode/decode, IDE display. If a legal optional was only never registered, add the declaration first.|Omission, null, explicit default, non-default and illegal values each have contrasts. Don't drop existing options just to save one parameter, because callers rely on them.|
|Add an ordinary F method|If the executor already implements it, confirm registration and enablement. If not, develop the Python method or script first, defining signature, input sources, output, failure and side effects.|The model can discover it, a plan can represent it, the real reader binds the expected formals, and the result can be judged independently.|
|Add new action semantics such as compare, cell selection or restore|Compose with old methods when they can express it. When a new cross-step relation is required, jointly change action structure, compile, read-back, executor and result checks.|Intact originals pass, while wrong prior references, direction, actual returns, counts, or cleanup targets are detected.|
|Prepare to add an Excel column|First prove existing columns cannot pass the value accurately. When a new column is truly required, design the template, format version, write path, read path, executor, compatibility checks and export together.|Old versions recognize incompatibility explicitly rather than letting an old reader silently ignore the new column.|

**Inspect files in this order.** Python entry points and real methods live in the delivered verification program and its framework. First verify the real installed version and source digest; don't guess from a same-named source tree, because local copies can diverge from what is deployed. Check the bound `runtime-contract@2`, `runtime-profile@1` and `test-bed-manifest@1` for this run, then enter the modules below.

|Behavior to verify|Current entry|
|---|---|
|Whether the executor declares, authenticates and enables|[Contract parsing](https://github.com/circle-platforms/circle-hub/blob/main/packs/workflow/case-compile/functions/runtime-contract.ts) and, in the same directory, `profile.ts`, `typed-contract.ts`, `typed-authority.ts`|
|How a plan represents and binds actual arguments|`slots.ts`, `binding.ts`, `blocks.ts`, `block-runtime.ts`, `cell-selection.ts` under `packs/workflow/case-compile/functions/`|
|G-column encode/decode and templates|`g-syntax.ts`, `workbook-rows.ts`, `workbook-template.ts` in the [workbook writer skill](https://github.com/circle-platforms/circle-hub/tree/main/packs/skill/runner-workbook/functions/modules/workbook-writer). Embedded copies are generated from the source.|
|Generation and independent read-back|`case-compile/functions/generate.ts`, `workbook.ts`, plus the actual Python read and call entry|
|What the author actually saw|`case-compile/tools/contract-lookup.ts`, `task-brief.ts`, `check-plan.ts`, then the tool results the client actually sent|

When releasing an executor, verify the program-file digest and the callable interface identity separately. Fixing an internal implementation also changes program bytes even when the public interface did not. Whether old workbooks can be reused follows that version’s compatibility rules and actual read-back. The executor injects prior results, credentials, and options that are explicitly forbidden to pass in; don't hand those fields to the model just because they appear in the Python signature.

**用户披露**　“新方法已登记，但这次预订的环境还没有开放它。当前脚本不能调用该方法。”

**模型输入**　`Use only methods enabled for this booking. Bind the selected method's arguments by role. Leave executor-supplied and prohibited fields unset. Compare the decoded arguments with the original request.`

## 5　The automation environment updated a service

The file service moved from A to B; A remains reachable. If the compiler still picks A, walk once along “actual registration → inventory bound to the booking → facts the author saw → workbook parameters → receiver.” Keep the two paths below separate.

### 5.1　The inventory can already express this service

Verify the service’s owning device, address, protocol, port, validity scope and evidence that the device actually provides the service. Update the registration through the environment maintenance flow, then re-read the revision that new runs will use. If the user only needs any qualified interface on the device, don't restrict it to follow a specific service, because other legal interfaces would be rejected.

**Service-qualified selection.** The [earlier address selection study](../practice/README.md) tested an explicit backend `service` condition. The current public source declares the selector in [plan lowering](https://github.com/circle-platforms/circle-hub/blob/main/packs/skill/command-tools/functions/modules/plan-lowering/index.ts). Verify that the installed authoring tool reads the condition and that the inventory bound to the run contains the matching service. A version predating the selector may ignore or reject it.

### 5.2　The registration entry does not store the service

The [user environment registration shape](https://github.com/circle-platforms/circle-hub/blob/main/packs/system/automation-platform/types.ts) declares service ownership, address, protocol and port. The [inventory producer](https://github.com/circle-platforms/circle-hub/blob/main/packs/system/automation-platform/inventory-document.ts) copies the registered services into the generated manifest and uses an empty list when no service was declared. Read the inventory bound to the booking and verify actual service availability separately.

When a required service is missing from the registration or its form cannot express the requirement, investigate in the following order.

1. Have the environment component declare who can register and read a service, along with device, transport protocol, port, address, and revision. Match addresses to the source contract; don't guess identity from a display name, because labels are not authoritative identifiers.
2. Synchronously check the component’s registration input, read-back, storage and inventory production. Prefer `types.ts`, `store.ts`, `mcp-server.ts`, `inventory-document.ts` and `environment-documents.ts` under `packs/system/automation-platform/`. Change only the parts that truly lack an entry.
3. Check how `hub/server/assemble/environments.ts` publishes the inventory, and how `hub/dispatch/environment-binding.ts` and `executors.ts` bind it to a booking. Re-read this inventory under the user’s real identity, and verify other users’ invisible scopes.
4. Check `case-compile/functions/manifest.ts`, `bed.ts` and `packs/skill/command-tools/functions/modules/plan-lowering/index.ts`. If the last address-selection step already dropped protocol and port, adding data alone is not enough.
5. Only after independent operation is authorized, use receive records to confirm the request reached B. When the request body is still A, verify it was not swapped by mistake. Separately test unregistered, multiple distinct addresses, duplicate registrations, swapped ports, swapped protocols and list reordering.

A missing registration does not prove the service does not exist. If the original rule allows reusing the author’s address with disclosure, follow that rule. If the task requires a unique registration, keep the use site unresolved. Revise at the source; don't edit frozen run files directly, because edits break digest provenance.

**用户披露**　“这次预订的清单里有两张服务器接口，没有文件服务的登记。尚不能确认下载请求应发到哪张接口。”

**模型输入**　`A server interface alone does not establish a service endpoint. Use the registration bound to this run. Preserve literal data even when its spelling matches the old host.`

## 6　Hub or an MCP service is redeployed

First separate what changed. Deployment finished, the service is discoverable, users can use it, and started tasks can continue are four different checks.

|Change|What actually needs handling|Verification and rollback|
|---|---|---|
|Same version restart; address and permissions unchanged|Verify process identity, health, workflow version, storage and unfinished tasks. Don't change prompts for a restart, because prompts do not fix process state.|Query effects that already happened for the original request. Without a receive record, don't redispatch, because the original request may have already run.|
|Address, certificates, identity or access scope changed|Change authorized connection configuration, trust or authorization bindings. Check whether clients still cache the old connection.|Check discovery and read-only calls under a real user identity; also test unauthorized identities. Verify that restoring a prior valid configuration does not widen permissions.|
|Tool name unchanged; parameter or return semantics changed|Inspect callers, structural validation, text consumers and retry rules one by one. When old consumers cannot understand correctly, design compatibility and version switching first.|Test old clients reading new results and new clients reading old results separately. Keep the old entry until old tasks finish when needed.|
|Workflow or skill content updated|Upgrade by pack; verify the installed version, local tool digests, embedded copies and the versions used by old and new runs.|Locked runs keep the original revision. Fixes to published packs use a new version; don't overwrite old content, because prior runs reference published digests.|
|Product pack or knowledge updated|Verify product, build, knowledge path, references and the actual input of new runs. Whether a pack release needs a sync depends on whether the source or producer changed.|Don't clear every cache when only unrelated catalogs changed, because broad invalidation discards valid state. When related entries change, check actual input comparison results.|
|External system or execution program updated|Check connector resource bindings, execution program files, interface identifiers, registration, booking and read-back permissions.|That a new service is reachable does not mean old workbooks are compatible. Verify that the real reader binds old calls correctly; otherwise keep the old program or recompile for the new version.|

When a current workflow restarts in the same directory, it [compares inputs](https://github.com/circle-platforms/circle-hub/blob/main/hub/runs/engine/inputs-now.ts). **A started run** and **restarting one compile in an old working directory** are two different things. When old and new inputs differ, check whether the old work was closed and a new run opened, and preserve old deliveries and actual effects. Don't treat an Excel file still in the directory as proof that this run finished, because it can be left over from an earlier attempt.

For a compile divided into scopes, the [schedule](https://github.com/circle-platforms/circle-hub/blob/main/packs/workflow/case-compile/functions/compile-schedule.ts) records completed deliveries and selects the current scope. The [workflow](https://github.com/circle-platforms/circle-hub/blob/main/packs/workflow/case-compile/workflows/compile-flow.js) can hand a redispatch request back to its main agent with the arguments for resuming. Check the sealed inputs, completed delivery receipts and the position that was resumed. Each finished scope and its actual execution remain part of the final delivery evidence.

### Where MCP lives

The common main endpoint `/mcp` has six tools. Adding one command for a product does not require adding another tool on the main endpoint. When a common interface truly needs to change, inspect `contracts/src/tools.ts`, the related owner contracts and callers first, then let the generator update products.

If an existing environment component can own the query or registration, change that component’s own tools and permissions. Evaluate a new component only when it has independent state, access boundaries, external side effects or a release lifecycle. For example, allocating and reclaiming shared resources across tasks needs ownership, concurrency, timeouts and recovery. Splitting one line of text on a declared separator is enough for an existing pure function.

Hosted components expose their own capabilities at `/components/<id>/mcp`. Inspect [component assembly](https://github.com/circle-platforms/circle-hub/blob/main/hub/server/assemble/components.ts), discovery, authorization, state persistence and audit. Code that needs a device driver, specific Python dependencies or jump-host network rights stays on the execution side; don't push those dependencies into the common Hub, because core Hub stays independent of execution-host drivers.

### Places to verify before and after a release

|Content|Maintenance entry|Common miss|
|---|---|---|
|Recompose and authoring roles|`packs/workflow/case-compile/functions/subagent-roles.ts`, `tools/task-brief.ts`, `functions/authoring-brief.ts`|Only edit generated `agents/*.md`, or only edit a template without checking the final message.|
|Embedded skills|Change the skill source module and pack version first; check every consumer’s `embeds`; sync generation and manifests.|Only update the site skill while the workflow still carries an old copy.|
|Compile pack|`case-compile/pack-files.ts` owns the version; `tables/plan-ir-notes.json` and the matching structures provide field notes.|Hand-edit `pack.json` or derived docs that the next generation overwrites.|
|System connectors|System packs and existing resource bindings|The system pack was released, but resources still point at the old version.|
|Execution programs|Real program repository, install package, `kit.json`, executor registration and dependencies; Hub’s distribution entry is `hub/server/assemble/program-kits.ts`.|Only change a local image without proving which version the environment installed and loaded.|
|Knowledge sources|Product-pack sources, producers, build selection and knowledge tree|Only change prose without verifying the structure and quotations a new run can read.|

Concrete operations follow the [pack edit guide](https://github.com/circle-platforms/circle-hub/blob/main/docs/edit-pack.md), [compatibility notes](https://github.com/circle-platforms/circle-hub/blob/main/docs/compatibility.md) and [hosted component notes](https://github.com/circle-platforms/circle-hub/blob/main/docs/components/09-hosted-components-and-records.md). This guide does not perform those operations.

**用户披露**　“服务已经恢复。上一轮有一份请求已受理，尚未取得结果。本轮没有重复发送。”

**模型输入**　`Read the receive record for the original request before retrying. A restarted service does not establish that the earlier request had no effect. Keep the original run and artifact references separate from the new attempt.`

### After a change passes review, in what order does it take effect

The following describes order only. The current review does not publish task packs, sync live knowledge or restart services.

1. **Lock the old behavior.** Record the old build, interface, packs, executor and knowledge revisions, plus one correct sample and one wrong artifact that should be rejected. Keep original requests and receive records for unfinished work.
2. **Prepare the consumer first.** When a new method is required, make the execution side capable and prove the version first. When a new field is required, make every required reader recognize it first. For incompatible contract versions, isolate old and new runs and name the switch point.
3. **Then allow generation.** Update approved registrations, capability declarations, environment configuration and packs that use them. Regenerate embedded modules and verify install digests. Disclose new options to the model only when new runs can consume the new shape.
4. **Read back from real readers.** With a new run, check the inputs actually locked. With an old task, check the original receive record and recovery path. That a client can discover a tool proves discoverability only; still verify result content and allowed operations.
5. **Stop widening scope when criteria are unmet.** Withdraw visibility of the new capability and follow the approved version recovery path. Don't overwrite published packs under the same version name, because existing runs pin those versions. Actions that already happened are checked against their original credentials; rolling back a service cannot erase them.

## 7　How much to disclose to the model

A standing instruction states only cross-task judgment rules. Ports for one environment, current candidates, version differences and failure evidence arrive with the task. Full manuals are read on demand. Permissions and refusal conditions are enforced by the program. Put the following into existing task briefs and reference fields; don't add another transport format, because existing schemas already carry them.

```text
Task: [one decision and its scope]
Source: [author's exact words and reference]
Available: [applicable build, signature, runtime capabilities and source references]
Already resolved: [facts the program has established]
Still open: [one choice the evidence cannot settle]
Output: [existing schema and the evidence required for this choice]
Stop when: [missing observation, explicit refusal or authorization boundary]
```

When the program has already fixed the protocol, you can write `The selected method fixes the transport. Choose only the service role supported by the source.` If the program does not guarantee that, delete the first sentence. Verify which fields the model actually sees from the message the host sent.

Users need only the current result, the affected scope, and the decisions that truly require them. Don't forward full model prompts, secrets, restricted object identities, internal paths, or candidates they aren't allowed to see. Wording changes only when state changes. Keep reading a manual, permission to call, accepted, sent, response received, and formally passed distinct.

## 8　Hand in this table for every requirement review

The rows below fill a hypothetical file-service move for the team to rewrite. Keep proposals, capabilities already present in a new version and actual execution results apart. Write “pending verification” in cells without a receive record.

|Review item|Example|
|---|---|
|What the user preserves|Download requests follow the file service. Query values and body stay literal.|
|The first missing fact|User registration can record interfaces; the produced inventory does not store service relations.|
|What changes this time|If this entry is confirmed, change the environment component’s registration and inventory production, and verify whether the workflow consumes the service condition.|
|What stays unchanged this time|The file operation itself, the original body, the main MCP tool set, the model and the comparison method.|
|What the model needs to know|Readable endpoints for this run, the selection basis and any still-missing discriminator. Without an endpoint, don't say the service is unavailable, because missing registration does not prove downtime.|
|Positive and negative cases|Move, two ports swapped, two candidates, unregistered, body-only edit, same role renamed.|
|Execution premises|Isolation environment, scope, permissions, run identity, receiver and rollback conditions are all verified.|
|Acceptance and rollback|Check inventory, arguments, receiver and body item by item. If old workbooks are incompatible, stop widening scope, keep old runs and roll back per the approved plan.|
|Current conclusion|Design review complete. Deployment, execution, receive and formal judgment remain pending verification.|

When a change touches several layers, name an owner and a read-back evidence path for each. The author owns original intent and references; the product maintainer owns declarations; the environment maintainer owns registration; the executor maintainer owns arguments and effects; the service maintainer owns access and receive records; the independent accepter owns final verification. One person can hold several roles, yet cannot derive both the correct answer and the verification result from the same candidate output.

## 9　Four changes arrive together: which information can be read later

Suppose the device added a new query, the Excel executor needs to take one cell from the result, the file service may already have moved, and Hub may already have accepted the same request before a restart. In review someone asks: a dozen records all point at the same address—can the service location be dropped from the input?

Limit this decision to “what should happen next.” The table below is a **synthetic specification**; every combination has equal weight. A request already accepted before the restart looks up the original receive record first. A new request checks the device first, then the executor. Only when both are available does the current target need to be known.

|Condition to distinguish|Two values|Where the basis comes from|
|---|---|---|
|Device feature|Confirmed missing, available|Build and applicability|
|Cell-selection method|Confirmed missing, available|Registered executor capabilities enabled for this booking|
|Request|Accepted pending recovery, fresh|Original request identity and acceptance record|
|Service target|A, B|Valid service registration|

“Missing” here already has clear evidence. When the inventory cannot be read, permission is absent, or a receive record is temporarily unavailable, don't mark it as “missing,” because unknown states are distinct from confirmed absence; real flows check them separately.

### An error that is easy to miss

Deliberately make the candidate always pick A when the service needs to be read. It answers correctly in 15 of 16 cases. The only miss is the combination where the device and cell-selection method are both available, the request is fresh and the service is at B. That cell is exactly the path a user takes the first time after a new feature ships, the executor upgrades and the service moves together.

Replace that sample with a repeated record whose target is A; the row count is still 16. Take any two fields: all four pairings appear. None of the 24 pairwise combinations across the six field pairs is missing. The full input still covers only 15 kinds. The checker reports the first gap as `[1,1,1,1]`, counting from 0 in each field’s candidate order in the table—exactly the case where all four conditions take their second value. Looking only at row count and pairwise coverage easily lets this mis-send through.

If you put the missing B back and change the candidate to the correct B, does that prove the service location can be dropped? Still no. Both sides answering correctly is exactly why they need two different answers. After dropping the service location, the remaining input is identical and the two requests can no longer be told apart.

### The cheaper engineering approach

Keep the full decision basis and read by branch. The column below counts how often each field is read in this example. The test recorded field access directly; it did not call Hub, a model or a device.

|Check order|Reads /16|Decision made on the spot when the condition holds|
|---|---:|---|
|Original request state|16|8 times look up the original receive record first instead of redispatching|
|Whether the device supports it|8|4 times state that the current build lacks the feature|
|Whether the executor can select a cell|4|2 times state that this environment has not enabled the required method|
|Current service location|2|1 time pick A, 1 time pick B|

The four fields admit 15 ways to keep a subset that drops at least one field. After enumerating all of them, every way has a conflict. Branching reads, however, produce the matching reference decision on all 16 inputs. The four fields are read 30 times in total; reading all four every time would be 64. These counts are field accesses on synthetic records; they do not convert into a reduction of live queries, tokens or elapsed time.

For this requirement, an already-accepted request need not be replanned by the model. When device capability and cell-selection capability already have structured conclusions, the program uses them directly. In the last two cases, if the service role and endpoint are both clear, the program can select the address. Only when the role is still ambiguous does it hand the original wording, candidate differences and missing evidence to the model.

**How to recheck.** The [16-row synthetic contrast](../examples/change-matrix.json) keeps the deliberately wrong B. In the example, `request=resume` means the original request is already known to have been accepted; service names A and B are only symbols. Running the command below is expected to exit with status 1 and report 1 conflict among 8 groups. Output indexes 14 and 15 point at the last two rows. The actual choice at index 15 also violates that row’s original requirement.

```sh
node skills/parameter-binding/scripts/check-reduction.mjs examples/change-matrix.json
```

The [matching test](../tests/reduction.test.mjs) also checks cases where one item is dropped while another is repeated, a whole group is missing, and missing materials and wrong choices occur together. Don't apply this example’s two-value table directly to another business, because another workflow can have different states and exceptions. First write the states and exceptions that business allows, then decide which fields can be read later.

### Is 30 really the minimum?

Looking only at this table, there is an exact answer. Assume every input has equal weight, only one field is read at a time, every field has the same cost, data is fixed during one decision, and there is no extra information. The task only asks for the next step. Any correct algorithm reads at least 30 times in total to finish all 16 inputs.

The proof works backward from the last step. There are two fresh requests where the device and cell-selection method are both available; they differ only in A versus B. If the algorithm skips the service location in either of those cases, it gives both inputs the same answer and is wrong at least once.

Repeat that check for each field. Fix the others and flip only this field. If the correct answer changes, the algorithm needs to read that field in both cases. The four unavoidable read counts are 16, 8, 4 and 2, which sum to 30. The branching strategy above uses exactly 30, so it meets the lower bound. The [test](../tests/reduction.test.mjs) also independently enumerates which field is read first and what is read next after each distinct value; the result matches.

If a product manager changes the requirement to “for a new request, list every missing item among device and executor capabilities,” the conclusion changes at once. When the device lacks the feature, the executor still needs to be checked. The prior strategy under-reports the second missing item on two inputs. The new lower bound is 16 + 8 + 8 + 2 = 34 reads.

|Required deliverable|Minimum field reads that satisfy it|When checking may stop|
|---|---:|---|
|Decide the next step|30|As soon as the first basis needed to decide the next step is found|
|For a new request, list both capability gaps completely|34|After both capabilities are verified; stop if either is missing|
|Obtain executable authorization|This table cannot compute it|Authorization, booking validity, request state and other extra inputs are still required|

If all four facts come from one document, one read can supply everything. Splitting that into several MCP calls may instead add waiting. Prefer taking fields on demand inside an existing snapshot. Only same-scope call and timing records can prove a live speedup.

### If a field can be used later, can it also be fetched from the server later?

Suppose that before a change the device and cell-selection method are both available and the file service is at A. After the change the device no longer supports the feature and the service moves to B. If you first read the old device capability and then separately look up the latest service location, you get “read at B.” The old version only allows going to A; the new version does not allow starting this read. Both queries may return the truth, yet together they produce an action neither version allows.

Take the 8 fresh-request cases from the table above and let the before and after states each cover those 8. Assume there is only one wholesale switch between the two reads, keep the old device and executor capabilities, and read the service location from the new state. The 64 ordered combinations yield:

|Combined decision|Combination count|
|---|---:|
|Allowed by both before and after states|22|
|Allowed only before the change|34|
|Allowed only after the change|2|
|Allowed by neither|6|

The 6 counterexamples have a specific shape. Before the change both capabilities are available and the target may be A or B. After the change the target moves to the other place and at least one of the two capabilities disappears. Two old targets times three capability changes is exactly 6. This enumerates synthetic states only; it does not measure live change frequency. Even when a decision held only under the old version, that does not prove it still has execution authorization now.

Write this boundary into the requirement at review. **Evaluate a plan against one compatible set of revisions. Before execution, recheck conditions that still need to hold under current authorization.** If the source supports locked reads, later fields continue from that revision. If only the latest value can be read, compare revisions and dependencies of the related sources; when compatibility cannot be confirmed, refetch the affected set of facts together, or state that it is still unresolved. Don't stuff a new address back into an old plan and send it, because mixed revisions can produce an action neither version permits. When a receive record already exists from before a restart, recover under the original request first instead of recomputing to send again.
