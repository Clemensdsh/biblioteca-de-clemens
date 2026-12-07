// 礼历庆典（public/data/liturgia-horarum 的 title_la）↔ 弥撒经书 Sanctis/Commune 格式，按拉丁名称匹配。
// 用法：node scripts/missale/match-sanctis.mjs [起年 止年] [--list]
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const lhRoot = join(here, '..', '..', 'public', 'data', 'liturgia-horarum')
const MONTH = { ianuarii: 1, februarii: 2, martii: 3, aprilis: 4, maii: 5, iunii: 6, iulii: 7, augusti: 8, septembris: 9, octobris: 10, novembris: 11, decembris: 12 }

export const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/\b(memoria ad libitum|memoria|festum|sollemnitas|ad libitum)\b/g, ' ')
  .replace(/birgitt/g, 'brigitt').replace(/\bin (the )?/g, '').replace(/\b(ss|s|b|bb|sanctus|sancti|beati)\b\.?/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

export function sanctisIndex() {
  const forms = JSON.parse(readFileSync(join(here, 'out', 'parsed', 'missal-la.json'), 'utf8')).sanctis
  let md = null
  const list = []
  forms.forEach((f, i) => {
    const h = f.heading.map(l => l.trim())
    const di = h.findIndex(l => /^Die \d+ \w+/.test(l))
    if (di >= 0) { const m = /^Die (\d+) (\w+)/.exec(h[di]); md = `${MONTH[m[2]]}-${+m[1]}` }
    const rest = di >= 0 ? h.slice(di + 1) : h.filter(l => /^(S\.|Ss\.|B\.|Bb\.|IN |In |SS\.|S\. )/.test(l) || /^[A-ZÆ .,’]{6,}$/.test(l))
    const name = []
    for (const l of rest) { if (/^(Memoria|Festum|Sollemnitas|De Communi|Missa|In hac|Adhiberi|Ad Missam|Quando)/.test(l)) break; name.push(l) }
    list.push({ i, md, name: name.join(' '), n: norm(name.join(' ')), hasProper: f.blocks.some(b => b.key === 'introit'), page: f.page })
  })
  return { forms, list }
}

if (process.argv[1] && process.argv[1].endsWith('match-sanctis.mjs')) {
  const [y0 = '2021', y1 = '2036'] = process.argv.slice(2).filter(a => !a.startsWith('--'))
  const { list } = sanctisIndex()
  const byMd = {}
  for (const e of list) (byMd[e.md] ||= []).push(e)
  const stat = { total: 0, byDate: 0, byName: 0, none: 0 }
  const miss = new Map()
  const seen = new Set()
  for (let y = +y0; y <= +y1; y++) {
    const yr = JSON.parse(readFileSync(join(lhRoot, 'years', y + '.json'), 'utf8'))
    for (const [date, e] of Object.entries(yr)) {
      for (const [, cid] of e.c) {
        const c = JSON.parse(readFileSync(join(lhRoot, 'cels', cid + '.json'), 'utf8'))
        if (!['solemnity', 'feast', 'memorial', 'optional_memorial'].includes(c.rank)) continue
        const key = cid + date.slice(5)
        if (seen.has(key)) continue
        seen.add(key)
        stat.total++
        const n = norm(c.title_la)
        const md = `${+date.slice(5, 7)}-${+date.slice(8)}`
        const cand = (byMd[md] || []).find(x => x.n && (x.n === n || n.includes(x.n) || x.n.includes(n)))
        if (cand) { stat.byDate++; continue }
        const any = list.find(x => x.n && x.n === n)
        if (any) { stat.byName++; continue }
        stat.none++
        miss.set(`${date.slice(5)} ${c.title_la} [${c.rank}]`, 1)
      }
    }
  }
  console.log(stat, 'Sanctis 格式', list.length, '有名称', list.filter(x => x.n).length)
  if (process.argv.includes('--list')) console.log([...new Set([...miss.keys()].map(k => k.slice(6)))].filter(k => !/Memoria S\. Mariæ in sabbato|\[solemnity\]/.test(k)).join('\n'))
}
