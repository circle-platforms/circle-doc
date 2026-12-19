# 英文指令与中文披露

[English](writing.md) · 中文

[流程总表](README.zh.md) · [升级时怎样披露](changes.zh.md) · [IDE](ide.zh.md) · [skill 入口](../skills/parameter-binding/SKILL.md)

用户问“发到哪儿了”，屏幕却显示“计划检查通过”。这句话可以完全属实，仍然没回答问题。写文案前先找到接收记录。若只有计划，就告诉他计划里选的是谁、还缺哪份接收记录。

## 先分清读者

项目内部的实现、标识、代码注释、模型指令、工具/参数/模式说明、`SKILL.md` 正文、skill 附带的 `references/*.md` 与脚本报错、子代理定义（`agents/*.md`）、任务简报以及引用框表头（`· Ref ...`）统一使用准确的结构化英文；skill frontmatter 的 `description` 用英文写清用途与触发条件，并附中文触发短语（`Triggers on Chinese phrases like “...”`）。直接给用户或管理员看的操作、状态、报错、界面标签、使用指南、交付报告，以及由模型撰写供人阅读的报告字段使用自然中文（由对应英文模式说明标明取值写中文）。原始引文、命令、设备输出、协议值和现有解析器依赖的固定标记（如 `供模型引用`）保留原样。中英文共用同一份事实与权限范围。

下表的中文列供开发者检查意图。不能把整段内部指令直接展示给用户。方括号表示编写时要替换的内容，不能把未填写的模板交给模型。

|位置|英文标准句式|中文审阅要点|
|---|---|---|
|skill 入口|Use this skill to [action] when [trigger]. Trigger when the user says “[Chinese phrase 1]”, “[Chinese phrase 2]”. Stop after [observable result].|用户要办什么事、常说的中文触发语，以及什么结果足以结束。|
|工具说明|Use [tool] to read [evidence] for [scope]. Return [result] with [reference].|能读到哪份材料，是否产生外部效果。|
|参数说明|[Field] identifies [object] within [scope]. Read it from [source]. Omit it only when [condition].|名称、来源、作用域和可省略条件。|
|模型职责|Decide whether [criterion] holds for [candidate]. Cite [evidence]. Leave [other question] to [owner].|只判断本轮职责内的问题。|
|有歧义|If [evidence] cannot distinguish [options], preserve [facts] and identify [missing evidence].|候选哪里相同，缺什么可以区分。|
|提交结果|Return [declared shape]. Cite the source of each claim. Keep observations and proposed changes separate.|输出既有契约。观察、解释和建议分别放置。|
|拒绝参数|At [path], received [value]. Expected [constraint] under [rule].|位置、允许披露的实际值、可接受值和规则来源。|
|接收记录|Report [observed event] for [request]. Don't infer [later event] from this receive record, because each stage needs its own evidence.|能证明哪一步，哪一步还没有证据。|

## 同一例子在五个角色里怎样写

### 重组

```text
Link each use to its source action. Preserve the exact payload and its expected echo.
Identify which host follows the current file service. Cite the words that support the distinction.
If the source permits more than one target, state what would distinguish them.
```

### 编写

```text
Read the selected signature and the runtime contract. Bind the destination to the authorized service.
Keep the payload literal. Record where each argument will be written.
If the request requires a unique endpoint, check that the declared constraints select one.
```

### 场景审查

```text
Match each source action to a step in the candidate. Check order, repetition and negation.
Cite any missing or extra action. Report only the questions assigned to this review.
```

### 判据审查

```text
Name the response channel and the comparison required by the source.
Give a response that would pass the proposed check and violate the original expectation, if one exists.
If the evidence is incomplete, identify the missing observation.
```

### 失败分析

```text
Locate the earliest verified difference between the requested action and its execution.
Cite the affected argument and the corresponding record. Give one observation that would refute your explanation.
Keep the original result intact.
```

英文先写清动词和对象。读原件用 read，检查状态用 check，比较两个值用 compare，验证明确条件用 verify，缺证据时说明缺什么。不要用 ensure correctness、handle properly 或 be careful 代替可以检验的条件。模型只能提交已有协议允许的内容。

## 用户实际应该读到什么

|已核实的情况|中文表达|容易造成的误判|
|---|---|---|
|读取操作尚在进行|正在读取用例。|不能把排队写成正在执行。|
|任务已受理，等待外部判定|等待判定中。|不能写成已经通过。|
|必填端口超出范围|第 2 步的服务端口填了 70000，允许填写 1 到 65535 的整数。|只写“参数错误”无法定位。|
|两个候选都符合条件|文件服务有两个符合要求的地址。用例没有指定要访问哪一个。|顺序靠前不能证明更合适。|
|有原值但尚未核实用途|第 2 步保留了原地址。现有清单无法确认它是否提供文件服务。|不能把未知写成不可达。|
|执行器明确拒绝|第 1 步在发送前停止。执行器不支持选项 `-i`，第 2 步未执行。|“未执行”需要明确记录。|
|只有接收端记录|服务端收到了 11 个请求。还有 3 个计划动作没有接收记录。|没有记录和没有执行含义不同。|
|检查只看状态|脚本检查了响应状态，尚未验证回显正文。|动作保留不足以证明判据保真。|
|有文件但无测试结论|自动化用例 Excel 已生成。这次测试执行还没有得出结论。|不能把文件生成写成测试完成。|

项目已有登记词表时，直接从单一生成源（如 `contracts/generated` 的 `labelOf`）取得显示名，不手写重复词表，也不按文案措辞分支代码。中文用词优先级遵循“Claude 官方中文文档（https://claude.com/docs）> 产品手册/OpenKM > 现有契约词表”。中文正文、界面、回执与报告统一使用弯引号 `“”`（嵌套用 `‘’`），停用直角引号 `「」`/`『』`。面向读者的提示与指南直称“您”，第三人称事实记录与角色统一用“用户”（停用“成员”“使用者”）。

在 Circle Hub 中，统一使用的中文用户术语包括：“测试环境”/“测试环境状态”（停用“测试床”“床位”“主床”“自动化测试环境”）、“执行器”（正文停用“运行器”）、“测试用例”（界面与标签停用“原始用例”）、“测试执行”（停用“上机”“上机验证”，判定用“未执行”“没有得出结论”）、确定性检查用“检查”/“验证”、人工或独立评审用“审核”/“复核”（停用“审校”）、“未决问题”（停用“待定问题”）、“通用 skill”（停用“通用技能”）、“公共空间”（内部标识 `team`）与创建的“团队”，以及正式名“数据缺口”（仅在已定义的界面位置简写为“缺资料”）。而像“正在读取”（主动处理）或“等待判定中”（依赖外部结果）这类进度表述属于通用写作约定，不是词表中登记的枚举项。两个动作有不同主语时，直接写出主语。

## 固定内容怎样变更

先跟到真实读者。程序读取契约字段。模型读取宿主实际发送的工具消息。用户看到页面、文件或终端。若接口已经靠固定段落读取引用，保留标记并检查截断、转义和读取权限。新增接口尽可能把引用放在结构化字段。

对现有流程增加常驻警告或修复建议前，留下一次真实触发及缺少文字会导致的具体损失。没有这种证据，先删掉不实承诺。对拒绝参数的位置、收到值和允许值仍要如实回答。敏感值按权限遮蔽。普通用户无权知道受保护对象时，不通过原因、路径或条数泄露对象是否存在。

审读时把中英文各读一遍。换一种等义说法，程序的授权、判断和重试应完全相同。改一个决定性字段，读者必须能分辨该采取哪一种行动。声称改写能减少模型错误时，另做输入相同、只有措辞变化的配对实验。
