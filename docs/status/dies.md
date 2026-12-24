# 今日礼仪聚合页（/dies/）

更新：2026-12-23。取代 `docs/archive/DIES_HANDOFF.md`（文件地图与踩坑仍可参考，数据部分已过时）。

## 现状

- 已上线。首页「今日礼仪」独占第一行（`YunSiteLinkItem` 样式，图标 `public/images/cross-lotus.svg`），进入 `/dies/`。这是聚合入口，不重做各阅读页内容。名字是用户定的，不叫“礼仪日”。
- 页面：日期栏（`?date=YYYY-MM-DD`，缺省为浏览器本地今天）；可折叠月历（只显示现行礼）；每个礼一行：罗马礼、罗马礼 1962、西班牙礼（哥特日课），各带当日礼仪日、阅读页按钮、「每日圣人」。
- **现行礼**：`features/dies/newRite.ts` 用 lh-engine 礼历 `resolveCalendarDay` 在浏览器里算，1900–2199，不发请求（2026-12-23 起；原来读 `public/data/liturgia-horarum/`，只有 2021–2036）。中文名与等级沿用 `features/liturgiaHorarum/titleZh.ts`。
- **1962**：`features/dies/oldRite.ts` 调 officium-engine 的 `loadDaySummary`，1900–2199，中拉礼仪日名、等级、晨祷纪念；不拉圣咏与殉道录分片。
- **每日圣人**：现行礼一行取中文译稿该日第一条；1962 一行只显示拉丁，用的是 2004 版圣人录，不是 1962 年实际用的旧版。数据 `public/data/dies/martyrology-first.json`。
- **哥特日课**（2026-12-25）：`features/dies/hispanic.ts` 读 `public/data/breviarium-gothicum-v2/summary/<year>.json`（1900–2199，由 v2 项目 `src/l8_summary.py` 按书的瞻礼单 + REGULA 优先级生成，只有标题）：当天候选日课（拉丁标题、角色、等级）、“书里明文 / 可选”、Temporale 依据；有全文的年份（manifest.years，目前 2026–2027）给“打开这一天的哥特日课”链接。测试 `features/dies/hispanic.test.ts`。
- 不做（用户定）：礼仪色、圣像。

## 待办

1. 圣人录译稿补译后重跑 `node scripts/dies/build-martyrology-first.mjs`（需要 Node 22.18+，直接 import `.ts`）。译稿现有 1 月与 7–12 月，`martyrology-first.json` 是否已含 1 月待确认。
3. 1962 月历：引擎已覆盖全部年份，要不要做待用户定。

## 入口

| 文件 | 作用 |
| --- | --- |
| `pages/dies/index.md` | 页面壳，只放 `<DiesHall />` |
| `components/DiesHall.vue` | 全部界面与状态 |
| `config/dies.ts` | `diesRows`（每个礼一行）；`linksOf(row)` 从 `config/halls.ts` 取按钮（网址必须在 halls.ts 里有） |
| `features/dies/{cycle,date,newRite,oldRite}.ts` | 读经年、日期与月历格子、现行礼、1962 |
| `features/dies/dies.test.ts` | 测试 18 项 |
| `vite.config.ts` | `isClientOnlyRoute` 含 `/dies`（不做 SSG 预渲染） |

- 加一个礼：`config/dies.ts` 的 `diesRows` 加一行，再在 `DiesHall.vue` 的 `v-if="row.key === …"` 分支里加它的当日礼仪日。
- 坑：站点全局样式会把带 `lang` 的 `span`/`div` 隐藏，拉丁用 `<i lang="la">` 或 `<p lang="la">`；改样式后开发服务器常不热更新，先重启；无头 Chrome 截图用全新 `--user-data-dir`。
- 测试：`npx vitest run features/dies`。
