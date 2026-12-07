// 读经出处索引：中文语料每个读经/福音条目的（书卷, 章节数字）↔ 拉丁读经块（parse-rml.mjs 的 rml-blocks.json）。
// 用法：node scripts/missale/index-readings.mjs [起 止] [--list N]
//   无参数：统计全部；给日期范围：只统计这些日子的中文条目（用于检查已 OCR 的季节）。
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { nums, zhReading } from './refs.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const parsed = n => JSON.parse(readFileSync(join(here, 'out', 'parsed', n), 'utf8'))
const blocks = parsed('rml-blocks.json')
const WY = parsed('wanyou.json')
const TW = parsed('taiwan.json')

const strictKey = (book, ns) => `${book}|${ns.join(',')}`
const looseKey = (book, ns) => `${book}|${ns.slice(0, 2).join(',')}`
const latin = { strict: new Map(), loose: new Map() }
for (const b of blocks) {
  if (!b.book || !b.ref) continue
  const ns = nums(b.ref, true)
  if (ns.length < 2) continue
  ;(latin.strict.get(strictKey(b.book, ns)) || latin.strict.set(strictKey(b.book, ns), []).get(strictKey(b.book, ns))).push(b)
  ;(latin.loose.get(looseKey(b.book, ns)) || latin.loose.set(looseKey(b.book, ns), []).get(looseKey(b.book, ns))).push(b)
}

const [from = '0000', to = '9999'] = process.argv.slice(2).filter(a => !a.startsWith('--'))
const seen = new Map() // 中文条目的 strict 键 → { n, sample, header }
for (const [src, data] of [['wanyou', WY], ['taiwan', TW]]) {
  for (const [date, d] of Object.entries(data)) {
    if (date < from || date > to) continue
    for (const m of d.masses) for (const it of m.items) {
      if (it.key !== 'reading' && it.key !== 'gospel') continue
      const h = it.lines?.[0]?.t || ''
      const r = zhReading(h, it.key === 'gospel')
      if (!r.ok) continue
      const k = strictKey(r.book, r.nums)
      const e = seen.get(k) || seen.set(k, { n: 0, header: h, date, src, book: r.book, nums: r.nums }).get(k)
      e.n++
    }
  }
}
let strict = 0, loose = 0, miss = 0
const missing = []
for (const [k, e] of seen) {
  if (latin.strict.has(k)) strict++
  else if (latin.loose.has(looseKey(e.book, e.nums))) loose++
  else { miss++; missing.push(e) }
}
console.log({ 拉丁块: blocks.length, 中文不同出处: seen.size, 严格吻合: strict, 仅章首节吻合: loose, 未找到: miss })
// ---- 答唱咏（按“圣咏号 ±1 + 首节”）与福音前欢呼（按出处数字，圣咏号 ±1）----
const psl = new Set(), alle = new Set()
for (const b of blocks) {
  if (b.kind === 'psalm') { const n = nums(b.ref, true); if (n.length >= 2) psl.add(`${n[0]}|${n[1]}`) }
  if ((b.kind === 'alleluia' || b.kind === 'versus') && b.ref) { const n = nums(b.ref, true); if (n.length >= 2) alle.add(n.join(',')) }
}
const zhP = new Map(), zhA = new Map()
for (const [src, data] of [['wanyou', WY], ['taiwan', TW]]) {
  for (const [date, d] of Object.entries(data)) {
    if (date < from || date > to) continue
    for (const m of d.masses) for (const it of m.items) {
      if (!it.ref) continue
      const n = nums(it.ref, false)
      if (n.length < 2) continue
      if (it.key === 'psalm') zhP.set(`${n[0]}|${n[1]}`, (zhP.get(`${n[0]}|${n[1]}`) || 0) + 1)
      if (it.key === 'alleluia') zhA.set(n.join(','), (zhA.get(n.join(',')) || 0) + 1)
    }
  }
}
const hasP = k => { const [p, v] = k.split('|').map(Number); return [p, p - 1, p + 1].some(x => psl.has(`${x}|${v}`)) }
const hasA = k => { const n = k.split(',').map(Number); return [n[0], n[0] - 1, n[0] + 1].some(x => alle.has([x, ...n.slice(1)].join(','))) }
console.log({ 答唱咏_中文不同出处: zhP.size, 找到: [...zhP.keys()].filter(hasP).length, 福音前欢呼_中文不同出处: zhA.size, 欢呼找到: [...zhA.keys()].filter(hasA).length })
if (process.argv.includes('--list')) {
  const n = Number(process.argv[process.argv.indexOf('--list') + 1]) || 30
  console.log(missing.sort((a, b) => b.n - a.n).slice(0, n).map(e => `${e.n}\t${e.book} ${e.nums.join(',')}\t${e.date}\t${e.header.slice(0, 40)}`).join('\n'))
}
