# 当前状态（更新：2026-12-23）

唯一入口；细节看 `docs/status/` 与 `docs/archive/`。

## 仓库与部署

- 网站仓库 `Q:\Web-biblioteca\biblioteca-de-clemens`，远端 GitHub `Clemensdsh/biblioteca-de-clemens`，分支 `main`。
- Cloudflare Pages 直接从 `main` 构建发布（`pnpm run build`），网址 <https://clemensdsh.xyz/>。仓库没有启用 GitHub Pages。
- Cloudflare 用 Node 22.16（`.node-version`），构建链上的脚本只能是 `.mjs`，不能 import `.ts`。离线脚本不受此限。
- 只在用户明确要求时提交、推送、合并、部署。

## 架构一览

- **lh-engine** `Q:\Web-biblioteca\lh-engine`：新礼时辰礼仪引擎（纯 TS），公开仓库 `Clemensdsh/liturgia-horarum-engine`（12-23 建，含 `data/`）。`data/latin` 与 `data/zh` 是权威源；`tools/bundle/sync-to-site.ts` 同步到 `features/liturgiaHorarum/engine/` 与 `public/data/liturgia-horarum-bundles/`。浏览器实时拼装 1900–2199。
- **officium-engine** `Q:\Web-biblioteca\officium-engine`：1962 日课引擎，公开仓库 `Clemensdsh/officium-engine`，同步进 `features/officium1962/`。
- **officium-data** `Q:\Web-biblioteca\officium-data`：1960 数据分片（本地 git，无远端），同步到 `public/data/officium1962/bundles/1960/`。
- 上游：`Q:\文库\新礼拉丁日课进度\lh`（2014 拉丁 PDF、SQLite 底库、旧 sourcekit）与 `\zh`（中文配对 `tools/pair.py`）。
- 其他组件（弥撒、圣人录、哥特日课、`/dies/`、科普特日课、汉文馆）都在网站仓库内。

## 进行中

- 新礼拉丁与引擎：Vel 审计、回归基线 → `docs/status/lh-latin.md`
- 新礼中文：万有真原缺口、《每日颂祷》全书 OCR、圣咏对齐 → `docs/status/lh-zh.md`
- 弥撒礼仪：离线脚本要改用引擎礼历、post-2002 庆日、专用颂谢词 → `docs/status/missale.md`
- 1962 日课：中文缺口（夜课读经、集祷经）、利类思分行 → `docs/status/officium1962.md`
- 1962 夜课圣经读经（据拉丁通行本改思高）：12-30 由 Sonnet 子代理分组在做，共 128 组。因额度暂停：12 组已完成，6 组暂停时在跑，从 g-0937 起没派发，还没合回 lines.json。复核清单在 `resources/officium1962-readings/groups/REVIEW.md`，接手方法见 `docs/status/officium1962.md`。
- 1962 赞美诗翻译库：12-30 导出 150 首，按诗节，需要译 723 节；用户交给 agy 逐首翻译、自己逐首审。体例和提示词在 `resources/officium1962-hymns-zh/`；导入脚本和页面并排显示还没做 → `docs/status/officium1962.md`
- 1956 港版《罗马弥撒经书》译文选项：12-30 只做了可行性调查。PDF 只有节期部分；2025–27 年拉丁块命中 12.9%，节期祝文命中 157/169。未实施，等用户决定 → `docs/status/officium1962.md`
- 哥特日课：正式页 `/breviarium-gothicum/` 是 PL 86 版（数据 `public/data/breviarium-gothicum-pl/`，由 `Q:\文库\西班牙日课-v2` 导出）；纸本 ver2、ver1 存档 → `docs/status/gothicum.md`
- 殉道圣人录：暂停，等译稿翻完 → `docs/status/martyrology.md`
- 瞻礼单 `/dies/`（原名今日礼仪）：五个礼都有逐日信息（12-27 加加色丁礼；同日加东叙利亚传统 · 儒略历，依 Maclean 1894，含礼仪读经）→ `docs/status/dies.md`
- 每日犹太祈祷/读经：在未合并分支 `origin/siddur-daily` → `docs/status/siddur.md`
- 《彌撒經典》（1670）中拉对照：12-26 试点 3 篇（将临二、圣诞子夜、精修主教），拉丁取 Divinum Officium 1570 系统；中文须逐篇对页图重切，拉丁全部对上。用户定：拉丁照录 DO，中拉不合处当利类思意译不改，重点在切分配对；17 世纪印本 3 种已下载到 `_sources\missale-romanum-17c`，按需查。卷一按篇对印本页码/DO；卷二已完成（逐篇精校＋本人通读，`resources/missale1670-latin/curated-vol-2.json`，777 段、574 段配拉丁，乱码 7 段据页图补录），脚本在 `scripts/missale1670/`，输出 `vol-1.json`、`vol-2.json`；卷一：总礼规（RG，unavoce-ve.it）、弥撒礼节（RS，Documenta Catholica）已逐条精校（`curated-vol-1.json`，拉丁在 `latin-front.json`，脚本 `front-sources.mjs`、`build-latin-front.mjs`）；缺憾处理、预备经、年历说由 Haiku 子任务精校（卷一 8 篇全部有精校表，`check-curated.mjs` 校验通过）。Haiku 试改卷二第一批：多为无谓的起点截短，且把将临三进台经圣咏句并进礼规（改坏），未并入；其文字问题清单保留：`artifacts/m1670-curate/issues-vol1-batch3.json`（12 条）、`issues-vol2-batch1.json`（27 条），供日后定位页图重扫。注意 Read 工具单行超 2000 字会截断，精校材料要分行。**12-27 全书重识别**：PP-OCRv5（本机 GPU，环境 `Q:\Web-biblioteca\_sources\ocr-env`，torch 不装）＋ `_sources\ocr-tools\reorder.py` 按坐标排阅读顺序（双行小字先右后左），726 页结果在 `_sources\ocr-v5\`；`build-text-v5.mjs` 按篇接成 `text-v5/vol-N.json`；`port-curated-v5.mjs` 把旧精校表移植到新文本，移植不全的 16 篇由 Haiku 修；`segment-masses.mjs <卷> --v5` 输出 `vol-N.v5.json`（卷二 731 段、536 段配拉丁，DO 各部分无缺；卷一 8 篇 305 行，已经 Haiku 复查合并）。新文本无标点；弥撒常规/正典页（卷三开头）与礼历表的排序还要另调。新会话接手用 `docs/prompts/missale1670-latin.md`。卷三至五待做 → `docs/missale1670/LATIN_PARALLEL_PILOT.md`。未接页面、未提交。
- 圣教日课 `/officium-sinicum/`（12-28 已推送）：两排可拖动模块，早/中/晚公念式，不存状态；早晚课等据《要经汇集》，瞻礼经据站内《周年瞻礼经》、按 1962 礼历配篇（含移期）。同日修周年瞻礼经录文 5 篇圣母德叙祷文、误加小字等。四样经未录入 → `docs/status/officium-sinicum.md`
- 弥撒规程 `/missale-1962/`（12-29 已推送）：1962 拉丁弥撒常规 × 1948《彌撒規程》双栏对照，模式一完成；第二阶段当日专有经文、右栏切换、手机/暗色目视检查待做 → `docs/status/missale-1962.md`
- 私人晨晚祷 `/oratio-privata/`（12-29 已合并 main 并推送，分支已删）：晨祷取当日弥撒读经与结束祷词，晚祷取次日诵读日课两篇，余为固定经文；版式照时辰礼仪页；入口只在首页文章置顶（星期六纪念圣母取消置顶）；规则与引擎逐日比对，测试 124 项通过；弥撒数据仅 2021–2036 → `docs/status/oratio-privata.md`
- 圣经页 `/biblia/`：新约 27 卷，左右栏各选一版（拉丁克肋孟武加大／新经全集／思高，可选同版或空成单栏，默认左拉丁右新经全集）；另有“拉丁逐词（试验）”：四福音已做（LatinCy lg 标注＋机器生成简义，经第二遍自动体检复核；前 300 高频词元待人工读一遍，`_sources\latin-gloss\top300-review.tsv`；4001 个“两模型不一致”的词经 agy 仲裁，01-03 已全部落地（未提交），报告 `_sources\latin-gloss\arb\REPORT.md`）；01-03 另把 273 个义项有缺口的词元补成多义项（`scripts/bible/latin-sense-misses.mjs`），未逐项核对。卷名简称已统一为思高；Glossa Ordinaria 注释（试验）玛窦福音 28 章已译（机器试译待校，本地，未提交）→ `docs/status/bible-glossa.md`；版本另有 SBLGNT 希腊文（约 7:53–8:11 据 Nestle 1904 补）与官话和合本 1919，卷名用语随左栏中文版本（可手动切换）。01-02 已推送；页面没在浏览器里目视检查过 → `docs/status/bible-xiao.md`、`docs/status/bible-interlinear.md`
- 周年瞻礼经：已上到 PDF 第 317 页，之后是否继续待确认（记录见 `docs/archive/progress-2026-11.md`、`-12.md`）。

## 待用户决定

1. `siddur-daily`：用户定以后再做，暂不合并（网址/分馆、日落切换、以色列/海外届时再定）。
2. 《每日颂祷》全书 OCR（本机 GPU 约 40 小时）何时做。
3. 圣人录脚注（70 条，只有拉丁）要不要译、要不要入库同伴名单。

12-23 用户已定（细节在各 status 页）：
- 新礼圣人专用/通用：拉丁通用历有、中文本日历没有的任选纪念，中文回退到通用部分（含各处任选按钮），简短注明中文本无此纪念、取自通用部分、文本不对应；等《每日颂祷》OCR 后实施（`docs/status/lh-zh.md`）。
- “不自译”只针对新礼（与弥撒）。1962 没有法定中文译本，只能站内自译，量大，按专门文档做（夜课圣经读经约 4100 行要做；固定句/祝福词的站内译文保留）（`docs/status/officium1962.md`）。
- 弥撒：文字照官方文本，不改字；圣周四、圣周五等为对应拉丁、补全省略所做的编辑性加工保留，只需确认文字本身没写错（`docs/status/missale.md`）。
- 圣人录 1 月中文已加（12-23）。
- Reinink 一书暂不动，问题记在 `docs/BOOKS_COLLECTIONS.md`，以后再查。
- 利类思异体字一概照原书，不改。

## 已知问题与遗留测试失败

- 弥撒离线脚本已改用 `scripts/missale/lh-calendar.mjs`（lh-engine 礼历，形状同旧年表）；重跑 `build-proper.mjs` 输出与原来逐字节一致。它依赖同级目录 `Q:\Web-biblioteca\lh-engine`。
- `scripts/generate-prima1962-data.mjs` 仍把报告写到 `docs/prima1962-*.md`，这些报告已移到 `docs/officium1962/reports/`。
- 1962 测试：仍失败的只有 12-23 前就失败的 4 个文件（`homepageEntry`、`productionIsolation`、`productionPage` 查旧源码写法；`fullOccurrenceJsonl` 缺 gitignore 的大文件）。`schema.test`、`releaseIntegration.test` 测旧按年格式，已删；离线翻译工作区绑定旧发布，`translationCorpus` 2 项、`structuredTranslationWorkspace` 1 项标了 skip（是否迁到引擎待定）。li-leisi 脚本与测试改由 officium-engine 同步算块（`scripts/officium1962/li-leisi/do-data.mjs`，依赖同级 `Q:\Web-biblioteca\officium-engine`）。
- `vue-tsc -p tsconfig.typecheck.json` 还有约 20 个错误在 `features/prima1962`、`components/missale`（12-15 记录，待确认）。
- 引擎版时辰礼仪页没在手机宽度下目视检查过。
- `Q:\文库\新礼拉丁日课进度\lh` 的 M4 审计工具与结果已本地提交（`94abd38`）；`vel_reach.py` 没跑，`pdf_units.py` 的 `SITE` 指向已移走的旧导出，下次要改指 lh-engine `data/`。`zh/STATUS.md` 停在 11-05。
- officium-data 没有远端，只在本机。上游 lh 目录的远端 `Clemensdsh/Ratio_computatralis_pro_Liturgia_Horarum_Latina`（私有，旧引擎项目）网站不用，本地比它多 4 个提交未推送。
- 圣人录的存疑词清单与截图工具在 `Q:\Temp`，有丢失风险。
- 开发服务器（端口 4859）改 `.vue` 后常不热更新，先重启再验证。

## 待清理

- 新礼旧导出与旧脚本：已移出仓库（`79b8a2fb`），在本地归档 `Q:\Web-biblioteca\_archive\liturgia-horarum-old-export-2026-12-23\`。用户定用几天没问题后删除；删后 lh-engine `verify-hours`/`verify-html` 失去回归基线（可从网站 git 历史取回）。线上旧地址还有 Cloudflare 边缘缓存（s-maxage 7 天），带查询参数已 404。
- 1962 旧按年数据 `public/data/officium1962/years/`、`shared/`、`experimental/`、`reports/`：已删除（`79b8a2fb`），线上已 404。旧的按年运行时代码（`features/officium1962/runtime/` 的 `loadHour`/`loadDay` 等）与按年构建脚本已无用，未删。旧的按年构建脚本与 `package.json` 里 `officium1962:build-year` 等命令是否删，待确认。
- 分支 `feature/psalm-tones`（本地与远端）、`origin/gh-pages` 已于 12-23 删除。`.github/workflows/gh-pages.yml`（现在只做构建检查）的文件名可改，待确认。
- 未跟踪的草稿：`artifacts/`、`scripts/liturgia-horarum/codex/ocr-out/` 下的运行输出。
- `public/images/cross-lotus-mini.svg` 已不用，未删。

## 约定

- 新礼时辰礼仪与弥撒：中文只用官方译本，不自译礼仪文本。对不上的标“文本不对应”或留空并记原因，不硬配；中文文字与标点原样保留，不做繁简转换（新礼香港本的简体视图除外）。弥撒的文字照所取的官方文本（平日的万有真原/台湾主教团线上文本、圣三日等的《感恩祭典》），不改字；为对应拉丁或补全书上省略（如“以上……”补全结语）所做的编辑性加工保留（用户 12-23 定）。
- 1962 日课与圣人录：没有法定中文译本，站内自译（页面注明非法定文本）；量大的部分按专门文档做。利类思译文照原书（异体字不改）。
- 按普世罗马礼历；地方日历的特殊文本不混入。
- 提交、推送、合并、部署只在用户明说时做。工作区常有并行改动：只暂存自己的文件，不 stash、reset、checkout。
- 改文件用 Edit/Write 工具。PowerShell 里不要写含中文、中文引号、`\n`、反引号的替换文本（出过多次事故）；批量改写写成脚本再运行，用完删。
- 本机没有 rg/grep，用 `Select-String` 或 `git grep`。
- 用本机 GPU（4060）或 Colab 之前先问用户。
- 汇报用具体数字；不把“不需要 OCR 的改动”说成“免费”。
- 站点全局样式会隐藏带 `lang` 的 `span`/`div`，拉丁用 `<i lang="la">` 或 `<p lang="la">`。
- 不默认读历史 JSONL；需要时查 `docs/archive/SESSION_ARCHIVE_INDEX.md`。
- 文档卫生见 `CLAUDE.md`：本文件只记现状，新条目 ≤5 行。

## 文档地图

- `CLAUDE.md`：协作规则；`AGENTS.md` 指向它；`README.md`：项目简介。
- `docs/status/*.md`：各领域现状、待办、入口。
- `docs/prompts/missale1670-latin.md`：新开会话继续《彌撒經典》中拉对照的提示词。
- `docs/prompts/lh-completion.md`：新开会话继续时辰礼仪补齐（拉丁 Vel、《每日颂祷》OCR、中文）的提示词。
- 长期说明：`docs/MARTYROLOGY_HANDOFF.md`、`docs/PSALM_TONES_HANDOFF.md`、`docs/SCORE_LAYOUT_LESSONS.md`、`docs/BOOKS_COLLECTIONS.md`、`docs/SUPPLEMENTAL_PSALMS_OCR_SOURCE.md`、`docs/LH_BOOK_GAP_FILL_RESULT.md`（旧流程）、`docs/missale/{MISSALE,HORAE-MISSA-CONIUNCTIO}.md`、`docs/officium1962/{PRODUCTION_RUNBOOK,LI_LEISI,TRANSLATION_WORKFLOW,DATA_PROVENANCE,LICENSES}.md`。
- 引擎自己的文档：lh-engine `README.md`；officium-engine `HANDOFF.md`、`docs/PORTING_NOTES.md`。
- 历史：`docs/archive/progress-2026-12.md`、`progress-2026-11.md`（旧 progress 原文）；`docs/archive/` 下被取代的交接；`docs/officium1962/archive/`（1962 各阶段）。

## 最近变更

- **2027-01-02 时辰礼仪并排修正**（未提交）：圣母节诵读二中文末尾混入的对答咏移回其拉丁行（lh-engine `data/zh/wanyou.json`）；《赞主诗》“（以下数节可以省略）”识别为礼规，不再生成多余礼规，并按 29 节与拉丁逐节对齐；天主经中文拆 9 行与拉丁对齐；赞主曲、谢主曲、西默盎圣歌加手工配对（`manual`，两版本），手工配对改为优先于自动。新文件 `features/liturgiaHorarum/lineAlign.ts`（+测试）；liturgiaHorarum、psalmTone 测试 207 项通过，页面未目视检查。
- **2026-12-28 瞻礼单按钮与圣教日课注释**（已推送）：瞻礼单罗马礼去“星期六纪念圣母”，1962 去“周年瞻礼经”“每日圣人录”（`config/dies.ts`）；圣教日课页补入说明、操作提示简化；《15圣教日课》一律改《圣教日课》（含康熙圣教日课校勘记 42 处）。dies、officiumSinicum、shengjiaoRikeKangxi 测试 104 项通过。→ `docs/status/dies.md`、`docs/status/officium-sinicum.md`
- **2026-12-27 瞻礼单东叙利亚传统**（已推送）：第五行与月历第五个选项，`features/dies/eastSyriac.ts` + `eastSyriacData.ts`，儒略历，依 Maclean 1894 附录逐页图像录入的历法与五栏礼仪读经（录入稿 `docs/dies/`）；p.282–283 Kashkul 表里仍在守的 10 条作“地方纪念”；叙利亚语待审；网站自带叙利亚文字体子集（6.6 KB，`public/fonts/syriac/`）。dies 测试 76 项通过。→ `docs/status/dies.md`
- **2026-12-27 瞻礼单加色丁礼**（`91db36c3`，已推送）：第四行与月历第四个选项，`features/dies/chaldean.ts` 按规则推算（2026 主日逐个核对，节日取 2021、2026 年历一致的）；等级主节 / 庆节 / 纪念；中文-叙利亚语-英文三语；现代圣人不收。叙利亚语待核对。dies 测试 64 项通过。→ `docs/status/dies.md`
- **2026-12-26 瞻礼单**（`d25218a9`，已推送）：“今日礼仪”改名“瞻礼单”（页面、首页入口、导航）；罗马礼读经年改中文“主日读经甲/乙/丙年 · 平日读经单数年/双数年”；“西班牙礼”改“西哥特礼”，照 1962 行显示中文名 + 等级、拉丁在下；哥特日课页拉丁大标题下加“中文名　等级”。中译来自项目导出的 `titles-zh.json`。相关测试 38 项通过；全量 vitest 仍是原有的 officium1962 5 项失败。→ `docs/status/dies.md`
- **2026-12-23 文档重组**：旧 progress 原文按月移入 `docs/archive/`；新建 `docs/status/`；弥撒、1962、`/dies/` 的旧交接归档。
- **2026-12-23 圣母周六纪念 13 行中文**：lh-engine `f1e5b32`，网站 `ca4537a1`。拉丁行本来齐全，是中文没配上：取自站内圣母周六页面（《每日颂祷》），香港本视图用 opencc 转繁。
- **2026-12-23 移除旧数据**（`79b8a2fb`，已推送）：新礼旧导出与旧脚本移到本地归档；删 1962 按年数据；去掉 `postbuild-lh-data`。
- **2026-12-23 新礼数据层解耦**（`bcb704ff`，已推送）：lh-engine `data/latin`、`data/zh` 成为权威源；加中文改 `data/zh/*.json`（`tools/zh/find-row.ts` 查 rowKey）；网站测试改读引擎分片（`features/liturgiaHorarum/engineTestData.ts`）。
- **2026-12-23 新礼切换到 lh-engine**（`12dc7366`）：时辰礼仪页、弥撒嵌入的日课、`/dies/` 现行礼、弥撒礼历都改为浏览器实时计算，范围 1900–2199。
