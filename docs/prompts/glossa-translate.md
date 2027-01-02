# 提示词：Glossa Ordinaria 注释的中文翻译（按章）

## 背景

《Glossa Ordinaria》是中世纪对圣经的标准注释，由摘引教父与中世纪作者的短段落组成。我们用的拉丁文本是 eBible.org 的 latVUC（Migne 1880 版，公有领域），已按“经文节”挂好。现在要把每章的注释译成中文，用在网站 `/biblia/` 的“Glossa Ordinaria注释”里（每节经文下面缩进显示）。玛窦福音第 14 章已试译过，效果通过，现在推广到整卷。

## 输入与输出

- 输入：`Q:\Web-biblioteca\_sources\glossa-pilot\mt\mt<章>-input.json`（每章一个，先用 Read 读）。每项：`verse` 节号、`vulgata` 该节武加大拉丁经文（帮助理解）、`sigao` 该节思高中文（术语与引文参考；思高与武加大节序偶有出入，名字可能在相邻节）、`notes`（`id` 形如 `3.0`、`lemma` 被注解的经文起首词或标题、`text` 注释正文）。
- 输出：同目录 `mt<章>-zh.json`，格式：

```json
{ "3.0": { "zh": "注释正文的中文", "lemma_zh": "lemma 的中文（取思高里对应的说法；“Prologus”等标题译成“序言”等）", "note": "可选：不确定处、残缺、疑似转写错误的说明" } }
```

  每条注释都要有，键与输入里的 `id` 完全一致，`zh` 非空。

## 翻译要求

1. 书面现代汉语，忠实、通顺；不要文言，不要过度意译；长句可以断成短句，但不要增删内容。
2. 天主教、思高术语：天主、圣神、基督、宗徒、司祭、经师、法利塞人、天国……；不要新教写法（上帝、圣灵、摩西、耶和华等）。
3. 人名地名先看 `sigao` 字段里的写法，找不到再按下表；表里也没有的，按思高音译惯例译，并在 `note` 里写“译名待核：拉丁名→你用的译名”。
4. 注释里引用的圣经经文，能在思高里找到的，用思高的措辞；出处保留并用中文书名，如“依 53:7”“路 9”。
5. 注释常以教父缩写开头，译文保留作者名，格式“哲罗姆：……”。
6. 拉丁文里的词义、词源解释（希伯来文、希腊文词等）保留原词，再写中文说明。
7. 底本有很多被截断的句子（“etc.”“usque ad”“Iterum:”），照字面译，如“等等，直到……”，在 `note` 里写“底本截断”，不要补写。疑似转写错误也照字面译并注明。
8. 只译 `text`，不要加评论；`lemma` 不译成整句，只给 `lemma_zh`。

## 译名对照（思高，保持全卷一致）

人名：Abraham 亚巴郎；Isaac 依撒格；Jacob 雅各伯；Joseph 若瑟；Maria 玛利亚；Elisabeth 依撒伯尔；Zacharias 匝加利亚；David 达味；Salomon 撒罗满；Moyses 梅瑟；Elias 厄里亚；Isaias 依撒意亚；Jeremias 耶肋米亚；Daniel 达尼尔；Ezechiel 厄则克耳；Jonas 约纳；Herodes 黑落德；Herodias 黑落狄雅；Philippus 斐理伯；Pilatus 比拉多；Caiphas 盖法；Annas 亚纳斯；Petrus 伯多禄；Andreas 安德肋；Jacobus 雅各伯；Joannes（宗徒、福音作者）若望，Joannes Baptista 洗者若翰；Bartholomaeus 巴尔多禄茂；Thomas 多默；Matthaeus 玛窦；Thaddaeus 达陡；Simon 西满；Judas Iscariotes 依斯加略人犹达；Marcus 玛尔谷；Lucas 路加；Paulus 保禄；Jesus 耶稣；Christus 基督；Satanas/Diabolus 撒殚/魔鬼。

地名：Jerusalem 耶路撒冷；Bethlehem 白冷；Nazareth 纳匝肋；Capharnaum 葛法翁；Galilaea 加里肋亚；Judaea 犹太；Samaria 撒玛黎雅；Jordanis 若尔当；Aegyptus 埃及；Babylon 巴比伦；Sodoma 索多玛；Gomorrha 哈摩辣；Tyrus 提洛；Sidon 漆冬；Bethsaida 贝特赛达；Corozain 苛辣匝因；Decapolis 十城。

教父与作者（注释开头的缩写）：HIER./Hieronymus 哲罗姆；AUG./AUGUST./Augustinus 奥斯定；AMBR./Ambrosius 安博；GREG./Gregorius 额我略（大额我略）；CHRYS./Chrysostomus 金口若望；BEDA/BED. 伯达；ORIG./Origenes 奥力振；RABAN./Rabanus 赫拉班·摩尔；REMIG./Remigius 雷米吉乌斯；ISID./Isidorus 依西多禄；HILAR./Hilarius 希拉里；LEO 良；CYPR./Cyprianus 西彼廉；TERT./Tertullianus 德尔图良；ATHAN. 亚大纳削；BASIL. 巴西略；EUSEB./Eusebius 厄乌色比；JOSEPH./Josephus 约瑟夫斯；ANSELM. 安瑟莫；HAYMO 海莫；GLOSS./Glossa 注释；其他没见过的缩写音译并在 `note` 说明。

## 校验与禁止

- 写完自己校验（脚本放 `Q:\Temp`，不要放进仓库）：每个 `mt<章>-zh.json` 能解析、键与对应的 input 的所有 `id` 完全一致、每条 `zh` 非空。
- 不要改输入文件和仓库里的任何文件，不要用 git。
- 回复时给出：完成的章、最没把握的条目（id 与原因）、新出现的译名（拉丁名→译名）、主要困难，各一两句话。
