# 每日读经卡片（方案 A）

调研见 `docs/siddur-research.md`。本文记录第一步（方案 A）实际做了什么、怎样重新生成数据、怎样验证。

## 决定（用户 2026-12-15）
- 当日诗篇：每周七篇（siddur 里每天念的那一篇），不做按月轮读。
- 英文：JPS 1917（公有领域）。中文：第一版不做。
- 数据：构建前用脚本生成静态 JSON 并提交；网页运行时只读本站 JSON，不调用 Sefaria。
- 希伯来文版本用户没有指定，暂用 Sefaria 的 Tanach with Ta'amei Hamikra（公有领域，出处 tanach.us），与英文一样不带许可证义务；可改。

## 文件
| 文件 | 作用 |
|---|---|
| `scripts/siddur/build-readings.mjs` | 生成数据（唯一使用 @hebcal 的地方） |
| `scripts/siddur/check-bundle.mjs` | 检查打包产物里没有 hebcal 代码 |
| `public/data/siddur/manifest.json` | 日期范围、生成时间、所用版本与日历库版本 |
| `public/data/siddur/YYYY/MM.json` | 按月分文件，`days` 以 `MM-DD` 为键，`texts` 以引用为键 |
| `features/siddur/readings.ts` | 类型与读取（沿用 `utils/loadJson` 与殉道录 bilingual 的按月缓存写法） |
| `features/siddur/readings.test.ts` | 用提交的数据检查几类日子 |
| `components/siddur/SiddurReadingCard.vue` | 卡片组件，只依赖 Vue 与 `features/siddur/readings.ts`，不引用 Valaxy |
| `pages/siddur/index.vue` | 薄页面：日期输入 + 卡片；`?date=YYYY-MM-DD` 可指定日期；暂设 noindex |

## 数据怎样来
- 希伯来日期、节日、每天的读经段落：`@hebcal/core` 6.17.1、`@hebcal/leyning` 10.1.1，海外（diaspora）。两者是 devDependencies，只在脚本里 import。
- 当天有读经（安息日、节日、月朔、斋日、周一 / 四等）时用当天的，`kind: "today"`；没有时用本周安息日的段落与哈夫塔拉，`kind: "week"`，并带该安息日的日期。
- 普珥节前夕、阿布月九日前夕的经卷（以斯帖记、耶利米哀歌）放在 `megillah`。
- 当日诗篇：不手写诗篇编号。脚本读取 Sefaria《Siddur Ashkenaz》两个节点的诗篇链接（`/api/links`）：平日 `Weekday, Shacharit, Concluding Prayers, Song of the Day`（第 4、7、10、13、16、19 段），安息日 `Shabbat, Musaf LeShabbat, Mizmor Shir L'Yom HaShabbat`。得到周日 Psalms 24:1-10、周一 48:1-15、周二 82:1-8、周三 94:1-95:3、周四 81、周五 93、安息日 92:1-16。
- 经文：Sefaria `/api/v3/texts`，`return_format=text_only`。每段文本存 `ref`、`source: "Sefaria"`、`url`，希伯来文与英文各存 `version`、`license`、`source`（Sefaria 返回的 versionSource）、`verses`。页面底部按当天用到的版本列出署名与许可证，并注明 via Sefaria.org 与日历库。
- 本次范围 2026-12-01 至 2028-01-31（从 2026-12-15 起 400 天，补成整月），14 个月文件，共 5.7 MB；230 段文本，向 Sefaria 发了约 230 次请求（串行，间隔 1.5 秒）。

## 重新生成
```
pnpm install
pnpm siddur:build-data -- --from=2028-01-01 --days=400
```
请求缓存在 `scripts/siddur/.cache/`（已加入 .gitignore），重跑时已取过的文本不再请求。

## 前端打包里没有 hebcal：怎样验证
```
pnpm run build
pnpm siddur:check-bundle
```
`check-bundle.mjs` 取 5 个只在 hebcal 源码里出现的字面量（`@hebcal`、`Shabbat Mevarchim`、`Erev Rosh Hashana`、`Vezot Haberakhah`、`fullkriyah`），先确认它们确实出现在 `node_modules/@hebcal/core`、`@hebcal/leyning` 的打包文件里（对照组），再在 `dist/` 下所有 .js/.mjs 里搜索。只搜 JS，因为 `public/data/siddur/*.json` 里本来就有节日名。

2026-12-15 结果：`pnpm run build` 通过；搜索了 190 个 JS 文件，未发现 hebcal 代码。页面自己的代码块是 `dist/assets/siddur.*.js`（约 5.5 KB）。

## 本地预览
- 开发服务器：`pnpm dev`，打开 http://localhost:4859/siddur/ ，或 http://localhost:4859/siddur/?date=2027-06-19 看指定日期。
- 打包后的版本：`pnpm run build && pnpm serve`，打开 vite preview 给出的地址加 `/siddur/`。
