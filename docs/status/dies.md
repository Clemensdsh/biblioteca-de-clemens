# 瞻礼单聚合页（/dies/，原名今日礼仪）

更新：2026-12-26。2026-12-26 用户定改名“瞻礼单”（页面标题、首页入口、`valaxy.config.ts` 导航）。取代 `docs/archive/DIES_HANDOFF.md`（文件地图与踩坑仍可参考，数据部分已过时）。

## 现状

- 已上线。首页「今日礼仪」独占第一行（`YunSiteLinkItem` 样式，图标 `public/images/cross-lotus.svg`），进入 `/dies/`。这是聚合入口，不重做各阅读页内容。名字是用户定的，不叫“礼仪日”。
- 页面：日期栏（`?date=YYYY-MM-DD`，缺省为浏览器本地今天）；可折叠月历（2026-12-26 起三种礼仪可选：罗马礼、罗马礼 1962、西哥特礼，都按罗马礼月历的格式——拉丁名、中文名、等级，最高一级深底、次一级浅底；`features/dies/month.ts` 把各礼当日数据转成格子，选过的礼仪记在 localStorage `dies.monthRite`；1962 与西哥特礼按天取，引擎 / 摘要各自缓存；西哥特礼可选的日子取等级最高的一台、同级取圣人节日，等级后注“可选”，悬停列出全部候选；测试 `features/dies/month.test.ts`）；每个礼一行：罗马礼、罗马礼 1962、西哥特礼（哥特日课），各带当日礼仪日、阅读页按钮、「每日圣人」。
- 罗马礼读经年（`features/dies/cycle.ts` 的 `SUNDAY_ZH`、`WEEKDAY_ZH`）：“主日读经甲/乙/丙年 · 平日读经单数年/双数年”，照香港教区礼仪日历的写法；1969 年《新订弥撒圣经选读程序》：单数年为第一年。弥撒页 `features/missale/calendar.ts` 仍写“平日第二年”，没有改。
- **现行礼**：`features/dies/newRite.ts` 用 lh-engine 礼历 `resolveCalendarDay` 在浏览器里算，1900–2199，不发请求（2026-12-23 起；原来读 `public/data/liturgia-horarum/`，只有 2021–2036）。中文名与等级沿用 `features/liturgiaHorarum/titleZh.ts`。
- **1962**：`features/dies/oldRite.ts` 调 officium-engine 的 `loadDaySummary`，1900–2199，中拉礼仪日名、等级、晨祷纪念；不拉圣咏与殉道录分片。
- **每日圣人**：现行礼一行取中文译稿该日第一条；1962 一行只显示拉丁，用的是 2004 版圣人录，不是 1962 年实际用的旧版。数据 `public/data/dies/martyrology-first.json`。
- **西哥特礼 · 哥特日课**（2026-12-26 更新）：`features/dies/hispanic.ts` 读 `public/data/breviarium-gothicum-pl/summary/<year>.json`（1900–2199，由项目 `pl/src/l8_summary.py` 生成，只有标题）与 `titles-zh.json`（日课标题中译与等级中文，项目 `pl/src/office_titles_zh_build.py`，D-056）：照 1962 行显示中文名 + 等级标签、角色小字、拉丁标题在下；节期名照 GCatholic 旧礼中文日历（圣诞主显时期、主显后时期、封斋时期、圣神降临后时期等，项目 D-057）；“书里明文 / 可选”、Temporale 依据；“打开这一天的哥特日课”链接已删（下面有哥特日课按钮）；有全文的年份（manifest.years，目前 2026–2027）给“打开这一天的哥特日课”链接。测试 `features/dies/hispanic.test.ts`。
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
