// 生成“第二遍复核”的输入：把四福音体检里“释义命中率低”的词元汇总，给出未命中的用例（拉丁＋思高＋萧译同节）。
// 用法：node scripts/bible/latin-gloss-review-input.mjs <输出目录> <批大小> <最少次数> <卷id> [<卷id> ...]
// 需要先对每卷跑过 latin-audit.mjs（输出 _sources/latin-gloss/audit-<卷id>.json）
import fs from 'node:fs'
import path from 'node:path'

const [outDir, size, minN, ...ids] = process.argv.slice(2)
const dict = JSON.parse(fs.readFileSync('public/data/biblia/interlinear/la/dict.json', 'utf8'))
const agg = new Map()
for (const id of ids) {
  const a = JSON.parse(fs.readFileSync(`Q:/Web-biblioteca/_sources/latin-gloss/audit-${id}.json`, 'utf8'))
  const la = (c) => JSON.parse(fs.readFileSync(`public/data/biblia/interlinear/la/${id}/${c}.json`, 'utf8'))
  const sg = JSON.parse(fs.readFileSync(`public/data/biblia/sigao/${id}.json`, 'utf8'))
  const xo = JSON.parse(fs.readFileSync(`public/data/biblia/xiao/${id}.json`, 'utf8'))
  const zh = (b, c, v) => b.chapters.find((x) => x.n === c)?.verses.find((x) => x.v === v)?.text ?? ''
  for (const o of a.lowHit) {
    const r = agg.get(o.l) ?? { lemma: o.l, g: o.g, n: o.n, hit: 0, ex: [] }
    if (agg.has(o.l)) {
      r.n += o.n
      r.hit += o.hit
    }
    else r.hit = o.hit
    agg.set(o.l, r)
    for (const ref of o.miss) {
      if (r.ex.length >= 2)
        break
      const [c, v] = ref.split(':').map(Number)
      const verse = la(c).verses.find((x) => x.v === v)
      const latin = verse?.lines.map((ln) => ln.map((t) => t.t).join(' ')).join(' ')
      r.ex.push({ ref: `${id} ${ref}`, latin, sigao: zh(sg, c, v), xiao: zh(xo, c, v) })
    }
  }
}
const list = [...agg.values()].filter((r) => r.n >= +minN && r.hit / r.n < 0.34).sort((a, b) => b.n - a.n)
const items = list.map((r) => ({ lemma: r.lemma, g: dict[r.lemma]?.g, note: dict[r.lemma]?.n, count: r.n, hits: r.hit, examples: r.ex }))
fs.mkdirSync(outDir, { recursive: true })
const files = []
for (let i = 0; i < items.length; i += +size) {
  const name = `rin-${String(files.length + 1).padStart(2, '0')}.json`
  fs.writeFileSync(path.join(outDir, name), JSON.stringify(items.slice(i, i + +size), null, 1))
  files.push(name)
}
fs.writeFileSync(path.join(outDir, 'rbatches.json'), JSON.stringify(files))
console.log(`可疑词元 ${items.length}（次数≥${minN}），分 ${files.length} 批`)
