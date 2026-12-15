# 每日读经卡片（方案 A）

调研见 `docs/siddur-research.md`。本文记录第一步（方案 A）实际做了什么、怎样重新生成数据、怎样验证。

## 决定（用户 2026-12-15）
- 当日诗篇：每周七篇（siddur 里每天念的那一篇），不做按月轮读。
- 英文：JPS 1917（公有领域）。中文：第一版不做。
- 数据：构建前用脚本生成静态 JSON 并提交；网页运行时只读本站 JSON，不调用 Sefaria。
- 希伯来文：Sefaria 的 Tanach with Ta'amei Hamikra（公有领域，出处 tanach.us），用户确认保留。
- 没有读经的日子只显示本周托拉段落的第 1 段，另给全段的 Sefaria 链接；不再向 Sefaria 发批量请求，除非用户明确要求。
- 暂不做的事项见 `docs/siddur-todo.md`。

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
| `pages/siddur/index.vue` | 薄页面：页眉 + 日期选择 + 卡片；`?date=YYYY-MM-DD` 可指定日期；暂设 noindex |
| `features/siddur/siddur.scss` | 页面外层版式（照 `features/martyrology/martyrology.scss`） |
| `scripts/siddur/check-contrast.mjs` | 从构建产物的 CSS 取主题色，计算对比度 |

## 数据怎样来
- 希伯来日期、节日、每天的读经段落：`@hebcal/core` 6.17.1、`@hebcal/leyning` 10.1.1，海外（diaspora）。两者是 devDependencies，只在脚本里 import。
- 当天有读经（安息日、节日、月朔、斋日、周一 / 四等）时用当天的，`kind: "today"`；没有时用本周安息日的读经，`kind: "week"`，并带该安息日的日期。
- `kind: "week"` 时托拉只放 `@hebcal/leyning` 分段（`fullkriyah` 或 `weekday`）的第 1 段（aliyah 1），文本从已取到的全段里按节截出（不另请求），文本对象带 `excerptOf`；全段放在 `full`，只有引用和 Sefaria 链接。哈夫塔拉照旧全文。
- 光明节：hebcal 的事件名是“Chanukah: N Candles”，容易误读为“光明节第 N 天”。数据改存 `chanukah: { day, candles }`，页面写成“光明节第 day 天；今晚点 candles 支蜡烛”。依据（@hebcal/core 6.17.1）：
  - `dist/esm/holidays.js` 的 `addChanukahAndTevet`：基斯流月 24 日为“Chanukah: 1 Candle”（带 `EREV` 标记，`chanukahDay` 为 undefined）；`candles` = 2…8 的事件标在基斯流月 23+candles 日，`chanukahDay = candles - 1`；最后一天为“Chanukah: 8th Day”，`chanukahDay = 8`，不带 `CHANUKAH_CANDLES`。
  - `dist/esm/event.d.ts`：`CHANUKAH_CANDLES` 注释为“Candle-lighting for Chanukah”，`EREV` 为“Evening before a major or minor holiday”。
  - `dist/esm/holidays.d.ts` 的 `timeOfDay`：“Evening: Erev holidays, Chanukah candle-lighting”，即这类事件在当天傍晚。
  - `dist/esm/calendar.d.ts`：光明节点灯时间在傍晚（平日为日落后 Bein HaShmashos）。
  - 核对：2026-12-08（基斯流月 28 日）hebcal 事件为“Chanukah: 5 Candles”、`chanukahDay` = 4，`@hebcal/leyning` 当天读经名为“Chanukah Day 4”。
- 普珥节前夕、阿布月九日前夕的经卷（以斯帖记、耶利米哀歌）放在 `megillah`。
- 当日诗篇：不手写诗篇编号。脚本读取 Sefaria《Siddur Ashkenaz》两个节点的诗篇链接（`/api/links`）：平日 `Weekday, Shacharit, Concluding Prayers, Song of the Day`（第 4、7、10、13、16、19 段），安息日 `Shabbat, Musaf LeShabbat, Mizmor Shir L'Yom HaShabbat`。得到周日 Psalms 24:1-10、周一 48:1-15、周二 82:1-8、周三 94:1-95:3、周四 81、周五 93、安息日 92:1-16。
- 经文：Sefaria `/api/v3/texts`，`return_format=text_only`。每段文本存 `ref`、`source: "Sefaria"`、`url`，希伯来文与英文各存 `version`、`license`、`source`（Sefaria 返回的 versionSource）、`verses`。页面底部按当天用到的版本列出署名与许可证，并注明 via Sefaria.org 与日历库。
- 本次范围 2026-12-01 至 2028-01-31（从 2026-12-15 起 400 天，补成整月），14 个月文件。第一次生成时向 Sefaria 发了约 230 次请求（串行，间隔 1.5 秒）；改成只显示第 1 段后用 `--offline` 重新生成，没有再发请求，现有 243 段，其中 190 段取自 API（缓存）、53 段从全段截出，14 个月文件共 5.3 MB（原 5.6 MB）。

## 重新生成
命令见仓库 README 的“每日读经数据（siddur）”一节。请求缓存在 `scripts/siddur/.cache/`（已加入 .gitignore），重跑时已取过的文本不再请求；`--offline` 完全不发请求。

## 前端打包里没有 hebcal：怎样验证
```
pnpm run build
pnpm siddur:check-bundle
```
`check-bundle.mjs` 取 5 个只在 hebcal 源码里出现的字面量（`@hebcal`、`Shabbat Mevarchim`、`Erev Rosh Hashana`、`Vezot Haberakhah`、`fullkriyah`），先确认它们确实出现在 `node_modules/@hebcal/core`、`@hebcal/leyning` 的打包文件里（对照组），再在 `dist/` 下所有 .js/.mjs 里搜索。只搜 JS，因为 `public/data/siddur/*.json` 里本来就有节日名。

2026-12-15 结果：`pnpm run build` 通过；搜索了 190 个 JS 文件，未发现 hebcal 代码。页面自己的代码块是 `dist/assets/siddur.*.js`（约 5.5 KB）。

## 版式与颜色（第三轮，2026-12-15；未在浏览器里看过）
- 外层照殉道录页（`pages/martyrology/index.vue` + `features/martyrology/martyrology.scss`）：隐藏左栏、右栏和目录按钮；宽 `min(920px, 100% - 2rem)`，上下边距 5rem/3rem，640px 以下改 `100% - 1rem`、上边距 4rem；页眉居中（小字一行 + h1）；日期选择同样是 `label.date-picker > span + input[type=date]`。
- 底色：殉道录的面板底是写死的 `rgba(255,255,255,0.78)` / `rgba(0,0,0,0.68)`，这里不照抄；整页（含页眉）用 `styles/index.scss` 里文章卡片 `.yun-card` 用的变量 `--clemens-card-bg` / `--clemens-card-bg-dark` 和同样的模糊。整页放在底上这一点与时辰礼仪页相同（`pages/liturgia-horarum`，它用 `--va-c-bg-opacity`）。
- 日期只出现一次：页眉的日期输入；卡片里不再重复公历日期，只显示希伯来日期。
- 组件里的颜色只用主题变量：文字 `--va-c-text`，分隔线 `--va-c-divider`，装饰线与链接下划线 `--va-c-primary`，输入框底 `--va-c-bg`；不用透明度调淡文字。
- 站点 `styles/index.scss` 把所有 h1–h3 强制设成橙色 #FF8C00；本页内 `.siddur-page h1/h2/h3` 改回 `--va-c-text`，橙色只作页眉下的横线和小标题左边的竖线。链接文字也用 `--va-c-text`，靠橙色下划线区分（站点默认链接色在浅色底上不够）。
- 对比度检查办法：`pnpm run build` 后 `node scripts/siddur/check-contrast.mjs`。它从 `dist/assets/*.css` 读出 `:root` 与 `html.dark` 下各变量的实际值，把半透明卡片底分别叠在纯白、纯黑上（壁纸的两个极端），用 WCAG 2.x 公式算对比度。2026-12-15 结果：正文/标题/链接文字 浅色 6.87–12.63、暗色 10.96–17.47；日期输入框 12.63 / 15.51。作对照：站点默认链接色在浅色卡片上 1.55–2.86，橙色标题 1.27–2.33（所以本页不用）。这只是按 CSS 计算，没有在浏览器里看过。
- 手机（≤640px）：每节先是节号一行，下面希伯来文（右对齐，1.3rem，行高 1.9），再下面英文；宽屏仍是三栏（节号 | 希伯来文 | 英文）。
- 希伯来文字体：本站没有自带希伯来文网络字体。现按顺序列出 SBL Hebrew、Taamey Frank CLM、Ezra SIL、Noto Serif Hebrew、Noto Sans Hebrew、Times New Roman；设备上都没有带诵读符号的字体时，仍可能出现方框或虚线圈。我没法核对各系统字体是否包含诵读符号。见 `docs/siddur-todo.md` 第 7 项。

## 本地预览
- 开发服务器：`pnpm dev`，打开 http://localhost:4859/siddur/ ，或 http://localhost:4859/siddur/?date=2027-06-19 看指定日期。
- 打包后的版本：`pnpm run build && pnpm serve`，打开 vite preview 给出的地址加 `/siddur/`。
