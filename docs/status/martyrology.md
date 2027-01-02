# 殉道圣人录（Martyrologium Romanum 2004）

更新：2027-01-02。详细资料（文件地图、数据格式、重新生成命令、规则依据）在 `docs/MARTYROLOGY_HANDOFF.md`；该文第 0 节是现状，第 6 节有不少已做完，以第 0 节为准。

## 现状

- 已上线（`main`，12-15 提交 `357ee2b5` 起）。时辰礼仪页有“圣人录”标签（单独诵读），也可接在晨祷、午前、午时、午后祷之后；不与弥撒连接（用户定）。
- 页面凡出现圣人录，整页只放一次固定提醒“圣人录中文是自译，并非法定文本，诵念须用拉丁文”（`components/martyrology/MartyrologyNotice.vue`）。
- 拉丁 366 天全有；对 PDF 的逐词核对已做完（脚注、越南人名条目、只过 OCR 的条目、977 个存疑词）。
- 数据 `public/data/martyrology/bilingual/`；代码 `features/martyrology/`、`components/martyrology/`；脚本 `scripts/martyrology/`。
- 旧页面 `/martyrology/`（直接解析译稿 markdown；含 1962 Prima 模式）没动，倾向不动。
- **暂停**：用户定，圣人录译稿翻完之前，组件不再扩展。

## 待办

1. ~~中文覆盖不一致~~ 已处理（2027-01-02 同步四月全卷）：双语数据现为 1–4 月 + 7–12 月共 305 天（测试及 `/dies/` 每日圣人录数据已同步更新）。生成时用译稿的临时副本先跑 `fix-zh-luna.mjs`（不改两份译稿本身）；12-17 第 6 条的脚注修正当初是直接改数据的，重新生成会被覆盖，所以 12 月文件保留原样——以后重新生成时要先把它写进 `manual-fixes.json` 或脚注表。译稿删掉的“2015 年闰余”译者注已随之从 `frame.json` 去掉。
2. **译稿翻完后**按 `MARTYROLOGY_HANDOFF.md` 第 0 节的 5 步做：`fix-zh-luna.mjs` 改月龄表 → 带 `--footnotes` 重新生成 → 改测试里的天数断言 → 看页面 → 只暂存自己的文件。译稿有两份（仓库副本与 `Q:\文库\罗马殉道圣人录翻译计划\index.md`），要保持一致。
3. **脚注中文**：70 条脚注页面只显示拉丁，要不要译、要不要入库同伴名单，待用户定。
4. **越南人名变音符**（11/24 第 1 条 117 人等）：handoff 第 6 节说未复核，第 0 节说含越南人名的条目已逐词核对，两处说法不一，待确认。
5. **临时文件有丢失风险**：`Q:\Temp\martyrologium-ocr\typo-candidates.json`（977 个存疑词清单）、`Q:\Temp\mr-tools\shot.mjs`（窄屏截图工具）在临时目录。核对结果已合并进数据；这些文件要不要移到固定位置，待用户定。
6. 约 4000 条两份 OCR 一致的正文没有逐字对 PDF（错误应很少）。工具 `scripts/martyrology/qa-latin.mjs`、`merge-verified.mjs`、`docs/archive/GEMINI_VERIFY_PROMPT.md`。
7. 页面上自拟的拉丁小标题（DIEI ENUNTIATIO 等）与月龄宣报的拉丁序数写法未核对；2200 年以后的月龄表不支持。

## 入口

- 测试：`npx vitest run features/martyrology features/coniunctio`。
- 重新生成：`MARTYROLOGY_HANDOFF.md` 第 4 节（`build-bilingual.mjs` 再 `build-frame.mjs`，看 `manifest.json` 的 warnings）。
- `/dies/` 的“每日圣人”取译稿首条：`node scripts/dies/build-martyrology-first.mjs`。
- 历史：`docs/archive/progress-2026-12.md`（12-14、12-15 各条）。
