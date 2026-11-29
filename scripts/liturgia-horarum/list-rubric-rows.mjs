// How the rubric elements sit in the Latin rows: alone in a row, or mixed with other text; and what Chinese those rows have.
//   node scripts/liturgia-horarum/list-rubric-rows.mjs [out.json]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'public/data/liturgia-horarum/zh'
const plain = h => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
const RUB = /<(span|p|div)\b[^>]*class="[^"]*\b(?:redsmall|rubric|rubric-always-display)\b[^"]*"[^>]*>[\s\S]*?<\/\1>/g
const stats = new Map()
for (const dir of ['titles', 'common']) {
  for (const f of readdirSync(join(ROOT, 'rows', dir))) {
    if (f === 'index.json')
      continue
    const rows = JSON.parse(readFileSync(join(ROOT, 'rows', dir, f), 'utf8'))
    const zhs = ['wanyou', 'hkdlc'].map((v) => { try { const z = JSON.parse(readFileSync(join(ROOT, v, dir, f), 'utf8')); return z.blocks ?? z } catch { return {} } })
    for (const [id, list] of Object.entries(rows)) {
      list.forEach(([la, key], i) => {
        const found = [...la.matchAll(RUB)]
        if (!found.length)
          return
        const rest = plain(la.replace(RUB, ''))
        const hasZh = zhs.map(z => !!z[id]?.[i])
        const k = `${rest ? 'MIXED' : 'ALONE'}\t${found.map(m => plain(m[0])).join(' || ')}`
        const s = stats.get(k) ?? { n: 0, zh: 0, rest: new Set(), key: new Set() }
        s.n++
        if (hasZh.some(Boolean)) s.zh++
        if (rest) s.rest.add(rest.slice(0, 60))
        s.key.add(String(key).slice(0, 25))
        stats.set(k, s)
      })
    }
  }
}
const out = [...stats].map(([k, s]) => { const [kind, text] = k.split('\t'); return { kind, text, n: s.n, withZh: s.zh, rest: [...s.rest].slice(0, 3), keys: [...s.key].slice(0, 3) } }).sort((a, b) => b.n - a.n)
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 1))
for (const o of out)
  console.log(`${o.kind}\tn=${o.n}\tzh=${o.withZh}\t${o.text.slice(0, 90)}\t${o.keys.join(',')}${o.rest.length ? '\tREST:' + o.rest.join('|') : ''}`)
