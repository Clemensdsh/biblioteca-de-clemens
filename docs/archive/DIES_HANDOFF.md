> 已归档（2026-12-23）：被 `docs/status/dies.md` 取代。文中“现行礼读 public/data/liturgia-horarum、覆盖 2021–2036”已过时。

# 今日礼仪聚合页（/dies/）交接

最后更新：2026-12-21。状态：已完整实现、通过 `pnpm run build` 生产构建并在浏览器验证，**已提交并推送上线**。

## 这是什么

首页入口：「今日礼仪」单独占第一行，按钮样式与下面各馆相同（`YunSiteLinkItem` 的样式，2026-12-19 用户要求改回），图标是本页的十字莲花 logo `public/images/cross-lotus.svg` 缩小到 1.5em（`cross-lotus-mini.svg` 已不用），下面一行居中是四个馆；该入口进入 `/dies/`，是一个**聚合入口**，不重做各阅读页的内容。页面从上到下：

1. 十字莲花 logo、公历日期与星期、前一天 / 选日期 / 今天 / 后一天。
2. 月历（可折叠，标题“月历（罗马礼）”）：显示所选日期所在月份，每格是当天**现行礼**的礼仪日，上拉丁下中文，再加等级（节日、庆日底色加深；平日的拉丁名只留 `Feria quarta`，季节周次在中文那行）；点一格跳到那天；‹ › 换月。无圆圈、圆点装饰（用户要求删掉）。
3. 一行一个礼：罗马礼（行标题旁不加字）、罗马礼 1962、西班牙礼（哥特日课）。每行有当日礼仪日、阅读页按钮、「每日圣人」（圣人录里该日期的第一条）。按钮颜色统一取「每日圣人录」的橙色（`config/dies.ts` 的 `linksOf` 覆盖，不改 `halls.ts`；礼仪馆原来的暗红在深色背景上看不清）。

页面以 URL `?date=YYYY-MM-DD` 记住日期；没有该参数时用浏览器本地今天。

## 文件地图

| 文件 | 作用 |
| --- | --- |
| `pages/dies/index.md` | 页面壳，只放 `<DiesHall />` |
| `components/DiesHall.vue` | 全部界面与状态（日期、月历、三行） |
| `config/dies.ts` | 版面配置：`diesRows`（每个礼一行）；`linksOf(row)` 按网址从 `config/halls.ts` 取按钮 |
| `features/dies/cycle.ts` | 读经年：主日 A/B/C、平日 I/II，本地算 |
| `features/dies/date.ts` | 日期小工具、`monthGrid`（月历格子，星期日在前） |
| `features/dies/newRite.ts` | 现行礼：读 `public/data/liturgia-horarum/` 的年表与 `cels/*.json`；中文名与等级沿用 `features/liturgiaHorarum/titleZh.ts` |
| `features/dies/oldRite.ts` | 1962：调用 `officium-engine` 浏览器实时客户端 `loadDaySummary(date)`（`1900–2199` 任意年份，不拉取圣咏与殉道录分片），返回中拉双语标题、等级与晨祷纪念 |
| `scripts/dies/build-martyrology-first.mjs` | 生成 `public/data/dies/martyrology-first.json` |
| `features/dies/dies.test.ts` | 测试（18 项） |
| `valaxy.config.ts` | 首页按钮（`pages` 里把「今日礼仪」放在最前，`components/YunPrologueSquare.vue` 把它单独排第一行、其余四个排下一行；颜色规则在 `styles/index.scss`；名字是用户定的，不叫“礼仪日”，以免与“礼仪馆”混淆） |
| `vite.config.ts` | `isClientOnlyRoute` 加了 `/dies`、`/dies/`（页面依赖浏览器当天日期，不做 SSG 预渲染） |

## 怎么改

- **加一个礼**：在 `config/dies.ts` 的 `diesRows` 加一行（`key` 的类型也要加），再在 `DiesHall.vue` 的三个 `v-if="row.key === …"` 分支里加它的“当日礼仪日”那一段。
- **改按钮**：只改 `config/halls.ts`；`diesRows[].links` 里的网址必须是 halls.ts 里已有的按钮，否则 `linksOf` 抛错（测试会拦）。
- **圣人录首条数据**：译稿 `pages/martyrologium-translation/index.md` 有更新后重跑 `node scripts/dies/build-martyrology-first.mjs`（需要 Node 22.18+/24，直接 import `.ts`）。

## 数据现状与限制

- **现行礼**：时辰礼仪年表覆盖 2021–2036，超出范围页面显示“站内暂无该日的现行礼数据”，月历显示“站内暂无该月的现行礼数据”。
- **1962 年礼**：已接入浏览器端 TypeScript 实时引擎（[`officium-engine`](https://github.com/Clemensdsh/officium-engine)，数据分片位于 `public/data/officium1962/bundles/1960/` 或外部 `VITE_OFFICIUM1960_DATA_URL`），**支持 `1900–2199` 全 300 年任意日期实时演算**，无需再按年生成数据。卡片同时显示中文礼仪日名称（对齐 gCatholic 1962 特殊形式术语）、等级徽章（一至四等）、斜体拉丁原标题（`<i lang="la">`）以及当日晨祷纪念。
- **每日圣人**（模块标题；不叫“当日第一条”，因为圣人录是前一天念的，不是当日念的）：现行礼行显示中文译稿里该日期的第一条，译稿只有 1 月和 7–12 月（215 天），2–6 月显示拉丁原文并注明“中译尚未完成”。**1962 行只显示拉丁文**（`diesRows` 的 `martyrologyLatinOnly`），取该日期的第一条（即前一天 Prima 宣读的那条）。注意这份拉丁文是站内现有的 2004 版《殉道圣人录》，**不是** 1962 年礼实际使用的旧版圣人录，内容可能与旧版不同；将来有 1962 版圣人录数据，改 `scripts/dies/build-martyrology-first.mjs` 和这一行即可。
- **哥特日课**：只有按钮，没有逐日信息。
- **月历只显示现行礼**；1962 的月历要等多年数据齐了再考虑。月历每次换月会并发请求该月每天的 `cels/*.json`（约 20 KB 一个，之后走浏览器缓存）。
- **不做**（用户定）：礼仪色、圣像（版权）。

## 踩过的坑

1. 站点全局样式 `.markdown-body span[lang]`、`div[lang]` 等会把带 `lang` 属性的 span/div 整个 `display:none`。组件里拉丁文用 `<i lang="la">` 或 `<p lang="la">`，不要用 `<span lang>`。
2. 开发服务器（`pnpm dev`，端口 4859）有一次没有热更新我后面的编辑，改了组件看不到变化时先重启服务。
3. 无头 Chrome 截图要换全新的 `--user-data-dir`，否则可能读到旧缓存模块。
4. 4 月以后“将临期 12 月 17–24 日”这类按日期命名的平日名称是 `titleZh.ts` 的既有规则，不是 bug。

## 验证情况

- `npx vitest run features/dies`：18 项通过。包括：读经年与年表 2021–2036 逐日一致；标题与等级转换；配置里的按钮全部能在 halls.ts 找到；圣人录数据 366 天齐全；月历格子。
- 浏览器（Chrome 无头截图）看过：2026-12-17、2026-03-19、2027-02-17、2027-03-10/19 以及首页按钮（月历改版后再看过 2027-03-10）。
- 全量 `npx vitest run` 另有 7 项失败 + `artifacts/scratch/vue-render/render.spec.ts` 加载失败，**去掉本功能对 `valaxy.config.ts` 的改动后是同一批，均为原有失败**（`features/officium1962/homepageEntry.test.ts` 等还在找首页改成分馆之前的写法）。
- `tsc -p tsconfig.typecheck.json` 本身报 TS5103（`ignoreDeprecations` 值无效），没有可用的类型检查结果；`.vue` 文件也不在其范围内。
- **已跑通** `pnpm build`（Valaxy SSG 生产构建及三步后处理脚本，`dist/` 共 11,835 个文件，0 报错）。

## 待办

- ~~2027 年及跨年份 1962 数据~~（2026-12-21 已由 `officium-engine` 实时引擎覆盖 `1900–2199` 全 300 年）。
- ~~跑一次 `pnpm build` 确认 `/dies/` 正常~~（2026-12-21 已验证通过并推送上线）。
- ~~1962 行中文名称~~（2026-12-21 已实现中拉双语、等级与晨祷纪念展示）。
- 译稿补译 2–6 月后重跑圣人录首条脚本。
- 哥特日课逐日信息。
- 修或更新 `homepageEntry.test.ts` 等原有失败的旧源码模式测试（与本功能无关）。

## 2026-12-19 补充

- 月历用容器查询收紧：宽度 ≤720px 去掉拉丁名，≤540px（手机）只留日期数字与节日/庆日底色；文字不再截断，格子随内容变高。
- 聚合页卡片去掉全站的毛玻璃（DiesHall.vue 末尾的非 scoped 样式，纯色底）。
- 拉丁 pro commemoratione（四旬期平日、12 月 17–31 日的纪念）在本页写「自由纪念」，不叫「追念」（现行礼没有共纪念）；时辰礼仪页仍用它自己的写法。
- 改样式后开发服务器不会热更新，需重启再验证。
