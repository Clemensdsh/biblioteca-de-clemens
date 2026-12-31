# 时辰礼仪（新礼）· 拉丁与引擎

更新：2026-12-23。中文部分见 `lh-zh.md`。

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
