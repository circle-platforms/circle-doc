# Fixed instructions and disclosures

Write internal names, comments, schema descriptions and model-facing instructions in precise English. Write member-facing explanations in Chinese for Chinese projects. Preserve exact quotes, protocol tokens, and existing machine-readable markers.

|Situation|Model instruction|Example for a Chinese reader|
|---|---|---|
|Grammar mismatch|Identify the argument path, received value, and allowed domain. Preserve the original intent.|第 2 步的端口填了 70000，允许填写 1 到 65535 的整数。|
|Missing evidence|Report the last verified fact and the missing observation.|脚本已生成。尚未取得服务端的接收记录。|
|Ambiguous target|List distinct eligible objects and the evidence needed to choose one.|两个地址都提供这项服务，用例没有指定其中哪一个。|
|Failed execution|Distinguish an explicit refusal from an absent receipt.|执行器在发送前拒绝了第 1 步，第 2 步未运行。|

Use an active verb for the decision. Tell the reader what the evidence can establish. Do not add a warning or a new branch without a demonstrated reason. Never present missing data as a negative observation. Redact protected values and avoid confirming the existence of a private source. Render from the same structured facts and verify that rewording does not change program behavior.
