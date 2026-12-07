// 给定卷与 PDF 页（0 基），找出含该页的 OCR 块，并按“页在块中的序位”估算 md 行号，列出附近的标题行。
// 用法：node scripts/missale/rml-pageloc.mjs <卷1-4> <PDF页> [半径行数=90]    （印刷页 ≈ PDF 页+3（vol1/2）、+2（vol3）、+1（vol4），先用 rml-pagemap.py 的 pagemap.json 核对）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const R = path.join(here, 'out/rml1977')
const [v, pg, rad = '90'] = process.argv.slice(2)
const P = Number(pg)
const CJ = { '': 'chunks.json', x: 'chunks-gap.json', y: 'chunks-gap2.json', z: 'chunks-gap3.json' }
const pages = s => s.split(',').flatMap(r => { const [a, b = a] = r.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i) })
for (const [tag, cj] of Object.entries(CJ)) {
  const J = JSON.parse(fs.readFileSync(path.join(R, cj), 'utf8'))['vol' + v] ?? []
  J.forEach((s, n) => {
    const pp = pages(s)
    const i = pp.indexOf(P)
    if (i < 0) return
    const f = path.join(R, 'marker', `vol${v}${tag}`, String(n).padStart(3, '0'), `vol${v}`, `vol${v}.md`)
    if (!fs.existsSync(f)) return
    const L = fs.readFileSync(f, 'utf8').split('\n')
    const est = Math.round(((i + 0.5) / pp.length) * L.length)
    console.log(`## vol${v}${tag}/${String(n).padStart(3, '0')}  页序位 ${i + 1}/${pp.length}  估算行 ${est}/${L.length}`)
    const a = Math.max(0, est - Number(rad)), b = Math.min(L.length, est + Number(rad))
    for (let k = a; k < b; k++) if (/(L[eé]ct[iíf]o|Uctio|[Il]n[iíf]tium|Evang|Psalmus|Ps \d|Alleluia|Verbum D)/i.test(L[k]) && L[k].length < 260) console.log(`  ${k + 1}: ${L[k].trim().slice(0, 120)}`)
  })
}
