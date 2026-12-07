// 中文各日 → 拉丁格式：用进堂咏/领主咏出处数字，在当日 massOptions（Tempore + 各庆典的 Sanctis/Commune/post2002）里反选。
// 用法：node --experimental-transform-types --no-warnings scripts/missale/index-zh.mjs 起 止 [--list N]
// 输出 scripts/missale/out/parsed/zh-index.json（不入库）与统计。
//   每个中文弥撒：status = ok（唯一或按优先级取首个）| multi（多个选项吻合，全部记下）| none（无吻合）| noref（中文无出处可比）
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadTempore, pickAll } from './select-la.mjs'
import { massOptions } from './select-mass.mjs'
import { commune } from './select-sanctis.mjs'
import { nums } from './refs.mjs'
import { seasonDay } from '../../features/missale/calendar.ts'

const here = dirname(fileURLToPath(import.meta.url))
const lhRoot = join(here, '..', '..', 'public', 'data', 'liturgia-horarum')
const parsed = n => JSON.parse(readFileSync(join(here, 'out', 'parsed', n), 'utf8'))
const WY = parsed('wanyou.json')
const TW = parsed('taiwan.json')
const tempore = loadTempore()

// ---- 出处比较：只比数字；圣咏首数字允许差 1（拉丁武加大 / 中文希伯来）----
const same = (a, b) => a.length === b.length && a.length > 0 && a.every((x, i) => x === b[i] || (i === 0 && Math.abs(x - b[i]) === 1))

/** 中文弥撒的可比出处：[{key, nums}]（进堂咏、领主咏）；万有真原 ref 在 item.ref，台湾同。 */
function zhRefs(mass) {
  const out = {}
  for (const it of mass.items) if ((it.key === 'introit' || it.key === 'communion') && it.ref && !out[it.key]) out[it.key] = nums(it.ref, false)
  return out
}
function laRefs(form) {
  const out = {}
  for (const b of form.blocks) if ((b.key === 'introit' || b.key === 'communion') && b.ref && !out[b.key]) out[b.key] = nums(b.ref, true)
  return out
}
function matches(zh, form) {
  const la = laRefs(form)
  const keys = ['introit', 'communion'].filter(k => zh[k]?.length && la[k]?.length)
  return keys.length > 0 && keys.every(k => same(la[k], zh[k]))
}

// ---- 日历 ----
const lhCache = {}
function celebrations(date) {
  const y = date.slice(0, 4)
  if (lhCache[y] === undefined) { try { lhCache[y] = JSON.parse(readFileSync(join(lhRoot, 'years', y + '.json'), 'utf8')) } catch { lhCache[y] = null } }
  if (!lhCache[y]) return []
  const e = lhCache[y][date]
  if (!e) return []
  return e.c.map(([, cid]) => { lhCache[cid] ||= JSON.parse(readFileSync(join(lhRoot, 'cels', cid + '.json'), 'utf8')); return lhCache[cid] })
}
const RANK = { solemnity: 0, feast: 1, sunday: 1, memorial: 3, optional_memorial: 4, weekday: 5 }
const REGION = [{ epiphany: 'sunday', ascension: 'sunday', corpus: 'sunday' }, {}]

function candidates(date, opts) {
  const list = []
  const seen = new Set()
  const add = (c) => { const k = `${c.celebration}|${c.kind}|${c.index ?? ''}|${c.label}`; if (!seen.has(k)) { seen.add(k); list.push(c) } }
  const { main, alts } = pickAll(tempore, date, opts)
  ;[main, ...alts].forEach((i, k) => { if (i != null) add({ celebration: 'tempore', rank: 2, source: 'tempore', kind: 'tempore', label: k ? 'alt' : 'main', form: tempore.forms[i], idx: i, id: `tempore:${i}` }) })
  for (const cel of celebrations(date)) {
    if (!(cel.rank in RANK) || cel.rank === 'weekday' || cel.rank === 'sunday') continue
    const r = massOptions(date, cel, opts)
    for (const o of r.options) add({ celebration: cel.title_la, rank: RANK[cel.rank], source: r.source, kind: o.kind, label: o.label, index: o.index, form: o.form, id: o.id, base: o.base })
  }
  // 前夕弥撒：次日庆典的“前夕”格式（主显、升天、五旬节、圣诞、复活前夕、圣若翰洗者、伯多禄保禄、圣母升天…）可在前一晚举行
  if (!opts._vig) {
    const next = new Date(date + 'T00:00:00Z'); next.setUTCDate(next.getUTCDate() + 1)
    const nd = next.toISOString().slice(0, 10)
    for (const c of candidates(nd, { ...opts, _vig: true })) {
      if (c.label === 'Vigilia' || (c.source === 'tempore' && c.label === 'alt')) add({ ...c, celebration: `vigil:${c.celebration}`, rank: 6 })
    }
  }
  return list.sort((a, b) => a.rank - b.rank)
}

function classify(date, mass) {
  const zh = zhRefs(mass)
  if (!zh.introit && !zh.communion) return { status: 'noref' }
  for (const opts of REGION) {
    const hits = candidates(date, opts).filter(c => matches(zh, c.form))
    if (hits.length) {
      const brief = hits.map(h => ({ cel: h.celebration.slice(0, 60), src: h.source, kind: h.kind, label: h.label, id: h.id, base: h.base, ...(h.index != null ? { idx: h.index } : {}), ...(h.idx != null ? { idx: h.idx } : {}) }))
      // 唯一，或首个（优先级最高者）与其余是同一庆典的多个共同篇选项
      const first = brief[0]
      const uniq = brief.every(b => b.cel === first.cel && b.src === first.src && b.kind === first.kind && b.idx === first.idx)
      return { status: brief.length === 1 || uniq ? 'ok' : 'multi', region: opts.epiphany ? 'sunday' : 'general', hits: brief.slice(0, 6), n: brief.length }
    }
  }
  // 反选：中文用的共同篇不在拉丁格式所列的参照里（如圣巴西略用的是牧者/圣师共同篇，而拉丁有专有进堂咏）。
  // 只在当天有圣人庆典（等级 ≤ 任选纪念）时启用，全部共同篇里严格吻合的才算。
  if (candidates(date, REGION[1]).some(c => c.rank >= 3 && c.rank <= 4)) {
    const hits = commune.map((f, i) => [f, i]).filter(([f]) => matches(zh, f))
    if (hits.length) return { status: 'ok', region: 'general', hits: hits.slice(0, 6).map(([, i]) => ({ cel: 'commune-any', src: 'commune', kind: 'commune', label: 'any', idx: i, id: `commune:${i}` })), n: hits.length, anyCommune: true }
  }
  // 弱匹配：只有进堂咏或领主咏之一吻合（两版拉丁/中文的出处字面常有出入，如 Rom 8,11 ↔ 罗 10,11）
  for (const opts of REGION) {
    const hits = candidates(date, opts).filter((c) => {
      const la = laRefs(c.form)
      return ['introit', 'communion'].some(k => zh[k]?.length && la[k]?.length && same(la[k], zh[k]))
    })
    if (hits.length) {
      const brief = hits.map(h => ({ cel: h.celebration.slice(0, 60), src: h.source, kind: h.kind, label: h.label, id: h.id, base: h.base, ...(h.index != null ? { idx: h.index } : {}), ...(h.idx != null ? { idx: h.idx } : {}) }))
      return { status: 'weak', region: opts.epiphany ? 'sunday' : 'general', hits: brief.slice(0, 6), n: brief.length }
    }
  }
  return { status: 'none', zh }
}

if (process.argv[1] && process.argv[1].endsWith('index-zh.mjs')) {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--'))
  const [from = '2025-01-01', to = '2026-12-31'] = args
  const out = {}
  const stat = { wanyou: {}, taiwan: {} }
  const nones = []
  for (let d = new Date(from + 'T00:00:00Z'); d <= new Date(to + 'T00:00:00Z'); d = new Date(d.getTime() + 86400000)) {
    const date = d.toISOString().slice(0, 10)
    const s = seasonDay(date)
    const entry = { season: s.season, week: s.week, weekday: s.weekday, cycle: s.cycle }
    for (const [src, data] of [['wanyou', WY], ['taiwan', TW]]) {
      const day = data[date]
      if (!day) continue
      entry[src] = day.masses.map((m, i) => {
        const r = classify(date, m)
        stat[src][r.status] = (stat[src][r.status] || 0) + 1
        if (r.status === 'none') nones.push(`${src} ${date} ${m.name || m.title || ''} | ${r.zh.introit ?? ''} / ${r.zh.communion ?? ''}`)
        return { i, name: m.name || m.title, ...r, zh: undefined }
      })
    }
    out[date] = entry
  }
  mkdirSync(join(here, 'out', 'parsed'), { recursive: true })
  writeFileSync(join(here, 'out', 'parsed', 'zh-index.json'), JSON.stringify(out))
  console.log(JSON.stringify(stat))
  const n = Number(process.argv[process.argv.indexOf('--list') + 1]) || 0
  if (process.argv.includes('--list')) console.log(nones.slice(0, n || 40).join('\n'))
}
