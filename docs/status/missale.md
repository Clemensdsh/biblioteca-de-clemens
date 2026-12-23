# 弥撒礼仪（/missale-romanum/）

更新：2026-12-23。合并自 `docs/archive/missale/HANDOFF.md` 与 `NEXT-PROMPT.md`（12-08 版）。弥撒常规框架的格式说明仍在 `docs/missale/MISSALE.md`。

## 规则（用户定）

- 普世日历，不混入地方历法。
- 拉丁底本：专有经文用 2002 年第三版 Missale Romanum；读经用 1977 年《Missale Romanum cum lectionibus》（PaddleOCR 整卷）；1977 版确实缺的篇目才用 Nova Vulgata 并标注（`rml-nova-readings.json`）；祝福圣油礼拉丁取《罗马礼书》1971 年标准版。
- 中文只用台湾主教团与万有真原两家官方文本（圣三日与圣油弥撒专门段落用《感恩祭典》），不自译，不做繁简转换。页面“中文版本”下拉只有这两家，所选一家没有时改用另一家并注明。没对上的只记原因。
- 2002 年之后的庆日祷词：个别上网查官方拉丁，查不到就留空，不用博客转录。
- 用本机 4060 或 Colab 前先问用户。不要把“不需要 OCR 的改动”叫“免费”。

## 现状

- 弥撒常规中拉对照 100%；专有经文拉丁 97.9%、中文（任一家）75.6%；读经拉丁 97.0%、中文 100%（2021–2036 估算，12-08 数字）。
- 有专门界面：圣周四两台弥撒（晚餐/圣油，标签切换）、圣周五、圣周六与复活前夕；受难史；继抒咏；礼成前 Oratio super populum（只有拉丁，两家中文确实没有）。光荣颂/信经按礼仪日，福音书名自动。
- 礼历：`features/missale/calendar.ts` 已改用 lh-engine 礼历在浏览器里算（2026-12-23）。
- 日课与弥撒合并已实现（`features/coniunctio/`，见 `docs/missale/HORAE-MISSA-CONIUNCTIO.md`）。
- 手机 390 宽、亮色、打印已验证；真打印机、Safari 未试。
- 代码：`features/missale/`、`components/missale/`（`MissaleMass.vue` 是整页）、`pages/missale-romanum/index.vue`；数据 `public/data/missale/`；源文件 `resources/missale/`；脚本 `scripts/missale/`（`out/` 下的 OCR 与解析产物不入库）。

## 待办

1. **离线构建脚本现在跑不了**：`scripts/missale/{build-proper,index-zh,match-sanctis,select-mass,select-sanctis}.mjs` 读 `public/data/liturgia-horarum/`（年表与 `cels/`），这个目录 12-23 已移出仓库。重跑专有经文流水线前要改成用 lh-engine 礼历（或临时指向本地归档 `Q:\Web-biblioteca\_archive\liturgia-horarum-old-export-2026-12-23\public-data-liturgia-horarum\`，归档几天后会删）。页面本身不受影响。
2. **2002 年之后的庆日**：`resources/missale/post2002.json` 剩 4 项 pending（09-23 庇护神父、09-12 圣母圣名、12-09 圣若望·迭戈、12-12 瓜达卢佩圣母），只找到博客转录；页面整台回退共同篇并注明。
3. **玛利亚教会之母**：集祷经在 votivae 第 12 格式 B 项，可以接入。
4. **专用颂谢词**：印在各日弥撒里的 proper preface 只有名称、页面没有文本（`features/missale/praefatio.ts` 的 `proper`）；玛达肋纳专用颂谢词拉丁已存、未显示。
5. **读经 OCR 残余**：词表外词种约 954（多是 1977 与 NV 拼写不同的真词，少量碎片）；约 6 篇需对页图人工核对（清单待确认）。出处被 OCR 弄坏的块在别卷有干净副本，要彻底可在 `rml-patch-paddle.json` 加 `newRef`。
6. ~~圣三日《感恩祭典》中文~~ 已了结（12-23）：编辑性加工保留（用户定）。最后两处查错也做完：圣周五 PDF 0 基 357–358 页全是受难史正文（网站的受难史取自读经数据，不用这两页），无需核对；圣油弥撒对页图放大复查书页 147–150 的祝福、祝圣经文，文字与标点逐句一致，只改两处——“香料的掺合”按页图改为“搀合”，补上页图印着的 4 个 ✠（降福病人油、祝福圣洗油、祝圣坚振油第一式与第二式，转录稿 OCR 时整个漏掉了十字）；晚餐弥撒“安德肋”放大确认为“肋”，无误。
7. **总则 99 号**（诵读日课开头可先唱晨祷赞美诗）：条文有歧义，未实现。
8. 复活宣报长式、《忠贞的十字架》、仁爱之歌各节等无官方中文处如实留空，不用做。

## 入口

- 读经：`node scripts/missale/rml-clean.mjs --paddle`（rml-paddle-parse → rml-paddle-fix → rml-patch → build-readings → build-passion → build-sequences）。词级修补 `rml-wordfix.mjs`，人工表 `rml-wordfix-manual.json`。重跑 OCR：`pwsh -File scripts/missale/rml-paddle-run.ps1 1,2,3,4`（先问用户）。
- 专有经文：`node --experimental-transform-types --no-warnings scripts\missale\parse-missal-la.mjs`，然后同样参数跑 `build-proper.mjs`（引用 .ts，需要该参数）。
- 弥撒常规、圣三日、颂谢词、降福：改 `resources/missale/*.txt` 后 `node scripts/missale/build-missale.mjs`（`--check` 校验）。
- 继抒咏：`scripts/missale/rml-sequences.json` → `node scripts/missale/build-sequences.mjs`。
- 核对工具：`rml-paddle-check.mjs`、`rml-oov.mjs`、`rml-paddle-grep.mjs`（在 `scripts/missale` 下运行）。
- 验证：`npx vitest run features/missale features/coniunctio`；`pnpm run build`。
- 历史与弯路（Marker、Colab、错字循环）：`docs/archive/missale/HANDOFF.md`、`docs/archive/progress-2026-12.md`（12-02 至 12-13 各条）。
