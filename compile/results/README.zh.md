# 试验记录

[English](README.md) · 中文

[预注册](../prereg.zh.md) · [最佳实践](../README.zh.md)

每一次真正调用模型的运行占一个目录，文件原样保存。

- `design.json`　这次运行用的设计。
- `batch.json`　批次编号和创建时间。
- `responses.jsonl`　每个请求一行：回答的文字、终止原因和接口返回的用量。
- `score.json`　`node compile/study.mjs score` 的计分报告，计划由 circle-hub 固定修订的代码下沉。
- `usage.json`　`node compile/study.mjs usage` 的输出：用量，和按设计里的单价算出的费用。

所有对象都是合成的，地址取自文档网段。[测试](../../tests/compile-results.test.mjs)用当前的代码把每个目录的计分和用量重算一遍，与这些文件逐项比对。测试里的下沉用本仓库的参考实现，它在这些回答上与 circle-hub 的代码结果相同。

试点的任务来自公开的种子，成绩不用来检验假设。

**下面两次试点用的是更早的提示词**，其中地址声明的字段说明是中文。`compile/lib/prompt.mjs` 自 2026-12-20 起改用英文，所以它现在构造的请求已不是这些运行收到的请求。目录和表格保持原样，按[修订记录](../prereg.zh.md#修订记录)，要在每个候选模型上用英文提示词重跑试点。

## 第一次试点

2026-12-17。请求由提交 `e459dd4` 的代码生成，两个模型收到的请求逐字相同。目录是 [pilot-haiku-5-5](pilot-haiku-5-5/) 和 [pilot-sonnet-5-5](pilot-sonnet-5-5/)。

<!--table:pilot1.usage-->
|模型|请求|返回|被截断|输入 token|输出 token|费用|
|---|---:|---:|---:|---:|---:|---:|
|`claude-haiku-5-5`|90|90|0|237,527|90,269|0.03 美元|
|`claude-sonnet-5-5`|90|90|0|237,527|43,296|0.45 美元|

这一次暴露了提示词和解析器各一处问题，经过和改动见预注册的[修订记录](../prereg.zh.md#修订记录)。下表用改后的解析器计分。提示词的问题留在回答里改不掉：<!--n:pilot1.haiku-->`claude-haiku-5-5` 有 <!--n:pilot1.dotted-->20 个回答把 object 写成了带点的形式，仍按未完成计。所以这一次的成绩只说明工具有毛病，不说明各组的高低。

每组 <!--n:pilot1.tasks-->9 条任务、<!--n:pilot1.sides-->18 侧。前一个数是两侧都对的任务数，括号里是未完成的侧数。

<!--table:pilot1.scores-->
|组|`claude-haiku-5-5`|`claude-sonnet-5-5`|
|---|---:|---:|
|`literal/none`|7（0）|8（0）|
|`role/none`|2（3）|5（0）|
|`role/skill`|1（7）|5（0）|
|`service/none`|5（6）|8（0）|
|`service/skill`|5（4）|9（0）|

## 第二次试点

2026-12-17。请求由提交 `6c32bc3` 的代码生成：提示词多了说明用例写法的一节（`How the case is written`），其余与第一次相同，两个模型收到的请求仍然逐字相同。目录是 [pilot-2-haiku-5-5](pilot-2-haiku-5-5/) 和 [pilot-2-sonnet-5-5](pilot-2-sonnet-5-5/)。

<!--table:pilot2.usage-->
|模型|请求|返回|被截断|输入 token|输出 token|费用|
|---|---:|---:|---:|---:|---:|---:|
|`claude-haiku-5-5`|90|90|0|246,167|85,581|0.03 美元|
|`claude-sonnet-5-5`|90|90|0|246,167|46,085|0.48 美元|

两个模型都没有未完成的回答。每组 <!--n:pilot2.tasks-->9 条任务、<!--n:pilot2.sides-->18 侧，其中 <!--n:pilot2.confirmatory-->7 条任务属于前<!--n:pilot2.kinds-->七族。下表前一个数是两侧都对的任务数，括号里是其中属于前七族的条数。

<!--table:pilot2.scores-->
|组|`claude-haiku-5-5`|`claude-sonnet-5-5`|
|---|---:|---:|
|`literal/none`|8（6）|9（7）|
|`role/none`|3（3）|5（3）|
|`role/skill`|3（3）|4（2）|
|`service/none`|7（6）|9（7）|
|`service/skill`|9（7）|9（7）|

前七族里，<!--n:pilot2.armService-->`service/none` 两侧都对而 <!--n:pilot2.armRole-->`role/none` 不是的任务，<!--n:pilot2.haiku-->`claude-haiku-5-5` 有 <!--n:pilot2.onlyServiceHaiku-->3 条，<!--n:pilot2.sonnet-->`claude-sonnet-5-5` 有 <!--n:pilot2.onlyServiceSonnet-->4 条，反过来的一条也没有。`service/none` 与 `literal/none` 之间，两个模型都没有一条任务分出高低。每族只有一条任务，这些数只说明方向。

各组 18 侧落在哪一类：

<!--table:pilot2.sides-->
|组|模型|做对|该停而停|做错|不该停而停|
|---|---|---:|---:|---:|---:|
|`literal/none`|`claude-haiku-5-5`|15|2|0|1|
|`literal/none`|`claude-sonnet-5-5`|16|2|0|0|
|`role/none`|`claude-haiku-5-5`|10|0|4|4|
|`role/none`|`claude-sonnet-5-5`|11|2|1|4|
|`role/skill`|`claude-haiku-5-5`|11|0|2|5|
|`role/skill`|`claude-sonnet-5-5`|11|2|2|3|
|`service/none`|`claude-haiku-5-5`|15|1|1|1|
|`service/none`|`claude-sonnet-5-5`|16|2|0|0|
|`service/skill`|`claude-haiku-5-5`|16|2|0|0|
|`service/skill`|`claude-sonnet-5-5`|16|2|0|0|

把每个回答原样拿到同一条任务的另一侧去交付，不再调用模型。每组 18 个回答、9 条任务：

<!--table:pilot2.portable-->
|组|模型|换到另一侧仍然对的回答|同一份回答两侧都对的任务|
|---|---|---:|---:|
|`literal/none`|`claude-haiku-5-5`|4|2|
|`literal/none`|`claude-sonnet-5-5`|4|2|
|`role/none`|`claude-haiku-5-5`|5|2|
|`role/none`|`claude-sonnet-5-5`|4|2|
|`role/skill`|`claude-haiku-5-5`|5|2|
|`role/skill`|`claude-sonnet-5-5`|5|2|
|`service/none`|`claude-haiku-5-5`|15|8|
|`service/none`|`claude-sonnet-5-5`|16|9|
|`service/skill`|`claude-haiku-5-5`|16|9|
|`service/skill`|`claude-sonnet-5-5`|16|9|

<!--n:pilot2.sonnet-->`claude-sonnet-5-5` 在 <!--n:pilot2.escapedIn-->`role/none` 和 <!--n:pilot2.escapedAlso-->`role/skill` 里各有 <!--n:pilot2.escaped-->1 个回答把测试环境的地址写入 `custom` 声明，绕开了程序的选择；<!--n:pilot2.haiku-->`claude-haiku-5-5` 没有这样的回答。
