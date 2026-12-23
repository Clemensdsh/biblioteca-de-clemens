# 项目交接规则

开始工作先用本地文件工具读取本仓库的 `progress.md`，检查 Git 分支和工作区，再按任务需要读取链接资料。通过 cc-remote 时，本地工作目录是 `Q:\Web-biblioteca\biblioteca-de-clemens`；VPS 工作目录不是网站仓库。

每完成可验证阶段或中断前，更新 `progress.md` 的完成、未验证、未完成及验证结果；详细资料沿用已有文档。约 25 万 Token 或长时间闲置的大会话，先交接再新建会话。不要默认恢复或自动读取历史 JSONL；需要时才查 `docs/archive/SESSION_ARCHIVE_INDEX.md`。遵循用户当前指令，不擅自合并、推送或部署。

## 文档卫生

- `progress.md` 只记现状。新条目 ≤5 行，细节写进 `docs/status/<领域>.md`。
- 做完的待办直接删除，不打勾留着。
- `progress.md` 超过 15 KB 时，把旧条目移入 `docs/archive/progress-YYYY-MM.md`。
- 被取代的 handoff 文件，在文件头注明被哪个文件取代，再移入 `docs/archive/`。
- 不另建 progress 副本（`.work/`、`codex/progress.md` 等）。
