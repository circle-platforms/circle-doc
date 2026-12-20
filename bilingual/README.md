# 中英对照版 / Parallel Chinese–English edition

parameter-binding skill 的中英对照页。每一页把原文和译文逐块排在一起，先原文，后译文。原文仍是唯一的依据，两种文字有出入时以原文为准。

Parallel pages for the parameter-binding skill. Each page sets a source and its translation together block by block, the source first and its translation after it. The source remains the only authority: where the two differ, the source is right.

|对照页 / Parallel page|原文 / Source|译文 / Translation|
|---|---|---|
|[skill parameter-binding / The skill](skill.md)|[SKILL.md](../skills/parameter-binding/SKILL.md)，英文 / English|[skill.zh-CN.md](skill.zh-CN.md)|
|[参考：变更评审 / Reference: change review](skill-changes.md)|[references/changes.md](../skills/parameter-binding/references/changes.md)，英文 / English|[skill-changes.zh-CN.md](skill-changes.zh-CN.md)|
|[参考：怎样选择绑定规则 / Reference: design notes](skill-design.md)|[references/design.md](../skills/parameter-binding/references/design.md)，英文 / English|[skill-design.zh-CN.md](skill-design.zh-CN.md)|
|[参考：成对重放与化简检查 / Reference: paired replay and reduction checks](skill-replay.md)|[references/replay.md](../skills/parameter-binding/references/replay.md)，英文 / English|[skill-replay.zh-CN.md](skill-replay.zh-CN.md)|
|[参考：固定指令与披露 / Reference: writing guidelines](skill-writing.md)|[references/writing.md](../skills/parameter-binding/references/writing.md)，英文 / English|[skill-writing.zh-CN.md](skill-writing.zh-CN.md)|

## 为什么只有 skill / Why only the skill

论文、实验页和工程规范在各自的路径上有同名的中文页（`*.zh.md`），不在这里重复。skill 要单独安装，里面的文件保持英文，所以它的中文版放在这里。

The paper, the practice pages and the engineering guide have a Chinese sibling (`*.zh.md`) at their own paths and are not repeated here. The skill is installed on its own and its files stay English, so its Chinese edition lives here.

## 怎样读 / How to read

标题写成“原文 / 译文”。段落、列表、表格和引文先出现原文，紧接着是译文。代码和公式两边完全相同时只出现一次，带文字的流程图则各出现一次。页面之间的链接指向对照版里的对应页。

Headings read “source / translation”. For paragraphs, lists, tables and quotes the source comes first and its translation follows. Code and formulas appear once when the two sides are identical, and a diagram with text in it appears once in each language. Links between pages lead to the matching parallel page.

skill 的对照页是给人读的。模型读取的仍然是 `skills/parameter-binding` 里的英文原文，不要把这里的页面当作 skill 安装。为了不被当成 skill，skill 的 front matter 在对照页里显示成一段代码。

The parallel pages of the skill are for human readers. A model still reads the English source in `skills/parameter-binding`, and the pages here are not to be installed as a skill. For the same reason the skill's front matter is shown as a code block.

## 怎样改 / How to change

对照页是生成的，不要直接改。先改原文，再改译文里对应的那一块，然后重新生成。

The parallel pages are generated and are not edited by hand. Change the source, then the matching block of its translation, then rebuild.

```sh
node bilingual/build.mjs                    # 写出全部对照页 / write every page
node bilingual/build.mjs --check            # 页面过期、译文对不上原文或中文同名页对不上英文页时以状态 1 退出 / exit 1 when a page is stale, a translation no longer fits, or a Chinese sibling no longer follows its English page
node bilingual/build.mjs --outline skill    # 列出译文必须逐块对应的原文块 / list the source blocks a translation must follow
```

译文的每一块对应原文的同一块。两边的块数、块的类型、表格的形状或列表的项数不同，或者同一块里出现的数字不同，构建就拒绝合成。原文改了一个计数而译文没有跟着改，`npm test` 就不通过。标题不比较数字，所以章节编号可以一边用汉字，一边用数字。

Each block of a translation renders the same block of its source. The build refuses a pair that differs in the number or kind of blocks, in the shape of a table, in the length of a list, or in the numbers a block contains. When a count changes in the source and the translation does not follow, `npm test` fails. Headings are left out of the number check, so one side may number its sections in words.

同一套检查也用在文档的中文同名页上：`*.zh.md` 要与同名的英文页逐块对应，块的类型、表格的形状、列表的项数、块里的数字和链接去向都一样。命令里 `<占位符>` 的文字、公式里 `\text{}` 的文字和带注释的文字示例可以译，其余的代码和公式要原样复制。

The same checks hold the Chinese siblings of the documentation: a `*.zh.md` follows the English page of the same name block by block, with the same kinds of block, table shapes, list lengths, numbers and link targets. The words of a command's `<placeholder>`, of a formula's `\text{}` and of an annotated text sample may be translated; any other code and formula is copied exactly.

这项检查只发现结构和数字上的出入。它不能证明译文的意思与原文一致，译文仍然需要人来审。

The check finds differences in structure and in numbers only. It cannot show that a translation means what its source means, so a translation still needs a human review.

## 许可 / License

对照页和译文沿用各自原文的许可。skill 的各页和构建脚本是 Apache-2.0，详见 [NOTICE](../NOTICE)。

The parallel pages and the translations keep the license of the text they render: the Apache License 2.0 for the pages of the skill and for the build script. See [NOTICE](../NOTICE).
