> 已归档（2026-12-23）：被 `docs/status/missale.md` 取代，本文只作历史参考。

# 弥撒礼仪 · 每日专有经文与读经：交接文档（更新于 2026-12-03 16:45）

新会话先读本文件，再读 `progress.md` 顶部几条（「弥撒礼仪」系列，最新在最上面）与 `docs/missale/MISSALE.md`（弥撒常规框架）。本文件讲**现状与怎么接着做**；各步骤的细节、验证数字、走过的弯路在 `progress.md`。

> **2026-12-08（十三）最新（以此为准）**：中文版本改为工具栏下拉（只台湾/万有真原，无“两家并列”）；新增继抒咏（`rml-sequences.json`、`build-sequences.mjs`、`SequenceText.vue`、`sequentia.ts`）与礼成前 Oratio super populum（只拉丁）；光荣颂/信经按礼仪日；福音书名自动；改动已提交推送。新会话请读 `docs/missale/NEXT-PROMPT.md`（已重写，含规则、流水线、现状、待办）。
> **2026-12-08（十一）**：圣油弥撒三篇祝圣经文的拉丁已补（《罗马礼书》1971 年标准版，archive.org 扫描本）；圣周四改用标签按钮切换两台弥撒；台湾福音末尾的礼仪提示摘成 `outro` 注释；`@media print` 修了深色主题白字与站点浮层；手机/亮色/打印已验证；详见 `progress.md` 顶部。
> **2026-12-08（十）**：圣周四“圣油弥撒”专门界面完成（`triduum-chrism.txt`、`chrismSections`、`praefationes.txt` 的 `sacerd` 颂谢词，在“当日经文取自”下拉里选），圣周四两台弥撒本日都不念信经；1977 版 Eph/Col 出处互印已用 `rml-patch-paddle.json` 改正；详见 `progress.md` 顶部。
> **2026-12-08（八）**：圣周四两台弥撒（晚餐/圣油）改为页面“弥撒格式”选项，读经按名称区分（`pickThursdayMass`），并修了圣油弥撒专有经文取不到的问题（`select-la.mjs`）；读经 OCR 又修一轮（`rml-wordfix.mjs` 的 join2/join3 与人工表），词表外 0.75%→0.61%，详见 `progress.md` 顶部。
> **2026-12-08（七）**：圣周四“主的晚餐弥撒”已加专门段落（`triduum-fer5.txt`、`cenaSections`，普通弥撒结构中嵌入灌足礼/仁爱之歌/罗马法典专用语/迁供圣体），详见 `progress.md` 顶部；已知：台湾读经表给的是圣油弥撒读经。
> **2026-12-08（六）**：圣周五/圣周六/复活前夕《感恩祭典》中文已对页图逐字复核（改 4 处，余为编辑性差异，见 `progress.md` 顶部）；待办剩圣周四专门界面、页面验证、读经 OCR 残余等。
> **2026-12-08（五）**：圣周五、圣周六、复活前夕守夜礼已有专门界面（源文件 `resources/missale/triduum-*.txt` → `ordoTriduum.json`，`features/missale/triduum.ts`，页面按日期换结构；复活前夕读经位置重排为 `vp-*`），详见 `progress.md` 顶部；中文《感恩祭典》OCR 文字待逐字复核，圣周四仍用普通弥撒结构。
> **2026-12-08（三）最新（以此为准）**：读经拉丁已**整体改用 PaddleOCR 重做**（4 卷 7793 页，`out/paddle/vol<N>.jsonl`），新流水线 `node scripts/missale/rml-clean.mjs --paddle`（parse→fix→patch→build-readings→build-passion；旧 Marker 流水线仅作回退）；读经跨页无缝，页面 truncated 为 0，有拉丁键 2354，读经/福音无拉丁 0，答唱咏无拉丁 19；工具与结果见 `progress.md` 顶部“2026-12-08（三）”。HANDOFF 下文里关于 Marker、Colab、截断/续页/nvcut、rml-spell-manual 的内容**已过期**。重跑 OCR 要先问用户（本机 4060）：`pwsh -File scripts/missale/rml-paddle-run.ps1 1,2,3,4`。
> **2026-12-08 最新**：受难史（圣枝主日 A/B/C 长/短式、圣周五若望）中文 + 拉丁 + 数据模型 + 页面槽位已完成（`build-passion.mjs`、`rml-passion-la.mjs`、`rml-paddle.py`、`PassionText.vue`，详见 `progress.md` 顶部）；**拉丁用本机 PaddleOCR（`lang='la'`）识别，重音比 Marker 保得好得多**；页面未在浏览器里看过，未对页图通读；可考虑用 Paddle 重做全部读经页（须先问用户）。
> **2026-12-07（三）最新**：页面上 truncated 读经 14→0（`best()` 改非截断优先 + 新步骤 `rml-patch.mjs`/`rml-patch.json` 人工补后半，rml-clean 已接入；工具 `rml-find.py`、`rml-render.py`），详见 `progress.md` 顶部；仍待：受难史、圣咏/欢呼 11 块、OCR 错字循环、扫描缺页、post-2002 庆日祷词、页面验证，以及“未标 truncated 却不完整”的块（先做 NV 节号终点审计）。
> **2026-12-05 最新（以此为准，下面各节的数字与“Colab 进行中”均已过期）**：①Colab 已全部结束（余额 170.31，无会话，同步任务已 Disable）；②读经解析器修了十来处（带重音 `Epístolæ`、`Initium`、跨块接续、书名/出处 OCR 容错、`rml-block-ref-manual.json` 人工补书卷/出处等，详见 `progress.md` 2026-12-05 各条），块 6074→7204；③本机 4060 补 OCR 16 个续页块（`chunks-gap4.json`，tag `w`，`rml-marker.ps1 -CustomChunks chunks-gap4.json -CustomTag w`）；④**现状**：读经/福音 2428 个出处键里 **2307 有拉丁**，读经与福音已无“无拉丁”；答唱咏仍 60 种拉丁选段不同、欢呼 61 种无拉丁 + 577 条中文无出处（只记原因）。匹配类型：strict 802+432、loose 71+29、range 8+3、`manual` 13（章号丢位/出处写法）、`vulg` 19（拉丁用武加大编号，节号与中文错位，`rml-ref-manual.json` 的 `_numbering`）、**`nova` 10（1977 版缺页或 1981 年后才增补的读经，用户 12-05 同意用新拉丁通行本补，页面标“直接取自 Nova Vulgata”，数据 `rml-nova-readings.json`，由 `rml-nova.mjs` 从梵蒂冈官网取）**。⑤`pnpm run build` 通过，页面抽查 2022-10-22（弗 4:7-16，nova）正常，`vitest` 54 通过；所有改动未提交。⑥**待办见本文件 §8 之后的“2026-12-05 待办”**。
> **2026-12-06 补充**：NV 补的读经现 26 篇（含 12-06 审 loose/range 时撤销的 16 对错配，见 `rml-ref-manual.json` 的 `_reject`）；被页界截断的 265 篇读经已用 `rml-complete.py`→`rml-continuations.json` 接上续页（流程：`parse-rml` → `rml-complete.py` → 再跑 `rml-clean`，因为 complete.py 读 `rml-blocks.json`；块行号变了要重算）；仍待人工的截断读经 7 篇（Io 15,26-16,4、13,31-35、20,2-8、Lc 6,12-19、7,36-8,3、Mc 5,1-20）；loose/range 其余配对已审。
> **2026-12-05 待办**：(1)审 loose/range 共约 110 对（多是长短式或分段不同）是否真是同一篇；(2)可疑词校对（`rml-clean.mjs --suspects`，待审约 3270，且新增块带来新错字）；(3)`rml-unparsed.mjs` 还剩十几处标题未被块覆盖（块末截断，续页在别的块中间，多数不是缺口）；(4)扫描缺页（vol3 PDF 1448-1451、1654-1655 各缺 2 页，vol2 1564-1569、vol4 1736-1742、vol3 1940-1944 各缺 1 页）上缺的内容未核对，vol3 页 284-285、vol4 页 362-363 已知并已用 Nova Vulgata 补读经；(5)“耶稣基督永恒大司祭”（五旬节后星期四，2012）等 post-2002 庆日的专有祷词未补（读经已用 NV 补）；(6)手机/亮色/打印未验证，提交、推送、部署待用户决定。
> **2026-12-04 更新：第三轮 OCR 已全部完成并并入（86/86，会话已释放，同步任务已 Disable，余额 170.31）。下面第 0、6、7 节关于“第三轮进行中”的内容已过期，仅作重开会话参考；最新数字见 `progress.md` 顶部：有拉丁键 2102/2428，读经 strict 619/无拉丁 183，福音 strict 410/无拉丁 22，答唱咏、欢呼不变；灰日读经二已补上。剩余待办：可疑词续校（待审 3296）、复查 4 块无书卷的读经、`pnpm run build` 与页面抽查、§8 其他项。**

## 0. 接手后先做这五件事（Colab 第三轮 OCR 正在后台跑——已过期，见上）

```powershell
$env:PYTHONUTF8='1'; cd Q:\Web-biblioteca\biblioteca-de-clemens
Get-Date
Get-Content scripts\missale\out\rml1977\colab-sync.log -Tail 4          # 同步日志（每 5 分钟一条）
foreach($v in 1..4){ (Get-ChildItem "scripts\missale\out\rml1977\marker\vol${v}z" -Recurse -Filter vol$v.md -ErrorAction SilentlyContinue).Count }   # vol1z..vol4z 已下载块数，共需 86（26/22/19/19）
colab sessions; colab usage                                              # 会话 rml-ocr 还在吗；余额
Get-ScheduledTask RML-Colab-Sync | Select State                          # 同步任务（Ready＝在跑）
```
- **会话在、同步日志在更新**：不用做什么，等它。它自己会：下载块、86 块齐后 `colab stop`、记日志。**上一个会话里设的每 30 分钟进度检查是“仅本会话”的定时任务，已随旧会话消失**——需要的话新会话自己用 `CronCreate` 重新设（只读检查，提示词见 §6），或者隔一阵手动看。
- **会话不在、块没齐**：Colab 会话曾两次被服务器端提前结束（原因未明，见 §7）。**不要自己新开 GPU 会话——须先问用户同意**。同意后按 §7“重开会话”做，已下载的块会自动跳过。
- **全部 86 块已齐、会话已释放**：做 §6“OCR 完成后”。

## 1. 目标与用户定下的规则（务必遵守）

- 组件显示名「弥撒礼仪」，网址仍是 `/missale-romanum/`（是否改网址待用户定）。
- **最终要求**：按**没有地方历法的公用（普世）日历**排**拉丁文经文**，并**对应中文翻译**。
- 拉丁权威：专有经文＝2002 年第三版《罗马弥撒经书》PDF；读经＝1977 年《Missale Romanum cum lectionibus》（archive.org `MissaleRomanumCumLectionibus1977Vol34`，4 卷，页面须注明底本年份，可能与现行读经集有出入）。**不用 Nova Vulgata 当读经正文**（用户明确）。
- 中文：**台湾主教团 + 万有真原两家并列**，各保原文，不混用、**不自译**；缺就写缺。官方文本找不到的拉丁**留空，不用博客等二手转录**。
- **没对上的只需记录原因，不必逐个补。**
- **拉丁错字（2026-12-02 用户改定）：按语境与含义直接纠正，不再只给候选清单**；但每处改动必须可追溯（见 §4.4）。拿不准的不改。
- 不擅自提交/推送/部署。**所有改动目前都未提交**（git 在 `Q:\Web-biblioteca\biblioteca-de-clemens`，分支 main）。
- 通过 cc-remote 工作：本地工作目录 `Q:\Web-biblioteca\biblioteca-de-clemens`，VPS 目录不是网站仓库；用本地文件工具与 PowerShell。**`Grep` 工具在本机不可用（无 rg/grep），用 `Select-String`；PowerShell 里写含汉字/引号/反引号的替换易出错，改文件优先用 Edit 工具；不要把长脚本塞进 PowerShell 一行，写成 `scripts\missale\_t.mjs` 再运行后删掉。**
- **Colab 使用规则（本机强制，见技能 colab-operator）**：开任何机器前先 `colab usage`；**用 GPU 前必须问用户**（本轮用户已对第三轮 OCR 授权，重开会话仍要再问）；会话名一律 `-s rml-ocr`；结束后 `colab stop` 并用 `colab sessions` 确认无残留；不运行 `colab pay`；只处理自己创建的会话；普通权限 shell；`$env:PYTHONUTF8='1'`；不要对忙的内核 `colab exec`（会排队卡住）。
- 用词：不要把“不需要 OCR/不花计算单位的改动”说成“免费”，用户会困惑；真正收费的只有 Colab 计算单位。

## 2. 数据流总览

```
2002 拉丁 PDF ──parse-missal-la.mjs──▶ out/parsed/missal-la.json（按“格式 formulary”切）
万有真原 / 台湾 ──parse-wanyou / parse-taiwan──▶ out/parsed/wanyou.json、taiwan.json（每日各节中文）
礼历(public/data/liturgia-horarum) + select-la/select-sanctis/select-mass ──▶ 每个庆典可用的拉丁格式选项
index-zh.mjs ──▶ out/parsed/zh-index.json ；build-proper.mjs ──▶ public/data/missale/proper/{days,forms,index.json,report.json}
页面：features/missale/proper.ts + components/missale/ProperText.vue + pages/missale-romanum/index.vue（进堂咏…领圣体后经 五节）

读经（1977 底本）：
  Marker OCR 4 卷 PDF ──▶ out/rml1977/marker/vol<N>[x|y|z]/NNN/vol<N>/vol<N>.md
  parse-rml.mjs（+ rml-psalm.mjs）──▶ out/parsed/rml-blocks.json（读经/福音/答唱咏/欢呼块）
  rml-spell.mjs（+ rml-spell-manual.json / rml-spell-reviewed.json）──▶ out/parsed/rml-blocks-fixed.json（错字纠正，块里 fixes 记原词）
  build-readings.mjs（+ rml-ref-manual.json）──▶ public/data/missale/proper/readings/{days/<年>.json, index.json, <书卷|ps|al>.json, report.json}
  页面：features/missale/readings.ts + components/missale/ReadingText.vue + pages/missale-romanum/index.vue（五个读经空位已接）
  一条龙：node scripts/missale/rml-clean.mjs [--suspects]   ＝ parse-rml → rml-spell → build-readings
```
`out/` 下是抓取/解析产物，**不入库**；`public/data/missale/proper/` 是生成物，目前也未提交（readings 约 6 MB 未压缩）。

## 3. 已完成

**专有经文五节（进堂咏、集祷经、献礼经、领主咏、领圣体后经）**：Tempore 191 格式、Sanctis/Commune、`select-mass.mjs`（2021–2036 的 1945 个“庆典×日期”全有归属，post2002-pending 48 个待补拉丁）、中文入库、页面接入（工具栏“中文版本”、“当日经文取自”下拉）。“玛尔大、玛利亚与拉匝禄”错配已修（先查 post2002）。细节见 `progress.md` 较早条目。

**读经（五个位置）**：页面已接入并核对（2025-12-07、升天、圣周六、灰日、2021-11-26 等）：拉丁 + 台湾 + 万有真原并列；答唱咏按叠句 ℟. + 诗节，欢呼按 ℟. Allelúia. ℣. 经文 ℟.；福音书名按当日福音自动选定（有数据时用户不能手改）；匹配程度提示（见 §4.3）；多台弥撒有“当日读经取自”下拉；缺的位置写明原因。`features/missale/readings.ts`（`ReadingLoader`、`massesFor`、`resolveReadings`、`parseLongShort` 等）。`vitest run features/missale` **54 项通过**；`pnpm run build` 成功。

## 4. 读经流水线细节

### 4.1 OCR 与文件
- 4 个 PDF：`out/rml1977/vol1..4.pdf`（共 7793 页，0 基页码）。OCR 分轮，每块≤25 页，块表 JSON 在同目录：
  - `chunks.json`（第一轮，标题页+下一页，3873 页、157 块）→ 输出 `marker/vol<N>/`（vol1、vol2 本地 4060 跑；vol3、vol4 Colab 跑）
  - `chunks-gap.json`（第二轮，已选页间 ≤8 页的间隙，899 页、38 块）→ `marker/vol<N>x/`（Colab，已完成）
  - `chunks-gap2.json`（第三轮前的定向轮，文字层命中读经套语的页+下一页，927 页、39 块）→ `marker/vol<N>y/`（Colab，已完成）
  - `chunks-gap3.json`（**其余全部未 OCR 页**，2094 页、86 块：vol1z 26、vol2z 22、vol3z 19、vol4z 19）→ `marker/vol<N>z/`（**Colab，进行中**）
- 当前已有 md：234 个（第三轮 86 块完成后共 320）。`parse-rml.mjs` 的 `mdFiles()` 认 `vol\d[xyz]?`，块名前缀 x/y/z。
- 之所以要补页：第一轮靠 PDF 自带文字层选页（错字多，漏页）。补页后读经覆盖几乎没涨（间隙/定向两轮主要补到福音与欢呼），**但灰日读经二（格后 5:20—6:2）、拉丁启示录只有 1 块等说明确有整段页缺**，所以做第三轮（全部剩余页）。
- 本地也能跑：`rml-marker.ps1 [-Vols ...] [-Extra] [-Duty 0.8]`（Q:\Marker，GPU 80% 占空比）；本地守护任务已删。Colab 与本地 4060 速度相当（Colab 约 4–7 分钟/块，本地约 4–5 分钟/块）。

### 4.2 解析（`parse-rml.mjs`、`rml-psalm.mjs`、`refs.mjs`）
- 块 `kind: reading|gospel|psalm|alleluia|versus`；字段 `book`（缩写，1Cor 等）、`ref`、`head`、`incipit`、`paras`；答唱咏有 `refrain`、`stanzas:[{v?,lines}]`、`rref`；欢呼有 `refrain`（Allelúia.）、`verse`（行）；原 OCR 行保留在 `lines`。
- 已处理的 OCR 问题：叠句标记 ℟. 的几十种乱码（按结构识别）；读经结尾“句末 + Verbum Domini.”及粘连标题（`Psalmus responsorius…`、`AllelúiaCf. …`、`EvangeliumPetite…`）作分界（否则读经把后面的答唱咏/福音并进来）；出处在标题行/正文首句/第一整段（“7 . 7-12”）；数字 O→0、被空格拆开的数字；标题里并进的 “Fratres:” 挪回正文；欢呼的出处与正文同一行。
- `refs.mjs`：`nums()`（出处数字化）、`zhReading()`（书名里的序号“圣若望宗徒一书”已正确处理）、`cn()`。

### 4.3 装配与匹配（`build-readings.mjs`）
键：读经/福音 `书卷|章.节…`，答唱咏 `ps:…`，圣歌 `cant:…`，欢呼 `al:…`（来自中文出处）。`la.match` 取值：
- `strict`（出处数字全同）、`loose`（仅章首节同）、`range`（首章节集合 Jaccard≥0.75 且最佳明显优于第二，Eph 1,17-23 ↔ 1,15-23 这类划分差异；节号重叠≠同一篇，所以阈值严）、`manual`（`rml-ref-manual.json` 人工确认的章号丢位等：Is 35,4-7a、Lc 21,1-4、Lc 21,29-33）、`approx`（圣咏节集合相近）、`psalm-only`（中文只给咏号→取该咏号最长的块）、`nums`（欢呼，仅按数字，**无书名校验**）。
- **答唱咏/圣歌**：两边解析成“书卷 + 咏号/章 + 节集合”（`parsePsalmLikeZh/La`）；汉字咏号与阿拉伯数字分开处理（汉字数字后的阿拉伯数字是节）；括号内武加大编号优先；台湾本 O＝0；叠句所在节排最前时有无它各算一次；节号后字母后缀（bc、be〔OCR〕）整段去掉；咏号相同 Jaccard≥0.6、±1 编号差≥0.75。**历史教训**：汉字咏号曾用惰性匹配只吃到首字（“九八(97)”→9），造成 psalm-only 暴增到 198 的错配，抽查才发现——**改匹配逻辑后必须抽查 psalm-only/approx 的中文 ↔ 拉丁出处对照**。
- 章号丢位候选：规则只把候选写到 `out/parsed/rml-chap-candidates.json`，**由人读过拉丁正文确认后**才写进 `rml-ref-manual.json`（规则分不清“章号丢位”与“真有这篇”）。

### 4.4 错字纠正（`rml-spell.mjs`，文件头有完整说明）
词表：2002 弥撒经书全文词 + 专名/补充词（`NAMES`/`EXTRA`/`EXTRA_VERBS`）+ OCR 里带重音且按规则救不回的词 + 第二轮读经集内出现≥3 次的词。规则分档（A 系统性误识：re/ee→æ、d→ci/ti、6→ó、词首 l→I、uh→ub、iru→itu、f→i 等；B 通用字符互换：只对全书仅出现 1 次的词、候选须在词表≥8 次；K 无歧义不查词表：词首 prre→præ、qure→quæ、词内 6→ó、词内 k→ic、词内 1→i…；S 词干检验；W 通配修复：数字/k/w/词中大写换成字母；V 词首紧贴诗节号；C 词中大写转小写；Q 词首撇号；M 人工表）。**宁可不改也不改错**：曾把 mille→mitte、mari→mart、laudabitis→laudabilis、auferre→auféræ 等真词改坏，都已修并写在文件里。
- 人工纠正表 `scripts/missale/rml-spell-manual.json`（`words` 单词 / `phrases` 整串；288 词 + 21 串，**每条都看过上下文才收**）；已审阅名单 `rml-spell-reviewed.json`（判为真词/暂不处理，510 个，不再出现在待审列表）；待审列表 `node scripts/missale/rml-clean.mjs --suspects` → `out/parsed/rml-suspects.json`（不在词表、与词表词编辑距离≤2、差异不只在词尾；含近邻与上下文；约 3200 种，**绝大多数是词表缺的真词**，真错字散在其中）。校对办法：取待审列表前几百项，凭字形能确定的直接写入，其余查 `ctx` 上下文再定，写进人工表后重跑。
- 每处改动记在块的 `fixes:[[原词,新词]]`，汇总 `out/parsed/rml-spell-report.tsv`（带档位）。

### 4.5 OCR 质量检查（`rml-ocr-qc.mjs`）
`node scripts/missale/rml-ocr-qc.mjs [--tag z]`：每文件算每页字符、不在词表词比例、非拉丁字符比例、字母夹数字比例、连续重复行，用中位数+MAD 找离群。基线（234 个文件）：本地（vol1-2 第一轮）每页字符中位 1228、不在词表词比例 0.25；Colab 1157、0.22；**仅 3 个轻微告警**（vol1x/005、vol3/044、vol3y/009）。注意礼仪里的对经/叠句本来就重复，所以只算连续重复或同一长行≥8 次。第三轮完成后要对 `--tag z` 跑一遍，并抽看告警块。

## 5. 当前数字（2026-12-03，第三轮未并入前，`public/data/missale/proper/readings/report.json`）

- 块 6074；有拉丁的出处键 **2095 / 2428（86%）**。
- 读经：strict 614、loose 98、range 15、manual 1、**无拉丁 188**（中文无法解析出处 79）。
- 福音：strict 408、loose 35、range 2、manual 2、**无拉丁 24**（中文无法解析 64）。
- 答唱咏/圣歌：strict 574、approx 184、psalm-only 16、**无拉丁 60**。**这 60 种全部是“拉丁有该咏号但选段不同”**（中文通行本与拉丁 1977 版选的节不同），只记原因、不补。
- 欢呼：nums 146、无拉丁 61，另 **577 条中文本身无出处**（拉丁无法按出处取；原因只记录）。
- 读经缺口原因：拉丁里根本没有该书卷 9（Iud 3、Cant 2、Philem 3、3Io 1）；有书卷但同章没有块 60（页缺，第三轮应补上一部分）；其余是两版选段/划分不同。
- Colab 计算单位：200 → 179.21（至 2026-12-03 16:45，第三轮预计再用约 8–10）。

## 6. 第三轮 OCR 与“OCR 完成后”

**运行机制（不要乱动）**：Colab 会话 `rml-ocr`（T4，约 1.32 单位/小时）；OCR 脚本 `scripts/missale/colab-rml-ocr.py` 在 **Colab 内核里前台执行**（本地后台“持有进程” `colab exec` 挂着，启动脚本 `colab-start-holder.ps1`，日志 `out/rml1977/colab-holder.log`）；脚本每完成一块更新 VM 上的 `/content/out.tgz` 与 `/content/ocr.log`。本地计划任务 **`RML-Colab-Sync`**（每 5 分钟，脚本 `colab-sync.ps1`）只用 `colab sessions`/`colab download`（内核忙时 `colab exec` 会排队，所以不用）：下载 ocr.log 判断进度、下载 out.tgz 解到 `marker/`、持有进程不在且日志超过 20 分钟没更新才重启持有进程、86 块齐后 `colab stop`。任务配置 `out/rml1977/colab-job.json`（`chunks/tag/vols/expected`；现为 `chunks-gap3.json`、tag `z`、expected 86；**跑别的轮次先改这个文件**）。已验证：本地持有进程掉线后内核里的脚本仍继续跑。

**周期性检查提示词（CronCreate，只读，每 30 分钟 `23,53 * * * *`）**：读 `colab-sync.log` 末 3 行；数 `marker\vol1z..vol4z` 的 md；`colab download /content/ocr.log` 取 VM 日志末 3 行；`colab sessions`、`colab usage`；估算剩余（剩余块数×约 4–5.5 分钟）；会话不在则只汇报并请用户决定；86 块齐且会话已释放则汇报完成并删除该定时检查、`Disable-ScheduledTask RML-Colab-Sync`。

**OCR 完成后（86 块齐 + 会话已释放）**：
1. `colab sessions` 确认无残留；`Disable-ScheduledTask RML-Colab-Sync`；`colab usage` 记余额。
2. `node scripts/missale/rml-ocr-qc.mjs --tag z`，对照 §4.5 基线，抽看告警块。
3. `node scripts/missale/rml-clean.mjs --suspects`，读 `report.json`，与 §5 的数字比较并汇报；**抽查新增的 psalm-only/approx/range 匹配**（中文出处 ↔ 拉丁出处）。
4. 检查灰日 `?date=2022-03-02`（读经二 格后 5:20—6:2 现缺拉丁）与 Ap 相关读经是否补上；看 `rml-chap-candidates.json` 有无新候选（读过拉丁正文再写入 `rml-ref-manual.json`）。
5. 继续可疑词校对（§4.4）；更新 `progress.md`（新条目放在最上面）与本文件；`npx vitest run features/missale`；`pnpm run build`；本地静态服务 `node artifacts/scratch/serve-gzip.mjs dist 4791` + 无头 Edge `--headless=new --dump-dom`（取页面真实内容）或 `--screenshot`。

## 7. Colab 经验（走过的弯路）

- **环境 5 分钟装好**（每个新会话都要重装）：`pip install marker-pdf==2.0.0 surya-ocr==0.22.1`（torch 不降级）；**llama.cpp 用 conda-forge 预编译 CUDA 12.9 版** `micromamba create -p /content/llcpp -c conda-forge "llama.cpp=10751=cuda129*"`（自己编译 CUDA 版在 2 核 VM 上要两小时以上且浅克隆构建号会错；Linux 官方无 CUDA 预编译包；Vulkan 版在 T4 上找不到设备）；GGUF 模型 `datalab-to/surya-ocr-2-gguf` 下到 `/content/hf-cache`。安装用后台脚本 `/content/setup.sh` + 下载 `setup.log` 看进度（`colab exec` 默认 **30 秒无输出就断开**，长任务必须后台跑）。
- **重开会话**：`colab usage` → `colab new -s rml-ocr --gpu T4` → 写 `/content/setup.sh` 后台装环境 → `colab upload` `chunks-gap3.json`、`colab-rml-ocr.py`、4 个 PDF 到 `/content/rml/` → 等 `SETUP_DONE` → `pwsh scripts\missale\colab-start-holder.ps1`（已下载的块自动跳过）→ `Register-ScheduledTask RML-Colab-Sync`（5 分钟）。这些命令在本会话里验证过多次，可照抄 `progress.md` 里的写法。
- **会话被服务器端提前结束**发生过两次（第一次约 1.5 小时、第二次约 4.8 小时，`colab log` 只有 `EVENT: session_terminated`，原因未明；第一次推测与“内核空闲”有关，改成前台执行后仍发生过一次）。所以同步间隔要短（5 分钟），丢失最多 5 分钟的结果。若再频繁被结束，转本地跑（约 5–7 小时）。
- **持有进程首次启动偶发 “Connection was lost”**：清掉残留的 `colab exec` 进程后重启一次即可（同步脚本已有“清残留再重启”的逻辑）。块偶尔很慢（曾有 899 秒），先等，不要急着重启。
- `colab exec --env` 设的环境变量会留在内核里（曾因残留的 `RML_ONLY` 导致脚本空跑），脚本已显式清掉。

## 8. 已知问题 / 待办

- 读经：复活前夕等多篇读经只按位置分组，交错顺序未还原；两家中文列表不一致的日子（如圣周六 Taiwan 与万有真原）“台”“万”的台次对应是按序号推的，可能错位；福音书名自动选定后用户无法手改；欢呼按数字匹配无书名校验；页面里长式/短式福音只显示中文说明，拉丁长短式未处理；手机、亮色、打印未验证；拉丁文仍有残留 OCR 错字（明显乱码约 0.06%，另有不在词表的词）。
- 专有经文：圣周五（苦难礼仪）、复活前夕专有部分、`natfer:D:post` 并入主格式、追思已亡三台未做；颂谢词仍走原 `praefatio.ts`；选项文字里共同篇参照带印刷页码；`post2002.json` 的 pending（纳雷克的额我略、阿维拉的若望、希尔德加德官方附件是扫描件，可用 Colab/Marker OCR；玛尔大等只有二手转录，不用）。
- 圣周/年表：普世日历与中文移日（升天、圣体、主显）并存，页面按普世（周四/1 月 6 日）排；中文按各自当日条目取读经。
- 另有无关的小改动：时辰礼仪万有真原版诗篇 47(48)“又打的女子”已改为“犹大的女子”（`scripts/liturgia-horarum/zh-text-fixes.json` + `apply-zh-text-fixes.mjs`，重新生成 zh 数据后须再运行一次）。

## 9. 常用命令

```powershell
# 专有经文整体重跑（改了 parse-missal-la / select-* / index-zh 之后）
node scripts\missale\parse-missal-la.mjs
node --experimental-transform-types --no-warnings scripts\missale\index-zh.mjs 2021-01-01 2036-12-31
node --experimental-transform-types --no-warnings scripts\missale\build-proper.mjs
# 读经
node scripts\missale\rml-clean.mjs [--suspects]            # parse-rml → rml-spell → build-readings
node --experimental-transform-types --no-warnings scripts\missale\build-readings.mjs   # 只重做装配
node scripts\missale\rml-ocr-qc.mjs [--tag z]
node scripts\missale\index-readings.mjs 2021-01-01 2036-12-31 --list 40   # 中文出处 ↔ 拉丁块统计（必须给日期范围）
npx vitest run features/missale
pnpm run build      # 约 3 分钟
```
`select-*/index-zh/build-proper/validate-la/build-readings` 需 `node --experimental-transform-types --no-warnings`（`calendar.ts`、`readings.ts` 含 TS 语法）；`parse-*.mjs`、`rml-*.mjs`、`index-readings.mjs` 不需要。Node **构建链**上的脚本不能引用 `.ts`（Cloudflare 的 Node 22.16 不能直接跑 .ts）；这些离线脚本不在构建链上。

## 10. 文件地图

- 脚本 `scripts/missale/`：专有经文 `parse-missal-la / select-la / select-sanctis / select-mass / match-sanctis / index-zh / build-proper / validate-la / refs / parse-wanyou / parse-taiwan / wanyou-scrape / taiwan-scrape / extract/build-post2002`；读经 `parse-rml / rml-psalm / rml-spell / rml-clean / rml-ocr-qc / build-readings / index-readings / rml-pages.py / rml-marker.ps1`、人工表 `rml-spell-manual.json / rml-spell-reviewed.json / rml-ref-manual.json`；Colab `colab-rml-ocr.py / colab-start-holder.ps1 / colab-sync.ps1`（旧 `rml-watchdog.ps1` 仅本地用，任务已删）。
- 数据 `public/data/missale/proper/`：`days/<年>.json`、`forms/<组>.json`、`index.json`、`report.json`（专有经文）；`readings/{days/<年>.json, index.json, <书卷|ps|al>.json, report.json}`（读经；`days` 里每家中文各列当日各台 `[{n?,s:[{slot,key,alt?}]}]`）。
- 前端：`features/missale/{proper.ts,readings.ts,calendar.ts,dayContext.ts,praefatio.ts,…}`（测试 `proper.test.ts / readings.test.ts / rmlPsalm.test.ts / rmlSpell.test.ts`）、`components/missale/{ProperText,ReadingText,DayChoice,OrdoItems}.vue`、`pages/missale-romanum/index.vue`。
- 资源 `resources/missale/`：`ordo-missae.txt`（含 slot 定义）、`praefationes.txt`、`benedictiones.txt`、`post2002.json`。
- 临时（未入库）：`artifacts/scratch/`（`serve-gzip.mjs`、`dom/` 的页面 DOM 抓取、`shots/` 截图），`scripts/missale/out/`（全部抓取/OCR/解析产物，含 `rml1977/` 的 PDF 与 md，约数百 MB）。
