// 列出 OCR md 里“像读经/福音标题”但没有被任何块覆盖的行（解析漏掉的读经）。node scripts/missale/rml-unparsed.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const M = path.join(here, 'out/rml1977/marker')
const B = JSON.parse(fs.readFileSync(path.join(here, 'out/parsed/rml-blocks.json'), 'utf8'))
const cov = {}
for (const b of B) if (b.line) (cov[b.vol + '/' + b.chunk] ??= []).push([b.line, b.endLine])
const HEAD = /(L[eé]ctio|[Il]n[iíf]tium|Lectio)\s+(libri|[Ee]p|[Ss]ancti|[Aa]ct|[Aa]poc|[Pp]roph|beati|sancti)|Evang[eé]lii\s+(secund|sec)/i
let n = 0
for (const d of fs.readdirSync(M).filter(d => /^vol\d[vwxyz]?$/.test(d))) for (const c of fs.readdirSync(path.join(M, d))) {
  const vol = d.slice(0, 4), chunk = (d[4] ?? '') + c
  const f = path.join(M, d, c, vol, vol + '.md')
  if (!fs.existsSync(f)) continue
  const L = fs.readFileSync(f, 'utf8').split('\n')
  const cv = cov[vol + '/' + chunk] ?? []
  L.forEach((l, i) => {
    if (!HEAD.test(l) || l.length > 300) return
    const ln = i + 1
    if (cv.some(([a, b]) => ln >= a && ln <= b)) return
    // 说明文字（“Lectio prior”“lectio libri Isaiae”出现在 z 轮的凡例里）也会命中，人工过滤
    n++
    console.log(`${d}/${c}:${ln}  ${l.trim().slice(0, 110)}`)
  })
}
console.log('未覆盖标题行', n)
