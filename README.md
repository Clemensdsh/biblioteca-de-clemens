# 颠倒梦想 · Clemens 的书房

个人网站 <https://clemensdsh.xyz/>，用 [Valaxy](https://valaxy.site)（Vue + Vite）构建。主要内容是礼仪文本的拉丁与中文对照：

- 礼仪馆：时辰礼仪（新礼，`/liturgia-horarum/`）、弥撒礼仪（`/missale-romanum/`）、1962 罗马大日课（`/officium-1962/`）、哥特日课（`/breviarium-gothicum/`）、科普特日课（`/agpeya/`）。
- 圣人馆：每日圣人录（`/martyrology/`）与圣人录译稿。
- 汉文馆：周年瞻礼经、弥撒经典（1670）。
- 今日礼仪聚合页（`/dies/`）、文章（`pages/posts/`）、整书分章合集。

## 开发

```bash
pnpm i
pnpm dev          # http://localhost:4859/
pnpm run build    # SSG 构建 + 两个后处理脚本，输出 dist/
npx vitest run    # 测试
```

部署：Cloudflare Pages 从 GitHub `Clemensdsh/biblioteca-de-clemens` 的 `main` 分支构建发布（Node 版本见 `.node-version`）。

## 文档地图

- `CLAUDE.md`：协作规则（`AGENTS.md` 指向它）。
- `progress.md`：当前状态，唯一入口。
- `docs/status/`：各领域现状与待办（lh-latin、lh-zh、missale、officium1962、gothicum、martyrology、dies、siddur）。
- `docs/`：长期有效的说明，如 `MARTYROLOGY_HANDOFF.md`、`PSALM_TONES_HANDOFF.md`、`BOOKS_COLLECTIONS.md`、`missale/MISSALE.md`、`officium1962/PRODUCTION_RUNBOOK.md`。
- `docs/archive/`：历史记录（旧 progress 按月归档、被取代的交接文档）。
