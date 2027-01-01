// 思高圣经新约 → public/data/biblia/sigao/<id>.json（与萧译分片同一格式，无注释）
// 源：resources/officium1962-readings/sigao-bible.json（站内已有的思高全文，简体；键为 卷名→章→节）
// 用法：node scripts/bible/build-sigao.mjs [输出目录]
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2] ?? 'public/data/biblia/sigao'
const src = JSON.parse(fs.readFileSync('resources/officium1962-readings/sigao-bible.json', 'utf8'))
const books = JSON.parse(fs.readFileSync('public/data/biblia/vulgata/books.json', 'utf8')).books
const nt = src.order.slice(-27) // 新约 27 卷，顺序与 books.json 相同
if (nt.length !== books.length) throw new Error('卷数不一致')
fs.mkdirSync(out, { recursive: true })
for (const [i, b] of books.entries()) {
  const name = nt[i]
  const raw = src.bible[name]
  const chapters = Object.keys(raw)
    .map(Number)
    .sort((x, y) => x - y)
    .map((n) => {
      const vs = raw[String(n)]
      const verses = Object.keys(vs)
        .map(Number)
        .sort((x, y) => x - y)
        .map((v) => ({ v, text: String(vs[String(v)]).trim() }))
      return { n, verses, notes: [] }
    })
  if (chapters.length !== b.chapters) console.warn('章数与拉丁不同', b.id, chapters.length, b.chapters)
  fs.writeFileSync(path.join(out, `${b.id}.json`), JSON.stringify({ id: b.id, name, chapters }))
  console.log(b.id, name, chapters.length, '章', chapters.reduce((s, c) => s + c.verses.length, 0), '节')
}
