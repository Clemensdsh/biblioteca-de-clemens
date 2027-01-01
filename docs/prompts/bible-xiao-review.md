# 提示词：萧静山《新经全集》四福音——1981 扫描本 OCR 错字核对（交给 agy）

你要做的是**看图选字**：逐条看一张小图，判断扫描本上印的是哪个字，把结果填进 JSON。不要改别的东西。

## 背景（三句话）

- 我们把 1981 年《新经全集》（萧静山译，中国天主教教务委员会准）的扫描本 OCR 成了文字，又用另一个 2020 整理版的独立 OCR 对照。两版文字大多相同，有 199 处小差异（一两个字）。
- 差异有两种来源：①我们对 1981 扫描本的 OCR 认错了字（如“千”认成“干”）；②2020 整理版自己改了字或也有 OCR 错。**以 1981 扫描本上实际印的字为准**，不以哪一版的文字为准。
- 原书的异体字、旧写法、明显的印刷误字（如“诱感”）**一律照原书，不要当成错**。你的任务只是判断“扫描本上印的是 text81 还是 text2020”。

## 输入

全部在 `Q:\Web-biblioteca\_sources\xiao-bible\review\`：

- `items.json`：199 项。每项字段：
  - `id`：唯一编号，如 `玛窦福音.4.10.0`（书.章.节.序）
  - `text81`：我们的 OCR 读出来的字（可能为空＝我们漏了字）
  - `text2020`：2020 版的字（可能为空＝2020 没有这个字）
  - `context`：1981 文字里差异处前后的几个字（含标点）
  - `located`：是否已定位到扫描页；`image`：裁图相对路径（`crops/<id>.png`）；`printedPage`、`pdfPage`：所在页
- `crops/<id>.png`：扫描页上那一行的放大图。**红框**框的是 `text81` 所在的字；若 `text81` 为空（漏字），图里没有红框，请看该行里 `context` 对应的位置。
- `decisions.json`：空模板，`{"<id>": {"choice": ""}}`，你来填。

## 怎么判断

逐项看图，填 `choice`：

- `"81"`：图上印的确实是 `text81`（我们的 OCR 对，2020 版不同）。`text81` 为空时，表示图上此处**确实没有**那个字。
- `"20"`：图上印的其实是 `text2020`（我们的 OCR 错了）。`text2020` 为空时，表示图上此处**没有** `text81` 这个字（我们多认了）。
- `"skip"`：图不清楚、红框没框对位置、两个字都不像，或者 `located` 为 false 且你无法自己找到。**宁可 skip，不要猜。** 需要说明时写 `"note"`。

只判断红框里那个字（或该位置有无字）。不要顺手修正图上其他地方你觉得不对的字。

## 对于没有定位到的项（`located: false`，约 21 项）

先 `skip`，不要花力气。除非你能用下面的方法轻松找到：1981 扫描本 PDF 是 `Q:\文库\未分类\电子书\新经全集 (中国天主教教务委员会准) (Z-Library).pdf`，`PDF 页 = 印刷页 + 11`，各福音的印刷页范围：玛窦 1–97、玛尔谷 98–161、路加 162–273、若望 274–367。自己找到并确认后可以填。

## 输出

- 直接编辑 `decisions.json`（不要改 `items.json`、不要改 `crops`）。格式：

```json
{
  "玛窦福音.4.10.0": { "choice": "81" },
  "玛窦福音.5.41.0": { "choice": "20", "note": "扫描本是‘千’" },
  "玛窦福音.7.24.0": { "choice": "skip", "note": "墨迹模糊" }
}
```

- 199 项每项都要有 `choice`（`81`/`20`/`skip`）。
- 完成后运行校验（在 `Q:\Web-biblioteca\biblioteca-de-clemens` 下）：
  `node scripts/bible-xiao/apply-review.mjs "Q:\Web-biblioteca\_sources\xiao-bible\parsed\recon" "Q:\Web-biblioteca\_sources\xiao-bible\review\decisions.json" "Q:\Temp\apply-check"`
  输出应是 `applied N failed 0`。`failed` 不为 0 就把失败项检查一遍（多半是 choice 填错了项）。
- 最后在 `Q:\Web-biblioteca\_sources\xiao-bible\review\REPORT.md` 写一段报告：各 choice 的数量、`skip` 的编号清单及原因、任何你觉得系统性的问题（例如“某个字形总被认错”）。

## 禁止

- 不要提交、推送 git，不要改 `biblioteca-de-clemens` 仓库里除校验命令输出外的任何文件。
- 不要重新 OCR，不要改 `_sources\xiao-bible\` 下除 `review\decisions.json`、`review\REPORT.md` 以外的东西。
- 不要用 GPU。全程只是看图与编辑 JSON。

## 结束后（给我）

我会用 `apply-review.mjs` 把 `choice: "20"` 的项落到数据上，再生成站内分片（`scripts/bible/build-xiao.mjs`）。上下文与规则细节见 `docs/status/bible-xiao.md`。
