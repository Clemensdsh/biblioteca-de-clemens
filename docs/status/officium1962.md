# 1962 罗马大日课（/officium-1962/）

更新：2026-12-23。旧的英文阶段记录 `docs/officium1962/archive/PROGRESS.md` 已归档（其中“网站必须只显示拉丁”一句已过时）。

## 现状

- 已上线。`/officium-1962/` 与 `/dies/` 的 1962 一行在浏览器里实时演算 1900–2199 任意日期（Rubrics 1960）。
- 三层分开：
  - 算法：`Q:\Web-biblioteca\officium-engine`，公开仓库 `Clemensdsh/officium-engine`（MIT）。纯 TS，以 Divinum Officium（上游 commit `515a213f`）为标准，33 年×8 时辰 96,424 项与 Perl 0 差异。交接文档在该仓库的 `HANDOFF.md`。
  - 数据：`Q:\Web-biblioteca\officium-data`（本地 git，无远端），34 个分片，未压缩 5.62 MB、gzip 1.68 MB；同步到 `public/data/officium1962/bundles/1960/`。外部地址可用 `VITE_OFFICIUM1960_DATA_URL` 配置。
  - 前端：`features/officium1962/engineConfig.ts`、`engineClient.ts`、`Officium1962Loader.loadLiveHour`；`components/officium1962/Office1962Viewer.vue`、`LiturgicalBlockRenderer.vue`。
- 中文层（按拉丁文本哈希寻址，跨年份通用）：
  - 礼仪日抬头与晨祷纪念：引擎内 `src/zh/headings.ts`（对齐 gCatholic 用语），300 年 0 未译。
  - 圣咏 150 篇：思高本为底，按 DO 分行（`resources/officium1962-psalms-zh/`，`pnpm officium1962:psalms-zh`）。
  - 四首颂歌、旧约颂歌 213 行、小读经 363 条、固定句与祝福词（`features/officium1962/fixedPhrasesZh.mjs`，唯一译文源）。
  - 利类思《司铎课典》：第 1–18 章已接入（`public/data/officium1962/li-leisi.json`，开关打开时右栏替代白话中文），见 `docs/officium1962/LI_LEISI.md`。

## 待办

1. **夜课圣经读经约 4100 行没有中文**：用户 12-23 定要做（1962 没有法定中文译本，只能站内自译；量大，按专门文档做，见 `docs/officium1962/TRANSLATION_WORKFLOW.md`）。流水线（以思高译本为底、按拉丁通行本改写）已搭好，n≥347 未启动；小读经 1–346 已做但未对照拉丁复核，抽查有错（如“打击打击你的人”），开做前先定复核办法。
2. **集祷经**没有中文。
3. **亚大纳削信经（Quicumque）**：`fixedPhrasesZh.mjs` 里已有中文（以 Denzinger 中文版为底），页面是否已显示待确认。
4. **祝福词、Jube Dómine 等固定句**：11-29 在 `fixedPhrasesZh.mjs` 里做的站内译文保留。用户 12-23 定：“不自译”只针对新礼（与弥撒），1962 没有法定中文，只能自译，不冲突。
5. **圣咏中文语义没有人工复核**：Codex 标出的拉丁难点散在 `docs/archive/progress-2026-11.md` 的“圣咏 N–M 本轮校订”各节，尚未汇总成清单。
6. **利类思**（详见 `LI_LEISI.md`「待做」）：右栏按文体分行；几天的页面实测（窄屏、打印、暗色）；繁体异体字一概照原书呈现，不改（用户 12-23 定）。
7. **旧测试失败**：`homepageEntry`、`productionIsolation`、`productionPage`、`schema` 路由入口几项还在查首页改版前的源码写法；`translationCorpus` 2 项（离线语料写死 2026，未重抽）；`fullOccurrenceJsonl`（依赖的 109 MB 文件已删）。都不是功能回归，待修或删。12-23 删旧数据的提交改动了 `schema.test.ts`、`translationCorpus.test.ts` 等，哪些失败还在待确认（重跑 `npx vitest run features/officium1962`）。
8. 旧按年数据 `public/data/officium1962/years/`（及 shared、experimental、reports）已于 12-23 删除（提交 `79b8a2fb`）。旧的按年构建脚本（`build-year.mjs`、`merge-years.mjs`、`validate-year.mjs` 等，`package.json` 里还有 `officium1962:build-year` 等命令）是否一并清理，待确认。

## 入口

- 运维：`docs/officium1962/PRODUCTION_RUNBOOK.md`（其中按年加数据的部分已被引擎取代，待确认是否改写）。
- 翻译方法：`docs/officium1962/TRANSLATION_WORKFLOW.md`；来源与许可：`DATA_PROVENANCE.md`、`LICENSES.md`、`upstream.md`。
- 第一时辰经（Prima）报告：`docs/officium1962/reports/prima1962-*.md`（由 `scripts/generate-prima1962-data.mjs` 生成，脚本仍写到旧路径 `docs/`，重跑前要改脚本里的输出路径）。
- 测试：`npx vitest run features/officium1962 features/dies`（`liveEngine.test.ts` 为跨世纪测试）。
- 历史阶段文档：`docs/officium1962/archive/`。
