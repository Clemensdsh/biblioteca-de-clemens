# 哥特日课（/breviarium-gothicum/）

更新：2026-12-26。**以下“现状”“待办”是 12-23 以前的 OCR 时期记录，已过时**：现在正式页是 PL 86 版，数据 `public/data/breviarium-gothicum-pl/`（2026–2027 全文、1900–2199 摘要、`titles-zh.json` 标题中译），全部由项目 `Q:\文库\西班牙日课-v2` 的 `pl/` 流水线导出；现状与待办以项目 `docs/HANDOFF.md` 的 PL 节为准。2026-12-26 页面在拉丁大标题下加了“中文名　等级”（照罗马大日课 `.officium1962-heading-zh`），时辰小节上方的日课标题、候选按钮也带中文。2026-12-26：时辰标签 Aurora 中文改“黎明经”；书里没印 In Laudibus 的 16 台按书里的规律推定赞美经起点，页面上作 `[In Laudibus]` 并附说明（项目 D-058）；节期名照 GCatholic（项目 D-057）。

## 现状

- 页面 `pages/breviarium-gothicum/index.vue`（试验版）：莫扎拉布礼日课，据 Lorenzana 1775 年版按日期拼装，只有拉丁，每段附原书扫描页。代码 `features/breviariumGothicum/`、`components/breviariumGothicum/`；数据 `public/data/breviarium-gothicum/`（manifest 覆盖 2026–2027 两年）。2026-11-04 上线后网站侧没有再改。
- 底本 `BG-final-latin-v3.md` 在 `Q:\文库\西班牙日课`（有 git；`BG-full/` 下）。还有一个 `Q:\文库\西班牙日课-v2`，两者关系待确认。
- 底本的主要缺陷是整段/整栏漏文和栏序错（扫描本身干净），不是单字错。
- **新 OCR 终版已跑完**（12-08）：`Q:\Web-biblioteca\lh-work\bg_final2.py`，只用 PaddleOCR 官方组件（3 倍渲染、UVDoc 矫正、先抠大红首字母再整页 PP-StructureV3、首字母与短标题放大重读）。全书 894 页，产物 `Q:\Web-biblioteca\output\bg-final2\p<N>.json`（含 `raw/` 原始输出），合成文本 `Q:\Web-biblioteca\output\BG-paddle-final.md`。
  - 正文 p52–865 对底本：词数比中位数 0.971；圆音符 34,890 个（底本 3,054）；大首字母 2,952 个，并回后与底本吻合 95.8%；标题仍读坏 114 个。
  - 已知残留：红色标签首字母（Lauda 的 L 等）偶被当大首字母抠掉；p628 的 B 被误排除。
- 结论：新 OCR 的正文（重音、断词、完整度）明显好于底本，可作正文；首字母与标题以底本为准。

## 待办

1. 新 OCR 与底本对账，出差异清单。
2. 88 段“新 OCR 有、底本没有”的候选逐段看图定 verdict：`Q:\Web-biblioteca\output\bg-gap-candidates.csv`（该清单出自早一版流水线，对比偏保守）。
3. 合并进底本的派生副本并切分单元（不直接改 `BG-final-latin-v3.md`）。
4. 重建网站数据与 manifest。
5. p1–51（序言）和 p866–893（索引）没有单独检查。
6. `/dies/` 上哥特日课一行只有按钮，没有逐日信息。

## 入口

- 脚本在 `Q:\Web-biblioteca\lh-work\`：`bg_final2.py`（终版流水线）、`bg_final2_to_md.py`（合成文本）、`bg_compare.py`、`bg_pipe_textdiff.py`（与底本比对）。用本机 GPU 前先问用户。
- 历史与各轮试验（十八至二十六）：`docs/archive/progress-2026-12.md` 中 2026-12-08（十八）一条。

## 第二版（v2）数据与页面（2026-12-24，未提交）

- 来源：`Q:\文库\西班牙日课-v2`（OCR final7 → L2–L4 → 引用/诗篇解析 → Regula 移植 → 装配 → 导出 `src/l8_export.py`，格式 `bg-site/2`）。数据 `public/data/breviarium-gothicum-v2/`（2026–2027），页面 `pages/breviarium-gothicum-v2/`（noindex），代码 `features/breviariumGothicumV2/`、`components/breviariumGothicumV2/`。扫描页沿用旧目录 `public/data/breviarium-gothicum/pages/`（同一本书）。旧页面和旧数据没动。
- 和旧版的区别：一天可有多个“候选日课”（`options`）。只有 REGULA 明文规定的相遇才直接给结果并引原文；书里没写的（平日遇节日、不可移日遇节日、同日多位圣人等）全部列出由读者选，不设默认、不给置信度。引用 `fol. N` 和 `Psalmus N.` 展开到目标处（歧义的列候选、只到页的给扫描页）。
- 测试：`features/breviariumGothicumV2/*.test.ts`（读真实导出文件，含页面和卡片组件的编译检查）。重新导出：在 v2 项目里 `src/run_all.ps1` 后 `python -I src/l8_export.py 2026 2027`，再把 `out/site/bg-site-2` 拷到 `public/data/breviarium-gothicum-v2/`。
- 未做：Completorium 按星期（附录 A）；时辰按书里印的顺序显示，没有“前一晚晚祷归次日”的挪动；v2 项目整体状态见其 `PROGRESS.md` 与 `docs/decisions.md`（D-001…D-014）。

## 2026-12-25 新旧版切换（未提交）

- `/breviarium-gothicum/`（`pages/breviarium-gothicum/index.vue`）现在是第二版：代码 `features/breviariumGothicumV2/`、`components/breviariumGothicumV2/`，数据 `public/data/breviarium-gothicum-v2/`（目录名未改）。页头有一行指向旧版存档。
- 旧版存档在 `/breviarium-gothicum-v1/`（`pages/breviarium-gothicum-v1/index.vue`，noindex，页头写明已存档、不再更新）；旧代码 `features/breviariumGothicum/`、旧数据 `public/data/breviarium-gothicum/`（含两版共用的扫描页 `pages/pNNN.webp`）都留着。
- 第二版的现状、裁决、后续工作：`Q:\文库\西班牙日课-v2\docs\HANDOFF.md` 第 00 节、`docs/后续工作.md`（D-001…D-031）。上面“第二版（v2）数据与页面”一节里的“未做”已过时（终祷按星期、晚祷归属都已做）。
- 验证：`pnpm exec vitest run features/breviariumGothicumV2 features/breviariumGothicum` 通过；`features/officium1962/homepageEntry.test.ts` 有 2 个失败，查的是 `valaxy.config.ts` 首页导航名称，与本次无关（本次没动该文件）。本机截图看过两个地址。没跑 `pnpm build`。

## 2026-12-25 按书的瞻礼单、/dies/ 接入

- v2 项目 D-032：瞻礼单按 1775 年版书里的规则（将临六周、第六主日在圣诞前 p60；全年周六书里没印自己日课的用圣母日课 p158；Kalendarium p43 的若翰洗者诞辰前主日用 p746 那一台；p82/p92/p93 书里有、旧日历漏了的日课）。每天标出 Temporale 的依据：书里印了 / 书里规定 / 书里没有这一天（沿用，写明沿用依据）。页面上“书里没有这一天”取代原“沿用日课”标记。v2 项目 `src/test_book_calendar.py` 1900–2199 通过。
- 新增 `summary/<year>.json`（1900–2199，每年约 65 KB）给 `/dies/` 用。
- 现行莫扎拉布礼历（Misal Hispano-Mozárabe 的 Normas）作为备选：待做。

## 2026-12-25 纸本 ver2 存档；改从 PL 文本重做

- 用户发现 Migne《Patrologia Latina》第 86 卷有这本日课（Lorenzana 1775 版）的完整清晰转录，决定从 PL 文本重做。
- 存档：`/breviarium-gothicum-v2/`（纸本 ver2，`pages/breviarium-gothicum-v2/index.vue`，noindex，数据 `public/data/breviarium-gothicum-v2/` 以后不再改）；`/breviarium-gothicum-v1/` 标注改为纸本 ver1。PL 版做好之前 `/breviarium-gothicum/` 仍显示纸本 ver2 的内容，`/dies/` 西班牙礼一行也仍读 ver2 的摘要。

## 2026-12-25 正式页换成 PL 版（本地，未推送）

- 数据 `public/data/breviarium-gothicum-pl/`（v2 项目 `pl/out/site/bg-site-2`：2026–2027 全文 + `summary/` 1900–2199，格式仍是 `bg-site/2`）。正文取自 Migne PL 86 转录（不补重音、不补零星漏文），每段对应到原书扫描页（扫描页仍用 `public/data/breviarium-gothicum/pages/`）。
- 代码：`features/breviariumGothicumV2/data.ts` 导出 `ROOT_V2` / `ROOT_PL`，`BreviariumGothicumV2Loader(fetcher, root)` 第二个参数选目录（默认 `ROOT_V2`，存档页 `/breviarium-gothicum-v2/` 不变）；正式页 `pages/breviarium-gothicum/index.vue` 传 `ROOT_PL`，页头加一行来源说明。`/dies/`：`features/dies/hispanic.ts` 改读 `breviarium-gothicum-pl/summary/`。
- 页面新内容：每个大时辰末尾有“按 REGULA 礼规框架核对”的说明（书里没印 / 可选 / 本台没印、按 REGULA / 说明句指向别处）；推定的标签与时辰用方括号（`[Antiphona]`、`[Ad Tertiam]`）并有标记；圣咏号多在标签里（`Psalmus III.`）。
- 测试：新增 `features/breviariumGothicumV2/pl-data.test.ts`（读真实 PL 导出）；`features/dies/hispanic.test.ts` 改读 PL 目录。`vitest run features/breviariumGothicumV2 features/dies` 36 项通过。
- 重新导出：在 v2 项目 `pl\src` 运行 `run_all.ps1`（或 `run_from_l3.ps1`），再把 `pl/out/site/bg-site-2` 拷到 `public/data/breviarium-gothicum-pl/`。
- 2026-12-25 补：时辰中文名改与 /officium-1962/ 一致（夜课经、赞美经、晨经、辰时经、午时经、申初经、申正经、晚经；Aurora 暂留“晨光时辰”），`features/breviariumGothicumV2/data.ts` 的 `TABS`（存档页共用）。PL 版每个自然日只有一次申正经，放在一天末尾：次日有第一申正经时当晚念它（REGULA p50），否则念本日书里印的；导出端处理（v2 项目 D-040），页面上不再有“前一晚”一格。重新导出时注意：`l8_export.py` 会清空输出目录，之后要再跑 `l8_summary.py 1900 2199`（`run_all.ps1` 里有），否则 `/dies/` 的 `summary/` 会缺。
