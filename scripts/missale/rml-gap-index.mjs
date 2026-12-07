// 对每个仍无拉丁的读经/福音键：在各卷末“读经集目录”（rml-index.json，OCR 表）里按章号+节号序列找同样出处的行（不论书卷），
// 找到＝1977 版有这一篇（但没解析到），没找到＝目录里没有（或目录 OCR 丢了）。node scripts/missale/rml-gap-index.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const D = path.join(here, '../../public/data/missale/proper/readings')
const idx = JSON.parse(fs.readFileSync(path.join(here, 'out/parsed/rml-index.json'), 'utf8'))
const nums = s => (s.replace(/[Oo]/g, '0').match(/\d+/g) || []).map(Number)
const rows = idx.map(e => ({ ...e, seq: [e.ch, ...nums(e.verses)] }))
const gaps = []
for (const f of fs.readdirSync(D)) {
  if (!f.endsWith('.json') || /^(index|report|ps|al)\.json$/.test(f)) continue
  const o = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'))
  for (const [k, v] of Object.entries(o)) if (k.includes('|') && !k.startsWith('cant:') && v.zh && !v.la) gaps.push(k)
}
let inIdx = 0
for (const k of gaps) {
  const [book, ns] = k.split('|')
  const n = ns.split('.').map(Number)
  const hit = rows.filter(r => r.seq.length === n.length && r.seq.every((x, i) => x === n[i]))
  const hit2 = hit.length ? hit : rows.filter(r => r.seq[0] === n[0] && n.slice(1).every(x => r.seq.includes(x)) && Math.abs(r.seq.length - n.length) <= 1)
  if (hit.length) inIdx++
  console.log(k.padEnd(30), hit.length ? '目录有: ' + hit.map(r => `vol${r.vol}/${r.book} ${r.ch},${r.verses} p${r.pages.join('/')}`).join(' ; ') : hit2.length ? '近似: ' + hit2.slice(0, 2).map(r => `vol${r.vol}/${r.book} ${r.ch},${r.verses}`).join(' ; ') : '目录无')
}
console.log('gaps', gaps.length, '目录有精确行', inIdx)
