> 已归档（2026-12-23）：被 `docs/status/missale.md` 取代，本文只作历史参考。

# 新会话交接提示词（2026-12-08 夜写，覆盖旧版）

继续弥撒礼仪（Q:\Web-biblioteca\biblioteca-de-clemens，git 分支 main，远端 origin＝github Clemensdsh/biblioteca-de-clemens）。

先读：docs/missale/HANDOFF.md 顶部横幅（正文里 Marker、Colab、截断/续页/nvcut、rml-spell 的内容已过期）、progress.md 顶部 6 条（2026-12-08 的（十三）（十二）（十一）（十）（九）（八）；（十二）①的“分段按钮、两家并列”已被（十三）取代）、CLAUDE.md。不要默认读历史 JSONL。

【规则】
- 读经拉丁底本是 1977 年《Missale Romanum cum lectionibus》（PaddleOCR 整卷，`scripts/missale/out/paddle/vol<N>.jsonl`，不入库）。Nova Vulgata 只在 1977 版确实缺的篇目用（rml-nova-readings.json）并标注来源，或当校对参照。专有经文拉丁是 2002 年第三版 Missale Romanum。祝福圣油礼的拉丁取《罗马礼书》1971 年标准版（archive.org/details/OrdoBenOleum1971 的扫描本文字层）。
- 中文只用台湾主教团与万有真原两家官方文本（圣三日与圣油弥撒专门段落用《感恩祭典》），**不自译**，没对上的只记原因。页面“中文版本”下拉只有这两家，每段拉丁配所选一家的一段中文，所选一家没有时改用另一家并注明；**不再有“两家并列”**；**不做繁简转换**。
- 用本机 4060 或 Colab 前必须先问用户；开 Colab 前先 colab usage，用完 colab stop 并确认无残留。
- 不擅自提交、推送、部署（上一轮是用户明确要求才提交推送的）。工作区里另有罗马大日课/时辰礼仪（`scripts/liturgia-horarum/codex/ocr-out/…`、`public/data/liturgia-horarum/zh/wanyou/…`）与 `artifacts/` 的未提交改动，**不是弥撒礼仪的，别动**。
- 不要把“不需要 OCR 的本机改动”叫“免费”。
- PowerShell 里不要在引号内嵌 \n、中文引号、模板字符串或反引号做文件替换（反复出事故）；改文件用 Edit/Write 工具，批量改写写成 `scripts\missale\_edit.mjs` 再运行后删掉。Grep 工具在本机不可用，用 Select-String；`rg` 没装。
- 页面截图：先 `pnpm run build`，再 `pnpm exec vite preview --port 4859 --strictPort` 起预览（用完杀掉进程），headless Chrome（C:\Program Files\Google\Chrome\Application\chrome.exe）`--screenshot=<绝对路径>`；要点按钮/截元素用 CDP（node 的 WebSocket，远程调试端口随机），脚本用完删。注意 `build` 会清空 dist，预览服务可能被带崩，需重启。
- 权限检查偶尔“无裁决”导致写文件失败，属临时故障：隔一会儿原样重试。

【流水线】
- 读经：`node scripts/missale/rml-clean.mjs --paddle`（rml-paddle-parse → rml-paddle-fix → rml-patch(rml-patch-paddle.json：改 Eph/Col 印错的出处，字段 newRef/book) → build-readings → build-passion → build-sequences）。词级修补规则在 rml-wordfix.mjs（含 join/join2/join3 断词合并），人工表 rml-wordfix-manual.json（words 约 164 条）。旧 Marker 流水线（不加参数）只作回退。
- 专有经文：`node --experimental-transform-types --no-warnings scripts\missale\parse-missal-la.mjs` → `…\build-proper.mjs`（需 --experimental-transform-types，因为引用 .ts）。
- 弥撒常规/圣三日/颂谢词/降福：改 `resources/missale/{ordo-missae,praefationes,benedictiones,triduum-chrism,triduum-fer5,triduum-fer6,triduum-sabbato,triduum-vigilia}.txt` 后运行 `node scripts/missale/build-missale.mjs`（--check 校验）。格式：见 ordo-missae.txt 文件头；`%if` 可包 `?` 可选组（`choiceOuter`）；`S:` 后可写空拉丁行（只有中文的段落）。
- 继抒咏：拉丁手工整理在 `scripts/missale/rml-sequences.json`，`node scripts/missale/build-sequences.mjs` 出 `public/data/missale/proper/sequences.json`。
- 核对工具：rml-paddle-check.mjs（--list/--tails/--sub）、rml-oov.mjs（词表外词次，现 0.61%）、rml-paddle-grep.mjs（在 scripts/missale 目录下运行）、rml-paddle-compare/titles/view。
- 验证：`npx vitest run features/missale`（现 72 项）与 `pnpm run build`。

【现状（2026-12-08 夜）】
- 页面 `/missale-romanum/`：弥撒常规中拉对照 100%；专有经文拉丁 97.9%、中文（任一家）75.6%；读经拉丁 97.0%、中文 100%（2021–2036 估算，取覆盖最多的格式）。
- 圣周四两台弥撒（晚餐/圣油弥撒，标签按钮切换）、圣周五、圣周六/复活前夕均有专门界面；受难史已做；圣油弥撒的三篇祝圣经文拉丁已补。
- 光荣颂/信经按礼仪日（`dayFlags` 的 `gloria`/`credo`）；福音书名自动（`MissaleCtx.auto`）；复活期礼成式带阿肋路亚；继抒咏（复活节/八日、五旬节、圣体圣血节、圣母忧苦）；礼成前 Oratio super populum（四旬期平日，只有拉丁：两家中文确实没有，礼规为弥撒经书 n. 3）。

【待办，按优先级（用户已定：缺页无办法；2002 年之后的庆日祷词网上个别查，查不到就算了）】
1. **2002 年之后才有的庆日专有祷词**（如“耶稣基督永恒大司祭”、新增纪念日）：用 WebSearch 个别查官方拉丁（梵蒂冈/礼仪圣部法令），查不到如实留空；`resources/missale/post2002.json` 有已收的。**2026-12-08 已补：三位圣师集祷经（OCR）、玛尔大等（liturgie.cz，secondary）；剩 pending 4 项（09-23、09-12、12-09、12-12）只有博客；玛达肋纳专用颂谢词拉丁已存、页面未显示。**
2. 页面标题在圣周四选了圣油弥撒后仍是“主的晚餐”（用户说不用换，随礼仪日）——保持，不用改。
3. 台湾版圣油弥撒福音末尾的礼仪提示已摘成 `zh.outro`；如发现别处两家文本末尾粘着礼仪提示，同法处理（build-readings.mjs 的 TAIL）。
4. 读经 OCR 残余：词表外词种约 954（多是 1977 与 NV 拼写不同的真词，如 Sidrach、Gomórrham、Nínive；少量碎片 su、Spí 等）；cov/pur<0.85 的 509 块大多是三四卷重复、1977 与 NV 文本/编号不同（多俾亚、欧瑟亚），其中出处被 OCR 弄坏的（Mt 22,1-1 实为 22,1-14 等）在别卷有干净副本，不影响页面；若要彻底，可在 rml-patch-paddle.json 加 newRef。
5. 圣周四《感恩祭典》中文：祝圣经文 r/s 行只在 1.5 倍图上通读，“掺/搀”“肋/助”“顿号/逗号”靠字形判断，可放大复查；圣周五说明行的编辑性改写（条序、括注）与隆重祈祷文结语补全（“以上所求，是靠我们的主基督。”）未复原为页图原样，待用户决定。
6. 复活节、五旬节之外的“可选继抒咏”无其他；复活期的“阿肋路亚”、四旬期福音前欢呼取代阿肋路亚：靠读经数据，页面槽位标题仍写“阿肋路亚/福音前欢呼”，必要时按 `season` 改标题。
7. 页面验证已做：手机（390 宽，无横向溢出）、亮色、打印（已修深色主题白字与站点浮层）；未在真打印机/其他浏览器/Safari 试过。
8. cc 当前“中文只有短式”的复活宣报长式、《忠贞的十字架》圣歌、仁爱之歌各节、灌足礼对经二、拉丁 n.33/n.44 等无官方中文处如实留空；`ct-oblatio`/`gf-adoratio` 等“无中文”组见 build-missale 输出。

【每完成一个可验证阶段】更新 progress.md（新条目放最上面）和 docs/missale/HANDOFF.md 顶部横幅；提交/推送只在用户明确要求时做。
