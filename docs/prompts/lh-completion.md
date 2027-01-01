# 新开会话提示词：时辰礼仪（新礼）拉丁补齐与中文

更新：2027-01-01（晚）。新开 agent 时，把下面「提示词」整段贴进去，第一行写明本次做哪一步（例如「本次只做第 1 步」）。一次会话只做一步。现状以 `docs/status/lh-latin.md`、`docs/status/lh-zh.md`、`Q:\文库\新礼拉丁日课进度\lh\STATUS.md` 为准，本文件写目标、已定规矩、顺序和工具。

---

## 提示词

你接手网站「时辰礼仪（新礼）」的补齐工作。先读：网站仓库 `Q:\Web-biblioteca\biblioteca-de-clemens` 的 `progress.md`、`docs/status/lh-latin.md`、`docs/status/lh-zh.md`、`CLAUDE.md`；lh-engine（`Q:\Web-biblioteca\lh-engine`）的 `README.md`；上游拉丁目录 `Q:\文库\新礼拉丁日课进度\lh` 的 `STATUS.md`、`DECISIONS.md` 末尾、`HANDOFF-2026-12-18.md` 第 2、4、5、6 节。读完先用不超过 15 行复述现状与本步目标，等我确认再动手。

**总目标**：网页上拼出的每日日课是拉丁文完全版（2014 年梵蒂冈四卷本 PDF 印出的文本与选项，用到时都有，有选项就能切换），再给每一行配官方中文。一切以印本为准。不做独立的通用部分浏览页；不混入地方历。

### 已定的三条拉丁文规矩（用户 2027-01-01 定）
1. **拉丁文也有网络来源**（lh 目录的 Breviar.sk SQLite 底库，lh-engine 语料由它而来）。底库的文本若没有语法错误、并且已对应到中文，就认；**只有对应不到中文的、或有疑点的，才要逐条对印本特别查询。** 不要为了求全去重写整个语料。
2. **底库比 2014 印本旧或有差异是允许的**（例如底库用「sanctum」而印本是封圣前的「beátum」，底库是后来有意更新的；印本自己的错字如 `Preges`、`perpétuum benignitátem`、`bǽtam` 也不改）。但是**底库里没有的文本，必须从印本补**（PDF 文字层，修重音错位与断行）。
3. **审计出的缺口都要补**：印本约 1700 条对经里 192 条在语料中找不到（多数是通用部分的诗篇对经与短块，另有圣母升天、降生期的几条）；集祷经约 470 篇里约 6 篇真有差异/缺失；另有 2027-01-01 发现的：圣母升天节晨祷、午间、晚祷集祷经「Omnípotens sempitérne Deus, qui immaculátam Vírginem Maríam…」（底库没有，现在全用第一晚祷那条「Deus, qui beátam…」）；圣母访亲节晨祷祈求（引擎现用圣母周六的，印本有自己的、与底库不同，印本 PDF 2910 页 / 4685 页）；复活期第六周四、五、六在升天改主日时的集祷经（底库有块 `vn1_modlitba6stv/pi/so`，语料没有，放库）。

### 数据与流程（已定，不要回到旧路）
- 权威源是 lh-engine `data/`：`data/latin/rows.json`（RowId=下标，新行追加，不删不重排）、`core/temporal/saints.json`（配方，选项用 choice 部分；`cm`/`src` 是通用部分选项的标记）、`commons.json`（通用部分定义、声明表、`library` 补进的通用部分文本）、`library.json`（**2027-01-01 新增**：印本有、无庆典用的文本 113 项，供自选圣人用）、`vigil.json`（延长守夜，生成）、`blessings.json`（祝福式，生成）、`data/zh/{hkdlc,wanyou}.json`（中文，以 `rowKey(anchor, html)` = sha1 前 12 位寻址；**改一行拉丁 html，它的中文就失效，必须迁键**）。
- 改完：`node tools/bundle/build-bundles.ts` → `node tools/difftest/verify-hours.ts`（与基线 `Q:\Web-biblioteca\_ocr_work\verify-hours-baseline3.txt` 比：当前是 14 天意外差异，已知差异在脚本里有编号规则；`_ocr_work\cmpverify.py` 可跑比较）→ `node tools/bundle/sync-to-site.ts ..\biblioteca-de-clemens`（**要带站点路径参数**）→ 网站 `npx vitest run features/liturgiaHorarum features/psalmTone`。`psalmTone.test` 里的圣咏篇数（现 712）和 `rubricsZh.test` 的待补中文白名单会随数据改动要更新。
- 生成脚本都可重跑，重跑前从 git 还原 `data/latin/{rows,saints,temporal}.json`（否则会留下孤儿行）。
- 作废不要用：网站旧导出、`tools/legacy/`（会覆盖 data/）、lh 的 office.py/export.py 管线。

### 本会话做完的（细节见 status 页）
通用部分选项铺开（116 个庆典）；圣母周六、Hilarius、「O quam gloriósa」、二晚祷赞美诗等缺文本；**延长守夜**（附录 Cantica et Evangelia：78 个庆日、254 个版本、圣歌与福音与礼规行，`vigil.json`，拉丁全部完成；中文只有 15 首圣歌 + 18 行福音，来自晨祷同一圣歌和万有真原弥撒读经，其余无来源留空）；**祝福式**（24 式，晨晚祷末尾默认关闭的选项，`blessings.json`，中文无来源）；5 月 21 日专有诵读二、9/16 与 7/29 诵读二第二选项、11/2 诵读一三选一；2 月 2 日午间时辰；通用部分库 `library.json`。

### 下一步（按顺序，一次一步）
1. **印本校正清单**（只出清单不改数据，我确认后再改）：用 `lh` 目录的审计脚本（见下）把「语料里找不到的印本条目」分三类列出并给数字和例子：(a) 底库有块、语料没用（加进库或配方）；(b) 底库没有、印本有（必须补，如上面三项）；(c) 单词级差异（按规矩 2 保留底库，只列不改）。对经 192 条先去掉 PDF 标记噪声（`i1ii` 这类斜体标记、行末连字符）再数。
2. **补 (b) 类**：从 PDF 文字层补文本，追加到 `rows.json`，接进配方（需要时新开 choice，标签用印本原文），记入 lh `DECISIONS.md`。第一批：圣母升天集祷经、访亲节晨祷祈求（及核对它晚祷祈求、第二晚祷等其他部分是否也与印本不同）、`vn1_modlitba6stv/pi/so`。通用部分的诗篇对经等短块（底库有、印本有、语料没有）进 `library.json`：`add-library.ts` 目前不支持对经/第一晚祷槽位，要扩展（对经两行：带「Ant. N」与不带；格式见语料里 `02FEB_cANT1`）。
3. **结构核对**：现有审计只能发现「文字不在」，不能发现「用错了位置」（访亲节祈求、献主节午间都是这类）。对每个庆典逐时辰比较印本分段与配方（标题 `Ad I Vesperas / Ad Officium lectionis / Ad Laudes / Ad Horam mediam / Ad II Vesperas`），发现配方用 `F`（沿用平日）或别的庆典的行、而印本有专有文本的。第一卷的降生期、圣人日期在印本里按日期分卷：12/1–1/12 第一卷，2/5–5/11 第二卷，1/13–2/4 与 5/12–7/31 第三卷，8/1–11/29 第四卷。印本页眉的日期是页尾日期，不是本页内容的日期，不要用页眉直接定庆典（我在 `audit_mid_hours.py` 栽过）。
4. **中文**：
   - 用户定的思路（OCR 之后）：对《每日颂祷》三册合集 PDF（`Q:\文库\新礼拉丁日课进度\每日颂祷（1-3合集）.pdf`，5547 页，香港教区 1971 年译本扫描，**繁体竖排从右往左**，内置文字层不可用，要重新 OCR；已有 PaddleOCR-VL 驱动在 `Q:\Web-biblioteca\_ocr_work\`，`driver.ps1`/`run_vl.py`，内存保护 15 GB 不得提高，整本约 40 小时，**用 GPU 前必须先问我**；先抽 30 页测错字率与速度再出计划）。繁转简（OpenCC）后按拉丁行对上，补**万有真原**缺的行；纸本加万有真原都对不到、但**香港本网页**对到的拉丁行，用香港本繁转简补上并在 `from` 注明「香港教区礼仪委员会自译」；都没有的再单独看。香港本是网页爬的，不另外增补。
   - 注意：扫描本是 1971 年第一版的译文，与 2014 拉丁本差异较多；附录（延长守夜、祝福式）扫描本里没有（附录只有目录）。对不上的不硬配，标「文本不对应」。
   - 延长守夜还空着的中文：29 首圣歌、35 条对经、23 条礼规行、13 段福音（Lc 24,1–12、24,35–53，Io 20,1–18，Mc 16,1–20，Lc 13,22–33，Mc 8,27–38，Mt 21,33–46，周五周六的受难记与安葬福音六篇；弥撒数据里没有节号，需按节手工切分拼接，边界要我确认）。祝福式 24 式中文全空。
5. **第 244 条自选圣人**（以后做）：罗马殉教录 4640 条圣人性别已在 `data/latin/martyrology-sex.json`，还差圣人→通用部分类型的推断（约 85% 可自动，其余给我看）、引擎临时拼装、页面入口。中文通用部分仍缺香港本与万有真原各 33 行（等 OCR）。

### 审计与生成工具（都在 `Q:\文库\新礼拉丁日课进度\lh`，输出在 `check/`）
- 覆盖与缺口：`coverage_scan.py`（印本对语料字符覆盖，近似文本也算覆盖，所以会漏）、`block_gap.py` + `block_gap2.py`（底库块不在语料、且印本有；缓存 `check/pdf-norm.txt`、`pdf-lines.json`）、`lib_select.py`。
- 精确对拍：`audit_celeb_text.py`（需先 `node tools/difftest/celeb-text.ts out.json 2027 … 2036` 于 lh-engine；噪声大，看 `MINRUN` 环境变量）、`audit_collects.py`（每篇集祷经）、`audit_ants.py`（每条对经）、`audit_feast_mid.py`/`audit_mid_hours.py`、`audit_date_blocks.py`、`orphan_rows.py`（注意：commem 的 `mrchTail` 等键未扫，会有假孤儿）、`vocab_diff.py`。
- 生成：`vigil_parse2.py`→`cant_headers.py`→`build_vigil.py`→ lh-engine `tools/latin/add-vigil.ts`；`bless_parse.py`→`build_bless.py`→`bless_plan.py`→`add-blessings.ts`；`zh_vigil_twins.py`/`zh_vigil_plan.py`→ `tools/zh/add-vigil-zh.ts`；`add-library.ts`、`add-readings.ts`、`add-mid-hours.ts`、`reading-render.ts`（读经行渲染，对语料 70 篇核对）。`commons-render.ts check` 对语料核对渲染器。
- 印本文字层：`pdf_text.py`（`lines(first,last,with_y)`、`fix_accents`、`paragraphs`）；`pdf_units.py` 版面（卷一 A 版面、二至四 B 版面）。页面每页前后有页眉页脚与页码，不要当正文。PDF 里斜体标记会以 `i`/`.` 出现，节号后的 `.` 可能是空格，红色 ✠ 在卷三、四的文字层里缺失（按页图补）。

### 规矩
- 只用官方中文译本（香港本、万有真原、香港教区《每日颂祷》），不自译礼仪文本；固定句从同一译本已有条目取。中文原样保留；繁体视图用 OpenCC `cn→tw` 并把「禰」改回「祢」。
- 范围变大、要逐条人工裁决超过 20 条、脚本超过 150 行时，先停下来问我。脚本出错就报错，不加兜底。
- 用 GPU、推送、部署、删除文件之前先问我（lh-engine 有公开远端，网站推送即上线）。提交只在本地，只提交自己改的文件（网站的 `progress.md`、`docs/status/officium1962.md` 是别人的未提交改动，别碰）；lh 目录（私有）只本地提交。
- 本机没有 rg/grep，用 PowerShell `Select-String`；改文件用 Edit/Write，不要在 PowerShell 里写含中文、反引号、嵌套引号的替换文本（多次出错）；脚本写成文件再运行。
- 汇报用具体数字和实际输出。做完更新 `docs/status/lh-latin.md` / `lh-zh.md`（只写现状），`progress.md` 只加一条不超过 5 行的变更。
