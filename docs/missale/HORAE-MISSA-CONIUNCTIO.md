# 诵读日课 / 晨祷 / 弥撒 的合并：礼仪规定与实现方案（2026-12-08 设计稿）

> 已实现（2026-12-08 起，`features/coniunctio/rules.ts`、`massHours.ts`）。未实现的只有总则 99 号“诵读日课开头先唱晨祷赞美诗”（条文有歧义）；诵读日课直接接弥撒（98 号）不提供。现状见 `docs/status/missale.md`。

## 1. 礼仪依据（《时辰礼仪总则》Institutio Generalis de Liturgia Horarum，IGLH）

下面是据网页英文版（ldysinger.com 的 1–99 号）的概述，**拉丁原文与条号尚须对梵蒂冈官方拉丁本核对后才能写进页面**（lh.kbs.sk 的拉丁页被 Cloudflare 挡了，没有绕过）。

| 组合 | 规定（概述） | 条号 |
|---|---|---|
| 序经 | 放在当天**第一个**祈祷之前，不论是诵读日课还是晨祷；序经咏可换 94(95)、99(100)、66(67)、23(24)；序经之后晨祷省略引言“天主，求你快来救我” | 34–35、41、60 |
| 诵读日课 → 晨祷（连续） | 开头可先唱晨祷的赞美诗（代替诵读日课自己的诗）；诵读日课结尾**省略结束祷词与结束式**；晨祷**省略引言与“光荣颂”** | 99（连同 35、41、60） |
| 晨祷 → 弥撒 | 开始二选一：（a）引言+赞美诗（平日为宜）；（b）进堂咏、行列、问候（主日、节日为宜）。咏经唱到**短读经之前**（不含）；省略悔罪礼，“求主垂怜”视情形；有光荣颂则接光荣颂，然后集祷经；其后照常进行圣道礼仪；平日可用晨祷的“祷词”代替信友祷词；领主体后唱“撒加利亚赞歌（Benedictus）”及其对经，再接领圣体后经。**晨祷的短读经、短答唱、祷词（若已代替）、结束祷词与降福均省略** | 93–94 |
| 诵读日课 + 弥撒（直接） | 原则上**不连接**（弥撒有自己的读经）；特殊必要时只做到第二读经及其答唱，其余全省略，弥撒从光荣颂或集祷经开始 | 98 |
| 诵读日课 → 晨祷 → 弥撒 | 总则没有单列这一式；是 99 与 94 的**串接**（晨祷居中）。须在页面写明“据 99 与 94 串接，总则无专条”，不当作条文直引 | （推）99+94 |
| 前提 | 弥撒与时辰须属**同一日课**（同一庆典）；不得妨碍牧灵工作，尤其主日。下列日子不提供合并：圣周四晚餐弥撒、圣周五、圣周六、复活前夜、圣诞子夜弥撒（均有各自规定） | 93 |

待核对的细节：诵读日课开头换成晨祷赞美诗后，晨祷是否**还要**再念赞美诗（总则 99 的原文）；晨祷祷词代替信友祷词的限制（仅平日？）；圣油弥撒与晨祷的关系。

## 2. 现有结构里的落脚点

- 两个页面读的是**同一份礼历**：`features/missale/calendar.ts` 的 `MissaleCalendar` 读 `public/data/liturgia-horarum/years/<年>.json`，所以“同一日、同一庆典序号（`celebration`）”本来就一致，合并只需共用 `?date=&cel=`。
- 时辰礼仪（`pages/liturgia-horarum/index.vue`，757 行）：`HOURS`（`features/liturgiaHorarum/data.ts`）每个时辰是 `Celebration.hours[].versions[].parts[]`，part 有 `title`（`HYMNUS`、`PSALMODIA`、`LECTIO BREVIS`、`RESPONSORIUM BREVE`、`CANTICUM EVANGELICUM`、`PRECES`、`ORATIO`，诵读日课是 `LECTIO PRIOR/ALTERA`、`ORATIO`）。**晨祷的第一块 `title` 为空，就是引言块**（实测 2026-03-10）；诵读日课没有引言块。序经是独立时辰 `mi`。因此“省略引言、省略结束祷词”可以在 **part 层**做，不用改数据。
- 中文对齐的加载逻辑（`ZhBlocks`、`chineseSequence`、`versions` 选择）现在写在页面里，渲染在 `components/liturgiaHorarum/LhHour.vue`。
- 弥撒页（`pages/missale-romanum/index.vue`）：弥撒由 `OrdoData`（`ordoMissae.json`）的 section/part/item 组成；`features/missale/triduum.ts` 已有**先例**——用函数把 ordo 切片、重组成另一种结构（`triduumSections`、`cenaSections`）；`MissaleCtx.flags`（`dayContext.ts`）+ `%if` 控制某段显示（如 `gloria`）；“槽位”（`slot-…`）由页面按名字塞入每日经文。

## 3. 建议方案：规则做成一个共用模块，两处入口

**(1) 共用的纯逻辑模块** `features/coniunctio/`（新）：
- `rules.ts`：把上表写成**数据**——对每种组合（`ol+laudes`、`laudes+missa`、`ol+laudes+missa`）给出“每个时辰要去掉/移动的 part”：  
  `ol→laudes`：诵读日课去掉 `ORATIO`（及结束式）、可选把晨祷赞美诗换到诵读日课开头；晨祷去掉第 0 块（引言）。  
  `laudes→missa`：晨祷只取序经（若是当天首祈）+ 开头选择 + `PSALMODIA`；`LECTIO BREVIS`、`RESPONSORIUM BREVE`、`PRECES`（可选）、`ORATIO` 不取；`CANTICUM EVANGELICUM` 移到领主体后、领圣体后经之前。
- `plan.ts`：`planDay(date, celebration, combo)` 返回有序片段 `[{kind:'hour', code, parts, note}, {kind:'mass', …}]`，并生成每处说明文字（“依总则 94 省略”），无法合并的日子返回 `unavailable` 与原因（三日庆典等）。
- `plan.test.ts`：规则表单测（含“引言被省略”“结束祷词被省略”“三日庆典不可合并”），再用 2026 年若干日（平日、主日、纪念日、四旬期）做快照。

**(2) 时辰礼仪页（`/liturgia-horarum/`）加“诵读日课＋晨祷”合并标签**：这一式只涉及时辰，放这里最自然。`HOURS` 旁加一个虚拟时辰（如 `slug: 'officium-lectionis-laudes'`），页面用 `plan` 给出两个 `LhHour` 的 part 过滤结果，序经只出现一次。

**(3) 弥撒页（`/missale-romanum/`）加“与日课合并”选项**（无 / 晨祷 / 诵读日课＋晨祷）：弥撒页本来就是“一整页从头到尾”的形态，晨祷接弥撒、诵读日课＋晨祷＋弥撒都是**在弥撒结构里前插、中插时辰片段**，对应 `triduum.ts` 的做法：新增 `features/missale/withHours.ts`，用 `plan` 的结果重组 `OrdoData`：
  - 弥撒开始处：按所选开始方式（a/b）插入晨祷片段；去掉“悔罪礼”part（`%if`/part id），保留光荣颂与集祷经；
  - 信友祷词处：平日提供“用晨祷的祷词代替”勾选；
  - 领主体后、领圣体后经前：插入“撒加利亚赞歌+对经”。
  
  时辰片段用同一个 `LhHour` 渲染（传 `parts` 过滤）。**这需要把 LH 页里加载一日时辰数据与中文对齐的那段逻辑抽成可复用的 composable**（例如 `features/liturgiaHorarum/useHourText.ts`），否则弥撒页要重写一遍；这一步工作量最大，也最该先做并加测试。

不建议另开第三个页面：两个页面的字体、显示（拉丁/中文/对照）、中文版本等状态已各自存在，另开页面要重复一套；而“同一日同一庆典”已由共用的 `?date=&cel=` 保证。互相之间只在页头各放一个入口（LH 晨祷标签处“接弥撒”，弥撒页处“与日课合并”）。

## 4. 分步与风险

1. 取得官方拉丁总则 93–99、34–35、41、60 的原文，核对第 1 节的待核对项（先于一切编码）。
2. 抽出 `useHourText`（LH 页行为不变，现有 `data.test.ts`/`align.test.ts` 通过）。
3. `features/coniunctio` 规则与测试。
4. LH 页“诵读日课＋晨祷”标签（最小、独立，可单独交付）。
5. 弥撒页“晨祷＋弥撒”，再加“诵读日课＋晨祷＋弥撒”。
6. 页面验证（桌面、手机、亮色）与说明文字（写明依据条号与“串接”的推断）。

风险：(a) 弥撒的“可选纪念日”与时辰的 `celebration` 要同一个，二者在同一礼历列表里是一致的，但弥撒页的“格式选项”（如平日格式 vs 圣人格式）需核对不与时辰庆典冲突；(b) 首晚祷、主日与庆日的晨祷+弥撒的开始方式（a/b）要按日子给默认；(c) 圣油弥撒与晨祷的关系规定未查。
