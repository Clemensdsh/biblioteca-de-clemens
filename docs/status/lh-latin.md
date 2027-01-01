# 时辰礼仪（新礼）· 拉丁与引擎

更新：2027-01-01。中文部分见 `lh-zh.md`。

## 现状

- 页面 `/liturgia-horarum/` 在浏览器里用 lh-engine 实时拼装，范围 1900–2199，不再读按年预生成的数据。弥撒页嵌入的日课（`components/missale/MissaleMass.vue`）、`/dies/` 现行礼一行、弥撒礼历（`features/missale/calendar.ts`）也用同一引擎的礼历。
- 引擎仓库 `Q:\Web-biblioteca\lh-engine`：纯 TS，零依赖。公开远端 <https://github.com/Clemensdsh/liturgia-horarum-engine>（12-23 建，含 `data/`，MIT，README 有中文简介）。对拍工具读旧导出与 SQLite 的位置可用环境变量 `LH_LEGACY_EXPORT`、`LH_SQLITE` 指定（`tools/lib/source.ts`）。
  - `src/calendar/`：通用罗马礼历（2021–2036 共 5,844 天与旧数据 0 差异）。
  - `src/engine/assembler.ts`：8 个时辰拼装（5,844 天×全部庆典×8 时辰逐行 0 差异；1900–2199 共 109,573 天 0 报错）。
  - `src/browser/client.ts`：`BrowserLhClient`，按需取分片；`src/zh/titleZh.ts`：300 年中文庆典名。
  - `data/latin/{core,rows,saints,temporal}.json`：拉丁语料与配方，是权威源。最初由 `tools/legacy/` 从 lh 目录的 SQLite 底库抽出，`tools/legacy/` 不要重跑。
- 同步到网站：`features/liturgiaHorarum/engine/`（同步产物，不要手改）、`public/data/liturgia-horarum-bundles/`（55 个文件，约 17.4 MB，未压缩）。
- 网站侧接口：`features/liturgiaHorarum/data.ts` 的 `LiturgiaHorarumLoader`（manifest/day/eve/chinese）不变，内部调用 `BrowserLhClient`。测试数据来自 `features/liturgiaHorarum/engineTestData.ts`（按 2021–2036 逐日拼装）。
- 上游 `Q:\文库\新礼拉丁日课进度\lh`：2014 年拉丁 PDF、旧 sourcekit 运行时与 SQLite 底库。12-31 审计（脚本 `coverage_scan.py`、`corpus_audit.py`、`option_blocks.py`、`commons_decl.py`，`pdf_units.py`/`vel_reach.py` 已改读 lh-engine `rows.json`，结果在 `check/`）：PDF 全书正文对底库覆盖 89.0%、对语料 82.3%；季节、平日、圣人专有没有缺文本（B 类只是标题与礼规行）；总则与 Ordinarium 是礼规说明文，不补。**真缺文本约 20 篇**：Hilarius 讲 Ps 126（Pro fundatore Ecclesiæ）、圣母午时祷短对答「O quam gloriósa est mater」、四篇福音 Mc 15,1–41 / Lc 23,1–49 / Mc 15,42–47 / Lc 23,50–56（四旬期附录）、祝福式 Formulae benedictionis 约 10 多式（四卷各一份）、4 月 28 日 Ludovicus Maria 集祷经「Deus, qui gressus」、Formulae actus 一段。其余在底库里有，只是配方没给选项。
- **通用部分选项（12-31 试点，只做了 1 月 20 日 Fabianus）**：印本在圣人专有部分写「De Communi unius martyris, 1531, vel pastorum: pro papis, 1555」，即庆典可取几个通用部分。`data/latin/commons.json` 定义通用部分（标签、底库块前缀）并声明庆典→通用部分；`tools/latin/expand-commons.ts` 据此把配方里取自通用部分的栏目（赞美诗、简短读经与短对答咏、福音颂对经、祈求）改成 choice，默认项仍是原来的行，选项是另一通用部分的同栏目（`commons-render.ts` 渲染，已对语料现有行逐类核对）。选项带 `src`（来源）：页面上选了某个来源，后面同来源的选择自动跟着选，前面的不变（`features/liturgiaHorarum/carrySource.ts`）。拼装器 3 处要认这类 choice（`cm` 标记）。验证：`verify-hours` 与基线逐行一致，300 年 109,573 天 0 报错。
- **延长守夜（附录「Cantica et Evangelia」，2027-01-01 拉丁全部做完，中文未做）**：礼规 GILH 73——诵读日课两篇读经之后、《赞主诗》（四旬期无）之前，加圣歌和福音。印本四卷各有一份附录（1319–1346、3246–3294、5128–5161、6976–7008 页；书签范围有缺页，按整段取）。数据 lh-engine/data/latin/vigil.json（由 lh/build_vigil.py 生成，不要手改）：78 个庆日 → 254 个配方版本（lt:vigil，标签「延长守夜：…」）：将临期至常年期各主日、圣周（周五三篇受难记、周六三篇福音）、复活期、圣三、圣体、圣心、基督普世君王、降生、主显、圣家、天主之母、洗礼、圣母始胎无染原罪、报喜、献主、洗者若翰、伯多禄保禄、显圣容、升天、举扬圣十字架、天使长、诸圣、圣若瑟，以及通用部分（祝圣教堂、圣母、宗徒、殉道者〔两组〕、一位圣人/贞女〔两组对经〕）挂到 20 个无专有条目的节日上（宗徒各节、圣母访亲与诞辰、拉特朗、斯德望、劳楞佐、圣婴殉道、抹大拉）。做法：圣歌正文和对经取底库（chval_*vg、*_cantvg），版头（序号、出处、标题、新约引言）按印本覆盖（底库出处写法不同：Sir/Eccli、Tob/Tb、Chr/Par、Ap/Apc），印本与底库字句不同的三处用 patch 改成印本（uild_vigil.py 的 PATCH）；福音正文取 PDF 文字层（igil_parse2.py：同一基线被拆开的行并回，节号后、引号内的 ./i 是文字层对空格的写法；各卷同一段福音字句偶有不同，按印本各存一份，相同的共用一行）；礼规行（「Evangelium de Communi, e Lectionario Missæ」等）原样成行。对经前后各一遍；第二卷各对经印「(T. P. allelúia)」，照印。对印本核对：lh/check_vigil.py（圣歌 0 处实质差异，对经全部找到）。erify-hours 忽略 lt:vigil，与基线逐行一致。网站测试：psalmTone.test 圣咏篇数 670→712，ubricsZh.test 对附录福音礼规行放过（中文待补，来自三册中文附录，不自译）。
- **祝福式（Formulae benedictionis，附录，2027-01-01 拉丁做完，中文无来源）**：四卷各一份，共 24 个不同的式（二至四卷的圣人/通用 5 式相同，三四卷的「常年期」5 式相同，第一卷有自己的一套）。数据 `lh-engine/data/latin/blessings.json`（`lh/bless_parse.py` → `build_bless.py`；卷三、四文字层缺的红色 ✠ 已按页图补回；印本 `éffuget` 等原样）。挂接：`lh/bless_plan.py` 按时节/节日类别定哪些日子，`tools/latin/add-blessings.ts` 在晨祷、晚祷（含第一晚祷）末尾加一个 `BENEDICTIO` 选项栏目，**默认「不加祝福式」**，原来的结束式不动（568 个配方、1420 个时辰）：将临期、圣诞期、四旬期第五周与圣周一至四、复活期、常年期按时节；复活节、升天、五旬节、圣家、洗礼、三位一体、圣体、圣心、基督君王；圣母节日（含纪念）、宗徒节日、诸圣、祝圣教堂、亡者（按日期取第一卷本或二至四卷本）。`verify-hours` 忽略 `BENEDICTIO` 栏目，与基线逐行一致。中文：两个网站和扫描本都没有，空着；`rubricsZh.test` 对 3 条新礼规行放过。
- **再扫一遍漏文本（2027-01-01，`lh/gap_triage.py`：覆盖扫描里语料没有的区间逐个查底库）**：补了 4 处：5 月 21 日（圣克里斯托弗·马加良等殉道者）印本有自己的诵读二（Caesarius），配方原用殉道者通用的，改为专有；9 月 16 日、7 月 29 日诵读二的第二选项；11 月 2 日诵读一三选一（亡者日课的三篇，各带答唱；`tools/latin/add-readings.ts`、`reading-render.ts`，渲染器对语料现有 70 篇读经逐行核对）。亡者日课自己的两篇诵读二（无庆典用）放进 `commons.json` 的 `library`。其余未覆盖区间都是目录、索引、礼规说明（含「Omnia de octava Nativitatis…」、简短祷词引言），不补。`verify-hours`：5 月 21 日 12 天记为已知差异（旧导出用通用部分），其余不变。
- **通用部分等库存文本与结构核对（2027-01-01）**：`lh/block_gap.py` + `block_gap2.py`（底库块整块查语料、再查印本全文，抽样 24 字符片段重合 ≥85% 才算印本有）找出 97 个「印本有、语料没有」的通用部分块；`lh/lib_select.py` 选、`tools/latin/add-library.ts` 生成 `data/latin/library.json`：113 项（诵读一 58、诵读二 28、集祷经 19、赞美诗 7、短读经 1，另有第一晚祷项；带通用部分 id、时辰、栏目、印本页码、行锚点；诵读与答唱各一行，集祷经每篇一行带全结语与 Amen，印本缩写「Per Dóminum.」「Qui tecum vivit.」按语料惯例展开）。页面暂不读库，留给第 244 条自选圣人和votive。另有 6 项放在 `tempore` 下：主显节移到主日时 1 月 6/7 日的诵读一二和集祷经，升天移到主日时复活期第六周五、六的集祷经（本地历，通用历用不到）。**结构核对**：文本存在不等于用对地方，补了一轮午间时辰核对（`lh/audit_mid_hours.py`、`audit_feast_mid.py`）：只有 2 月 2 日献主节的午前/午时/午后祷短读经（Is 8,14 / 42,13 / 12,5-6 及答唱）和「Oratio, ut ad Laudes matutinas」被配方错用了平日的，已改（`tools/latin/add-mid-hours.ts`，旧导出同样用平日，`verify-hours` 记为已知差异）。其余节日午间配方都对得上。
- **全书对拍的结论与拉丁文规矩（2027-01-01 晚，用户定）**：覆盖扫描把「近似文本」也算覆盖，会漏；逐句精确对拍（`lh/audit_*.py`，见提示词）发现底库（Breviar.sk）与 2014 印本有差异。规矩：①底库文本无语法错误且已对应到中文的就认，只有对应不到中文或有疑点的才逐条对印本查；②底库比印本旧或不同可以（封圣后的 sanctum/beátum 等保留；印本自己的错字 `Preges`、`perpétuum benignitátem`、`bǽtam` 不改）；③**底库没有的文本必须从印本补**：印本约 1700 条对经里 192 条在语料中找不到（多数是通用部分诗篇对经等短块，进 `library.json`；另有圣母升天与降生期几条）、集祷经约 470 篇里约 6 篇差异/缺失。已知待补：圣母升天晨祷/午间/晚祷集祷经「Omnípotens sempitérne Deus, qui immaculátam Vírginem…」（现用第一晚祷那条）；访亲节晨祷祈求（引擎现用圣母周六的，印本自有，与底库不同）；`vn1_modlitba6stv/pi/so`（升天改主日时复活期第六周四五六集祷经）。另：「文字在不在」审计发现不了「用错位置」，需做逐庆典逐时辰的结构核对（下一步）。
- 新开会话继续补齐：提示词见 `docs/prompts/lh-completion.md`。
- 旧流程已作废：旧导出 `public/data/liturgia-horarum/` 和只针对它的 `scripts/liturgia-horarum/*.mjs` 已于 12-23 移出仓库（提交 `79b8a2fb`），放在本地归档 `Q:\Web-biblioteca\_archive\liturgia-horarum-old-export-2026-12-23\`，用几天没问题后删除。仓库里 `scripts/liturgia-horarum/` 只剩 `wanyou/`、`codex/` 原始素材和两个小脚本。

## 待办

1. **通用部分选项（12-31 已铺开）**：印本圣人专有部分的「De Communi」声明按页码对应到通用部分（`lh/commons_map.py` → `check/commons-map.tsv`，144 个标题块、116 个庆典有声明，61 个声明了多个通用部分），`lh/commons_json.py` 生成 `data/latin/commons.json`（通用部分定义：id = 底[/覆盖]，如「sancti-viri/educatores」= 圣人（男）为底、教育者一节覆盖；前缀按性别选；声明表；`rebase`）。`tools/latin/expand-commons.ts --write` 对 62 个庆典生成 525 个选项栏目、新增 30 行；默认输出不变（verify-hours 与基线逐行一致），例外：3 月 7 日 Perpetua 与 Felicitas 按印本改成「多位殉道者」通用部分为默认（两年内都在四旬期，2021–2036 的输出无差异）。`saints.json` 每个人物庆典有 `sex`（m/f/mixed；混合群体用阳性复数，印本如此；211 个词条，主、天使、奉献日无）。新选项的中文：涉及 112 行，香港本与万有真原各缺 33 行（等《每日颂祷》OCR）。复活期（`…ve` 块）未专门检验；没有专有诵读二、只写取自通用部分的圣人，诵读二要提供全套通用备选，尚未做。之后补真缺文本（见上，含二晚祷「Hi sunt quos / Hæ sunt, quas」一对赞美诗）与零星缺口（复活期八日后平日赞美诗 ad libitum 三组、夜祷节日变体约 6 条）。
2. ~~补充圣咏~~ 已了结（12-23 更正：此前写成“待定 (a)(b)”是误记）。11-14 已全量核对：节日的午前/午时/午后祷都已挂上补充圣咏（Ps 119–127），拉丁与中文对应；用户定中文沿用香港本/万有真原（写“他”），不另立《每日颂祷》版本。当时提到的 `装配状态` 内部提示行，引擎拼装时已去掉。资料：`docs/SUPPLEMENTAL_PSALMS_OCR_SOURCE.md`、`docs/archive/progress-2026-11.md`「下一步」第 2 条。
3. **短对答咏里的选项拆分**：具体范围待确认。
4. **回归基线将消失**：`tools/difftest/verify-hours.ts`、`verify-html.ts` 现在读本地归档 `Q:\Web-biblioteca\_archive\liturgia-horarum-old-export-2026-12-23\`。该归档按用户定几天后删除，删除后这两个对拍就跑不了，到时要决定改用什么基线（或从网站 git 历史取回）。
5. 手机宽度下目视检查引擎版页面（12-23 切换时未做）。

## 引擎仓库（12-23 用户定）

- 另开公开仓库 `liturgia-horarum-engine`，不并入 `officium-engine`：两边没有可共用的算法代码（1962 的日期等函数是照搬 Perl、连怪癖都保留的移植，不能与新礼礼历合并），合并只省一套同步脚本。两个仓库的 README 互相链接，都有中文简介。
- 上游 lh 目录的远端 `Ratio_computatralis_pro_Liturgia_Horarum_Latina`（私有）是旧引擎项目，网站不用，保持现状。
- 网站运行只读自己仓库里的分片（`public/data/liturgia-horarum-bundles/`），与引擎仓库无关。

## 入口

- 改引擎或拉丁数据：在 lh-engine 改，然后
  - `node tools/bundle/build-bundles.ts`
  - `node tools/difftest/verify-client.ts`（以及 `verify-calendar.ts`、`verify-hours.ts`）
  - `node tools/bundle/sync-to-site.ts ../biblioteca-de-clemens`
- 网站测试：`npx vitest run features/liturgiaHorarum features/coniunctio features/missale features/dies features/psalmTone`；整站 `pnpm run build`。
- 圣咏调式（拉丁 + 中文）：`docs/PSALM_TONES_HANDOFF.md`；排谱经验 `docs/SCORE_LAYOUT_LESSONS.md`。
- 日课与弥撒合并：`docs/missale/HORAE-MISSA-CONIUNCTIO.md`。
- 历史：`docs/archive/progress-2026-12.md`（12-23 三条为引擎接入经过）。
