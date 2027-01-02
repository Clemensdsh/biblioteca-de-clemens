// 扫描已有的逐词与 Glossa 数据，生成 public/data/biblia/features.json：页面据此决定哪些卷显示“拉丁逐词”“Glossa Ordinaria注释”的开关。
// 一卷只有当所有章的分片都在时才算“有”。新增数据后重跑：node scripts/bible/build-features.mjs
import fs from 'node:fs'

const books = JSON.parse(fs.readFileSync('public/data/biblia/vulgata/books.json', 'utf8')).books
const has = (dir, n) => Array.from({ length: n }, (_, i) => i + 1).every((c) => fs.existsSync(`${dir}/${c}.json`))
const out = {
  /** 有拉丁逐词数据的卷 */
  interlinearLa: books.filter((b) => has(`public/data/biblia/interlinear/la/${b.id}`, b.chapters)).map((b) => b.id),
  /** 有 Glossa Ordinaria 注释的卷（按节有注释的章才有文件；无注释的章用空分片） */
  glossa: books.filter((b) => has(`public/data/biblia/glossa/${b.id}`, b.chapters)).map((b) => b.id),
}
fs.writeFileSync('public/data/biblia/features.json', JSON.stringify(out))
console.log(JSON.stringify(out))
