// 把子代理生成的 out-NN.json 合并进 public/data/biblia/interlinear/la/dict.json（已有的词元不覆盖）。
// 用法：node scripts/bible/latin-gloss-merge.mjs <批次目录> [--force-update]
//   校验：每批 out 的键必须与对应 in 完全一致；g 为 1–5 字；g 里不能有新教写法（forbidden_zh_terms.tsv 左列）。
import fs from 'node:fs'
import path from 'node:path'

const dir = process.argv[2]
const force = process.argv.includes('--force-update')
const dictFile = 'public/data/biblia/interlinear/la/dict.json'
const dict = JSON.parse(fs.readFileSync(dictFile, 'utf8'))
const forbidden = fs.readFileSync(path.join(dir, '..', 'forbidden_zh_terms.tsv'), 'utf8').split('\n').slice(1).map((l) => l.split('\t')[0]).filter((s) => s && s.length >= 2)
const batches = JSON.parse(fs.readFileSync(path.join(dir, 'batches.json'), 'utf8'))
let added = 0
const problems = []
for (const inName of batches) {
  const outName = inName.replace('in-', 'out-')
  const outFile = path.join(dir, outName)
  if (!fs.existsSync(outFile)) {
    problems.push(`${outName} 还没有`)
    continue
  }
  const inp = JSON.parse(fs.readFileSync(path.join(dir, inName), 'utf8'))
  const out = JSON.parse(fs.readFileSync(outFile, 'utf8'))
  const want = new Set(inp.map((r) => r.lemma))
  for (const k of want) if (!out[k]) problems.push(`${outName} 缺 ${JSON.stringify(k)}`)
  for (const [k, v] of Object.entries(out)) {
    if (!want.has(k)) {
      problems.push(`${outName} 多余键 ${JSON.stringify(k)}`)
      continue
    }
    if (typeof v.g !== 'string' || v.g.length < 1 || v.g.length > 5) problems.push(`${k} 的 g 不合规：${JSON.stringify(v.g)}`)
    const bad = forbidden.find((f) => v.g.includes(f))
    if (bad) problems.push(`${k} 的 g 含新教写法 ${bad}`)
    if (!dict[k] || force) {
      dict[k] = v.n ? { g: v.g, n: v.n } : { g: v.g }
      added++
    }
  }
}
fs.writeFileSync(dictFile, JSON.stringify(dict))
console.log(`合并 ${added} 条；词典现有 ${Object.keys(dict).length} 条；问题 ${problems.length} 个`)
for (const p of problems) console.log('  ', p)
