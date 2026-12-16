# 每日 siddur 第二阶段计划（Ashkenaz，海外）

写于 2026-12-15，分支 `siddur-daily`。本文件只是计划，**没有写任何功能代码**。

**2026-12-15 晚更新**：你已回答 D1–D20，记在第 7 节；按 D3 查了 Sefaria-Export，按 D4 向 Sefaria 发了 3 次请求，结果在第 8 节；由此新出的问题 D21–D24 在第 9 节。下面第 3 节的规则表已按这些结果改过。

下文所有数字都来自已存的数据，用到的数据如下：

- Sefaria「Siddur Ashkenaz」索引：今天上午调研时取回，副本在项目共享文件夹 `siddur/sa_index.json`，137,802 字节。
- 本地 `node_modules/@hebcal/*`：读了类型声明，并在本地运行过。
- 已有缓存：`scripts/siddur/.cache`。

来源记号：

- 〔实测〕：今天上午调研时 Sefaria 实际返回的内容。
- 〔本地核对〕：读过本地 hebcal 的类型声明，或今天在本地运行得到的结果，括号里写日期和结果。
- 〔待确认〕：还没有可查的来源。**这类规则一律不实现**。凭记忆想到的出处会写明“凭记忆，未核实”，不算来源。
- 〔需你决定〕：不是礼仪规则问题，而是收不收、怎样显示。

## 1. 范围

- **只做 Ashkenaz、海外。** 以色列版本以后再说。hebcal 的调用一律传 `il=false`，即海外。
- **祷文来源只用一部书**：Sefaria「Siddur Ashkenaz」，全书 456 个叶节点〔实测〕。
- **版本与许可证**：
  - 希伯来文：The Metsudah siddur, 1981。
  - 英文：Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981。
  - 两者的 `license` 字段都是 CC-BY〔实测〕。是否换版本见第 6 节 D1。
- **全书 456 个叶节点的分布**〔实测，索引〕：

  | 部分 | 叶节点 | 细分 |
  |---|---|---|
  | Weekday | 174 | Shacharit 106、Minchah 30、Maariv 38 |
  | Shabbat | 208 | — |
  | Festivals | 59 | — |
  | Berachot | 9 | — |
  | Kaddish | 6 | — |

- **计划覆盖 441 个叶节点**，即 Weekday、Shabbat、Festivals 三部分。Berachot 9 个和独立的 Kaddish 6 个不在计划内（平日各祷自带 Kaddish 叶节点），是否收入见 D16。
- **这部书的索引里没有以下内容**〔实测，索引〕，本计划不做，见 D14：
  - 罗什哈沙纳、赎罪日的节日祷文书（machzor）；
  - 圣殿被毁日的哀歌（kinot）；
  - Yizkor；
  - 读经卷前后的祝福。

## 2. 数据结构

### 2.1 祷文小节：只存一份

- **文件按祷告分开**，例如：
  - `public/data/siddur/text/weekday-shacharit.json`
  - `public/data/siddur/text/weekday-minchah.json`
- **小节 ID** = 部分代码 + 叶节点在索引里的顺序号，例如：
  - `wsh.062`：平日晨祷第 62 个叶节点，即 Temple Service；
  - `wmi.001`：平日午祷 Ashrei。
- **段落写法**：段落用冒号加从 0 起的序号，例如 `wsh.062:2`。原因是 Sefaria 的条件插入是叶节点里的普通段落，没有机器可读标记〔实测〕。
- **每个小节存一次**：
  - Sefaria 的 ref；
  - 希伯来文与英文的段落数组；
  - 每段的类别：正文 / 礼规说明 / 条件插入，类别由人工建表；
  - 取回日期，以及版本名和许可证。
- **校验**：每份文本文件记下所用索引的哈希。Sefaria 改了索引时，构建要报错，不能静默错位。

### 2.2 每日文件：只记 ID 和参数

- **按月分文件**，与现有读经数据和殉道录一致，例如 `public/data/siddur/daily/2027/01.json`。
- **每天记录两样东西：**
  1. 参数：由 hebcal 算出，例如 `tachanun`、`hallel`、`roshChodesh`、`omer`。
  2. 三次祷告各自用到的小节 ID：写成连续区间，被省略的段落另列。
- **示例**（只示结构，ID 是举例，不代表规则已定）：

```json
{
  "2027-01-04": {
    "params": { "tachanun": true, "hallel": 0, "monThuReading": true },
    "shacharit": ["wsh.001-wsh.085", "wsh.090-wsh.097"],
    "omitParagraphs": ["wsh.049:1-2"],
    "blocked": []
  }
}
```

- **`blocked` 字段**：列出当天碰到的、还标着〔待确认〕的规则。只要它不空，页面就不拼祷文，只说明这一天有尚未支持的变化。

### 2.3 预计体积

**唯一实测的 Metsudah 数据点**〔实测〕：

- Song of the Day 叶节点的英文 7,815 字节，19 段，内含 7 篇诗篇。
- 没量到 Metsudah 的希伯来文。
- 现有数据里，诗篇的希伯来文（含经文吟诵符）与英文的字节比是 1.59，取自 7 段诗篇：13,050 / 8,223。
- Metsudah 的希伯来文只有元音符，比例暂按 1.3–1.6 估。

**计算方法**：

- 每个叶节点英文平均按 0.6–2.0 KB 估。Song of the Day 是最长的一类；单条 Amidah 祝福短得多。
- 每个叶节点加上希伯来文和 JSON 外壳，约 1.5–5.3 KB。

| 内容 | 叶节点 | 估计体积 |
|---|---|---|
| 平日三祷 | 174 | 0.26–0.92 MB |
| 安息日 | 208 | 0.31–1.10 MB |
| 节日部分 | 59 | 0.09–0.31 MB |
| **计划内合计** | 441 | **0.66–2.34 MB**（全站只存一份） |
| 每日文件 | 每天 0.3–0.9 KB | 400 天合计 0.12–0.36 MB，每月文件 9–27 KB |

- 对照：若每天各存一份全文，400 天会是数百 MB。
- **2026-12-15 实测**〔实测，Export 文件〕：平日三祷两种语言的非空段落合计约 860 KB（英文 464 KB、希伯来文 396 KB，含脚注和 HTML 标记），在上表估计的上端。安息日和节日在 Metsudah 里大多没有文字，估计暂时无法核对（第 8.1 节）。

## 3. 分阶段顺序

**门槛规则**：每个阶段只给它覆盖到的日子拼祷文。凡当天碰到后面阶段才处理的变化，或碰到〔待确认〕规则，页面只说明“这一天有尚未支持的变化”，并列出是哪几条。

### 3.1 各阶段数字汇总

| 阶段 | 内容 | 新增叶节点 | 新增规则 | 其中来源已核实 | 待确认 | 由你决定（均已定） | Metsudah 文本（Export 里两种语言都有文字的叶节点） |
|---|---|---|---|---|---|---|---|
| 1 | 普通平日 Shacharit | 106 | 16 | 6 | 7 | 3 | 104 / 106 |
| 2 | 平日 Minchah | 30 | 2 | 1 | 1 | 0 | 29 / 30 |
| 3 | 平日 Maariv | 38 | 7 | 0 | 5 | 2 | 37 / 38 |
| 4 | 安息日 | 208 | 12 | 2 | 6 | 4 | 英 47、希 50 / 208 |
| 5 | 月朔 | 17 | 7 | 2 | 5 | 0 | 0 / 17 |
| 6 | 全 Hallel 与光明节 | 3 | 6 | 2 | 4 | 0 | 0 / 3 |
| 7 | 斋日 | 6 | 8 | 2 | 5 | 1 | 0 / 6 |
| 8 | 节日、中间节日、普珥节 | 33 | 11 | 3 | 6 | 2 | 0 / 33 |
| 9 | 十日悔罪期与以禄月 | 0 | 4 | 1 | 2 | 1 | — |
| **合计** | | **441** | **73** | **19** | **41** | **13** | |

阶段一至三的文本按 D3 从 Sefaria-Export 取，不再需要向 Sefaria API 发请求（第 8 节）。阶段四至八在 Metsudah 里大多没有文字，用什么文本见 D21。

**读经经文无需新请求**〔本地核对〕。今天离线跑过 2026-12-01 至 2028-01-31 的 `getLeyningOnDate`：

- 平日周一、周四的诵读共 150 个经文范围，节日、斋日等特殊诵读共 55 个；
- 全部落在 `scripts/siddur/.cache` 已有的 231 个经文范围之内，可以从已缓存的整段经文里截取。

**降雨、露水两句**（S1-10、S1-11）已在叶节点自带的礼规说明里找到来源（第 8.2 节）。只剩 S1-16 一处：2027 年 12 月 4 日还是 5 日晚起改说 v'ten tal umatar，没有来源前那三次祷告在该句显示占位提示。

### 3.2 阶段一：普通平日 Shacharit（106 个叶节点，16 条规则）

| 编号 | 规则 | 来源 / 状态 |
|---|---|---|
| S1-01 | 适用日：星期日至星期五，当天没有月朔、斋日、中间节日、节日、光明节、普珥节，也不在提斯利月 1–10 日 | 判定用 hebcal flags：ROSH_CHODESH 128、MINOR_FAST 256、MAJOR_FAST 16384、CHOL_HAMOED 2097152、CHANUKAH_CANDLES 64〔本地核对，d.ts〕。“排除哪些日子”是本计划的设计，不是礼仪规则 |
| S1-02 | 念不念 Tachanun | `tachanun(hd, false).shacharit`〔本地核对：2026-12-17 为 true；2027-01-09 月朔为 false〕 |
| S1-03 | 周一、周四加念「For Monday and Thursday」叶节点 | 星期几取自叶节点标题〔实测〕；是否须与 S1-02 同时成立〔待确认，要读该叶节点的礼规段〕 |
| S1-04 | Vidui and 13 Middot 随 Tachanun 进退 | 〔待确认〕 |
| S1-05 | 周一、周四诵读托拉及经文范围；Torah Reading 下 14 个叶节点在这两天出现 | `getLeyningOnDate`〔本地核对：2026-12-17 返回 Vayigash，Genesis 44:18-30〕 |
| S1-06 | El Erech Appayim 只在周一、周四且念 Tachanun 时念 | 〔待确认〕 |
| S1-07 | 不念 Tachanun 的日子省略 Lamenatze'ach | 〔待确认〕 |
| S1-08 | Song of the Day 按星期几取叶节点里对应的一段 | 叶节点内每天一个标签段〔实测〕 |
| S1-09 | LeDavid（诗篇 27）念诵的季节 | 〔待确认〕 |
| S1-10 | Divine Might 里降雨句与露水句的季节 | **已有来源**：该叶节点第 1、3 段的礼规说明（英文）：“From the Musaf of the first day of Pesach until the Musaf of Shemini Atzeres one should say”（露水句），反之为降雨句〔实测：Export 与 API 两处文本一致〕。日期由 hebcal 算出逾越节第一天与圣会节。hebcal 本身没有此函数〔本地核对〕 |
| S1-11 | Prosperity 里 v'ten tal umatar 在海外的起止日 | **已有来源**：该叶节点第 1、3 段礼规说明：从逾越节第一天到 12 月 4 日晚祷说“blessing”，从 12 月 4 日晚祷到逾越节第一天说“dew and rain for a blessing”〔实测〕。只有 S1-16 那一处待确认 |
| S1-16 | 同一说明里“or, on a civil leap year, December 5”的理解 | 〔待确认〕。按字面（当年是公历闰年）还是按“次年 2 月有 29 天”，两种读法在 2027 年结果不同：前者 12 月 4 日晚起，后者 12 月 5 日晚起。数据范围内只影响 2027-12-04 晚祷、12-05 晨祷与午祷三次（2026 年两种读法都是 12 月 4 日）。没有来源前，这三次在该句显示占位提示 |
| S1-12 | Concluding Prayers 下「Korbanot (Israel)」4 个叶节点在海外是否省略 | 已定 D5：海外页面省略 |
| S1-13 | 段落分类表：106 个叶节点逐段标出正文 / 礼规说明 / 条件插入 | 〔待确认〕。文本已从 Export 取到，阶段一开始时逐段标注 |
| S1-14 | 需要十人会众才念的段落（Kaddish、Barchu、Kedushah、Birkat Kohanim、读经）怎样显示 | 已定 D6：照常显示，默认收起，注“通常需十人会众” |
| S1-15 | 个人场合才念的段落（Birkat Hagomel、Prayers for Welfare of the People）怎样显示 | 已定 D7：第一版隐藏 |

### 3.3 阶段二：平日 Minchah（30 个叶节点，2 条新规则）

沿用 S1-01、S1-04、S1-10、S1-11、S1-14。

| 编号 | 规则 | 来源 / 状态 |
|---|---|---|
| S2-01 | 午祷念不念 Tachanun | `tachanun(hd, false).mincha`〔本地核对：2026-12-18 星期五为 false；2027-03-22 以斯帖斋日兼普珥节前夕为 false〕 |
| S2-02 | 段落分类表，30 个叶节点 | 〔待确认〕 |

### 3.4 阶段三：平日 Maariv（38 个叶节点，7 条新规则）

| 编号 | 规则 | 来源 / 状态 |
|---|---|---|
| S3-01 | 页面上日期 X 的晚祷属于哪个希伯来日期（希伯来日从傍晚开始） | 已定 D8：放在当天公历日期的页面，标“今晚”，规则按当晚开始的希伯来日求值 |
| S3-02 | 安息日结束后的附加段（2 个叶节点）在星期六晚上念；下一周有节日时是否省略 | 星期六晚上取自叶节点标题〔实测〕；是否省略〔待确认〕 |
| S3-03 | 星期六晚上 Knowledge 祝福里的 Atah Chonantanu | 〔待确认〕，属段落级 |
| S3-04 | 数俄梅珥：当晚是第几天；叶节点里怎样只取当天那一段 | 天数用 hebcal 的 omer（`omer.d.ts` 存在，flag OMER_COUNT 4096）〔本地核对，d.ts〕；取段方法〔待确认〕 |
| S3-05 | Birkat HaLevana（祝月）出现的时段与条件 | hebcal 有 `KiddushLevanaEvent.d.ts`〔本地核对，文件存在，未运行〕；具体条件〔待确认〕 |
| S3-06 | 睡前 Shema（Keri'at Shema al Hamita）放不放进每日页 | 已定 D9：第一版不做，列入待办 |
| S3-07 | 段落分类表，38 个叶节点 | 〔待确认〕 |

### 3.5 阶段四：安息日（208 个叶节点，12 条新规则）

208 个叶节点的分布：

| 部分 | 叶节点 |
|---|---|
| Kabbalat Shabbat | 14 |
| Maariv | 25 |
| Shabbat Evening | 12 |
| Shacharit | 91 |
| Musaf | 24 |
| Daytime Meal | 7 |
| Minchah | 31 |
| Third Meal | 3 |
| Havdalah | 1 |

| 编号 | 规则 | 来源 / 状态 |
|---|---|---|
| S4-01 | 星期五晚上的 Kabbalat Shabbat 与安息日晚祷放在哪一天的页面 | 已定 D8：星期五的页面，标“今晚” |
| S4-02 | 本周段落与哈夫塔拉 | 已有读经数据，用 `getLeyningOnDate`〔本地核对：2027-01-02 返回 Shemot，Exodus 1:1-6:1，哈夫塔拉 Isaiah 27:6-28:13, 29:22-23〕 |
| S4-03 | 祝福新月的安息日念 Birkat HaChodesh | 有 flag SHABBAT_MEVARCHIM 32768 和 `MevarchimChodeshEvent.d.ts`〔本地核对，d.ts〕。但 2027-01-02 用默认选项调 `getHolidaysOnDate` 没给出该事件〔本地核对〕，要试选项。〔待确认〕 |
| S4-04 | 哪些安息日省略 Av HaRachamim | 〔待确认〕 |
| S4-05 | 安息日午祷的 Tzidkatcha 何时省略 | 〔待确认〕。hebcal 对 2027-01-02 安息日给出 `mincha: true`〔本地核对〕，这个值的含义还没查 |
| S4-06 | 收不收 Yekum Purkan、Prayer of the State of Israel、Prayer for Israeli Soldiers、Prayer for Those Being Held in Captivity | 已定 D10：第一版不做，列入待办 |
| S4-07 | 安息日前夕逢节日或中间节日时，Kabbalat Shabbat 的省略 | 〔待确认〕。在阶段八之前，这些日子由门槛规则挡住 |
| S4-08 | 星期五晚餐、白天餐、第三餐，共 22 个叶节点，收不收 | 已定 D11：第一版不做，列入待办 |
| S4-09 | Havdalah（1 个叶节点）在星期六晚上 | 〔待确认〕，叶节点标题不写时间；逢节日时另有变化 |
| S4-10 | 各种 Mi Sheberach（为上台读经者、病人、生子、成年礼）怎样显示 | 已定 D7：第一版隐藏 |
| S4-11 | 特殊安息日的补读与哈夫塔拉 | flag SPECIAL_SHABBAT 512〔本地核对，d.ts〕；经文由 `getLeyningOnDate` 给出，读经卡片已在用 |
| S4-12 | 段落分类表，208 个叶节点 | 〔待确认〕 |

### 3.6 阶段五：月朔（17 个叶节点，7 条新规则）

17 个叶节点包括 Hallel 8 个和月朔 Musaf Amidah 9 个。

| 编号 | 规则 | 来源 / 状态 |
|---|---|---|
| S5-01 | 月朔判定 | flag ROSH_CHODESH 128〔本地核对：2027-01-09 返回 Rosh Chodesh Sh'vat，flag 128〕 |
| S5-02 | 半 Hallel：省略哪几段；念不念祝福 | `hallel(hd, false)` 返回 1 表示半 Hallel〔本地核对：2027-01-09 为 1〕。省哪几段与祝福〔待确认〕 |
| S5-03 | 三次 Amidah 的 Temple Service 里插入 Ya'aleh Veyavo | 晨祷那个叶节点有礼规说明“月朔与中间节日念以下”〔实测〕；午祷、晚祷还没看。整体〔待确认〕 |
| S5-04 | 月朔诵读托拉 | `getLeyningOnDate`〔本地核对：2026-12-11 返回 Numbers 28:1-15, 7:48-53，该日兼光明节〕 |
| S5-05 | 平日月朔念 Musaf（9 个叶节点）；月朔逢安息日时用哪个 Musaf | 〔待确认〕 |
| S5-06 | 月朔念 Barchi Nafshi（诗篇 104） | 〔待确认〕 |
| S5-07 | 段落分类表，17 个叶节点 | 〔待确认〕 |

### 3.7 阶段六：全 Hallel 与光明节（3 个新叶节点，6 条新规则；Hallel 的 8 个叶节点沿用阶段五）

| 编号 | 规则 | 来源 / 状态 |
|---|---|---|
| S6-01 | 全 Hallel 的日子 | `hallel(hd, false)` 返回 2〔本地核对：2026-12-11 为 2〕 |
| S6-02 | 三次 Amidah 的 Thanksgiving 里插入光明节 Al HaNissim | 〔待确认〕 |
| S6-03 | 光明节每天的诵读 | `getLeyningOnDate`〔本地核对：2026-12-11 返回 Chanukah Day 7 (on Rosh Chodesh)〕 |
| S6-04 | 点灯礼（3 个叶节点）：每晚几支蜡烛；Shehecheyanu 只在第一晚 | 蜡烛数来自 hebcal，读经卡片已在用〔本地核对〕；Shehecheyanu〔待确认〕 |
| S6-05 | 光明节逢月朔或安息日时各段的次序 | 〔待确认〕 |
| S6-06 | 段落分类表，3 个叶节点 | 〔待确认〕 |

### 3.8 阶段七：斋日（6 个叶节点，8 条新规则）

6 个叶节点是 Selichot 下的 Fast of Gedalia、Ten of Tevet、Fast of Esther、Seventeen of Tamuz、Yom Kippur Katan、BaHaB。

| 编号 | 规则 | 来源 / 状态 |
|---|---|---|
| S7-01 | 小斋日判定 | flag MINOR_FAST 256〔本地核对：2026-12-20 返回 Asara B'Tevet，flag 256〕 |
| S7-02 | 斋日晨祷与午祷的诵读 | `getLeyningOnDate`〔本地核对：2026-12-20 晨祷、午祷都返回 Exodus 32:11-14, 34:1-10〕。午祷哈夫塔拉在已缓存范围内〔本地核对〕 |
| S7-03 | Response to Prayer 里的 Aneinu（谁念，哪次祷告念） | 〔待确认〕 |
| S7-04 | 斋日念 Avinu Malkenu | 〔待确认〕 |
| S7-05 | 每个斋日用哪个 Selichot 叶节点，放在祷文哪里 | 用哪个取自叶节点标题〔实测〕；放在哪里〔待确认〕 |
| S7-06 | 收不收 Yom Kippur Katan | hebcal 给出该事件〔本地核对：2027-01-07 返回 Yom Kippur Katan Sh'vat〕；已定 D12：第一版不做，列入待办 |
| S7-07 | BaHaB 的日期 | 〔待确认〕，本地还没查 hebcal 有没有 |
| S7-08 | 段落分类表，6 个叶节点 | 〔待确认〕 |

### 3.9 阶段八：节日、中间节日、普珥节（33 个叶节点，11 条新规则）

33 个叶节点：

| 部分 | 叶节点 |
|---|---|
| Shalosh Regalim | 19 |
| Sukkot | 12 |
| Prayer for Dew、Prayer for Rain | 各 1 |

| 编号 | 规则 | 来源 / 状态 |
|---|---|---|
| S8-01 | 节日（Yom Tov）判定 | 有 `isYomTov.d.ts`〔本地核对，文件存在，未运行〕；〔待确认〕 |
| S8-02 | 中间节日判定 | flag CHOL_HAMOED 2097152〔本地核对，d.ts〕 |
| S8-03 | 中间节日戴不戴经文护符匣（tefillin） | 已定 D13：照这部 siddur 自带的说明；各习俗有分歧时写成注释、标明习俗与来源，不替读者选 |
| S8-04 | 节日 Amidah（9 个叶节点）与 Musaf（10 个叶节点）里随节日变化的段落 | 〔待确认〕 |
| S8-05 | 节日的全 / 半 Hallel | `hallel()` 的说明列出了日子〔本地核对，d.ts〕 |
| S8-06 | 节日诵读 | `getLeyningOnDate`，经文在已缓存范围内〔本地核对〕 |
| S8-07 | 住棚节：持枝祝福哪几天念；Hosha'anot 8 个叶节点按天选 | 按天选取自叶节点标题〔实测〕；持枝祝福的日子〔待确认〕 |
| S8-08 | 求露水、求雨两段祷文念在哪一天的哪次祷告 | 〔待确认〕 |
| S8-09 | 这部书没有的内容（见第 1 节） | 已定 D14：第一版不做；遇到这些日子不显示祷文，只说明原因 |
| S8-10 | 普珥节：Al HaNissim 的普珥节段落、Tachanun 等 | Tachanun 由 hebcal 给；其余〔待确认〕 |
| S8-11 | 段落分类表，33 个叶节点 | 〔待确认〕 |

### 3.10 阶段九：十日悔罪期与以禄月（0 个新叶节点，4 条新规则）

| 编号 | 规则 | 来源 / 状态 |
|---|---|---|
| S9-01 | 提斯利月 1–10 日判定 | hebcal `HDate` 的月、日〔本地核对，构建脚本已在用 HDate〕 |
| S9-02 | 这段时间平日 Amidah 里的插句与改句 | 〔待确认〕。凭记忆共约 6 处，未核实 |
| S9-03 | 这段时间念 Avinu Malkenu | 〔待确认〕，与 S7-04 一并处理 |
| S9-04 | 以禄月的 Selichot 与吹角：这部书没有 | 已定 D15：第一版不做 |

## 4. 规则来源的要求

- 每条规则在规则表里带 `source` 字段。值写成上面三类之一：hebcal 函数名加本地核对日期；Sefaria 叶节点 ref 加段落号；或一条有页码、条目号的出处。
- `status` 为 `待确认` 的规则，构建脚本不求值，只把当天记进 `blocked`。
- 凭记忆想到的礼法出处（例如《Shulchan Aruch》的条目号）不能直接填进 `source`。要等原文能被核对，或你认可某个出处。见 D17。

## 5. 向 Sefaria 取新文本（原计划；已按 D3 改用 Export，结果见第 8 节）

### 5.1 请求怎样计数

- 每个叶节点 1 次请求，用 v3 texts 接口，在同一次请求里同时取希伯来文和英文两个版本。
- 间隔按 Sefaria 的 llms.txt 上限取 **2 秒**，即 1–2 秒里的较长一档。
- 各阶段：

  | 阶段 | 请求次数 | 间隔等待 |
  |---|---|---|
  | 阶段一 | 106（不含以色列用的 4 个则 102） | 约 212 秒 |
  | 阶段二 | 30 | 约 60 秒 |
  | 阶段三 | 38 | 约 76 秒 |
  | 阶段四 | 208 | 约 416 秒 |
  | 阶段五 | 17 | — |
  | 阶段六 | 3 | — |
  | 阶段七 | 6 | — |
  | 阶段八 | 33 | — |
  | 阶段九 | 0 | — |
  | **合计** | **441** | — |

- 读经经文：0 次（第 3.1 节）。
- 取回的文本存进 `scripts/siddur/.cache`。之后的构建只用 `--offline`。

### 5.2 与 llms.txt 的冲突

llms.txt 说超过“几十次”请求时，应改用 Sefaria-Export 或写信给 developers@sefaria.org。阶段一就有 106 次，所以三种做法要你选（D3）：

1. 每个阶段分批慢取，间隔 2 秒，每批不超过你定的次数；
2. 改用 Sefaria-Export。本环境能不能访问它的存储，未核实；
3. 先写信问 developers@sefaria.org，等回复再取。

### 5.3 建议先做的试取：3 次

| 次序 | 取哪个叶节点 | 为什么 |
|---|---|---|
| 1 | 平日晨祷 Divine Might | 读降雨、露水句的礼规说明，看能否成为 S1-10 的来源 |
| 2 | 平日晨祷 Prosperity | 同上，对应 S1-11 |
| 3 | 平日晨祷 Amidah 整段，即非叶节点 ref | 验证 v3 接口接不接受非叶节点。若接受，阶段一可少于 106 次 |

- 每次间隔 2 秒，3 次共约 6 秒。
- 只有你回复同意才做。

## 6. 需要你决定的问题

| 编号 | 问题 | 对应规则 |
|---|---|---|
| D1 | 祷文版本是否就用 Metsudah 希伯来文和英文（都是 CC-BY）？同书里 license 为 unknown 的版本照调研建议不用 | — |
| D2 | 英文要不要和希伯来文对照全文显示，还是只显示希伯来文？ | — |
| D3 | 取文本的方式：慢速分批，每批几次；Sefaria-Export；还是先写信问？ | — |
| D4 | 同不同意第 5.3 节的 3 次试取？ | — |
| D5 | 海外页面是否省略「Korbanot (Israel)」4 个叶节点？ | S1-12 |
| D6 | 需要十人会众才念的段落是照常显示并注明，还是收起，还是隐藏？ | S1-14 |
| D7 | 个人场合才念的段落（Birkat Hagomel、各种 Mi Sheberach）是收起、显示还是隐藏？ | S1-15、S4-10 |
| D8 | 晚祷，以及星期五晚上的安息日开始，放在哪一天的页面上？ | S3-01、S4-01 |
| D9 | 收不收睡前 Shema？ | S3-06 |
| D10 | 收不收安息日的四段公众祈祷（Yekum Purkan、State of Israel、Israeli Soldiers、Captivity）？ | S4-06 |
| D11 | 收不收安息日三餐与晚间的 22 个叶节点？ | S4-08 |
| D12 | 收不收 Yom Kippur Katan？ | S7-06 |
| D13 | 中间节日的 tefillin 按哪种习俗显示？ | S8-03 |
| D14 | 这部书没有的罗什哈沙纳、赎罪日、圣殿被毁日、Yizkor 等：不做，还是另找来源？ | S8-09 |
| D15 | 以禄月 Selichot 不在这部书里：不做，还是另找来源？ | S9-04 |
| D16 | Berachot 9 个、独立 Kaddish 6 个叶节点收不收？ | — |
| D17 | 〔待确认〕规则认什么来源：这部 siddur 自带的礼规说明就够，还是要另有礼法原典的条目？ | 42 条〔待确认〕规则 |
| D18 | 现有读经数据每月各存一份经文（例如 2026/12.json 里经文占 341 KB），同一经文跨月重复。要不要也改成只存一份？ | — |
| D19 | 希伯来文网络字体（`docs/siddur-todo.md` 第 7 项）。整篇祷文显示时更需要它 | — |
| D20 | 完整祷文放在现在的“每日读经”页下面，还是另开一页？ | — |

## 7. 你的决定（2026-12-15）

| 编号 | 决定 |
|---|---|
| D1 | 用 Metsudah 希伯来文和英文（CC-BY）。页面和数据里都写明署名 |
| D2 | 希伯来文和英文对照全文显示，与读经卡片一致 |
| D3 | 优先用 Sefaria-Export，不走 API；只取需要的文件，不克隆整库。Export 里没有的，再退回 API 慢速分批取，间隔 2 秒 |
| D4 | 同意试取 3 次，间隔 2 秒（已做，第 8.2 节） |
| D5 | 海外页面省略「Korbanot (Israel)」4 个叶节点 |
| D6 | 十人会众才念的段落照常显示，默认收起，注“通常需十人会众” |
| D7 | 个人场合的段落（Birkat Hagomel、各种 Mi Sheberach）第一版隐藏 |
| D8 | 晚祷和星期五晚上的安息日开始放在当天公历日期的页面，标“今晚”，与光明节“今晚点蜡烛”的写法一致 |
| D9、D10、D11、D12、D16 | 第一版都不做，列入 `docs/siddur-todo.md`，放在最后几个阶段 |
| D13 | 按这部 siddur 自带的说明显示；各习俗有分歧时写成注释、标明习俗，不替读者选，并写明来源 |
| D14、D15 | 第一版不做；遇到这些日子按“不显示错误祷文”处理，以后另找来源 |
| D17 | 待确认规则的来源只认两种：这部 siddur 自带的礼规说明，或 Sefaria 上可引用的礼法原典（带具体引用）。两者都没有就不实现。降雨句、露水句也一样，试取结果不能当来源时保持待确认，Amidah 在那两句显示明确的占位提示，不自己填 |
| D18 | 先不动，以后改数据结构时再说 |
| D19 | 做，但先列出候选字体的开源许可证和文件体积，等你选（第 8.3 节） |
| D20 | 完整祷文另开一页，从读经卡片链接过去，沿用同样的版式和日期选择 |

## 8. Export 与试取的结果（2026-12-15）

### 8.1 Sefaria-Export

- **仓库现状**：GitHub 上的 Sefaria/Sefaria-Export 现在只放索引 `books.json`（21,840,624 字节）和脚本，不再放文本。README 说文本在公开的 Google Cloud Storage 桶 `sefaria-export` 里，README 写的是全库约 26 GB、约 8.5 万个文件。我用无文件内容的浅克隆加稀疏检出，只检出了 README、LICENSE 和 books.json，本地 `.git` 只有 200 KB。
- **有没有 Metsudah**：books.json 里「Siddur Ashkenaz」有我们要的两个版本，另有一个名称相近的希伯来文版本没有取：

  | 文件 | 体积 | license 字段 |
  |---|---|---|
  | English / Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981.json | 783,934 字节 | CC-BY |
  | Hebrew / The Metsudah siddur, 1981.json | 710,696 字节 | CC-BY |
  | Hebrew / The Metsudah siddur a new linear siddur with English translation by Avrohom Davis, 1981.json（未取） | 153,519 字节 | 未查 |

- 两个文件已下载，各 1 次请求，打到 Google 的存储，不是 Sefaria API。存在项目共享文件夹 `siddur/export/`，不在仓库里。SHA-256：英文 `a0ca3b7f…85d1`，希伯来文 `0bc7b4d9…bb5d`。文件里的 `versionSource` 两者都是以色列国家图书馆的书目页，`status` 为 locked，存储上的修改时间是 2026-12-01。
- **仓库的许可说明**（LICENSE.md）：整库没有统一许可，每个文本各自看 JSON 里的 `license` 字段。
- **覆盖情况**（按索引逐个叶节点数，两种语言都有非空段落才算有）：

  | 部分 | 叶节点 | 英文有 | 希伯来文有 | 英文体积 | 希伯来文体积 |
  |---|---|---|---|---|---|
  | 平日晨祷 | 106 | 104 | 104 | 307 KB | 248 KB |
  | 平日午祷 | 30 | 29 | 29 | 64 KB | 51 KB |
  | 平日晚祷 | 38 | 37 | 37 | 93 KB | 96 KB |
  | 安息日 | 208 | 47 | 50 | 104 KB | 98 KB |
  | 节日 | 59 | 0 | 0 | 0 | 0 |
  | Berachot | 9 | 1 | 1 | 23 KB | 24 KB（我们的计划不收，D16） |
  | Kaddish | 6 | 0 | 0 | 0 | 0 |

- **平日缺文的 4 个叶节点**：晨祷 Prayers for Welfare of the People（按 D7 本来就隐藏）、晨祷 Ten Commandments、午祷 Vidui and 13 Middot、晚祷 Veyiten Lekha。见 D22。
- 平日各叶节点里希伯来文和英文的段数逐个相等，可以按段号对齐；有 4 个叶节点里个别段只有一种语言有文字。
- 平日英文有 147 个叶节点带脚注，共 906 条，是 Metsudah 引《Kuzari》、Avudraham 等的解说，以 HTML 夹在正文里。见 D23。
- 实测体积写进了第 2.3 节。

### 8.2 向 Sefaria API 的 3 次试取（D4）

- 2026-12-15 做的，间隔 2 秒，每次在同一个请求里取两个版本。响应存在项目共享文件夹 `siddur/api-test/`。

  | 次序 | ref | 结果 |
  |---|---|---|
  | 1 | Siddur Ashkenaz, Weekday, Shacharit, Amidah, Divine Might | 200；11 段；两种语言都与 Export 逐段相同 |
  | 2 | Siddur Ashkenaz, Weekday, Shacharit, Amidah, Prosperity | 200；7 段；两种语言都与 Export 逐段相同 |
  | 3 | Siddur Ashkenaz, Weekday, Shacharit, Amidah | 400：该书是 complex 结构，不接受这一层的 ref，要传更具体的 ref |

- **降雨、露水的礼规说明**（英文原文；段号从 0 数；希伯来文同位置只写“夏季 / 冬季”或“热天 / 雨季”）：
  - Divine Might 第 1 段：“From the Musaf of the first day of Pesach until the Musaf of Shemini Atzeres one should say:”，第 2 段为露水句；第 3 段：“From the Musaf of Shemini Atzeres until the Musaf of the first day of Pesach you should say:”，第 4 段为降雨句。
  - Prosperity 第 1 段：“From the first day of Pesach until the evening service [Maariv] on December 4, or, on a civil leap year, December 5, we say the following line.”；第 3 段：“From the evening service [Maariv] on December 4, or, on a civil leap year, December 5, until the First day of Pesach, we say the following line.”
- 按 D17，这是这部 siddur 自带的说明，可以作 S1-10、S1-11 的来源。“on a civil leap year”有两种读法，见 S1-16。
- 两段里另有“十日悔罪期加念”“忘念时怎样做”的说明，分别留给阶段九和段落分类表。
- 由第 3 次的结果：即使退回 API，也只能逐个叶节点请求。

### 8.3 希伯来文字体候选（D19）

- **核对方法**：
  - 用 `npm pack` 只下载 @fontsource 的包文件（5.3.1 版）来量体积，没有装进项目。
  - 再用一个小脚本读字体的字符表，核对两部分：现有读经数据和 Metsudah 希伯来文里实际出现的 81 个希伯来文区字符（含诵读符号与元音点），以及诵读符号区 U+0591–U+05AF 的 31 个字符。
- **结果**：

  | 字体 | 许可证 | 希伯来文子集 woff2（常规 / 粗体） | 诵读符号 U+0591–05AF | 数据里的 81 个字符 |
  |---|---|---|---|---|
  | Noto Serif Hebrew | OFL-1.1 | 7,808 / 8,104 字节 | 31 / 31 | 全有 |
  | Noto Sans Hebrew | OFL-1.1 | 7,068 / 7,040 字节 | 31 / 31 | 全有 |
  | Frank Ruhl Libre | OFL-1.1 | 6,684 / 6,864 字节 | 0 / 31 | 缺 32 个（诵读符号 30 个，另 U+05C4、U+05C6） |
  | David Libre | OFL-1.1 | 12,156 / 12,852 字节 | 0 / 31 | 缺 31 个（诵读符号 30 个，另 meteg U+05BD） |

- Metsudah 希伯来文用 `<b>` 加粗每段开头，所以列了粗体。
- Taamey Frank CLM、Ezra SIL 不在 @fontsource 里，没有量。
- 字体文件会作为静态文件随站点发出，不进 JS。

## 9. 由第 8 节新出的问题

| 编号 | 问题 |
|---|---|
| D21 | 安息日（208 个叶节点里约 160 个）和节日（59 个全部）在 Metsudah 里没有文字。阶段四至八用哪个版本？要比较候选版本的覆盖和许可证，需要再从 Export 下载它们的文件。希伯来文候选 4 个：Daat Siddur Ashkenaz、Torat Emet 357、Siddur Veshinantam、另一个 Metsudah 文件；英文候选 2 个：The Standard Prayer Book（Singer, 1915）、Sefaria Community Translation。共 6 次下载，同不同意？ |
| D22 | 平日 Metsudah 缺文的 3 个叶节点（Ten Commandments、午祷 Vidui and 13 Middot、Veyiten Lekha）：显示“此版本没有这一段”的提示，还是暂时整段不列？ |
| D23 | 英文里的 906 条脚注：保留并默认收起，还是不显示？ |
| D24 | 字体从 8.3 节里选哪一个？ |

## 10. D21–D24 的决定与候选版本比较（2026-12-16）

### 10.1 你的决定

| 编号 | 决定 |
|---|---|
| D21 | 同意下载 6 个候选文件比较。只接受 CC-BY 或公有领域，不要 NC、SA。没有候选能覆盖大部分时，安息日和节日标“本站暂不提供”，不用不完整的文字凑数。混用版本时每一节标明所用版本和署名 |
| D22 | 缺文的叶节点显示一行“此版本没有这一段”，不静默省略 |
| D23 | 保留 906 条英文脚注，默认收起。实现麻烦就如实说明并给退路，不自己决定不显示 |
| D24 | 字体用 Noto Serif Hebrew；字符范围要覆盖整个希伯来文区块，或由构建脚本在数据变化时重新生成子集；报告最终体积 |

### 10.2 6 个候选版本（D21）

- 2026-12-16 从 Export 的 Google 存储各下载 1 次，间隔 2 秒，存在项目共享文件夹 `siddur/export/candidates/`，不在仓库里。没有向 Sefaria API 发请求。
- 覆盖数按叶节点数，某版本在该叶节点里有任一非空段落就算有。
- “传统”一列：6 个文件在 Sefaria 上都归在 Siddur Ashkenaz 这本书下，这是 Sefaria 的归类。各底本本身是不是 Ashkenaz 礼，我没有另找资料核对。

| 文件 | 语言 | 体积（字节） | license 字段 | 可用？ | 安息日（208） | 节日（59） | 平日（174） | 底本出处（文件的 versionSource） |
|---|---|---|---|---|---|---|---|---|
| Daat Siddur Ashkenaz | 希 | 856,585 | Public Domain | 可 | 151 | 59 | 0 | daat.ac.il 的祈祷书页 |
| Torat Emet 357 | 希 | 147,004 | CC-BY-NC | 不可（NC） | 1 | 0 | 0 | toratemetfreeware.com |
| Siddur Veshinantam | 希 | 154,814 | unknown | 不可（许可证不明） | 0 | 0 | 1 | 以色列国家图书馆书目页 |
| The Metsudah siddur: a new linear siddur…（另一份 Metsudah 希伯来文） | 希 | 153,519 | CC-BY | 可 | 0 | 7 | 0 | 以色列国家图书馆书目页（与已用的 Metsudah 同一条） |
| The Standard Prayer Book, tr. by Simeon Singer, [1915] | 英 | 144,125 | Public Domain | 可 | 0 | 2 | 0 | sacred-texts.com |
| Sefaria Community Translation | 英 | 301,682 | CC0 | 可（CC0 是放弃版权、等同公有领域；你说的是“CC-BY 或公有领域”，这一条请你确认） | 31 | 17 | 42 | sefaria.org |
| 对照：已用的 Metsudah 希伯来文 | 希 | 710,696 | CC-BY | 已用 | 50 | 0 | 170 | 以色列国家图书馆书目页 |
| 对照：已用的 Metsudah 英文 | 英 | 783,934 | CC-BY | 已用 | 47 | 0 | 170 | 同上 |

**把可用版本合起来**：

| 部分 | 叶节点 | 希伯来文有（Daat ∪ 两份 Metsudah） | 英文有（Metsudah ∪ Community ∪ Singer） | 两种语言都有 |
|---|---|---|---|---|
| 安息日 | 208 | 201 | 64 | 63 |
| 节日 | 59 | 59 | 18 | 18 |

- 希伯来文：Daat 单独覆盖安息日 151/208、节日 59/59；加上已用的 Metsudah 希伯来文（安息日 50 个）和另一份 Metsudah，合计安息日 201/208、节日 59/59。安息日要混用 Daat 与 Metsudah 两个版本才到 201。英文没有任何候选能覆盖大部分：安息日只到 64/208，节日 18/59。
- Daat 与已用的 Metsudah 英文没有一个叶节点重叠（0 个），所以 Daat 的希伯来文都没有对应英文。
- 按 D2（希伯来文和英文对照全文显示）和 D21 的规则，安息日和节日目前应标“本站暂不提供”。另一种做法是这两部分只显示希伯来文（Daat，公有领域），见第 11 节 D25。

### 10.3 字体（D24）

- 用的是 @fontsource/noto-serif-hebrew 5.3.1 包里的 hebrew 子集文件，从包里复制到 `public/fonts/noto-serif-hebrew/`，同目录放了 OFL-1.1 许可证全文。没有把这个包装成项目依赖。
- 用字体文件自带的字符表核对：U+0590–05FF 和 U+FB1D–FB4F 两个区块里 Unicode 15.1 已分配的 134 个码位，常规和粗体都全部覆盖。所以不需要按数据生成子集，数据变了也不用重做。
- 最终体积：常规 7,808 字节，粗体 8,104 字节，合计 15,912 字节（约 15.5 KB）。字体作静态文件随页面加载，不进 JS 打包产物。

## 11. 由第 10 节新出的问题

| 编号 | 问题 |
|---|---|
| D25 | 安息日和节日：照 D21 标“本站暂不提供”，还是只显示希伯来文（Daat 公有领域，安息日 151/208；混用 Metsudah 希伯来文可到 201/208，每节标版本），英文有就并列、没有就注明？ |
| D26 | Sefaria Community Translation 的许可证是 CC0（放弃版权）。算不算你说的“公有领域”？ |


## 12. 阶段一实现：平日三次祈祷（2026-12-16）

阶段一把原计划的阶段一至三（平日 Shacharit、Minchah、Maariv）一起做了。实现说明见 `docs/siddur-prayers.md`，逐叶规则在 `scripts/siddur/weekday-rules.mjs`。

### 12.1 规则状态

“书中依据”是 Metsudah 英文本里该处的礼规说明（Sefaria 的叶节点名加段号，从 1 数）。

| 规则 | 现在的做法 | 依据 |
|---|---|---|
| S1-02、S2-01 | 念不念 Tachanun 用 `tachanun()`；书中礼规另列的两天照书：Pesach Sheini，以及闰年第一亚达月 15 日（hebcal 只列 14 日）。这两天页面注明与 hebcal 不同 | Shacharit, Amidah, Concluding Passage 5；Minchah, Amida, Concluding Passage 5 |
| S1-03 | 周一、周四的长 Vehu Rachum 只在这两天且念 Tachanun 时显示 | Tachanun, For Monday and Thursday 1；Avinu Malkenu 54 |
| S1-04 | Vidui 与 13 Middot 随 Tachanun 进退 | Concluding Passage 5（“不念 Tachanun 的日子领祷人接着念 Half Kaddish”） |
| S1-05 | 托拉诵读的 14 个叶节点只在有读经的日子显示，经文链到每日读经页 | Half Kaddish 7；Returning Sefer to Aron, Yehalelu 1 |
| S1-06 | El Erech Appayim：读经日显示；不念 Tachanun 的读经日另注明希伯来文礼规的习俗 | El Erech Appayim 1 |
| S1-08 | Song of the Day 按星期几取段 | 叶节点内每天的标签段 |
| S1-09 | LeDavid（诗篇 27）从以禄月 1 日到提斯利月 22 日 | Concluding Prayers, LeDavid 1 |
| S1-10、S1-11 | 降雨、露水句；v'ten tal umatar | Divine Might 2、4；Prosperity 2、4 |
| S1-12、S1-14、S1-15 | 已定 D5、D6、D7 | 十人会众依据 Blessings of the Shema, Barchu 1 |
| S3-02 | 星期六晚上的附加段只在星期六晚上；下一周有节日时省略 Vihi Noam | 叶节点标题；Maariv, Kaddish Shalem 1 |
| S3-04 | 数俄梅珥：hebcal 算天数，叶节点里取当晚那一段 | Sefirat HaOmer 1 |
| S1-13、S2-02、S3-07 | 段落分类：按斜体比例和有无元音点自动分，抽查无误 | 实测 |

**仍待确认，页面显示占位行（数据范围内出现的次数）**：

| 规则 | 内容 | 次数 |
|---|---|---|
| S1-07 | 不念 Tachanun 的日子念不念 Lamenatze'ach | 早祷 43 |
| S1-16 | “on a civil leap year, December 5”的理解 | 2027-12-04 晚祷、12-05 早祷与午祷，各 1 |
| S1-17（新） | 书中礼规字面上说 Tachanun 里的两个叶节点只在周一、周四念，与通常做法不同 | 早祷 340（每个非周一周四的平日 2 处） |
| S1-18（新） | hebcal 记为“有些会众不念 Tachanun”的日子（以珥月 14 日以外的，如西弯月 1–13 日、提斯利月 20 日以后）；书中列不念日子的那段礼规在 Sefaria 文本里缺了开头 | 早祷 14、午祷 9 |
| S2-03（新） | 第二天不念 Tachanun 时，书中说前一天午祷也不念，hebcal 规则表记照念（以禄月 28 日） | 午祷 1 |
| S3-03 | 星期六晚上 Knowledge 祝福里的 Atah Chonantanu | 晚祷 290（只隐藏括号里那一段） |
| S3-05 | 祝月的条件 | 晚祷 290（整叶占位） |

### 12.2 记下的问题

- 午祷 Concluding Passage 第 5 段的礼规写“Half Kaddish”，紧接的叶节点却是 Kaddish Shalem。照原文显示，没有改。
- Birkat Kohanim（早祷 Sh067）和托拉诵读没有按“通常需十人会众”收起，因为书中礼规没有明说。
- 逾越节前夕和 BeHaB 斋日 hebcal 记为斋日，整天不提供；斋日前一晚的晚祷也不提供。
