// 从 eBible.org 的 latVUC（克肋孟武加大 + Glossa Ordinaria，Migne 1880 版，公有领域）USFX 里抽出某卷某章的 Glossa。
// 用法：node scripts/bible/glossa-extract.mjs <USFX 文件> <USFX 卷码，如 MAT> <章> [输出 json]
// 输出：[{ v: 节号, notes: [{ lemma: 起首词（可空）, text: 注释正文 }] }]，注释按其在 USFX 里所附的节归属；lemma 即原书 fk（被注解的经文起首词，“Prologus” 表示序言）
import fs from 'node:fs'

const [file, code, chap, outFile] = process.argv.slice(2)
const x = fs.readFileSync(file, 'utf8')
const book = x.split('<book id="').slice(1).find((b) => b.startsWith(`${code}"`))
if (!book) throw new Error(`没有卷 ${code}`)
const chStart = book.indexOf(`<c id="${chap}" />`)
if (chStart < 0) throw new Error(`没有第 ${chap} 章`)
const next = book.indexOf('<c id="', chStart + 10)
const body = book.slice(chStart, next < 0 ? undefined : next)
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim()
const verses = []
let cur = null
// 依次扫描：节标记 <v id="N" .../> 与脚注 <f ...>...</f>
const re = /<v id="(\d+)"[^>]*\/>|<f caller[^>]*>([\s\S]*?)<\/f>/g
for (const m of body.matchAll(re)) {
  if (m[1]) {
    cur = { v: +m[1], notes: [] }
    verses.push(cur)
    continue
  }
  if (!cur) cur = { v: 0, notes: [] }, verses.push(cur)
  let entry = null
  for (const t of m[2].matchAll(/<fk>([\s\S]*?)<\/fk>|<ft>([\s\S]*?)<\/ft>/g)) {
    if (t[1] != null) {
      entry = { lemma: decode(t[1]), text: '' }
      cur.notes.push(entry)
    }
    else {
      if (!entry) {
        entry = { lemma: '', text: '' }
        cur.notes.push(entry)
      }
      entry.text += (entry.text ? ' ' : '') + decode(t[2])
    }
  }
}
const res = verses.filter((v) => v.notes.length)
const words = res.flatMap((v) => v.notes).reduce((s, n) => s + n.text.split(/\s+/).filter(Boolean).length, 0)
console.log(`${code} ${chap} 章：${res.length} 节有注释，共 ${res.reduce((s, v) => s + v.notes.length, 0)} 条，${words} 个拉丁词`)
if (outFile) fs.writeFileSync(outFile, JSON.stringify(res, null, 1))
