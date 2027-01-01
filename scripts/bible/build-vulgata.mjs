// 西斯笃克肋孟武加大（Clementine Vulgate Project，公有领域）→ public/data/biblia/vulgata/<id>.json
// 源：https://github.com/BibleGet-I-O/Clementine-Vulgate（src/utf8/*.lat，每行 “章:节 正文”），本机在 Q:\Web-biblioteca\_sources\vulgate-clementina\
// 用法：node scripts/bible/build-vulgata.mjs <源目录> [输出目录]
import fs from 'node:fs'
import path from 'node:path'

const [src, out = 'public/data/biblia/vulgata'] = process.argv.slice(2)
// id 用网站内部小写缩写；file 是源文件名
export const BOOKS = [
  { id: 'mt', file: 'Mt', la: 'Evangelium secundum Matthæum', zh: '玛窦福音' },
  { id: 'mc', file: 'Mc', la: 'Evangelium secundum Marcum', zh: '玛尔谷福音' },
  { id: 'lc', file: 'Lc', la: 'Evangelium secundum Lucam', zh: '路加福音' },
  { id: 'jo', file: 'Jo', la: 'Evangelium secundum Joannem', zh: '若望福音' },
]

fs.mkdirSync(out, { recursive: true })
const index = []
for (const b of BOOKS) {
  const lines = fs.readFileSync(path.join(src, `${b.file}.lat`), 'utf8').split(/\r?\n/).filter(Boolean)
  const chapters = []
  for (const line of lines) {
    const m = line.match(/^(\d+):(\d+)\s+(.*)$/)
    if (!m) throw new Error(`${b.id}: 行格式不对：${line.slice(0, 40)}`)
    const [c, v] = [+m[1], +m[2]]
    const ch = (chapters[c - 1] ??= [])
    if (v !== ch.length + 1) throw new Error(`${b.id} ${c}:${v} 节号不连续（应为 ${ch.length + 1}）`)
    // 源文本的标记：“/”＝诗体换行，“\”＝段末记号，“[ ]”＝引用的诗体段落。换行留作 \n，其余去掉。
    const text = m[3]
      .replace(/\\/g, '')
      .replace(/[[\]]/g, '')
      .replace(/\s*\/\s*/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .trim()
    ch.push(text)
  }
  if (chapters.some((c) => !c)) throw new Error(`${b.id}: 章号不连续`)
  fs.writeFileSync(path.join(out, `${b.id}.json`), JSON.stringify({ id: b.id, la: b.la, zh: b.zh, chapters }))
  const nv = chapters.reduce((s, c) => s + c.length, 0)
  index.push({ id: b.id, la: b.la, zh: b.zh, chapters: chapters.length, verses: chapters.map((c) => c.length) })
  console.log(b.id, 'chapters', chapters.length, 'verses', nv)
}
fs.writeFileSync(path.join(out, 'books.json'), JSON.stringify({ source: 'Clementine Vulgate Project (public domain)', books: index }))
