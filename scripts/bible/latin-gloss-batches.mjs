// 把“词典里还没有简义的词元”分成若干批，每批一个输入文件，交给子代理生成简义。
// 用法：node scripts/bible/latin-gloss-batches.mjs <批大小> <输出目录> <卷id> [<卷id> ...]
// 输入：public/data/biblia/interlinear/la/lemmas-<卷id>.json（latin-tokenize.py 生成）、dict.json、sigao/<卷id>.json
// 输出：<输出目录>/in-NN.json（同 mt1-5-input.json 的格式：lemma、pos、count、verse、latin、sigao），并写 batches.json 列出批次
import fs from 'node:fs'
import path from 'node:path'

const [size, outDir, ...ids] = process.argv.slice(2)
const dict = JSON.parse(fs.readFileSync('public/data/biblia/interlinear/la/dict.json', 'utf8'))
const seen = new Map() // lemma → 汇总
for (const id of ids) {
  const lem = JSON.parse(fs.readFileSync(`public/data/biblia/interlinear/la/lemmas-${id}.json`, 'utf8'))
  const sg = JSON.parse(fs.readFileSync(`public/data/biblia/sigao/${id}.json`, 'utf8'))
  for (const [l, e] of Object.entries(lem)) {
    const pos = Object.entries(e.pos).sort((a, b) => b[1] - a[1])[0][0]
    const r = seen.get(l)
    if (r) {
      r.count += e.n
      continue
    }
    const [ref, ...rest] = e.ex.split(' ')
    const [c, v] = ref.split(':').map(Number)
    seen.set(l, { lemma: l, pos, count: e.n, verse: `${id} ${ref}`, latin: rest.join(' '), sigao: sg.chapters.find((x) => x.n === c)?.verses.find((x) => x.v === v)?.text ?? '' })
  }
}
const todo = [...seen.values()].filter((r) => !dict[r.lemma]).sort((a, b) => b.count - a.count)
fs.mkdirSync(outDir, { recursive: true })
const n = +size
const files = []
for (let i = 0; i < todo.length; i += n) {
  const name = `in-${String(files.length + 1).padStart(2, '0')}.json`
  fs.writeFileSync(path.join(outDir, name), JSON.stringify(todo.slice(i, i + n), null, 1))
  files.push(name)
}
fs.writeFileSync(path.join(outDir, 'batches.json'), JSON.stringify(files))
console.log(`全部词元 ${seen.size}，已有简义 ${seen.size - todo.length}，待生成 ${todo.length}，分 ${files.length} 批（每批 ≤${n}）`)
