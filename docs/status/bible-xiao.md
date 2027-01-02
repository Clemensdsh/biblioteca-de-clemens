# 萧静山《新经全集》上站（进行中）

更新：2026-12-31。目标：先把萧译本放进站内“圣经”组件；思高本之前的天主教中文译本陆续补入。

## 底本与分工（用户 12-31 定）

- **正文、章末注释**：`Q:\文库\未分类\电子书\新经全集 (中国天主教教务委员会准) (Z-Library).pdf`（1981 年，857 页，超星图像扫描，无文字层）。PDF 页 = 印刷页 + 11；正文印刷页 1–845；目录在 PDF 第 5–6 页；第 7–11 页是“周年主日占礼圣经目录”（尚未录）。
- **引言**：`Q:\下载\萧静山译本圣经（附吴经雄译圣咏）.pdf`（2020 整理版，617 页，Word 导出）。文字层 597 页乱码（字体映射错位，如 的→癿、人→亰、天→夛），页面图像清晰，要重新识别；末尾约第 599 页起是吴经熊译《圣咏》。
- 民国献县原刊（1922，1937 年第六版）没有找到公开扫描。1981 版据说删了各章引言；2020 版是否完整保留待核。
- 原书“诱感”等异体或误字照录，不改（用户定）。

## 已做

- 1981 版全书 PP-OCRv5（本机 GPU，约 11–16 分钟）。脚本在 `Q:\Web-biblioteca\_sources\xiao-tools\`：`ocr_pages_w.py`（带字框）、`add_ink.py`（补每字墨迹高度，用来区分夹排小字）。输出 `_sources\xiao-bible\ocr81w\json\`。
- 解析脚本 `scripts/bible-xiao/parse-1981.mjs`（`debug-page.mjs` 看单页各行）：输出 `_sources\xiao-bible\parsed\books\NN.json` 与 `report.json`。每章 `{n,title,verses:[{v,text,h(小标题),pb(段首),g(夹排小字区间)}],notes:[{a,b,text}]}`，注释按章末、按节号。
- 27 卷共 7946 节（通行本 7957）；Vulgate 对照差 ±1–5 的卷：宗徒行实 −5、得前 −2，其余 ±1。

## 两版对照（12-31，四福音）

- 2020 版也做了 OCR（`_sources\xiao-bible\ocr20w\`，5–617 页，约 12 分钟）。`scripts/bible-xiao/reconcile.mjs` 把两版正文去标点后按文字对位，以 2020 的节号校 1981 的分节；输出 `_sources\xiao-bible\parsed\recon\final\NN.json`（已清 OCR 杂质）和 `reconcile-report.json`。
- 结果：节号与分界两版一致，仅路加 3:4 为 1981 漏号，据 2020 自动切开；四福音里 7 处“按空隙补切”的节号都与 2020 一致。两版同节文字完全相同 3180 节，有差异 252 节（单处差异 229，其中单字互换 137）；多为 2020 改字（哪/那、让/叫）或任一边 OCR 错字（干/千、已/己），未逐条核页图。
- 2020 自己漏识 7 章标题、约 48 个节号，不影响 1981 的结构。

## 站内“圣经”组件（12-31，拉丁已填，中文待 agy 核对后填）

- 页面 `/biblia/`（`pages/biblia/index.vue`，noindex；入口在汉文馆链接“圣经”）：四福音，卷目在右侧栏（Teleport 进 `.yun-aside`，窄屏页内另有一份），章选择“第 N 章”，首次进入默认若望福音 1 章（之后记住上次位置），注释在节末以右上角编号记号点开浮框、章末另列“第 N 节注释”，显示“拉丁/中文/对照”，字号与拉丁栏宽照时辰礼仪页（设置存 localStorage 的 `biblia.*`，缺省沿用 `liturgiaHorarum.*`）；对照按节号对齐，小标题、夹排小字（小号灰字）、章末注释都有位置；中文缺失时只显示拉丁。未做手机/暗色目视检查，未在浏览器里跑过。
- 数据层 `features/biblia/data.ts`（+`data.test.ts`，6 项通过）。拉丁 `public/data/biblia/vulgata/{mt,mc,lc,jo}.json` + `books.json`，由 `scripts/bible/build-vulgata.mjs` 从 Clementine Vulgate Project（公有领域，GitHub `BibleGet-I-O/Clementine-Vulgate` 的 `src/utf8/*.lat`，本机 `_sources\vulgate-clementina\`）生成；节数 1070/677/1151/879，与萧译完全一致。
- 中文分片 `public/data/biblia/xiao/<id>.json`：`{id,name,chapters:[{n,title?,verses:[{v,text,h?,pb?,g?}],notes:[{a,b,text}]}]}`，`g` 是小字区间 `[起,止)`，`notes.a` 为空＝全章总注。由 `scripts/bible/build-xiao.mjs` 从 `parsed\recon\final`（或人工核对后的 `final-reviewed`）生成。**尚未生成，也没有放进 public。**

## 外包给 agy（12-31）

- 任务：四福音 199 处 1981/2020 小差异看图选字。提示词 `docs/prompts/bible-xiao-review.md`；工作区 `_sources\xiao-bible\review\`（`items.json`、`crops\`、`decisions.json`）；裁图脚本 `_sources\xiao-tools\crop_review.py`；落地脚本 `scripts/bible-xiao/apply-review.mjs`。其中 21 项没定位到页，先 skip。
- 回来后我做：`apply-review.mjs` → `build-xiao.mjs parsed\recon\final-reviewed` → 抽样看页面 → 再决定是否放 public、加入口。
- 没进裁图的：53 节较大差异（多为 2020 少了夹排小字）只留在 `reconcile-report.json` 的 `textDiff`；四福音 1981 版置信度 <0.9 的 24 行；2020 版引言、吴经熊《圣咏》。
- 之后扩展到宗徒行实与书信：`reconcile.mjs` 的 2020 解析目前只到四福音（`BOOK_TITLES`），需放宽。

## 全新约上线（1-2，第二批）

- `public/data/biblia/{vulgata,xiao}/` 现有 27 卷（宗徒行实至默示录的 210 项小差异已由 agy 看图核对：改 37、保持 142、skip 31，2026-01-02 已落到数据；提示词 `docs/prompts/bible-xiao-review-2.md`，报告 `review2\REPORT.md`。流程：`apply-review.mjs parsed\recon2 …` → 合并 `parsed\all`（四福音取 `recon\final-reviewed`，其余取 `recon2\final-reviewed`）→ `build-xiao.mjs`）。`books.json` 带 `abbr`（单字或二字简称）与 `group`。
- 节号：拉丁（Clementine Project）与萧译每章节数一致，仅 4 章萧译自己分节不同（宗徒行实 7:60、罗马书 7:26、格林多前书 5:14、格林多后书 1:24），保留萧译编号；该处拉丁整节对应中文前一节，页面按节号并排，略有错位。另有手工补丁（`build-xiao.mjs` 的 `SPLITS`）：得前 2:8、得前 4:12（及其后各节 +1）、宗徒行实 28:31；重号节（章末注释首行被识成正文）自动改作注释。
- 已知不足：部分章末注释的个别尾行位置不对（解析时短行归属有误，末节后的“\n”尾行被并到最后一条注释；路加 15 已手工归位，其他章未逐一核对）。
- 解析脚本改动：注释区起点要求已读到拉丁本章节数附近（容差 2）才认（`LA_VERSES`）。

## 第三批（01-02）：前两批 skip 项重核

- 对前两批 skip/未决的 65 项重新定位（按页眉章号过滤；脚本 `_sources\xiao-tools\crop_review2.py`，联系表在 `review3\`），逐项看图：改 17 处（千/干、渎/读、睛、己/已、录、诫 等，含 1981 印错改正：玛 13:46 卖→买、路 22:47 入→人、来 2:2 诚→诫），两处两版都不对的改作实印字（路 10:4 褡、路 23:34 阄），其余确认扫描本就是此字；页眉“六章”被识成“六草”混进默示录 6:10，已删。合并后的决策在 `_sources\xiao-bible\decisions-all.json`；`apply-review.mjs` 现支持 `choice:other` + `text`。
- 仍未改的约 10 项（两版差一个字、裁图看不出）：玛 6:29、25:30，谷 6:10、8:11、15:25，路 10:42 等，保持 1981 OCR 原样。

## 版本与卷名用语（01-03 起）

- 页面的版本菜单现有五项：`vulg` 克肋孟武加大、`sblgnt` SBLGNT 希腊文新约、`xiao` 萧译、`sigao` 思高、`cuv` 官话和合本 1919（`features/biblia/data.ts` 的 `VERSIONS`）。分片目录 `public/data/biblia/<版本>/<卷id>.json`，格式相同；希腊文的 `lang` 是 `grc`。
- **SBLGNT**（`scripts/bible/build-sblgnt.mjs`，源 LogosBible/SBLGNT，CC BY 4.0，© 2010 SBL 与 Logos）：去掉校勘记号 ⸀⸁⸂⸃…，保留 ⟦⟧；SBLGNT 的文本文件不收约 7:53–8:11（通奸妇人段），已用 Nestle 1904（公有领域，取自 biblicalhumanities/Nestle1904 的 `xml/04-john.xml`，只取文字，本机 `_sources\nestle1904\`）补入，并在约 7、8 章各加一条注释说明；`build-sblgnt.mjs` 第三个参数给出该 xml 即可重现。
- **和合本**（`scripts/bible/build-cuv.mjs`，源 Ezra-Zhao/bible-cuv-dataset，1919 年译文、数据 CC BY 4.0）：取简体字段；字形是圣经公会电子本的规范化字形（喫→吃 等，见其 DEVIATIONS.md）；用“神”版。与拉丁节数不同的章 13 个（按节号并排，不影响使用）。
- **卷名用语**：`books.json` 里每卷有思高（`zh`/`abbr`/`group`）和和合本（`cuv.{zh,abbr,group}`）两套。页面“卷名用语”下拉：随版本（取左栏的中文版本，左栏不是中文就取右栏的；是和合本就用和合本用语，否则思高用语）/ 思高 / 和合本。所以“左天主教、右和合本”时以左栏为准，也可手动改。
- 数据来源本机副本：`_sources\cuv-dataset\`、`_sources\sblgnt\`。

## 章标题里的“山中圣训”等（01-03 查）

- 起因：页面顶部曾显示“玛窦福音　第五章　山中圣训”。全面检查（1981 扫描本 OCR 的 255 个章标题行、萧译分片的 1153 个小标题）结果：**不是解析把小标题窜入章标题**。1981 原书确实把“山中圣训”印在“第五章”的标题行上，“圣神降临教会肇兴”印在宗徒行实“第二章”的标题行上；全新约只有这两章如此。其余小标题（长 2–16 字）都正常。
- 处理：这两个原书大标题不再放进页面顶部“卷名 第几章”，改在正文最前面作为大标题（比节间小标题大一号），仍放在印有它的那个中文栏里；数据里仍保存为章的 `title`。

## 上线前检查

1. 四福音每章节数与拉丁逐章一致（已做总数；逐章对比待做）。
2. 抽几章对照页图：小标题、小字、注释位置。
3. 页面注明所据版本与“非法定译本”性质（1981 年中国天主教教务委员会准印；与 2020 整理版对校）。
4. 决定入口位置（汉文馆或新增“圣经”入口）；目前没有导航。

## 待核（report.json）

- `verseGaps` 12 处（节号缺失/错认，未能自动补）；`guessed` 25 处（按句末大空隙补切的节号，需对页图）；`repaired` 12 处（3↔8、5↔6 等数位认错，按序号改）；`lowConf` 81 行（置信度 <0.9）。
- 夹排小字边界可能差 1 个字；章末注释的段落合并规则见脚本。
- 未做：2020 版引言 OCR、吴经熊《圣咏》、周年主日目录、页面组件与数据格式落地。
