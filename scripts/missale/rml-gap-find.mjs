// 对每个“有中文无拉丁”的读经/福音键，用出处数字在全部 OCR md 里找（不依赖书名）。临时脚本。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const D = path.join(here, '../../public/data/missale/proper/readings')
const M = path.join(here, 'out/rml1977/marker')
const files = []
for (const d of fs.readdirSync(M).filter(d => /^vol\d[vwxyz]?$/.test(d))) for (const c of fs.readdirSync(path.join(M, d))) {
  const f = path.join(M, d, c, d.slice(0, 4), d.slice(0, 4) + '.md')
  if (fs.existsSync(f)) files.push({ id: d + '/' + c, lines: fs.readFileSync(f, 'utf8').split('\n') })
}
const gaps = []
for (const f of fs.readdirSync(D)) {
  if (!f.endsWith('.json') || /^(index|report|ps|al)\.json$/.test(f)) continue
  const o = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'))
  for (const [k, v] of Object.entries(o)) if (k.includes('|') && !k.startsWith('cant:') && v.zh && !v.la) gaps.push(k)
}
const only = process.argv[2]
let found = 0
const out = []
for (const k of gaps) {
  const [book, nums] = k.split('|')
  const n = nums.split('.')
  const re = new RegExp('(?<!\\d)' + n.map(x => x.split('').join('\\s?')).join('[^\\d]{1,8}') + '(?!\\d)')
  const hits = []
  for (const f of files) f.lines.forEach((l, i) => { if (l.length < 400 && re.test(l) && /[A-Za-z]/.test(l)) hits.push(`${f.id}:${i + 1} ${l.trim().slice(0, 90)}`) })
  if (hits.length) found++
  out.push({ k, hits })
}
console.log('gaps', gaps.length, '有命中', found)
for (const { k, hits } of out) console.log(k.padEnd(28), hits.length ? hits.slice(0, 2).join('  ||  ') : '—')
