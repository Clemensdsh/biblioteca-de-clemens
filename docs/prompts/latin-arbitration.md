# 提示词：拉丁逐词标注的“两个模型不一致”仲裁（交给 agy）

## 任务

四福音的拉丁逐词数据（词元、词性、词形）用两个标注模型各标了一遍，其中 **4001 个词**两边意见不一致。你要逐个词判断哪一边对，或都不对时自己给出正确标注。这是**语法判断**，靠拉丁文语法和该节上下文，不需要翻译。

## 输入与输出

- 输入：`Q:\Web-biblioteca\_sources\latin-gloss\arb\in-01.json` … `in-20.json`（共 20 批，每批约 200 个词，约 10 万字符；`batches.json` 列出批次）。
- 每个文件是“节”的数组，每节：
  - `ref`：出处，如 `mt 1:20`；`latin`：该节拉丁原文（克肋孟武加大）；`sigao`：同一节的思高中文（帮助理解句意；思高与武加大的节序偶有出入，可能在相邻节）。
  - `marked`：原文，待裁的词后面用 `«行.序»` 标出，与 `items[].id` 末两段对应。
  - `items`：该节里要裁的词。每项：`id`（词号，如 `mt.1.20.0.2`）、`word`（原文表面形）、`A`（lg 模型的标注）、`B`（md 模型的标注）。标注三项：`l` 词元、`p` 词性、`m` 词形。
- 输出：每批写一个 `out-NN.json`（与输入同目录、同编号），格式：

```json
{
  "mt.1.20.0.0": "B",
  "mt.1.20.0.2": "A",
  "mt.1.20.0.17": { "c": "C", "l": "filius", "p": "NOUN", "m": "Case=Voc|Gender=Masc|Number=Sing" },
  "mt.1.20.0.24": "skip"
}
```

  **每个词号都要有**，键与输入完全一致，不多不少。

## 怎么选

- `"A"`：A 对。`"B"`：B 对。
- `"C"` 并给 `l`、`p`、`m`：A、B 都不对，你自己给出正确标注（写法见下）。
- `"skip"`：形式和上下文都不足以判断（极少用，宁可按语法选一边，不要滥用）。
- 两边只是**写法不同、实质一样**（如词元拼写 u/v、-us/-um 变体，或一边多写了一个次要特征），选 **A**。
- 判断依据：词形本身、句法（介词支配的格、形容词与名词的一致、动词的人称数与主语的一致、分词与所修饰的词的一致、`ut`/`cum` 等引导的虚拟式）、该节的句意。
- 专名：词元写成通行的拉丁形式（如 `Iesus`、`Petrus`、`Ierusalem`）；`p` 为 `PROPN`。若一边把普通词标成专名（如 `Euntes`、`Benedictus` 是分词/形容词），选对的一边。
- 词元写法：LatinCy 的习惯——u/v 不分（写 `u`，如 `uirgo`、`seruus`）、i/j 不分（写 `i`）、`ae`/`oe` 写成两个字母；名词用单数主格，形容词用阳性单数主格，动词用第一人称单数现在时主动（`sum`、`dico`、`uideo`）；分词和动名词归到动词词元；专名首字母大写，其余小写。

## 自定标注（C）的写法

- `p`（词性，UPOS）：`NOUN PROPN VERB AUX ADJ ADV PRON DET ADP CCONJ SCONJ NUM PART INTJ X`。
- `m`（词形）：用 `|` 连接的 `键=值`，**只写有意义的特征**，参照 A/B 里现成的写法。可用键值：
  `Case`=Nom/Gen/Dat/Acc/Abl/Voc；`Gender`=Masc/Fem/Neut；`Number`=Sing/Plur；`Person`=1/2/3；
  `Tense`=Pres/Past/Fut（未完成过去时和完成时都记 `Tense=Past`，用 `Aspect=Imp`/`Aspect=Perf` 区分；将来完成、过去完成也用 `Tense=Fut`/`Past`+`Aspect=Perf`）；
  `Mood`=Ind/Sub/Imp；`Voice`=Act/Pass；`VerbForm`=Fin/Inf/Part/Ger/Gdv/Sup；`Degree`=Pos/Cmp/Sup；`PronType`=Prs/Dem/Rel/Int/Ind/Ref/Rcp/Tot/Neg；`Poss`=Yes。
  副词、介词、连词等没有词形就让 `m` 为空字符串。

## 节省工作量的建议

- 一批一批做，批与批之间互不依赖，可以并行（每批交一个子代理）。
- 回答只写 `out-NN.json`，不要写解释；`C` 项不需要备注。
- 大多数项是“格”“性”“时态”的歧义，先用句法快速判断；仅当 A、B 都不符合句法时才用 `C`。

## 校验与禁止

- 每批写完后运行（在 `Q:\Web-biblioteca\biblioteca-de-clemens` 下；这个命令**只校验、不改任何数据**）：
  `node scripts/bible/latin-arbitration.mjs check "Q:\Web-biblioteca\_sources\latin-gloss\arb"`
  应当最终显示“缺文件 0 个，问题 0 个”。
- **不要**运行 `apply` 子命令（它会改仓库里的数据，由我来跑）。不要改 `in-NN.json`，不要改仓库里的任何文件，不要提交 git，不要用 GPU。
- 写一段 `Q:\Web-biblioteca\_sources\latin-gloss\arb\REPORT.md`：A/B/C/skip 各多少、skip 的词号及原因、你发现的系统性问题（例如“某类词总是被 lg 标错”）。

## 结束后（我做）

我会运行 `apply` 把裁定写进数据（B、C 项改写标注，删除已裁定词的“不一致”标记），给新冒出来的词元补简义，再重跑体检和测试，然后发布。
