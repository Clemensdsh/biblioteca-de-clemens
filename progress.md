# 项目当前状态与交接

更新：2026-11-20。唯一当前状态入口；进入新会话先读本文件，按需读取所链接材料。状态随工作改变，操作前重新检查 Git 和文件；详细历史见 `docs/HISTORY_MIGRATION_REPORT.md`。
> **2026-12-01 罗马大日课：圣咏标题与晨/晚经赞美诗（未提交，未浏览器验证）**：①思高把标题并入第 1 节，拉丁（DO）没有：此前仍带标题的 登圣殿歌。（诗 119–125、133）、达味作。（137）、达味的诗歌，交与乐官。（138）已删（esources/officium1962-psalms-zh/psalms/NNN.json：有 zh 的去前缀，自动取流的加 rom），重跑 psalms-zh-build.mjs；全 150 篇扫描无其他残留（rtifacts/scratch/psalm-titles.mjs 可复查）。②Iam lucis（晨经）、Te lucis（晚经）赞美诗中文按用户提供的 Gemini 修订版重写（ixedPhrasesZh.mjs 的 PRIMA_ZH、COMPLINE_MORE_ZH）。vitest psalmsZh/fixedPhrasesZh/prima1962 通过；eatures/officium1962 整体有原有的 workspace 测试失败（未核是否与本次无关）。generate-prima1962-data.mjs 第 564 行的标题剥离仍保留（圣人录用）。
> **2026-11-29 晨经（Prima）固定部分补译与两组件统一（已提交推送）**：`fixedPhrasesZh.mjs` 新增 `PRIMA_ZH`（Iam lucis 赞美诗 19 行新译、短答咏与十个季节的 ℣、Exsúrge/Líbera、会院日课 Kýrie/Réspice/Dirígere、晨经集祷经与 Per eúmdem/Qui tecum 结语、Concéde/Réspice/Christus factus est、亡者 Súpplices、Pretiósa/Sancta María/Deus véniæ、礼规说明）和 `PRIMA_ANTIPHONS_ZH`（圣人录原有对经搬到 `features/officium1962/antiphonsZh.mjs` 共用，另新译 23 条节日专用对经）。圣人录生成脚本对 Pretiósa、会院日课、集祷经、短答咏、赞美诗各节改读共用文件（“祂”改“他”），`MartyrologyPrima1962.vue` 的 Et álibi 与 Triduum Christus factus est 也改读共用文件。1962 页面：晨经除殉道录正文（约 3550 行，应接新礼殉道录）和出处/标题行外已全有中文（`artifacts/scratch/hour-missing.mjs prima` 可核）。同日其他改动：礼规行与 `{…}` 行内礼规的中文按红色斜体显示（`LiturgicalBlockRenderer.vue`、`psalmsZh.ts` 的 `rubric` 片段；开发服务改文件后须重启才生效）；Quicumque 改以 Denzinger 中文版为底；Dóminus nos benedícat 回到“愿上主降福我们，保护我们免于一切凶恶……”。**未验证**：浏览器实看晨经页（1962 与圣人录）；新译未经拉丁文专家复核；`pnpm run build` 与相关 vitest 通过。**下一步**：辰时/午时/申初固定部分（三首赞美诗、短章、短答咏、短句），赞美经/申正周内固定部分，集祷经结语，赞美诗翻译方案（逐行直译、不押韵；用户如有歌本译法则在其基础上按行重排），殉道录正文，夜课读经。统计（2026 年各时辰无中文的不同拉丁行）：夜课约 1.18 万、赞美经约 3300、申正约 2800、辰/午/申初各约 700。
> **2026-11-29 晚经固定部分补译（已提交推送）**：`fixedPhrasesZh.mjs` 新增 `COMPLINE_MORE_ZH`：Orémus（全站通用“请大家祈祷。”）、Convérte nos ℣℟、Te lucis 赞美诗 12 行、八条圣咏对经与 Allelúja 对经、复活期式短答咏/短句/西默盎对经、Vísita 祷词（据时辰礼仪改写，带注）、亡者晚经祷词（Propitiáre、A porta ínferi/Erue）、圣周三日的 Christus factus est。`artifacts/scratch/hour-missing.mjs [hour]` 可列出某时辰 2026 全年仍无中文的拉丁行；晚经现仅余礼规说明与出处/标题行（Gloria omittitur、Examen conscientiæ…、Et sub silentio concluditur 等，未译）。已重跑 psalms-zh-build；新译未经拉丁文专家复核。
> **2026-11-29 罗马大日课固定小句与祝福词中文（1962 日课与圣人录第一时辰经共用；未提交、未上线）**：新文件 `features/officium1962/fixedPhrasesZh.mjs`（+ `.d.mts`、`fixedPhrasesZh.test.ts` 5 项）是**唯一译文源**，改译文只改它：`scripts/officium1962/psalms-zh-build.mjs` 并入 `psalms-zh.json`（无注释者进 fixed，有注释者进 canticles 且排在注释池末尾以免打乱旧编号）；`scripts/generate-prima1962-data.mjs` 与 `MartyrologyPrima1962.vue` 的 Jube/Dies et actus 改读同一份（已重跑两个生成脚本：`public/data/prima1962/{fixed-texts,translation-status}.json`、`docs/prima1962-translation-report.md`、`resources/texts/prima1962-variable-texts-bilingual.txt` 只改了中文；`manifest.json` 已还原，因 vendored DO 的 commit 与原数据不同但拉丁相同）。**已译**：Jube Dómine/domne、Tu autem、Laus tibi、Absolutio ×4、夜课三夜班各祝福词（含圣人式 ipse/ipsi/ipsa/ipsæ 与贞女/会父）、福音前祝福 ×4、圣母祝福 ×3、Dies et actus、Noctem quiétam（原译）、Benedícat et custódiat、Divínum auxílium（祝福与应答两式）、Adjutórium nostrum/Qui fecit、Benedícite/Deus、旧式 Confíteor、Misereátur（原译）、Indulgéntiam、亚大纳削信经 40 行＋标题、圣母终祷四首的 ℣℟ 与集祷经（Grátiam tuam、Deus qui salútis ætérnæ 两式、Concéde、Deus qui per resurrectiónem、Omnípotens sempitérne）及 Post partum 相关行。取材：Grátiam tuam 取香港本、Regína cæli 祷词按通行的复活期译法（非站内现有文本）并配 1962 结语；Misereátur/Jube domne/人名（若翰、伯多禄、保禄）同《感恩祭典》；时辰礼仪数据里没有的（几乎全部）按拉丁新译，术语与时辰礼仪一致（Dóminus＝上主、persóna＝位格、Trínitas＝圣三）。**译法取舍（请用户定夺）**：①Quicumque 用“公教”“位格”“本体”“无量”，他称一律“他”（旧译用“祂”“公教会”“实体”“无限”）；②Dóminus nos benedícat 沿用时辰礼仪“愿全能的天主降福我们，保护我们免于灾祸，引领我们到达永生”，圣人录原译“愿上主降福我们，保护我们免于一切凶恶”已被替换（拉丁无“全能”，如要更贴拉丁可改回，一处改 `PRIMA_ENDING_ZH`）；③Jube Dómine 仍“上主，求你降福”；④Confíteor 的“荣福”“弥额尔”“若翰洗者”用法。**验证**：`psalms-zh-build.mjs` 正常、`vitest run features/prima1962 features/officium1962/psalmsZh.test.ts presentation.test.ts fixedPhrasesZh.test.ts` 通过、`pnpm run build` 成功；`artifacts/scratch/fixed-coverage.mjs` 对数据块逐行核对：目标类别（Absolutio/Benedictio/Jube/Divínum/Confíteor/Indulgéntiam/Quicumque 块 43 行/圣母终祷块）全部有中文，与 HEAD 相比 fixed +91、canticles +4、无删改。**未验证**：浏览器实看两个页面；译文未经拉丁文专家复核。**未做**：集祷经结语（Qui tecum vivit…、Per eúmdem Christum…等）及各集祷经正文仍无中文，因此周六圣母日课的 Deus qui salútis 集祷经中文止于冒号；Alma Redemptóris 圣诞期版的前两行拆行、Lectio 之外的 Cistercian/Dominican/Feria 3L 祝福词集（rubrica brevis 等）未收；圣人录页面其余小句（Orémus、Dómine exáudi、Kyrie、天主经等）仍是组件内/生成脚本里的原译，尚未并入共用文件。

> **2026-12-01 周年瞻礼经 PDF 第 275–317 页（张 252–294）续入站（未提交、未推送、未上线）**：接 11-27 批次。新增 8 篇瞻礼文章 `pages/posts/<slug>/index.md`：聖神降臨第一副（feria-ii-pentecostes）、第二副（feria-iii-pentecostes）、天主聖三（sanctissima-trinitas）、耶穌聖體（corpus-christi）、耶穌聖心（sacratissimum-cor-iesu）、聖類思公撒格（sanctus-aloisius-gonzaga）、聖若翰保弟斯大誕日（nativitas-ioannis-baptistae）、耶穌寶血（pretiosissimus-sanguis，含朝拜聖血爲補欠誦）；同样内容按书序插入 `pages/annual-feasts/index.md` 的“補贖誦”段之前（接在聖神降臨之后）。本批文本全部由本人对照原图转录（Gemini 弃用），用户提供的复核意见已并入（頻籲、妙繇、益、啓/應 误印等；其余存疑处文中以（…）注出）。litany 补全：每条“啓”配“應”；开篇 Kyrie 应答为“基利斯督矜憐我等、天主矜憐我等。”；页末集中印出的应答按栏位归位。附带修正：已发布的聖神降臨、尋獲十字聖架、聖若望臬玻莫三篇及总页中的“贖世天天主子者”→“贖世天主子者”（原转录笔误）；欽敬聖體仁愛經正文取自总页原文。**未做**：聖母往見聖婦依撒伯爾（PDF 317 起）及其后尚未转录，故未成文；已发布的旧篇（聖神降臨、建定聖體大禮等）中天主聖神禱文开篇 Kyrie 与耶穌聖體禱文尾部仍是旧生成结果，如需统一要用新版脚本重新生成。**验证**：`pnpm run build` 成功；dist 中新文章与总页含新内容、无“正文待補”；未在浏览器看页面。脚本 `Q:\文库\文献翻译\周年瞻礼经1948\ocr-scripts\build_site.py` 已更新（输出 `ocr-work\site-out2\`）。

> **2026-11-27 周年瞻礼经 PDF 第 92–275 页（张 69–252）整理入站（未提交、未推送、未上线）**：底本为 1948 年《週年瞻禮經》扫描本（无文字层），Gemini 初稿 + 人工逐页对图校订/转录；文本在 `Q:\文库\文献翻译\周年瞻礼经1948\ocr-work\txt-final\`，转换脚本 `ocr-scripts\build_site.py`，输出 `ocr-work\site-out\`。新增 27 篇瞻礼文章 `pages/posts/<slug>/index.md`（恭敬聖家→聖神降臨，分类“汉文馆/周年瞻礼经”），同样内容按书序插入 `pages/annual-feasts/index.md` 的“補贖誦”段之前（原文件备份 `site-out\index.md.before`）。书中省略的标准单元（五拜禮…大悔罪經、七祈求、已完工夫、五謝禮、向天主耶穌誦、聖母德叙禱文等）按站内现有文本或 OCR 对应页补全；啓/應 展开成逐对。标点按原书保留（站内既有部分已改用“，”，未统一）。**未做**：PDF 第 275 页起（聖神降臨第一副瞻禮至书末）尚未 OCR；三王來朝之前三篇未单独成文；目录页未加链接。**验证**：`pnpm run build` 成功，三个产物页含新内容、无“正文待補”；未在浏览器看页面，未对文章逐字复核（启发式处：啓/應 归属、折行合并、栏序存疑处，OCR 文本里有 〔?〕/〔注〕）。


> **2026-12-01 时辰礼仪（未提交，未浏览器验证）**：①拉丁礼仪提示 `<p class="rubric">`（如“In fine huius cantici non dicitur Glória Patri.”）原无样式，`LhHour.vue` 补上红色斜体小字（`.rubric`、`.rubric-always-display`，其中 `.normal` 保持正体）；中文改“此圣歌结尾不念圣三光荣颂。”（`rubricsZh.ts` 两处，含“下一时辰…《光荣经》”一条）。②宗徒共同篇诵读日课赞美诗（O sempitérnæ cúriæ，块 `0d494ef6c1b3f1f6` 第 1 行）：两版中文原是“大圣玛窦”赞美诗＋“或：”＋另一首改编诗串在一起，与拉丁不对应；（此条已作废：该自译已回退，见上方 2026-12-01 串联条。）**遗留**：“这是天上的日子…”（复活期赞美诗）等四处中文同样含“或：”串联，未处理。vitest liturgiaHorarum 72 项通过。③`LhHour.vue` 新增 `zhBody`/`paschalNote`：夜祷忏悔式（中文取自弥撒忏悔词）去掉“主祭：/信友：/全体：”前缀；对经末“（复：阿肋路亚）”按该行拉丁是否带 allelúia（复活期版本的块）：有则中文改为“，阿肋路亚。”（拉丁几次就几次，至多三次），无则去掉（数据文件未改；未浏览器验证）。
> **2026-12-01 时辰礼仪：串联（读经+对答咏）清理；并回退自译赞美诗（用户规则：一切中文只取官方文本，不得自译，页面不得出现“本站据拉丁文直译”）**：①**已回退**宗徒共同篇诵读日课赞美诗（O sempitérnæ cúriæ，块 `0d494ef6c1b3f1f6` 第 1 行）的拉丁直译：`zh-hand-fixes.json` 恢复到只含 11/24 殉道者两条；该行现由 `repair-hymns.mjs`（`SEGMENT` 取“或：”后的第二首“基督的使徒，圣城的基础和栋梁……”，官方文本，两版）取出，标 `s`（文本不对应），不再显示“玛窦”那首。仓库里已无“本站据”字样。②新 `scripts/liturgia-horarum/repair-readings.mjs`（在 repair-hymns 之后运行，幂等，列表写 `artifacts/scratch/readings-fixed.tsv`）：香港本诵读日课读经行的中文把“對答詠”和“或＋另一篇读经”串在读经后面（157 行），而拉丁的答唱咏是另一行 `…#R`，页面因此重复显示答唱咏；现读经行只留读经正文；答唱咏行原本是别的答唱咏（经文出处数字重合不到一半）或缺失的 6 处，用被串入的那段补上（如复活前夕的格前 15）；“或”后的另一篇读经丢弃（拉丁在另一版本里；仅 1 处）。③**未处理的“或”**：万有真原晚祷祈求（SCPM_vPROSBY，拉丁也有 Vel:，对得上）、香港本两处集祷经后的“或＋另一集祷经”（拉丁只印第一篇，中文本自有，保留）。④**用户规则（2026-12-01）**：时辰礼仪中文正文一律只取官方文本，不得自译；仅礼仪提示（`rubricsZh.ts`，纸本里也是自编、与拉丁对不上）不属于正文，可自译，保留。
> **2026-12-01 时辰礼仪：赞美诗修正——不置空，改标“文本不对应”（已提交推送；取代下一条里“置 null”的做法）**：与用户核对后决定“拉丁文和中文各管各的”（符合中文项目 `DECISIONS.md` 2026-11-04：中文本自有而与拉丁不是同一首的赞美诗并排显示并注“文本不对应”，不隐藏）。`repair-hymns.mjs` 现在对共用同一段中文的多首拉丁诗，**KEEP 表内的保留为译文（kind `t`）**，其余把该段中文标为 kind `s`（页面在中文栏上方显示“〔文本不对应〕”），不再置 null；中文串到下一段的截断、“或：赞美诗”按拉丁取一首照旧；分组键忽略标点（香港本与万有真原标点不同）。结果：两版共 225 行标 `s`。**9/15 痛苦圣母已核实**：HKDLC 网站与纸本一致，中文只有一首“圣子高悬十字架上……”（7 节×3 行，是 Stabat mater 前半的缩译，内容对应拉丁诵读日课的 Stabat mater dolorósa，不对应晨祷 Eia mater 与晚祷 Virgo vírginum），中文本把它用在晨祷和晚祷，诵读日课用通用的“天降鸿恩”（译自 Quem terra pontus）；拉丁则把 Stabat 拆成三个时辰各一份。故三个时辰中文与拉丁都不逐时辰对应，现均并排显示，晨祷、晚祷与诵读日课的中文栏都带“文本不对应”。香港本的这些中文来自 HKDLC 网站《每日颂祷》网页（`Q:\文库\新礼拉丁日课进度\zh\sources\hkdlc\<日期>\*.html`，Big5 编码），不是纸本，但内容与纸本一致。**另发现一处数据问题**：9/15 晚祷页顶部漏出内部提示文字“装配状态：needs_review [{'source_file': 'sv_sep.htm', 'anchor': '15SEP_POPIS' …”（块内 `<p class="warn">`，progress 里记过无染原罪节三处，实际范围更广，已处理：全库共 17 处、7 个文件含此 <p class="warn">，LhHour.vue 用 CSS 隐藏 .lh-text .warn，数据未改；9/15 晚祷页已看过消失）。
> **2026-12-01 时辰礼仪：赞美诗中文与拉丁不对应的系统清理（已提交推送；构建通过，9-30 晨祷页看过无报错，未逐篇人工复核）**：新 `scripts/liturgia-horarum/repair-hymns.mjs`（在 `repair-zh-pairing.mjs` 之后运行，幂等，写回 `zh/fixes.json`；被淘汰的行记在 `artifacts/scratch/hymn-nulled.tsv`）。三类问题：①中文串到下一段（赞主曲、“--cd start--”）：在赞美诗末“阿们”处截断（19 处）；②“或：赞美诗”两首相连：按拉丁取对应的一首（8 处；Hic est dies 取前一首、Lætáre cælum 取后一首，香港本无后一首则无中文）；③**同一段中文配了多首不同的拉丁赞美诗**（扫出 43 组，`artifacts/scratch/hymn-dups.mjs`、`hymn-groups.mjs`）：只保留我认定是其译文的拉丁诗（脚本里 `KEEP` 表约 25 首：Te lucis、Nunc Sancte、Rector potens、Rerum Deus tenax、A solis ortus、Christe pastorum caput、O sator rerum、Fulgéntis auctor、Sol ecce lentus、Iesu corona vírginum、Doctor ætérnus、Rex gloriose mártyrum、Urbs Ierúsalem、Ave maris stella、Quem terra pontus、O gloriosa dómina、O sancta mundi、Agnóscat omne、Ad cenam Agni、Aurora lucis、O nata lux、Exsúltet cælum、Te sæculórum príncipem、Antra desérti、Hic est dies），其余置 null（两版共 221 行，约 100 首拉丁诗）；null 行由 ocr-commons 补中文（若有），否则页面在对照栏写“〔此处暂无与拉丁文对应的中文赞美诗〕”（整块无中文时仍是“中文本无此部分”）。**判断依据是我读拉丁首节与中文首节，不是机器比对，请懂拉丁文者抽查**；拿不准的组一律置 null（宁缺勿错），可能误删的有：牧者/圣师共同篇“基督，天父的圣言，圣徒的伟大君王”（9 首拉丁）、“耶稣，万民的善牧”（Vir celse 等）、“今逢贞女的庆节”（3 首）、圣家、大天使、护守天使、各圣母诗（Beata Dei génetrix、Præclára custos 等）。要恢复某首：把它的前三个词（去重音）加进 `KEEP`，重跑 repair-zh-pairing 与 repair-hymns。**另发现**：Stabat mater（Beatæ Mariæ Perdolentis）的拉丁配了“天降洪恩”，而正确的中文“圣子高悬十字架上，慈母倚立心忧苦”被配在 Eia mater/Virgo vírginum 上，现均置 null；正确中文其实存在，可改配回 Stabat（未做）。**人名**：标题专用赞美诗中的圣人名已逐条对照所属庆日，22 处全部相符；共同篇里的“圣○○”已由 nameSlots 覆盖，剩余只有正文本有的名字（如 Ætérne rerum cónditor 的圣伯铎，拉丁有 Petrus）。未做：只配了一首拉丁诗、但并非其译文的情形（只能靠人读）。`LhHour.vue` 新增 `hymnWithoutChinese`。
> **2026-12-01 时辰礼仪：“可选部分取自 通用/平日”开关（已提交推送；构建通过，11-25 晨祷截图看过版式，点按切换未实机点过）**：`LhHour.vue` 对带 `feria:all` 的时辰显示按钮“通用部分 / 平日部分”＋下拉“仅个别部分取自平日…”（feria:hymn 等单项），其余 `alt:*` 版本放在另一个“其他可选”下拉（首项“不改用”）；无 feria 标签的时辰仍是原来一个下拉。`build-data.mjs` 已实跑（临时目录，无中文源）：cels/years/titles/common 与现有数据逐字节一致。\n> **（前一条）2026-12-01 时辰礼仪：版本打标签**：`scripts/liturgia-horarum/version-tags.mjs`（标签表唯一来源，幂等；`--check` 只查）按 label 给 `cels/*.json` 每个 `versions[]` 写 `tag`：`default`、`feria:all|hymn|reading|preces|gospel-ant|inv-ant`（纪念日的全部/单项取自平日）、`alt:<种类>`（序经圣咏/对经、赞美诗、天主经引言、简短祷文、另一组祷文、结束式、日间祷圣咏、主日夜祷、圣咏及对经、短答咏）。已写入全部 2446 个 cel，无未识别标签；`data.ts` 的类型加 `tag?`；`versionTags.test.ts` 4 项（每个版本有标签、每时辰恰一个 default、纪念日诵读/晨祷有 feria:all、单项只与 all 并存）。**缺口核查**：诵读日课/晨祷缺 `feria:all` 的纪念日只有全篇专用的三种（周六圣母、耶稣圣名、守护天使），正常；晚祷缺 `feria:all` 的是周六和大节日前一晚（该晚是次日第一晚祷，无纪念日晚祷），正常，2026 年逐日核过。白天时辰与夜祷本无此选项。`build-data.mjs` 现在写 cels 时调用 `tagCelebration`（标签在算文件名哈希之后加，文件名不变；遇无标签的新 label 会报错，须先在 version-tags.mjs 补规则）；对现有 2446 个文件逐字节比对一致。build-data 本身未实跑（缺导出源）。
> **2026-11-30 时辰礼仪：将临期第一主日拉丁与中文对经不对应——用户决定保持现状**（拉丁分甲乙丙年、中文每主日一条不分年，各自符合规定；数据未改，scripts/liturgia-horarum/zh-hand-fixes.json 只留 11/24 两条空置，epair-zh-pairing.mjs 写 fixes.json 时合并它）。
> **2026-11-30 时辰礼仪：拉丁礼仪提示（斜体红字）的中文翻译（未提交，未浏览器验证）**：新 eatures/liturgiaHorarum/rubricsZh.ts（+ .test.ts 4 项）：按拉丁原文（去标记、压空格）查 58 条译文；LhHour.vue 的中文/对照视图在中文栏用既有 .lh-zh-rubric（斜体红字）显示：整行只有礼仪提示且无中文的行直接显示；夹在圣咏/圣歌/答唱/祷词/Te Deum 等有中文的行里的单条提示，按拉丁位置放在中文前或后；纯拉丁视图不变。未译：xxx（源数据占位）、行内的 (Vel: … ) 括号、(Ad Christum) 行内标记、每行有多条提示的亡者赞美诗（Pro uno defuncto 等）、Ant./N./R./*/† 等符号。译文为自译，宜用户核对。测试：itest run features/liturgiaHorarum 72 项通过；list-rubrics.mjs、list-rubric-rows.mjs 可列出数据中的提示。
> **2026-11-25 时辰礼仪：共同篇里写死的圣人名改为当日圣人（未提交）**：症状是 11-25 圣加大利纳晨祷赞美诗出现“你召唤圣女思嘉追随你的芳踪”。原因：万有真原/香港本的中文取自某位具体圣人的日子，共同篇（贞女、牧者等）的赞美诗、祷词、序经对经里带着那位圣人的名字（本页原有的“聖○○”机制只覆盖扫描本补的几处）。修复 `features/liturgiaHorarum/nameSlots.ts`：按固定句式（“在此牧者圣X的庆节”“请垂视圣X的转求”“欣逢/今逢圣X的庆节”“今天在这圣X的庆节”“圣女思嘉追随/是贤慧明智的贞女/的庆节”“圣女采琪（则济利亚）”“聖亞加大/若撒法……见证”）把人名挖成“圣○○”，`LhHour.vue` 的 `named()` 再填当日圣人（`saintNameZh`，无圣人则留空白）；两版（万有真原/香港本）都处理，数据文件未改。校验：`artifacts/scratch/scan-names.mjs`（全库找名字）、`verify-slots.mjs`（全库列出被改的 48 种行，已逐条看过）；`features/liturgiaHorarum/nameSlots.test.ts` 4 项 + `data.test.ts` 通过。**第二轮**：祷词（“圣女思嘉是贤慧明智的贞女”“童贞圣女X的庆节”）、序经对经“今天在这…的庆节”、博士圣母谢主曲对经“圣热罗尼莫”只在该行拉丁有“N.”（sanctæ/sancti/beáte N.）时才挖空（`blankSaintNames(text, latin)`，`LhHour.vue` 传 `row.la`）；拉丁无 N. 的行（如 Mirábilem Deum…）不动。`saintNameZh(main, hant, blessed)` 第三参数允许“真福”开头，页面已传 true；但数据里目前没有真福日（名称表无此类条目），属预留。祷词里其他含 N. 的行（教宗、主教）中文本来就空，未涉及。时辰礼仪页默认显示改为中拉对照（原为纯拉丁；已存的显示选择仍优先，含“拉丁”）。`pnpm run build` 通过。**未验证**：浏览器实看线上。**已知遗留**：① 句式清单只覆盖扫描到的；新出现的需加规则。② 数据里有中拉不对应：贞女殉道者赞美诗（块 3e71…）、殉道者赞美诗（8f70…）万有真原中文配的是别的赞美诗（牧者诗等）；宗徒共同篇赞美诗中文是“大圣玛窦”专属；序经对经“Mirábilem Deum…”配了“今天在这…的庆节”的中文。**未改**，需另查。③ `saintNameZh` 只认“圣”开头，真福日会留“圣○○”空白。
> **2026-11-25 罗马弥撒经书排版与按礼仪日取舍（未提交）**：中拉逐行对齐、主祭/信友/执事分版式、默念/可选/基督的话标记、垂怜经随忏悔词自动隐藏、福音由执事或主祭（“有执事”开关）、福音书名可选、颂谢词与感恩经的 N. 按当日圣人补全、感恩经默认第二式并对第三/四式给不宜提示、感恩经第一式节日插句与追思段按礼仪日显示。详见下节「2026-11-25 罗马弥撒经书」。
> **2026-11-24 站内点击跳转卡死修复**：症状是点组件或文章没反应、只能右键新标签页打开。原因：站内跳转要先下载目标页的 JS chunk；部署后旧标签页请求的旧 chunk 在 Cloudflare Pages 新部署里不存在（返回 404 text/html），vue-router 静默中止跳转（已在线上用拦截 404 复现）；另有大 chunk（圣人录两页各约 1.3 MB、长文章 60–150 KB gzip）在慢网络下长时间无反馈。修复 `features/site/navigationRecovery.ts`（由 `setup/main.ts` 挂上）：跳转代码加载失败或 8 秒未完成即直接打开目标地址（服务端预渲染 HTML）；0.3 秒后显示顶部进度条；首屏不处理、同一地址 15 秒内不重复，防循环。验证：本地模拟“页面打开后又部署”（chunk 改名并改引用）后点击，0.5 秒打开新页；正常跳转仍 0.3 秒；模拟 chunk 一直 404 时不循环。工具 `artifacts/scratch/nav-test.mjs`（BLOCK=/STALE= 两种模拟，未入库）。**未做**：圣人录等大 chunk 本身的瘦身（可改为数据按需加载）。
> **2026-11-24 新组件「罗马弥撒经书」（已推送上线）**：新礼弥撒常规、颂谢词、隆重降福中拉对照，日期挂钩礼历。**接手先读 `docs/missale/MISSALE.md`**（最终目标、现状、底本、格式、续做次序）；过程记录见下节「2026-11-24 罗马弥撒经书：弥撒常规框架」。
> **2026-11-24 加载速度（已提交 `b857558` 并推送 main，由 GitHub Actions 部署；线上未核对）**：罗马大日课与时辰礼仪加载慢的修复，见下节「2026-11-24 两个日课页加载提速」。
> **2026-11-20 晚最新**：显示层整理、固定句/圣母对经中文、圣经读经（小读经 363 条）中文、读经分组流水线见文末「2026-11-20 罗马大日课显示层整理」及其后三节；夜课圣经读经（约 4100 行）、集祷经尚未做。

## 2026-11-25 罗马弥撒经书：排版改版与按礼仪日取舍（未提交；格式说明见 resources/missale/ordo-missae.txt 文件头与 docs/missale/MISSALE.md）

- **中拉逐行对齐**：三个源文件里原来“一段拉丁多行配一段中文”的 253 组（弥撒常规 130、颂谢词 52、隆重降福 71）按拉丁行数把中文断成同样行数；只断开、不增删字（`artifacts/scratch/zh-multiset.mjs` 对 HEAD 逐项比对：隆重降福完全一致；颂谢词只有 {N} 两处；弥撒常规只有下列有意改动）。中文语序与拉丁不同处，把几行并成一格（源文件里写空的 `s:`，页面把上一行中文跨行显示）。页面对照模式下一行拉丁一格、对应中文同行，单栏（手机）时拉丁一行紧跟中文一行；行数不同的退回整段显示（构建报告数量，现为 0）。切分用一次性脚本 `artifacts/scratch/split-zh.mjs` + 切分表 `spec-ordo/praef/bened.txt`（未入库；定稿后直接改 txt）。
- **说话人版式**（`components/missale/OrdoItems.vue`）：主祭正文；信友/全体缩进、蓝色左线、字色不同；执事紫色双线、标“✥执事”；新增说话人 `M`（执事或主祭）：福音前后、平安礼邀请、遣散词按页面“有执事”开关显示为执事或主祭（默认无执事=主祭）。福音前祝福分两支：有执事时“Iube, domne”与主祭“Dominus sit in corde tuo”，无执事时主祭默念“Munda cor meum”（原来这一段全标成“执事”，是照抄礼规里“diaconus, vel sacerdos”的前一半，已改）。
- **标记**（源文件说话人代码后缀）：`*` 可选（方括号＋“可选”，如“愿天主永受赞美”）、`~` 默念（奉献经、洗手、领圣体前后诸默祷、Munda cor meum 等，标“默念”、字色淡）、`!` 基督的话（祝圣饼酒的话，四式共 8 处，加框、特粗、放大，中拉都是）。
- **垂怜经**：标题改“垂怜经”；条件块 `%if !paenitentia3`，选忏悔词第三式时自动隐藏，改显一行说明。“以上是天主的圣言”处加注“按各地区习惯，也可念‘上主的圣言’”。
- **福音书名**：`? evangelista-N … | inline` 一组按钮（通用/玛窦/马尔谷/路加/若望），暂手选，默认“通用”（保持原样“恭读圣（玛窦、马尔谷、路加、若望）福音”）；以后接每日读经时由页面设 `chosen.evangelista`。
- **条件块** `%if 表达式 … %else … %endif`（`features/missale/dayContext.ts` 的 `dayFlags`：nativitas、epiphania、pascha、ascensio、pentecostes、propria、defuncti、deacon、paenitentia3）。感恩经第一式的 Communicantes（圣诞及八日、主显、复活前夕至复活第二主日、升天、五旬节）、Hanc igitur（复活期式）按礼仪日显示，其余日子显示常式；标准 Communicantes 拆成“开头（可被替换）＋后半（共用）”，各节日插句末尾的“……”改为“，”以便接后半；复活期 Hanc igitur 中文里夹的“（合掌）（以上所求…）”拆成独立礼规与结语。追思弥撒专用段（感恩经第二式追思句、第三式追思段）只在追思日显示。页面“列出全部可变经文”开关可全部列出。
- **“圣○○”/N. 自动补全**：颂谢词殉道者（一）、牧者两处与感恩经第三式“和圣……”用 `{N}`（拉丁取庆日名称的属格，中文取 `saintNameZh`）；无圣人的日子留作虚线空白。**局限**：拉丁形容词性别（beáti/beátæ）不随圣人性别变；感恩经第三式拉丁用 `{n}`（拉丁仍是“N.”，因要用夺格）；隆重降福宗徒式的“N. et N.”、“○○宗徒”未接。
- **感恩经**：默认显示第二式（`defaults.prex`）；第三式在平日、纪念日加醒目提醒“宜用于主日和节日”；第四式在将临/圣诞/四旬/复活期、圣周、有专用颂谢词的节日和庆日、追思日加醒目提醒（据《总论》365 号，措辞为“不宜”，非禁止）。逻辑在 `eucharisticWarnings`，选项按钮上有 ⚠。
- **验证**：`npx vitest run features/missale` 32 项通过（新增 `dayContext.test.ts`、`ordo.test.ts` 扩充：逐行对齐三个文件、条件用的旗标都存在、祝圣的话 8 处加粗、默念/可选标记、福音由执事或主祭、垂怜经条件等）；`build-missale.mjs --check` 通过（0 组行数不符）；`pnpm run build` 成功；用 `artifacts/scratch/vue-render/`（临时 vitest + SSR，未入库）逐项渲染核对：垂怜经隐藏、有/无执事的福音、2026-12-25 与 2026-04-05 的感恩经第一式、纪念日圣则济利亚补进颂谢词、2026-03-04 选第四式出提醒、默认第二式；本地静态服务 + 无头 Edge `--screenshot`（宽屏 2026-11-25，暗色）看过版式、祝圣框、第三式 ⚠。**未验证**：手机单栏的实际显示、亮色模式、打印；各节日的实机显示（已由 SSR 渲染测试覆盖，未截图）；中文切分的断点由我按语义判断，请懂拉丁文者抽查（尤其中文语序与拉丁不同、并成一格的地方）。
- **没做/留给下一步**：每日读经、福音书名随当日福音自动选；感恩经第一式圣周四（主的晚餐）专用 Communicantes / Hanc igitur / Qui pridie（2002 版有，《感恩祭典》中文在颂谢词所附，尚未收）；《感恩祭典》感恩经第二式的节日插入经文（拉丁标准版没有）；颂谢词中拉丁性别变化。

## 2026-11-24 罗马弥撒经书：弥撒常规框架（已提交、未推送；总说明见 docs/missale/MISSALE.md）

用户决定：旧礼拉丁（完全开源，搬运价值低）、旧礼中文（凤翔本手头没有）暂不做；先做**新礼**，从固定经文（弥撒常规 + 感恩经四式）的中拉对照框架做起，每日更换的读经等先留空。

- **底本**：拉丁 = 用户提供的 `Q:\下载\latin_missal2002.pdf`（Missale Romanum editio typica tertia 2002，828 页、重排文字层，2006 年制作；Ordo Missae 在 PDF 第 303–370 页）。中文 = 《感恩祭典》（台湾主教团礼仪委员会 1982 年译本，据 1975 年拉丁第二版；信德社 2005 年简体版），用 `Q:\文库\宗教\公教\天主教术语库\cleaned\Missal_1.clean.md` L4824–6420「有信友参与的弥撒规程」，卷二、卷三同一节用于核对 OCR（如卷二有“接受这**赎**罪的牺牲”）。annas-archive 上那条“2008 第三版”实为 1962 年旧礼弥撒经书（元数据混杂），不用。网上每日新礼拉丁可用 iBreviary 网页版（`ibreviary.com/m2/`，语言设 Latino，可设日期；`letture.php?s=antifona_e_colletta|letture|sulle_offerte|prefazio|antifona_ed_orazione_dopo_comunione`；领主咏误标为 Antiphona ad introitum；12-25 返回守夜弥撒），以及 Catholic Cross Reference（第三版祷文、颂谢词）——尚未使用，留待每日专有经文阶段。
- **做法**：手写源文件 `resources/missale/ordo-missae.txt`（格式见文件头：§ 大段、¶ 小节、`? … ?end` 可选形式组、`[ … ]` 当日经文空位、R/r 礼规、S/P/D/O/L 说话人、N: 注释、`= 名 … =end` 共用段落与 `@名` 引用）→ `node scripts/missale/build-ordo.mjs`（`--check` 校验并比对已生成文件）→ `features/missale/ordoMissae.json`（约 98 KB，页面静态引入，SSG 出全文）。中文按《感恩祭典》原文，只改 OCR 错字、去掉混入正文的共祭者旁注；与 2002 拉丁不同处只加“注”不改译文（如忏悔词未译 omissione、致候词第一式次序、福音后“以上是基督的福音”、遣散词 2008 年新增式）。只有拉丁的礼规不自行翻译。《感恩祭典》感恩经第二式的节日插入经文拉丁标准版没有，不收（加注）。拉丁 PDF 一处明显排印误改正并加注（celebrándum；宗徒信经开头 Credo in unum Deum 是礼仪传统，2026-11-25 已按 PDF 还原）。领圣体礼下的小节标题（平安礼、擘饼、领圣体）是本站编排加的。
- **页面**：`pages/missale-romanum/index.vue`（/missale-romanum/）+ 递归组件 `components/missale/OrdoItems.vue`，类型 `features/missale/ordo.ts`。显示对照/拉丁/中文、显示礼规、字号；致候词、忏悔词、信经、感恩经四式在原处用按钮切换或“全部列出”（localStorage `missale.*`）。礼仪馆入口：`config/halls.ts` 在时辰礼仪后加「罗马弥撒经书」。
- **验证**：`build-ordo.mjs --check` 通过（6 段、246 组经文全部有中文）；`features/missale/ordo.test.ts` 5 项通过；`pnpm run build` 成功，静态 HTML 含全文；本地服务 + 无头 Edge 截图看过：宽屏对照、感恩经切换、手机单栏、中文模式、礼仪馆入口，无控制台报错。全量 vitest 只有原有 6 项 + 时限偶发超时的 workspace 测试失败（我的三个临时比对测试已改名 `*.scratch-test.ts` 不再被收集）。**未验证**：暗色/打印细看、拉丁与中文逐句由懂拉丁文者复核。
- **第二轮（同日）：颂谢词、礼仪日换算、隆重降福**
  - 颂谢词 `resources/missale/praefationes.txt`：弥撒常规所附 50 篇 + 天使（PDF p.500）、圣若瑟（p.433–434），共 52 篇；中文《感恩祭典》卷一 (9)–(38)。由一次性脚本 `scripts/missale/extract-praefationes.mjs` 抽草稿，`artifacts/scratch/fix-praefationes.mjs` 记录人工校读改动（字母间隔礼规、OCR 破折号/错字、串入正文的对答与欢呼歌残句、副题）。殉道者（二）为 2002 新增，无中文（加注）。**定稿后直接改 txt，不要重跑抽取脚本**（已加 `--force` 保护）。
  - 隆重降福 `resources/missale/benedictiones.txt`：拉丁 1–20（PDF p.370–379）＋邀请词；中文《感恩祭典》卷一附录三。中文第 7 式“复活前夕与复活节”2002 拉丁无，未收；拉丁“常年期六”无中文（加注）。抽取 `extract-benedictiones.mjs`，校读改动 `artifacts/scratch/fix-benedictiones.mjs`。为民祈祷（拉丁 26 篇 / 中文 24 篇，需按内容配对）未做。
  - 构建改为 `scripts/missale/build-missale.mjs`（取代 build-ordo.mjs），一次生成 `features/missale/{ordoMissae,praefationes,benedictiones}.json`；源格式加 `~ 拉丁 | 中文` 副题行。
  - 礼仪日：`features/missale/calendar.ts`——按复活节推算季节、周次、主日甲乙丙年与平日一二年（礼仪年自将临期始）；庆典名称/等级/任选纪念取自时辰礼仪数据 `public/data/liturgia-horarum/`（`MissaleCalendar`，只读 years 与 cels），中文名复用 `features/liturgiaHorarum/titleZh.ts`。测试与 2021–2036 时辰礼仪数据中全部 3000 余个平日标题的季节/周次、常年期主日名称逐一对上（圣诞期周次规则：圣诞后第一个主日起第二周，圣诞为主日则自圣诞起）。
  - 颂谢词挂钩 `features/missale/praefatio.ts`：按各篇颂谢词所附礼规（将临期 12/16 前后、圣诞八日庆期、主显后、四旬期平日/主日/第五周、圣周一至三、复活八日庆期、升天后、常年主日/平日、追思已亡、圣体圣血节、天主之母等）；圣人按庆日名称推定类别（圣母、天使、若瑟、宗徒/圣史、殉道、牧者、贞女会士、其他）；纪念日另列季节或通用颂谢词；四旬期、圣周、12/17–24 的纪念日只用季节颂谢词。印在当日弥撒中的专用颂谢词（主受洗、献主、圣枝、五旬节、圣三、耶稣圣心、基督君王、预报、若翰诞辰、伯多禄保禄、显圣容、圣母升天、光荣十字架、诸圣、拉特朗奉献、无染原罪、四旬期第一至五主日、圣油弥撒）只列名称、注“暂未收录”。隆重降福建议 `features/missale/benedictio.ts`（可选，默认收起）。
  - 页面：日期选择（前后一天、今天、`?date=`）、当日可选庆典、拉丁/中文庆日名与等级、季节周次与读经年份；弥撒常规的颂谢词空位与新加的“隆重降福”空位由 `components/missale/DayChoice.vue` 填入（建议各式按钮 + “其他”下拉 + 理由）。`OrdoItems.vue` 的空位改为具名插槽 `slot-<id>`（递归转发）。
  - **验证**：`vitest run features/missale` 11 项通过（含 2021–2036 每日每个庆典的颂谢词/降福 id 均存在、样例日按礼规）；`build-missale.mjs --check` 通过；`pnpm run build` 成功；本地截图看过 11-24（殉道纪念）、11-22（基督君王专用未收录）、12-25（圣诞降福展开）、03-01（四旬期第二主日）、手机版，点“后一天”后网址与颂谢词随之更新，无控制台报错。**未验证**：专用颂谢词以外各日的建议是否有遗漏的特例（如若干庆日 2002 年版另有专用颂谢词而本页未列名）；颂谢词中拉逐句由懂拉丁文者复核。
- **下一步**：专用颂谢词（PDF 各日弥撒内；中文在《感恩祭典》各卷专用部分）；为民祈祷；每日专有经文与读经（底本待定：iBreviary / 读经表 + 思高）。

## 2026-11-24 两个日课页加载提速（已提交 `b857558`、推送 main；线上未核对）

**原因**：① 1962：共享文本块只分 22 块、每块约 750 KB，每个时辰平均要下 2.5 MB 原文才用到其中一小部分；`shared/manifest.json` 1.8 MB（422 KB br），其中九成是每块重复的 64 位 `contentHash`；请求串行（根清单→年清单→共享清单），申正/晚经还要在礼文加载完后再串行加载当天和次日赞美经判断「第一晚祷」。② 时辰礼仪：common 块按首次使用排、128 KB 一块，一天只用到下载量约 9%（拉丁、zh/rows、zh/<版本> 三套同样浪费）；`day → eve → chinese` 串行。③ 线上 Cloudflare 对 JSON 为 `cf-cache-status: DYNAMIC`、`max-age=0, must-revalidate`（未改，见待办）。

**改动**：
- 1962 数据：`scripts/officium1962/shared-chunks.mjs`（≤64 KB 紧凑 JSON 分块；清单条目去掉 contentHash）、`repack-shared.mjs`（不重跑 build-year 直接重切现有 release，已运行：22→175 块，清单 1.8 MB→755 KB / br 134 KB；day 文件未动）；`build-year.mjs` 改用同一布局；`validate-year.mjs` 加校验「块 id = shared-+哈希前 20 位」「清单所指块位置正确」。
- 1962 运行时：`reconstructHour.ts` 清单无 contentHash 时改为校验 id 与块自身哈希（有则照旧比对）；`types.ts` 该字段改可选；`runtime/index.ts` 共享清单与年清单并行；`pages/officium-1962/index.vue` 第一晚祷判断与礼文并行加载。`runtime.test.ts` 加一项。
- 时辰礼仪数据：`scripts/liturgia-horarum/common-chunks.mjs`（按「哪些天用到」聚类、32 KB 一块）、`repack-common.mjs`（同时重切 common、zh/rows/common、zh/hkdlc|wanyou/common，重算 index 与 manifest version；已运行：76→317 块）；`build-data.mjs` 改用同一布局（未能实跑：需 lh 导出源）。`pages/liturgia-horarum/index.vue` 的 day/eve/chinese 并行。
- 测速/对比脚本（未跟踪）：`artifacts/scratch/load-timing.mjs`、`serve-gzip.mjs`、`lh-equivalence.test.ts`。

**验证**：`validate-year --year=2026` 通过（会改写 `reports/year-2026-validation.*` 时间戳）；`vitest run features/officium1962 features/liturgiaHorarum` 仅此前已有的 6 项失败；`lh-equivalence.test.ts` 对 2026、2036 全部 731 天比对 repack 前后 day()/eve()/chinese(两版) 实际用到的块完全一致；`pnpm run build` 成功。旧版（HEAD 工作树构建）与新版构建用同一本地 gzip 服务、无头 Edge 节流（40 ms、9 Mbit/s）、禁缓存测「导航→礼文出现」：1962 夜课 3.8→2.5 s（1189→602 KB），申正 4.0→2.8 s，3-15 赞美 3.6→2.3 s；时辰礼仪对照模式 4.2→3.4 s（1292→811 KB）、3.9→3.3 s，拉丁模式 2.4→2.3 s（349→177 KB）。四个页面（含 12-24 两边第一晚祷标题）新旧渲染文本长度与哈希一致。**未验证**：线上实际效果；手机实机。

**第二轮（同日，用户同意做三项「不影响正确内容」的优化；已随 `b857558` 提交）**：
- **长缓存：已按用户要求回退**（用户：项目随时更新内容，不接受浏览器长期缓存）。`public/_headers` 已恢复 HEAD 原样（只有 `/assets/*`）；数据文件仍是 Cloudflare 默认的每次向服务器确认。保留的只有请求里的 `?v=`（1962 带校验和、时辰礼仪带版本），在默认缓存策略下无副作用。以下为回退前的记录：`public/_headers`（Cloudflare Pages，原文件只有 `/assets/*`，已保留）：`/assets/*`、`/data/liturgia-horarum/*`、`/data/officium1962/{years,shared,psalms-zh}/*` 设 `max-age=31536000, immutable`；时辰礼仪 `manifest.json` 与 `psalms-zh/core.json` 用 `! Cache-Control` 改回 `no-cache`。前提是这些 URL 内容一变就变：时辰礼仪每个请求带 `?v=<manifest.version>`；1962 `runtime/http.ts` 对清单里有校验和的文件请求带 `?v=<checksum 前 16 位>`（并照旧校验 SHA-256）。根清单、`li-leisi.json`、`psalms-zh.json` 等不带版本的文件不在长缓存范围。
- **时辰礼仪 version 与中文附加数据**：新 `scripts/postbuild-lh-data.mjs` 接在 `pnpm run build` 后（package.json 的 build、build:ssg）：① 按每个 zh/rows 文件抽出其各行会查到的 fixes/mismatch/align/bios/ocr-commons/wanyou-gap 条目，写 `dist/.../zh/<版本>/extra/{common,titles}/*.json`（1906 个），manifest 加 `zhExtra: true`；② 对整个数据目录重算 version（以前只有 build-data 会改 version，fixes 等后来改的文件不换版本）。`data.ts` 的 `chinese()` 仅在 `zhExtra` 时用拆分文件，任何一份取不到就退回整包（开发服务器无 postbuild，始终用整包）。
- **1962 圣咏中文按需加载**：新 `scripts/officium1962/psalms-zh-split.mjs`（`psalms-zh-build.mjs` 写完后自动调用；已单独跑过）生成 `psalms-zh/core.json`（除各篇外的全部内容 + 每篇 SHA-256，gzip 75 KB）与 150 个单篇文件（平均 4 KB）；`psalmsZh.ts` 加 `loadPsalmsZhCore`/`psalmNumbersIn`/`psalmsZhFrom`，`Officium1962Loader.loadPsalmsZhFor(blocks)`；页面挂载时预取 core，礼文加载后只取本时辰用到的篇目，与礼文一起显示；关着「圣咏中文」时不取，打开时补取。整份 `psalms-zh.json` 仍生成（测试、脚本用），页面不再加载。
- **验证**：`vitest run features/officium1962 features/liturgiaHorarum` 只剩原有 6 项失败（`releaseIntegration.test.ts` 的 fetch 模拟改为去掉 `?v=`；`structuredTranslationWorkspace` 的 45 s 超时测试在机器忙时会超时，单独跑通过）；`artifacts/scratch/lh-extra-equivalence.test.ts`：2026、2036 共 731 天 × 两版本，拆分附加数据与整包结果完全一致、不再请求整包文件，退回路径结果也一致；`psalms-zh-split-equivalence.test.ts`：2026 全部 2920 个时辰、10 万余行，渲染器各查找结果与整份数据一致；`pnpm run build` 成功；四个页面渲染文本哈希与最初 HEAD 构建一致；1962 关→开「圣咏中文」后页面与直接打开相同。`vue-tsc` 因 tsconfig 原有错误（vite/client 类型、baseUrl 弃用）无法完成类型检查。
- **测速**（同上节条件，冷缓存）：1962 夜课约 2.6 s / 409 KB（首轮后 2.5 s / 602 KB，最初 3.8 s / 1189 KB——省下的流量被「先礼文、后圣咏」多出的一次往返抵消）；时辰礼仪对照 11-24 晨祷 3.3 s / 408 KB，12-24 晚祷 2.8 s / 346 KB（首轮对照约 811 KB）。长缓存的效果（再次访问、换日期）本地无法测，需上线后看。
- **未验证**：手机实机；线上效果。
- **部署事故（2026-11-24）**：`b857558` 推送后 **Cloudflare Pages 构建失败**，线上仍是旧版（GitHub Actions 的 gh-pages 部署成功；随后 `93ba53b` 的 Actions 失败只是两次部署几乎同时推 gh-pages 冲突，无害）。**Cloudflare Pages 自己从 main 构建**（构建命令应是 `pnpm run build`，日志只能在 Cloudflare 后台看），其 Node 不能 import `.ts`，而新加的 `postbuild-lh-data.mjs` 引用了 `manualAlign.ts`。已改为从新的 `features/liturgiaHorarum/rowHash.mjs` 引入（`manualAlign.ts` 转出口，实现只有一份）；用 `node --no-experimental-strip-types` 复现报错并验证修复，输出 version 与 GitHub 构建一致（f7947819a8d7）。**注意：凡 `pnpm run build` 链上的 node 脚本都不能引用 .ts。** Cloudflare 对 gh-pages 分支的构建一向失败（该分支无 package.json），属正常噪音。修复 `33ff85f` 后 Cloudflare 部署成功，线上两个页面渲染文本与改动前一致（已核对）。
- **部署方式更正**：网站由 **Cloudflare Pages 直接从 main 构建发布**；仓库未启用 GitHub Pages（API `has_pages=false`）。`.github/workflows/gh-pages.yml` 已改为只做构建检查（名为 Build check，去掉推 gh-pages 的步骤、`contents: read`、同分支只检查最新一次）。gh-pages 分支保留未删，不再更新。用户已在 Cloudflare 后台把 Preview branch 设为 None。Cloudflare 构建配置（用户核对）：`pnpm run build`、输出 `dist`、Build system version 3、无环境变量。
- **Node 版本固定**：仓库根目录 `.node-version` = `22.16.0`（Cloudflare v3 的默认版本，线上构建不变）；Build check 工作流改用 `node-version-file: .node-version`，两边一致。要升级 Node 只改这个文件。注意 22.16 不能直接运行 `.ts`，构建链上的 node 脚本只能用 .mjs。

## 1962 日课中文：2026-11-20 本轮交接（已提交 `d44c589` 并推送 main，由 GitHub Actions 发布 Pages；线上页面未核对）

做完的（均已在本地开发服务 `pnpm run dev`，端口 4859 用无头 Edge 取渲染页验证过抬头/时辰按钮；其余页面内容未逐页浏览器核对）：

1. **固定句**（`psalms-zh-build.mjs` 的 `FIXED`）：开端经、Allelúja、天主经（含 ℣℟ 拆分）、Benedicámus/Deo grátias/Amen、Noctem quiétam、Misereátur、Dómine exáudi（取思高圣咏 101:2）、Fidélium ánimæ「凡诸信者灵魂，赖天主仁慈，息止安所。」与 Requiéscant in pace「息止安所。」。
2. **四首颂歌 + 序经正文**（`scripts/officium1962/canticles-zh.mjs`）：Te Deum、赞主曲、谢主曲、西默盎，沿用时辰礼仪（万有真原简体），严重意译处按 1962 拉丁改写、加粗，时辰礼仪原文进注释；序经 Ps 94 正文 8 行。
3. **旧约颂歌 213 行**：数据 `resources/officium1962-ot-canticles/lines.json`（`canticles-ot-zh.mjs` 读它），底本思高 epub（`sigao-epub-ot.json`），与拉丁通行本不同处加粗+注释。1–66 行 agy 打磨，67–213 行 Codex 打磨；校验 `ot-canticles-check.mjs`（结构）与 `ot-canticles-quotes.mjs`（注释里的思高引文须逐字出自 epub）。难解拉丁句见 `scripts/officium1962/codex/codex-out/ot-canticles-*.last.txt` 与本文件上方各组汇总，建议懂拉丁文者复核（亚纳之歌 2:5、哈巴谷 3 若干、出 15:15、申 32:5/32:12 等）。Codex 把友弟德传 16:15、多俾亚传 13:10/13:11 等行的 ` * ` 半句分隔合并了。
4. **抬头中文**：`gcatholic-headings.mjs` 抓 gCatholic 特殊形式历（2025–2027 已抓，站内数据只有 2026）→ `resources/officium1962-headings-zh/`；build 对齐出 `headings`（等级、礼仪名、当日纪念）与 `hourNames`（夜课经、赞美经、晨经、辰时经、午时经、申初经、申正经、晚经）；`Office1962Viewer.vue` 显示中文名、等级、时辰名、「当日纪念」，`pages/officium-1962/index.vue` 的时辰按钮下加中文小字。纪念取自 gCatholic（DO 导出的 `commemorations` 为空），与各时辰实际纪念不一定一致；「降临后」是 gCatholic 对「圣神降临后」的简称，原样保留。

**仍缺/待办**：
- `Canticum Quicumque`（亚大纳削信经，43 行）无中文；Laus tibi, Domine、Jube Dómine 及各祝福词、Divínum auxílium、旧式 Confiteor、Indulgéntiam、Te lucis 赞美诗、四首圣母经的 ℣℟/集祷经、读经、集祷经、对经等仍无中文（时辰礼仪与 1962 拉丁不同，见上文核查）。
- 未浏览器全面核对；`vitest run features/officium1962` 仍有此前已有的 5 项失败（homepageEntry、productionIsolation、productionPage、schema 各处），与本轮无关。
- agy 配额用尽（约 154 小时后重置）；`artifacts/` 为未跟踪草稿目录（CHM 解包、gCatholic 抓取 HTML 等），不入库。
- 若开发服务不显示新模板：杀掉占 4859 端口的进程重启（Vite 曾没有重编译 `Office1962Viewer.vue`）。

## 利类思《司铎课典》接入 1962 日课：圣诞章试点（2026-11-22，未提交）

用户决定：利类思文本只当文献查阅用，默认繁体，没有的地方留空不补；圣咏整块显示；先做试点。完整说明见 `docs/officium1962/LI_LEISI.md`。

- **已做**：`resources/officium1962-li-leisi/`（底本 txt 拷贝 + `segments.json`）、`scripts/officium1962/li-leisi/`（解析、配对、报告、dump）、`features/officium1962/liLeisi.ts` 与 `liLeisi.test.ts`（6 项）、`psalmKey.mjs` 的 `blockContentKey`、渲染器块下的 `<aside class="officium1962-li">`、页面工具栏「利类思译本」开关（默认关，localStorage `officium1962.li`，打开后才加载 `public/data/officium1962/li-leisi.json`，约 30 KB）。试点第 2 章共 8 段，82 个拉丁块有译文，`build.mjs --report` 0 个单元未配到。
- **2026-11-23 续做**：第 18 章亡者日课（申正、夜课、赞美；参考 2026-11-02）已配，累计 139 个块有译文，`--check` 通过、`liLeisi.test.ts` 6 项通过；`parse.mjs` 加「聖咏」「經書」标签与版面标题规则，`build.mjs` 加 `fullAntAfterPsalm`、`overrides.force/asPsalm`。**未做**：页面实测亡者日（2026-11-02）显示、`pnpm run build`、未提交。下一步：第 9–16 章共同礼，再第 1、3–8 章。详见 LI_LEISI.md。
- **2026-11-23 第 11 章（共一位致命者，复活外）夜课已配**，参考 2026-12-26（圣斯德望）：夜课 9 篇圣咏及对经、附经，累计 159 块。1962 的 1962 读经、应答、请经、祝文与译本不同，已 skip（`skipLines`）。新增 `skipLines`、`overrides.asAnt`、`find-ref.mjs`（按首条对经归类 2026 年各日，找参考日期）。**共同礼的坑**：1962 仅 9 课日夜课用共同礼圣咏（2026 年只有十来天），小时辰/申正多为专属或圣咏集，所以每章主要收益在夜课；配对按顺序，必须逐条看 `--report`，拉丁不同的块（赞美诗、专属对经）要 skip，否则译文会贴错。未做：第 11 章申正/赞美/小时辰，第 12–17 章。
- **2026-11-23 第 9、10 章已配**（参考 2026-10-28 / 2026-05-11），累计 228 块，`--check` 0 未配到。测试里圣咏 109 一条因它现在也出现在共宗徒申正而改成只数圣诞章的条目。第 12–17 章参考日待找：九课日（find-ref 对应的 2026 年各日）中 12-28 圣婴（多致命）可作第 13 章，其他需另查。
- **2026-11-23 晚：云云补全与第 1、3 章**：按用户要求「云云半成品不能出现、見聖三也要有译文」，加 `complete.mjs`（补全）、`audit.mjs`/`review-completions.mjs`/`coverage.mjs`；圣咏块键去掉荣福经；请经圣咏「如前」补成聖三的请经圣咏；第 1 章聖三（含晚经、四首圣母终祷对经）与第 3 章（1/1）已配。`liLeisi.ts` 的 `e` 改为 `c`，渲染器标「據書中他處補全」。当前 386 块，输出里 0 个云云，`--check` 仍列 5 条补不出的（福音首句 ×3、L2043、L1920 圣咏 126）。**未做**：第 4–8 章；页面实测；`pnpm run build`；全部未提交。详见 LI_LEISI.md「云云」一节。
- **2026-11-23 收工（利类思）**：显示层已改为「开关打开 → 右栏整体替代白话中文」，请经圣咏 94 各日通用，圣咏结句按拉丁块补荣福经/亡者结句全文；第 1–18 章全部接入（594 块）。已提交推送。**待做**：利类思文本内部换行/分节、右栏与左栏对齐、页面实测（窄屏/打印/暗色）。详见 docs/officium1962/LI_LEISI.md 最后一节。
- **2026-11-23 深夜：第 4–8 章已配，第 1–18 章全部接入**，593 块、li-leisi.json 约 260 KB，输出 0 个云云，测试 7 项通过；补不出的 5 条（福音首句×3、L2043、L1920 圣咏 126）按用户决定不收入。解析器新增 下應、匝加利亞歌 對經、「X等。」视同「云云」、短应首句带荣福时不再吞下一条经句。**未做**：页面实测、窄屏/打印/暗色、pnpm run build、全部未提交。--check 因上述 5 条仍退出非 0。
- **2026-11-23 第 11–17 章已配**（参考日见 LI_LEISI.md），累计 296 块，`--check` 0 未配到，测试 6 项通过，`li-leisi.json` 约 114 KB。未做：第 1、3–8 章（圣三、圣名、三王、复活、升天、圣神降临、圣体），第 9 章首申正，各共同礼的夜课（1962 非九课日不用共同礼圣咏）。**未验证**：页面实测（含 2026-11-02、07-10、08-21 等日）、窄屏/打印/暗色、`pnpm run build`；全部未提交。
- **验证**：`vitest run features/officium1962/liLeisi.test.ts` 通过；无头 Edge 取 2026-12-25 的夜课/赞美/第二晚祷渲染页，利类思框出现在对经、圣咏、读经、答唱、节目、圣歌、集祷经下方，第二晚祷圣咏 109 显示“係本日”一处；对照报告我逐条读过（圣咏篇号、对经、读经与答唱对应无误）。`vitest run features/officium1962` 6 项失败为此前已有（homepageEntry 2、productionIsolation 1、productionPage 2、schema 1；其中 productionPage 的 2 项经 `git stash` 确认基线即失败）；我把 `productionPage.test.ts` 里“只存四个偏好”的断言改成五个（加了 `li`）。
- **未验证**：窄屏与打印样式、暗色主题下的利类思框配色；其他日期（如 12-24 第一晚祷页面）未看；`pnpm run build` 未跑。
- **未做**：第 1、3–8 章，第 9–16 章共同礼（价值最大），第 18 章亡者日课，第 17 章圣母小日课；译本节日表（第 1–1108 行）另作“利类思历”，不进组件；圣诞之外的参考日期需按章选定。晚经、赞美诗后续诗节等译本本身没有的不补。
- **注意**：渲染器改动后开发服务需重启才生效（本次已重启过；已停掉我起的 4859 服务）。`artifacts/scratch/li-shot.mjs`/`li-dump.mjs` 是我写的无头 Edge 截图脚本（未跟踪）。
## 项目与当前状态

- 工作区 `Q:\Web-biblioteca`；网站 Git 仓库 `Q:\Web-biblioteca\biblioteca-de-clemens`。Valaxy 站点按礼仪、圣人、汉文、教父四馆组织，入口与配置见 `config/halls.ts`、`pages/guan/`；礼仪馆包括罗马大日课、时辰礼仪、哥特日课及星期六纪念圣母。
- **2026-11-14 本轮完成并上线**（用户明确要求提交、推送、上线）：① 修 `--sd/cd/wd start--` 源标记；② 补充圣咏核实为站点已含且中拉对应，无需导入；③ Codex 完成其余 11 个月圣人简介 OCR 并合并，`zh/bios.json` 169 项，手工配对在 `scripts/liturgia-horarum/bio-overrides.json`；④ 统计圣咏逐句对应现状（见下一步 4a）。验证：`vitest run features/liturgiaHorarum` 51 项通过，`pnpm run build` 本地成功（约 68 秒）；未在浏览器里看页面。上线方式：`lh-bilingual` 合并入 `main` 并推送，由 `.github/workflows/gh-pages.yml` 构建发布到 GitHub Pages；推送后的线上页面本轮未核实。`ocr-work/`（约 136 MB 渲染图）已加入 `.gitignore`，不入库。
- **2026-11-16 本轮（用户明确要求上线）**：整书分章（合集）、两本书上站、Reinink 一书不收录；分支 `main`，已推送并部署（提交 `3fe581f`、`31b0dee` 及本记录提交）。详见下节与 `docs/BOOKS_COLLECTIONS.md`。
- **2026-11-17 控制台报错修复（用户要求上线；`feb6555` 已推送 main 并部署，线上首页与 Reinink 章节页 HTML 已无图片 preload、noindex 仍在）**：① 每页 `<路径>.md` 404 —— 主题 `YunPostActions` 用 `useCopyMarkdown()` HEAD 探测 .md（需 `siteConfig.llms.files`，本站未开，也不该开），新增空覆盖 `components/YunPostActions.vue`；② 主题默认图 `bg-img.jpg`/`sidebar-bg-img.webp`/one.jpg` 被 SSG 自动 preload 却不显示 —— 新增 `scripts/postbuild-strip-image-preload.mjs` 接在 build 后去掉 `as="image"` preload。验证：`pnpm run build` 成功，dist 中图片 preload 0 条（去掉 426 条/142 页）、JS 无 HEAD 探测；未在浏览器控制台复核。
- 此前核对时分支 `lh-bilingual`，HEAD `0e5236c`，`main` 为 `ed046df`（相差 5 个双语日课提交）。
- 已核实提交和文件存在：IA 四馆及夜间可读性/水合问题修复；中拉圣咏对照、错配保护和修正、中文标题与等级、GCatholic 名称、11 月圣人简介 OCR 接入。历史 Agent 报告曾通过构建和浏览器检查，**本次未重新运行**；具体覆盖率和逐条语义准确性仍需针对任务复核。
- 本次交接验证：Codex `debug prompt-input` 在工作区和仓库均发现入口规则；cc-remote 本地路径按当前源码模拟通过，尚未对运行中编译版本做端到端验证。旧进度全文归档后 SHA-256 与原文件一致；OCR 原文未更改。未运行网站业务测试或构建。

## 整书分章（合集）与按页面不收录（2026-11-16，已合并 main、推送并部署）

完整说明（形态、新增一本书的命令、踩过的坑、本次全部改动与未验证项）见 **`docs/BOOKS_COLLECTIONS.md`**，此处只留要点。

- 长文献改为：书目页（`/posts/<slug>/`，普通文章，首页/分馆里的入口）+ Valaxy 合集章节页（`/collections/<key>/NN`）。脚本 `scripts/split-book.mjs`；布局 `layouts/collection.vue`、`layouts/book.vue`；窄屏折叠目录 `components/BookToc.vue`；书目页侧栏 `components/BookSidebar.vue`。
- 已有两本：《赫拉克利德斯集市》14 章；Reinink《晚期萨珊与早期伊斯兰统治下的叙利亚基督教（正文中译本）》19 篇。重新生成需要的源文件位置见文档表格（《赫拉克利德斯集市》原稿只在 git 历史 `895214c`）。
- 不收录：页面 frontmatter 写 oindex: true`，`scripts/postbuild-noindex.mjs`（接在 build 后）加 noindex meta 并从 sitemap 去掉；目前仅 Reinink 一书。首版曾误做成整站 noindex，已于同日（`31b0dee`）撤回。线上 robots.txt 前面的一大段是 Cloudflare 托管的（含对 Baiduspider、GPTBot、ClaudeBot 等的 Disallow），用户决定不改。
- **未验证**：窄屏折叠「本书目录」、书目页左侧栏、章节页外观与水合报错、手机加载速度、站内搜索是否索引章节，均未在浏览器核对；`pnpm run build` 通过（注意看输出，退出码不可靠）；`vitest run` 5 项失败均在 `features/officium1962`，与本次无关。
- 待办/待用户确认：Reinink 书的分类/日期/标签/描述为拟定；译文说明里提到的《术语表.md》站上没有；译稿是机器翻译、未经人工审读；版权风险已提示，由用户决定；《赫拉克利德斯集市》源文小节编号疑点；卷首是否单独拆页、合集封面。
## 1962 罗马大日课：圣咏中文（思高本）对照（2026-11-17，已提交推送 main；150 篇全部有中文，**语义未经人工复核**）

用户要求：150 篇圣咏的中文以**思高本**为准，按 1962 日课（Divinum Officium，DO）的分行重新切分、左右对照；拉丁通行本（Clementina）与思高不同处，在思高基础上改写并**加粗**，页面上设「注释」（悬停「注N」显示，块末另有折叠的「中文注释」）。不用时辰礼仪的圣咏中文。注释统一写“思高本作……，拉丁通行本作……”，不再写“武加大/思高说”。

- **底本**：`resources/officium1962-psalms-zh/sigao-epub.json`（《思高本.epub》，希伯来节号，繁体，读取时 OpenCC 转简体并去掉「（休止）」「第N首…」「卷二」等杂字；`overrides.json` 的 `typos` 现仅一条：摆捝→摆脱）。**旧底本**（`resources/texts/思高圣咏集_武加大编号_逐节纯文本.txt`，有 OCR 错字和漏句）已弃用；基于它的第一版校订存于 `resources/officium1962-psalms-zh/psalms-v1-txt/`、`overrides-v1-txt.json`，仅供参考。
- **每篇数据**：`resources/officium1962-psalms-zh/psalms/NNN.json`（`reviewed:true` + `lines`，键 `篇:DO行标号`，同标号第二行记 `#2`）。润色前备份在 `psalms-pre-polish/`（对照校验用）。行规格字段：`from`/`to`（在思高整篇文字流里切）、`mk`（在若干字符串之后放拉丁行的 `* † ‡`）、`marks`（旧，按小句序号）、`fix`（[[旧,新]]，新含 `**` 则原样，否则整段粗体）、`zh`（整行手写，可含 `**`、` * `）、ote`。完整说明见 `scripts/officium1962/codex/TASK-psalm-zh.md`。
- **脚本**：`pnpm officium1962:psalms-zh`（= ode scripts/officium1962/psalms-zh-build.mjs`）生成 `public/data/officium1962/psalms-zh.json`（只收 reviewed 篇）；`--check` 只校验、`--worksheet=5,6 [--all]` 打印工作表、`--draft` 含未校订。**Codex/agy 并发时只许用 `--check`**。`psalms-zh-polish-check.mjs` 校验润色没动禁区；`psalms-zh-epubcheck.mjs`、`-triage.mjs`、`-sim.mjs`、`-analyze.mjs` 为分析用。Codex 任务/启动脚本在 `scripts/officium1962/codex/`（`TASK-psalm-zh.md`、`run-psalms-zh.ps1`；润色：`TASK-polish-psalm-zh.md`、`run-polish-psalms-zh.ps1`；日志在已 gitignore 的 `codex-out/`）。
- **前台**：`features/officium1962/psalmKey.mjs`（键＝篇号:节号:拉丁字母哈希）、`psalmsZh.ts`；`components/officium1962/LiturgicalBlockRenderer.vue`：有中文的圣咏行**左拉丁右中文**网格（窄屏上下叠放），粗体＝改动处，「注N」悬停浮层（浮层是中文行下的独立 `span`，不要放进 `sup`——主题给 `sup` 设了 `position: relative` 会把浮层挤成竖线）；`Office1962Viewer.vue` 并排时加宽到 62rem；页面工具栏「圣咏中文」开关（localStorage `officium1962.zh`）；`Officium1962Loader.loadPsalmsZh()`。圣三光荣经/亡者结句中文在 build 的 FIXED。
- **做法与流程**：本轮由 Codex（gpt-6.1-terra，high）按 TASK 逐篇做切分、半句符号、与通行本差异的改写和注释（~2400 行）；再由 agy（`gemini-3.8-flash-high`）润色：只改粗体、`fix` 新字、注释，思高未标粗原文逐字不变（校验：2516 处改动、0 违规）。agy 无头模式需在其 `settings.json` 里加 `"permissions":{"allow":["command(*)"]}`（已由用户设置）。
- **验证**：`vitest psalmsZh`（6 项）通过；`pnpm run build` 通过（66 秒）；浏览器里看过对照布局与悬停注释（用户确认）。`productionPage` 的 dark-theme 测试等 5 项失败为此前已有。
- **未做/需注意**：①**语义准确性没有人工复核**：Codex 标出的拉丁句义不确定处（如 4:5/8/9、15–18 篇若干处、118:20/38/53/83/138/150、77:21/46/69）建议由懂拉丁文者抽查；其余行只保证分行和半句位置合理，未逐节比对通行本与思高。②epub 疑似错字：6:7「鼻涕」（通行本为「眼泪」，不知是底本错字还是译本差异）。③1962 页面其他部分（对经、读经、集祷文等）仍只有拉丁文。④`public/data/officium1962/psalms-zh.json` 约 592 KB，一次性加载；未做分篇懒加载。⑤旧底本相关脚本函数 `readSigaoTxt` 保留但不再使用。
- **接下来可做**：抽查/复核语义；把 Codex 的“不确定处”汇总成清单供人工复核；对经、短读经、集祷文等其他部分的中文来源评估与做法（见本节之前的评估：简单/中等/困难分级）。

## 下一步（未完成或未验证）

1. **（2026-11-14 已修，未浏览器验证）`--sd start--` 标记**：万有真原源数据中共 13 处 `--sd/cd/wd start--`（sd 6、cd 5、wd 2；common 007/012/056 与 titles 5 个文件），均紧跟赞美诗末尾；其中 2 处 `--cd start--` 后还带出下一段赞主曲全文（`titles/b4d6acfb9b8e`、`f8a43c1de93d`）。代码原先不处理。已在 `features/liturgiaHorarum/zhFormat.ts` 的 `formatZh` 于首个标记行截断，并加测试；源 JSON 未改。验证：px vitest run features/liturgiaHorarum` 4 文件 51 项通过；未构建、未在浏览器核对 11/12 页面（该日具体用哪个文件未追踪）。工作区仍未提交。
2. **补充圣咏（2026-11-14 结论：站点已含，无需导入；上一版“节日时辰没挂补充圣咏”的判断是错的，已更正）**：用户决定沿用现有写“他”的 hkdlc/wanyou 文本。全量核对 `cels/` 中所有庆节、纪念、主日、平日的午前/午时/午后默认版：每个时辰的 PSALMODIA 均含 3 首带拉丁与中文的圣咏（含圣母无染原罪节三个时辰，Ps 119–127 已在）。唯一异常是圣母无染原罪节三处开头块里的内部提示 `<p class="warn">装配状态…complementary_psalmody_unresolved</p>`；这类 `装配状态` 提示共 17 处/7 个文件（eeds_editorial_or_calendar_review`、ot_in_37_item_audit` 等），代码未处理且经 `v-html` 输出，疑似直接显示给读者，**未处理，待用户决定是否隐藏**。用户强调“拉丁与中文必须对应：用补充圣咏就两种文本都用补充圣咏”，已核对：重跑 `check-zh-pairing.mjs`，`mismatch.json` 结果与原文件逐字节一致（5145 行圣咏，445 行中文对应了别的圣咏、均已在 `fixes.json` 改配或屏蔽；273 行无法判定）；`ZALM120–128` 的错配如“改用 128(129)/130(131)/78(79)”均已换成对应圣咏的中文。另做独立检查：所有庆节/纪念/主日/平日的午前、午时、午后，有拉丁标题的圣咏行（香港本 44251、万有真原 44257）中文编号与拉丁一致；仅 6 处“不一致”是圣咏 116:10-19 的标题格式差异（复活节八日庆期周三），实际对应无误。局限：13487 行拉丁无标题，只能靠检查脚本按首节认定，未逐行语义核对。下面三条是更正前的旧记录，仅供参考，不再是待办：
   - 拉丁 PDF（7114 页，有文字层）**收录**这些圣咏：希伯来编号 120–128 的正文在诗篇各处出现（如 Ps 123 `Ad te levávi` 约在全文提取第 35465 行），说明“补充圣咏”三组（I：119–121，II：122–124，III：125–127，希腊编号）即 Psalmodia complementaris，目录指第 I 册 950 页。但我没有定位并核对 950 页那一节的组合与对经原文；此提取是临时文件，未入库。
   - 站点数据已有 Ps 120–128 的中文：`ZALM120`–`ZALM128` 行在 hkdlc、wanyou 两版全部有中文（14–37 次/篇），措辞与用户 OCR 近似但有差异（OCR 用“祂/祢”，现有为“他”等）。所以缺的不是圣咏正文，而是**节日日间时辰没有挂补充圣咏**：数据里目前只在 `titles/b6fb60f32649`（圣母无染原罪节）见到 `complementary_psalmody_unresolved`（午前/午时/午后三处）。其他节日是否同样缺失未查。
   - 待决定：(a) 为这类节日时辰补三组圣咏及对经（需改 `build-data.mjs`，并取得拉丁对经）；(b) 是否用用户 OCR 的《每日颂祷》文本作为第三个中文版本，还是沿用现有 hkdlc/wanyou 文本。未做。
   - 原指引：按 `docs/SUPPLEMENTAL_PSALMS_OCR_SOURCE.md` 中用户提供的《每日颂祷》597–603 页原始转录，与上下文及原书核对后，再设计中文入库和中拉配对；本轮没有导入。检查 `Q:\文库\新礼拉丁日课进度\Liturgia Horarum (LIBRERIA EDITRICE VATICANA) (2014).pdf` 是否含对应拉丁文；文件存在但内容未核验。
3. **圣人简介 OCR（2026-11-14 Codex 11 个月全部跑完，已合并，逐字复核仅抽样）**：页码——一月 1549–1591、二月 1592–1642、十二月 1492–1548（均第一册）；三月 3289–3335、四月 3335–3371、五月 3371–3418（第二册）；六月 5152–5211、七月 5212–5261、八月 5262–5344、九月 5345–5419、十月 5420–5473。各月 `ocr-out/<月>.jsonl` 条数/有简介：01 19/18，02 18/17，03 11/9，04 14/14，05 19/17，06 18/16，07 21/21，08 24/20，09 17/13，10 19/18，12 16/12；不确定字仅六月 1 处（06-05〔參?〕）。已运行 `build-bios.mjs`：`zh/bios.json` 由 16 项增至 155 项，`vitest run features/liturgiaHorarum` 51 项通过。**文本/日期/圣人核对（用户要求不再抽查原图，只看文本）**：逐条对照 155 项（现 169 项）的中文名称、简介与对应拉丁庆日名、拉丁简介首句，人物与日期均对得上；之前未配上的普世礼历条目已按人物手工配对，写入新文件 `scripts/liturgia-horarum/bio-overrides.json`（`build-bios.mjs` 先读它，再走年份/排除法）：思天（Sebastianus）、七位会祖、达义（Stanislaus，中文称约 1030 年、拉丁 1036，译文自带差异未改）、乔治、迪仁/齐礼、邦康、德宜（Dionysius）；以及一份中文对应多段拉丁简介的，按句子边界原文切开：费舍与穆安（三段）、西满与达德（两段）、01-02 西略/国瑞、09-16 高略/启廉（后两者之前整段挂在第二段、第一段无中文，已更正）。结果 `zh/bios.json` 169 项，测试 51 项通过。仍无中文的 30 条拉丁简介基本是 1969 年后增补的圣人（如 Bakhita、Kolbe、Newman、若望廿三世等）或香港旧书没有，属预期；中国地方真福/纪念不配对。未处理：12-12 聖若安（尚达尔）为香港本地，拉丁无对应。以下为较早的抽查记录：抽查两页原图：九月 5345 页（聖國瑞）与转录逐字一致；七月 5236 页发现原书把 07-20 与 07-21 的**名称印反**（日期、简介、“經文見”相符），已在 `07.jsonl` 把两条名称对调（07-20 真福任德芬等、07-21 聖樂倫），note 已说明，匹配恢复。**未验证**：其余条目未逐字对原图复核；05 月 `05-00 中華聖母`（浮动日期）未配入；未配对项主要是中国地方真福/地方纪念（日历无对应拉丁简介，按约定不硬挂），另有候选歧义的 01-20 聖思天、02-17、04-11、04-23、05-12×2、06-22、07-20、09-28、10-09、10-28、12-12 等，脚本报告可重跑查看，未手工处理。未浏览器核对简介显示，未构建。以下为启动时的旧记录：新增 `scripts/liturgia-horarum/codex/TASK-ocr-month.md` 与 `run-ocr-months.ps1`，对 01–10、12 月各起一个 `codex exec`（并行 3），输出 `ocr-out/<月>.jsonl`、日志 `<月>.log`；由 Codex 自行在 PDF 内定位各月页码（十一月为 5465–5537 页附近；第三册圣人部分 5121–5537，十二月可能不在其中）。Claude 后台任务 ID 28564（会话结束即停止，可重跑，脚本会续做）。**待验收**：每月 jsonl 完成后抽查原图逐字、核对页码，再运行 ode scripts/liturgia-horarum/build-bios.mjs ocr-out/*.jsonl` 合并进 `zh/bios.json`（注意看报告的未配对项），最后跑测试。以下为旧记录：现有 `scripts/liturgia-horarum/codex/TASK-ocr.md` 是十一月试做；21 条、19 条有简介，`zh/bios.json` 16 项。其他月份由 Codex 分批处理，保留原文、页码和不确定标记；原图逐字及配对仍需相应复核。
4a. **圣咏逐句对应现状（2026-11-14 只读统计，未改数据）**：自动对齐失败的圣咏文本共 278 篇（万有真原 65、香港本 213），**全部**已有人工对齐（`zh/align-*.json`，均通过页面自带校验），无缺失、无“放弃”项。但其中偏粗的有：序经圣咏 95 的 `FIX:INV_PS95#1/#4/#G`（两版各 1 组，整块）；`ZALM22_CELY`（圣咏 22，两版均为 1 组覆盖 24 个拉丁单位，等于没拆）；香港本 `ZALM17`（最大一组 18 单位）、`ZALM10_I`/`ZALM71_I`（8）、`CHVAL_DAN3,26`（12）。另有约 25 篇含“只有中文、无拉丁对应”的组（多为标题/引言，但香港本 ZALM46 叠句、ZALM86,1-10、ZALM135,1-12、ZALM35_III 及万有真原 CHVAL_SIR36 含正文行）。香港本另有 32 行因中文是另一首圣咏而只显示拉丁（`fixes.json` 类型 `m`）。以上是脚本统计，未逐篇人工看语义。
4. **遗留核验**：历史记录称香港本序经圣咏 95 第 2–5 段缺首行，导致 36 处无法可靠对应；是否仍存在须核对。对齐校验只能证明结构和文本保真，不能代替语义校订。
5. **发布前**：按实际变更运行合适测试/构建和浏览器检查，复核部署目标与分支，再根据用户当前指令处理；不要从旧报告推断线上或当前测试状态。

## 约定和入口

- 普世礼历优先；地方日历特殊文本不混入。使用明确可信的来源，不使用非官方独立译本；中拉语义对不上时宁可合组或标明不匹配，不得硬配。中文文字与标点应原样保留；赞美诗暂不拆分。详见 `docs/HISTORY_MIGRATION_REPORT.md`。
- 整书分章/按页面不收录：`docs/BOOKS_COLLECTIONS.md`（用法、踩坑、改动记录）。
- 日课：`pages/liturgia-horarum/`、`components/liturgiaHorarum/`、`features/liturgiaHorarum/`、`public/data/liturgia-horarum/zh/`、`scripts/liturgia-horarum/`；人工对齐和 OCR 任务分别在 `scripts/liturgia-horarum/codex/TASK-align.md`、`TASK-ocr.md`。
- 1962 大日课旧阶段与翻译方法：`docs/officium1962/PROGRESS.md`、`docs/officium1962/TRANSLATION_WORKFLOW.md`（标注日期，不能代替本文件）。历史会话仅查索引 `docs/SESSION_ARCHIVE_INDEX.md`，不自动载入原始 JSONL。
- 阶段完成或中断时更新本文件的完成、未验证、未完成和验证结果。长会话约 25 万 Token，或长时间闲置后上下文很大时，先写好交接再新建会话；这是建议，不是硬限制。

- 第 77 篇本轮按 EPUB 思高底本重新逐行校订，写入 `resources/officium1962-psalms-zh/psalms/077.json`；已运行该篇 worksheet 和全量 `--check`，均通过，已校订篇无缺行。77:21、46、69 等拉丁措辞的理解仍宜由拉丁文专家复核；未生成 public 数据、未做浏览器检查或部署。

### 圣咏 1–6 本轮复核（2026-11-16）

- 按 `scripts/officium1962/codex/TASK-psalm-zh.md` 使用 EPUB 底本及 DO 拉丁逐行重做 `psalms/001.json` 至 `006.json`，均标记 reviewed；人工逐行安排半句、粗体与注释。此前本文件所述 1–6 的旧底本校订不能视为本轮成果的底本。
- 验证：运行六篇 `--check --worksheet=1,2,3,4,5,6 --all` 核对输出，修正后重跑并检查修改行；最终 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出码 0，已校订篇内缺中文 0。该命令只检查，未生成 public 数据，也未进行浏览器或独立拉丁专家复核。
- 待特别复核：4:5 的 `quae dicitis ... compungimini` 句法、4:8 的 `multiplicati sunt` 指代、4:9 `in idipsum` 的解释；6:7 EPUB「鼻涕」与拉丁「眼泪」不一致，尚不能判定是否底本错误。其他篇与生成文件由各自负责人处理；本轮未提交、推送或部署。

### 圣咏 13–18 本轮校订（2026-11-16）

- 按 `scripts/officium1962/codex/TASK-psalm-zh.md` 对照 EPUB 思高底本和 DO 拉丁分行，逐行写入 `psalms/013.json`–`018.json` 并标记 reviewed；第 13 篇增补及与思高的差异以粗体和注释处理。
- 各篇运行 `--check --worksheet=N --all` 查看输出；最终 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出码 0，报告已校订篇内缺中文 0。结构校验不能证明拉丁释义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 建议拉丁专家复核：15:3–4a 的句法；16:4、13–14b 的句法和意象；17:12、46 的理解；18:4 双重否定及 18:13 的 aliénis。未发现可确认的 EPUB 文字错漏。

### 圣咏 19–24 本轮校订（2026-11-16）

- 按 `scripts/officium1962/codex/TASK-psalm-zh.md` 对照 EPUB 思高与 DO 拉丁，逐篇写入 `psalms/019.json` 至 `024.json`，均标记 reviewed；处理跨节、重复行、半行符号及判断出的语义差异，并注明差异。
- 验证：逐篇运行 `--check --worksheet=N --all`，最终六篇合并 worksheet 及修正后的 19、21 worksheet 均退出 0；全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出 0，已校订篇内缺中文 0。检查不能证明语义无误；未生成 public 数据，未浏览器验证、提交或部署。
- 待拉丁文专家复核：20:13 的 `in reliquiis tuis praeparabis vultum eorum`；21:3 的 on ad insipientiam mihi`、21:21–22 的 `unicam` 和 `humilitatem`、21:32 的句法；23:7、9 的 `principes`；24:12 的选择主体。EPUB 疑似字误：21:11「巳」疑为「已」，23:6「苖裔」疑为「苗裔」，23:10「万军之军的上主」疑有重复；尚未核纸本，保留底本（23:10 因武加大差异另译）。

### 圣咏 25–30 本轮校订（2026-11-16）

- 按 `scripts/officium1962/codex/TASK-psalm-zh.md` 以 EPUB 思高文本及 DO 拉丁逐行校订 `psalms/025.json` 至 `030.json`，均标记 reviewed；处理重复行号、跨节分行，并对判断为武加大差异之处加粗和注释。此前第 30 篇的旧版本已依现底本重做。
- 分篇运行 worksheet 检查；最终 `--check --worksheet=25,26,27,28,29,30 --all` 与全量 `--check` 均退出 0，显示已校订篇内缺中文 0。检查是结构校验，不能证明拉丁释义无误。未生成 public 数据、未浏览器检查、未提交或部署。
- 拉丁难点有待独立复核：26:12 的 `mentita est iniquitas sibi`；28:6 的 `dilectus`、28:9 的 `praeparantis cervos`、28:10 的 `diluvium inhabitare facit`；29:6、29:13 的句义；30:7 的 `supervacue`、30:12 的比较关系、30:24 的 `veritatem requiret`。本组未发现可确认的 EPUB 底本错漏。

### 圣咏 31–36 本轮校订（2026-11-16）

- 按 `scripts/officium1962/codex/TASK-psalm-zh.md` 对照 EPUB 思高底本及 DO 拉丁，逐篇校订 `psalms/031.json`–`036.json`，均标记 reviewed；按拉丁分行安排中文，差异加粗并注释。
- 验证：六篇各运行 `--check --worksheet=N --all` 并检查输出，修正后重查 31、33、34、36；最终 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出 0，报告已校订篇内缺中文 0。结构检查不证明释义准确；未生成 public 数据，未浏览器检查、提交、推送或部署。
- 待熟悉拉丁文者复核：31:4 的荆棘句、31:7 的呼语；34:14–16、20 的句法；35:2–3 的句法与代词；36:22 的祝福主体、36:37 的 reliquiae。EPUB 35:13「巳经」疑为「已经」、36:7「暴燥」疑为「暴躁」，未核纸本，保留底本。

### 圣咏 37–42 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁逐行写入 `psalms/037.json`–`042.json`，均标记 reviewed；跨行、断句与判断出的武加大差异已处理并附注。
- 验证：各篇运行 `--check --worksheet=N --all` 并检查；最后六篇合并 worksheet 和全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0，报告已校订篇内缺中文 0。结构检查不能证明释义准确；未生成 public 数据、未浏览器检查或部署。
- 建议拉丁专家复核 37:8 的 illusionibus、37:12 的 adversum me、38:12#2 的 araneam 与 38:14 的 remitte mihi、39:7 的 perfecisti、40:9–10 的句法和意象、41:5 的时态以及 42:3 的完成时。39:7#2 的 EPUB「巳」疑为「已」，未核纸本，照原文保留。

### 圣咏 43–48 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁分行，逐篇校订 `psalms/043.json`–`048.json`，均标记 reviewed；处理重复行号、跨节、半行及判断出的武加大差异，改译处加粗并记注。
- 六篇各自运行 `--check --worksheet=N --all`，退出码均为 0，无缺行或错误；全量 `--check` 通过、已校订篇内缺中文 0。该检查不能证明拉丁释义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 需独立拉丁复核：43:19 的 declinasti 主语与语境；44:9 的 ex quibus 及 gutta，44:14 的 ab intus；46:10 的 dii fortes 和 elevati sunt；47:3 的 fundatur，47:14 的 distribuite；48:8–11 的句法与标点，48:15#2 的 auxilium 与 a gloria。未发现可确认的 EPUB 文字错漏。

### 圣咏 55–60 本轮校订（2026-11-16）

- 对照 EPUB 思高底本及 DO 拉丁逐行写入 `psalms/055.json`–`060.json` 并标记 reviewed；处理跨节、重复行号、半行及判断出的武加大差异，附粗体和注释。
- 逐篇查看 worksheet；修正后合并复查相关行，全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出 0，报告已校订篇内缺中文 0。结构校验不能证明释义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 建议熟悉拉丁文者复核 55:4、8 的句法；56:4#2、5 的断句；57:10 的艰涩句；58:5、13#2 的句法；59:9#2 的意象及 60:8 的指代。EPUB 57:11「巳报」疑为「已报」，尚未核纸本，保留原文。

### 圣咏 49–54 本轮校订（2026-11-16）

- 按 `scripts/officium1962/codex/TASK-psalm-zh.md` 对照 EPUB 思高及 DO 拉丁逐篇校订 `psalms/049.json`–`054.json`，均标记 reviewed；处理跨节、重复行号、半行及判断出的武加大差异，改译加粗并注释。
- 验证：逐篇运行 worksheet 检查，最终六篇合并 worksheet 和全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 无错误，已校订篇内缺中文 0。结构检查不能证明拉丁释义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 待拉丁文专家复核：49:1#2、23 的句法；50:6 的 cum judicáris、50:14 的 spíritu principáli；51:4 的剃刀比喻；52:6#2 的 qui homínibus placent；53:7 的 avérte mala；54:9、19–21 的句法和指代。未发现可确认的 EPUB 底本错漏。

### 圣咏 61–66 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁分行，逐行校订 `psalms/061.json`–`066.json` 并标记 reviewed；处理跨节、重复行号与半行，判断出的武加大差异加粗并注释。
- 六篇 worksheet 复读及全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0，报告已校订篇内缺中文 0；结构检查不能证明拉丁释义准确。未生成 public 数据，未浏览器检查、提交或部署。
- 建议独立复核 61:4、5、10 的句法和意象，62:3 的 appárui，63:7–8 的句法，64:12、14 的意象。EPUB 63:5「击挝」疑为文字错误，未经纸本核实；该处另按武加大改译。

### 圣咏 73–76 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁，逐行校订 `psalms/073.json`–`076.json`，标记 reviewed；处理跨节、重复行号、半行及判断出的武加大差异，改译处加粗并附注。
- 各篇及四篇合并运行 `--check --worksheet=... --all` 并检查输出；末次修订后复查 74、76。全量 `--check` 退出 0，已校订篇内缺中文 0。结构检查不能证明拉丁释义准确；未生成 public 数据、未浏览器检查、提交或部署。
- 待熟悉拉丁文者复核：73:5 的 non cognovérunt sicut in éxitu super summum、73:9 主语、73:20 的句法；74:7、9 省略与倒酒意象；75:5–6、8、11 的句义；76:3、5、11、14 的句义。EPUB 76:5「烦燥」疑为「烦躁」，未核纸本，保留底本。

### 圣咏 67–72 本轮校订（2026-11-16）

- 对照 EPUB 思高底本及 DO 拉丁逐篇处理 `psalms/067.json`–`072.json`，均标记 reviewed；逐行检查分行、半行和判断出的异文，改译加粗并记注。
- 六篇各运行 `--check --worksheet=N --all` 并检查输出，修正后合并复查；全量 `--check` 最后退出 1，报范围外 84:5、85:2 的 mk 找不到字符串，67–72 未报错，已校订篇内缺中文 0。其他篇可能正在并行修改，检查结果反映运行时状态；结构检查不能证明译义准确。未生成 public 数据，未浏览器检查、提交、推送或部署。
- 建议独立复核 67:7b、13、15、19b、31a 的艰涩句；68:21 的 exspectavit；70:16 的 litteraturam；71:16 的 firmamentum；72:4、10、18、20–21 的句法。EPUB 72:26「巳」疑为「已」，未核纸本，保留原文。

### 圣咏 78–83 本轮校订（2026-11-16）

- 对照 EPUB 思高底本及 DO 拉丁逐篇写入 `psalms/078.json`–`083.json`，均标记 reviewed；处理跨节、重复行号、半行及判断出的武加大差异，改译加粗并附注。六篇各自运行 worksheet 并检查，之后复查六篇及全量 `--check`；本组未报告缺中文或单独错误。
- 最终两次检查退出码 1：并行工作中的 `84:5 mk 找不到「复兴我们，」`、`85:2 mk 找不到「热爱你，」`，不属本组，未改动。结构检查不能证明释义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 待独立拉丁复核：78:1 的 pomorum custodiam、78:11 的 filios mortificatorum；79:10–11、16–17 的句法和指代；80:6–7 人称、80:15 的 pro nihilo forsitan、80:16 的 tempus eorum；82:2、10、14；83:6 的句法及 83:8 的 virtute 与 videbitur。EPUB 80:12「没有我的呼声」疑漏「听从」；82:10「米德杨克雄河对待息色辣和雅宾」疑有脱字，均未核纸本，依拉丁另译并附注。

### 圣咏 84–89 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁逐行校订 `psalms/084.json`–`089.json`，均标记 reviewed；处理跨节、重复行号、半行及判断出的武加大差异，改译处加粗并附注。
- 验证：逐篇查看 worksheet，修正结构错误后重查；最终 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出 0，报告已校订篇内缺中文 0。结构检查不能证明语义准确；未生成 public 数据，未浏览器检查、提交或部署。
- 建议拉丁专家复核 84:2 的 captivitatem、84:14 的主语；86:5–7 句法；87:5 的 inter mortuos liber、87:11 的 medici、87:19 的 a miseria；88:3、19、37、39、45、52；89:3、5、9#2、10#2、12、15 的句法与意象。EPUB 85:17（思高第 18 节）「缓助」疑为「援助」笔误，未核纸本，该处按拉丁改译。

### 圣咏 90–95 本轮校订（2026-11-16）

- 对照 EPUB 思高与 DO 拉丁，逐行校订 `psalms/090.json`–`095.json`，均标记 reviewed；处理跨节分行、半行标记及判断出的异文，改译加粗并附注。
- 六篇合并 worksheet 逐行复读，修订后复查受影响行；全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出 0，已校订篇内缺中文 0。结构检查不能证明释义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 建议熟悉拉丁文者复核 90:6 的 negotium 和 daemonium，91:11、15 的老年与丰饶意象，92:3b–4b 的句法，93:1 的 libere egit、93:15、20 的句法，以及 94:8 的 irritatione。未发现可确认的 EPUB 错漏。

### 圣咏 96–101 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁逐行校订 `psalms/096.json`–`101.json`，均标记 reviewed；处理重复行号、跨节及半行，判断出的武加大异文以粗体和注释说明。
- 六篇分别运行 `--check --worksheet=N --all`，并合并阅读逐行输出；最终全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出 0，已校订篇内缺中文 0。结构校验不证明译义准确；未生成 public 数据、未浏览器检查或部署。
- 建议独立拉丁复核 96:5 的重复短语、98:3 的 honor regis、100:4 的 declinantem a me malignum、101:21 的 filios interemptorum 和 101:24 的句法。未发现可确认的 EPUB 文字错漏。

### 圣咏 102 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁逐行校订 `psalms/102.json`，标记 reviewed；处理跨节和重复行号，判断出的武加大差异加粗并附注。
- 两次查看 `--check --worksheet=102 --all`，修订后全量 `--check` 退出 0，已校订篇内缺中文 0。结构检查不能证明释义准确；未生成 public 数据或浏览器检查。
- 建议独立复核 102:16 的 non cognoscet 主语和 102:20 的 ad audiendam 句法；未发现可确认的 EPUB 文字错漏。

### 圣咏 103 本轮校订（2026-11-16）

- 按任务对照 EPUB 思高底本与 DO 拉丁逐行校订 `psalms/103.json`，标记 reviewed；处理跨节、半行及判断出的武加大差异，改译加粗并附注。
- 复查 `--check --worksheet=103 --all`，并运行全量 `--check`，两者均退出 0，报告已校订篇内缺中文 0；结构校验不能证明释义准确。未生成 public 数据、未浏览器检查、未提交或部署。
- 建议熟悉拉丁文者复核 103:4 的 spiritus、103:17 的 herodii domus dux est eorum 句法，以及 103:27 的 ad illudendum ei；未发现可确认的 EPUB 文字错漏。

### 圣咏 104 本轮校订（2026-11-16）

- 对照 EPUB 思高底本及 DO 拉丁逐行校订 `psalms/104.json`，标记 reviewed；处理 18–19 跨节分行、半行及判断出的武加大差异，改译处加粗并附注。
- 逐行查看 `--check --worksheet=104 --all`；修订后重跑该命令及全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0，报告已校订篇内缺中文 0。结构检查不能证明释义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 建议独立拉丁复核 104:18–19 的意象、104:22 的 sicut semetípsum、104:27 的 in eis 与 verba signorum、104:28 的主语及 non exacerbavit、104:36 的 primítias omnis labóris。未发现可确认的 EPUB 文字错漏。

### 圣咏 105 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁逐行校订 `psalms/105.json`，标记 reviewed；处理重复行号、跨节分行与半行，并为判断出的武加大异文加粗及附注。
- 逐行复读 `--check --worksheet=105 --all`；最终该命令和全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0，已校订篇内缺中文 0。结构检查不能证明拉丁释义准确；未生成 public 数据、未浏览器检查或部署。
- 建议独立复核 105:5 的 ut lauderis、105:7#2 的 ascendentes、105:15 的 saturitatem、105:33 的 distinxit 及 105:39 的主语。EPUB 105:2 第一问句末为句号，可能是标点错误；未核纸本，保留原文。

### 圣咏 106 本轮校订（2026-11-16）

- 对照 EPUB 思高底本及 DO 拉丁逐行校订 `psalms/106.json`，标记 reviewed；处理跨节分行、半行及判断出的武加大差异，改译加粗并附注。
- 复查 `--check --worksheet=106 --all`，全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出 0，已校订篇内缺中文 0。结构检查不能证明拉丁释义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 建议独立复核 106:11 的 irritaverunt、106:17 的 suscepit 和 106:43 的句法。EPUB 106:40「徊徘」疑为「徘徊」字序错误，未核纸本，保留底本。

### 圣咏 113–117 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁逐行校订 `psalms/113.json`–`117.json`，均标记 reviewed；处理跨节分行、半行和判断出的异文，改译处加粗并附注。
- 五篇合并 worksheet 逐行检查并在修订后重跑；最终合并 worksheet 与全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0，已校订篇内缺中文 0。初次检查范围外 106 篇有错误，最终检查时已不再出现。结构检查不能证明译义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 建议独立拉丁复核 113:7 的 mota est，114:1 的 diléxi，115:2 的 in excéssu meo，以及 117:10–12 的 ultus sum 和 117:27b 的 in condénsis。未发现可确认的 EPUB 底本错漏。

### 圣咏 119–125 本轮校订（2026-11-16）

- 对照 EPUB 思高底本和 DO 拉丁逐行校订 119–125，写入各篇 JSON 并标记 reviewed；处理跨节、拆行与判断出的武加大差异，改译附粗体及注释。
- 合并 worksheet 逐行检查，修订后复查受影响行；全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 退出 0，已校订篇内缺中文 0。结构校验不能证明释义准确；未生成 public 数据，未浏览器检查、提交或部署。
- 建议独立拉丁复核 119:3–5、120:1、121:3–5、122:4、123:3b–5、124:1 和 125:4 的句法及译义。未发现可确认的 EPUB 文字错漏。

### 圣咏 107–112 本轮校订（2026-11-16）

- 对照 EPUB 思高和 DO 拉丁逐行校订 `psalms/107.json`–`112.json`，均标记 reviewed；处理跨节、重复行号、半行及判断出的武加大异文，改译加粗并附注。
- 各篇 worksheet 逐行检查，最后合并运行六篇 worksheet、全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0，已校订篇内缺中文 0；修改 107:9 后复查该篇 worksheet 退出 0。结构检查不能证明译义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 建议独立拉丁复核 107:9–10 的意象、108:4、17、20、24、31 的句法及指代、109:3、6 的艰涩句、110:2、3、10b、111:4–5 与 112:5 的解释。本组未发现可确认的 EPUB 文字错漏。

### 圣咏 126–132 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁逐行校订 `psalms/126.json`–`132.json`（实际文件名为三位篇号），均标记 reviewed；处理跨节、半行、语序与判断出的武加大异文，并为改译加粗、记注。
- 七篇工作表逐行检查，修订后再次运行合并 worksheet 与全量 ode scripts/officium1962/psalms-zh-build.mjs --check`，均退出 0，已校订篇内缺中文 0。结构校验不证明译义准确；未生成 public 数据，未浏览器检查、提交或部署。
- 建议独立复核 126:2a 的命令式和 126:4 的 excussorum；128:3 的 fabricaverunt；130:2a–b 的誓言句法与 retributio；131:15 的 viduam。未发现可确认的 EPUB 文字错漏。

### 圣咏 133–138 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁逐行校订 `psalms/133.json`–`138.json`，标记 reviewed；处理跨节、拆行及判断出的武加大异文，改译加粗并附注。
- 六篇合并 worksheet 逐行检查并修正；全量 `--check` 曾退出 0、已校订篇内缺中文 0。最后修改 138:12 后复查该行；末次全量检查退出 1，报范围外 141:3、143:15、144:5、144:21 的 mk 找不到，133–138 未报错，可能与其他并行修改有关。结构检查不能证明拉丁释义准确；未生成 public 数据、未浏览器检查、未提交或部署。
- 建议独立拉丁复核 134:14 的 deprecabitur、136:5 的 oblivioni detur，以及 138:3、11、16–17、19–21 艰涩句。EPUB 135:22「巳仆」疑为「己仆」，138:16「衮录」疑为「登录」或「载录」之误；未核纸本，保留底本（138:16 依拉丁另译）。

### 圣咏 139–144 本轮校订（2026-11-16）

- 对照 EPUB 思高底本及 DO 拉丁逐行校订 `psalms/139.json`–`144.json`，均标记 reviewed；拆分跨节、重复行号及半行，判断出的武加大异文加粗并记注。
- 六篇合并 worksheet 逐行检查并修正断句；第一次全量 `--check` 通过，最后一次全量 `--check` 报范围外 `145:9 mk 个数(1)与断句符(2)不符`，本组六篇无报错，已校订篇内缺中文 0。其他篇可能同时变更；结构检查不证明译义准确。未生成 public 数据，未浏览器检查、提交或部署。
- 建议独立拉丁复核 139:9 的 a desiderio meo 句法、139:10 的 caput circuitus；140:4–7、10 的艰涩句及 143:3 的 innotuisti ei。本组未发现可确认的 EPUB 文字错漏。

### 圣咏 145–150 本轮校订（2026-11-16）

- 对照 EPUB 思高底本与 DO 拉丁逐行校订 `psalms/145.json`–`150.json`，标记 reviewed；处理跨节、半行和判断出的武加大异文，改译加粗并附注。
- 六篇 worksheet 逐行检查并修正，最终合并 worksheet 与全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0，已校订篇内缺中文 0。结构检查不能证明释义准确；未生成 public 数据，未浏览器检查、提交或部署。
- 建议独立复核 145:4 的 eorum 指代、146:1 的句法、148:14a–b 的 confessio 与 hymnus 所指、150:1 的 in sanctis。EPUB 147:5「尘宵」和 148:12「儿童侣」疑有文字错误，未核纸本，保留底本。

### 圣咏 118 本轮校订（2026-11-17）

- 保留原有 118:1–10 规格，逐批阅读 `--check --worksheet=118 --all` 的全部 176 行，对照 DO 拉丁与思高底本；为半行位置、语序与判断出的武加大异文补写规格、粗体和注释，其余使用自动整节，现标记 `reviewed:true`。
- 完成后重跑该篇 worksheet 和全量 ode scripts/officium1962/psalms-zh-build.mjs --check`，均退出 0，已校订篇内缺中文 0。结构检查不能证明释义准确；未生成 public 数据、未浏览器验证、未提交或部署。
- 建议独立复核 118:20、38、53、83、138、150 的拉丁句义；118:134 EPUB「摆捝」（此前记录作「擺挩」）疑为「摆脱」错字，未核纸本，保留底本。

### 圣咏 11–20 本轮润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/011.json` 至 `020.json` 逐篇修缮语言表达：只改动 `zh` 粗体部分及 ote` 全文，统一采用「拉丁通行本」称谓并简化规范注释句式，消除生硬欧化与口语，未改动任何思高原文、分行或符号。
- 逐篇运行 ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=NN` 校验；最终 10 篇全量 polish-check（改动处 189，问题 0）与 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0。未提交、推送或部署。


### 圣咏 1–10 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/001.json` 至 `010.json` 逐篇完成语言表达润色：仅调整粗体另译片段使语体庄重简练、贴合礼仪与思高文风，完全保留思高未标粗原文；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，去除「武加大」与口语化句式。
- 逐篇运行 ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=N`，并在完成后运行 1–10 合并校验及全量 `psalms-zh-build.mjs --check`，校验均退出 0，改动处 113，问题 0。未生成 public 数据、未浏览器验证、未提交或部署。

### 圣咏 21–30 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/021.json` 至 `030.json` 逐篇润色语言表达：保留未标粗思高原文逐字不变；将粗体改译修葺为庄重、简练之礼仪与思高圣咏文体；重写所有 ote`，统一使用「拉丁通行本」与「思高本」，消除「武加大」称谓与欧化口语。
- 逐篇运行校验：21 篇改动 32 处、22 篇改动 9 处、23 篇改动 10 处、24 篇改动 21 处、25 篇改动 12 处、26 篇改动 16 处、27 篇改动 10 处、28 篇改动 7 处、29 篇改动 19 处、30 篇改动 27 处，各篇问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=21,22,23,24,25,26,27,28,29,30`（改动处 163，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0。未生成 public 数据、未浏览器验证、未提交或部署。

### 圣咏 41–50 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/041.json` 至 `050.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、分行或半句符号；修缮 `zh` 粗体另译片段及 `fix` 替换文字，消除翻译腔与生硬口语，使之庄重简练、契合思高与礼仪语体；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范句式并去除「武加大」及口语表述。
- 逐篇校验与改动：41 篇改动 24 处、42 篇改动 9 处、43 篇改动 31 处、44 篇改动 28 处、45 篇改动 15 处、46 篇改动 7 处、47 篇改动 23 处、48 篇改动 31 处、49 篇改动 29 处、50 篇改动 18 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=41,42,43,44,45,46,47,48,49,50`（改动处 215，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0。未生成 public 数据、未浏览器验证、未提交或部署。

### 圣咏 31–40 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/031.json` 至 `040.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行或半句符号；修缮 `zh` 粗体另译片段，消除欧化翻译腔与生硬白话（如“受愚人的耻笑侮慢”、“说了夸大的话”、“大肆施行欺骗”等），使其更庄重、典雅并契合礼仪与思高语体；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」称谓与口语表述。
- 逐篇校验与改动：31 篇改动 16 处、32 篇改动 13 处、33 篇改动 14 处、34 篇改动 33 处、35 篇改动 15 处、36 篇改动 31 处、37 篇改动 24 处、38 篇改动 25 处、39 篇改动 28 处、40 篇改动 16 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=31,32,33,34,35,36,37,38,39,40`（改动处 215，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0。未生成 public 数据、未浏览器验证、未提交或部署。

### 圣咏 51–60 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/051.json` 至 `060.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行或半句符号；修缮 `zh` 粗体另译片段，消除欧化生硬白话（如“对我说大话”、“饥饿如犬”、“街市上不断有”等句式修整），使语言表达更加庄重、典雅、合乎思高圣咏与天主教礼仪风格；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」称谓与口语表述。
- 逐篇校验与改动：51 篇改动 12 处、52 篇改动 10 处、53 篇改动 5 处、54 篇改动 35 处、55 篇改动 25 处、56 篇改动 12 处、57 篇改动 18 处、58 篇改动 26 处、59 篇改动 18 处、60 篇改动 11 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=51,52,53,54,55,56,57,58,59,60`（改动处 172，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check`（DO 行 auto 139 / 人工 2474 / 无中文 0）均退出 0。未生成 public 数据、未浏览器验证、未提交或部署。

### 圣咏 61–70 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/061.json` 至 `070.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行或半句符号；修缮 `zh` 粗体另译片段，消除欧化翻译腔与生硬口语，使表达典雅庄重、合乎思高圣咏语体与礼仪传统；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」及口语化表述。
- 逐篇校验与改动：61 篇改动 20 处、62 篇改动 11 处、63 篇改动 19 处、64 篇改动 21 处、65 篇改动 14 处、66 篇改动 6 处、67 篇改动 59 处、68 篇改动 35 处、69 篇改动 7 处、70 篇改动 28 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=61,62,63,64,65,66,67,68,69,70`（改动处 220，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0。未生成 public 数据、未浏览器验证、未提交或部署。

### 圣咏 71–80 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/071.json` 至 `080.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行或半句符号；修缮 `zh` 粗体另译片段，消除欧化翻译腔与生硬口语，使表达典雅庄重、合乎思高圣咏语体与礼仪传统；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」及口语化表述。
- 逐篇校验与改动：71 篇改动 16 处、72 篇改动 43 处、73 篇改动 29 处、74 篇改动 16 处、75 篇改动 22 处、76 篇改动 21 处、77 篇改动 80 处、78 篇改动 15 处、79 篇改动 25 处、80 篇改动 18 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=71,72,73,74,75,76,77,78,79,80`（改动处 285，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check` 均退出 0。未生成 public 数据、未浏览器验证、未提交或部署。

### 圣咏 81–90 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/081.json` 至 `090.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行、`mk` 或半句符号；修缮 `zh` 粗体另译片段及 `fix` 新字项，消除欧化翻译腔与生硬口语，使表达典雅庄重、合乎思高圣咏语体与礼仪传统；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」及口语化表述。
- 逐篇校验与改动：81 篇改动 9 处、82 篇改动 16 处、83 篇改动 13 处、84 篇改动 7 处、85 篇改动 6 处、86 篇改动 11 处、87 篇改动 17 处、88 篇改动 36 处、89 篇改动 22 处、90 篇改动 11 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=81,82,83,84,85,86,87,88,89,90`（改动处 148，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check`（DO 行 auto 139 / 人工 2474 / 无中文 0）均退出 0。未生成 public 数据、未浏览器验证、未提交、推送或部署。


### 圣咏 91–100 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/091.json` 至 `100.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行、`mk` 或半句符号；修缮 `zh` 粗体另译片段，消除欧化翻译腔、堆叠语与生硬口语，使表达典雅庄重、合乎思高圣咏语体与礼仪传统；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」及口语化表述。
- 逐篇校验与改动：91 篇改动 19 处、92 篇改动 8 处、93 篇改动 22 处、94 篇改动 13 处、95 篇改动 7 处、96 篇改动 7 处、97 篇改动 9 处、98 篇改动 6 处、99 篇改动 3 处、100 篇改动 12 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=91,92,93,94,95,96,97,98,99,100`（改动处 106，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check`（DO 行 auto 139 / 人工 2474 / 无中文 0）均退出 0。未生成 public 数据、未浏览器验证、未提交、推送或部署。

### 圣咏 101–110 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/101.json` 至 `110.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行、`mk` 或半句符号；修缮 `zh` 粗体另译片段，消除欧化翻译腔与生硬口语（如「神风」、「把涕泪搀在饮料里」、「自己力量的道路」等），使表达庄重典雅、契合思高圣咏语体与礼仪传统；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」称谓与口语表述。
- 逐篇校验与改动：101 篇改动 26 处、102 篇改动 21 处、103 篇改动 29 处、104 篇改动 31 处、105 篇改动 36 处、106 篇改动 27 处、107 篇改动 10 处、108 篇改动 30 处、109 篇改动 8 处、110 篇改动 9 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=101,102,103,104,105,106,107,108,109,110`（改动处 227，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check`（DO 行 auto 139 / 人工 2474 / 无中文 0）均退出 0。未生成 public 数据、未浏览器验证、未提交、推送或部署。

### 圣咏 111–120 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/111.json` 至 `120.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行、`mk` 或半句符号；修缮 `zh` 粗体另译片段，消除欧化翻译腔与生硬口语（如「使我得到宽广」、「连同毁灭性的炭火」、「我同刻达尔的居民住在一起」、「在你的右手边」等），使表达典雅庄重、契合思高圣咏语体与礼仪传统；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」称谓与口语表述。
- 逐篇校验与改动：111 篇改动 8 处、112 篇改动 2 处、113 篇改动 18 处、114 篇改动 9 处、115 篇改动 2 处、116 篇改动 0 处（纯思高原文，无注释与改动）、117 篇改动 23 处、118 篇改动 118 处、119 篇改动 8 处、120 篇改动 9 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=111,112,113,114,115,116,117,118,119,120`（改动处 197，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check`（DO 行 auto 139 / 人工 2474 / 无中文 0）均退出 0。未生成 public 数据、未浏览器验证、未提交、推送或部署。

### 圣咏 121–130 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/121.json` 至 `130.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行、`mk` 或半句符号；修缮 `zh` 粗体另译片段，消除欧化翻译腔与生硬口语（如「站立著」、「一起带走」、「充满喜乐」、「要说」、「吃劳苦之饼的人，你们坐下以后才起来吧」、「受到这样的报应」等），使表达典雅庄重、契合思高圣咏语体与礼仪传统；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」称谓与口语表述。
- 逐篇校验与改动：121 篇改动 13 处、122 篇改动 3 处、123 篇改动 10 处、124 篇改动 5 处、125 篇改动 8 处、126 篇改动 6 处、127 篇改动 2 处、128 篇改动 9 处、129 篇改动 4 处、130 篇改动 6 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=121,122,123,124,125,126,127,128,129,130`（改动处 66，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check`（DO 行 auto 139 / 人工 2474 / 无中文 0）均退出 0。未生成 public 数据、未浏览器验证、未提交、推送或部署。

### 圣咏 131–140 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/131.json` 至 `140.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行、`mk`、`fix` 旧字或半句符号；修缮 `zh` 粗体另译片段及 `fix` 新字项，消除欧化翻译腔与生硬口语（如「树林的田野」、「油流在头上」、「主管白昼/黑夜」、「可怜的巴比伦女子」、「日子将被形成，而其中没有一个」、「以罪恶作为犯罪的借口」、「求你留心我的声音」等），使表达典雅庄重、契合思高圣咏语体与礼仪传统；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」称谓与口语表述。
- 逐篇校验与改动：131 篇改动 22 处、132 篇改动 3 处、133 篇改动 7 处、134 篇改动 11 处、135 篇改动 19 处、136 篇改动 11 处、137 篇改动 9 处、138 篇改动 35 处、139 篇改动 10 处、140 篇改动 16 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=131,132,133,134,135,136,137,138,139,140`（改动处 143，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check`（DO 行 auto 139 / 人工 2474 / 无中文 0）均退出 0。未生成 public 数据、未浏览器验证、未提交、推送或部署。

### 圣咏 141–150 语言表达润色（2026-11-17）

- 依 `scripts/officium1962/codex/TASK-polish-psalm-zh.md` 对 `psalms/141.json` 至 `150.json` 逐篇完成语言表达润色：严格遵循禁区规则，未改动任何思高未标粗原文、行键、分行、`mk`、`fix` 旧字或半句符号；修缮 `zh` 粗体另译片段及 `fix` 新字项，消除生硬口语与翻译腔，使表达典雅庄重、契合思高圣咏语体与礼仪传统；重写所有 ote` 字段，统一称谓为「拉丁通行本」与「思高本」，规范说明句式并去除「武加大」称谓与口语表述。
- 逐篇校验与改动：141 篇改动 4 处、142 篇改动 5 处、143 篇改动 15 处、144 篇改动 5 处、145 篇改动 4 处、146 篇改动 6 处、147 篇改动 3 处、148 篇改动 9 处、149 篇改动 5 处、150 篇改动 1 处，各篇校验问题均为 0。
- 最终校验：ode scripts/officium1962/psalms-zh-polish-check.mjs --psalm=141,142,143,144,145,146,147,148,149,150`（改动处 57，问题 0）、全量 polish-check（改动处 2516，问题 0）与全量 ode scripts/officium1962/psalms-zh-build.mjs --check`（DO 行 auto 139 / 人工 2474 / 无中文 0；已校订 150/150 篇）均退出 0。未生成 public 数据、未浏览器验证、未提交、推送或部署。






### 1962 常用句子中文：从时辰礼仪数据库取用的可行性核查（2026-11-20，只读，未改数据/代码）

- **结论**：时辰礼仪数据按固定块（`public/data/liturgia-horarum/zh/rows/common/*.json` 的 `FIX:*` 标签）存拉丁，`zh/hkdlc|wanyou/common/*.json` 同键同下标存中文。拉丁逐字相同、可直接取用：开端经（`FIX:INV_OPENING`、`FIX:OPENING+ALLELUIA`）、天主经（`FIX:PATER`）、赞美天主（`FIX:TE_DEUM`，仅少 2 处礼仪注记）、赞主曲/谢主曲/西默盎（`FIX:BENEDICTUS/MAGNIFICAT/NUNC_DIMITTIS`，见下差异）、`Benedicámus Dómino`（`FIX:CONCLUSIO_MINOR`）、夜祷结语 `Noctem quiétam`、四首圣母经（仅经文）、`Misereátur`、收束经 `In manus tuas`/`Custódi nos`/`Salva nos` 等。**没有**：`Jube, Dómine`与各祝福词、`Fidélium ánimæ`、`Laus tibi, Dómine`、`Dómine exáudi`（对话，但同句即圣咏 101:2，站内思高已有）、夜祷的 `Te lucis` 赞美诗（LH 是另一首）、`Benedícat et custódiat`、`Divínum auxílium`、旧式 Confiteor/Indulgéntiam、Te Deum 的鞠躬/跪注记。
- 拉丁差异需留意：赞主曲 `plebis/plebi`、ostrórum`、`visitávit/visitábit`；谢主曲 `salutári/salvatóre` 等；夜祷短读经 1 Pt 5:8-9 与 Jer 14:9 在 LH 里略短（缺 `Fratres`/`et`/`quia`/`sanctum`）；`Vísita`、`Grátiam tuam` 两首集祷经 LH 用短结语，1962 用长结语/`Per eúmdem`。
- 取用方式：renderer 对任意块的每行都先查 `lookupFixedLine`（`psalms-zh-build.mjs` 的 `FIXED`，键为整行字母哈希），所以补固定句只需扩 `FIXED`；Te Deum、赞主曲等需逐行/逐半句重新配对，LH 中文句序与 1962 拉丁行不完全一一对应。LH 数据有 hkdlc（繁体）与 wanyou（简体，且与现有 `FIXED` 光荣经用字一致），建议 wanyou 为主。
- 草稿与核查脚本在 `artifacts/scratch/`（未跟踪）。
- **2026-11-20 已落实**：FIXED 新增 17 条完全匹配的固定句（开端经、Allelúja、天主经（含 ℣℟ 拆分与夜祷整段）、Benedicámus/Deo grátias/Amen、Noctem quiétam、Misereátur、Dómine exáudi（取思高圣咏 101:2）、Fidélium ánimæ（用户指定译文）），已重跑 psalms-zh-build.mjs 生成 public 数据；未浏览器核对。赞主曲/谢主曲/Te Deum/西默盎待用户确认后做。
- **2026-11-20 四首颂歌**：新增 scripts/officium1962/canticles-zh.mjs（Te Deum 29 行、赞主曲 12、谢主曲 10、西默盎 4，共 55 行，全部与 1962 拉丁行匹配），psalms-zh-build.mjs 输出 canticles/canticleNotes，前台 lookupCanticleLine + 渲染器注释（psalm=0 取 canticleNotes）。中文沿用时辰礼仪万有真原，严重意译处按 1962 拉丁改写并加粗，原文存注释（共 10 条，Te Deum 8、赞主曲 1:73、西默盎 2:30）；Te Deum 两处取香港本繁体。已重跑 build，psalmsZh 6 项通过；itest run features/officium1962 仍有此前已有的 5 项失败；未浏览器核对。
- **2026-11-20 序经正文与旧约颂歌**：序经 Ps 94 的拉丁与圣咏 94 本文有出入，已在 canticles-zh.mjs 末尾逐段译出（8 行）；旧约颂歌（三童歌、依 12/45/38、德训 36、编上 29、友弟德 16、耶 31、多俾亚 13、哈 3、亚纳、出 15、申 32，共 217 行）在新文件 scripts/officium1962/canticles-ot-zh.mjs，底本为思高圣经（Q:\下载\天主教圣经思高版V4.3.CHM，GB18030 简体，每章一个 htm，已解到 rtifacts/scratch/chm/，未入库），与拉丁通行本不同处加粗并注释；构建按「节号+拉丁行首」定位拉丁行，数据里 275 行颂歌全部有中文（含前面 4 首，共 110 条注释）。**《亚大纳削信经》（Canticum Quicumque）仍无中文**。思高 CHM 的 32:16 无标号、3:10 有乱码，已手工处理。未浏览器核对、未提交。
- **2026-11-20 gCatholic 抬头中文**（只做了可行性）：gcatholic.org/calendar/<年>/Extraordinary-zt（繁体）每个日期有「等级、弥撒名、纪念」，按日期与 calendar.json 的 liturgicalTitle 对齐：2026 年 365 天中 319 天唯一匹配，34 天是平日+纪念（取首行即可），12 天是八日庆期（等级文字并入名称）。2025/2026/2027 三年固定日圣人名一致，差异只来自移动节日。

### 1962 旧约颂歌中文打磨（ids 1–27，三童歌 Canticum Trium Puerorum）（2026-11-20）

- 按 `scripts/officium1962/codex/TASK-polish-ot-canticles.md`，对 `resources/officium1962-ot-canticles/lines.json` 中负责的 id 1–27（含两端，全属三童歌）逐行比对拉丁通行本与思高底本（`sigao-epub-ot.json` 达 3:52–88, 56），严格遵循并行编辑原则，只改动 1–27 的 zh 与 notes，未触动任何只读字段或范围外条目。
- 重点校订与修改（本组共 27 条，修订 7 条，其余 20 条思高原文与通行本完全一致）：
  1. #9 (3:65)：补齐此前遗漏的注释（思高本作「闪」，通行本作 fúlgura 闪电）。
  2. #11 (3:67)：统一注释译文措辞（「地上一切生长的」），与正文标粗完全呼应。
  3. #15 (3:71)：恢复思高 epub 原文「以色列子民，请赞美上主」（去除非底本字「愿」）。
  4. #19 (3:75)：将代词由「他们」更正为「他」（拉丁文 eum，指向三位一体唯一天主），规范礼仪所加三一颂注释并补齐称谓。
  5. #20 (3:56)：补出思高遗漏的呼号「上主」（Dómine）与第三重赞词「备受颂扬」（superexaltátus），增补 1 对 1 注释。
  6. #22 (3:52)：标粗改译「天主」（Deus，思高作上主），补全思高遗漏的「应受光荣」（gloriósus），增补 1 对 1 注释。
  7. #26 (3:56)：通行本作 superexaltátus（应受颂扬），改写思高「应受光荣」（源自希腊底本 ὑπερένδοξος），与第 27 条的 gloriosus 准确区分，并增补注释。
- 验证：运行 ode scripts/officium1962/ot-canticles-check.mjs --ids=1-27`，结果 0 个问题，退出码 0。无禁用字，粗体成对且与注释严格对应；未触及外部范围。未提交、推送或部署。

### 1962 旧约颂歌中文打磨（ids 28–66，依撒意亚之歌与德训篇之歌）（2026-11-20）

- 按 `scripts/officium1962/codex/TASK-polish-ot-canticles.md`，对 `resources/officium1962-ot-canticles/lines.json` 中负责的 id 28–66（含两端，共 39 条，涵盖依 12:1–7、依 45:15–30、德 36:1–16）逐行比对拉丁通行本与思高底本（`sigao-epub-ot.json`），严格遵循并行编辑原则，只改动 28–66 的 zh 与 notes，未触动任何只读字段或范围外条目。
- 重点校订与修改（本组共 39 条，改写修缮 18 条，其余 21 条保持思高原文或结构对应）：
  1. #31 (依 12:4)：去掉思高原本就有的首半句「你们」误标粗，仅保留「你要说」改「**你们要说**」（dicetis）并对应注释。
  2. #36 (依 45:16)：补出此前遗漏的标粗与注释（思高将「制造偶像的人」置于句首，未独立译出 omnes「众人都」）。
  3. #38 (依 45:18)：规范「他是天主，形成大地，创造大地，是大地的塑造者」（ipse plastes ejus）的标粗与注释对应。
  4. #39 (依 45:19)：纠正此前漏标粗改写；拉丁通行本作 Non in vanum creavit eam...（他创造大地并非徒然，而是为使人居住才形成了它），思高本作「他并非创造了一团混沌，而是为使人居住才造了它」，改写标粗并加注。
  5. #41 (依 45:21)：恢复思高 epub 原文「惟讲公理」（去除非底本字「只」）。
  6. #42 (依 45:22)：补齐拉丁文 accédite simul（一同走近罢）与 qui salváti estis ex géntibus（从列国中得救的人），标粗并设 2 条 1 对 1 注释。
  7. #43 (依 45:23)：拆分并规范 2 处标粗与注释：levant lignum sculpturae suae（抬着自己雕刻木偶，思高作抬过偶像）与 et rogant（且祈求，思高作敬拜过），注释引文完全匹配 epub。
  8. #44 (依 45:24)：补齐 3 处与拉丁通行本的差异标粗并设 3 条注释：et venite（前来）、ab initio（起初）、ex tunc praedixit illud（从那时预言了它）。
  9. #45 (依 45:25)：补齐通行本 non est ultra Deus absque me（再没有别的天主，思高作没有别的）的标粗与注释。
  10. #47 (依 45:27)：规范 egredietur de ore meo justitiae verbum（公义的话一出我口，思高作真理一出我口）整句标粗与注释对应。
  11. #49 (依 45:29)：改写 qui repugnant ei（抗拒他的，思高作向他发怒），标粗并加注。
  12. #50 (依 45:30)：精简标粗范围为改写的前半句「必在上主内得称义，且受赞美：」（思高作必要因上主获胜夸耀），后半句「以色列所有的后裔」保留思高原文不标粗。
  13. #52 (德 36:2)：补齐此前漏标粗改写：Et immitte timorem tuum super gentes, quae non exquisierunt te（求你使敬畏你的心临于万民，就是那些不寻找你的异邦），对应 2 条注释。
  14. #57 (德 36:7)：补上正文此前遗漏的粗体标记「**显耀你的手和你的右臂。**」（Glorifica manum, et brachium dextrum）。
  15. #58 (德 36:8)：补出 Excita furorem（求你激起义愤，思高作求你大发雷霆）的标粗与注释。
  16. #59 (德 36:9)：补上正文此前遗漏的粗体标记，并拆分 2 处标粗与注释：Festina tempus, et memento finis（求你使时日急速来临，记念终局）与 ut enarrent mirabilia tua（好叫他们传扬你的奇事）。
  17. #60 (德 36:10)：补齐此前漏标粗改写：In ira flammae devoretur qui salvatur（愿那得救的人，也被烈火的怒气吞灭）与 pessimant plebem tuam（残害你百姓），对应 2 条注释。
  18. #63 (德 36:13)：恢复思高 epub 原文「以他们作产业」（去掉多余字「你的」）。
  19. #66 (德 36:16)：补上正文此前遗漏的整句粗体标记，并拆分 2 条注释：Reple Sion inenarrabilibus verbis tuis（求你以你难以言喻的话语充满熙雍）与 et gloria tua populum tuum（以你的光荣充满你的百姓）。
- 难点与建议人工复核：
  - #38 (依 45:18)：plastes（希腊借词 πλάστης，塑造者/模造者），此处译作「塑造者」。
  - #39 (依 45:19)：Non in vanum（非徒然），与思高依据希伯来文本的「一团混沌」（ṯōhû）有差异，已改从拉丁文。
  - #59 (德 36:9)：memento finis（记念终局/终末），与思高依据希腊文本的「记念你的誓约」有差异，已改从拉丁文。
  - #66 (德 36:16)：inenarrabilibus verbis tuis（以你难以言喻的话语），拉丁通行本与希腊本「充满你的威严」差异较大，已忠实依通行本改写。
- 验证：运行 ode scripts/officium1962/ot-canticles-check.mjs --ids=28-66`，结果 0 个问题，退出码 0。无禁用字，粗体成对且与注释 1 对 1 严格对应，半句符与拉丁文一致；全量文件未触动外部范围。未提交、推送或部署。



### 1962 旧约颂歌中文打磨（ids 165–213）

- 按 `scripts/officium1962/codex/TASK-polish-ot-canticles.md` 逐条核对梅瑟之歌（出 15、申 32），修订负责范围内 40 行的中文或注释；其他条目及只读字段未动。补正思高底本措辞、拉丁文差异的标粗与逐条注释。
- 拉丁难句建议人工复核：#179 `Ascenderunt populi, et irati sunt` 暂直译「万民上来，就发怒」；#191 on filii ejus in sordibus` 暂译「在污秽中已非他的子女」；#198 `funiculus hereditatis` 暂译「产业的分额」。
- 验证：ode scripts/officium1962/ot-canticles-check.mjs --ids=165-213` 为 0 个问题；ode scripts/officium1962/ot-canticles-quotes.mjs` 报 `bad quotes 0`。未做浏览器验证，未提交、推送或部署。

### 2026-11-20 总述（抬头中文 + 旧约颂歌重做底本）

- **抬头中文**：scripts/officium1962/gcatholic-headings.mjs <年…> 抓 gCatholic 特殊形式历（繁体→OpenCC 简体）存到 
esources/officium1962-headings-zh/gcatholic-<年>.json（已抓 2025–2027）；psalms-zh-build.mjs 按 calendar.json 的等级对齐出 headings（等级、当日礼仪名、当日纪念）与 hourNames（夜课经、赞美经、晨经、辰时经、午时经、申初经、申正经、晚经）写进 psalms-zh.json；Office1962Viewer.vue 在拉丁抬头下显示中文名与等级、时辰名、「当日纪念」。纪念取自 gCatholic（DO 导出的 commemorations 字段是空的）。「降临后」是 gCatholic 对「圣神降临后」的简称，保持原样。2026 全年 365 天均有。未浏览器核对。
- **旧约颂歌改用思高 epub 底本**：
esources/officium1962-ot-canticles/sigao-epub-ot.json（《思高本.epub》，繁→简，Jer 在 split_027+028）；条目数据改为 lines.json（canticles-ot-zh.mjs 只读它）；ot-canticles-check.mjs 校验结构，lines.base.json 为原始只读字段备份，lines.pre-codex.json 为 Codex 前版本。先由 agy 打磨 1–66（之后 agy 配额用尽，约 154 小时后重置），67–213 由 Codex 打磨；所有「思高本作」引文已核对为逐字出自 epub。难解拉丁句见各组 log（codex/codex-out/ot-canticles-*）。

### 2026-11-20 罗马大日课显示层整理（未提交）

- 新增 `features/officium1962/presentation.ts`（+ `presentation.test.ts` 6 项通过）：标题 `{出处}` 拆成中文小标签（如「出处：圣人本日专用」），并去掉正文首行重复的 `Invitatorium {…}` 等；`_` 改为间距；`%Laudes%` 去 %；行末 `..` 改 `.`；圣咏/读经节号缩小放左上角；`Prov. 31:10-11` 等经文出处用小号灰字；红字只用于 (genuflectitur)、(Fit reverentia)、(percutit sibi pectus)、`Benedictio.` 标签与整行礼仪指示，当念正文不再标红；`rubricLines` 与正文重复的不再重复显示（修复 Prima「Pater Noster dicitur secreto」和晚经 Confíteor 出现两次）；「当日纪念」移入抬头区。
- 改动文件：`LiturgicalBlockRenderer.vue`、`Office1962Viewer.vue`。已重启 4859 开发服务，用无头 Edge 取 2026-11-19 四个时辰的渲染页核对（无 `{ex`、`%`、`_` 行，重复消失）并看了赞美经截图；其余日期/时辰未逐页看。
- 未做：「出处」中文词（`habentur`、`specialis` 两种括注）暂显示拉丁原文；未跑全量 vitest。
- **2026-11-20 续**：FIXED 新增晚经短对答咏（In manus tuas / Redemísti / Comméndo）、Custódi nos 对句、Ant. Salva nos、集祷经结语 Per Dóminum…（取香港本，万有真原此处是意译短结语）、Prima 结尾祝福（Dóminus nos benedícat＋Fidélium ánimæ）、Salve Regína 十行及 ℣℟（时辰礼仪译文按拉丁行拆开，个别行序略调）；Et clamor meus 译文改句号；1 Pet 5:8-9 类出处不再被当作节号 1；Commune 标签改「共同礼（圣人通用）或节日专用」。已重跑 psalms-zh-build、重启 4859，渲染页验证 2026-11-19 晚经/晨经。未配中文：Benedícat et custódiat（晚经末尾祝福，时辰礼仪无对应）、各集祷经正文、Per eúmdem 等其他结语。

### 2026-11-20 圣经读经中文（思高为底，按拉丁通行本改写）——流水线已搭好，Codex 正在做

- **范围**：1962 日课里直接取自圣经的读经行（短读经/小读经/夜课圣经读经），共 4457 条拉丁行（约 50.7 万字）；集祷经、非圣经读经（圣人传记、教父讲道）不在此列。
- **底本**：`resources/officium1962-readings/sigao-bible.json`（`readings-sigao-extract.mjs` 从《思高本.epub》全本抽出，73 卷、35624 节，繁→简；epub 解压到临时目录后传入）。查经文：ode scripts/officium1962/readings-sigao.mjs "Sir 1:11-15" --pad=2`。
- **数据**：`resources/officium1962-readings/lines.json`（`readings-extract.mjs` 从 shared/blocks 生成；` 1–346 是无节号的整段读经＝小读经/短读经，347 起是夜课按节分行读经；`sigao` 字段是按引文自动取的思高草稿，可能错位；**Codex 开始后不要重跑 readings-extract**，会重排 n）。`lines.base.json` 是只读字段基线。规格 `scripts/officium1962/codex/TASK-readings-zh.md`；校验 `readings-check.mjs --n=A-B [--warn] [--filled]`；Codex 启动 `codex/run-readings-zh-codex.ps1 -Groups '1-346','347-650'…`（串行，避免同时改同一 JSON）。
- **前台**：`psalms-zh-build.mjs` 读 lines.json 中有中文的行并入 `canticles`/`canticleNotes`（键＝拉丁行字母哈希，节号不计）；渲染器对颂歌/读经注释在块内重新编号（注1、2、3…，不再显示全局号）。
- **进度**：我手工做了 3 条样本（Prov. 31:10-11、1 Pet 5:8-9、Jer 14:9）并在 2026-11-19 赞美经页验证了粗体/注释显示；已启动 Codex 做 n=1–346（日志 `codex/codex-out/readings-codex-1-346.log`）。**未做**：n=347–4457（夜课圣经读经），待 1–346 验收质量后分批启动；Codex 产出尚未人工抽查。
- **圣母对经**：Salve Regína 十行已核对，含义与拉丁相合，仅「Et Jesum, benedíctum fructum ventris tui」一行时辰礼仪译文漏了「腹中蒙福的果实」，已改写加粗并附注（`canticles-zh.mjs`）。另三首圣母对经（Alma Redemptoris、Ave Regína cælórum、Regína cæli）尚未配中文。
- **Codex 分组**：整段 1–346 一次交给 Codex 它只做了 7 条就停；改为每组 30 条串行（约 3 分钟/组，启动命令见 
un-readings-zh-codex.ps1，脚本已支持逗号分隔组名）。1–346 共 12 组 2026-11-20 00:35 起在后台跑。已发现的质量问题（待人工/后续复核）：n=18 Exod 23:22-23 出现「打击打击你的人」（应为「打击那些打击你的人」）；Codex 产出整体未经拉丁文复核。n≥347（夜课圣经读经约 4100 行）尚未启动，预计需 130+ 组、约 6–7 小时 Codex。

### 2026-11-20 晚：小读经完成、三首圣母对经已配、读经改用分组文件

- **三首圣母对经**（Alma Redemptóris、Ave Regína cælórum、Regína cæli）及其 ℣℟ 已配中文（`canticles-zh.mjs`，注释同颂歌）：时辰礼仪译文意译处按拉丁行改写加粗并附注；Ave 的 ℣℟（Dignáre me / Da mihi）时辰礼仪数据没有，据拉丁新译并注明待复核；Alma 的 ℣℟（三钟经）用通行译法。集祷经（Grátiam tuam 等）仍未配。
- **小读经/短读经（n 1–346 + 补充 17 条＝363 条）已由 Codex 做完**，`readings-check.mjs` 0 个问题，已并入 `lines.json` 并生成 public 数据；覆盖全部 Capitulum 与 Prima/Completorium 短读经。语义未经拉丁文专家复核；其中礼仪引语（「那时候」「以下从略」）也被补出并附注。
- **事故与改法**：最初让多个 Codex 串行改同一个 `lines.json`，第 121–150 组把文件改坏（丢了 n 1–149，且部分 zh 错配），已用 `lines.base.json` 恢复，坏文件已删除。现改为：`readings-shard.mjs split 30 [起n] [止n]` 切成 `resources/officium1962-readings/groups/g-XXXX-YYYY.json`，每个 Codex 只改自己的组文件（可并行 3 个，12 组约 6 分钟），完成后 `readings-shard.mjs merge` 合回；`run-readings-zh-codex.ps1 [-Groups …] [-Parallel 3]`，已写满的组自动跳过。
- 另：`Col 1;16-18`（上游引文里的分号笔误）已被 extract 容错，并手工加为 n=4458；本节标题的 ` 只在重跑 `readings-extract.mjs` 前有效。
- 渲染器改动后开发服务需重启才生效（4859 已重启）。
- **未做**：夜课圣经读经 n=347 起约 4100 行（等用户决定）；集祷经；Benedícat et custódiat。

### 2026-11-22 时辰礼仪：第一晚祷/夜祷标题（未提交）

- **问题**：数据一天只有一个庆典标题，但周六晚祷、夜祷（及节日前夕）的内容已是次日主日/节日的第一晚祷（引擎已装配好，例：11-21 圣母献于主堂纪念日的晚祷=基督普世君王节第一晚祷），页面仍显示当日标题。只改前端。
- **改动**：新增 `features/liturgiaHorarum/eve.ts`（`hasFirstVespersOfNextDay`：按礼历等级表判断，次日须为主日/节日，或落在主日的主的庆日；次日等级高于当日；同为节日时次日胜；另外若当日晚祷祷文与次日相同则也算——引擎对周六主的显容节给出主日第一晚祷）、`eve.test.ts`（9 项）、`data.ts` 的 `loader.eve(date)`（取次日默认庆典）、`pages/liturgia-horarum/index.vue`（晚祷 mv、夜祷 mk 时标题换成次日，时辰行加「I / 第一晚祷」「post I Vesperas / 第一晚祷之后」）。
- **验证**：对 2021–2036 全部日期比对（`artifacts/scratch/eve-validate.mjs`，以祷文块是否与次日相同为旁证）无矛盾；`vitest run features/liturgiaHorarum` 60 项通过；无头 Edge 取 11-21 晚祷/夜祷显示基督普世君王节，11-21 晨祷仍为圣母献于主堂，11-14 晚祷显示常年期第三十三主日，11-22 晚祷无标记。未测中文/并排视图的截图；vue-tsc 因环境缺类型定义无法运行。
- **未做**：晨祷 preces（圣母周六纪念，键 `SPMVSr_PROSBY_*`，共 11 条）两版中文均缺，来源数据缺，待补（候选：《每日颂祷》OCR）。

### 2026-11-22 罗马大日课（1962）：第一晚祷/晚经标题（未提交）

- **问题**：DO 已解决并行礼规，周六晚祷印的是次日主日/一级节日的第一晚祷（祷文即次日赞美经的祷文），但页面标题仍是当日（例 11-21：显示「献圣母于主堂」，内容是主日第一晚祷）。
- **判据**：`features/officium1962/eve.ts`：当日晚祷的主祷文＝次日赞美经的主祷文，且（次日是主日，或不等于当日赞美经祷文）。对 2026 全年核对：只命中 60 天——各周六接主日、一级节日前夕（主显、若瑟、报喜、升天、圣神降临、圣体、圣心、施洗约翰诞辰、彼得保禄、圣母升天、诸圣、圣诞等）及平日接节日；一等/二等节日周六（升天、圣马可、圣雅各伯等）保持自己的晚祷，无误判。
- **改动**：`pages/officium-1962/index.vue` 在晚祷、晚经时取当日赞美经、次日赞美经（晚经另取当日晚祷）比较，命中则把次日的 day 传给 `Office1962Viewer.vue` 的新 prop `eveDay`：标题、中文抬头（等级）换成次日的，时辰行加「次日第一晚祷 · I Vesperæ」/「第一晚祷之后的晚经（属次日）」，并隐藏当日纪念（它们不属于这次晚祷）。次日不在数据内（12-31）时保持原样。`eve.test.ts` 6 项通过。
- **验证**：无头 Edge：11-21 晚祷/晚经显示「Dominica XXIV et Ultima Post Pentecosten · 二等」，11-21 赞美经仍是献圣母于主堂，11-22 晚祷与 12-31 晚祷无标记，11-14 晚祷显示次日主日。未看并排/窄屏。`schema.test.ts` 有 1 项失败（valaxy.config 导航断言），为此前已有。晚祷中对被取代日的纪念（commemoratio）未单独标出。

### 2026-11-22 《每日颂祷》通用部份 OCR（Codex，已写满 280 页，未核对）

- **范围**：PDF 第 1202–1481 页（第一册，「通用經文部份」：教堂奉獻日、聖母慶節、使徒、殉道者、牧者、教會聖師、貞女、聖人、聖婦、會士、慈善家、教育家通用；1202 为部份标题页，1203 起正文，1481 是「聖人專用部份」标题页）。竖排繁体影印，无可用文字层。已抽 1203–1205 页看过，版面与书页号对应（PDF 1203 = 书第 607 页）。
- **做法**：`scripts/liturgia-horarum/codex/TASK-ocr-commons.md`（逐页逐字转录成横排，每竖栏一行，块间空行，保留 ※＋☆ 等符号，看不清写〔?〕）+ `run-ocr-commons.ps1`（每批 10 页、并行 3，`codex exec -m gpt-6.1-terra high`，可重跑续做，已写满的批次跳过）。输出 `scripts/liturgia-horarum/codex/ocr-out/commons/b<起>-<止>.jsonl`，每页一行（pdf_page、book_page、header、kind、text、uncertain、note）；日志 `.log`、`.last.txt` 同目录。启动时间 2026-11-21 12:17（本机时间）。
- **未做**：转录未经人工逐字核对；后续要把中文与拉丁通用部分配对（含补出 `SPMVSr_PROSBY_*` 圣母周六 preces 的中文）并入库，尚未开始。
- **2026-11-21 12:50 结果**：1202–1481 共 280 页全部写入（前 138 页 high、其余 medium 推理），不确定字合计 2 处；抽查 PDF 1447 页（使徒慶節通用經文的对经）与原图逐栏一致。仍须抽样核对形近字（祢/你、簡/揀等）与「晨禱：」标签后的行断。

### 2026-11-22 通用部份 OCR 配对：机制已通，试点 2 条（未提交）

- **机制**：`scripts/liturgia-horarum/build-ocr-commons.mjs`（`--check` 只校验）读 `ocr-commons-pairs.json` 的配对 `{id, kind, block, row, key, pages, from, to}`，**从 OCR 转录里按首尾词截取中文**（忽略空白与断行，不手打、必须唯一命中），按 kind 重排版面（preces：引言、答句、每条「祈求，\n—— 回应」，与万有真原一致），再做结构校验（preces：拉丁 partV 条数＝中文「——」行数，总行数＝2+2n），OpenCC(hk→cn) 转简体，写 `public/data/liturgia-horarum/zh/ocr-commons.json`（键＝`rowHash('ocr', 拉丁行 html, '')`，所以内容完全相同的拉丁行都命中）。`data.ts` 的 `chinese()` 在两源和 bios 都无中文时回退 `ocrZh`：香港本显示繁体，简体视图显示 OCR 简体并标「取自香港本」。注意 `build-data.mjs` 会清空输出目录，重建后须重跑本脚本（与 build-bios 相同）。
- **试点**：圣母周六纪念晨祷禱詞第一式（PDF 1268，覆盖拉丁 `SPMVSr_PROSBY_0` 的 10 个相同行）与第二式（PDF 1268–1269，1 行），共 11 条，即此前缺中文的全部 `SPMVSr` 行。`data.test.ts` 加了 2026-11-21 的真实数据测试，`vitest run features/liturgiaHorarum` 61 项通过。**未在浏览器看渲染**。
- **范围核算（2026-11-22 更正）**：此前写的「约 44000 行无中文」是**错的**——那次统计把 2021–2036 全部年份、所有可选版本、无键的礼规说明行都算进去了。按真实渲染路径（`loader.chinese()`）重测 2026 年全部庆典选项与版本：7982 个块、26046 个带键的拉丁行，无中文 3276 行，但**不同的拉丁行只有 374 个**；默认庆典逐日看，缺口仅 1.7%（827/49445）。374 个不同行的构成：圣人专用诵读二（LECTIO ALTERA）184、圣人专用集祷经 103、圣人赞主曲/谢主曲对经 27、圣人诵读一/其他读经约 31、天主经引言 10 句（造成 2609 行，每天晨祷/晚祷都缺）、圣母周六纪念（`SPMVS*`：对经、赞美诗、短答唱）约 15。通用部份 OCR 对其中的**圣母周六纪念**直接适用（PDF 1259–1269），其余需要圣人专用部份（第一册 1492–1642、第二册 3289–3418、第三册 5121–5537 等）的 OCR，或天主经引言的固定译文。- **缺口归属（2026-11-22 查，不含天主经引言）**：2026 年 471 个庆典里 127 个有缺口；其中 94 个是**自由纪念**（共 106 个自由纪念，仅 12 个无缺口），缺的基本是该圣人专用的诵读二与集祷经（每个约 5 行），其余约 230 行（圣咏集周部分）都有中文；另 33 个非自由的庆典各缺 1–6 行：圣诞期平日、复活期主日赞主/谢主曲对经、使徒庆日诵读、若干必行纪念（圣多明我、圣金十字若望、圣安博等）、圣母无染原罪节的圣咏。用户决定：天主经引言不必补；星期六纪念圣母另有专门组件，暂不处理。
- **必行日缺口的原因（2026-11-22 查）**：不是通用/平日经文交叉使用造成的。缺的行键都是当日专用文本 ID（如 `14DEC_MODLITBA`、`03JUL_cCIT2`、`VN2_cCIT1_6PI`、`ADV13STR_rBENEDIKTUS`），跨 2021–2036 全部年份，缺中文的 543 个不同拉丁行里只有 16 个在别处有完全相同的拉丁与中文——即两个中文源（万有真原、香港本）的文本库里**本来就没有这些 ID**。2026 年默认庆典里的具体情形：诵读日课的诵读一/二及其答唱（圣多马、圣金十字若望、圣安博、圣诞期周三/六、复活期第六周五/六、常年期第 12 周四/第 23 主日、将临期 12-16 等整日缺）、部分赞主曲/谢主曲对经（复活期第 4、5、7 主日，圣高比，将临期第 3、4 主日，圣诞期主显前平日）、少数圣人集祷经（金十字若望、安博）与赞美诗。核实时注意：`artifacts/scratch/why2.mjs` 第一版曾把 titles 文件的 `{blocks:…}` 外壳当成块内容，误报"无块"，已修正，结论以 `loader.chinese()` 为准。
- **更正（2026-11-22，用户指出 7/25 万有真原有）**：上一条"两个中文源本来就没有这些 ID"**不成立**。核对万有真原日页（`index.php?m=daily&stype=let&date=…`，诵读）：7/3 圣多马、7/25 圣雅各伯均有「诵读一 格前 1:18–2:5 / 或 4:1–16」及对答咏，7/3 另有诵读二（大国瑞福音释义），8/8 圣多明我有诵读一（欧 6:1–7:2）和诵读二，我们的数据却缺（7/25 的 1:18–2:5 已在数据里，缺的是"或："第二项 4:1–16 及其对答咏——疑似抓取只取了"或："前的第一项）。另一类是**日历差异**：万有真原按中国大陆历（耶稣升天、主显节移到主日），5/15、5/16 的诵读一（若一 3:11–17、3:18–24）比拉丁数据同日（3:1–10、3:11–17）晚一格，1/10 也不同（依 66:10–14,18–23 对拉丁 依 63:19b–64:11），按日期对应会错位，应按经文出处/作者与对答咏出处来配对。此前对原因的判断作废；根因待确认（站点有、数据无，外部 zh 项目的抓取/对齐环节不在本仓库）。

### 2026-11-22 万有真原日页抓取补缺（Codex 抓取，配对为脚本+人工核对；未提交）

- **抓取**：`scripts/liturgia-horarum/wanyou/`（`TASK-scrape.md`、`run-scrape.ps1`、`scrape.mjs`、`gap-dates.json`）。Codex 串行抓了 183 个日期（107 个有缺口的日期 + 76 个±2 日邻日，因站点按中国大陆历）的 诵读(let)/晨祷(lod)/晚祷(ves) 各 183 页，另有部分 夜祷(comp)/日间(med) 31 页；结构化文本在 `out/text/<date>-<stype>.json`（`out/raw` 原始 HTML 已 gitignore）。
- **配对**：`scripts/liturgia-horarum/build-wanyou-gap.mjs`（`--check`、`--report`、`--review`、`--core`）→ `public/data/liturgia-horarum/zh/wanyou-gap.json`（键 `rowHash('wy', 拉丁行, '')`，值 hans/hant/src；`data.ts` 的 `wanyouGapZh` 在两源与 OCR 都无时回退：简体视图直接用，香港本视图用 OpenCC 转繁体并标「取自万有真原」）。三种配对：①读经与对答咏按经文章节号自动配（需书名一致，如 格前 4:1-16 不会配到 弗 4:1-16；对答咏首个章节相同时也认，且优先整段相同）；诵读二（教父文）按其对答咏出处配；②`wanyou-gap-approved.json` 里人工核对过的按日期配（可指定另一日期，应对日历错位，如 5/16 的奥斯定诵读二在站点的 5/15）；③`wanyou-gap-manual.json` 按行键指定页面与小节（集祷经、对经）。**中文取自抓取文本原样，不改写**。
- **已补**：71 个拉丁行（圣多马/圣雅各伯/圣巴多禄茂/西满犹达的诵读一「或：」格前 4:1-16 及对答咏、圣雅各伯诵读二与答唱、圣金十字若望诵读二与集祷经、圣安博诵读二与集祷经、圣女小德兰诵读二、复活期第六周五/六的诵读二与若一对答咏、将临期 12/16 赞主曲/谢主曲对经、12/20 对经、5/17 赞主曲对经、圣母无染原罪节日间祈祷两首圣咏对经，及其他自动配上的）。测试 `vitest run features/liturgiaHorarum` 62 项通过（新增 2026-07-25 诵读测试）。
- **效果**：2026 年默认庆典（首个版本）带键的拉丁行 52215 行，无中文 44 行（此前约 97 行，不含天主经引言）；所有庆典选项/版本合计，不同的无中文拉丁行由 374 降到 314。
- **仍缺（站点本身没有或与拉丁不同，未硬配）**：圣诞期 1/7、1/10 的诵读（站点按大陆历是另一篇）、圣高比 8/14 的赞主曲对经（站点显示的是平日）、常年期第 19 周六等欧瑟亚 5:14–7:2（站点 6:1–7:2，范围不同）、将临期第三主日 12/13 及复活期第 4、5 主日的赞主曲/谢主曲对经（站点用的是另一组对经）、圣西里尔 6/27 与圣庇护 9/23 的集祷经/诵读二、圣人赞美诗（站点译文与拉丁不对应）。自由纪念的专用诵读二/集祷经站点基本没有（中国大陆历不采用）。

- **后续计划已写成交接文档**：`docs/LH_BOOK_GAP_FILL_PLAN.md`（从《每日颂祷》PDF 补剩余缺口：先定位页码→转录并提出配对→核对→视命中率再做自由纪念）。

### 2026-11-22 《每日颂祷》缺口补齐：A 类与 C 类样本已配对（未提交）

- **做法**：`scripts/liturgia-horarum/codex/gap-targets.json` + `TASK-gaps.md` + `run-ocr-gaps.ps1`/`run-ocr-gaps2.ps1`（Codex 定位并转录，输出 `codex/ocr-out/gaps/*.jsonl`，格式同 commons 另有 `target`）。配对写在 `scripts/liturgia-horarum/ocr-gap-pairs.json`（与 `ocr-commons-pairs.json` 一起被 `build-ocr-commons.mjs` 读取）；该脚本新增 `reading`/`responsory`/`versicle`/`collect`/`antiphon` 排版（`head` 指标题行各占几栏）并读取 `ocr-out/gaps/` 与 `gaps/saints/` 的转录。`zh/ocr-commons.json` 现 35 行，`vitest run features/liturgiaHorarum` 62 项通过。**页面渲染未在浏览器看过。**
- **已配（拉丁与中文逐条读过，确为同一篇）**：1/7 诵读二答唱、短答唱、赞主曲对经；1/10 诵读一（书 依 64:1–11＝拉丁 63:19b–64:11，编号差一节）、诵读二（济利禄）及两个答唱、短答唱；圣雷孟诵读二/答唱/集祷经；圣济利禄（6/27）诵读二/答唱/集祷经；圣佳年（9/19）诵读二/答唱/集祷经；复活期第六周五 若一答唱与大良诵读二及答唱；12/16 圣宜仁诵读二及答唱；拉特朗奉献日 彼前 2:1–17 及答唱；7/22 答唱；常年期第 12 周四（撒上 21:1–9＝拉丁 21:2–10）诵读一二及答唱；第 23 主日（耶 37:20＝37:21）诵读一二及答唱。
- **确认书里没有或对不上，不配**：圣高比 8/14、圣庇护 9/23（8、9 月圣人条目中无）；将临期第三主日、圣家节、复活期第四/五主日的对经（书中措辞与新版拉丁不同）；1/7 诵读二（书中是另一篇讲道，拉丁是金言伯多禄 Sermo 160）；圣多明我诵读一（书 欧 6:1–7:2，拉丁 5:14–7:2，范围较短）；圣安博赞美诗（书转引通用，与拉丁不同）。
- **C 类命中率**：圣雷孟、圣济利禄、圣佳年三个自由纪念，诵读二、答唱、集祷经与拉丁全部对得上。已据此用 `run-ocr-saints.ps1` 转录其余自由纪念的圣人专用页（页码表 `codex/gap-saint-pages.json`，186 页，输出 `ocr-out/gaps/saints/`）；转录后须同样逐条核对再入 `ocr-gap-pairs.json`。书里没有简介条目的 13 个自由纪念日（见该表生成脚本的输出）暂未覆盖。
- **约定**：集祷经中文不含「以上所求…」结语（书中本来没有）；书中答唱省略号「答：祂以愛⋯」原样保留；转录未经逐字校对，仍可能有形近字。

#### 2026-11-22 续：自由纪念（C 类）转录与配对
- **转录**：`scripts/liturgia-horarum/codex/run-ocr-saints.ps1` 转录了 177 页圣人专用页（`ocr-out/gaps/saints/`），页码表 `codex/gap-saint-pages.json`。转录未逐字校对。
- **配对（半自动）**：临时脚本 `artifacts/scratch/autopair.mjs`（依赖 `build-wanyou-gap.mjs --check --dump-gaps artifacts/scratch/gaps.json` 导出的仍无中文拉丁行）按日期从转录里切出诵读二/答唱/集祷经，写入 `ocr-gap-pairs.json`（id 以 `auto-` 开头，重跑会覆盖），`len` 字段让 `build-ocr-commons.mjs` 校验截取长度。**每个日期人工对照拉丁（作者与篇名、答唱出处、集祷经大意）后才放行**；标题行的折行按列宽启发式判断，个别标题可能被拆错。`zh/ocr-commons.json` 现 164 行，`vitest run features/liturgiaHorarum` 62 项通过。页面渲染未在浏览器看过。
- **已放行**：约 60 个自由纪念（如 2/3 圣乐修、3/17 圣博第、4/21 圣安生、5/18 圣若望一世、6/6 圣诺博、10/6 圣博诺、11/3 圣玛定…），每个按拉丁实有的缺口补诵读二/答唱/集祷经。
- **拒绝（书中同日是另一位圣人或另一篇，不配）**：9/9 之外的 12/12（拉丁瓜达卢佩，书中是圣若安）、10/9（拉丁纽曼，书中是圣德宜）、10/16（拉丁玛加利大）、7/20（拉丁阿颇理纳）、8/25（拉丁加拉桑）、1/27（拉丁梅利契）、9/28（拉丁文策斯拉）、5/29（拉丁保禄六世）。
- **仍缺**：书里没有对应条目的 26 个日期（后进礼历的圣人、四旬期日等）；几个条目的集祷经因页未转全而缺（6/2、6/6、6/22、6/19、7/21、10/14 等），可补转下一页再配；将临期/复活期/常年期各主日的对经（书不按甲乙丙年）；圣母周六纪念等。仍无中文的不同拉丁行约 315 个（不含天主经引言、圣母周六）。

#### 2026-11-22 续二：补转页、1/11–12、1/2、四旬期、常年期周日配对
- 第三轮 Codex（`run-ocr-gaps3.ps1`、`run-ocr-gaps4.ps1`，输出 `ocr-out/gaps/pass3/`）补转了 12 页圣人专用后续页并定位了几项；`autopair.mjs` 修了「結束禱詞」后有空行导致集祷经漏取的问题，补上约 20 条集祷经与 06DEC/08MAR/25MAJ 的诵读二与答唱。
- 新配（手工核对）：1/11 晚祷对经与祷词、1/12 诵读二（福士德）、答唱、短答唱、晨祷对经、祷词、集祷经；1/2 圣西略诵读二与答唱（拉丁是圣大巴西略，书中同篇）；四旬期第四周四 大良诵读二与答唱（诵读一书缺拉丁 12:16，不配）；第 18 周六 圣宜仁诵读二与答唱；第 26 周四 波利卡普诵读二与答唱；第 6 周四诵读一二及答唱、第 7 周四诵读二及答唱。`build-ocr-commons.mjs` 的 `preces` 新增 `breaks`（书中标点缺失时指定另起一条的行首）。`zh/ocr-commons.json` 现 201 行，`vitest run features/liturgiaHorarum` 62 项通过，页面渲染未看。
- 核对后不配：访亲节简短读经（拉丁 友 13:18-19，书中 友 14:7b）与短答唱（拉丁无书中领句）；第 9 周杜罗泰诵读二（书中第 9 周周四是另一篇，其余日期 Codex 未找到）。
- Codex 另在 `scripts/liturgia-horarum/codex/progress.md` 留了它自己的进度记录，可忽略或删除。

#### 2026-11-22 收工
- 7/21 圣乐伦集祷经已补（页间空行导致漏取，已修 `autopair.mjs`）。`zh/ocr-commons.json` 202 行，vitest 62 项通过。
- 总结文档：`docs/LH_BOOK_GAP_FILL_RESULT.md`（补了什么、对不上不补什么、怎样重跑）。更正：自由纪念补了 56 个圣人（此前写「约 60」不准）。本阶段到此结束，未提交、未部署。


- **2026-11-24（时辰礼仪，11/23 圣克莱孟）**：殉道者通用赞美诗（诵读日课 8f70…、晨祷 87af…）原先配错（香港本填了若撒法、万有真原是牧者通用/他篇），现 zh/fixes.json 置空两版，改走《每日颂祷》OCR（ocr-gap-pairs.json 新增 kind hymn，PDF 1317/1326，保留「聖○○」，页面按当日圣人名代入：titleZh.ts saintNameZh、celebrationNamesHant.json（build-names-hant.mjs 生成）、LhHour.vue saintName）。build-ocr-commons.mjs：书中省略的答唱（「答：因為天⋯」）从首条完整答句补全，共 62 条；5 条把对经抓进答唱的配对已改 	o；集祷经补上拉丁有而书中省略的结束语（Per Dominum…/Per Christum/Qui tecum…，其余结束语未识别时会警告）。data.test.ts 新增 11/23 测试；itest run features/liturgiaHorarum 63 项通过；未浏览器核对。未做：其他圣人/通用部分是否还有同类错配的全面核查；万有真原圣咏 23 等处带「（圣依勒内）」的引语未动。
