# 每日犹太祈祷与读经（siddur）

更新：2026-12-23。**全部在未合并分支 `origin/siddur-daily` 上**（10 个提交，2026-12-15/16，基于 main 的 `280907cf`），main 上没有。progress.md 以前从未记过。

## 现状（分支上）

- **每日读经卡片**（方案 A）：页面 `/siddur/`（noindex，`config/halls.ts` 没有入口）。构建前用脚本生成按月静态 JSON 并提交，运行时只读本站数据，不调 Sefaria。
  - 日历与读经段落：`@hebcal/core`、`@hebcal/leyning`（devDependencies，只在脚本里用；`check-bundle.mjs` 确认打包产物里没有 hebcal）。只按海外（diaspora）生成。
  - 希伯来文 Tanach with Ta'amei Hamikra（公有领域），英文 JPS 1917；中文第一版不做。
  - 数据范围 2026-12-01 至 2028-01-31，14 个月文件约 5.3 MB。
- **完整祷文阶段一**：`/siddur/prayers`（noindex），只提供普通平日的早祷、午祷、晚祷（各 290 天有内容）。文字全部来自 Sefaria Export 的 Metsudah 希伯来文与英文（CC-BY），中文只有界面与说明。
- 字体：自带 Noto Serif Hebrew（`public/fonts/noto-serif-hebrew/`，OFL-1.1）。
- 验证：`vitest run features/siddur` 21 项通过，`pnpm run build` 通过；**没有在真实浏览器里看过**版式、窄屏、暗色。

## 待用户决定

1. 分支是否合并进 main（合并前要在浏览器里看一遍，并与 main 之后的改动对一下）。
2. 网址与分馆入口（现为 `/siddur/`，无入口、noindex）。
3. 是否按日落切换日期（需要地点与日落计算）。
4. 是否加以色列/海外切换（要生成两套数据）。
5. 第一版不做的其余事项（段落记号 פ/ס、月朔节日附加诗篇、重复段落合并、睡前 Shema、安息日公众祈祷、Yom Kippur Katan 等）列在分支的 `docs/siddur-todo.md`。

## 入口

只在分支上，不要为看文档切换分支，用 `git show origin/siddur-daily:<路径>`：

- `docs/siddur-research.md`（调研）、`docs/siddur-reading-card.md`（读经卡片）、`docs/siddur-phase2-plan.md`（完整祷文计划与 D1–D24 决定）、`docs/siddur-prayers.md`（祷文阶段一）、`docs/siddur-todo.md`（不做的事项）。
- 脚本 `scripts/siddur/`（`build-readings.mjs`、`build-prayers.mjs`、`check-bundle.mjs`、`check-contrast.mjs`）；代码 `features/siddur/`、`components/siddur/`、`pages/siddur/`。
