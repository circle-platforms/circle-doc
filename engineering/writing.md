# English instructions and Chinese disclosure

English · [中文](writing.zh.md)

[Flow overview](README.md) · [How to disclose on upgrade](changes.md) · [IDE](ide.md) · [Skill entry](../skills/parameter-binding/SKILL.md)

The user asks “where did it go?”, and the screen shows “plan validation passed”. That sentence can be entirely true and still miss the question. Find the receive record before writing copy. If you only have the plan, say who the plan selected and which receipt is still missing.

## Separate the audiences first

Internal implementation, identifiers, comments, model instructions, tools and field descriptions use precise English. Operations, status, errors, UI labels and delivery reports that members or admins see use Chinese. Original citations, commands, device output, protocol values and fixed markers parsers depend on stay as they are. Chinese and English share the same facts and permission scope.

The Chinese column in the table below is for developers to check intent. Do not show whole internal instructions to users. Square brackets mark placeholders to replace when writing; do not hand unfilled templates to the model.

|Place|English standard shape|Chinese review focus|
|---|---|---|
|Skill entry|Use this skill to [action] when [trigger]. Stop after [observable result].|What the user needs done, and what result is enough to stop.|
|Tool description|Use [tool] to read [evidence] for [scope]. Return [result] with [reference].|Which material can be read, and whether there is an external effect.|
|Parameter description|[Field] identifies [object] within [scope]. Read it from [source]. Omit it only when [condition].|Name, source, scope and when it may be omitted.|
|Model duty|Decide whether [criterion] holds for [candidate]. Cite [evidence]. Leave [other question] to [owner].|Only the question in this round’s duty.|
|Ambiguity|If [evidence] cannot distinguish [options], preserve [facts] and identify [missing evidence].|Where candidates match, and what would separate them.|
|Submit a result|Return [declared shape]. Cite the source of each claim. Keep observations and proposed changes separate.|Stay inside the declared contract. Place observation, interpretation and proposal apart.|
|Reject a parameter|At [path], received [value]. Expected [constraint] under [rule].|Location, disclosable actual value, acceptable values and rule source.|
|Execution receipt|Report [observed event] for [request]. Do not infer [later event] from this receipt.|Which step is proved, and which still has no evidence.|

## The same example written for five roles

### Recompose

```text
Link each use to its source action. Preserve the exact payload and its expected echo.
Identify which host follows the current file service. Cite the words that support the distinction.
If the source permits more than one target, state what would distinguish them.
```

### Author

```text
Read the selected signature and the runtime contract. Bind the destination to the authorized service.
Keep the payload literal. Record where each argument will be written.
If the request requires a unique endpoint, check that the declared constraints select one.
```

### Scenario review

```text
Match each source action to a step in the candidate. Check order, repetition and negation.
Cite any missing or extra action. Report only the questions assigned to this review.
```

### Criteria review

```text
Name the response channel and the comparison required by the source.
Give a response that would pass the proposed check and violate the original expectation, if one exists.
If the evidence is incomplete, identify the missing observation.
```

### Failure analysis

```text
Locate the earliest verified difference between the requested action and its execution.
Cite the affected argument and the corresponding record. Give one observation that would refute your explanation.
Keep the original result intact.
```

Write the English verb and object first. Use read for the source, compare for two values, verify for an explicit condition, and say what is missing when evidence is absent. Do not replace a checkable condition with ensure correctness, handle properly or be careful. The model may submit only what existing protocols allow.

## What users should actually read

|Verified situation|Chinese wording|Easy misreading|
|---|---|---|
|A read is still in progress|正在读取用例。|Do not write a queue as if it were already executing.|
|The task was accepted and waits for an external decision|等待判定中。|Do not write it as already passed.|
|A required port is out of range|第 2 步的服务端口填了 70000，允许填写 1 到 65535 的整数。|“Parameter error” alone cannot locate the fault.|
|Two candidates both fit|文件服务有两个符合要求的地址。用例没有指定要访问哪一个。|Earlier sort order does not prove a better fit.|
|An original value is kept but its use is not yet verified|第 2 步保留了原地址。现有清单无法确认它是否提供文件服务。|Do not write unknown as unreachable.|
|The runner rejected explicitly|第 1 步在发送前停止。运行器不支持选项 `-i`，第 2 步未运行。|“Did not run” needs an explicit record.|
|Only the receiver’s record exists|服务端收到了 11 个请求。还有 3 个计划动作没有接收记录。|No record and no execution are different.|
|The check only saw status|脚本检查了响应状态，尚未核对回显正文。|Keeping the action is not enough to prove criteria fidelity.|
|A file exists without a formal conclusion|工作簿已生成。此次执行尚无正式判定。|Do not write file generation as test completion.|

When the project has a registered vocabulary, take display names from it. In Circle Hub, 「公共空间」 names a shared knowledge space and 「团队」 names a created team. The formal name 「数据缺口」 shortens to 「缺资料」 only in the defined UI places. Active work uses 「正在读取」; waiting on an external result uses 「等待判定中」. When two actions have different subjects, write the subject.

## How fixed content changes

Follow the real reader. Programs read contract fields. Models read the tool messages the host actually sends. Members see a page, a file or a terminal. If an interface already reads citations from a fixed paragraph, keep the markers and check truncation, escaping and read permission. New interfaces should prefer structured fields for citations.

Before adding a standing warning or repair suggestion to an existing flow, keep one real trigger and the concrete loss that missing text would cause. Without that evidence, remove false promises first. Rejections of parameters still need an honest answer for location, received value and allowed values. Sensitive values are masked by permission. When ordinary members must not know whether a protected object exists, do not leak existence through reasons, paths or counts.

When reviewing, read both languages. An equivalent rephrasing must leave program authorization, judgment and retry identical. Changing one decisive field must let the reader tell which action to take. When a rewrite is claimed to reduce model errors, run a paired experiment with the same input and only the wording changed.
