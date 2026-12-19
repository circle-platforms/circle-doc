# English instructions and Chinese disclosure

English · [中文](writing.zh.md)

[Flow overview](README.md) · [How to disclose on upgrade](changes.md) · [IDE](ide.md) · [Skill entry](../skills/parameter-binding/SKILL.md)

The user asks “where did it go?”, and the screen shows “plan validation passed”. That sentence can be entirely true and still miss the question. Find the receive record before writing copy. If you only have the plan, say who the plan selected and which receive record is still missing.

## Separate the audiences first

Internal implementation, identifiers, code comments, model instructions, tool/parameter/schema descriptions, `SKILL.md` bodies, bundled skill `references/*.md`, skill CLI script diagnostics, subagent definitions (`agents/*.md`), task briefs, and quote-box headers (`· Ref ...`) use precise Structured English. Skill frontmatter `description` fields state purpose and triggers in English and append Chinese user trigger phrases (`Triggers on Chinese phrases like “...”`). Operations, status, errors, UI labels, guides, delivery reports, and model-authored report fields that users or admins read use natural Chinese (an English schema description states when a field's value is written in Chinese). Original quotations, commands, device output, protocol values, and fixed markers parsers depend on (such as `供模型引用`) stay untouched in their source language. Chinese and English share the same facts and permission scope.

The Chinese column in the table below is for developers to check intent. Don't show whole internal instructions to users, because they contain internal contract wording meant for models. Square brackets mark placeholders to replace when writing; don't hand unfilled templates to the model, because literal brackets confuse parameter extraction.

|Place|English standard shape|Chinese review focus|
|---|---|---|
|Skill entry|Use this skill to [action] when [trigger]. Trigger when the user says “[Chinese phrase 1]”, “[Chinese phrase 2]”. Stop after [observable result].|What the user needs done, which Chinese phrases trigger it, and what result is enough to stop.|
|Tool description|Use [tool] to read [evidence] for [scope]. Return [result] with [reference].|Which material can be read, and whether there is an external effect.|
|Parameter description|[Field] identifies [object] within [scope]. Read it from [source]. Omit it only when [condition].|Name, source, scope and when it may be omitted.|
|Model duty|Decide whether [criterion] holds for [candidate]. Cite [evidence]. Leave [other question] to [owner].|Only the question in this round’s duty.|
|Ambiguity|If [evidence] cannot distinguish [options], preserve [facts] and identify [missing evidence].|Where candidates match, and what would separate them.|
|Submit a result|Return [declared shape]. Cite the source of each claim. Keep observations and proposed changes separate.|Stay inside the declared contract. Place observation, interpretation and proposal apart.|
|Reject a parameter|At [path], received [value]. Expected [constraint] under [rule].|Location, disclosable actual value, acceptable values and rule source.|
|Receive record|Report [observed event] for [request]. Don't infer [later event] from this receive record, because each stage needs its own evidence.|Which step is proved, and which still has no evidence.|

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

Write the English verb and object first. Use read for the source, check for inspecting a state, compare for two values, verify for an explicit condition, and say what is missing when evidence is absent. Don't replace a checkable condition with ensure correctness, handle properly, or be careful, because vague imperatives cannot be verified. The model can submit only what existing protocols allow.

## What users should actually read

|Verified situation|Chinese wording|Easy misreading|
|---|---|---|
|A read is still in progress|正在读取用例。|Don't describe a queued task as already executing.|
|The task was accepted and waits for an external decision|等待判定中。|Don't describe an accepted task as already passed.|
|A required port is out of range|第 2 步的服务端口填了 70000，允许填写 1 到 65535 的整数。|“Parameter error” alone cannot locate the fault.|
|Two candidates both fit|文件服务有两个符合要求的地址。用例没有指定要访问哪一个。|Earlier sort order does not prove a better fit.|
|An original value is kept but its use is not yet verified|第 2 步保留了原地址。现有清单无法确认它是否提供文件服务。|Don't present an unknown state as unreachable.|
|The executor rejected explicitly|第 1 步在发送前停止。执行器不支持选项 `-i`，第 2 步未执行。|“Not executed” needs an explicit record.|
|Only the receiver’s record exists|服务端收到了 11 个请求。还有 3 个计划动作没有接收记录。|No record and no execution are different.|
|The check only saw status|脚本检查了响应状态，尚未验证回显正文。|Keeping the action is not enough to prove criteria fidelity.|
|An automated test-case Excel file exists without a conclusion|自动化用例 Excel 已生成。这次测试执行还没有得出结论。|Don't describe file generation as test completion, because generating the spreadsheet doesn't mean the test ran or passed.|

When a project maintains a registered vocabulary, take display names directly from that single generated source (such as `contracts/generated` `labelOf`) rather than hand-writing duplicate label tables or branching code on prose. Follow the priority hierarchy `Claude official Chinese docs (https://claude.com/docs) > product manual / OpenKM > existing contract vocabulary`. Use curved double quotes `“”` (nested `‘’`) in Chinese prose, UI, receipts, and reports, retiring corner brackets `「」` and `『』`. Address the reader directly as “您” in guides and prompts, and use “用户” for third-person factual records and roles (retiring “成员” and “使用者”).

In Circle Hub, canonical Chinese user terms include “测试环境” / “测试环境状态” (retiring “测试床”, “床位”, “主床”, “自动化测试环境”), “执行器” (retiring “运行器” in prose), “测试用例” (retiring “原始用例” in user labels), “测试执行” (retiring “上机” / “上机验证”, with verdicts “未执行” and “没有得出结论”), “检查” / “验证” for deterministic checks and “审核” / “复核” (retiring “审校”), “未决问题” (retiring “待定问题”), “通用 skill” (retiring “通用技能”), “公共空间” (internal id `team`) for the Hub-wide shared knowledge space versus “团队” for created teams, and “数据缺口” (shortened to “缺资料” only in defined UI places). By contrast, progress wording such as “正在读取” (active work) and “等待判定中” (waiting on an external result) are plain-language phrasing conventions rather than registered vocabulary entries. When two actions have different subjects, name the subject explicitly.

## How fixed content changes

Follow the real reader. Programs read contract fields. Models read the tool messages the host actually sends. Users see a page, a file or a terminal. If an interface already reads references from a fixed paragraph, keep the markers and check truncation, escaping and read permission. New interfaces should prefer structured fields for references.

Before adding a standing warning or repair suggestion to an existing flow, keep one real trigger and the concrete loss that missing text would cause. Without that evidence, remove false promises first. Rejections of parameters still need an honest answer for location, received value and allowed values. Sensitive values are masked by permission. When ordinary users aren't allowed to know whether a protected object exists, don't leak its existence through reasons, paths, or counts.

When reviewing, read both languages. An equivalent rephrasing keeps program authorization, judgment, and retry identical. Changing one decisive field lets the reader tell which action to take. When a rewrite is claimed to reduce model errors, run a paired experiment with the same input and only the wording changed.
