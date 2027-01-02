# 圣经“学习组件”（逐词对照）——调研与试点（2027-01-02）

目标：在 `/biblia/` 里加逐词对照（interlinear）与悬停词义卡。先做拉丁文（克肋孟武加大已在站内），之后希腊文新约（STEPBible TAGNT，CC BY 4.0）、希伯来文旧约（TAHOT 或 morphhb，CC BY 4.0）。

## 授权（已查）

- TAHOT/TAGNT：CC BY 4.0，署名即可；文件内个别成分另有声明。morphhb：词形与编号 CC BY 4.0，WLC 底本公有领域。
- OpenGNT：CC BY-SA 4.0；其“中文代表字新约”版权归 BRSI（允许基督徒使用/研究/分享，非 CC），与和合本/中文标准译本的对照还是草稿，**不能当现成中文逐词用**。
- PROIEL（武加大新约精标）：CC BY-NC-SA。站上目前没有广告（用户确认；`components/YunAdBoard.vue` 只在两篇文章里出现）。如用，需署名并按 SA 共享衍生数据。
- LatinCy 模型：MIT，但训练数据含 NC-SA 的树库，商业使用要留意。

## 拉丁文试点

- 环境：`Q:\Web-biblioteca\_sources\latin-env`（uv，Python 3.12，spaCy 3.8 + `la_core_web_md` 3.9.8，约 20 MB 级；CPU 即可）。探针 `_sources\xiao-tools\latin_probe.py`。
- 试了玛窦 2:6：分词、词元、词性、格数性时态都有；**注意**：①词元与表面形写法会归一（Juda→Iuda、Israël→Israel、parvus→paruus），页面上要保留原文的表面形，按字符偏移对回克肋孟原文；②自动标注有错（如 terra 被标成宾格），页面要注明“自动标注”；③附着词 -que/-ne/-ve 已自动拆分。

## 术语与词义材料（本机）

- 思高全文（简体）：`Q:\文库\西班牙日课-v2\pl\out\sigao\sigao.txt`（4.4 MB，由《思高本.epub》逐字转简体；查询脚本 `pl\src\t_sigao_*.py`）。人名、地名按思高写法。
- 天主教术语库（用户的另一项目）`Q:\文库\宗教\公教\天主教术语库\`：`exports\forbidden_zh_terms.tsv`（73 条，新教写法→天主教写法，如 上帝→天主）、`exports\glossary_gold.tsv`（150 条已裁定，英文→中文，繁简混用）、`exports\glossary_preferred.tsv`（约 900 KB，英文→中文）、`cleaned\BibleBookNames.clean.tsv`、`cleaned\BibleDict.clean.md`（圣经小辞典）、`catholic_terms.db`（多来源证据库）。**都以英文为键，不是拉丁文**，要经英文词义做桥。
- 哥特日课项目的术语表 `Q:\文库\西班牙日课-v2\pl\data\regula\glossary-zh.csv`（434 行，拉丁→中文，偏礼仪用语：日课时辰名、对经、祷词等；格式 cat,latin,variants,zh,source,status,decisions…，`docs/glossary-sources.md` 列了全部材料来源）。对圣经逐词用处有限，礼仪词可直接借。
- 可用的拉汉词典：Gonçalves《Lexicon Magnum Latino-Sinicum》（1841/1892，已数字化，据说可免费下载，未核实）；吴金瑞《拉丁汉文辞典》（1965，扫描，无文字层，`Q:\Sync\Archive\644040033-…pdf`）。

## 试点已做（01-02，未提交）：玛窦福音 1–5 章拉丁逐词

- 脚本 `scripts/bible/latin-tokenize.py`（用 latin-env 跑）：`latin-env\Scripts\python.exe -X utf8 -I scripts/bible/latin-tokenize.py mt 1 5`。输出 `public/data/biblia/interlinear/la/mt/<章>.json`（每词 `{t 原文表面形, l 词元, p 词性, m 词形, sp}`，诗体分行）和 `lemmas-mt.json`（词元 585 个，含首个用例）。
- 原文保真：LatinCy 内部把 j→i、v→u（长度不变），æ/œ 会展开成 ae/oe（长度变），所以脚本先自己展开并记下位置映射，再从克肋孟原文按位置切回表面形（测试 `latinMorph.test.ts` 把词串回去与原文逐节比对通过）。
- 克肋孟源文件有个错编：œ 被写成 U+009C（全书 220 处，如 pœnitentiam），`build-vulgata.mjs` 已修正并重新生成拉丁分片。
- 词元中文简义：`interlinear/la/dict.json`（585 项，`{g 简义, n 备注}`）。由 Sonnet 子代理依 `_sources\latin-gloss\mt1-5-input.json`（词元＋首个用例＋该节思高）生成，要求用天主教/思高术语、专名抄思高写法，并避开 `forbidden_zh_terms.tsv`；我只抽查了约 30 项并手改了 raca→傻子、fatuus→疯子、Amen→阿孟（思高多译“实在”）。其余**未逐项核对**，页面上标注“机器生成，待校”。另有少数被标成专名的普通词（Ite、Paratus、Defunctus……）简义按句中义写，备注“误标专名”。
- 前端：`features/biblia/latinMorph.ts`（词形→中文、加载）；页面加“拉丁逐词（试验）”开关（左右任一栏选拉丁时出现），每词下显示简义，悬停预览、点击钉住词义卡（词元、词性词形、简义）。只有玛窦 1–5 章有数据，其他章打开开关会提示暂无。

## 四福音全做（01-02，未提交）

- 标注：改用 `la_core_web_lg` 0.4.1（env2：`_sources\latin-env2`，词形特征准确率比 md 3.9.8 高约 4 个百分点，且能认出 Bethlehem/terra 的呼格）作主标注；与旧的 md 标注逐词对比，**不一致的词标 `u:1`**（玛窦 1–5 章约 15%，多是专名与 ejus 之类），词义卡里显示“两个标注模型意见不一致，词性与词形仅供参考”。脚本用环境变量 `LATIN_MODEL`、`OLD_DIR`。
- **u 标记的重算（01-02）**：初版 lg/md 对比标了 8265 词次（14%），其中一大半是表示法差异（lg 用 PronType、md 用 Person；lg 给专名标性、md 不标；ADV↔PART 等小类互换；-us/-um 拼写变体）。`scripts/bible/latin-flag-disagree.mjs` 只保留有实质影响的不一致：格、数、时、式、语态、动词形式、性（专名除外）、大类词性、词元；重算后 **4001 词次（6.8%）**，按原因计：格 1167、性 1105、词元 946、词性 908、数 370、时 316、式 168。md 对比数据在 `_sources\latin-gloss\md`（不入库）。目前 u 只在词义卡里提示，正文没有记号。
- **仲裁（01-02）**：4001 个 u 词交 agy 仲裁（提示词 `docs/prompts/latin-arbitration.md`，工具 `scripts/bible/latin-arbitration.mjs export|check|apply`，批次在 `_sources\latin-gloss\arb\`）。agy 做完 `in-01…10`（2006 词：保留 lg 1350、改用 md 451、自定 205）后因配额中断，已 `apply` 落地并删去这些词的 u；`in-11…20`（1995 词）01-02 做完，**01-03 全 20 批 `apply` 落地**（共保留 lg 2678、改用 md 924、自定 399、skip 0；正文数据已无 `u` 标记，词义卡不再提示“不一致”）。落地前备份在 `_sources\latin-gloss\backup-before-apply-2027-01-03\`。两轮共 26 个新词元已手补简义（第二轮 Thare、Arphaxad、Henos、annuo、Niniuita、natatorium、laterna）。agy 的系统性错误总结在 `arb\REPORT.md`（md 把句首大写词泛标 PROPN、eo 归词元错；lg 过去叙事默认现在时、将来完成与完成虚拟式混淆；两者共同盲区如 Fili→felix、da→ADP、Vis→NOUN）。仲裁结果只抽查了报告，未逐词复核；页面仍标“自动标注”。
- **义项补全（01-03）**：词元简义原先单义（如 puer 只有“婴孩”），语境换义时显得错。`scripts/bible/latin-sense-misses.mjs`（不耗 token）逐词次检查 `g`/`n` 的任一字是否出现在思高或萧译同节及前后节里，四福音实词 28436 词次，缺口 2887（10.2%），集中在 535 个词元。缺口 ≥2 的 273 个词元由 Sonnet 分 3 批（输入 `_sources\latin-gloss\sense\in-N.json`，含缺口用例与思高）补成“g 中性首选义 + n 全部常见义项（用“、”分隔）”，合入 `dict.json`（272 项有改动；puer 现为“孩子”+仆人、男孩、婴孩、少年）；补后缺口 690（2.4%），多是 facio（做/使）与 ergo、nonne 等思高省译的小词。页面不用改（词义卡本来就显示 g 和 n）。第二轮（同日）：其余 262 个有缺口的词元（多为缺口 1–2 次）同法分 3 批处理，137 项有改动（含个别专名改思高写法）；补后缺口 576（2.0%），仍有缺口的 223 个词元经模型判断是思高意译/省略，不属义项缺失。义项未逐项人工核对；没有缺口的词元的义项没有检查，单义词元是否漏义项要靠读者反馈。
- **卷名与简称统一为思高**（01-02）：`books.json` 的 `zh`、`abbr`、`group` 改为思高写法（宗徒大事录、迦拉达书、厄弗所书→弗、哥罗森书→哥、费肋孟书→费、犹达书→犹、若望默示录→默 等），右侧栏、窄屏下拉与按钮提示都用它；章标题里的中文卷名仍随所选中文版本（萧译“宗徒行实”、思高“宗徒大事录”）。
- 词元与简义：四福音共 3014 个词元（`interlinear/la/dict.json` 共 3371 条，含早前未再用到的旧词元）。新词元由 Sonnet 子代理分 18+2 批生成；**实测每批 150 个词元约 5 万 token**（即约 330 token/词元，之前“每词元 73 token”的估计偏低）。
- 第二遍复核：自动体检（简义在思高/萧译同节及前后各一节里的命中率）挑出 603 个低命中且出现≥2 次的词元，分 6 批复核，**改了 215 个、保留 388 个**；改动清单 `_sources\latin-gloss\review-changes.tsv`。常见改动：贴思高用词（跟从→跟随、二→两）、词元被标错时按句中义改、明显错义（uisus 梦→视力、loculus 棺材→钱囊）。
- 术语扫描：对照 `forbidden_zh_terms.tsv` 无命中；仍带“待核”的 11 个词元核对后已清除（思高里都有对应写法），`Pontius`→般雀、`zeus`（若 10:34 的 dii）→众神。
- 体检数字（四福音）：介词—名词格违例 1.4–2.7%；形容词/限定词—名词不一致 26–37%（多为误报）；释义命中率低的词元约 20%（复核前约 25%）。
- 给人工的：`_sources\latin-gloss\top300-review.tsv`（四福音词频前 300 的词元，覆盖 80% 词次），一行一个，读一遍就够。
- 测试：`latinMorph.test.ts` 把四福音逐词数据逐节串回与克肋孟原文比对，并要求每个词元都有简义（17 项通过）。

## 做法（拟）

1. 用 LatinCy 给新约 27 卷（再后旧约）分词，输出按章的 JSON：每词 `{o 表面形, l 词元, p 词性, m 词形, s 起止偏移}`。
2. 词元去重（全本约一万余）→ 中文释义：先用思高 + 术语库的固定译名（人名地名、核心神学词、`forbidden_zh_terms` 做校验），高频虚词用规则，其余用模型结合思高该节作上下文生成 1–4 字简义；标注“机器生成·待校”。
3. 词形码前端解码成中文（格、数、性、时态、语态、语气）。
4. 页面：加“逐词”显示方式；悬停/点击单例浮层显示词元、词形、释义。
