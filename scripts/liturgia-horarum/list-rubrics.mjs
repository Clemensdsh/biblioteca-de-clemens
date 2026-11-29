// List the distinct Latin rubric texts (red / redsmall / rubric elements) in the LH data, with counts.
//   node scripts/liturgia-horarum/list-rubrics.mjs [out.json]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'public/data/liturgia-horarum/zh/rows'
const counts = new Map()
const classes = new Map()
const plain = h => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
for (const dir of ['titles', 'common']) {
  for (const f of readdirSync(join(ROOT, dir))) {
    if (f === 'index.json')
      continue
    const data = JSON.parse(readFileSync(join(ROOT, dir, f), 'utf8'))
    for (const rows of Object.values(data)) {
      for (const [la] of rows) {
        for (const m of la.matchAll(/<(span|p|div|i)\b[^>]*class="([^"]*\b(?:red|redsmall|rubric|warn)\b[^"]*)"[^>]*>([\s\S]*?)<\/\1>/g)) {
          const text = plain(m[3])
          if (!text)
            continue
          const key = `${m[2]}\t${text}`
          counts.set(key, (counts.get(key) ?? 0) + 1)
          classes.set(m[2], (classes.get(m[2]) ?? 0) + 1)
        }
      }
    }
  }
}
console.log('classes', Object.fromEntries(classes))
const list = [...counts].map(([k, n]) => { const [cls, text] = k.split('\t'); return { cls, text, n } }).sort((a, b) => b.n - a.n)
console.log('distinct', list.length)
if (process.argv[2])
  writeFileSync(process.argv[2], JSON.stringify(list, null, 1))
