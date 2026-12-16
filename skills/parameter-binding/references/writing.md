# Fixed instructions and disclosures

Write internal names, comments, schema descriptions and model-facing instructions in precise English. Write member-facing explanations in Chinese for Chinese projects. Preserve exact quotes, protocol tokens, and existing machine-readable markers.

|Situation|Model instruction|Example for a Chinese reader|
|---|---|---|
|Grammar mismatch|Identify the argument path, received value, and allowed domain. Preserve the original intent.|第 2 步的端口填了 70000，允许填写 1 到 65535 的整数。|
|Missing evidence|Report the last verified fact and the missing observation.|脚本已生成。尚未取得服务端的接收记录。|
|Ambiguous target|List distinct eligible objects and the evidence needed to choose one.|两个地址都提供这项服务，用例没有指定其中哪一个。|
|Failed execution|Distinguish an explicit refusal from an absent receipt.|执行器在发送前拒绝了第 1 步，第 2 步未运行。|

Use an active verb for the decision. Tell the reader what the evidence can establish. Do not add a warning or a new branch without a demonstrated reason. Never present missing data as a negative observation. Redact protected values and avoid confirming the existence of a private source. Render from the same structured facts and verify that rewording does not change program behavior.

## Disclose only what changes this decision

Stable instructions assign responsibilities. Put the current build, authorized candidates and observed limits in the task material. Keep large sources accessible by reference. Never put a current address, price, credential or installation status in a permanent prompt.

A brief can state the requested action, source reference, current capability, fields already resolved, remaining choice, required output and stop condition. Use existing protocol fields. Skip instructions for decisions the program has already made. Examples below are conditional on having the evidence stated.

|Case|Model-facing example|Member-facing example|
|---|---|---|
|New feature with limited applicability|Use only the signature declared for this build. Report any missing applicability evidence.|新构建已收录这条命令。旧构建尚未确认支持。|
|New method still unavailable|Do not call a method that the current profile does not allow.|该方法已经登记，本次运行环境还没有开放它。|
|Moved service|Use the service registration bound to this request. Preserve the payload verbatim.|计划中的目标已更新，正文保持原值。还没有接收记录。|
|Recovered service|Check the original receipt before deciding whether a retry is permitted.|服务已恢复。上一轮的结果仍在核对，本轮没有重复发送。|

If the model should not make a new choice, no new instruction is needed. If a reader could not act on an added warning, omit it. Check the rendered message and the actual model request under their respective permissions.
