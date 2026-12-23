// 构建后处理时辰礼仪数据，接在 pnpm run build 之后：从 dist 删掉旧的按年预生成数据（dist/data/liturgia-horarum/）。
//
// 时辰礼仪页、弥撒页嵌入的日课、今日礼仪页现由浏览器端引擎 lh-engine（features/liturgiaHorarum/engine/）
// 读 public/data/liturgia-horarum-bundles/ 的分片实时拼装（1900–2199），不再读旧数据。
// 旧数据仍留在 public/data/liturgia-horarum/：它是 lh-engine 编译语料与中文分片的来源
// （lh-engine 的 tools/flatten/build-corpus.ts、tools/bundle/build-bundles.ts），站内的中文修订脚本
// （scripts/liturgia-horarum/*.mjs）也改它；改完要在 lh-engine 重跑这两步并 sync-to-site。
// 但它不必部署（约 128 MB、6 千多个文件），所以在这里删掉。
// （本脚本原来为旧数据拆分中文附加数据、重算版本号，见 git 历史。）
//
//   node scripts/postbuild-lh-data.mjs [数据目录，默认 dist/data/liturgia-horarum]

import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const DIR = process.argv[2] || join('dist', 'data', 'liturgia-horarum')
if (existsSync(DIR)) {
  rmSync(DIR, { recursive: true, force: true })
  console.log(`postbuild-lh-data: removed ${DIR} (the pages read public/data/liturgia-horarum-bundles/)`)
}
