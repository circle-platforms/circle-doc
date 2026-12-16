# Circle Doc

**同一个 IP 在正文里要保留，在下载地址里却要换掉。编译器该听哪一句？**

从这道题出发，我们研究了模型、IDE 和执行器各自能判断到哪一步。这里维护一份公开论文、一套工程规范和一个可直接使用的技能。旧稿中的同一批数据只统计一次。

|你要做什么|从这里开始|
|---|---|
|读论文|[为什么模型总是喜欢 copy 我的 IP？](paper/README.md)|
|检查数据和推导|[公开数据、复算方法和证据限制](paper/data.md)|
|设计或评审一个流程|[从原始描述到交付的 20 个检查位置](engineering/README.md)|
|设计参数、来源与判据|[字段、算法、缓存和失效](engineering/records.md)|
|写工具说明、技能、回执和报错|[英文模板与中文用词](engineering/writing.md)|
|做 IDE 补全和修复|[从参数定位到误改对照](engineering/ide.md)|
|验证一项改动|[对照、验收与发布](engineering/evaluation.md)|
|让开发助手使用规范|[parameter-binding 技能](skills/parameter-binding/SKILL.md)|

## 先看一条用例

```text
原文    把 192.0.2.8 原样发给回显服务，再下载文件。
旧样例  http://192.0.2.8/sample
新登记  文件服务改到 192.0.2.40
应改变  下载请求的主机
应保留  回显正文、文件路径、动作顺序
```

任务明确指定服务时，解析器要能区分服务和同一机器上的其他接口。若任务只要求任一合法接口，就应保留这份选择自由。两种情况需要不同的验收依据。

## 在本地复算

这里的脚本只用 Node.js 24 标准库。第一条复算论文表格和有限穷举，第二条检查五个合成对照，第三条包含故意改错的试验。

```sh
node paper/reproduce.mjs
node skills/parameter-binding/scripts/check-pairs.mjs examples/service-move.json
node --test tests/*.test.mjs
```

## 给开发助手使用

将 [skills/parameter-binding](skills/parameter-binding) 整个目录安装到客户端的技能目录，保留其中的 references 和 scripts。支持技能的客户端可以从下面这项任务开始。

> 请用 $parameter-binding 审查这个表格函数。两个参数今天都等于 3，一个是第 3 行，另一个是任务编号。插入一行以后，哪一个应该改变？请用实际读回结果验证。

## 公开范围

仓库只保存脱敏研究、经过筛选的分类计数、合成示例与复核代码。示例使用文档地址。旧稿、原始会话、原始工作簿和受限业务资料不公开。研究结果只适用于文中给出的样本与假设。工程规范说明建议的设计及验收条件，不代表任一版本已经上线。
