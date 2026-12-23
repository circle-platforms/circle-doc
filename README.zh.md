# Circle Doc

[English](README.md) · 中文

**同一个 IP 在正文里要保留，在下载地址里却要换掉。编译器该听哪一句？**

从这道题出发，我们研究了模型、IDE 和执行器各自能判断到哪一步。本仓库维护一份脱敏的参数绑定研究论文、一套涵盖英文模型指令与中文用户披露的工程规范，以及一个可独立安装、附带无依赖配对回放与删字段检查脚本的 `parameter-binding` skill。旧稿中的同一批数据只统计一次。

|您要做什么|从这里开始|
|---|---|
|读论文|[为什么模型总是喜欢 copy 我的 IP？](paper/README.zh.md)|
|检查数据和推导|[公开数据、复算方法和证据限制](paper/data.zh.md)|
|设备加功能、Excel 加动作、环境或 Hub 更新时改哪里|[变更指南与评审表](engineering/changes.zh.md)|
|设计或评审一个流程|[从原始描述到交付的 20 个检查位置](engineering/README.zh.md)|
|设计参数、来源与判据|[字段、算法、缓存和失效](engineering/records.zh.md)|
|写工具说明、skill、回执和报错|[英文模板与中文用词](engineering/writing.zh.md)|
|模型又慢又绕，想找出原因|[先看给了它什么、问了它什么](engineering/disclosure.zh.md)|
|做 IDE 补全和修复|[从参数定位到误改对照](engineering/ide.zh.md)|
|看脑图编译实验|[改一个选址条件，文件请求会跟着服务走吗？](practice/README.zh.md)|
|决定用例里的地址由谁、在哪一步确定|[用例编译的七条做法、证明和预注册的模型试验](compile/README.zh.md)|
|决定能否删掉参数|[工作簿读写、恢复动作与取格反例](practice/limits.zh.md)|
|验证一项改动|[对照、验收与发布](engineering/evaluation.zh.md)|
|规划下一轮试验|[未见任务的方案草案与计分脚本](paper/next-study.zh.md)|
|让开发助手使用规范|[parameter-binding skill](skills/parameter-binding/SKILL.md)|
|读 skill 的中文版|[skill 的中英对照页](bilingual/README.md)|

## 先看一条用例

```text
原文    把 192.0.2.8 原样发给回显服务，再下载文件。
旧样例  http://192.0.2.8/sample
新登记  文件服务改到 192.0.2.40
应改变  下载请求的主机
应保留  回显正文、文件路径、动作顺序
```

任务明确指定服务时，解析器要能区分服务和同一机器上的其他接口。若任务只要求任一合法接口，就应保留这份选择自由。两种情况需要不同的验收依据。

## 试验里最容易误读的一个满分

把服务条件写对，174 对环境都能选对两边的地址。换成错误条件，另有服务可选的 116 对还是每次都跟着搬了家，只是每次都搬错了。[完整对照](practice/README.zh.md)解释了为什么不能只检查“地址有没有变”。

检查器自己的回答也要质疑。较早的试验中，九份动作块错件全部被拒，有一份恢复动作原件也被拒。把原件带回试验，原来的满分变成了 8/9。[查看这次反例与单独记录的当前观察](practice/limits.zh.md)。

## 在本地复算

以下命令只用 Node.js 24 标准库。依次复算论文表格和有限穷举、重建选址对照、重算用例编译的计数、检查五个合成例子，最后运行包含故意改错的测试。

```sh
node paper/reproduce.mjs
node practice/reproduce.mjs
node compile/laws.mjs
node skills/parameter-binding/scripts/check-pairs.mjs examples/service-move.json
node --test tests/*.test.mjs
```

`npm test` 一次运行上面五条命令、下面两个反例和文档检查，并检查每条命令的退出状态是否与本页一致。[持续检查](.github/workflows/check.yml)在每次推送时做同样的事。它还会[观察当前公开 Hub 的工作簿行为，单独复现历史取格对照](practice/limits.zh.md#六复核入口)，并对照同一份当前 Hub 源码检查[用例编译研究](compile/README.zh.md#在-circle-hub-公开源码上复现的七个现象)。

如果要判断是否能省掉一个字段，运行下列反例。它预期返回状态 1，因为第三种要求让前两种要求的共同答案失效。输入和判读见[字段简化条件](engineering/records.zh.md)。

```sh
node skills/parameter-binding/scripts/check-reduction.mjs examples/reduction.json
```

遇到多项变更同时上线时，先看[变更指南的组合试验](engineering/changes.zh.md)。示例里 16 行数据可以覆盖所有两两搭配，却只包含 15 种完整输入。函数需要保留的字段可以按分支迟读。用下面的命令检查故意保留的错件和删字段冲突，预期返回状态 1。

```sh
node skills/parameter-binding/scripts/check-reduction.mjs examples/change-matrix.json
```

## 给开发助手使用

将 [skills/parameter-binding](skills/parameter-binding) 整个目录安装到客户端的 skill 目录，保留其中的 references 和 scripts。支持 skill 的客户端可以从下面这项任务开始。

> 请用 $parameter-binding 审查这个表格函数。两个参数今天都等于 3，一个是第 3 行，另一个是任务编号。插入一行以后，哪一个应该改变？请用实际读回结果验证。

需要评审变更时，也可以直接提出下面的要求。

> 请用 $parameter-binding 评审文件服务迁移。先确认预订清单能否表达服务，再列出哪些层要改、哪些层保持不变、模型该知道什么、用户会看到什么。只出评审结论，不部署或重跑。

## 公开范围

仓库只保存脱敏研究、经过筛选的分类计数、合成示例与复核代码。示例使用文档地址。旧稿、原始会话、原始工作簿和受限业务资料不公开。研究结果只适用于文中给出的样本与假设。工程规范说明建议的设计及验收条件，不代表任一版本已经上线。

代码、skill 和工程规范使用 [Apache-2.0](LICENSE)，`paper/` 与 `practice/` 的研究正文使用 CC BY 4.0，详见 [NOTICE](NOTICE)。参与方式见 [CONTRIBUTING.md](CONTRIBUTING.md)。
