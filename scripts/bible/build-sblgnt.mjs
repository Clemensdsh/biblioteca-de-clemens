// SBL 希腊文新约（SBLGNT v1.2，CC BY 4.0，© 2010 Society of Biblical Literature and Logos Bible Software）→ public/data/biblia/sblgnt/<id>.json
// 用法：node scripts/bible/build-sblgnt.mjs <存放 Matt.txt 等的目录> [输出目录] [04-john.xml（Nestle 1904，用来补约 7:53–8:11）]
// 去掉校勘记号 ⸀ ⸁ ⸂ ⸃ ⸄ ⸅ ⸆ ⸇ ⸈ ⸉（这些记号指向校勘记，本站不收校勘记）；保留 ⟦ ⟧（标示后起的段落，如可 16:9–20）。
import fs from 'node:fs'
import path from 'node:path'

const [src, out = 'public/data/biblia/sblgnt', nestleJohn] = process.argv.slice(2)
const FILE = {
  Matt: 'mt', Mark: 'mc', Luke: 'lc', John: 'jo', Acts: 'act', Rom: 'rom', '1Cor': '1cor', '2Cor': '2cor', Gal: 'gal', Eph: 'eph', Phil: 'phil', Col: 'col',
  '1Thess': '1thes', '2Thess': '2thes', '1Tim': '1tim', '2Tim': '2tim', Titus: 'tit', Phlm: 'phlm', Heb: 'heb', Jas: 'jac', '1Pet': '1pet', '2Pet': '2pet',
  '1John': '1jo', '2John': '2jo', '3John': '3jo', Jude: 'jud', Rev: 'apc',
}
const MARKS = /[⸀-⸏]/g // ⸀⸁⸂⸃⸄⸅⸆⸇⸈⸉ 所在的“补充标点”区
fs.mkdirSync(out, { recursive: true })
for (const [file, id] of Object.entries(FILE)) {
  const lines = fs.readFileSync(path.join(src, `${file}.txt`), 'utf8').split(/\r?\n/).filter((l) => l.trim())
  const name = lines[0].trim()
  const byCh = new Map()
  for (const l of lines.slice(1)) {
    const m = l.match(/^\S+ (\d+):(\d+)\t(.*)$/)
    if (!m) throw new Error(`${file}: 行格式不对：${l.slice(0, 40)}`)
    const [c, v] = [+m[1], +m[2]]
    const text = m[3].replace(MARKS, '').replace(/\s+/g, ' ').trim()
    byCh.set(c, [...(byCh.get(c) ?? []), { v, text }])
  }
  const chapters = [...byCh].sort((a, b) => a[0] - b[0]).map(([n, verses]) => ({ n, verses, notes: [] }))
  fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ id, name, chapters }))
  console.log(id, name, chapters.length, '章', chapters.reduce((s, c) => s + c.verses.length, 0), '节')
}

// SBLGNT 正文不收通奸妇人段（约 7:53–8:11）；用 Nestle 1904（公有领域，取自 biblicalhumanities/Nestle1904 的 04-john.xml，只取文字）补入，并加注释说明。
if (nestleJohn) {
  const xml = fs.readFileSync(nestleJohn, 'utf8')
  const parts = xml.split(/<milestone unit="verse" id="John\.(\d+)\.(\d+)"\/>/)
  const verses = new Map() // "章.节" → 文字
  for (let i = 1; i < parts.length; i += 3) {
    const key = `${parts[i]}.${parts[i + 1]}`
    const body = parts[i + 2]
    const toks = [...body.matchAll(/<w [^>]*>([^<]+)<\/w>|<pc>([^<]+)<\/pc>/g)]
    let s = ''
    for (const m of toks) s += m[1] ? (s ? ' ' : '') + m[1] : m[2]
    verses.set(key, s.trim())
  }
  const file = path.join(out, 'jo.json')
  const jo = JSON.parse(fs.readFileSync(file, 'utf8'))
  const NOTE = '约 7:53–8:11（通奸妇人段）：SBLGNT 正文不收这一段，此处据 Nestle 1904 补入（公有领域）。两种希腊文本的校勘体系不同，这段文字在早期抄本中有异文。'
  const c7 = jo.chapters.find((c) => c.n === 7)
  const c8 = jo.chapters.find((c) => c.n === 8)
  if (!c7.verses.some((v) => v.v === 53)) {
    c7.verses.push({ v: 53, text: verses.get('7.53'), x: 'nestle1904' })
    c7.notes.push({ a: 53, b: 53, text: NOTE })
  }
  if (!c8.verses.some((v) => v.v === 1)) {
    const add = Array.from({ length: 11 }, (_, i) => ({ v: i + 1, text: verses.get(`8.${i + 1}`), x: 'nestle1904' }))
    if (add.some((v) => !v.text)) throw new Error('Nestle 1904 缺约 8:1–11')
    c8.verses = [...add, ...c8.verses]
    c8.notes.push({ a: 1, b: 11, text: NOTE })
  }
  fs.writeFileSync(file, JSON.stringify(jo))
  console.log('约 7:53–8:11 已据 Nestle 1904 补入')
}
