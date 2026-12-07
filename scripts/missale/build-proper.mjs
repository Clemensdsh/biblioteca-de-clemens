// 每日专有经文数据（普世礼历，无地方历法）：拉丁（2002 年第三版）＋ 两家中文（台湾主教团、万有真原）并列。
// 用法：node --experimental-transform-types --no-warnings scripts/missale/build-proper.mjs [起年 止年]
//   前提：out/parsed/{missal-la,wanyou,taiwan,zh-index}.json 已生成（见 progress.md）。
// 输出 public/data/missale/proper/：
//   days/<年>.json   日期 → 当日各庆典及其格式选项（id、base、label）；tempore = 当日时期格式
//   forms/<组>.json  格式 id → { la: 各节拉丁, zh: { taiwan: 各节, wanyou: 各节 } }
//   report.json      统计
// 格式 id：tempore:<下标>、sanctis:<下标>、commune:<下标>、post2002:<MM-DD>（下标指 missal-la.json 对应部分的格式序号）。
// 圣人纪念日常见“圣人专有集祷经 + 共同篇其余各节”：选项里 id = 共同篇、base = 圣人格式；某一节取 base 有的块，否则取 id 的。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadTempore, pickAll } from './select-la.mjs'
import { massOptions } from './select-mass.mjs'
import { commune } from './select-sanctis.mjs'
import { sanctisIndex } from './match-sanctis.mjs'
import { CONCL } from './parse-missal-la.mjs'
import { seasonDay } from '../../features/missale/calendar.ts'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const parsed = n => JSON.parse(readFileSync(join(here, 'out', 'parsed', n), 'utf8'))
const lhRoot = join(root, 'public', 'data', 'liturgia-horarum')
const outRoot = join(root, 'public', 'data', 'missale', 'proper')
const [y0 = 2021, y1 = 2036] = process.argv.slice(2).map(Number)

const tempore = loadTempore()
const sanctis = sanctisIndex()
const post = JSON.parse(readFileSync(join(root, 'resources', 'missale', 'post2002.json'), 'utf8'))
const SECTIONS = ['introit', 'collect', 'offertory', 'communion', 'postcommunion']
const WY = parsed('wanyou.json')
const TW = parsed('taiwan.json')
const ZI = parsed('zh-index.json')

// ---- 格式 id → 拉丁块 ----
function formOf(id) {
  const [kind, k] = id.split(':')
  if (kind === 'tempore') return tempore.forms[+k]
  if (kind === 'sanctis') return sanctis.forms[+k]
  if (kind === 'commune') return commune[+k]
  if (kind === 'post2002') {
    const it = post.items.find(x => x.md === k)
    return it && { blocks: post2002Blocks(it), _it: it }
  }
}
const post2002Blocks = it => [{ key: 'collect', ref: '', lines: it.collect.la.split('\n'), concl: it.collect.concl }, ...(it.blocks ?? [])]
const expand = c => (c ? CONCL[c.trim()] ?? CONCL[c.trim().replace(/\.?$/, '.')] : undefined)
function latinOf(form) {
  const la = {}
  for (const b of form.blocks) {
    if (b.key === 'preface') { la.preface = { ref: b.lines[0] || '' }; continue }
    if ((!SECTIONS.includes(b.key) && b.key !== 'over-people') || la[b.key]) continue // over-people（Oratio super populum）只有拉丁：两家中文没有单列
    let lines = b.lines
    if (b.key === 'over-people') { // 去掉印在祷词前的礼规（“Ad dimissionem sacerdos… dicit hanc orationem:”“ad libitum adhibenda”）
      const k = lines.findIndex(l => /orationem:\s*$/.test(l))
      if (k >= 0) lines = lines.slice(k + 1)
      lines = lines.filter(l => !/^ad libitum adhibenda$/i.test(l.trim()))
    }
    const e = { ref: b.ref || undefined, lines, concl: b.concl || undefined }
    const full = expand(b.concl); if (full) e.conclFull = full
    if (b.alts?.length) e.alts = b.alts.map(a => ({ ref: a.ref || undefined, lines: a.lines, concl: a.concl || undefined, conclFull: expand(a.concl) }))
    la[b.key] = e
  }
  return la
}
const hasBlock = (form, key) => form?.blocks.some(b => b.key === key)

// ---- 中文入库：每个（格式 id, 节）收集各日文本，取出现最多者 ----
const zhVotes = { taiwan: new Map(), wanyou: new Map() } // `${id}|${section}` → Map(json → {n, sample})
const stat = { masses: { taiwan: {}, wanyou: {} }, assigned: { taiwan: 0, wanyou: 0 }, conflicts: { taiwan: 0, wanyou: 0 } }
function itemText(mass, key) {
  const it = mass.items.find(x => x.key === key)
  if (!it) return null
  const lines = it.lines.map(l => (l.r ? { r: l.r, t: l.t } : l.t)).filter(Boolean)
  if (!lines.length && !it.ref) return null
  return { ref: it.ref || undefined, lines }
}
function ingest(src, data, date, massIdx, r) {
  const s = (stat.masses[src][r.status] ||= 0, stat.masses[src][r.status]++, r.status)
  if (r.status !== 'ok' || r.hits.length !== 1) { if (r.status === 'ok') (stat.masses[src].ambiguous = (stat.masses[src].ambiguous || 0) + 1); return }
  const h = r.hits[0]
  const mass = data[date]?.masses[massIdx]
  if (!mass || !h.id) return
  const H = formOf(h.id), B = h.base ? formOf(h.base) : null
  for (const sec of SECTIONS) {
    const srcId = hasBlock(B, sec) ? h.base : hasBlock(H, sec) ? h.id : null
    if (!srcId) continue
    const t = itemText(mass, sec)
    if (!t) continue
    const key = `${srcId}|${sec}`
    const m = (zhVotes[src].get(key) || zhVotes[src].set(key, new Map()).get(key))
    const j = JSON.stringify(t)
    const v = m.get(j) || { n: 0, t, first: date }
    v.n++; m.set(j, v)
    stat.assigned[src]++
  }
}
for (const [date, e] of Object.entries(ZI)) {
  for (const src of ['wanyou', 'taiwan']) for (const r of e[src] || []) ingest(src, src === 'wanyou' ? WY : TW, date, r.i, r)
}
const zhFor = (id, sec) => {
  const out = {}
  for (const src of ['taiwan', 'wanyou']) {
    const m = zhVotes[src].get(`${id}|${sec}`)
    if (!m) continue
    const all = [...m.values()].sort((a, b) => b.n - a.n)
    if (all.length > 1) stat.conflicts[src]++
    out[src] = { ...all[0].t, n: all[0].n, ...(all.length > 1 ? { variants: all.length } : {}) }
  }
  return out
}

// ---- 日历：每日的庆典与格式选项（普世礼历）----
const used = new Set()
const years = {}
const sources = {}
for (let y = y0; y <= y1; y++) {
  const lh = JSON.parse(readFileSync(join(lhRoot, 'years', y + '.json'), 'utf8'))
  const cels = {}
  const out = {}
  for (const [date, e] of Object.entries(lh)) {
    const s = seasonDay(date)
    const { main, alts } = pickAll(tempore, date, {})
    const day = { s: [s.season, s.week, s.weekday, s.cycle], t: [main, ...alts].filter(x => x != null).map(i => `tempore:${i}`), d: e.d, c: [] }
    for (const id of day.t) used.add(id)
    for (const [, cid] of e.c) {
      const c = (cels[cid] ||= JSON.parse(readFileSync(join(lhRoot, 'cels', cid + '.json'), 'utf8')))
      if (c.rank === 'weekday' || c.rank === 'sunday') continue // 当日时期格式已在 t 里
      const r = massOptions(date, c, {})
      sources[r.source] = (sources[r.source] || 0) + 1
      const opts = r.options.filter(o => o.id).map((o) => { used.add(o.id); if (o.base) used.add(o.base); return { i: o.id, ...(o.base ? { b: o.base } : {}), l: o.label, ...(o.common ? { c: o.common } : {}) } })
      day.c.push({ t: c.title_la, k: c.rank, s: r.source, o: opts, ...(r.pending ? { pending: r.pending.title_la } : {}) })
    }
    out[date] = day
  }
  years[y] = out
}

// ---- 共同篇的名称（标题行分类）----
const communeName = {}
{
  let fam = '', l1 = '', l2 = '', l3 = ''
  const seen = {}
  commune.forEach((f, i) => {
    for (const raw of f.heading) {
      const l = raw.trim(); let m
      if ((m = /^COMMUNE (.+)$/.exec(l))) { fam = m[1]; l1 = l2 = l3 = '' }
      else if (/^ET SANCTARUM$/.test(l)) fam += ' ET SANCTARUM'
      else if (/^[IVX]+\. [A-Z]/.test(l) && !/Grátias|Dóminus|Dóminum|Sursum|Dignum/.test(l)) { l1 = l; l2 = l3 = '' }
      else if (/^[A-D]\. [A-Z]/.test(l)) { l2 = l; l3 = '' }
      else if (/^(Pro [a-zæ ]+|In [a-zæ ]+):$/.test(l)) l3 = l
    }
    const name = i >= 2 && i <= 12 ? 'BEATÆ MARIÆ VIRGINIS' + (l1 && i >= 10 ? ' | ' + l1 : '') : [fam, l1, l2, l3].filter(Boolean).join(' | ')
    seen[name] = (seen[name] || 0) + 1
    communeName[`commune:${i}`] = { name, n: seen[name] }
  })
}

// ---- 格式文件 ----
const groups = {}
const sanctisMd = {}
sanctis.list.forEach(e => { sanctisMd[`sanctis:${e.i}`] = e.md })
for (const id of [...used].sort()) {
  const f = formOf(id)
  if (!f) continue
  const [kind] = id.split(':')
  const group = kind === 'sanctis' ? `sanctis-${String(sanctisMd[id]?.split('-')[0] ?? 0).padStart(2, '0')}` : kind
  const entry = { la: latinOf(f), zh: {} }
  if (f._it) entry.note = { source: f._it.source, common: f._it.common, rank: f._it.rank, title: f._it.title_la, own: f.blocks.map(b => b.key) }
  if (kind === 'sanctis' || kind === 'tempore') entry.title = f._title || undefined
  if (kind === 'commune') entry.name = communeName[id]
  for (const sec of SECTIONS) {
    const z = zhFor(id, sec)
    for (const [src, t] of Object.entries(z)) (entry.zh[src] ||= {})[sec] = t
  }
  ;(groups[group] ||= {})[id] = entry
}

mkdirSync(join(outRoot, 'days'), { recursive: true })
mkdirSync(join(outRoot, 'forms'), { recursive: true })
for (const [y, d] of Object.entries(years)) writeFileSync(join(outRoot, 'days', `${y}.json`), JSON.stringify(d))
const sizes = {}
for (const [g, f] of Object.entries(groups)) { const s = JSON.stringify(f); writeFileSync(join(outRoot, 'forms', `${g}.json`), s); sizes[g] = [Object.keys(f).length, s.length] }
const zhCov = { taiwan: 0, wanyou: 0, any: 0, sections: 0 }
for (const g of Object.values(groups)) for (const e of Object.values(g)) for (const sec of Object.keys(e.la)) {
  if (!SECTIONS.includes(sec)) continue
  zhCov.sections++
  if (e.zh.taiwan?.[sec]) zhCov.taiwan++
  if (e.zh.wanyou?.[sec]) zhCov.wanyou++
  if (e.zh.taiwan?.[sec] || e.zh.wanyou?.[sec]) zhCov.any++
}
const groupOf = {}
for (const [g, f] of Object.entries(groups)) for (const id of Object.keys(f)) groupOf[id] = g
writeFileSync(join(outRoot, 'index.json'), JSON.stringify(groupOf))
const report = { years: [y0, y1], forms: used.size, sources, sizes, zhCoverage: zhCov, ingest: stat }
writeFileSync(join(outRoot, 'report.json'), JSON.stringify(report, null, 1))
console.log(JSON.stringify(report, null, 1))
