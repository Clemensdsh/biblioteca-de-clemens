# 瞻礼单聚合页（/dies/，原名今日礼仪）

更新：2026-12-26。2026-12-26 用户定改名“瞻礼单”（页面标题、首页入口、`valaxy.config.ts` 导航）。取代 `docs/archive/DIES_HANDOFF.md`（文件地图与踩坑仍可参考，数据部分已过时）。

## 现状

- 已上线。首页「今日礼仪」独占第一行（`YunSiteLinkItem` 样式，图标 `public/images/cross-lotus.svg`），进入 `/dies/`。这是聚合入口，不重做各阅读页内容。名字是用户定的，不叫“礼仪日”。
- 页面：日期栏（`?date=YYYY-MM-DD`，缺省为浏览器本地今天）；可折叠月历（2026-12-26 起三种礼仪可选：罗马礼、罗马礼 1962、西哥特礼，都按罗马礼月历的格式——拉丁名、中文名、等级，最高一级深底、次一级浅底；`features/dies/month.ts` 把各礼当日数据转成格子，选过的礼仪记在 localStorage `dies.monthRite`；1962 与西哥特礼按天取，引擎 / 摘要各自缓存；西哥特礼可选的日子取等级最高的一台、同级取圣人节日，等级后注“可选”，悬停列出全部候选；测试 `features/dies/month.test.ts`）；每个礼一行：罗马礼、罗马礼 1962、西哥特礼（哥特日课），各带当日礼仪日、阅读页按钮、「每日圣人」。按钮（12-28 用户定）：罗马礼为时辰礼仪、弥撒、每日圣人录（星期六纪念圣母已并入时辰礼仪，去掉）；1962 为日课、圣教日课、彌撒經典（去掉周年瞻礼经、每日圣人录；当日圣人录拉丁首条照旧显示）。
- 罗马礼读经年（`features/dies/cycle.ts` 的 `SUNDAY_ZH`、`WEEKDAY_ZH`）：“主日读经甲/乙/丙年 · 平日读经单数年/双数年”，照香港教区礼仪日历的写法；1969 年《新订弥撒圣经选读程序》：单数年为第一年。弥撒页 `features/missale/calendar.ts` 仍写“平日第二年”，没有改。
- **现行礼**：`features/dies/newRite.ts` 用 lh-engine 礼历 `resolveCalendarDay` 在浏览器里算，1900–2199，不发请求（2026-12-23 起；原来读 `public/data/liturgia-horarum/`，只有 2021–2036）。中文名与等级沿用 `features/liturgiaHorarum/titleZh.ts`。
- **1962**：`features/dies/oldRite.ts` 调 officium-engine 的 `loadDaySummary`，1900–2199，中拉礼仪日名、等级、晨祷纪念；不拉圣咏与殉道录分片。
- **每日圣人**：现行礼一行取中文译稿该日第一条；1962 一行只显示拉丁，用的是 2004 版圣人录，不是 1962 年实际用的旧版。数据 `public/data/dies/martyrology-first.json`。
- **西哥特礼 · 哥特日课**（2026-12-26 更新）：`features/dies/hispanic.ts` 读 `public/data/breviarium-gothicum-pl/summary/<year>.json`（1900–2199，由项目 `pl/src/l8_summary.py` 生成，只有标题）与 `titles-zh.json`（日课标题中译与等级中文，项目 `pl/src/office_titles_zh_build.py`，D-056）：照 1962 行显示中文名 + 等级标签、角色小字、拉丁标题在下；节期名照 GCatholic 旧礼中文日历（圣诞主显时期、主显后时期、封斋时期、圣神降临后时期等，项目 D-057）；“书里明文 / 可选”、Temporale 依据；“打开这一天的哥特日课”链接已删（下面有哥特日课按钮）；有全文的年份（manifest.years，目前 2026–2027）给“打开这一天的哥特日课”链接。测试 `features/dies/hispanic.test.ts`。
- **加色丁礼**（2026-12-27 加）：`features/dies/chaldean.ts` 在浏览器里按规则推算，不取数据；月历第四个选项。用户定先做加色丁，传统东叙利亚历以后再考虑；名称（12-27 用户审后）：罗马礼现行通用历有同一节日的用罗马礼一行的名称（GCatholic），但台湾特有的译法不用、仍用原自译，只有 1962 有的用 1962 一行的名称（如 5/31 圣母天地元后），其余站内自译；平日写“星期几”；季期“十架期”“大斋期”；页面注明非法定译名。英文取自年历英文版。没有阅读页按钮（站内无加色丁阅读页）。
  - 依据：2026 宗主教公署年历（澳洲教区英阿版 PDF，stgeorgechaldeanparish.com.au）；2021 年历（Na’oum《Guide to the Liturgical Memorials in the Chaldean Church Calendar》所附，nagmalmasriq.org）；季期规则见底特律教区 chaldeanchurch.org/liturgical-year-of-the-chaldean-church/。
  - 规则：预报期 = 11/27–12/3 间的主日，4 周；祝圣教会期 = 其前 4 周；圣诞期主日 = 12/25–1/5 间的主日；主显期第一主日 = 1/6 当天或之后的主日（与马拉巴尔礼不同）；大斋期第一主日 = 复活节前 49 天；复活期、宗徒期、夏季期各 7 周；厄里亚期 7 周（被祝圣教会期截住），十架期从 9/14 当天或之后的主日起与之并行计数；其后到祝圣教会期是梅瑟期（可能没有）。2026 年每个主日名已逐个核对；复活节很晚、9/14 是主日的年份没有年历可核。
  - 收录：固定日期与移动日子都只收 2021、2026 两年一致的；主显期星期五按 2026 次序（若翰、伯多禄保禄、四圣史、斯德望、圣师；大斋前最后一个星期五追思已亡），2021 年斯德望与追思已亡的位置不同。
  - 现代圣人纪念（2019 年主教会议新增）不收（用户定）：宗主教公署逐年分派，2021→2026 大多换了日期，无规则可推（拉班·霍尔米兹 2021 在复活节后第 15 天，2023、2026 在 9/1，似在改为固定日期）。
  - 等级（用户定）：主节 / 庆节 / 纪念，意译 Māranāyā（属于我们主的）/ ʿĒdā（节庆）/ Dukhrānā（记念）；主节只收东叙利亚传统十个（圣诞、主显、圣枝、逾越节星期四、受难星期五、复活、升天、圣神降临、显圣容、十字圣架）。主节深底、庆节浅底。依据：加色丁弥撒经书（底特律教区英文本）按“主的节日 / 主日与节日 / 平日、纪念与殡葬”分配经文；马拉巴尔礼年历分三档；没有与拉丁礼一一对照的官方资料。
  - 三语：当日区中文、叙利亚语、英文三行；月历格子中英，悬停三语。叙利亚语只写传统名称（后来引入的拉丁节日不造词），全部凭记忆写出、待懂叙利亚语的人核对。字体靠系统（Windows：Segoe UI Historic，Estrangela 体），以后可自带 Noto Sans Syriac Eastern。
  - 测试 `features/dies/chaldean.test.ts`（32 项）。
- **东叙利亚礼（传统 · 儒略历）**（2026-12-27 加）：`features/dies/eastSyriac.ts`（推算）+ `eastSyriacData.ts`（专用日与礼仪读经）；第五行与月历第五个选项“东叙利亚传统”。用户定用儒略历（照史料，不跟哪个现存教会），页面写“不是某个教会今天的历”。
  - 依据：Maclean, *East Syrian Daily Offices* (1894) 附录 Kalendar and Lectionary pp. 264–282，按 archive.org `eastsyriandailyo00macluoft` 页面图像（leaf n299 = p.264）逐行录入名称与五栏读经（律法、先知、宗徒大事录、宗徒书信、福音）；OCR 文字不可靠（栏位错乱、星号丢失），不要用。录入稿 `docs/dies/maclean-1894-kalendar-transcription.txt`（含书中规则原文与 p.282 表）。
  - 规则（书中原文）：入大斋主日 = 复活节前 50 天；主显期 4–8 主日，少于 8 个时星期五纪念合并（7：去四十殉道者；6：伯多禄保禄+四圣史；5：再加希腊+叙利亚圣师；4：再加斯德望+阿巴），主日同样合并；尼尼微祈求 = 复活节前 70 天；十二宗徒主日 = 夏季期第一天；厄里亚期第四主日 = 9/13 后第一个主日，十字圣架在第一主日前一周内时第一主日不动、下一主日用第四；复活节晚时梅瑟期主日省去；圣诞在主日/一/二时只有一个圣诞期主日。
  - 自定（书中没写）：4 个主显期主日时合并后的次序；3 个主日（书中无）再合并；圣诞在星期五、六时放不下的星期五纪念省去；厄里亚期提前时 5、6 与 4 的对调方式按 p.280 注推广。
  - 不收：书中标星号的已废日子；“极少守”的加俾额尔、匝雅祈求；p.282–283 Kashkul 固定日期表里标星号的（4/27 星号只在克里斯托弗后，整条不收）。该表里注明出自 Khudhra 的 5/15、8/1、8/15 圣母日照常收；其余仍在守的 10 条（用户 12-27 定）作“地方纪念”：排最后、不标等级、不挂读经、月历只在悬停里列出，页面注明书中的借用读经说法。主表里出自 Kashkul 的星期五（马里、塞尔吉乌斯、厄里亚与依舒雅布、奥金、哈南尼亚）收，注“据 Kashkul 抄本”。
  - 等级：主节（传统十个）/ 纪念；读经收在“礼仪读经”折叠区，书名用思高本简称。叙利亚语只写有把握的传统名称，同样待核对。
  - 测试 `features/dies/eastSyriac.test.ts`（10 项，含 1900–2199 每年厄里亚期第四主日、追思已亡星期五的不变式）。
- **版面（用户 12-27 定）**：加色丁礼与东叙利亚礼合成一个框（`config/dies.ts` 的 `syriac`），框标题行右侧二选一，默认加色丁礼；月历也只一个按钮（`MonthRite` 的 `syriac`，按钮上显示所选的礼），选中后下面一排二选一；两处同步，记在 localStorage `dies.syriacRite`（旧的 `dies.monthRite` = chaldean / eastSyriac 自动换成 syriac）。东叙利亚礼副标题只写“儒略历”。两种礼的说明文字收在“说明”折叠里（默认收起）；东叙利亚礼的礼仪读经直接显示。西哥特礼框不再写“哥特日课”副标题。
- 不做（用户定）：礼仪色、圣像。

## 待办

1. 圣人录译稿补译后重跑 `node scripts/dies/build-martyrology-first.mjs`（需要 Node 22.18+，直接 import `.ts`）。译稿现有 1 月与 7–12 月，`martyrology-first.json` 是否已含 1 月待确认。
3. 1962 月历：引擎已覆盖全部年份，要不要做待用户定。
4. 加色丁礼、东叙利亚传统：叙利亚语待核对。两行写法照各自原文（用户 12-27 定）：加色丁“殉道者与宣信者星期五”（2021 年历 Martyrs and confessors）、东叙利亚“宣信者星期五”（Maclean: The Confessors；叙利亚语 ܡܘܕܝܢܐ 也只是“宣信者”）；两行都写“十二宗徒主日（努萨尔德尔）”；“执事主保”只加色丁有（2026 年历原文有，Maclean 没有）。Khananya = 阿纳尼雅（思高本译名），改“‘狼群中的’圣阿纳尼雅”。12-27 逐条对原文复核后再改：贺三纳（思高本，原“和散那”是新教译法）、狄奥多罗（Diodorus，原误作狄奥多若，易与 Theodore 混）、纳尔赛（Narsai）、色尔爵（Sargis = Sergius，天主教通行译名）、欧仁（Awgin = Eugenius）、提市贝人厄里亚（思高本）、依硕雅布（Ishoʿyahb）、阿布迪硕（Audishu 是 ʿAbdishoʿ 的口语拼法）。12-27 用户已改：圣母斋起始、贞女祈求（原“童贞女祈求”，用户问有无更文雅的，暂用此）、“狼群中的”圣哈南尼亚、尤利达、居普良；乔治不改阔里吉思。
5. 叙利亚文字体（12-27 加）：网站自带 Noto Sans Syriac Eastern 子集 `public/fonts/syriac/`（SIL OFL，许可证同目录；源字体 `resources/fonts/`），`scripts/dies/build-syriac-font.py`（需 fontTools）生成子集与 `features/dies/syriacFontChars.json`；测试 `features/dies/syriacFont.test.ts` 在源码加了新叙利亚字母时失败，提示重跑脚本。

## 入口

| 文件 | 作用 |
| --- | --- |
| `pages/dies/index.md` | 页面壳，只放 `<DiesHall />` |
| `components/DiesHall.vue` | 全部界面与状态 |
| `config/dies.ts` | `diesRows`（每个礼一行）；`linksOf(row)` 从 `config/halls.ts` 取按钮（网址必须在 halls.ts 里有） |
| `features/dies/{cycle,date,newRite,oldRite}.ts` | 读经年、日期与月历格子、现行礼、1962 |
| `features/dies/chaldean.ts` | 加色丁礼（按规则推算，含全部自译名称） |
| `features/dies/dies.test.ts` | 测试 18 项 |
| `vite.config.ts` | `isClientOnlyRoute` 含 `/dies`（不做 SSG 预渲染） |

- 加一个礼：`config/dies.ts` 的 `diesRows` 加一行，再在 `DiesHall.vue` 的 `v-if="row.key === …"` 分支里加它的当日礼仪日。
- 坑：站点全局样式会把带 `lang` 的 `span`/`div` 隐藏，拉丁用 `<i lang="la">` 或 `<p lang="la">`；改样式后开发服务器常不热更新，先重启；无头 Chrome 截图用全新 `--user-data-dir`。
- 测试：`npx vitest run features/dies`。
