# 中英对照版 / Parallel Chinese–English edition

论文、两页编译实验和 parameter-binding 技能的中英对照页。每一页把原文和译文逐块排在一起，先原文，后译文。原文仍是唯一的依据，两种文字有出入时以原文为准。

Parallel pages for the paper, the two compile-experiment pages and the parameter-binding skill. Each page sets a source and its translation together block by block, the source first and its translation after it. The source remains the only authority: where the two differ, the source is right.

|对照页 / Parallel page|原文 / Source|译文 / Translation|
|---|---|---|
|[论文：为什么模型总是喜欢 copy 我的 IP？ / The paper](paper.md)|[paper/README.md](../paper/README.md)，中文 / Chinese|[paper.en.md](paper.en.md)|
|[选址实验 / The address-selection experiment](practice.md)|[practice/README.md](../practice/README.md)，中文 / Chinese|[practice.en.md](practice.en.md)|
|[工作簿、恢复动作与取格反例 / Workbook, restore and cell-selection counterexamples](limits.md)|[practice/limits.md](../practice/limits.md)，中文 / Chinese|[limits.en.md](limits.en.md)|
|[技能 parameter-binding / The skill](skill.md)|[SKILL.md](../skills/parameter-binding/SKILL.md)，英文 / English|[skill.zh-CN.md](skill.zh-CN.md)|
|[参考：变更评审 / Reference: change review](skill-changes.md)|[references/changes.md](../skills/parameter-binding/references/changes.md)，英文 / English|[skill-changes.zh-CN.md](skill-changes.zh-CN.md)|
|[参考：怎样选择绑定规则 / Reference: design notes](skill-design.md)|[references/design.md](../skills/parameter-binding/references/design.md)，英文 / English|[skill-design.zh-CN.md](skill-design.zh-CN.md)|
|[参考：成对重放与化简检查 / Reference: paired replay and reduction checks](skill-replay.md)|[references/replay.md](../skills/parameter-binding/references/replay.md)，英文 / English|[skill-replay.zh-CN.md](skill-replay.zh-CN.md)|
|[参考：固定指令与披露 / Reference: writing guidelines](skill-writing.md)|[references/writing.md](../skills/parameter-binding/references/writing.md)，英文 / English|[skill-writing.zh-CN.md](skill-writing.zh-CN.md)|

## 怎样读 / How to read

标题写成「原文 / 译文」。段落、列表、表格和引文先出现原文，紧接着是译文。代码和公式两边完全相同时只出现一次，带文字的流程图则各出现一次。页面之间的链接指向对照版里的对应页。对照版没有收录的页面，例如数据说明、工程规范和下一轮试验方案，链接仍指向中文原文。

Headings read "source / translation". For paragraphs, lists, tables and quotes the source comes first and its translation follows. Code and formulas appear once when the two sides are identical, and a diagram with text in it appears once in each language. Links between pages lead to the matching parallel page. Pages this edition does not cover, such as the data notes, the engineering guide and the next-study draft, are still linked as their Chinese originals.

技能的对照页是给人读的。模型读取的仍然是 `skills/parameter-binding` 里的英文原文，不要把这里的页面当作技能安装。为了不被当成技能，技能的 front matter 在对照页里显示成一段代码。

The parallel pages of the skill are for human readers. A model still reads the English source in `skills/parameter-binding`, and the pages here are not to be installed as a skill. For the same reason the skill's front matter is shown as a code block.

## 怎样改 / How to change

对照页是生成的，不要直接改。先改原文，再改译文里对应的那一块，然后重新生成。

The parallel pages are generated and are not edited by hand. Change the source, then the matching block of its translation, then rebuild.

```sh
node bilingual/build.mjs                    # 写出全部对照页 / write every page
node bilingual/build.mjs --check            # 页面过期或译文对不上原文时以状态 1 退出 / exit 1 when a page is stale or a translation no longer fits
node bilingual/build.mjs --outline paper    # 列出译文必须逐块对应的原文块 / list the source blocks a translation must follow
```

译文的每一块对应原文的同一块。两边的块数、块的类型、表格的形状或列表的项数不同，或者同一块里出现的数字不同，构建就拒绝合成。原文改了一个计数而译文没有跟着改，`npm test` 就不通过。标题不比较数字，所以章节编号可以一边用汉字，一边用数字。

Each block of a translation renders the same block of its source. The build refuses a pair that differs in the number or kind of blocks, in the shape of a table, in the length of a list, or in the numbers a block contains. When a count changes in the source and the translation does not follow, `npm test` fails. Headings are left out of the number check, so one side may number its sections in words.

这项检查只发现结构和数字上的出入。它不能证明译文的意思与原文一致，译文仍然需要人来审。

The check finds differences in structure and in numbers only. It cannot show that a translation means what its source means, so a translation still needs a human review.

## 许可 / License

对照页和译文沿用各自原文的许可。论文和两页实验是 CC BY 4.0，技能的各页和构建脚本是 Apache-2.0，详见 [NOTICE](../NOTICE)。

The parallel pages and the translations keep the license of the text they render: CC BY 4.0 for the paper and the two experiment pages, the Apache License 2.0 for the pages of the skill and for the build script. See [NOTICE](../NOTICE).
