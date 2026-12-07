// 继抒咏数据：拉丁（rml-sequences.json，1977 年读经集）+ 中文（万有真原、台湾主教团当日页面里的 sequence 条目）
// → public/data/missale/proper/sequences.json
//   { seqs: { <id>: { la: {name, rubric, source, lines, short?}, zh: { wanyou?: {lines, note?, summary?, days}, taiwan?: {...} } } } }
// 日期不存：页面按礼仪日选（features/missale/sequentia.ts），两家各用自己的中国地方历日期会漂移（如圣体圣血庆日）。
// 用法：node scripts/missale/build-sequences.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const LA = JSON.parse(fs.readFileSync(path.join(here, 'rml-sequences.json'), 'utf8'))
const OUT = path.join(here, '../../public/data/missale/proper/sequences.json')
const lineText = l => (typeof l === 'string' ? l : l.t)
// 用首句辨认是哪一篇
const IDS = [
  ['victimae', /逾越节的羔羊|逾越節的羔羊/],
  ['veni', /天主圣神，求你降临|天主聖神，求祢降臨|圣神，求你降临|聖神，求祢降臨/],
  ['lauda', /熙雍|熙雍/],
  ['stabat', /圣子高悬十字架|聖子高懸十字架/],
]
const idOf = (lines) => {
  const t = lines.map(lineText).join('')
  return IDS.find(([, re]) => re.test(t.slice(0, 80)))?.[0]
}
const seqs = {}
for (const [id, la] of Object.entries(LA)) if (!id.startsWith('_')) seqs[id] = { la, zh: {} }
const stats = {}
for (const version of ['wanyou', 'taiwan']) {
  const data = JSON.parse(fs.readFileSync(path.join(here, 'out/parsed', `${version}.json`), 'utf8'))
  const variants = new Map() // id → Map(json → {n, days, item})
  for (const [date, day] of Object.entries(data)) {
    for (const m of day.masses || []) for (const it of m.items || []) {
      if (it.key !== 'sequence' || !it.lines?.length) continue
      const id = idOf(it.lines)
      if (!id) { stats[`${version}:未识别`] = (stats[`${version}:未识别`] || 0) + 1; continue }
      const sig = JSON.stringify(it.lines)
      const v = variants.get(id) ?? new Map()
      const e = v.get(sig) ?? { n: 0, days: [], item: it }
      e.n++; if (e.days.length < 3) e.days.push(date)
      v.set(sig, e); variants.set(id, v)
    }
  }
  for (const [id, v] of variants) {
    const best = [...v.values()].sort((a, b) => b.n - a.n)[0]
    let lines = best.item.lines
    let note
    // 开头的括注（可省略、从第 21 节念起）是说明，不是诗节
    if (lines.length && /^[（(]/.test(lineText(lines[0]))) { note = lineText(lines[0]).replace(/^[（(]|[）)]$/g, ''); lines = lines.slice(1) }
    // 台湾版常把整篇拼成一行（“一、…。二、…”“領：…眾：…”）：按节号/领众标记拆回一节一行；开头残留的“念起。）”是上一行括注被截断的尾巴
    if (!lines.some(l => typeof l !== 'string' && l.r)) {
      const joined = lines.map(lineText).join('').replace(/^念起。）/, '')
      const parts = joined.split(/(?<=[。！？”」』）…])(?=(?:[一二三四五六七八九十]+|\d{1,2})、|[領眾][：:])/u).filter(Boolean)
      if (parts.length > 1 || lines.length === 1) lines = parts
    }
    seqs[id].zh[version] = { lines, ...(note ? { note } : {}), ...(best.item.summary ? { summary: best.item.summary } : {}), variants: v.size }
    stats[`${version}:${id}`] = `${lines.length} 节（拉丁 ${seqs[id].la.lines.length}），${v.size} 种写法，最多 ${best.n} 天`
  }
}
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify({ schemaVersion: 'missale.sequences.v1', seqs }))
console.log(Object.entries(stats).map(([k, v]) => `${k}: ${v}`).join('\n'))
