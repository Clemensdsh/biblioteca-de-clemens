// 把第二遍复核的结果（rout-NN.json，只含要改的词元）写进 dict.json，并生成改动清单 TSV 供人工抽查。
// 用法：node scripts/bible/latin-gloss-apply-review.mjs <复核目录> <改动清单 tsv>
import fs from 'node:fs'
import path from 'node:path'

const [dir, logFile] = process.argv.slice(2)
const dictFile = 'public/data/biblia/interlinear/la/dict.json'
const dict = JSON.parse(fs.readFileSync(dictFile, 'utf8'))
const forbidden = fs.readFileSync(path.join(dir, '..', 'forbidden_zh_terms.tsv'), 'utf8').split('\n').slice(1).map((l) => l.split('\t')[0]).filter((s) => s && s.length >= 2)
const rows = [['词元', '原简义', '新简义', '新备注', '理由'].join('\t')]
let changed = 0
const problems = []
for (const f of fs.readdirSync(dir).filter((x) => /^rout-\d+\.json$/.test(x)).sort()) {
  const out = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  for (const [l, v] of Object.entries(out)) {
    if (!dict[l]) {
      problems.push(`${f}: 词典里没有 ${l}`)
      continue
    }
    if (typeof v.g !== 'string' || v.g.length < 1 || v.g.length > 5) {
      problems.push(`${f}: ${l} 的 g 不合规 ${JSON.stringify(v.g)}`)
      continue
    }
    const bad = forbidden.find((x) => v.g.includes(x))
    if (bad) problems.push(`${l}: g 含新教写法 ${bad}`)
    rows.push([l, dict[l].g, v.g, v.n ?? '', v.why ?? ''].join('\t'))
    dict[l] = v.n ? { g: v.g, n: v.n } : { g: v.g }
    changed++
  }
}
fs.writeFileSync(dictFile, JSON.stringify(dict))
if (logFile) fs.writeFileSync(logFile, rows.join('\n'))
console.log(`改写 ${changed} 条；问题 ${problems.length} 个`)
for (const p of problems) console.log('  ', p)
