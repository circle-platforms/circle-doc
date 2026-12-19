# Fixed instructions and disclosures

Write every model-facing surface in precise Structured English: internal names, code comments, MCP tool, parameter, and schema descriptions, `SKILL.md` bodies, bundled skill `references/*.md`, skill CLI script diagnostics, subagent definitions (`agents/*.md`), task briefs, and quote-box headers (`· Ref ...`). Write user-facing and admin-facing surfaces in natural Chinese for Chinese projects: console UI, operator CLI output, human receipts, guides, delivery reports, and model-authored Chinese report fields (whose English schema description explicitly specifies that the value is written in Chinese using canonical user terms). For skill frontmatter `description` fields, state purpose and trigger conditions in English and append explicit Chinese trigger phrases (`Triggers on Chinese phrases like “...”`, within 1,024 characters). Preserve verbatim source quotes, CLI commands, device outputs, protocol tokens, and fixed parser markers (such as `供模型引用`) in their original language.

## Terminology authority, quotes, and canonical Chinese terms

Follow the priority hierarchy `Claude official Chinese docs (https://claude.com/docs) > product manual / OpenKM > existing contract vocabulary`. When a project maintains a generated contract vocabulary (such as `contracts/generated` `labelOf`), read enumerations, error codes, and UI labels exclusively from that single source—never hand-roll duplicate label tables, never coin informal shorthand, and never branch program logic on reader-facing prose.

Use curved double quotes `“”` (and nested curved single quotes `‘’`) in Chinese prose, UI, receipts, and reports; retire corner brackets `「」` and `『』`. Address the reader directly as `您` in UI/guide prompts and use `用户` for third-person factual records and roles (retiring `成员` and `使用者`); use `管理员` for administrators.

|Concept|Canonical Chinese term|Retired / avoid in user-facing prose|
|---|---|---|
|Test environment|`测试环境` / `测试环境状态`|`测试床`, `床位`, `主床`, `床闸`, `自动化测试环境` (`整套环境` instead of `整台`; technical ID `test-bed` stays in code/paths only)|
|Executor|`执行器`|`运行器` (except pinned technical pack IDs like `runner-workbook`)|
|Test case|`测试用例` / `测试用例的问题`|`原始用例` / `原始用例的问题` (use `用例原句` only for verbatim source text)|
|Test execution & verdicts|`测试执行`; `未执行`, `没有得出结论`|`上机`, `上机验证`, `未运行`, `无结论`|
|Deterministic check vs. review|`检查` / `验证` (programmatic); `审核` / `复核` (review)|`审校`, unmotivated `核对`/`核验`/`校验` drift|
|Open issues & gaps|`未决问题`; `数据缺口` (UI short form `缺资料` only in defined slots)|`待定问题`|
|Skill / workflow|`通用 skill` / `skill`, `工作流`|`通用技能`, `任务包` in end-user/model refusals|
|Spaces vs. teams|`公共空间` (internal id `team`) vs. `团队`|Conflating the shared public space with created teams|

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
