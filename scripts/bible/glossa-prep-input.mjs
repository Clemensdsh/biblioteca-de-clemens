// 为 Glossa 翻译准备输入：每章一个 <卷id><章>-input.json（每节：拉丁经文、思高、该节的注释条目）。
// 用法：node scripts/bible/glossa-prep-input.mjs <USFX 文件> <USFX 卷码> <卷id> <输出目录> [章 ...]（省略章则做全卷）
import fs from 'node:fs'
import path from 'node:path'

const [file, code, id, outDir, ...chs] = process.argv.slice(2)
const x = fs.readFileSync(file, 'utf8')
const book = x.split('<book id="').slice(1).find((b) => b.startsWith(`${code}"`))
if (!book) throw new Error(`没有卷 ${code}`)
const nChap = (book.match(/<c id="\d+" \/>/g) ?? []).length
const la = JSON.parse(fs.readFileSync(`public/data/biblia/vulgata/${id}.json`, 'utf8'))
const sg = JSON.parse(fs.readFileSync(`public/data/biblia/sigao/${id}.json`, 'utf8'))
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim()
fs.mkdirSync(outDir, { recursive: true })
const list = chs.length ? chs.map(Number) : Array.from({ length: nChap }, (_, i) => i + 1)
const stat = []
for (const c of list) {
  const st = book.indexOf(`<c id="${c}" />`)
  const nx = book.indexOf('<c id="', st + 10)
  const body = book.slice(st, nx < 0 ? undefined : nx)
  const verses = []
  let cur = null
  for (const m of body.matchAll(/<v id="(\d+)"[^>]*\/>|<f caller[^>]*>([\s\S]*?)<\/f>/g)) {
    if (m[1]) {
      cur = { v: +m[1], notes: [] }
      verses.push(cur)
      continue
    }
    if (!cur) verses.push((cur = { v: 0, notes: [] }))
    let e = null
    for (const t of m[2].matchAll(/<fk>([\s\S]*?)<\/fk>|<ft>([\s\S]*?)<\/ft>/g)) {
      if (t[1] != null) cur.notes.push((e = { lemma: decode(t[1]), text: '' }))
      else {
        if (!e) cur.notes.push((e = { lemma: '', text: '' }))
        e.text += (e.text ? ' ' : '') + decode(t[2])
      }
    }
  }
  const sgv = sg.chapters.find((k) => k.n === c)?.verses ?? []
  const out = verses.filter((v) => v.notes.length).map((v) => ({
    verse: v.v,
    vulgata: la.chapters[c - 1][v.v - 1] ?? '',
    sigao: sgv.find((k) => k.v === v.v)?.text ?? '',
    notes: v.notes.map((n, i) => ({ id: `${v.v}.${i}`, lemma: n.lemma, text: n.text })),
  }))
  const words = out.flatMap((v) => v.notes).reduce((s, n) => s + n.text.split(/\s+/).filter(Boolean).length, 0)
  fs.writeFileSync(path.join(outDir, `${id}${c}-input.json`), JSON.stringify(out, null, 1))
  stat.push([c, out.reduce((s, v) => s + v.notes.length, 0), words])
}
console.log(stat.map(([c, n, w]) => `${c}章:${n}条/${w}词`).join('  '))
