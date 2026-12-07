// 抽样/度量：页面上拉丁读经里“不在词表（弥撒经书词频≥4、NV 缓存页）”的词次/词种，及随机抽 N 段给人工看。
// 用法：node scripts/missale/rml-oov.mjs [--sample 30] [--seed 1] [--top 60]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const P = path.join(here, 'out', 'parsed')
const R = path.join(here, '../../public/data/missale/proper/readings/')
const norm = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe')
const freq = new Map()
const add = t => { for (const w of t.match(/[\p{L}]+/gu) || []) { const k = norm(w); freq.set(k, (freq.get(k) || 0) + 1) } }
add(fs.readFileSync(path.join(P, 'missal-la.json'), 'utf8'))
const nv = new Set()
const nvDir = path.join(here, 'out', 'nova')
for (const f of fs.readdirSync(nvDir)) for (const w of fs.readFileSync(path.join(nvDir, f), 'utf8').replace(/<[^>]+>/g, ' ').match(/[A-Za-zæœÆŒ]+/g) || []) nv.add(norm(w))
const paras = []
for (const f of fs.readdirSync(R)) {
  if (!f.endsWith('.json') || /^(index|report)\.json$/.test(f) || (process.argv.includes('--ps') ? !/^(ps|al)\.json$/.test(f) : /^(ps|al)\.json$/.test(f))) continue
  const o = JSON.parse(fs.readFileSync(path.join(R, f), 'utf8'))
  const PS = process.argv.includes('--ps') // 圣咏/欢呼：叠句、诗节各行、欢呼经文
  for (const [k, v] of Object.entries(o)) {
    if (!PS && v.la?.paras && !v.la.source) for (const p of v.la.paras) paras.push({ k, p })
    if (PS && v.la && !v.la.paras) {
      const L = []
      if (v.la.refrain) L.push(v.la.refrain)
      for (const s of v.la.stanzas ?? []) L.push(s.lines.join(' / '))
      for (const x of v.la.verse ?? []) L.push(x)
      for (const x of v.la.lines ?? []) L.push(x)
      for (const p of L) paras.push({ k, p })
    }
  }
}
// 读经词表还加入读经自身频次≥6 的词（避免专名被当错字）
const rfreq = new Map()
for (const { p } of paras) for (const w of p.match(/[\p{L}]+/gu) || []) { const k = norm(w); rfreq.set(k, (rfreq.get(k) || 0) + 1) }
const ok = w => { const k = norm(w); return (freq.get(k) || 0) >= 3 || nv.has(k) || (rfreq.get(k) || 0) >= 6 }
let tokens = 0, bad = 0
const types = new Map()
for (const { p } of paras) for (const w of p.match(/[\p{L}]+/gu) || []) { tokens++; if (!ok(w) && w.length > 1) { bad++; types.set(w, (types.get(w) || 0) + 1) } }
console.log(`段 ${paras.length}，词次 ${tokens}，词表外词次 ${bad}（${(bad / tokens * 100).toFixed(2)}%），词表外词种 ${types.size}`)
const top = Number(process.argv[process.argv.indexOf('--top') + 1]) || 0
if (top) console.log([...types.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map(([w, n]) => `${w}×${n}`).join('  '))
const ns = Number(process.argv[process.argv.indexOf('--sample') + 1]) || 0
if (ns) {
  let s = Number(process.argv[process.argv.indexOf('--seed') + 1]) || 1
  const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296
  const pick = paras.filter(x => x.p.length > 60)
  for (let i = 0; i < ns; i++) {
    const { k, p } = pick[Math.floor(rnd() * pick.length)]
    const hits = (p.match(/[\p{L}]+/gu) || []).filter(w => !ok(w) && w.length > 1)
    console.log(`[${k}] ${hits.length ? '▲' + hits.join(',') : '  '} ｜${p.slice(0, 200)}`)
  }
}
