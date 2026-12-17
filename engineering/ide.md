# Where the IDE should place the cursor

English · [中文](ide.zh.md)

[Flow overview](README.md) · [Fields](records.md) · [English and Chinese wording](writing.md)

Suppose the user wrote the following request at step three. The sample addresses are in the documentation range.

```text
GET http://192.0.2.8/sample?text=192.0.2.8
```

When the cursor is on the host, list the file service and the endpoints available this time. Move it to the query value and show “send as written”. Do not offer “replace every identical address in this text” as the default fix. Without a use for the value, show the original text and the actual arguments first; do not guess whether it is test data or an address.

## Four things a reader can do

|Action|Where values come from|Expected result|Counterexample|
|---|---|---|---|
|Hover|Original action, concrete use site, signature, scope|Current value, use, who decided it, which material it came from|Two sites with the same value must not show the same basis|
|Complete|Syntax position, environment capability, explicit constraints|List legal candidates and sources first. When several remain, say what distinguishing condition is missing|Do not mark the first-ranked candidate as uniquely correct|
|Preview a rewrite|Changed fields and the dependency graph|Side-by-side before/after, preserved payload, criteria and reviews that would break|Changing only the target host while also changing query encoding must be visible before submit|
|Locate a failure|Actual file, runner arguments, receive records, criteria|From the wrong result back to the earliest action and field that left the requirement|Without a receive record, the cursor must not jump to invented response content|

## How diagnostics are graded

**Clear violation.** The chosen signature is missing a required argument, or the target names one service and the parse resolves to another known service. Reject only when the authoritative contract covers that case. The rejection names the location, the value received, the allowed conditions and the basis. Negative tests also check the allowed input channel.

**Missing distinguishing basis.** The user requires a unique service, but the inventory has two different targets. Return the unresolved use site and the least information that would separate the two. If an old case still has an unverified original value and the project allows keeping it, disclose that and continue under the old rule; do not add a gate on your own.

**Insufficient observation.** Echo of the body can only see status, or the check language only supports positive containment. Show the author a false-accept counterexample and the missing observation. Do not lower the check to something easier to pass and call that a fix.

**Pass.** State whether what passed was syntax, argument constraints, artifact read-back, device behaviour or formal acceptance. Steps not covered keep their own status.

## A full diagnostic example

```text
第 3 步 · 下载样例 · 请求主机
当前值    192.0.2.8
要求      文件服务，TCP 80
登记      192.0.2.40
调整      只修改主机，查询值仍为 192.0.2.8
影响      重新生成第 3 步，重新核对它的参数和检查条件
```

This suggestion holds only when the registration comes from a valid snapshot, the requirement is confirmed, the endpoint is unique and the reader may see the values. If the inventory only proves that a machine exists, do not show this definite fix. Wrong direction, whole-row replace, dropping assertions and silently changing the service are not quick fixes.

## Implementation notes

The editor and the final receiver share the same syntax, types and constraint implementation. Incomplete structure may stay during editing; submit re-parses under the same version. Asynchronous diagnostics bind to the input revision so old results do not overwrite new input. Write-back follows the structural path of the use site, keeps original escaping and encoding, re-parses after the change, then compares actual arguments.

Show each acceptance record once. Expand the original command, the model’s claim and the program’s observation under permissions. Hand unknown options to the actual runner contract. Without a capability list, state what was not checked.

## How to tell whether the IDE helps

Pair the same problem’s original with a deliberately broken copy. The original should pass; the broken copy should be located at the right argument. Changing an unrelated space, when both parses yield the same arguments, must leave the resource conclusion the same. If signature checking also owns raw bytes, signature verification or command echo, verify those two texts at the matching layers.

Record correct keeps, false blocks, false accepts, the share of locations that hit the right field, and the share of repairs that still meet the original goal. Separate location trials from real-user repair time. Many warnings from a static checker do not by themselves prove the IDE helped.

## What the editor can ask less often

When a version’s call method already pins transport and port, the editor may show the values derived from that method and skip a duplicate fill-in. First verify that the restriction really comes from the current method; do not guess from a device name or a common port. If the same method still allows other ports, keep the parameter choice.

When the user types `A,B`, the preview should say which positional argument or which keyword it enters. If the writer reads `prompt = A,B` while the executor’s second item is the whole string `prompt=A,B`, put both readings side by side at that use site. Do not silently switch to positional arguments; omitted earlier items can shift positions.

On cell read, keep status separate from the text taken out. When a legal value happens to equal the failure marker, still treat it as a success value. If two rows were selected, record the step that produced the failure, check which later actions depend on it, and keep execution conditions for other independent actions. See the [contrast of the two collisions](../practice/limits.md).
