# 时辰礼仪（新礼）· 中文

更新：2026-12-23。拉丁与引擎见 `lh-latin.md`。

## 现状

- 两个中文版本：香港本（`hkdlc`，繁体，简体视图由 OpenCC 转出）和万有真原（`wanyou`，页面默认）。只用这两家及香港教区《每日颂祷》（1971 年译本扫描）的官方文本，不自译。
- **权威源**：lh-engine `data/zh/hkdlc.json`、`data/zh/wanyou.json`。按拉丁行内容哈希（rowKey）寻址，每行带来源标记。原来散在网站里的附加数据（fixes、mismatch、align、bios、ocr-commons、wanyou-gap）都已编进中文分片，网站运行时不再单独读它们。
- 页面规则（已实现）：
  - 某行在所选版本里只有“文本不对应”的自有文本、另一版本有对应译文时，默认显示另一版本译文并注明出处，行下按钮可切回（`ZhRow.alt`）。
  - 圣人专用与通用部分之外，同位置有文本但不对应的，放上页面并标“文本不对应”。
  - 中文与拉丁对不上时宁可合组或标不匹配，不硬配；中文文字与标点原样保留。
- 《每日颂祷》：通用部分（PDF 1202–1481 页）已 OCR 并配对，补了约 200 行；圣人简介 169 项已入库（其余约 30 条是 1969 年后增补的圣人，中文本没有，属预期）。
- 上游 `Q:\文库\新礼拉丁日课进度\zh`（配对 `tools/pair.py` → `review_batch.py` → `export_site.py`）：工作区干净，`STATUS.md` 停在 2026-11-05，已过时。上游重新导出后怎样并入 lh-engine `data/zh/`，待确认（目前改中文直接改 `data/zh/*.json`）。
- 旧流程（`build-data.mjs`、`zh-text-fixes.json`、`apply-zh-text-fixes.mjs`、`build-wanyou-gap.mjs` 等改旧导出的脚本）已作废，12-23 已移到本地归档 `Q:\Web-biblioteca\_archive\liturgia-horarum-old-export-2026-12-23\scripts\`。`docs/LH_BOOK_GAP_FILL_RESULT.md` 描述的就是旧流程。
- 圣母周六纪念（`SPMVS*`）13 行中文已补并上线（lh-engine `f1e5b32`，网站 `ca4537a1`）。12-23 又把印本的任选项做成页面上的下拉选择（诵读日课：赞美诗 3、诵读二 4、结束祷词 6；晨祷：赞美诗 3、短读经与短答唱 3 组联动、赞主曲对经 6、结束祷词 6），拉丁取自上游 SQLite 底库，中文 17 段取自站内圣母周六页面；两处各 2 首赞美诗与 3 式集祷经暂无中文（lh-engine `c341fdb`，网站 `8a0d0157`）。其他庆典同类缺口的全面排查排在《每日颂祷》OCR 之后（`docs/prompts/lh-completion.md` 阶段 4）。
- 新开会话继续补齐：提示词见 `docs/prompts/lh-completion.md`。

- **延长守夜的中文（2027-01-01，只做了有确切来源的部分）**：脚本 lh `zh_vigil_twins.py`、`zh_vigil_plan.py` → lh-engine `tools/zh/add-vigil-zh.ts`。圣歌 15 行：拉丁诗节与晨祷/晚祷里某首圣歌逐字相同，两版本复制其中文（其中 9 行拉丁标题或新约引言不同，去掉中文版头只留诗节；6 行版头也相同，整段复制）。福音 18 行（9 段经文×各卷印本）：万有真原弥撒读经里章节范围相同或首尾相接的，只写万有真原（香港本页面规则回退）。**没有来源、留空的**：其余 29 首圣歌（拉丁在别处没有对应）、35 条对经、23 条礼规行、另外 13 段福音（弥撒读经范围不同，要按节切分或拼接：Lc 24,1-12、24,35-53，Io 20,1-18，Mc 16,1-20，Lc 13,22-33，Mc 8,27-38，Mt 21,33-46，周五周六的受难记与安葬福音六篇）。扫描本《每日颂祷》与两个网站都没有附录的延长守夜（扫描本附录只有目录），所以这些要等新来源，不自译。

- **普通日课（季节专用 + 圣咏集，不含圣人专用与通用）全面排查（12-23）**：工具 lh-engine `tools/survey/audit-temporal-zh.ts`（1900–2199 每天的 temporal 庆典，全部时辰、版本与选项，按编译后的分片算，读经“出处行 + 正文行”按组配的不算缺）。6,001 个不同拉丁行里，两个版本都缺同样的 25 行，**赞美诗、对经、读经都不缺**。已补 1 行：主日夜祷（第二晚祷后）结束祷词 “Vox nostra te…”（每个主日夜祷都用；没有锚点，上游按锚点配对时漏了），中文取自万有真原 2026-12-29 夜祷页，香港本视图转繁并注明取自万有真原。剩下 24 行两个来源都没有，等《每日颂祷》OCR：`Orémus.`（每天）；天主经引言 10 种；司铎/执事主礼的结束式 7 行（含复活期带阿肋路亚的）；拉特朗大殿奉献节第一晚祷集祷经 2 条（11/9 逢主日，300 年 43 天）；常年期主日第一晚祷谢主曲对经 “Díliges Dóminum” 1 条（41 天）；常年期第九主日丙年福音颂对经 3 条（不到 90 天）。清单：lh-engine `.work/audit-temporal-zh-wanyou.tsv`（可重跑）。

## 待办

1. **万有真原仍缺的行**：`_OTCENAS-UVOD_0`（天主经引言，两本都没有）；圣人专用/通用约 200 行，多数是中文本日历里没有的任选纪念。**标准（12-23 用户定，等《每日颂祷》OCR 后实施）**：拉丁通用历有、中文本日历没有的任选纪念，中文回退到相应的通用部分（各处任选按钮照拉丁给，即使可选经文暂时不全），行旁简短注明“中文本无此纪念，取自通用部分（文本不对应）”一类字样；中文本日历有的，照常用其专用文本。
2. **《每日颂祷》全书 OCR**：预计本机 GPU 约 40 小时，用前须问用户。脚本在 `Q:\Web-biblioteca\_ocr_work`。
3. **偏粗的圣咏逐句对齐**：序经圣咏 95（`INV_PS95` 两版各 1 组整块）、`ZALM22_CELY`（1 组覆盖 24 个拉丁单位）、香港本 `ZALM17`（最大组 18 单位）、`ZALM10_I`、`ZALM71_I`、`CHVAL_DAN3,26` 等；另约 25 篇有“只有中文、无拉丁对应”的组。数字来自 2026-11-14 统计，引擎切换后是否变化待确认。
4. 香港本 `ZALM34_I`、`ZALM117` 的圣咏缺行修补没有套用（见 `docs/PSALM_TONES_HANDOFF.md`），待确认现状。
5. 香港本序经圣咏 95 第 2–5 段缺首行（历史记录，36 处无法可靠对应），是否仍存在待核对。

## 入口

- 加或改一行中文（在 lh-engine 目录）：
  1. `node tools/zh/find-row.ts <锚点或拉丁片段>` 查 rowKey；
  2. 改 `data/zh/hkdlc.json` 或 `data/zh/wanyou.json`，写明来源；
  3. `node tools/bundle/build-bundles.ts`；
  4. `node tools/bundle/sync-to-site.ts ../biblioteca-de-clemens`；
  5. 网站跑 `npx vitest run features/liturgiaHorarum features/psalmTone`。
- 圣咏调式中文部分与待审列表：`docs/PSALM_TONES_HANDOFF.md`、`docs/psalm-tones-review/*.tsv`。
- 补充圣咏 OCR 原文：`docs/SUPPLEMENTAL_PSALMS_OCR_SOURCE.md`。
- 历史：`docs/archive/progress-2026-12.md`（12-14 万有真原补缺各条）、`docs/archive/progress-2026-11.md`（11-22 《每日颂祷》配对）、`docs/archive/LH_BOOK_GAP_FILL_PLAN.md`。
