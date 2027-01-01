// 把人工核对结果（decisions.json）落到 1981 版解析数据上。
// 用法：node apply-review.mjs <recon 目录> <decisions.json> [输出目录，默认 <recon>/final-reviewed]
// decisions.json：{ "<id>": { "choice": "81" | "20" | "skip", "note": "可选" } }
//   81   = 1981 扫描本上确是 text81 这个字（保持不动）
//   20   = 扫描本上其实是 text2020（1981 的 OCR 错了，据 2020 改）
//   skip = 扫描看不清或两者都不对，留待我处理（不改）
// 只处理 reconcile-report.json 的 review 项；同一节有多处时按 tpos 从后往前改，避免位移。
import fs from 'node:fs'
import path from 'node:path'

const [reconDir, decFile, outArg] = process.argv.slice(2)
const outDir = outArg ?? path.join(reconDir, 'final-reviewed')
const rep = JSON.parse(fs.readFileSync(path.join(reconDir, 'reconcile-report.json'), 'utf8'))
const dec = JSON.parse(fs.readFileSync(decFile, 'utf8'))
const bookFiles = fs.readdirSync(path.join(reconDir, 'final')).filter((f) => f.endsWith('.json'))
const books = bookFiles.map((f) => ({ f, d: JSON.parse(fs.readFileSync(path.join(reconDir, 'final', f), 'utf8')) }))

// choice 也可以是 "other"，并在 text 里给出扫描本上实际的字（两版都不对时用，如“褡”“阄”）
const todo = rep.review.filter((r) => dec[r.id]?.choice === '20' || (dec[r.id]?.choice === 'other' && dec[r.id].text)).sort((x, y) => y.tpos - x.tpos)
for (const r of todo) if (dec[r.id].choice === 'other') r.b = dec[r.id].text
const log = { applied: [], failed: [], counts: {} }
for (const r of rep.review) {
  const c = dec[r.id]?.choice || 'undecided'
  log.counts[c] = (log.counts[c] ?? 0) + 1
}
for (const r of todo) {
  const b = books.find((x) => x.d.name === r.book)?.d
  const v = b?.chapters.find((c) => c.n === r.ch)?.verses.find((x) => x.v === r.v)
  if (!v) {
    log.failed.push({ id: r.id, why: '找不到该节' })
    continue
  }
  if (v.text.slice(r.tpos, r.tpos + r.a.length) !== r.a) {
    log.failed.push({ id: r.id, why: `位置 ${r.tpos} 处不是“${r.a}”，而是“${v.text.slice(r.tpos, r.tpos + r.a.length)}”` })
    continue
  }
  v.text = v.text.slice(0, r.tpos) + r.b + v.text.slice(r.tpos + r.a.length)
  const delta = r.b.length - r.a.length
  if (v.g && delta) v.g = v.g.map(([s, e]) => [s >= r.tpos + r.a.length ? s + delta : s, e >= r.tpos + r.a.length ? e + delta : e])
  v.fixed = [...(v.fixed ?? []), `${r.a}→${r.b}`]
  log.applied.push({ id: r.id, from: r.a, to: r.b })
}
fs.mkdirSync(outDir, { recursive: true })
for (const { f, d } of books) fs.writeFileSync(path.join(outDir, f), JSON.stringify(d, null, 1))
fs.writeFileSync(path.join(outDir, 'apply-log.json'), JSON.stringify(log, null, 1))
console.log('applied', log.applied.length, 'failed', log.failed.length, log.counts)
