// Paddle 块的词级修补：out/parsed/rml-blocks-paddle.json → out/parsed/rml-blocks-fixed.json（build-readings 读的那份；Marker 时代的旧文件已备份为 rml-blocks-fixed.marker.json）。
// 每块的 fixes 记 [原词, 新词, 规则]（词表外词的改动全部可追溯）。用法：node scripts/missale/rml-paddle-fix.mjs [--unknown]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fixLine, known, norm, setBigram, bigramKey } from './rml-wordfix.mjs'
const here = path.dirname(fileURLToPath(import.meta.url))
const P = path.join(here, 'out', 'parsed')
const blocks = JSON.parse(fs.readFileSync(path.join(P, 'rml-blocks-paddle.json'), 'utf8'))
const old = path.join(P, 'rml-blocks-fixed.json'), bak = path.join(P, 'rml-blocks-fixed.marker.json')
if (fs.existsSync(old) && !fs.existsSync(bak)) fs.copyFileSync(old, bak)
// 语料里相邻词对的频次：拆粘连词时用来判断“这两个词本来就常相邻”（只统计行内、两词都是纯字母词）
const bg = new Map()
for (const b of blocks) for (const t of [...(b.paras ?? []), ...(b.lines ?? []), ...(b.stanzas ?? []).flatMap(x => x.lines)]) { const ws = t.match(/[\p{L}]+/gu) || []; for (let i = 0; i + 1 < ws.length; i++) { const k = bigramKey(ws[i], ws[i + 1]); bg.set(k, (bg.get(k) || 0) + 1) } }
setBigram(bg)
const unknown = new Map()
let nfix = 0
for (const b of blocks) {
  const log = []
  const f = t => { const o = fixLine(t, log); for (const w of o.match(/[\p{L}]+/gu) || []) if (!known(w) && w.length > 2) unknown.set(w, (unknown.get(w) || 0) + 1); return o }
  if (b.paras) b.paras = b.paras.map(f)
  if (b.lines) b.lines = b.lines.map(f)
  if (b.stanzas) b.stanzas = b.stanzas.map(s => ({ ...s, lines: s.lines.map(f) }))
  if (b.refrain) b.refrain = f(b.refrain)
  if (b.verse) b.verse = b.verse.map(f)
  if (b.incipit) b.incipit = f(b.incipit)
  if (log.length) { b.fixes = log; nfix += log.length }
}
fs.writeFileSync(old, JSON.stringify(blocks))
const toks = blocks.reduce((n, b) => n + (b.paras ?? b.lines ?? []).join(' ').split(/\s+/).length, 0)
console.log(`块 ${blocks.length}，改正 ${nfix} 处；词表外词种 ${unknown.size}（词次 ${[...unknown.values()].reduce((a, b) => a + b, 0)} / 约 ${toks} 词）`)
if (process.argv.includes('--unknown')) console.log([...unknown.entries()].sort((a, b) => b[1] - a[1]).slice(0, 150).map(([w, n]) => `${w}×${n}`).join('  '))
