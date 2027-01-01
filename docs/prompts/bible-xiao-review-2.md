# 提示词：萧静山《新经全集》宗徒行实至默示录——第二批看图核对（交给 agy）

规则、判断方法、输出格式**与第一批完全相同**，请先读 `docs/prompts/bible-xiao-review.md`（背景、`choice` 三种取值 81/20/skip、禁止事项都在那里），只把路径和范围换成下面这些：

- 工作区：`Q:\Web-biblioteca\_sources\xiao-bible\review2\`（`items.json` 210 项、`crops\`、`decisions.json` 空模板）。
- 范围：宗徒行实、罗马书、格林多前后书、加拉达书、厄弗所书、斐理伯书、格罗森书、得撒洛尼前后书、弟茂德前后书、弟铎书、费赖孟书、希伯来书、雅各伯书、伯多禄前后书、若望一二三书、如达书、默示录（1981 扫描本印刷页 368–845，`PDF 页 = 印刷页 + 11`）。其中约 17 项没定位到页，先 `skip`。
- 校验命令（在 `Q:\Web-biblioteca\biblioteca-de-clemens` 下）：
  `node scripts/bible-xiao/apply-review.mjs "Q:\Web-biblioteca\_sources\xiao-bible\parsed\recon2" "Q:\Web-biblioteca\_sources\xiao-bible\review2\decisions.json" "Q:\Temp\apply-check2"`
  应输出 `applied N failed 0`。
- 报告写到 `review2\REPORT.md`。第一批的经验：①“千/干”“己/已/巳”“渎/读”是最常见的 OCR 误认，看红框里字形的笔画；②原书的旧写法与明显印刷误字照原样，算 `81`；③红框定位到别的章节或看不清的，一律 `skip`，不要猜。
- 同样不要提交 git、不要改其它目录、不要用 GPU。
