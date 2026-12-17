# 圣咏调式（拉丁 + 中文）交接

分支 `feature/psalm-tones`（从 main 开出，**不合并、不推送**，除非用户明说）。最后一次提交 `87f7286d`。
进度细节另见 `progress.md` 末尾的 2026-12-16 / 12-17 几条；本文件是入口。

## 工作约定（用户的要求，必须遵守）

- 用本地文件工具；仓库是 `Q:\Web-biblioteca\biblioteca-de-clemens`，VPS 工作目录不是网站仓库。
- 工作区里有用户别的**未提交改动**（约 111 个文件，如 `MissaleMass.vue`、`public/data/missale/**`）：**不要 stash、reset、顺手提交**。提交只 `git add` 本功能的文件，逐个列路径。
- 报进度用具体数字（哪几个调、多少例通过），不说「快好了」。
- 许可证不明的先停下问。拉丁规则复用 jgabc，不自己重写。中文调式数据与拉丁是两套，**不从 jgabc 补齐或替换**。
- 不要自动批量标注中文中止点；放开方式见「待办」。
- 每个可验证阶段后在 `progress.md` 末尾追加一条（不用通读它，它有 800+ 行、单行很长）。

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
| `zhPsalm.ts` | 把页面的中文正文行点好（`pointBody`）；**`ZH_TONE_PSALMS` 白名单**在这里 |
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
  - **已知不确定**：下半句以「，」「：」收尾又后面没有带标记的行时，末行可能其实属于下一节，终止式会落错字。例：万有真原 `愿天主，我们的主耶稣基督的父受赞美，※ / 他在天上… / 赐给我们…： / 因为他在创世之前，`。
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

## 当前状态（2026-12-17）

- 拉丁：完成，已随提交，浏览器里 29 个选项都渲染通过。
- 中文：
  - 八调谱用户已确认；**第八调 × 圣咏 4 落字用户已试唱通过**。
  - 现在是**试点阶段**：`zhPsalm.ts` 里 `ZH_TONE_PSALMS = ['ZALM4', 'ZALM45_I']`，只有这两首的中文视图出现下拉（八个调都在下拉里）。**不要扩大白名单，用户试唱前不推广**。
  - 等用户试唱：**第三调 × 圣咏 4**（终止末字两音），**第七调 × 香港本圣咏 45**（起始与终止都有一字两音，且带 †；日期 2027-01-04 晚祷）。
- 测试：`features/psalmTone` + `features/liturgiaHorarum` 共 186 项通过。整站 SSG build 上一轮通过，但这一轮之后（`LhHour.vue`、新组件）**没有重跑**。

## 待办（按用户定的顺序；前两项等用户回复）

0. 用户回复两件事：(a) 圣咏 45 第 2 节 `因此天主永遠賜福給你。` 没有 ※，要不要补、补在哪、依据；(b) 「下半句末行不以句末标点结尾」是否进待审列表。
5. **全量开放中文**（在用户试唱第三、第七调之后）。改为**查例外**：符号齐全、结构正常的自动点词；下面几类进**待审列表**，**报各类数量**，不用逐首等用户确认；待审而未处理的节**显示原文不点词**：无中止、多中止、多折转、字数不够、「的了之」落终止式末两字（若用户同意还有「下半句末行不以句末标点结尾」）。要做：解除白名单、扫描全部两个版本、出待审列表与分类计数、测试、页面提示。
6. **并排视图**（`display === 'parallel'`）只出方案、**不写代码**：说明中拉分节对不上时，谱和点词怎么显示（现在并排按 `alignPsalm` 逐节配对，见 `features/liturgiaHorarum/align.ts`，它对这两个版本并不可靠：香港本圣咏 4 直接失败，万有真原会把几节并成一组）。要点：拉丁列和中文列各自按自己的分节点词；谱只放在各自列首节上方；对不上的段落不强配。
7. 整站 SSG build（`pnpm build`）合并前必须再跑一次；仍不合并、不推送。
- 拉丁并排视图目前**没有**接调式（只接了纯拉丁视图）。

## 环境坑（这些都踩过）

- **没有 ripgrep / grep**：用 `Select-String` 或 `mcp__cc__PowerShell`；Grep 工具不可用。
- dev server：`pnpm dev`，端口 4859。**它不会自动发现我改的文件**（也会因文件被占用崩溃），每次改完要杀掉重启：杀 4859 端口进程和命令行含 `valaxy` 的 node 进程，再用后台方式 `pnpm dev`，等约 30 秒。不要同时开两个。
- 写文件注意：不要在 PowerShell 双引号字符串或 here-string 里手写 U+00A0 / U+202F 等字符，也不要依赖 `${}`、反引号转义：这些字符会被归一成普通空格，代码里一律写 `\u00A0` / `\u202F` 转义，改文件优先用 Write / Edit 工具，批量替换用单引号字符串。改完用「含这些字符的行」检查一遍。
- 要渲染谱的页面，exsurge 需要真实浏览器；截图用 Playwright（装在**仓库外** `Q:\Web-biblioteca\_tmp-shots\`，用本机 Chrome `C:\Program Files\Google\Chrome\Application\chrome.exe`）。里面的脚本都不在仓库里：`shot.mjs`（拉丁亮/深/手机）、`layout.mjs`（「不显示」时与原页面的元素位置比对）、`scores.mjs`（29 个拉丁谱）、`zh.mjs`（八调谱）、`zhps4.mjs`、`zhtrial.mjs`（中文试点，参数在脚本顶部）、`editor.mjs`（中文编辑器端到端）。截图在 `_tmp-shots\out\`（`zh-tones\`、`zh-ps4\`、`zh-trial\`）。像素对比不可靠（同一代码连跑两次也不同），用元素位置对比。
- 深色模式切换：localStorage `vueuse-color-scheme`；显示模式 `liturgiaHorarum.display`（`latin`/`chinese`/`parallel`）；中文版本 `liturgiaHorarum.chinese`（`hkdlc`，缺省是万有真原）。
- 中文调式的 localStorage：`liturgiaHorarum.zhTone.v1:<圣咏键>`（调名）、`…:startEvery`、`…:check`；地址加 `?zhToneCheck=1` 也开检查模式。拉丁：`liturgiaHorarum.psalmTone.v1:<圣咏名>`。
- 测试里 `versionTags.test.ts`（别的功能的文件）原本 4–5 秒、默认超时 5 秒，负载下会超时，已加 30 秒（单独一次提交 `b8d6c94b`）。`titleZh.test.ts` 也在 3–5 秒，没动。
- 数据位置：站点数据在 `public/data/liturgia-horarum/`；中文行数据 `zh/<hkdlc|wanyou>/{common,titles}/NNN.json`，与拉丁行对应的行定义在 `zh/rows/{common,titles}/NNN.json`（按块 id、按下标对齐）。圣咏行的键匹配 `PSALM_KEY`（`features/liturgiaHorarum/align.ts`）。
- 不要读 `progress.md` 全文（单行极长）；用 `Get-Content -TotalCount` 截断行宽，或只看末尾追加的条目。

## 提交记录（均在 `feature/psalm-tones`）

`787dea2b` 拉丁 8G 端到端 → `febdd565` 逐词点词、† 三段、手动层、npm hypher → `b8d6c94b` versionTags 超时 → `c503b1d7` 中文八调表 → `bcbed23e` 中文点词与圣咏 4 第八调试点 → `87f7286d` 分节修正、手动层 v2、中文编辑器、第三/第七调试点。
