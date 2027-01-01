// 官话和合本（1919，公有领域；数据集 Ezra-Zhao/bible-cuv-dataset，数据 CC BY 4.0）新约 → public/data/biblia/cuv/<id>.json
// 用法：node scripts/bible/build-cuv.mjs <数据集目录（含 data/books/*.jsonl）> [输出目录]
// 用简体字段 text（由繁体经 OpenCC 转换）；字形为圣经公会电子本的规范化字形，不是 1919 印本原貌（见数据集 DEVIATIONS.md）。
import fs from 'node:fs'
import path from 'node:path'

const [src, out = 'public/data/biblia/cuv'] = process.argv.slice(2)
const CODE = {
  MAT: 'mt', MAR: 'mc', LUK: 'lc', JHN: 'jo', ACT: 'act', ROM: 'rom', '1CO': '1cor', '2CO': '2cor', GAL: 'gal', EPH: 'eph', PHP: 'phil', COL: 'col',
  '1TH': '1thes', '2TH': '2thes', '1TI': '1tim', '2TI': '2tim', TIT: 'tit', PHM: 'phlm', HEB: 'heb', JAS: 'jac', '1PE': '1pet', '2PE': '2pet',
  '1JN': '1jo', '2JN': '2jo', '3JN': '3jo', JUD: 'jud', REV: 'apc',
}
fs.mkdirSync(out, { recursive: true })
for (const [code, id] of Object.entries(CODE)) {
  const rows = fs.readFileSync(path.join(src, 'data/books', `${code}.jsonl`), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  const byCh = new Map()
  for (const r of rows) byCh.set(r.chapter, [...(byCh.get(r.chapter) ?? []), { v: r.verse, text: r.text.trim() }])
  const chapters = [...byCh].sort((a, b) => a[0] - b[0]).map(([n, verses]) => ({ n, verses: verses.sort((a, b) => a.v - b.v), notes: [] }))
  fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ id, name: rows[0].book, chapters }))
  console.log(id, rows[0].book, chapters.length, '章', rows.length, '节')
}
