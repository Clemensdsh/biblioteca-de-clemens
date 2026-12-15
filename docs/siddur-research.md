# 每日犹太祈祷 / 读经组件：第一阶段调研

日期：2026-12-15。本文只做调研和方案比较，没有写功能代码，也没有改现有页面。

来源记号：
- 〔实测〕本次在本环境里直接请求接口得到的结果，请求日期 2026-12-15。
- 〔仓库〕本仓库 main 分支 280907cf 中的文件。
- 〔Sefaria 文档〕sefaria.org/llms.txt、developers.sefaria.org/llms.txt 及其中链接的 .md 页面（2026-12-15 下载）。
- 〔npm〕`npm view` 与在隔离目录里安装后运行的结果。
- 未核实：没有找到一手来源，或本环境无法访问来源。

本文不收录任何祷文或经文原文，只记录引用位置（Ref）和版本名。

---

## 1. 网站现状

### 1.1 构建与部署
- 框架：Valaxy 0.28.11 + valaxy-theme-yun 0.28.11（Vue 3 + Vite）。〔仓库 package.json〕
- 构建：`pnpm run build` = `valaxy build --ssg` 再跑三个 postbuild 脚本（noindex、去图片预加载、时辰礼仪数据）。〔仓库 package.json〕
- 部署：Cloudflare Pages 直接从 main 构建发布；GitHub Actions `gh-pages.yml` 只在 main/master/valaxy 分支上检查构建能否通过，不发布。〔仓库 .github/workflows/gh-pages.yml 注释〕Cloudflare 项目本身的设置（是否给其他分支做预览部署）在仓库里看不到：未核实。推送 siddur-daily 分支是否会触发 Cloudflare 预览构建，未核实。
- Node 22.16.0（`.node-version`，Cloudflare 与 CI 共用）。〔仓库〕
- 仓库另有 netlify.toml、vercel.json、Dockerfile、nginx.conf，是备用部署配置。〔仓库〕

### 1.2 目录约定
| 目录 | 放什么 | 例子 |
|---|---|---|
| `pages/<slug>/index.vue` | 页面入口，尽量薄 | `pages/martyrology/index.vue`（116 行） |
| `components/<功能>/` | Vue 组件 | `components/martyrology/MartyrologyCurrentRite.vue` |
| `composables/` | 页面状态逻辑 | `composables/useMartyrologyPage.ts` |
| `features/<功能>/` | 不依赖 Vue 的 TS 逻辑与 vitest 测试 | `features/martyrology/liturgicalCalendar.ts`、`rite.ts` |
| `public/data/<功能>/` | 构建前生成、提交进仓库的 JSON | `public/data/martyrology/bilingual/12.json` |
| `scripts/<功能>/` | 生成上述 JSON 的 Node 脚本 | `scripts/martyrology/build-bilingual.mjs` |
| `config/halls.ts` | 首页“分馆”按钮与分馆页的入口链接 | 圣人馆里的“每日圣人录”按钮 |

### 1.3 每日殉道录页面实际怎样取数据
需要更正一个前提：仓库里没有 `pages/martyrology.vue`，也没有 `public/data/martyrology/MM-DD.json`。实际情况是：〔仓库〕
- 页面是 `pages/martyrology/index.vue`，状态逻辑在 `composables/useMartyrologyPage.ts`。
- 新礼圣人录的中文正文来自 `pages/martyrologium-translation/index.md`，用 Vite 的 `?raw` 在构建时打包进 JS，再按日期解析。
- 移动节日表 `public/data/martyrology/movable-feasts.json` 在运行时用 `utils/loadJson.ts`（fetch，5 秒超时，校验 content-type）读取。
- 拉中对照数据在 `public/data/martyrology/bilingual/`，**按月分文件**（`01.json`…`12.json`，另有 `manifest.json`、`frame.json`、`luna.json`），月文件内部以 `"MM-DD"` 为键；由 `scripts/martyrology/build-bilingual.mjs` 等脚本生成后提交。读取代码在 `features/martyrology/bilingual.ts`，用在时辰礼仪页的 `MartyrologyRite.vue` 里。
- 礼仪日历（季节）在运行时**依次请求三个外部接口**（cpbjr catholic-readings-api、litcal、calapi），都失败时退回本地 Computus 算法，并在页面上显示数据来源。〔仓库 features/martyrology/liturgicalCalendar.ts 第 28 行起、pages/martyrology/index.vue〕

所以可以沿用的模式有两种，都已在站内使用：
1. 构建前用脚本生成静态 JSON，按月分文件、以 `MM-DD` 为键，运行时 `loadJson` 读取。
2. 运行时直接调用外部 API，失败时有本地退路，页面注明来源。

### 1.4 语言、样式和页面约定
- 站点语言 `zh-CN`，另声明 `en`；`timezone: 'UTC'`（为了 SSR 与浏览器日期一致）。〔仓库 site.config.ts〕
- 页面用 `useHead` 设 title、canonical、description，`htmlAttrs.lang`。〔仓库 pages/liturgia-horarum/index.vue〕
- 每个功能自带 scss（如 `features/martyrology/martyrology.scss`），通过 `<style src>` 引入；全局变量在 `styles/css-vars.scss`。〔仓库〕
- 站内现有页面没有希伯来文，也没有 `dir="rtl"` 的先例（对 .vue/.ts/.md 搜索 hebrew/sefaria/hebcal/siddur，只命中与本题无关的诗篇对齐测试）。希伯来字体如何回退，未核实。
- 新页面建议位置：`pages/siddur/index.vue`（或别的 slug，待你定），逻辑放 `features/siddur/`，生成脚本放 `scripts/siddur/`，数据放 `public/data/siddur/`；入口按钮加在 `config/halls.ts` 某个分馆的 `links` 里。放在哪个分馆是待定问题。
- 项目规则：`CLAUDE.md` 要求阶段完成后更新 `progress.md`。本阶段只新增本文件，没有改 `progress.md`（你说过只加这一个文件）。

### 1.5 不绑定框架的做法
站内 `features/` 已经是“纯 TS + vitest”，与 Vue 无关；Vue 只出现在 `pages/` 和 `components/`。新组件照此分层，日后换框架只需重写薄的一层展示组件。数据若是静态 JSON，换框架完全不受影响。

---

## 2. Sefaria 能力与限制（核实结果）

### 2.1 总体
- 基础地址 `https://www.sefaria.org`，大多数接口不需要密钥；只有 `POST /api/knn-search` 需要。可选的免费密钥放在 `x-api-key` 头里，密钥可以限制为只接受某个网站域名的浏览器请求。〔Sefaria 文档 get-calendars.md 内的 OpenAPI info.description〕
- 官方要求（llms.txt 原意转述）：不要抓取或大量请求；只取需要的引用；缓存不变的结果；请求之间间隔 1–2 秒，不要并行循环；需要超过几十次请求时改用 Sefaria-Export（GitHub 上的整库导出）。〔Sefaria 文档 sefaria.org/llms.txt〕
- 具体的频率上限数字：文档中没有给出；本次实测响应头里也没有 RateLimit 类字段。〔实测；Sefaria 文档〕具体限额：未核实。
- User-Agent：两份 llms.txt 与 calendars、texts v3 文档都没有要求设置 User-Agent。〔Sefaria 文档〕本次调研请求都带了描述性 User-Agent。是否“应该”带，官方无说法。
- CORS：`/api/calendars` 和 `/api/v3/texts` 实测都返回 `access-control-allow-origin: *`（请求带 `Origin: https://clemensdsh.xyz`）。前端可以直接调用。〔实测〕
- 服务在 Cloudflare 之后（`server: cloudflare`，`cf-cache-status: DYNAMIC`）。〔实测〕

### 2.2 Calendars：`GET /api/calendars`
参数〔Sefaria 文档 get-calendars.md〕：
- `year`、`month`、`day` 三个必须同时给，否则退回“今天”。
- `diaspora=1` 海外 / `diaspora=0` 以色列（文档说影响每周托拉段落）。
- `custom=ashkenazi|sephardi|edot%20hamizrach`：只影响哈夫塔拉（先知书选读）。
- `timezone`：IANA 时区名。

实测〔实测，2026-12-15〕：
- 指定日期有效。2027-06-19 海外返回 Nasso（民数记 4:21–7:89），以色列返回 Beha'alotcha（民数记 8:1–12:16），哈夫塔拉也随之不同。所以以色列与海外确实区分。
- 2026-12-15 返回 14 项：Parashat Hashavua（附 7 段 aliyot 与简介）、Haftarah、Daf Yomi、929、Daily Mishnah、Daily Rambam（1 章 / 3 章）、Daf a Week、Halakhah Yomit、Arukh HaShulchan Yomi、Tanakh Yomi、Chok LeYisrael（ref 为空）、Tanya Yomi、Yerushalmi Yomi。每项有英、希两种标题与 `ref`。
- 响应顶层只有 `date`、`timezone`、`calendar_items`，**没有希伯来日期字段**（只有 Tanya Yomi 的显示值里碰巧带“5 Tevet”）。请求里写了 `timezone=America/Toronto`，响应的 `timezone` 字段仍是 `UTC`；对结果有无影响，未核实。
- **没有“每日诗篇”项**（既没有每周七天的 Song of the Day，也没有按月诵完的诗篇轮读）。
- “Parashat Hashavua” 是**本周安息日**的段落，平日也返回它。安息日遇节日时会换成节日读经（2027-04-24 返回“Pesach Shabbat Chol haMoed”）；平日的特殊读经不给：2026-12-08（光明节第 4 天，星期二）只给 Miketz 与下一个安息日的哈夫塔拉；2026-12-20（提别月十日斋日）只给 Vayechi，没有斋日读经。
- 结论：Calendars 适合做“本周段落 + 哈夫塔拉 + 各种学习计划”，不能单独回答“今天会堂里读什么、念什么”。

### 2.3 Texts v3：`GET /api/v3/texts/{ref}`
〔Sefaria 文档 get-v3-texts.md；实测〕
- 同时取希伯来文和英文：重复 `version` 参数，`?version=hebrew&version=english`。`version=语言` 取该语言的主版本；`version=语言|versionTitle` 取指定版本。
- `return_format=text_only` 去掉脚注和 HTML；另有 `strip_only_footnotes`、`wrap_all_entities`、`default`。
- `fill_in_missing_segments=1`：所选版本缺段时用同语言其他版本补。
- 返回里 `versions[]` 是本次取到的版本，`available_versions[]` 是全部可用版本。**每个版本对象自带 `license` 字段**，另有 `versionTitle`、`versionSource`、`language`、`isPrimary`、`status`。版本列表也可用 `GET /api/texts/versions/{书名}`。
- 某语言没有时，返回 `warnings`（实测 Edot HaMizrach 的 Song of the Day 没有英文：warning_code 102，“Available languages are ['hebrew', 'portuguese']”）。

### 2.4 库里的 siddur
目录 `Liturgy/Siddur` 下有 8 部：Siddur Ashkenaz、Siddur Edot HaMizrach、Siddur Sefard、Rabbi Sacks on Siddur、Shabbat Siddur Sefard Linear、The Koren Shalem Siddur; Ashkenaz、Weekday Siddur Chabad、Weekday Siddur Sefard Linear。另有 Machzor、Selichot、Haggadah、单篇 piyut 等。〔实测 /api/index〕

结构〔实测 /api/v2/raw/index/…〕：
| 书 | 叶节点数 | 顶层 |
|---|---|---|
| Siddur Ashkenaz | 456 | Weekday / Shabbat / Festivals / Berachot / Kaddish |
| Siddur Sefard | 214 | 39 个顶层节，如 Weekday Shacharit、Rosh Chodesh、Chanukah、Fast Days、Torah Readings |
| Siddur Edot HaMizrach | 129 | 31 个顶层节，如 Weekday Shacharit、Rosh Hodesh、Hanukkah |

- 三部的树形结构各不相同，节名也不统一（Maariv/Arvit、Rosh Chodesh/Rosh Hodesh），所以每个 nusach 都要单独做映射。
- 叶节点是“段落”数组。**按日变化的插入段落是普通段落，前面紧跟一条礼规说明段**，没有机器可读的条件标记。实测 Ashkenaz「Weekday, Shacharit, Amidah, Temple Service」共 5 段：正文、一条“月朔与中间节日念以下”的说明、插入段（Ya'aleh Veyavo）、一条“忘念时怎样做”的说明、正文续。Song of the Day 叶节点 19 段，是“说明 + 每天一个标签 + 该天经文”依次排列。
- 结论：拼装每日祷文时，文字可以全部来自 API，但“哪一段在哪天念”必须由我们按段落编号手工建表。这张表是我们自己的规则数据，不是祷文。

### 2.5 许可证（逐个版本）
下表的“许可证”一律取自 Sefaria 返回的该版本 `license` 字段〔实测〕；Sefaria 是否确实取得出版方授权，我们无法独立核实。

**拟用版本**
| 用途 | 文本 / 版本（versionTitle） | 语言 | license 字段 | 备注 |
|---|---|---|---|---|
| 经文（希伯来） | Tanakh 主版本：Miqra according to the Masorah | he | CC-BY-SA | 来源 he.wikisource；再分发须署名并同许可证共享 |
| 经文（希伯来，备选） | Tanach with Ta'amei Hamikra / Tanach with Nikkud / Tanach with Text Only | he | Public Domain | |
| 经文（英，主版本） | THE JPS TANAKH: Gender-Sensitive Edition | en | CC-BY-NC | 非商业 |
| 经文（英，备选） | The Holy Scriptures: A New Translation (JPS 1917) | en | Public Domain | |
| 经文（英，备选） | Tanakh: The Holy Scriptures, published by JPS | en | CC-BY-NC | |
| 经文（英，备选，仅托拉） | Modernized Tanakh - Based on JPS 1917, Edited by Adam Cohn | en | CC-BY | 只在 Genesis 的版本表里看到，Psalms 表里没有 |
| 经文（英，备选，仅托拉） | Metsudah Chumash, Metsudah Publications, 2009 | en | CC-BY | |
| 经文（英，不可用） | The Five Books of Moses, by Everett Fox | en | Copyright: Schocken | 有版权 |
| 经文（英，不可用） | The Kehot Chumash | en | Copyright: Chabad House Publications | 有版权 |
| Ashkenaz 祷文（希伯来，主版本） | The Metsudah siddur, 1981 | he | CC-BY | |
| Ashkenaz 祷文（英，主版本） | Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 | en | CC-BY | |
| Ashkenaz 祷文（希伯来，备选） | Daat Siddur Ashkenaz | he | Public Domain | 覆盖范围未核实 |
| Ashkenaz 祷文（希伯来，备选） | Torat Emet 357 | he | CC-BY-NC | |
| Ashkenaz 祷文（英，备选） | The Standard Prayer Book, tr. by Simeon Singer, [1915] | en | Public Domain | 覆盖范围未核实 |
| Sefard 祷文（希伯来 / 英，主版本） | The Metsudah siddur, 1981 / Translation based on the Metsudah linear siddur… | he / en | CC-BY / CC-BY | |
| Edot HaMizrach 祷文（希伯来，主版本） | Shaliehsaboo Edition | he | CC0 | |
| Edot HaMizrach 祷文（英） | Sefaria Community Translation | en | CC0 | 实测 Song of the Day 一节没有英文；整体覆盖未核实 |
| Koren 西杜尔 | Hebrew / English Edition; Koren Publishers Jerusalem, 2017 | he / en | CC-BY-NC | 非商业 |
| 链接数据（注释、引文关系） | Sefaria links dataset | — | CC-BY | 〔Sefaria 文档 usage-of-our-name-and-logo.md〕 |

**同一部书里还有许可证为 `unknown` 的版本**（例如 Siddur Ashkenaz 下的 Siddur Sim Shalom、Ha-Siddur Ha-Shalem (1949)、Wikipedia、多种语种的片段译本）。官方说明：许可证为 unknown 的，开发者应按 CC-BY-NC 处理，除非另有说明。〔Sefaria 文档 usage-of-our-name-and-logo.md〕这些版本不建议使用。

**署名与再分发**
- llms.txt：古典文本为公有领域，Sefaria 译文为 CC-BY-SA，部分现代译本为 CC-BY-NC；引用时写明出处、所用版本，并注“via Sefaria.org”。〔Sefaria 文档 llms.txt〕
- 每个版本许可证不同，同一文本的不同语言也算不同版本。〔Sefaria 文档 usage-of-our-name-and-logo.md〕
- Sefaria 的名称与标志是商标，不能用；官方提供“Powered by Sefaria”徽章供第三方使用。〔同上〕
- 缓存与再分发：CC 许可本身允许在满足署名（及 SA / NC 条件）时复制和再分发，所以把文本存成静态 JSON 提交到公开仓库，在许可上是可行的：CC-BY-SA 的文件要标明同许可证，CC-BY-NC 的只能非商业使用。网站目前没有广告（`components/YunAdBoard.vue` 注释写明不显示广告）〔仓库〕，据此推断属非商业使用；是否算非商业由你判断。
- Sefaria 网站的完整《Terms of Use》：页面正文嵌在一个 Google Docs 发布页里，本环境网络不允许访问 docs.google.com，**未读到，其中关于 API、缓存、自动访问的条款未核实**。
- 软件许可：llms.txt 与 OpenAPI 写的是 GNU AGPLv3，“Copyright and Data Use”页写的是 GPL-3.0，两处不一致。〔Sefaria 文档〕我们只调用 API，不使用其代码，这一点对本项目没有影响。

### 2.6 什么时候联系 developers@sefaria.org
- llms.txt 写明：对“恰当使用”有疑问时发邮件到 developers@sefaria.org；OpenAPI 的 contact 也是这个地址；开发者门户另有 contact-us 页面。〔Sefaria 文档〕
- 对本项目适用的情形：（1）某个拟用版本的许可证与其来源不符或写着 unknown、又确实想用；（2）打算在构建时批量拉取超过“几十次请求”的量、又不想用 Export；（3）想确认缓存后长期放在公开仓库是否合乎《Terms of Use》（因为本次没读到条款）。本阶段没有联系任何人。

---

## 3. 礼仪规则

### 3.1 Calendars 给了什么、没给什么
给：本周段落（含 aliyot）、哈夫塔拉（可按 custom 选）、以色列/海外区分、多种学习计划。〔实测〕

没给（需要别的来源或我们自己写规则）：
| 每日变化 | Calendars | 可用的开源实现 |
|---|---|---|
| 希伯来日期 | 无 | @hebcal/core `HDate` |
| 节日、月朔、斋日、光明节、普珥节 | 无 | @hebcal/core `getHolidaysOnDate` |
| 平日特殊读经（周一/四、月朔、斋日、节日、光明节） | 无 | @hebcal/leyning `getLeyningOnDate`、`getWeekdayReading` |
| Hallel（全 / 半 / 不念） | 无 | @hebcal/core `hallel(hdate, il)`：返回 0/1/2 |
| Tachanun（晨祷 / 午祷是否念） | 无 | @hebcal/core `tachanun(hdate, il)` |
| 数俄梅珥 | 无 | @hebcal/core `OmerEvent` |
| 按月诵完的诗篇轮读 | 无 | @hebcal/learning 的 `psalms` 计划 |
| 每周七天的 Song of the Day | 无 | 无现成函数；按星期几从 siddur 叶节点里选段，规则自写 |
| 立祷文里的季节插入（降雨 / 露水的句子等）、Ya'aleh Veyavo、Al HaNissim、Aneinu、Avinu Malkeinu 等 | 无 | 在 @hebcal/core 6.17.1 的类型声明里没找到对应函数（搜索 umatar、mashiv、yaaleh、al hanissim、aneinu、avinu 均无结果）；需要自写，可借用 hebcal 的节日判定 |

实测 hebcal 结果与 Sefaria 一致的例子〔npm 实测〕：2026-12-15 = 5 Tevet 5787，Hallel 0、Tachanun 念；2026-12-08 光明节第 4 天，Hallel 2（全），读民数记 7:30–41；2026-12-20 提别月十日斋日，读出埃及记 32:11–14、34:1–10；2027-06-19 海外 Nasso、以色列 Beha'alotcha（与 Sefaria 相同）；2026-12-15 的按月诗篇轮读为 Psalms 29–34。

### 3.2 可复用的开源库
| 包 | 版本 | 许可证 | 最近更新 | 用途 |
|---|---|---|---|---|
| @hebcal/core | 6.17.1 | GPL-2.0-or-later | 2026-12-02 | 希伯来历、节日、Hallel、Tachanun、俄梅珥、本周段落 |
| @hebcal/hdate | 0.23.1 | GPL-2.0-or-later | 2026-10-08 | core 的日期底层 |
| @hebcal/leyning | 10.1.1 | BSD-2-Clause | 2026-11-29 | 每天的托拉 / 先知书读经（依赖 core） |
| @hebcal/learning | 6.13.2 | BSD-2-Clause | 2026-11-15 | 学习计划，含诗篇轮读（依赖 core） |
| @hebcal/rest-api | 7.3.4 | BSD-2-Clause | 2026-11-29 | 事件转 JSON 的辅助 |
| kosher-zmanim | 0.9.0 | LGPL-3.0 | 2025-03-23 | 日出日落等祈祷时间（本项目暂不需要） |
〔npm〕三个 hebcal 包都在 2026 年 10–12 月有更新，属于在维护。core 的压缩 bundle 约 168 KB（未 gzip）。〔npm 实测〕

许可要点：@hebcal/core 是 GPL-2.0-or-later。若把它打进前端 JS 发给浏览器，就是在分发 GPL 程序，整站 JS 的许可要能与 GPL 共存（仓库目前没有 LICENSE 文件，也没有 package.json 的 license 字段〔仓库〕）。**只在构建时用 Node 脚本调用 hebcal 生成 JSON，网页不含 hebcal 代码**，就不涉及向访客分发 GPL 程序。这是我的理解，不是法律意见。leyning 和 learning 本身是 BSD-2，但都依赖 core，同样受此影响。

### 3.3 nusach 与以色列 / 海外，第一版做到什么程度
- 以色列 / 海外：两边的接口都只是一个开关（Sefaria `diaspora`、hebcal `il`），成本低。你在汉密尔顿，之后回上海，两地都属“海外”。建议第一版默认海外，是否提供切换由你定。
- nusach：只影响祷文拼装（方案 B），不影响读经卡片（方案 A；哈夫塔拉的 custom 差别 Sefaria 已处理）。三部 siddur 结构各不相同（第 2.4 节），每多一个 nusach，映射表就要从头再做一遍。第一版建议只做一个；做哪一个由你定。Edot HaMizrach 的英文覆盖不全（第 2.5 节）。

---

## 4. 方案

### 方案 A：今日读经卡片
**范围**：希伯来日期；今日节日 / 月朔 / 斋日名称；本周段落（安息日）或今日特殊读经（平日有读经的日子）；哈夫塔拉；当日诗篇（Song of the Day 或按月诗篇轮读，二选一，待你定）；希伯来文与英文对照；每段注明版本名、许可证、“via Sefaria.org”。

**数据流（建议）**：构建前本地跑 Node 脚本：hebcal 算出每天的日期、节日和读经 Ref → 按 Ref 去重后向 Sefaria v3 取文本（间隔 1.5 秒）→ 写成 `public/data/siddur/YYYY/MM.json`（按月分文件、`MM-DD` 为键，与圣人录相同）→ 提交。页面运行时只读本站 JSON。
- 取文本的请求量：一年约 54 个段落、对应的哈夫塔拉、几十个节日读经、诗篇（Song of the Day 只有 1 个叶节点；按月轮读共 150 篇），总数估计在一两百次。这超过了 llms.txt 说的“几十次”，所以要么慢速分批、要么改用 Sefaria-Export（Export 的存储在 storage.googleapis.com，本环境能否访问未核实），要么先问 developers@sefaria.org。
- 另一种数据流：前端实时调用 Sefaria（CORS 已开）。优点是不用生成数据；缺点是每位访客每天都打 Sefaria、离线不可用、要处理失败退路，且前端若要算平日特殊读经就得打包 GPL 的 hebcal。

**优点**：规则几乎全由 hebcal 提供；文本全部来自 API；与现有圣人录的数据模式一致；静态 JSON 与框架无关。
**缺点**：不是“祈祷”，只是读经；每年要重新生成一次数据（或一次生成多年）。
**许可风险**：低。只用 Tanakh 版本：希伯来 Miqra（CC-BY-SA）或公有领域本；英文用 JPS 1917（公有领域）可避开 NC。若用主版本 JPS Gender-Sensitive（CC-BY-NC），只能非商业使用。
**我们自己要写的规则（4 项）**：
1. 每天显示哪一项：平日有特殊读经时显示特殊读经，否则显示本周段落（标明“本周安息日”）。
2. 当日诗篇：若用 Song of the Day，按星期几从 siddur 叶节点里选段（需建一张 7 天 × 段落编号的表，安息日另一段）；若用按月轮读，直接用 hebcal。
3. 日期切换：犹太日从日落开始；卡片按公历日期还是按日落切换。
4. 以色列 / 海外开关。

**具体工作项（9 项）**：生成脚本 1 个；数据目录与 manifest 1 套；`features/siddur/` 读取与选择逻辑 1 个；vitest 测试 1 组（覆盖至少 5 类日子：普通平日、安息日、月朔、斋日、节日）；页面 1 个；展示组件 1 个（含 rtl 与字体）；署名 / 许可说明块 1 个；分馆入口 1 处；`progress.md` 更新 1 次。
**与现有网站和换框架的兼容**：好。数据是静态 JSON，逻辑在 `features/`，只有页面和 1 个组件依赖 Vue。

### 方案 B：完整的每日祷文拼装
**范围**：按日期（和你选的 nusach）拼出晨祷 / 午祷 / 晚祷的完整文本，自动加入或省去当日变化的段落。
**数据流**：构建时把所选 siddur 的相关叶节点全部取回存成 JSON（Ashkenaz 平日三祷共 174 个叶节点：晨祷 106、午祷 30、晚祷 38；整部 456 个），再加一张“段落编号 → 条件”的规则表；运行时（或构建时）按日期求值拼装。前端实时调用不现实：一次拼装就要请求上百个叶节点。
**优点**：真正的“每日 siddur”。
**缺点**：工作量大；规则表要人工逐段核对；每加一个 nusach 要重做；版本更新后段落编号可能变，要有校验。
**许可风险**：中。Metsudah 两种（CC-BY）、Shaliehsaboo（CC0）都可用；要避开同书里的 unknown 与 CC-BY-NC 版本；需要逐叶节点确认 `fill_in_missing_segments` 没有混进别的版本。
**我们自己要写的规则（至少 14 项，仅指一个 nusach 的平日三祷）**：Tachanun 有无（hebcal 可给）、Hallel 全 / 半 / 无（hebcal 可给）、Ya'aleh Veyavo、Al HaNissim（光明节、普珥节）、Aneinu（斋日）、降雨与露水的季节句（两处，以色列与海外起始日不同）、十日悔罪期间的插句、Avinu Malkeinu、Song of the Day、月朔的 Barchi Nafshi 与附加祷（Musaf）、周一 / 四及特殊日子的托拉诵读（leyning 可给 Ref）、数俄梅珥（hebcal 可给）、以禄月起的 LeDavid、哀悼与公众祈祷才念的段落（如 Kaddish）怎样标示。另需：对每一个用到的叶节点，标出哪几段是礼规说明、哪几段是条件插入（Ashkenaz 平日三祷 174 个叶节点，逐个核对）。
**与现有网站和换框架的兼容**：逻辑可以照样放在 `features/`，但规则表和数据量都大，展示组件也复杂（折叠、说明、条件段提示）。

### 方案 C：先 A，再逐步扩到 B
**范围**：第一步做方案 A；第二步只加一个小的祷文片段（例如今日该念的 Song of the Day 全文、Hallel 提示、Tachanun 提示）；第三步视情况选一个 nusach、一个时辰（例如平日晨祷）做拼装。
**数据流**：与 A 相同的构建时生成 JSON；扩展时在同一套 `features/siddur/` 里加规则表和数据文件。
**优点**：第一步就能上线；每一步都可停；A 的日历与数据管线在 B 里直接复用。
**缺点**：如果最终一定要完整拼装，总工作量与 B 相同，只是分批。
**许可风险**：第一步同 A（低），后续同 B（中）。
**需要自己写的规则**：第一步 4 项（同 A），第二步再加 3 项（Song of the Day 选段、Hallel 提示、Tachanun 提示；后两项由 hebcal 直接给结果），第三步同 B。

---

## 5. 推荐

推荐方案 C，第一步只做方案 A，数据在构建前本地生成为静态 JSON。

理由：
1. 方案 A 的规则几乎全部可以交给在维护的 hebcal，自己写的只有 4 项；方案 B 至少 14 项规则，外加对上百个叶节点逐段建表。
2. Sefaria 的 siddur 用说明段落来标示条件插入，没有机器可读的条件标记（第 2.4 节）。方案 B 的规则表只能人工做，这正是最容易出错、也最难验证的部分，适合在 A 稳定之后再决定要不要做。
3. 构建时生成 JSON 与站内圣人录的做法一致，网页不依赖 Sefaria 是否在线，不向访客分发 GPL 的 hebcal，换框架也不受影响。
4. 许可最简单：只用 Tanakh 的 CC-BY-SA / 公有领域版本，英文用 JPS 1917 就可以完全避开 NC。

---

## 6. 需要你决定的问题

1. 选哪个方案（A / B / C）。
2. 数据流：构建前生成静态 JSON（推荐），还是前端实时调用 Sefaria。
3. “当日诗篇”指哪一种：每周七天的 Song of the Day，还是按月诵完的诗篇轮读，还是两者都要。
4. 英文版本：JPS 1917（公有领域），还是 Sefaria 主版本 JPS Gender-Sensitive（CC-BY-NC）。希伯来文：Miqra according to the Masorah（CC-BY-SA，带重音、注音），还是公有领域的 Tanach with Nikkud 等。
5. 是否需要中文：Sefaria 的诗篇和创世记版本表里没有中文版本〔实测〕；要中文就得另找来源，并另查许可证。
6. 默认海外，是否提供以色列切换。
7. 若进入方案 B：做哪一个 nusach、哪几个时辰。
8. 卡片按公历日期切换，还是按日落切换。
9. 新页面的网址和放在哪个分馆。
10. 一年生成一次数据，还是一次生成多年。
11. 构建时取文本约一两百次请求：慢速分批（每次间隔 1.5 秒）、改用 Sefaria-Export，还是先写信问 developers@sefaria.org。
12. Sefaria 完整《Terms of Use》本环境读不到（嵌在 docs.google.com）。要不要放行 docs.google.com 让我补读，还是由你自己看一下。
