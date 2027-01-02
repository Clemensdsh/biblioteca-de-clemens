# Glossa Ordinaria 注释（`/biblia/`，试验）

更新：2027-01-03。目标：给新约每节经文配上中世纪标准注释 Glossa Ordinaria 的拉丁原文与中文译文，勾选后缩进显示在该节下面。

## 来源与授权

- 拉丁文：eBible.org 的 `latVUC`（克肋孟武加大 1598 ＋ Glossa Ordinaria，Migne 1880 版；页面标为公有领域；USFX 包 `latVUC_usfx.zip`，本机 `_sources\ebible-latvuc\usfx\latVUC_usfx.xml`，约 11.4 MB）。Glossa 以脚注形式嵌在每节经文后（`<f>` 里 `fk`＝被注解的经文起首词、`ft`＝注释正文，共 13775 组）。
- 版本说明：Migne PL 113–114 所载，题为 Walafrid Strabo 作，实为后世集成的晚期通行本，不是校勘本；底本把很多注释截成半句（`etc., usque ad`），部分出处编号有误。页面顶部署名处写明了。
- 不用 Gloss-e（IRHT）的电子版：它的首页声明 CC BY-NC-ND 4.0，法律声明页要求复制与翻译须事先书面许可（联系 glossae.net@gmail.com），若要用需先得到许可。
- 新约共 5010 组、约 23.2 万拉丁词（旧约另有 8765 组、约 40 万词）。

## 已有数据

- **玛窦福音 28 章全部**：`public/data/biblia/glossa/mt/<章>.json`（1699 条注释，中文试译全部齐）。格式：`{src, verses:[{v, notes:[{lemma, la, lz?, zh?}]}]}`。
- 中文为机器试译（Sonnet 子代理，提示词 `docs/prompts/glossa-translate.md`，含全卷统一的思高译名对照），**待人工校**。每条的译者备注（底本截断、出处疑误、译名待核）在 `_sources\glossa-pilot\mt\mt<章>-zh.json` 的 `note` 字段里，未放进站点数据；其中“译名待核”78 条汇总在 `_sources\glossa-pilot\review-names.tsv`。
- 译完后统一了“若尔当→约但”（思高本站内文本用“约但”）；底本某条无正文的，一律写“（底本此处无注释正文）”。

## 成本（实测，Sonnet 子代理）

- 玛 14 章试译：974 词、55 条，35,485 token。
- 其余 27 章（约 38,000 词，1644 条）：9 个子代理共 724,028 token（每个 6.1–11 万），耗时每个约 3–5 分钟。平均约每词 19 token，比试译时外推的 36 token 低。全玛窦约 76 万 token。
- 新约其余卷按同样规模估：约 19 万词 → 约 360 万 token（粗估）。

## 页面功能

- 工具栏“Glossa Ordinaria注释（试验）”：左右任一栏选了拉丁本时出现；勾选后，有注释的节下面出现缩进块（左边蓝色细竖线，横跨两栏）：起首词（拉丁）＋其中文、中文译文、灰色小字拉丁原文；字号只比正文小一点。没有数据的章给提示。
- 数据加载：`features/biblia/glossa.ts`；生成：`scripts/bible/build-glossa.mjs`（单章）、`glossa-prep-input.mjs`（给翻译准备每章输入）、`glossa-extract.mjs`（抽取试验）。

## 按卷显示开关（01-03）

- `public/data/biblia/features.json`（`scripts/bible/build-features.mjs` 生成：`{interlinearLa:[卷id…], glossa:[卷id…]}`，一卷要**每章都有分片**才算）决定页面在哪些卷显示“拉丁逐词”“Glossa Ordinaria注释”开关；没有数据的卷（如目前的若望福音的 Glossa、宗徒行实以后各卷的逐词）开关不显示，效果当作关闭，偏好另存，补上数据后在那一卷重新出现。新增一卷的数据后重跑这个脚本即可“一个个开”。无注释的章需要生成空分片，才满足“每章都有”。

## 过一遍（01-03）

- 对全部 100 个“译名待核”对照：同一拉丁名没有多种译法（之前有 2–3 处统一了：Gerasa→革辣撒，Palestina→巴勒斯坦，若尔当→约但）；对照站内思高全文（含旧约）核实后改了：Isai→叶瑟，Cornelius→科尔乃略，Barthimaeus→巴尔提买/提买，Abimelech→阿希默肋客，Ephratha→厄弗辣大；“被神的帮助”（Dei auxilium）改“天主的帮助”。
- 仍在思高全文里找不到的约 30 个译名（多为教父与非圣经人物：提庇留凯撒、柏拉图、德敖斐拉克图斯、尼禄……）保持译者写法。
- 随机抽读 6 条译文，文意通顺；注释里“神”指 spiritus（七恩之神、属神的）的写法与思高一致，未改。

## 起首词行的 etc. / 云云（01-03）

- 注释正文开头的 `etc.` 是底本对经文的省略标记（起首词之后经文还有、没抄），不是作者的话；玛窦共 225 条（另有 134 处 `etc., usque ad` 是引文中间缩略、30 处其他位置的 etc.，这两类未动）。`build-glossa.mjs` 在生成时把开头的 etc. 挪到起首词那一行：拉丁写“起首词 etc.”，中文写“起首词译文云云”，正文与译文开头的“等等。”去掉；只有起首词、没有正文的 18 条只显示起首词行。

## 待办

- 人工校：译名（尤其思高里没有的，如 Moria→摩黎雅、Silo→史罗）、被截断或疑误的条目（备注里标出）、引文是否按思高措辞。
- 其余新约各卷：先福音书，每卷先用 `glossa-prep-input.mjs` 生成输入，再按 `docs/prompts/glossa-translate.md` 分批交子代理（把提示词里“玛窦福音”“mt”换成相应卷）。
