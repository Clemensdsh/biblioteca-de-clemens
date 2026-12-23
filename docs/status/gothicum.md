# 哥特日课（/breviarium-gothicum/）

更新：2026-12-23。

## 现状

- 页面 `pages/breviarium-gothicum/index.vue`（试验版）：莫扎拉布礼日课，据 Lorenzana 1775 年版按日期拼装，只有拉丁，每段附原书扫描页。代码 `features/breviariumGothicum/`、`components/breviariumGothicum/`；数据 `public/data/breviarium-gothicum/`（manifest 覆盖 2026–2027 两年）。2026-11-04 上线后网站侧没有再改。
- 底本 `BG-final-latin-v3.md` 在 `Q:\文库\西班牙日课`（有 git；`BG-full/` 下）。还有一个 `Q:\文库\西班牙日课-v2`，两者关系待确认。
- 底本的主要缺陷是整段/整栏漏文和栏序错（扫描本身干净），不是单字错。
- **新 OCR 终版已跑完**（12-08）：`Q:\Web-biblioteca\lh-work\bg_final2.py`，只用 PaddleOCR 官方组件（3 倍渲染、UVDoc 矫正、先抠大红首字母再整页 PP-StructureV3、首字母与短标题放大重读）。全书 894 页，产物 `Q:\Web-biblioteca\output\bg-final2\p<N>.json`（含 `raw/` 原始输出），合成文本 `Q:\Web-biblioteca\output\BG-paddle-final.md`。
  - 正文 p52–865 对底本：词数比中位数 0.971；圆音符 34,890 个（底本 3,054）；大首字母 2,952 个，并回后与底本吻合 95.8%；标题仍读坏 114 个。
  - 已知残留：红色标签首字母（Lauda 的 L 等）偶被当大首字母抠掉；p628 的 B 被误排除。
- 结论：新 OCR 的正文（重音、断词、完整度）明显好于底本，可作正文；首字母与标题以底本为准。

## 待办

1. 新 OCR 与底本对账，出差异清单。
2. 88 段“新 OCR 有、底本没有”的候选逐段看图定 verdict：`Q:\Web-biblioteca\output\bg-gap-candidates.csv`（该清单出自早一版流水线，对比偏保守）。
3. 合并进底本的派生副本并切分单元（不直接改 `BG-final-latin-v3.md`）。
4. 重建网站数据与 manifest。
5. p1–51（序言）和 p866–893（索引）没有单独检查。
6. `/dies/` 上哥特日课一行只有按钮，没有逐日信息。

## 入口

- 脚本在 `Q:\Web-biblioteca\lh-work\`：`bg_final2.py`（终版流水线）、`bg_final2_to_md.py`（合成文本）、`bg_compare.py`、`bg_pipe_textdiff.py`（与底本比对）。用本机 GPU 前先问用户。
- 历史与各轮试验（十八至二十六）：`docs/archive/progress-2026-12.md` 中 2026-12-08（十八）一条。
