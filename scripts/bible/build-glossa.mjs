// 生成页面用的 Glossa Ordinaria 章分片：public/data/biblia/glossa/<卷id>/<章>.json
// 源：eBible.org latVUC（克肋孟武加大＋Glossa Ordinaria，Migne 1880 版，公有领域）的 USFX；中文译文（可选）来自试译产物。
// 用法：node scripts/bible/build-glossa.mjs <USFX 文件> <USFX 卷码> <卷id> <章> [译文 json（键为“节.序号”的 id）]
// 输出格式：{ "src": "...", "verses": [ { "v": 节, "notes": [ { "lemma", "la", "lz"?, "zh"? } ] } ] }
//   lemma 被注解的经文起首词或标题；la 注释拉丁原文；lz 起首词的中文；zh 注释的中文译文（没有译的章节省略）
import fs from 'node:fs'
import path from 'node:path'

const [file, code, id, chap, zhFile] = process.argv.slice(2)
const x = fs.readFileSync(file, 'utf8')
const book = x.split('<book id="').slice(1).find((b) => b.startsWith(`${code}"`))
if (!book) throw new Error(`没有卷 ${code}`)
const chStart = book.indexOf(`<c id="${chap}" />`)
if (chStart < 0) throw new Error(`没有第 ${chap} 章`)
const next = book.indexOf('<c id="', chStart + 10)
const body = book.slice(chStart, next < 0 ? undefined : next)
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim()
const zh = zhFile ? JSON.parse(fs.readFileSync(zhFile, 'utf8')) : {}
const verses = []
let cur = null
for (const m of body.matchAll(/<v id="(\d+)"[^>]*\/>|<f caller[^>]*>([\s\S]*?)<\/f>/g)) {
  if (m[1]) {
    cur = { v: +m[1], notes: [] }
    verses.push(cur)
    continue
  }
  if (!cur) verses.push((cur = { v: 0, notes: [] }))
  let entry = null
  for (const t of m[2].matchAll(/<fk>([\s\S]*?)<\/fk>|<ft>([\s\S]*?)<\/ft>/g)) {
    if (t[1] != null) {
      entry = { lemma: decode(t[1]), la: '' }
      cur.notes.push(entry)
    }
    else {
      if (!entry) {
        entry = { lemma: '', la: '' }
        cur.notes.push(entry)
      }
      entry.la += (entry.la ? ' ' : '') + decode(t[2])
    }
  }
}
let n = 0
let tr = 0
const out = verses.filter((v) => v.notes.length).map((v) => ({
  v: v.v,
  notes: v.notes.map((e, i) => {
    n++
    const z = zh[`${v.v}.${i}`]
    // 底本此条只有起首词、没有正文：统一写占位，不采用译者把起首词填进 zh 的做法
    let zhText = z?.zh ? (e.la ? z.zh : '（底本此处无注释正文）') : undefined
    let { lemma, la } = e
    let lz = z?.lemma_zh
    // 注释正文以 “etc.” 开头，是指这段经文在起首词之后还有、底本没抄：不是作者的话。把它挪到起首词那一行：
    // 拉丁写成“起首词 etc.”，中文写成“起首词译文云云”，正文里去掉（译文开头的“等等。”“云云”一并去掉）
    const etc = /^etc\.?[,，]?\s*/i.exec(la)
    if (etc) {
      la = la.slice(etc[0].length)
      lemma = lemma ? `${lemma} etc.` : 'etc.'
      lz = lz ? `${lz.replace(/[，。；：、,.;:\s]+$/, '')}云云` : '云云'
      if (zhText) zhText = zhText.replace(/^(等等|云云|……|…)[。，、,.;:\s]*/, '').trim() || undefined
    }
    if (zhText) tr++
    return { lemma, la, ...(lz ? { lz } : {}), ...(zhText ? { zh: zhText } : {}) }
  }),
}))
const dir = path.join('public/data/biblia/glossa', id)
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, `${chap}.json`), JSON.stringify({ src: 'Glossa Ordinaria（Migne 1880 版，据 eBible.org latVUC，公有领域）', verses: out }))
console.log(`${id} ${chap} 章：${out.length} 节，${n} 条注释，已译 ${tr} 条`)
