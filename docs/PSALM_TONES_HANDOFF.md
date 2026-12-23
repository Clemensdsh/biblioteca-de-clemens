# 圣咏调式（拉丁 + 中文）交接

已全部在 `main` 上（2026-12-23 核对：`feature/psalm-tones` 分支的提交都已包含在 main 里，分支可删）。
进度细节另见 `docs/archive/progress-2026-12.md` 末尾的 2026-12-16 / 12-17 几条；本文件是入口。给别的文本布置乐谱时看 `docs/SCORE_LAYOUT_LESSONS.md`（经验总结）。

> 2026-12-23 更新：时辰礼仪改用 lh-engine 后，测试数据改从引擎取：`testData.ts`、`zhData.ts` 读 `features/liturgiaHorarum/engineTestData.ts`（按 2021–2036 逐日拼装），不再读 `public/data/liturgia-horarum/`。psalmTone 现在也覆盖 `fixes.json` 里的备选圣咏，中文多了 20/24 篇，下面表里的待审数字因此偏旧。下文“数据位置”一条描述的旧导出已作废，中文改动走 lh-engine `data/zh/`（见 `docs/status/lh-zh.md`）。

## 工作约定（用户的要求，必须遵守）

- 用本地文件工具；仓库是 `Q:\Web-biblioteca\biblioteca-de-clemens`，VPS 工作目录不是网站仓库。
- 工作区里有用户别的**未提交改动**（约 111 个文件，如 `MissaleMass.vue`、`public/data/missale/**`）：**不要 stash、reset、顺手提交**。提交只 `git add` 本功能的文件，逐个列路径。
- 报进度用具体数字（哪几个调、多少例通过），不说「快好了」。
- 许可证不明的先停下问。拉丁规则复用 jgabc，不自己重写。中文调式数据与拉丁是两套，**不从 jgabc 补齐或替换**。
- 不要自动批量标注中文中止点；放开方式见「待办」。
- 每个可验证阶段后在 `progress.md`「最近变更」加一条（≤5 行），细节写进本文件。

## 功能一句话

时辰礼仪页（`pages/liturgia-horarum/`）每首圣咏上方有「圣咏调式」下拉（默认不显示）。选中后：首节上方显示 exsurge 渲染的纽姆谱（SVG，不存图片），各节点词。
- 拉丁：8 调所有终止式 + tonus peregrinus，共 29 个选项，规则全来自 jgabc。重音音节加粗，预备音节斜体。
- 中文：《天路妙音》127–134 八调（用户转写的 GABC，已确认无误），终止式内的字加粗，一字两音的字加下划线，不用斜体。
- 选「不显示」时与原页面一致（已用元素位置、宽高、文字逐项比对：电脑、手机各 46 个元素，0 处差异）。

## 文件地图

| 路径 | 作用 |
|---|---|
| `vendor/jgabc/` | jgabc 原文件（Unlicense，提交 d2e19f2c）：`psalmtone.js`、`util.js`、`la-hypher.js`、`LICENSE`、`SOURCE.md`。**不改**。连字符引擎用 npm `hypher`（BSD-3），不再留 jquery.hypher 副本 |
| `features/psalmTone/jgabcSandbox.ts` | 拼出 jgabc 的运行源码（prelude + hypher + 规则 + 我们的胶水）。jgabc 会改 `String`/`Array` 原型，所以只在独立环境跑：浏览器是 Worker，测试是 `vm` |
| `jgabc.worker.ts` / `toneClient.ts` | Worker 及其客户端，选中调式时才懒加载 |
| `psalmHtml.ts` | 拉丁圣咏 HTML 解析：逐词替换，数字、引号、红色 †、✠、破折号、小型大写 span、未闭合 `<p>` 原样保留；`R.`/`(R. …)`/`Ant.` 行不进节；行首、行末的标记不切 |
| `point.ts` | 拉丁点词入口 `pointPsalm`：解析、套手动数据、问 jgabc、逐词校验（任何词变了就整节不点并报原因） |
| `tones.ts` | 29 个拉丁选项（调名 + 终止式，如 `8G`、`1f`） |
| `renderScore.ts` | GABC → SVG（exsurge-ts，颜色用 `currentColor`，深色模式可读） |
| `overrides.ts` / `overridesClient.ts` | **手动数据层**（拉丁和中文共用，见下） |
| `zhTones.ts` | 中文八调表（GABC + 简谱 + 各调「1」所在字母）、`zhToneGabc`（带简谱数字的谱）、简谱读回函数 |
| `zhPoint.ts` | 中文分节与点词（核心规则，见下） |
| `zhPsalm.ts` | 把页面的中文正文行点好（`pointBody`）；`zhToneAllowed(key)` = 所有 PSALM_KEY（白名单已在 2026-12-20 解除） |
| `zhReview.ts` / `zhReview.test.ts` | 待审列表：把 `pointBody` 的未点词/提示按类归档，全站扫描、锁定数量；`PSALM_REVIEW_WRITE=1` 时写 `docs/psalm-tones-review/{hkdlc,wanyou}.tsv` |
| `testData.ts` / `zhData.ts` | 测试辅助：遍历站点全部拉丁 / 中文圣咏 |
| `components/liturgiaHorarum/PsalmTone.vue` | 拉丁：下拉 + 谱 + 点词 + 编辑器（`?psalmEdit=1`） |
| `components/liturgiaHorarum/LhHour.vue` | 接入点：拉丁视图包 `PsalmTone`；中文视图（`display === 'chinese'`）的圣咏行自带下拉、谱、点词、检查模式 |
| `components/liturgiaHorarum/ZhToneEditor.vue` | 中文编辑器（检查模式里） |
| `pages/liturgia-horarum/index.vue` | 只多传了 `:zh-version="chineseVersion"` 给 4 处 `LhHour` |
| `public/data/psalm-tones/overrides.json` | 手动数据（v2：`latin` + `zh`），随站点发布 |
| `features/psalmTone/fixtures/ps4.json` | 圣咏 4 两个版本的行数据（测试用） |
| 测试 | `psalmTone.test.ts`、`zhTones.test.ts`、`zhPoint.test.ts`、`zhPs4.test.ts`、`zhScan.test.ts` |

## 拉丁：要点

- 点词分三段：`A † B * C` = 折转（jgabc 的 `getFlexGabc` 调）/ 中止 / 终止。支持的标记形式只有：无标记、`*`、`† *`。别的形式不猜，整节不点并报原因。
- 全库 667 个圣咏文本、7611 节：10 节因标记形式特殊没点，**已用手动数据处理**，解释已由用户确认：紧跟在 `*` 后的 † 不当切点，其余标记照切；Te Deum 的 `* * *` 保持 `skip`（它有自己的曲调，不套八调）。
- 验证（`psalmTone.test.ts`）：29 个选项各自的谱音高轮廓 = jgabc 调表，每个半节加粗数 = 调表的重音符数，全部圣咏逐词不变。完整扫描默认只跑 8G 全量 + 其余选项抽样；`PSALM_TONE_FULL=1` 跑全部 19,343 次（约 50 秒）。
- 对经调式暂无数据源，没做。数据结构留位置但不抓 gregobase，不猜。
- 夜祷圣咏 4、133 已在 2026-12-19 夜祷核对，圣咏 90 在 2026-12-20 夜祷核对（数据里编号是 Vulgata 号在前，如 `Psalmus 90 (91)`）。

## 中文：规则（`zhPoint.ts`）

- 符号以**中文文本自己的**为准（用户已确认）：行末 `※`、`*` = 中止；行末 `†`、`＋` = 折转；行首 `†` 不切；不照拉丁补或删 †，与拉丁不一致不算错误。香港本里 `※` 和 `*` 不同时出现在同一文本，`†` 和 `＋` 也不同时出现。
- 一字一字位，标点和引号不占位。起始从节首正数（**默认只首节**，可勾「每节起始」）；折转落在 † 前最后一字；中止从 `*` 前最后一字倒数；终止从节末最后一字倒数（可跨行）；其余全在诵念音上。字位数 = 该调表里该部分的组数。
- 数据里**节没有标记**（无空行、无编号）。分节规则：上半句读到以中止结尾的行；下半句读到第一个以句末标点（。！？；，可跟引号）结尾的行，或停在下一个带标记的行之前；中止行后紧跟中止行 = 同一节多个中止；无标记而以「。」结尾的行 = 无中止的节。
  - **下半句不以句末标点（。！？；）结尾**（下半句是读到下一个带标记的行才停的）：末行可能其实属于下一节，终止式会落错字。**用户 2026-12-20 定：进待审列表，逐个审核，不自动点词。**代码里是 `zhPoint.ts` 的 `UNSURE_END`。例：万有真原 `愿天主，我们的主耶稣基督的父受赞美，※ / 他在天上… / 赐给我们…： / 因为他在创世之前，`。
  - 全量：香港本 309 篇 3234 节，下半句多于一行 31 节；万有真原 311 篇 3269 节，17 节（`zhScan.test.ts` 锁定了这些数）。
- 单列、不自动处理、不点词：无中止、多中止、多折转、半句字数不够（需要字数 = 起始 + 折转 / 中止，不压缩）。「的、了、之」落在终止式末两字只**警告**，不改。
- 手动数据优先于自动。

## 手动数据层（拉丁、中文共用）

文件 `public/data/psalm-tones/overrides.json`：`{ version: 2, latin: [...], zh: [...] }`。

- 拉丁条目键：圣咏名 + 节范围 + 该节原文 hash（`hash53`）。可定义每节的 `cuts`（中止、折转切点，按词序）或 `skip`。
- 中文条目键：版本（`hkdlc`/`wanyou`）+ 圣咏键（`ZALM4`）+ **行范围**（正文行，1 起）+ 原文 hash。用行范围而非节号，因为节是按符号分的，分法变了节号会变。可补行末 `※`/`†`（不改源文本），可指定某个部分起于哪个字（`place`，它从那个字起、覆盖该部分的字数）。**必须写 `basis`（依据）**，测试会查。
- **文本变了 → 条目不套用**，页面提示「手动数据与原文不符（原文已改？）」；绝不套到别的行上。`zhPs4.test.ts` / `psalmTone.test.ts` 里有失配用例，并检查每条条目都还对得上现行数据。
- 编辑器：拉丁在地址加 `?psalmEdit=1`；中文在检查模式里。本机修改存 localStorage（`liturgiaHorarum.psalmTone.edits.v2`），「导出 JSON」得到合并后的完整文件，手动替换仓库里的 `overrides.json` 并补 `basis`。
- 现有条目：拉丁 10 条（见上）；中文 1 条：万有真原 `ZALM4` 第 18–19 行补 `※`（依据：香港本同节行末有 `*`，拉丁 Ps 4,9 同位置有 `*`；位置同香港本，用户定）。

## 当前状态（2026-12-20）

- 拉丁：完成，已随提交，浏览器里 29 个选项都渲染通过。
- 中文：
  - 八调谱用户已确认；用户说第八、第三、第七调试唱「当作通过」，最后统一验收。
  - **白名单已解除**：所有圣咏和圣歌（PSALM_KEY）的中文视图都有下拉，八个调都在里面。规则无法确定的节**显示原文、不点词**。**待审只写在文档里，不写在页面上**（用户 2026-12-20 定；检查模式里仍有每节的未点原因）。
  - **圣咏正文缺行已在上游修好**（2026-12-20）：`Q:\文库\新礼拉丁日课进度\zh\tools\pair.py` 的 `psalm_segments` 原来会丢掉与对经同文的圣咏行（例：圣咏 44「你英俊无比，谈吐温雅，※」）。已修、重导出，补回 38 个键的缺行（网站仓库提交 `3f192342`，上游 `dbc0eba`）。香港本 `ZALM34_I`、`ZALM117` 因版本重选没套用，见 progress 或对话记录。
  - **待审列表 = 规则没法点词的节**（全站两个版本、各调，`zhReview.test.ts` 锁定）。香港本 309 篇 3241 节，万有真原 311 篇 3277 节：

    | 类别 | 香港本 | 万有真原 |
    |---|---|---|
    | 没有中止（源数据里没有 ※/*：多是短节、没标的 Gloria） | 24 | 33 |
    | 多中止 | 2 | 1 |
    | 下半句有多行且末行不以句末标点结尾（节末不确定） | 2 | 2 |
    | 半句字数不够（只在第四调） | 6 | 7 |
    | 点了词的节（第一、第八调） | 3213 | 3241 |
    | 「的、了、之」落终止式末两字（已点词，只提示，第八调） | 99 | 102 |

    - **节末不确定的规则 2026-12-20 改了**：原来凡是下半句末行不以句末标点结尾的都算待审（香港本 121、万有真原 110），但其中 119 / 108 节的下半句只有**一行**，而「中止之后的那一行一定属于这一节」（有中止的节必有下半句），所以是确定的，现在照常点词。只有下半句多于一行时，末行才可能是下一节的开头，才算不确定（各 2 节：`CHVAL_EF1` 第 1 节、`ZALM89_III` 第 7 节；`ZALM123` 第 2 节、`ZALM40_II` 第 5 节）。
    - **「待审」没有要用户做的事**：用户 2026-12-20 定，按源数据来，不补不改；这个列表只是「没点词的节」的清单。
    - **抽查（2026-12-20）**：拿思高圣经（万有真原站 `wanyouzhenyuan.cn/index.php?chapter=<希伯来编号>&m=bible&template=23&version=sigao`）对了圣咏 4:9、10:4–5、50:4、69:5、105:8–10、119:169–170、132:18、134:2、139:6 和弗 1:3–4，**都不缺数据**：差异只是 LH 译文与思高译文不同，或一个句子跨节（行末「，」「：」）。思高页面只能引短句，无法整篇比对。
    - 完整列表（每节原文、类别、哪几个调）：`docs/psalm-tones-review/hkdlc.tsv`、`wanyou.tsv`。

- 测试：`features/psalmTone` + `features/liturgiaHorarum` 共 196 项（2 项仅在 `PSALM_REVIEW_WRITE=1` 时跑）。整站 SSG build 这一轮**没有重跑**。浏览器里 3 页（2027-01-04 晚祷两个版本、2026-12-21 晨祷）各调下拉、谱、点词、待审提示正常，0 个 page error。

## 待办（按用户定的顺序）

1. **待审**：源数据照旧，不改；列表留作文档（`docs/psalm-tones-review/*.tsv`）。以后用户要处理哪一节，用手动数据层 `overrides.json`（补 ※/†，或指定部分起于哪个字），不批量自动。
2. **并排视图已实现**（2026-12-20，见 `docs/archive/PSALM_TONES_PARALLEL_PLAN.md`）：一个调式选择、拉丁和中文都用同一调，配对成立时按组切开，不成立时左右整块各点各的，不强配。`LhHour.vue` 里 `par*` 函数，`features/psalmTone/latinTone.ts`。
3. ~~合并前跑整站 build~~：已合并进 main，12-23 引擎切换时 `pnpm run build` 通过。

## 环境坑（这些都踩过）

- **没有 ripgrep / grep**：用 `Select-String` 或 `mcp__cc__PowerShell`；Grep 工具不可用。
- dev server：`pnpm dev`，端口 4859。**它不会自动发现我改的文件**（也会因文件被占用崩溃），每次改完要杀掉重启：杀 4859 端口进程和命令行含 `valaxy` 的 node 进程，再用后台方式 `pnpm dev`，等约 30 秒。不要同时开两个。
- 写文件注意：不要在 PowerShell 双引号字符串或 here-string 里手写 U+00A0 / U+202F 等字符，也不要依赖 `${}`、反引号转义：这些字符会被归一成普通空格，代码里一律写 `\u00A0` / `\u202F` 转义，改文件优先用 Write / Edit 工具，批量替换用单引号字符串。改完用「含这些字符的行」检查一遍。
- 要渲染谱的页面，exsurge 需要真实浏览器；截图用 Playwright（装在**仓库外** `Q:\Web-biblioteca\_tmp-shots\`，用本机 Chrome `C:\Program Files\Google\Chrome\Application\chrome.exe`）。里面的脚本都不在仓库里：`shot.mjs`（拉丁亮/深/手机）、`layout.mjs`（「不显示」时与原页面的元素位置比对）、`scores.mjs`（29 个拉丁谱）、`zh.mjs`（八调谱）、`zhps4.mjs`、`zhtrial.mjs`（中文试点，参数在脚本顶部）、`editor.mjs`（中文编辑器端到端）。截图在 `_tmp-shots\out\`（`zh-tones\`、`zh-ps4\`、`zh-trial\`）。像素对比不可靠（同一代码连跑两次也不同），用元素位置对比。
- 深色模式切换：localStorage `vueuse-color-scheme`；显示模式 `liturgiaHorarum.display`（`latin`/`chinese`/`parallel`）；中文版本 `liturgiaHorarum.chinese`（`hkdlc`，缺省是万有真原）。
- 中文调式的 localStorage：`liturgiaHorarum.zhTone.v1:<圣咏键>`（调名）、`…:startEvery`、`…:check`；地址加 `?zhToneCheck=1` 也开检查模式。拉丁：`liturgiaHorarum.psalmTone.v1:<圣咏名>`。
- 测试里 `versionTags.test.ts`（别的功能的文件）原本 4–5 秒、默认超时 5 秒，负载下会超时，已加 30 秒（单独一次提交 `b8d6c94b`）。`titleZh.test.ts` 也在 3–5 秒，没动。
- 数据位置（**已过时**，2026-12-23 起见文首说明）：站点数据原在 `public/data/liturgia-horarum/`；中文行数据 `zh/<hkdlc|wanyou>/{common,titles}/NNN.json`，与拉丁行对应的行定义在 `zh/rows/{common,titles}/NNN.json`（按块 id、按下标对齐）。圣咏行的键匹配 `PSALM_KEY`（`features/liturgiaHorarum/align.ts`）。
- **中文数据的上游**在仓库外：`Q:\文库\新礼拉丁日课进度\zh`（有自己的 git；`AGENTS.md`/`STATUS.md` 先读）。配对 `tools/pair.py` → `tools/review_batch.py 2022-01-01 2026-11-30 OUT.tsv pairs/`（约 4 分钟）→ `tools/export_site.py`（约 8 分钟）→ `site/zh-*.json`。文本 id 是（锚点+正文）的哈希，正文一变 id 就变，旧判定要靠 `review/aliases.tsv` 接上；导出时每个锚点取「判定 OK 里出现最多」的版本，所以改配对规则后个别锚点会换版本。网站数据只改了变化的行（把旧文本整串换新文本，核对旧文本全部命中后再写）。上游 python 要加 `-X utf8`，输出到文件再读。
## 提交记录（原在 `feature/psalm-tones`，现都在 main）

`787dea2b` 拉丁 8G 端到端 → `febdd565` 逐词点词、† 三段、手动层、npm hypher → `b8d6c94b` versionTags 超时 → `c503b1d7` 中文八调表 → `bcbed23e` 中文点词与圣咏 4 第八调试点 → `87f7286d` 分节修正、手动层 v2、中文编辑器、第三/第七调试点。
