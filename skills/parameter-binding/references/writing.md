# Fixed instructions and disclosures

Write internal names, comments, schema descriptions, and model-facing instructions in precise English. Write user-facing explanations in Chinese for Chinese projects. For skill frontmatter descriptions, state the purpose and trigger condition in English and append the Chinese trigger phrases users actually say (within 1,024 characters). Preserve exact quotes, protocol tokens, and existing machine-readable markers.

|Situation|Model instruction|Example for a Chinese reader|
|---|---|---|
|Grammar mismatch|Identify the argument path, received value, and allowed domain. Preserve the original intent.|第 2 步的端口填了 70000，允许填写 1 到 65535 的整数。|
|Missing evidence|Report the last verified fact and the missing observation.|脚本已生成。尚未取得服务端的接收记录。|
|Ambiguous target|List distinct eligible objects and the evidence needed to choose one.|两个地址都提供这项服务，用例没有指定其中哪一个。|
|Failed execution|Distinguish an explicit refusal from an absent receive record.|执行器在发送前拒绝了第 1 步，第 2 步未执行。|

Use an active verb for the decision and state what the evidence establishes. Don't add a warning or a new branch without a demonstrated real trigger and concrete loss, because extra branches add noise without helping the reader act. Don't present missing data as a negative observation, because an absent record does not prove the object is missing or unreachable. Redact protected values and avoid confirming whether a private source exists. Render from the same structured facts and verify that rewording leaves program behavior unchanged.

## Disclose only what changes this decision

Stable instructions assign responsibilities. Put the current build, authorized candidates, and observed limits in the task material, and keep large sources accessible by reference. Don't put a current address, price, credential, or installation status in a permanent prompt, because those values drift across runs and can leak sensitive data.

A brief can state the requested action, source reference, current capability, fields already resolved, remaining choice, required output and stop condition. Use existing protocol fields. Skip instructions for decisions the program has already made. Examples below are conditional on having the evidence stated.

|Case|Model-facing example|User-facing example|
|---|---|---|
|New feature with limited applicability|Use only the signature declared for this build. Report any missing applicability evidence.|新构建已收录这条命令。旧构建尚未确认支持。|
|New method still unavailable|Call only methods allowed by the current profile; don't invoke unenabled methods, because the executor will reject them.|该方法已经登记，当前测试环境配置还没有开放它。|
|Moved service|Use the service registration bound to this request. Preserve the payload verbatim.|计划中的目标已更新，正文保持原值。还没有接收记录。|
|Recovered service|Check the original receive record before deciding whether a retry is permitted.|服务已恢复。上一轮的结果仍在检查，本轮没有重复发送。|

If the model should not make a new choice, no new instruction is needed. If a reader could not act on an added warning, omit it. Check the rendered message and the actual model request under their respective permissions.
