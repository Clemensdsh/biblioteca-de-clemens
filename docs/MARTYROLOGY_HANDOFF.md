# 殉道圣人录（Martyrologium Romanum）交接文档

更新：2026-12-15。写给接手的新 agent。先读 `CLAUDE.md`，再读 `docs/status/martyrology.md`（2026-12-23 的现状与待办），再读本文。旧日志在 `docs/archive/progress-2026-12.md`（带“殉道圣人录”的几节）。**不要擅自提交、合并、推送、部署**（用户的既定规则）。

## 0. 当前状态与恢复步骤（2026-12-15 收工）

**状态：** 圣人录功能已上线（`main`），**在圣人录译稿本身翻完之前，圣人录组件和时辰礼仪页里的圣人录部分到此为止**（用户决定），不再扩展。下面第 1–8 节是详细资料；其中第 6 节的“已知问题与待办”有不少已经做完，**以本节为准**。

**已完成并上线：** 时辰礼仪页“圣人录”标签（单独诵读）与晨祷/午前祷/午时祷/午后祷之后加圣人录；日期规则（圣周三日不诵读、复活主日、移动庆节、圣家节 12/29 宣报 12/30）；日期宣报、赞辞（拉中逐条对齐）、短句、短读经、祷词、降福与遣散，小标题拉丁/中文并列；月龄宣报（任选）；升天节/圣体圣血节地区选项（只在相关日子出现）；70 条页脚脚注（上标 + 小字附注，仅拉丁）；拉丁文对 PDF 的逐词核对（脚注、含越南人名的条目、所有只过 OCR 的条目、977 个存疑词）；译稿术语统一（短句 *versiculus*、辞世、圣人）；`vue-tsc` 类型检查可用；手机上 8 个时辰标签一行全显（只显示中文名，“诵读日课”折两行）。

**已决定不做：** 咏唱谱和调式（时辰礼仪页本身都没有）；圣人录与弥撒的任何连接；统一 æ/œ 写法（照 PDF）。

**译稿翻完（1–6 月）后再做，按顺序：**
1. `node scripts/martyrology/fix-zh-luna.mjs <index.md> public/data/martyrology/bilingual/luna.json`：译稿里手抄的月龄表一律按原书改（`luna.test.ts` 会校验），再同步两份 `index.md`（仓库副本 `pages/martyrologium-translation/index.md` 与 `Q:\文库\罗马殉道圣人录翻译计划\index.md`，目前逐字节相同）。
2. 重新生成数据（第 4 节的命令，**要带 `--footnotes scripts/martyrology/footnotes.json`**）：`build-bilingual.mjs` 然后 `build-frame.mjs`；看 `manifest.json` 的 warnings（尤其 `count-differs`：页面按条号逐条对齐拉丁与中文，条数或编号对不上会错位）。
3. 改 `features/martyrology/bilingualData.test.ts` 里“中文只有 7–12 月、共 184 天”的断言（译完后应为 366 天），跑 `npx vitest run features/martyrology features/coniunctio`。
4. 看页面：1–6 月中文栏的“〔此部分中文尚未译出〕”提示会自动消失；抽几天看逐条对齐。
5. 提交推送前只暂存自己的文件（`public/data/martyrology`、`scripts/martyrology`、`features/martyrology`、`components/martyrology`、`pages/liturgia-horarum/index.vue`、`components/liturgiaHorarum/LhHour.vue`、译稿、文档）；工作区里别人并行的改动（`missale`、`scripts/liturgia-horarum` 等）不要碰；线上由 Cloudflare 从 `main` 构建，**用户明确说推才推**。

**可选/待用户定：**
- **脚注的中文译文**：70 条脚注页面只显示拉丁。要译的话，数据模型要给 `entry.notes[]` 加 `zh` 字段，`MartyrologyRite.vue` 的 `entryRows` 把中文脚注放进中文栏（现在 `zh` 行只有赞辞）。
- 约 4000 条正文（两份 OCR 一致、也没被上面抓到的）**没有逐字对 PDF**；错误应该很少。工具：`scripts/martyrology/qa-latin.mjs`、`docs/archive/GEMINI_VERIFY_PROMPT.md`（对 Gemini 的自包含提示词）、`merge-verified.mjs`。
- 页面上我拟的拉丁小标题（DIEI ENUNTIATIO、VERSICULUS 等）和月龄宣报的拉丁序数写法（décima tértia 等）书里没有例句，没有核对。
- 旧页面 `/martyrology/`（直接解析译稿 markdown，只覆盖已译月份）没有脚注、月龄、地区选项；与新页面互不影响，倾向不动。
- 2200 年以后的月龄表（书里说要另编）不支持。
- `vue-tsc` 还剩 20 个别人文件里的类型错误（`features/prima1962`、`components/missale`），没碰。

**经验（踩过的坑）：**
- 开发服务器（`npx valaxy --port 4859`）有时不热更新 `.vue` 的改动，页面一直跑旧代码；怀疑时先重启。
- 修正词级文字（`manual-fixes.json` 的 `words`）在清理之后、脚注挂接之前应用；**跨脚注号的修正要用 `entries` 整条替换**（保留上标，如 ¹⁰）。
- 不要凭“全书其他处都这样”去纠正原书写法（Polýcárpi、imperatórisæ、Memóriaa 都是书里如此）；以页图为准。
- 不要在命令里结束 `msedge` 进程：可能误关用户自己的浏览器。

## 1. 目标与现状

在时辰礼仪页（`/liturgia-horarum/`）里加入“圣人录”：原第一时辰经（Prima）的位置，单独诵读，也可接在晨祷或小时辰（午前、午时、午后祷）的结束祷词之后。拉丁与中文对照。

| 部分 | 状态 |
|---|---|
| 拉中数据库（每日条目，拉丁 366 天，中文 7–12 月 184 天） | 完成，已入库，有测试 |
| 框架经文数据（程序、移动庆节、短读经、祷词） | 完成，已入库，有测试 |
| 日期规则（圣周三日、复活主日、移动庆节、次日宣报） | 完成，有测试 |
| 旧 `/martyrology/` 页面的日期规则修复 | 完成 |
| 时辰礼仪页接入（标签、加圣人录、提醒框） | 完成，本机 Edge 截图看过 6 个场景 |
| 提交、部署 | **未做，用户没有要求** |

## 2. 用户的硬性要求（不可违背）

1. **时辰礼仪页凡出现圣人录，必须放醒目提醒：“圣人录中文是自译，并非法定文本，诵念须用拉丁文”。** 组件 `components/martyrology/MartyrologyNotice.vue`，文字固定。**2026-12-15 用户改为：整页只出现一次**，放在圣人录内容的开头（`MartyrologyRite.vue` 里），时辰标签栏上方那条和打印专用的那条都已去掉。后果：标签栏上的“圣人录”字样、以及打印时页头的 “Martyrologium · 圣人录” 标题排在提醒之前。新增任何出现“圣人录”字样的位置前，先想想这一点。
2. **不做圣人录与弥撒的连接。** 保险起见：晨祷页选了“加弥撒”时不提供圣人录。书里没有这种连接的规定（见第 6 节）。
3. 只做 Prima 位置的单独“时辰”，以及它与规定允许的时辰（晨祷、午前、午时、午后祷）的配合。诵读日课、晚祷、夜祷不提供。
4. 圣周三日的省略日期按**诵读当天**算（用户已同意）。
5. 版权不用顾虑（用户说梵蒂冈即将出新版，这一版将成历史文件）。

## 3. 文件地图

### 数据（`public/data/martyrology/bilingual/`，约 2.4MB）
- `01.json`–`12.json`：每月一个，键 `MM-DD`。每天 `{ la: { roman, entries[{n, star?, text, src?, ocr?}], absent? }, zh?: { heading, roman, luna[], entries[{n, star?, text, esOnly?}], notes? } }`。
  - 拉丁与中文**只按日期配对**，条目不逐条对齐（中文译本参考了西班牙语版，条数和内容可能不同）。页面里拉丁、中文各成一列。
  - `la.absent`：拉丁 2004 版本身没有的条目。目前只有 7/12 第 1 条（印本从 `2.` 起，西语版有“安基拉的普罗科洛与依拉里翁”，中文译本据此译出），中文该条标 `esOnly:true`。
  - `entries[].src === 'paddle'`：该条用 PaddleOCR 补回（原 OCR 丢了）。`ocr`：`initial-restored`、`replaced-by-paddle`、`manual` 表示首条开头被修补过。 2026-12-15 新增标记：`initial-s-restored`（丢失的装饰首字母 S 按规则补回）、`glue-split`（被公式式编号粘在上一条后面的原 OCR 文字，拆出为独立条目）；`manual` 现为 14 条。
  - **`entries[].notes[{ n, at, la }]`（2026-12-15 新增）：** 书里页底的脚注（70 条，多为 “Quorum nomina: …” 同伴殉道者名单；每月从 1 起连续编号）。`n` 是书里的脚注号，`at` 是脚注号在 `text` 里的位置（插在该位置之前），`la` 是脚注全文。页面把脚注号渲染成红色上标、脚注以小字加左侧竖线排在该条之后（`MrPair.vue`，数据→显示字符串见 `bilingual.ts` 的 `entryLine`/`entryNoteLines`）。中文侧没有对应脚注译文。脚注怎么念书里没有规定，页面只按版式呈现，不把它当必念文字。
- `frame.json`：框架经文。`luna`（月龄说明，拉中各自按序，不一一对应）、`ordo.intra`（程序 1–12）、`ordo.extra`（13–17）、`movable`（移动庆节 1–15，第 9、12 条带 `note`）、`readings`（短读经 1–58，共 66 个版本）、`prayers`（`head` 开场程式 + 1–36）。
- `luna.json`：366 天的月龄字母-数字表（`days['MM-DD'] = { lower[19], upper[12] }`）。**以原书为准**，由 `scripts/martyrology/extract-luna.mjs` 从 PaddleOCR 页面文本提取，经相邻日连续性检查，并对 PDF 抽查多天。每月 JSON 里的 `zh.luna` 原来是译本手录的，7 月 31 日起几乎全错，已按本表改正（`luna.test.ts` 保证两者一致；见第 6 节）。页面只读 `luna.json`。
- `manifest.json`：生成时的统计与告警。
- `movable-feasts.json`（`public/data/martyrology/` 下，旧页面用）：15 项中文文字，id 与 `MOVABLE_IDS` 对应。

### 代码
- `features/martyrology/rite.ts`：**日期规则核心**。`riteForReadingDate(readingDate)` → `{ targetDate, targetKey, mode: 'normal'|'announce-omitted'|'excluded', movable, christmasProclamation }`；`defaultReadingNumbers(date, savedDates)` 给短读经默认候选。测试 `rite.test.ts`（12 项）。
- `features/martyrology/liturgicalCalendar.ts`：旧文件，新增 `movableNumberOnDate`（纯日期推算移动庆节 1–15，不联网）、`MOVABLE_IDS`，并导出 `getEaster`、`diffDays`、`adventFirstSunday`。
- `features/martyrology/bilingual.ts`：数据类型、带缓存的 `loadFrame`/`loadMonth`/`loadLuna`、`latinDieLine`、`entryLine`。
- `features/martyrology/luna.ts`：月龄宣报（程序 10，任选）。`lunaAge(date, luna)`：年份 → 金数 → 闰余 `(11×(金数−1)−1) mod 30` → 字母（闰余 XXV 有黑红两个 F，金数 ≥12 取黑）→ 查当天表；金数为 1 的年份 1 月到朔望月末少 1（字母 P 例外）；只适用 2004–2199 年。`lunaLatin(n)`/`lunaChinese(n)` 出宣报用语。页面：`MartyrologyRite.vue` 的折叠区“任选项与地区习惯”里的“加月龄宣报”，月龄是**被宣报日**的，显示在宣报日期之后。
- `components/martyrology/MartyrologyRite.vue`：圣人录主组件（`form`: `laudes` | `minor` | `standalone`）。`MrPair.vue`：拉丁/中文两栏显示。`MartyrologyNotice.vue`：提醒框。
- `components/liturgiaHorarum/LhHour.vue`：新增 prop `trimEnd`——结束祷词块只显示到第一个 `Amen`（去掉晨祷的 “Dóminus nos benedícat…”、小时辰的 “Benedicámus Dómino”）。**注意这个文件有别人并行的改动（`showOwn` 等），改之前重新读。**
- `pages/liturgia-horarum/index.vue`：`TABS`（在 `PAGE_HOURS` 的晨祷后插入 `martyrologium`）、`ms` 勾选项（网址 `ms=1`）、`msAllowed`/`msOn`、提醒框、说明文字。
- `composables/useMartyrologyPage.ts` + `pages/martyrology/index.vue`：旧页面，已改用 `riteForReadingDate`；新增 `excluded` 状态。

### 脚本（`scripts/martyrology/`）
| 脚本 | 作用 |
|---|---|
| `build-bilingual.mjs` | 拉丁 OCR + 中文译本 → 每月 JSON。参数 `--la --zh --paddle a.json,b.json --fixes manual-fixes.json --out` |
| `latin-cleanup.mjs` | 拉丁入库前的确定性清理（首字大写残留、公式式编号粘连、脚注编号、Tự Đức），由 build-bilingual 调用；`manual-fixes.json` 的 `fixes`（首条开头）与 `words`（词级）也在这里的上游应用 |
| `qa-latin.mjs` | 拉丁二次核对：入库文字与 Paddle 整天逐词比对，列出差异块：`node scripts/martyrology/qa-latin.mjs public/data/martyrology/bilingual Q:\Temp\martyrologium-ocr\paddle-parsed.json --json hunks.json [--day 03-09]` |
| `extract-footnotes.mjs` | 从 Paddle 页文本提取页脚脚注 → `scripts/martyrology/footnotes.json`（70 条：月、号、PDF 页、全文；编号在 OCR 里丢了的按页序补，标 `numberInferred`）。脚注号在入库文字里被 OCR 成各种样子（普通数字、上标 ² ³、º、撇号），所以 `latin-cleanup.mjs` 的 `attachFootnotes` 按“每月出现的先后”与脚注 1,2,3… 一一对应（能读出数字的核对，不符告警）；正文里完全找不到脚注号的在 `manual-fixes.json` 的 `footnotes` 里手工指定位置。构建参数 `--footnotes scripts/martyrology/footnotes.json` |
| `merge-verified.mjs` | 把对 PDF 逐词核对的结果（子任务的 `out-*.json`）合并进 `manual-fixes.json`（`words`/`entries`）、`footnotes.json`（脚注全文）、`verified.json`（已逐词对过 PDF 的条目/脚注）；默认试运行，`--apply` 才写 |
| `build-frame.mjs` | 框架经文 → `frame.json`。参数 `--la --zh --fixes frame-fixes.json --out` |
| `manual-fixes.json` | 8 天首条开头的人工校对（对照 PDF 页图），另含 `absent`（7/12） |
| `frame-fixes.json` | 短读经 16、21、56 与移动庆节脚注的修补 |
| `ocr-paddle-batch.py` | PaddleOCR 批量重识别 PDF 页，可断点续跑；页码范围 `79-697` 或列表 `131,164` |
| `compare-ocr.mjs` | 把 paddle 页文本切成按日条目并与现有 OCR 比对（`--out` 输出 paddle-parsed.json） |
| `check-first-entries.mjs`、`check-frame-ocr.mjs` | 交叉检查工具 |
| `extract-luna.mjs` + `luna-fixes.json` | 从 PaddleOCR 页面文本提取每日月龄表 → `luna.json`：`node scripts/martyrology/extract-luna.mjs Q:\Temp\martyrologium-ocr\paddle public/data/martyrology/bilingual/luna.json --fixes scripts/martyrology/luna-fixes.json`。已对 PDF 核对的“书里真实不连续”写在脚本 `EXPECTED`；`luna-fixes.json` 只有 1 月 20 日（原书印成了 1 月 13 日的表，按前后日补正） |
| `fix-zh-luna.mjs` | 把译本 `index.md` 里每天月龄表的两行数字改成原书的（按 `luna.json`），其余不动，幂等，`--dry` 只报告：`node scripts/martyrology/fix-zh-luna.mjs <index.md> public/data/martyrology/bilingual/luna.json` |
| `crop-day.py`、`ocr-find-pages.py`、`ocr-paddle-page.py` | 看页图、找页码、单页识别 |

### 测试
`features/martyrology/{bilingualData,frameData,rite,parser,liturgicalCalendar,luna}.test.ts`。运行：`npx vitest run features/martyrology features/coniunctio`（49 项通过）。`luna.test.ts` 用高斯公式独立验证 2004–2099 年每年的教会满月（月龄 14），并逐年核对书里 2004–2033 的字母对照表。

## 4. 来源与重新生成

- 拉丁文：`Q:\文库\罗马殉道圣人录翻译计划\sources\latin_ocr.md`（2004 年第二版 OCR，**项目规定只读，不要改**）。西语参校本 `spanish_ocr.md` 同目录。
- 中文：`pages/martyrologium-translation/index.md`（网站仓库里的副本；权威源是 `Q:\文库\罗马殉道圣人录翻译计划\index.md`，用户在那边继续翻译 1–6 月）。
- PDF：`Q:\下载\Martyrologium Romanum (2004).pdf`（850 页，**PDF 页 = 书页 + 2**；自带文字层很差，不用）。
- PaddleOCR 中间结果在 `Q:\Temp\martyrologium-ocr\`（`paddle\`、`paddle300\`、`paddle-front\`、`*-parsed.json`、`frame.json`）。这是临时目录，可能丢；丢了就按脚本重跑（识别约 10 分钟，PaddleOCR 3.3.2 + GPU，用 `latin_PP-OCRv5_mobile_rec` + `PP-OCRv5_server_det`，运行时设 `PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK=True`）。
- **中文每推完一批后的操作：** 重新生成每月 JSON 即可补入新月份：

```
python -I scripts/martyrology/ocr-paddle-batch.py "Q:\下载\Martyrologium Romanum (2004).pdf" Q:\Temp\martyrologium-ocr\paddle 79-697 200
node scripts/martyrology/compare-ocr.mjs --paddle Q:\Temp\martyrologium-ocr\paddle --json <旧输出目录> --out Q:\Temp\martyrologium-ocr\paddle-parsed.json
node scripts/martyrology/build-bilingual.mjs --la "Q:\文库\罗马殉道圣人录翻译计划\sources\latin_ocr.md" --zh pages/martyrologium-translation/index.md --paddle Q:\Temp\martyrologium-ocr\paddle300-parsed.json,Q:\Temp\martyrologium-ocr\paddle-parsed.json --fixes scripts/martyrology/manual-fixes.json --footnotes scripts/martyrology/footnotes.json --out public/data/martyrology/bilingual
node scripts/martyrology/build-frame.mjs --la "Q:\文库\罗马殉道圣人录翻译计划\sources\latin_ocr.md" --zh pages/martyrologium-translation/index.md --fixes scripts/martyrology/frame-fixes.json --out public/data/martyrology/bilingual/frame.json
```

  注意：`compare-ocr.mjs` 比对需要一个“旧输出”的月度 JSON 目录；如果只想重新生成，可先用已入库的 `public/data/martyrology/bilingual` 作 `--json`。`paddle300-parsed.json` 只含 33 页（首条难识别的页，300dpi）。生成后必须跑测试；`bilingualData.test.ts` 里“中文只有 7–12 月、共 184 天”的断言要随翻译进度**改掉**（1–6 月译完后会失败，这是预期的）。
- 以后用 python 读下载的 PDF 时，按环境规定用 `python -I`，脚本放在别的目录。

## 5. 规则依据（《殉道圣人录》拉丁原文，在 `latin_ocr.md` 第 238–330 行）

- 总论 35：某日圣人赞辞常于前一日诵读。总论 36：宜在歌咏团中诵读，也可在团外。
- 程序 1：歌咏团中，晨祷结束祷词之后；诵读者径直从次日的纪事开始；以短句 “V. Pretiósa in conspéctu Dómini. R. Mors Sanctórum eius.” 作结。程序 2、3：其后可接一篇短读经（欢呼词 “Verbum Dómini / Deo grátias”）、一篇祷词；程序 4：降福与遣散。
- 程序 5、6：晨祷不宜时，可在任一小时辰结束祷词之后；小时辰：末尾加短句，继以 “Benedicámus Dómino” 及应答，或第 4 条程式。
- 程序 7：有移动庆节先宣报；复活主日当天先念复活纪念，再念次日赞辞。程序 8：圣周星期四、五、六诵读一律省略（拉丁：`Feria V Hebdomadæ sanctæ, Feria VI in Passione Domini et Sabbato sancto, lectio Martyrologii omnino excludatur, elogiis Sanctorum hac vice omissis`）。程序 9：圣诞前夕宣报十二月二十五日之后隆重咏唱圣诞宣报词。程序 10：月龄宣报任选。程序 11：带星号的条目仅限获准敬礼处。程序 12：移日、改期的附注。
- **页面实现对应：** `rite.ts` 按诵读日 R：R 是复活节前第 3、2、1 日（星期四、五、六）→ `excluded`；R 是复活节前第 4 日（星期三）→ 宣报星期四的日期后念移动庆节第 7 项“从略”（`announce-omitted`）；R 是复活主日 → 移动庆节第 8 项 + 次日赞辞；其余移动庆节按被宣报的那一天判断（赞辞集说明：置于“该日”赞辞之前）。
- **圣人录与弥撒：** 全书（拉丁、中文）和梵蒂冈 2001 年新闻发布会稿都没有这方面的规定。葡语评注 liturgia.pt 称“总在弥撒之外”，但 403 读不到原文，不当依据。Adoremus 转述圣诞宣报词可在夜间弥撒前咏唱（出自弥撒经书附录，不在本书程序里）。**用户已决定不做；如果之后要做，先问用户。** 另：站内“晨祷加弥撒”（`features/coniunctio/rules.ts`，《时辰礼仪总论》94 号）把晨祷嵌进弥撒，晨祷的结束祷词本来就没有，所以程序 1 的位置不存在。

## 6. 已知问题与待办（按建议优先级）

1. ~~手机窄屏、浅色主题、打印没看过。~~ **2026-12-15 已看（圣人录标签，2026-12-14）：** 390px 窄屏深色/浅色均无横向溢出，提醒框、拉丁中文上下叠放正常；打印（794px，print 媒体）拉丁中文两栏正常。看出一处问题已修：打印时顶部工具区（含提醒）被 `no-print` 隐藏，页头标题“Martyrologium · 圣人录”排在提醒之前，违反硬性要求 1——现在 `pages/liturgia-horarum/index.vue` 在 `martyrologium` 标签的文章最前面加了只在打印时显示的提醒（`.mr-print-only`）。**仍没看：** 其他日期/场景（如圣周、复活主日）的窄屏与打印；真正的浏览器打印预览/PDF 分页。`.no-print` 在子组件里需要自己的 `@media print` 规则（`MartyrologyRite.vue` 已加）。
2. ~~“诵读日课+晨祷+圣人录”的组合没截图~~ **已看**（`?date=2026-12-14&hour=laudes&plus=ol&ms=1`）。看出并修了一个问题：中文译本把“阿们。领：请赞美上主。答：感谢天主。”写在祷词同一行，`trimEnd` 只按行截断，拉丁已截到 Amen，中文栏却还留着“请赞美上主/感谢天主”。`LhHour.vue` 的 `rowsThroughAmen` 现在也把 Amen 那一行中文末尾的“领：…”删掉（`ZH_DISMISSAL`）。晨祷、午前祷已核对；午时、午后祷没逐个看，数据结构相同。
3. ~~Vue 组件没有做类型检查~~ **已能做（2026-12-15）：** 项目的 `tsconfig.json` 靠 `vite/client` 等类型包，现在装不上（缺包 + TypeScript 6 对 `baseUrl` 弃用报错，且 `vue` 在 pnpm 嵌套目录里），所以另建了 `tsconfig.typecheck.json`（不动项目自己的 tsconfig）：`npx vue-tsc -p tsconfig.typecheck.json`（vue-tsc 没装在项目里，npx 会临时下载）。范围是圣人录、时辰礼仪、coniunctio 相关的组件/功能/页面；用 `paths` 把 `vue` 指到 `node_modules/.pnpm/vue@3.5.39_typescript@5.9.3/node_modules/vue`（升级 vue 后要改），`tsconfig-shims.d.ts` 提供 `?raw` 导入的声明。我这边的文件已全部通过（修了 `pages/liturgia-horarum/index.vue` 的 `TABS` 泛型、`BilingualPsalm.vue` 的返回类型）；**还剩 20 个错误在别人的并行工作区里**（`features/prima1962/resolver.ts` 14、`components/missale/OrdoItems.vue` 5、`MissaleMass.vue` 1），没碰。
4. ~~圣家节日期~~ **已定（用户依书确认，2026-12-15）：** 圣家节是圣诞八日庆期内的主日；八日庆期内没有主日（圣诞节本身是主日）时在 12 月 30 日。圣人录提前一天宣报，所以在 12 月 29 日（诵读日）宣报——书里的“十二月二十九日”指的就是宣报日，与代码一致（`movableNumberOnDate` 的参数是被宣报日）。`rite.test.ts` 有 2022 年的用例。
5. ~~升天节、圣体圣血节的地区开关~~ **已做：** `MartyrologyRite.vue` 圣人录开头有折叠区“地区习惯”，两个勾选项（默认关＝周四）；选择记在 localStorage `martyrology-regional-feasts`，打印时不显示；传给 `riteForReadingDate` 的 options，有测试。旧页面 `/martyrology/` 没加开关（仍按周四）。圣体圣血节开关只有单元测试，没在页面上点过。
6. ~~月龄宣报~~ **已做（2026-12-15），有三点要用户知道/核：**
   - **中文译本里手录的月龄行是错的，用户授权按逻辑（原书）改掉，已改。** 对 PDF 核对：`index.md` 里 155 天（7 月 1 日、7 月 31 日起到 12 月 31 日）与原书不同——译本把两个 F 写成相等、数字序列“规整”成 30 1 2 3 3 4…，而书里是 1 2 3 4 5 6 5 6 7…。已用 `fix-zh-luna.mjs` 改写**网站仓库里的副本** `pages/martyrologium-translation/index.md`（只动月龄数字行，已 diff 确认），并重新生成 7–12 月 JSON（只有 `zh.luna` 变）。**权威源 `Q:\文库\罗马殉道圣人录翻译计划\index.md` 也已用同一脚本改好**（用户同意，说月龄表本来就是随便复制的，有问题就改；改后与仓库副本逐字节相同，备份在 `Q:\Temp\index.md.src-before-luna-fix`）。用户继续译 1–6 月时，月龄表不必再抄；若抄进来，同步前先跑一次 `fix-zh-luna.mjs`，否则 `luna.test.ts` 会报警。
   - **原书印刷错误（共三处，译本都照抄，没改译文）：** ①1 月 20 日的月龄表与 1 月 13 日完全相同，已按前后日补正（`luna-fixes.json`）；②③“临时对照表（2004–2033）”（PDF 第 28 页）里 2015 年闰余印作 IX（字母 k 应为 X）、2033 年印作 X（字母 N 应为 XXIX）。②③ 我曾误以为是译本笔误，对 PDF 核对后确认是原书印本如此；译本在表后加了“译者注”（两份 `index.md` 都有），`luna.test.ts` 按字母更正。
   - **宣报用语（用户 2026-12-15 已定，保留“月龄二十三。”）：** 站内、旧译、日文网搜都没有这句宣报的中文既有译法（旧书影印本网搜覆盖不到，不等于没有）；“月龄”是天文学通行术语（从朔起算、朔时为 0），“闰余”“金数”同取自中国历法与天文学名词。要点：书里数字 1 是朔日，所以是“第几日”，与天文月龄名义上差一天；教会月龄是算定月，可能与实测差一两天；不是农历。这些写成了译稿前言里的“关于‘月龄’（luna）一词的来历”（两份 `index.md` 都有，在“月龄表（Luna）”那段之后）。拉丁“Luna vicésima tértia.”的序数写法是我定的（照书里日期行的习惯，十位在前，如 “décima tértia”、18 “duodevicésima”、19 “undevicésima”），书的总论没给固定句式，仍未核。
   - 浏览器验证：2026-12-15 → 月龄六、12-20 → 十一（符合 12 月 9 日新月）；2031-12-31 宣报 2032-01-01 → 十八。
   **咏唱谱：已决定不做（用户 2026-12-15）。** 原书 “CANTUS MARTYROLOGII” 一章（书页 69–74，PDF 72–76）只有两项谱子：每天通用的赞辞诵读调（含 “Quarto Nonas ianuárii. Luna ……” 那一行，书页 70）和圣诞宣报词（书页 70–74）。时辰礼仪页本身都不放唱调，圣人录不开特例；页面不收任何谱面，也不标调式。**仍未做：** 2200 年以后的月龄表（书里说要另编）。
7. **数据质量（OCR）：**
   - **2026-12-15 做了一轮二次核对（拉丁）：** 用 PaddleOCR 的独立识别整天逐词比对（`scripts/martyrology/qa-latin.mjs`，一致率 99.11%，剩 965 个差异块，大多是 Paddle 自己把 æ/œ 认错），并扫了系统性问题，对 PDF 页图确认后修了：
     - **首字大写残留**（每天第一条，有时第二条，以两行高的装饰首字母开头，OCR 有固定几种坏法）：孤立大写字母 C/D/H/O 插在行里（30 处，删除并接回断词）、丢了首字母 S（18 条 “ancti…”，补 S，标 `ocr:\"initial-s-restored\"`）、行序错乱或首行丢失（02-14、02-23、03-07、06-03、09-23 五条，人工改写）、12-11 第 1 条混进月龄表字母行。
     - **带星号的条目编号被识别成 LaTeX 公式**（`$1 7 ^ { * }$`）：原 OCR 把下一条粘在上一条后面，Paddle 补条目时又插了一次，造成 12 处文字重复。已在公式处截断，下一条改用原 OCR 的完整文字（标 `ocr:\"glue-split\"`，不再标 `src:\"paddle\"`）。
     - **脚注编号**混进正文 44 处（“sociórum,13 mártyrum”），已删。脚注正文（多为 “Quorum nomina: …” 的同伴名单，约 45 处）原 OCR 没有，**入库数据里没有**；Paddle 的页文本里有（要不要收是设计问题，见下）。
     - 越南国王名 “T Đúc” → “Tự Đức”（35 处）。
     - 20 处词级修正（`manual-fixes.json` 的 `words`）：8 处两份 OCR 互相印证的错字（Gállix→Gálliæ、mionásticam→monásticam、cu→cum、Londíni→Londínii、Vincénti→Vincéntii、Evangéli→Evangélii、Anastási→Anastásii、primm→primum）、11 处首条里被断开的词（“insti tutiónem”）、11-18 第 1 条整句乱码。
     规则在 `scripts/martyrology/latin-cleanup.mjs`（由 `build-bilingual.mjs` 自动调用）；`bilingualData.test.ts` 里有对应的回归测试。
   - **仍然没做/没法做的：**
     - 两份 OCR 在同一处出同样的错，比对发现不了；Paddle 自己的错（æ→x 等）已用词表修过 3 处。
     - 全书只出现一次、却与某高频词只差一个字符的词有 977 个（`Q:\Temp\martyrologium-ocr\typo-candidates.json`，临时文件），含大量合法人名，需要逐个看上下文/PDF；这是下一步最有价值的核对。
     - `src:\"paddle\"` 的 13 条、`replaced-by-paddle` 的 18 个首条、`initial-restored` 的 168 个首条只过一两遍 OCR，没有逐字对 PDF。
     - 越南殉道者名单（11/24 第 1 条 117 人，及 11/24、12/19、1/7 等带越南名字的条目）变音符丢得很多（“Nguyn”“Trn”），没复核；这些名字的修复需要对 PDF 逐个看。
     - 原书的 `ǽ`/`œ` 在两份 OCR 里写法不统一（`sáculum`/`sæculum`、`faederatis`/`foederatis`、`háresi`/`hǽresi`），没有统一。
     - 脚注正文（同伴名单）是否入库待用户定：如要收，Paddle 的页文本里有，但需要把它们挂回对应条目。
   - 抽查方法：`qa-latin.mjs`（见上）、`check-frame-ocr.mjs`（框架经文）、对照 PDF 页图（`crop-day.py` 按“Die N 月份”裁出某天开头；PDF 页 = 书页 + 2）。
8. **短读经默认候选**（`defaultReadingNumbers`）是按礼仪日推算的建议，用户随时可在下拉框里改选；“短读经属于诵读那天的礼仪，而不是被宣报的次日”是我对书的理解，没有旁证，旧页面也据此改了。
9. **7/12 第 1 条：** 用户决定保留拉丁从第 2 条起。如果以后查到 2004 拉丁版确有此条（我查过 archive.org 的 `MartRom2004` 全文没有读，是个可查的出处），改 `manual-fixes.json` 的 `absent` 和 OCR 即可。
10. 旧页面 `pages/martyrology/index.vue` 的“第一时辰经”模式（`MartyrologyPrima1962.vue`，1962 年旧礼）没动，仍可用。

## 7. 验证方法（做改动后）

- 测试：`npx vitest run features/martyrology features/coniunctio`。全量 `npx vitest run` 里 `officium1962`、`rubricsZh` 等套件会失败，`artifacts/scratch/vue-render` 缺 `vue` 包，这些不在本功能范围，我没逐个查原因，不要把它们当作本功能的回归。
- 看页面：`npx valaxy --port 4859` 起开发服务器，Windows 自带 Edge 无头截图（`msedge.exe --headless=new --window-size=1100,3000 --virtual-time-budget=25000 --screenshot=out.png <url>`）。可用的网址：
  - `/liturgia-horarum/?date=2026-12-14&hour=martyrologium`（圣人录标签）
  - `…&hour=tertia&ms=1`（接在午前祷后；页面很长，窗口要 7000 以上）
  - `?date=2026-04-03&hour=martyrologium`（圣周五，不诵读）
  - `?date=2026-04-05&hour=martyrologium`（复活主日）
  - `?date=2026-01-14&hour=martyrologium`（1 月，仅拉丁）
  - `?date=2026-12-14&hour=laudes&plus=missa&ms=1`（加弥撒时无“加圣人录”）
  - 用完要关掉开发服务器（`taskkill /PID … /T /F`）。
- 缩小截图用 System.Drawing 裁剪后再看，节省上下文。
- **看窄屏/浅色/打印：** 无头 Edge 的窗口最小约 500px，`--window-size=390` 无效，截图会被裁。改用 CDP：`Q:\Temp\mr-tools\shot.mjs`（临时目录，可能丢；原理是 Node 24 自带 `WebSocket`，启动 `msedge --headless=new --remote-debugging-port --user-data-dir=<独立目录>`，调用 `Emulation.setDeviceMetricsOverride`、`Emulation.setEmulatedMedia`（`prefers-color-scheme` / `media:'print'`）、`Page.captureScreenshot` 的 `clip` + `captureBeyondViewport`，并可用 `Runtime.evaluate` 读元素位置）。命令行直接截图时也必须给 `--user-data-dir`，否则已有的 Edge 实例会吞掉请求、不出图；复用的配置目录可能缓存旧模块，改了代码后先删掉再截。
- **开发服务器可能漏掉文件改动：** 这次改 `LhHour.vue` 后，valaxy 开发服务器没有热更新（日志里没有对应记录），页面一直跑旧代码。改完发现现象没变，先重启服务器，别急着怀疑逻辑。关服务器时按端口找进程：`Get-NetTCPConnection -LocalPort 4859 -State Listen`，再 `taskkill /PID … /T /F`，并确认端口已释放。

## 8. 注意事项

- 工作区有别人的并行改动（missale 数据、`MissaleMass.vue`、`LhHour.vue` 里的 `showOwn`、`proper.test.ts` 等）。不要用 `git stash`、`git checkout` 清理，只改自己负责的文件，改之前重新读文件。
- `public/` 下的数据会随下次构建发布；构建、部署由用户决定。
- 旧日志在 `docs/archive/progress-2026-12.md`（2026-12-14、2026-12-15 几节）。完成可验证的阶段后更新 `docs/status/martyrology.md`，`progress.md` 只加一条简短的“最近变更”。
- 隐私：不要读取、传送用户的本机网络、系统区域设置等信息（项目外层 CLAUDE.md 的 cc-remote 规则）。
