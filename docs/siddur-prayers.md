# 完整祷文页（阶段一：平日三次祈祷）

2026-12-16，分支 siddur-daily。依据：`docs/siddur-phase2-plan.md` 第 7、10、12 节的决定与规则。**没有在真实浏览器里看过效果。**

## 文件

| 文件 | 作用 |
|---|---|
| `scripts/siddur/weekday-rules.mjs` | 逐叶规则表：平日早祷 106、午祷 30、晚祷 38 个叶节点，每叶一条规则（省略、取段、占位、十人会众、注明），每条写出书中依据（`SOURCES`） |
| `scripts/siddur/build-prayers.mjs` | 构建脚本：读 Export 缓存，清理文字、抽出脚注、分礼规说明，按 hebcal 与规则表生成每日计划 |
| `public/data/siddur/text/weekday-{shacharit,minchah,maariv}.json` | 祷文全文（每叶的希伯来文、英文、礼规标记、脚注），只存一份 |
| `public/data/siddur/prayers/YYYY/MM.json` | 每日计划，按月分文件（与殉道录、每日读经相同）；月内相同的计划只存一次 |
| `public/data/siddur/prayers/manifest.json` | 日期范围、版本、许可证、Export 文件的 sha256 |
| `features/siddur/prayers.ts` | 前端类型与加载，块的拼排（占位行位置、十人会众分组） |
| `components/siddur/SiddurPrayers.vue` | 祷文组件，只依赖 Vue，不引用 Valaxy |
| `pages/siddur/prayers.vue` | 页面 `/siddur/prayers`，版式与日期选择照 `pages/siddur/index.vue`，noindex |
| `features/siddur/prayers.test.ts` | 13 项测试 |

每日读经页的日期栏下加了“当天完整祷文”链接（`SiddurReadingCard` 的 `prayersHref`，由页面传入）；祷文页托拉诵读处链回每日读经页。

## 重新生成

```
node scripts/siddur/build-prayers.mjs                    # 用缓存 scripts/siddur/.cache/export/{he,en}-metsudah.json
node scripts/siddur/build-prayers.mjs --download-export  # 先从 Export 的 Google 存储下载这 2 个文件（2 次请求，间隔 2 秒）
```

缓存不提交（gitignore）；项目共享文件夹 `siddur/export/` 里有同样的两个文件，sha256 写在 manifest 里。日期范围默认取每日读经的 manifest（2026-12-01 至 2028-01-31）。脚本不向 Sefaria API 发请求。

## 文字怎样处理

- 文字全部来自 Export 的 Metsudah 希伯来文与英文（CC-BY），页面上没有手写的祷文。中文只有界面文字、省略原因、占位说明和习俗说明。
- 只留 b、i、small、big、br、sup 标签，属性全部去掉；标签不配对的段整段去标签。两份文件里没有 HTML 实体。
- 礼规说明：英文斜体占 60% 以上的段；希伯来文有字母但完全没有元音点的段。礼规与祷文混在一段的（如悔罪十日插句、Avinu Malkenu 前的“say:”）算正文。礼规说明用小一号无衬线斜体显示，颜色仍是正文色；超过 280 字的收起。
- 一侧为空的段，该侧显示“此版本没有这一段”；整叶没有文字（wsh.105 十诫、wmi.024 Vidui、wma.032 Veyiten Lekha）显示同一行（D22）。

## 脚注（D23）

Export 英文里的脚注是内嵌标记 `<sup class="footnote-marker">N</sup><i class="footnote">…</i>`，脚注里还会嵌套 `<i>`。构建时按 `<i>` 的层数取出脚注内容，正文只留 `<sup>N</sup>`，脚注另存在该段的 `fn`。页面在该段英文下放“脚注（N）”，默认收起。实现不麻烦，没有用退路。

- 906 条里，881 条在页面上用到的叶节点里，全部保留；另 25 条在 D5、D7、D9 隐藏的叶节点里，随叶节点一起不显示。
- 核对：生成的文本里没有残留的 `footnote` 字样，`<sup>` 个数与脚注条数相等。

## 哪些日子提供

只提供“普通平日”：当天（晚祷看当晚开始的希伯来日）不是安息日、节日、中间节日、月朔、斋日、光明节、普珥节（14、15 亚达月）、悔罪十日。其余显示“本站暂不提供（原因）”。数据范围 427 天里，三次祈祷各 290 天有内容。

偏保守的地方：

- hebcal 把逾越节前夕（长子斋）和 BeHaB 斋日也记为斋日，这些天整天不提供。
- 下一天不提供时，当晚的晚祷也不提供，包括斋日前一晚。

## 体积

| 文件 | 字节 | gzip |
|---|---|---|
| weekday-shacharit.json | 559,675 | 169,780 |
| weekday-minchah.json | 123,799 | 37,160 |
| weekday-maariv.json | 170,038 | 51,081 |
| 14 个月文件合计 | 663,602 | 每个约 2.7 KB |

## 前端打包里没有 hebcal

`pnpm run build` 后跑 `node scripts/siddur/check-bundle.mjs`：搜索 dist 里 192 个 JS 文件，未发现 hebcal 代码。hebcal 只在 `scripts/siddur/` 和测试里引用。

## 验证（2026-12-16）

- `vitest run features/siddur`：21 项通过（读经 8 项，祷文 13 项）。全量 `vitest run` 另有 officium1962 的 6 项失败，此前就有，与本次无关。
- `vue-tsc` 用临时配置单独检查 `components/siddur`、`features/siddur`：没有报错。
- `pnpm run build` 通过，生成 `dist/siddur/prayers.html`，带 noindex。
- **未验证**：真实浏览器里的版式、手机窄屏、暗色主题、目录刷新。
