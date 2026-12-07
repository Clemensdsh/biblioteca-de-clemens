// 列出 match 为 loose/range 的读经/福音配对，并按“节集合重合度”排序（中文出处 ↔ 拉丁出处），供人工审“是否同一篇”。
// 用法：node scripts/missale/rml-audit-loose.mjs [--all]   默认只列重合度（交集/并集）<0.8 的
import fs from 'node:fs'
const R = new URL('../../public/data/missale/proper/readings/', import.meta.url)
// “10:31-33; 11:1”“3, 5 a. 7 b-15”“24, 2-7 . 15-17 a” → Set<'章:节'>；章默认取首章，遇“; 章,”或“章:”切换
function expand(ref) {
  const s = ref.replace(/[０-９]/g, c => String(c.charCodeAt(0) - 65248)).replace(/[abc](?![a-z])/gi, '').replace(/\s+/g, ' ')
  const set = new Set()
  let ch = null
  for (const seg of s.split(/;|；/)) {
    let t = seg.trim()
    const m = /^(\d{1,3})\s*[,:]\s*(.*)$/.exec(t)
    if (m) { ch = Number(m[1]); t = m[2] } else if (/^\d{1,3}\s*[-–—]\s*\d+\s*[,:]/.test(t)) { /* “1,1 - 2,2”之类，下面处理 */ }
    for (const part of t.split(/[.,]|\bet\b|\s{2,}/)) {
      const r = /^\s*(\d+)\s*(?:[-–—]\s*(\d+))?\s*$/.exec(part)
      if (!r || ch == null) continue
      const a = Number(r[1]), b = r[2] ? Number(r[2]) : a
      for (let v = a; v <= Math.min(b, a + 60); v++) set.add(`${ch}:${v}`)
    }
  }
  return set
}
const all = process.argv.includes('--all')
const rows = []
for (const f of fs.readdirSync(R)) {
  if (!f.endsWith('.json') || /^(index|report|ps|al)\.json$/.test(f)) continue
  const o = JSON.parse(fs.readFileSync(new URL(f, R), 'utf8'))
  for (const [k, v] of Object.entries(o)) {
    if (!v.la || !['loose', 'range'].includes(v.la.match)) continue
    const z = v.zh.wanyou ?? v.zh.taiwan
    const zref = (z?.intro ?? '').replace(/^恭[读讀].*?[书書传傳记紀篇歌录錄]\s*|^恭[读讀].*?福[音]\s*/, '').replace(/^[^\d十廿]*(?=[\d十廿])/, '')
    const A = expand((z?.ref ?? '') || (z?.intro ?? '').replace(/^.*?(\d)/, '$1')), B = expand(v.la.ref)
    const inter = [...A].filter(x => B.has(x)).length
    const jac = inter / (new Set([...A, ...B]).size || 1)
    rows.push({ k, m: v.la.match, jac, cov: A.size ? inter / A.size : 0, zi: (z?.intro ?? '').replace(/^恭[读讀]/, '').slice(0, 28), lr: v.la.ref, inc: (v.la.incipit || '').slice(0, 30), zs: (z?.summary ?? '').slice(0, 16) })
  }
}
rows.sort((a, b) => a.jac - b.jac)
for (const r of rows) if (all || r.jac < 0.8) console.log(`${r.jac.toFixed(2)} cov${r.cov.toFixed(2)} ${r.m[0]} ${r.k} ｜中 ${r.zi} ｜拉 ${r.lr} ｜拉提要 ${r.inc} ｜中提要 ${r.zs}`)
console.log('总', rows.length)
