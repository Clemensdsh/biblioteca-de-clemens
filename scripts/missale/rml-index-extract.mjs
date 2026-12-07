// 把各卷末尾“INDEX LECTIONUM”（读经出处→印刷页码）的 OCR 原文抽出，存 out/rml1977/index-v<N>.md。
// 范围按各卷 z 轮块里的标题行定（见 RANGES），均为末尾连续页。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const base = path.join(here, 'out', 'rml1977')
const RANGES = { 1: ['023', 420, '024', 643], 2: ['020', 59, '021', 55], 3: ['016', 334, '017', 668], 4: ['016', 299, '017', 540] }
for (const [v, [c0, l0, c1, l1]] of Object.entries(RANGES)) {
  const dir = path.join(base, 'marker', `vol${v}z`)
  const out = []
  for (const c of fs.readdirSync(dir).sort()) {
    if (c < c0 || c > c1) continue
    const L = fs.readFileSync(path.join(dir, c, `vol${v}`, `vol${v}.md`), 'utf8').split('\n')
    const a = c === c0 ? l0 : 1
    const b = c === c1 ? l1 - 1 : L.length
    out.push(`<!-- chunk ${c} -->`, ...L.slice(a - 1, b))
  }
  fs.writeFileSync(path.join(base, `index-v${v}.md`), out.join('\n'))
  console.log(`vol${v}: ${out.length} 行`)
}
