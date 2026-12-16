# 结构化数据怎样保留原意

[流程总表](README.md) · [IDE 的读写位置](ide.md) · [可执行对照](../examples/service-move.json)

一个变量叫 `server`，在两份文件中都叫这个名字。能据此认定它们指向同一台设备吗？只有作用域、声明和引用关系也能跟上，改名才安全。程序里的键应能回答「这一次、这个动作、这个位置、用了谁给的值」。

## 字段怎么定

下表给出可映射的最小记录。字段名供新项目参考，已有协议保留原名。每一行列的是要找得到的信息，可以通过引用取得。不要为了满足示例把原始数据再复制一遍。存储与对外披露分别选字段。

|记录|关键字段和类型|产生者与核验条件|
|---|---|---|
|任务范围|scopeId、revision、subjectRef、included[]、excluded[]、decisionRefs[]|授权入口解析范围，排除项也参与计算。用户决定附原话引用。|
|原件|sourceRef、digest、mediaType、encoding、revision|读取方只读封存。先固定字节和编码，后分段。|
|引文|sourceRef、nodeId、span、unit、quote|读取方从指定修订重读。区间起点包含、终点不含，明示字节或字符计量。|
|环境快照|snapshotRef、buildRef、manifestRef、profileRef、runtimeRef、validAt|资源方提供。对照能力版本、有效期和许可范围。|
|签名|grammarRef、signatureId、parameters[]、options[]、arity|语法提供方解析固定前缀、可选项、重复项、重载和原生类型。记录适用构建。|
|动作|actionId、sourceRefs[]、predecessors[]、order、repeat、expects[]|模型或作者提出，程序检查存在性、先后和环。相同动作可出现多次。|
|参数使用点|actionId、callId、argumentPath、memberPath、sourceRef、nativeType|解析器定位。路径先指向实参，再指向内部成员。命令字符串要保留可回写范围。|
|用途主张|useRef、role、evidenceRefs[]、proposedBy、alternatives[]|区分原话、规则和模型意见。每项依据必须能定位。不能靠置信度改写来源。|
|候选对象|scopeRef、objectRef、producerRef、value、type、leaseRef|清单、历史或前序结果提供。同值可以拥有不同身份，只有证据表明等价才能合并。|
|约束|ruleRef、appliesTo[]、relation、operands[]、authorityRef|明确约束须指向原始要求或有效契约。把同一、互异、方向、作用域和时间条件分别检查。|
|绑定|useRef、sourceRef、value、transformRef、snapshotRef|解析器求值，能从同一来源重算。运行时值先记录产生步骤和结果字段。|
|调用|signatureRef、objectRef、method、args[]、options、unconsumed[]|编写方给出，接收方解析并核对数量、次序、转义和支持情况。|
|判据|actionRef、channel、relation、expectedRef、normalizationRef、counterexample|作者或评审给出。先确定允许的等价关系，再比较。缺少判据不能用状态码代替。|
|审查|candidateDigest、question、evidenceRefs[]、reviewRef、finding|按职责核对。计划、动作集或判据变动后，重算受影响的审查范围。|
|产物位置|artifactDigest、sheet、row、column、cellType、useRef、decodedValue|合并器写出，独立读取实际文件。记录行号约定和单元格的真实类型。|
|执行尝试|attemptRef、requestRef、artifactDigest、actionRef、effectRefs[]、startedAt|执行方追加。重试产生新尝试，旧尝试与效果继续可查。|
|观察|observationRef、requestRef、channel、valueRef、observer、time|有权限的观察方记录。程序区分缺失、空结果和观察失败。|
|判断与采纳|criterionRef、observationRefs[]、verdict、basis、acceptedBy、receiptRef|判定方说明依据。未采纳时不填写虚构的采纳身份或回执。|
|披露|audience、scopeRef、factRefs[]、missing[]、actionRef|按读者权限渲染。动作来自结构化决定，文字变化不改变流程。|
|计量|cohort、window、unit、numerator、denominator、exclusions[]、rateRef|统计方先固定分母。区分任务、模型回复、动作与接收次数。|

**关于缺值。** 必填字段缺失、明确传入空集合、观察获得零条和没有权限读取是四件事。沿用现有状态定义。不要用一个空数组承载所有情况。对受保护的来源，普通读者不应借由计数、路径或提示推断其存在。

## 一次绑定的例子

任务明确指定在服务登记里寻找文件服务器的 TCP 80 端点。一个逻辑对象对应一个稳定引用。下例省略与演示无关的记录，`sourceRef` 和 `evidenceRefs` 指向本例上游，字段只用于展示结构。

```json
{
  "actionId": "download",
  "callId": "read-sample",
  "argumentPath": "/args/0",
  "memberPath": "/authority/host",
  "role": "destination",
  "sourceRef": "catalog/file-service",
  "evidenceRefs": ["request/download", "environment/file-service"],
  "selector": { "device": "files", "proto": "tcp", "port": 80 },
  "value": "192.0.2.40"
}
```

相邻的回显动作以 `/body` 为位置，来源是作者要求发送的字节。即便这两处当前相等，也要保留两个引用。若服务端点换了地址，下载动作重新求值，回显正文不动。如果请求只允许某台服务器的任一接口，就不应自行附加 TCP 80 的限制。

## 求值算法

先把版本对应的命令树或函数签名编译成可查询的结构。固定前缀可用已有的前缀树。可选、重复与互斥分支按语法处理，不能拿空格切分结果代替语法。对每个已选签名，按位置记录参数值的来源。URI、表格公式或 JSON 字符串只有在对应字段声明了这种语法时才递归解析。

```text
resolve(request, snapshot, evidence):
    uses = decode(request, snapshot.grammar)
    interpretations = supported_interpretations(uses, evidence)
    if no interpretation is supported:
        return the unresolved uses and the evidence they need
    for component in connected_uses(uses, request.constraints):
        for interpretation in interpretations:
            plans[interpretation] = legal_assignments(component, snapshot, interpretation)
        shared = intersect_by_identity_and_order(plans)
        for plan in shared:
            if required_observations_exist(plan) and check_can_express_goal(plan):
                yield plan with its sources, obligations and checks
        report unsupported observations separately from proven contradictions
```

这段伪代码的外部输入包括可接受的解释与原始约束。模型可以提议解释，程序只能保证列出的解释都满足条件。解释域未封闭时，交集为空只说明当前材料不足以选出共同方案。未搜完更不能声称无解。

### 何时可以拆开算

把共享对象、资源互斥、先后依赖和比较关系连成图。两个分量之间没有约束、共享配额或效果依赖时，可以分开求解。索引键覆盖所有会改变答案的字段。服务可按设备、地址族、传输协议、端口查找，再按接口网段筛选。多个不同地址仍合法时，按任务约定决定是否允许任选。若要求唯一，就报告还缺哪项区分条件。

命中一个地址并不能证明身份唯一。重复登记同一对象的同一端点时可以按登记契约去重。不同设备、不同租约、不同阶段生成的同值，是否等价要回到任务本身。

### 何时可以沿用旧计算

|内容|可沿用的最小条件|必须重查的变化|
|---|---|---|
|命令解析与签名索引|语法、构建、权限和解析选项相同|重载或转义规则变化|
|清单与执行能力|同一冻结快照和有效配置|登记表、访问范围或执行器变化|
|参数绑定|使用点、证据、候选域和约束相同|角色、租约或上一步输出变化|
|审查|责任、输入与被审内容摘要相同|改写了动作、期望、判据或依据|
|实际执行|只引用原请求的事实|另一次请求即使字节相同也需要自己的回执|

显式枚举的成本取决于展开后有多少方案。对 $n$ 个可自由排列的动作，每个有 $k$ 个可选来源，直接枚举最多要看 $n!k^n$ 份。先传播约束，按独立分量求解。预算耗尽时保留已查范围、剩余候选和停止原因。只要一个可核对反例就能否定全称主张时，不必把所有组合跑完。
