// 校验：拉丁格式（按时期/周/日选取）的进堂咏、领主咏出处数字 与 万有真原同日出处数字 是否一致。
// 用法：node --experimental-transform-types --no-warnings scripts/missale/validate-la.mjs [起 止] [--list]
// 出处只比较数字（章节号）。拉丁圣咏用武加大编号，中文用希伯来编号：首个数字允许相差 1。
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadTempore, pick } from './select-la.mjs'
import { seasonDay } from '../../features/missale/calendar.ts'

const here = dirname(fileURLToPath(import.meta.url))
const wy = JSON.parse(readFileSync(join(here, 'out', 'parsed', 'wanyou.json'), 'utf8'))
const db = loadTempore()
const nums = (s, latin) => {
  let t = s.replace(/^\s*(Cf\.|cf\.|参阅|参看)\s*/g, '')
  if (latin) t = t.replace(/\b([123]) (?=[A-Z])/g, '') // 1 Cor 的书序号
  else t = t.replace(/(格|伯|撒|列|编|加|若|宗|得|弟|铎)?(前|后|上|下)(?=\d)/g, '')
  return (t.match(/\d+/g) || []).map(Number)
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i] || (i === 0 && Math.abs(x - b[i]) === 1))
const [from = '2025-01-01', to = '2026-12-31'] = process.argv.slice(2).filter(a => !a.startsWith('--'))
const stat = {}
const bad = []
for (let d = new Date(from + 'T00:00:00Z'); d <= new Date(to + 'T00:00:00Z'); d = new Date(d.getTime() + 86400000)) {
  const date = d.toISOString().slice(0, 10)
  const day = wy[date]
  if (!day) continue
  const s = seasonDay(date)
  const i = pick(db, date, { epiphany: 'sunday', ascension: 'sunday', corpus: 'sunday' }) // 万有真原（中国）：主显、升天、圣体圣血节都在主日
  const f = i == null ? null : db.forms[i]
  const st = (stat[s.season] ||= { n: 0, ok: 0, noform: 0, noref: 0 })
  st.n++
  if (!f) { st.noform++; continue }
  const mass = day.masses[0]
  const zi = mass.items.find(x => x.key === 'introit'), zc = mass.items.find(x => x.key === 'communion')
  const li = f.blocks.find(b => b.key === 'introit'), lc = f.blocks.find(b => b.key === 'communion')
  const tests = [[li, zi], [lc, zc]].filter(([l, z]) => l && z && l.ref && z.ref)
  if (!tests.length) { st.noref++; continue }
  const ok = tests.every(([l, z]) => same(nums(l.ref, true), nums(z.ref, false)))
  if (ok) st.ok++
  else bad.push(`${date} ${day.title} | ${f._title} | LA ${li?.ref} / ${lc?.ref} | ZH ${zi?.ref} / ${zc?.ref}`)
}
for (const [k, v] of Object.entries(stat)) console.log(k.padEnd(14), JSON.stringify(v))
console.log('不一致', bad.length)
if (process.argv.includes('--list')) console.log(bad.slice(0, 60).join('\n'))
