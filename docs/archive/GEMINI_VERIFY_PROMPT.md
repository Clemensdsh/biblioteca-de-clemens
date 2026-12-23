# 给 Gemini 的提示词：《殉道圣人录》拉丁文对着 PDF 逐词核对

> 用法：把下面“提示词正文”整段贴给 Gemini（需要它能读本机文件、运行 python/node、查看图片）。一次只让它做一个任务（见“任务清单”），做完把输出 JSON 交回来，由 Claude 校验后合并。
> 2026-12-15 写成。之前用 Claude 子任务跑过一轮，额度耗尽停了；已完成的输出在 `Q:\Temp\mr-verify\out-A1.json`、`out-A2.json`（尚未合并）。

---

## 提示词正文

你是一个细致的校对员。工作环境是 Windows，工作目录 `Q:\Web-biblioteca\biblioteca-de-clemens`。

### 背景
网站里有《罗马殉道圣人录》2004 年第二版（*Martyrologium Romanum*, editio altera）的拉丁文，是 OCR 出来的，有错。你的任务是**对着 PDF 原书页图，逐词核对**一份清单里的文字，找出与书上印刷不符的地方，产出**带证据的修正清单**。清单会由别人校验后合并进数据，所以：**宁可标“不确定”，不要猜**。

### 你能碰什么、不能碰什么
- **只读**：整个仓库（不要改其中任何文件，不要运行 git）、PDF。
- **只写**：`Q:\Temp\mr-verify\` 下你自己的输出 `out-<任务名>.json` 和图片目录 `img-<任务名>\`。
- 不要读取或传送用户本机的网络、系统区域设置、账号等隐私信息；不要访问与任务无关的网站（核对越南人名规范写法时可以查维基百科）。

### 工具
- 原书 PDF：`Q:\下载\Martyrologium Romanum (2004).pdf`（只读）。**PDF 页码 = 书页码 + 2**，从 1 数起。
- 渲染一页或页的一部分成 PNG（再用你的看图能力读它）：
  `python -I Q:\Temp\mr-tools\render-page.py "Q:\下载\Martyrologium Romanum (2004).pdf" <PDF页码> <输出.png> [dpi=110] [y0=0..1] [y1=0..1]`
  y0/y1 是页高比例（页底脚注：`0.6 1`；只看上半：`0 0.5`）。正文 100–120 dpi 够；脚注小字、越南语变音符用 150–200 dpi，**并只截要看的那一段**（整页太大读不清）。Python 一律加 `-I`。
  若 `Q:\Temp\mr-tools\render-page.py` 不存在，用下面这个等价脚本（PyMuPDF）：
  ```python
  import sys, fitz
  pdf, page_no, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
  dpi = int(sys.argv[4]) if len(sys.argv) > 4 else 110
  y0 = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
  y1 = float(sys.argv[6]) if len(sys.argv) > 6 else 1.0
  page = fitz.open(pdf)[page_no - 1]; r = page.rect
  page.get_pixmap(dpi=dpi, clip=fitz.Rect(r.x0, r.y0 + r.height * y0, r.x1, r.y1 if y1 == 1.0 else r.y0 + r.height * y1)).save(out)
  ```
- 某天/某条在 PDF 的哪一页：`node Q:\Temp\mr-tools\where.cjs 09-28 2`（日期 [条号]，在仓库目录下运行）。清单里一般已给了 `pdfPages`。
- 当前入库的文字：`public/data/martyrology/bilingual/MM.json` 的 `days['MM-DD'].la.entries`（清单里已带全文）。
- 另一份独立 OCR（PaddleOCR）的页文本：`Q:\Temp\martyrologium-ocr\paddle\pNNNN.txt`（NNNN = PDF 页码）。只当线索，**不能当依据**；依据只有页图。

### 书的版式（先看懂再核对）
- 每天一个块：`Die 20 ianuarii` 标题，下面一行罗马历日期和 `Luna:`，再下面是两组字母-数字的月龄表（**不用核对**），然后是赞辞条目。
- 条目编号（“12.”“13*.”）和正文里上标的脚注号（²³ 等）**不属于要核对的正文**，别管。
- **每天第一条（有时第二条）以两行高的装饰大写首字母开头**（如 “S” 占两行），OCR 常在这里出错：行序错乱、首行漏字、夹进孤立字母、首字母丢失。核对这里要特别仔细。
- **页底有小字脚注**（“Quorum nomina: sancti … ”：同伴殉道者名单），在清单的“脚注”任务里核对；脚注可能延续到下一页页顶。
- 条目可能跨页（页底到下一页页顶）。

### 怎么核对
1. 渲染清单里条目所在的页，**把整条文字与页图逐词对**（不是抽查）。
2. **照书上印的写**，不要“改正”成你认为对的拉丁文：
   - 重音符（á é í ó ú ý）和连字 æ œ ǽ **按书上印的**（书里有的词用 æ 有的用 œ，不要统一，不要现代化）。
   - 专名（人名地名）照印，包括外语名字（波兰、越南、朝鲜罗马字等）。
   - **朝鲜罗马字的 ŏ、ŭ 书上印的是短音符（breve：ŏ ŭ Ŏ Ŭ），不是抑扬符（caron：ǒ ǔ）。** 入库数据里写成了 caron，那是 OCR 的错；你写 `to` 时按书上印的用 breve。
   - 行末连字符断词（“Shiwo-/zuka”）要接成一个词；书里本身带连字符的复合名（Dumoulin-Borie、Hui-sun、Pyŏng-ju）保留。拿不准标不确定。
3. 与入库文字有差异的地方，每处记一条修正：`from` 取**足以在该条里唯一定位**的一小段（通常 2–4 个词，含出错的那个词），`to` 是书上印的同一段。差异很多或整条乱码时，给 `entry`（整条正确全文）。
4. **没有差异**的条目也要报：放进 `clean`（说明你确实逐词对过了）。
5. 看不清、页图上就是模糊的：`confidence:"low"`，写 `note`，不要硬猜。

### 输出格式（`Q:\Temp\mr-verify\out-<任务名>.json`，UTF-8）
```json
{
  "task": "D1",
  "clean": ["01-02#1", "01-03#1"],
  "fixes": [
    { "kind": "word", "key": "02-14", "n": 3, "from": "Romæ via Flamínia", "to": "Romæ via Flaminia", "pdfPage": 151, "confidence": "high", "evidence": "第 3 行 “Romæ via Flaminia” 无重音" },
    { "kind": "entry", "key": "11-24", "n": 10, "text": "<整条正确全文>", "pdfPage": 641, "confidence": "high", "evidence": "…" },
    { "kind": "footnote-text", "month": 9, "n": 13, "text": "<整条脚注正确全文>", "pdfPage": 543, "confidence": "high", "evidence": "…" }
  ],
  "unsure": [ { "ref": "07-09#1", "note": "第 5 行 “…” 看不清，可能是 A 或 B" } ]
}
```
- `kind` 只有 `word` / `entry` / `footnote-text`。`confidence` 取 `high`（页图上清晰可辨）/ `medium` / `low`。
- 条目引用写成 `"MM-DD#条号"`；脚注引用写成 `"月-脚注号"`（如 `"9-13"`）。
- 每完成一批就把当前结果写盘（不要等全部做完），这样中断了也不会丢。

### 做完之后
最后用一段话汇报：核对了多少条/页、多少处修正、哪些不确定、有没有发现清单之外的系统性问题（例如整页都有同一种错）。不要自己改仓库里的数据文件。

---

## 任务清单（一次做一个）

输入清单都在 `Q:\Temp\mr-verify\`（若丢了，见文末“重新生成输入清单”）。

| 任务名 | 输入文件 | 内容 | 状态 |
|---|---|---|---|
| A1 | `in-A1-footnotes-m01-06.json` | 1–6 月脚注 17 条 | **已完成并已合并**（6 处修正，11 条无差异） |
| A2 | `in-A2-footnotes-m07-08.json` | 7–8 月脚注 24 条 | **已完成并已合并**（4 处修正，20 条无差异） |
| A3 | `in-A3-footnotes-m09-12.json` | 9–12 月脚注 28 条（11 月脚注 4 的越南名单归 B2） | **已完成并已合并**（10 处修正，18 条无差异） |
| B1 | `in-B1-vietnamese-m01-06.json` | 1–6 月含越南人名的赞辞 41 条 | **已完成并已合并**（56 处修正，14 条无差异） |
| B2 | `in-B2-vietnamese-m07-12.json` + `in-B2-footnote-nov4.json` | 7–12 月越南人名赞辞 49 条；11 月脚注 4（117 位越南殉道者的名单，PDF 页 641 页底起，延续到后面几页） | **已完成并已合并**（93 处词级、11-24 第 10 条重写、11 月脚注 4 的 117 位名单全文；12 条无差异；1 处因 `from` 对不上被拒，08-01#15） |
| D1 | `in-D1-entries-m01-04.json` | 1–4 月只过 OCR 的条目 59 条 | 未完成 |
| D2 | `in-D2-entries-m05-08.json` | 5–8 月 88 条 | 未完成 |
| D3 | `in-D3-entries-m09-12.json` | 9–12 月 78 条（11-24 第 1 条已人工重抄，跳过） | 未完成 |
| C | 见下 | 977 个存疑词 | 未开始 |

**A（脚注）**：对每条脚注，渲染它所在 PDF 页的**页底**（`y0=0.6 y1=1.0`，dpi 140–170），脚注全文与页图逐词对（外语拼写、变音符、括号里的别名、分号逗号、“et” 的位置）。文字在页底突然断掉时看下一页页顶，把续文接上。输出 `footnote-text`。

**B（越南人名）**：OCR 把越南名字里带多个变音符的元音大量丢了（Nguyễn→“Nguyn”，Trần→“Trn”，Việt→“Vit”，Đức→“Đúc”；ạ ậ ế ề ễ ệ ọ ộ ớ ờ ở ợ ụ ứ ừ ử ữ ự 都会被吃）。dpi 150–200 只截该条所在一小块。可用维基百科 “Vietnamese Martyrs” 名单辅助判断规范写法，但**以页图为准**，不一致时照页图并在 `note` 里说明。许多名字重复出现，`from` 要带相邻词保证唯一。

**D（只过 OCR 的条目）**：清单里的 `flag` 含义：`initial-restored` = 每天第一条，开头的两行高装饰首字母由 OCR 补回；`initial-s-restored` = 开头丢了 S 按规则补回；`replaced-by-paddle` = 整条改用另一份 OCR；`paddle` = 该条是另一份 OCR 补的；`glue-split` = 被拆出的条目；`manual` = 已人工校对（也再核一遍）。开头两三行的行序和每个词是重点，其次是全文每个词的重音、æ/œ、专名。同一页有多个清单条目时一张图一起看。

**C（977 个存疑词）**：文件 `Q:\Temp\martyrologium-ocr\typo-candidates.json`（每项：`at`=“MM-DD#条号”、`raw`=入库的词、`craw`=与它只差一个字符的高频词、`cf`=高频词出现次数）。这些是“全书只出现一次、却与某高频词只差一个字符”的词，**大多是合法的人名或罕见词，不是错字**。做法：按 `at` 所在页渲染（先用 `where.cjs`），看书上印的到底是 `raw` 还是别的写法；只有书上印的与 `raw` 不同才记一条 `word` 修正；与 `raw` 相同的不用报（也不用放 clean）。建议按 `cf` 从大到小做，每做 50 个写一次盘；同一页的多个候选合并看图。输出任务名 `C1`、`C2`…（每批 ~150 个一个文件）。

---

## 重新生成输入清单（若 `Q:\Temp\mr-verify\` 丢了）
`Q:\Temp\mr-tools\mk-inputs.cjs`、`split-b.cjs`（临时目录，也可能丢）生成它们；逻辑是：
- 脚注：`scripts/martyrology/footnotes.json`（70 条）按月分组，并查出每条脚注属于哪个条目（`entry.notes` 里 `n` 相同者）。
- 越南人名条目：入库拉丁条目里匹配 `/[ĐđĂăƠơƯư]|Nguyn|Trn\b|Văn\b|Phm\b|Vit\b|Đinh|Đình/` 的（90 条）。
- 只过 OCR 的条目：`entry.ocr` 或 `entry.src` 为 `manual`、`initial-restored`、`initial-s-restored`、`replaced-by-paddle`、`glue-split`、`paddle` 的（225 条）；`pdfPages` 来自 Paddle 页文本里 “Die N mensis” 标题所在的页到下一天标题所在的页。

## 交回之后（给 Claude 的备忘，不是给 Gemini 的）
1. `node scripts/martyrology/merge-verified.mjs Q:\Temp\mr-verify\out-XX.json --min high`（试运行，看采纳/拒绝）；满意后加 `--apply`。
2. 朝鲜名的 caron→breve：合并前先决定是在 `merge-verified.mjs` 里统一替换（ǒ→ŏ ǔ→ŭ Ǒ→Ŏ Ǔ→Ŭ），还是依赖 Gemini 输出的 `to` 已是 breve；入库的其余朝鲜名（A 以外的条目）也要一并处理。
3. 重新生成数据：见 `docs/MARTYROLOGY_HANDOFF.md` 第 4 节，加 `--footnotes scripts/martyrology/footnotes.json`；跑 `npx vitest run features/martyrology features/coniunctio`；把 `public/data/martyrology/bilingual/*.json` 和 `manifest.json` 从临时输出目录拷回。
