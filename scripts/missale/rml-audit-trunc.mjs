// 找“被截断/混入祷词”的拉丁读经：末段不以句末标点结尾、或末段是祷词（Per Christum./Per Dóminum.）、或含 Collecta/Super oblata 等标题。
// 原因多为：读经跨页，下一页在另一个 OCR 块里（块内无页界），解析到页末就停了，后面接上的是别的页的开头。用法：node scripts/missale/rml-audit-trunc.mjs
import fs from 'node:fs'
const R = new URL('../../public/data/missale/proper/readings/', import.meta.url)
const rows = []
for (const f of fs.readdirSync(R)) {
  if (!f.endsWith('.json') || /^(index|report|ps|al)\.json$/.test(f)) continue
  const o = JSON.parse(fs.readFileSync(new URL(f, R), 'utf8'))
  for (const [k, v] of Object.entries(o)) {
    if (!v.la?.paras || v.la.source) continue
    const paras = v.la.paras
    const last = paras.at(-1).trim()
    const prayer = paras.findIndex(p => /^(#|Ant\. ad|Collecta|Super oblata|Post communionem)/.test(p.trim()) || /\bPer (Christum|D[oó]minum)\b\.?\s*$/.test(p.trim()))
    const open = !/[.»?!:”"’)]\s*$/.test(last)
    if (prayer >= 0 || open) rows.push({ k, m: v.la.match, at: `${v.la.vol}/${v.la.chunk}`, why: prayer >= 0 ? `混入祷词(第${prayer + 1}/${paras.length}段)` : '末句未完', tail: last.slice(-45) })
  }
}
console.log(rows.length)
for (const r of rows) console.log(r.k.padEnd(26), r.m.padEnd(6), r.at.padEnd(9), r.why.padEnd(16), '…' + r.tail)
