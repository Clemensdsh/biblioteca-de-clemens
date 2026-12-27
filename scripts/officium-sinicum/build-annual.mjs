// 《周年瞻礼经》（1948）站内录文 pages/annual-feasts/index.md → /officium-sinicum/ 的分篇数据。
// 离线脚本：node scripts/officium-sinicum/build-annual.mjs
// 输出 public/data/officium-sinicum/annual/index.json（篇目）与 <n>.json（每篇正文，繁体原文 + 简体转换）。
// 只取“主日經”至最后一个瞻礼（彌撒規程、謝聖體經、九日敬禮等不是按日期的篇目，不取）。

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const OpenCC = await import(pathToFileURL(join(process.cwd(), 'node_modules/opencc-js/dist/esm/full.js')).href)
const t2s = OpenCC.Converter({ from: 't', to: 'cn' })

const SRC = 'pages/annual-feasts/index.md'
const OUT = 'public/data/officium-sinicum/annual'
const FIRST = '主日經'
const LAST = '聖西爾物斯德肋'

const lines = readFileSync(SRC, 'utf8').split(/\r?\n/)

/** inline markdown → runs: [style, text]; style b = **bold** (啓/應 marks), r = *italic* rubric, t = text */
function runsOf(line) {
  const runs = []
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g
  let pos = 0
  for (const m of line.matchAll(re)) {
    if (m.index > pos)
      runs.push(['t', line.slice(pos, m.index)])
    runs.push(m[1] !== undefined ? ['b', m[1]] : ['r', m[2]])
    pos = m.index + m[0].length
  }
  if (pos < line.length)
    runs.push(['t', line.slice(pos)])
  return runs.map(([s, t]) => [s, t.replace(/\s+/g, ' ')]).filter(([, t]) => t.trim())
}

const sections = []
let cur
let inside = false
for (const raw of lines) {
  const line = raw.trim()
  if (line.startsWith('## ')) {
    const title = line.slice(3).replace(/\*\*/g, '').trim()
    if (title === FIRST)
      inside = true
    if (!inside)
      continue
    if (cur?.title === LAST) {
      inside = false
      continue
    }
    cur = { title, items: [] }
    sections.push(cur)
    continue
  }
  if (!inside || !cur || !line || line.startsWith('<!--') || line === '---' || line.startsWith('>'))
    continue
  if (line.startsWith('### ')) {
    cur.items.push({ k: 'h2', runs: [['t', line.slice(4).trim()]] })
    continue
  }
  const runs = runsOf(line)
  if (!runs.length)
    continue
  const kind = runs.every(([s]) => s === 'r') ? 'rubric' : 'p'
  cur.items.push({ k: kind, runs })
}

const last = sections.findIndex(s => s.title === LAST)
const kept = sections.slice(0, last + 1)

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const index = kept.map((s, n) => ({ n, title: s.title, titleHans: t2s(s.title), items: s.items.length }))
kept.forEach((s, n) => {
  const items = s.items.map(it => ({ ...it, hans: it.runs.map(([st, t]) => [st, t2s(t)]) }))
  writeFileSync(join(OUT, `${n}.json`), JSON.stringify({ title: s.title, titleHans: t2s(s.title), items }))
})
writeFileSync(join(OUT, 'index.json'), `${JSON.stringify({ source: '《週年瞻禮經》（上海土山灣，1948）站内录文', sections: index }, null, 1)}\n`)
console.log(`${kept.length} sections → ${OUT}`)
