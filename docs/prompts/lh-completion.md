# 新开会话提示词：时辰礼仪（新礼）补齐计划

更新：2026-12-23。新开 agent 时，把下面「提示词」整段贴进去，并在第一行写明本次做哪个阶段（例如「本次只做阶段 1」）。一次会话只做一个阶段。各阶段的现状以 `docs/status/lh-latin.md`、`docs/status/lh-zh.md` 为准，本文件只写目标、顺序与规矩。

---

## 提示词

你接手网站「时辰礼仪（新礼）」的补齐工作。先读：网站仓库 `Q:\Web-biblioteca\biblioteca-de-clemens` 的 `progress.md`、`docs/status/lh-latin.md`、`docs/status/lh-zh.md`、`CLAUDE.md`；lh-engine 的 `README.md`（`Q:\Web-biblioteca\lh-engine`）；上游拉丁目录 `Q:\文库\新礼拉丁日课进度\lh` 的 `HANDOFF-2026-12-18.md`（只看第 2、4、5、6 节，第 3 节第 5 步已作废）、`AGENTS.md`、`DECISIONS.md` 末尾几条。读完先用不超过 15 行复述你理解的现状与本阶段目标，等我确认再动手。

**总目标**：网页上拼出的每日日课是拉丁文完全版（2014 年梵蒂冈四卷本 PDF 里印出的文本与选项，用到时都有，有选项就能切换），再给每一行配上官方中文（香港本、万有真原、香港教区《每日颂祷》）。不做独立的「通用部分」浏览页。

**数据与流程（已定，不要回到旧路）**
- 权威源是 lh-engine 的 `data/`：`data/latin/rows.json`（拉丁行，下标即 RowId，新行只追加到末尾，改行就地改）、`data/latin/{core,temporal,saints}.json`（配方：每个时辰各部分用哪些行；选项用配方里的 choice 部分）、`data/zh/{hkdlc,wanyou}.json`（中文，按拉丁行内容哈希 rowKey 寻址，每条写 `src`，手工加的写 `from` 说明出处）。
- 改完：`node tools/bundle/build-bundles.ts` → `node tools/difftest/verify-client.ts`（拉丁或配方有改动时再跑 `verify-calendar.ts`、`verify-hours.ts`、`verify-html.ts`，并逐条说明差异是不是有意的）→ `node tools/bundle/sync-to-site.ts ../biblioteca-de-clemens` → 网站 `npx vitest run features/liturgiaHorarum features/coniunctio features/missale features/dies features/psalmTone`。
- 查行：`node tools/zh/find-row.ts <锚点或拉丁片段>`。注意编译时还有三条规则（集祷经去结语、相同 HTML 共用译文、跨版本 alt），查表看到 `(none)` 不等于页面没中文，要看编出的分片或实际拼一天。
- 作废、不要用：网站的旧导出 `public/data/liturgia-horarum/` 与 `scripts/liturgia-horarum/*.mjs`（已移到 `Q:\Web-biblioteca\_archive\`）；lh 目录的 `office.py`/`export.py` → `build-data.mjs` 管线；lh-engine 的 `tools/legacy/`（会覆盖 `data/`）。
- lh 目录的 SQLite 底库（`vendor/sourcekit/liturgia_horarum.sqlite3`，只读）与 PDF 仍是对照来源；`pdf_units.py` 的 `SITE` 指向已移走的旧导出，用之前改成读 lh-engine `data/latin/rows.json`。

**阶段（按顺序；每阶段结束更新对应 status 页并本地提交）**
1. **拉丁 Vel 审计**：把 `vel_reach.py` 的比对对象从旧导出改成 lh-engine 语料，扫描范围从 2026 年改为用 lh-engine 礼历（可多年），跑出 385 条 Vel 的定性：页面已有 / 算法没露出（语料有、被调用、配方没给选项）/ 语料有但通用历不会调用 / 缺文本。只出清单和统计，不改数据。门槛：清单每类给数字和 5 个例子，我确认后进阶段 2。
2. **拉丁补齐**：算法类改配方（加 choice 选项，标签用印本的 Vel/Pro…/alia 原文）；缺文本类从 PDF 文字层取文本（PDF 有干净文字层，不 OCR；修重音错位、℟℣ 乱码、断行连字符），追加到 `rows.json` 并接进配方。每条记入 lh 目录 `DECISIONS.md`。界面不用改：`LhHour.vue` 能渲染任意 choice，配方的 choice 可带段落标题 `t`（ORATIO、LECTIO ALTERA 等，合并日课与姿势提示靠它认段落）；两段要成对选时（短读经与短答唱）用同一个 choice 名，页面会联动。现成范例：`tools/latin/import-saturday-mary-options.ts`（底库模板渲染 `tools/latin/sqlite-html.ts`，先用 `_0` 对照语料现有行校验）。然后把 `pdf_units.units()` 推广到圣人专有、平日、各季、礼规，重复 1→2。
3. **《每日颂祷》全书 OCR**（只在我同意占用本机 GPU 后做）：方案已定稿，见 lh `HANDOFF-2026-12-18.md` 第 5 节与 `Q:\Web-biblioteca\_ocr_work\`（conda 环境 `paddleocr`，`driver.ps1` 内存保护 15 GB 不得提高，每进程 6 页重启，约 40–45 小时，机器要空闲）。先在三册各抽 30 页人工核对得出错字率再跑全书。产物只是 OCR 文本，不直接进数据。
4. **底库里没露出的编号选项（全面排查，放在 OCR 之后：选项的中文多半只在《每日颂祷》里）**：12-23 查明，lh 目录 SQLite 底库把印本「ex sequentibus ad libitum / Vel / alia」的各个选项存成同一锚点的编号块（`spmvsr_modlitba_0…_5` 这样），旧引擎导出只取 `_0`，lh-engine 语料从旧导出反推，所以也只有 `_0`。圣母周六纪念已做（试点，12-23：3 首赞美诗×2、4 篇诵读二、3 组短读经与短答唱、6 条赞主曲对经、6 式集祷经改成任选；中文取自站内圣母周六页面）。做法：列出所有被配方用到、底库里有 `_1` 以上兄弟块的锚点，按圣母周六的范例追加行、改 choice、配中文（阶段 3 的 OCR 文本或现有来源）；没有中文的选项照样放上（只显示拉丁）。门槛：先出清单（锚点数、按部分分类、每类有没有中文来源、例子），我确认后再改数据。改完 `verify-hours` 应仍是 0 天意外差异（它比较 choice 的默认项与旧导出）。
5. **中文补齐**：圣人专用与通用部分按已定标准（`docs/status/lh-zh.md` 待办 1：中文本日历没有的任选纪念，中文回退到通用部分并简注“中文本无此纪念，取自通用部分（文本不对应）”）。先补普通日课剩下的 24 行（清单见 `docs/status/lh-zh.md`「普通日课全面排查」，重跑 `node tools/survey/audit-temporal-zh.ts wanyou` 核对），再按优先级给拉丁行配中文：万有真原、香港本缺的行，用《每日颂祷》OCR（阶段 3 产物，靠目录页码定位）或万有真原日课页（`scripts/liturgia-horarum/wanyou/` 的抓取页）。写进 `data/zh/*.json`（`src: 'manual'` 或 `'ocr'`/`'gap'`，`from` 写页码或网址）。对不上的不硬配，标「文本不对应」（kind `o`）或留空并记原因。阶段 2 新加的拉丁行也要配。
6. **遗留项**（可穿插）：偏粗的圣咏逐句对齐（`docs/status/lh-zh.md` 待办 3–5）；手机宽度目视检查。

**规矩**
- 只用官方中文译本，不自译礼仪文本（包括结语、答句等固定句：从同一译本已有条目里取）。中文文字与标点原样保留；香港本视图需要繁体时用 opencc `cn→tw` 并把「禰」改回「祢」（与表里现有用字一致）。
- 以拉丁通用罗马礼历为准，不混入地方历。
- 只做本阶段；范围变大、要逐条人工裁决超过 20 条、或检查脚本超过 150 行时，先停下来问我。脚本出错就报错，不加兜底。
- 用 GPU、推送、部署、删除文件之前先问我（lh-engine 有公开远端 `Clemensdsh/liturgia-horarum-engine`，网站推送即上线）。提交只在本地，且只提交自己改的文件（工作区常有别人的改动）。lh 目录（私有旧引擎仓库）只做本地提交。
- 本机没有 rg/grep，用 PowerShell `Select-String`。改文件用 Edit/Write，不要在 PowerShell 里写含中文或反引号的替换文本。WSL 后台进程用 `Start-Process wsl …`，不用 `nohup &`。
- 汇报用具体数字和实际输出，不以测试数量代替检查；做完更新 `docs/status/lh-latin.md` 或 `lh-zh.md`（只写现状），`progress.md` 只加一条不超过 5 行的变更。

---

## 给用户的说明

- 阶段 1、2 只动 lh-engine 与网站，不占 GPU，可以连续开会话做。
- 阶段 3 要整机空闲约两天，单独安排；阶段 4、5 依赖阶段 3 的 OCR 结果（阶段 5 里万有真原抓取页那部分可以先做）。
- 每个阶段结束时检查：status 页更新了没有、lh-engine 与网站各有哪些本地提交、网站测试结果。确认后再决定是否推送。
