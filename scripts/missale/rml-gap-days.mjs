import fs from 'node:fs'
const R = new URL('../../public/data/missale/proper/readings/', import.meta.url)
const P = new URL('../../public/data/missale/proper/days/', import.meta.url)
const gaps = new Map()
for (const f of fs.readdirSync(R)) {
  if (!f.endsWith('.json') || /^(index|report|ps|al)\.json$/.test(f)) continue
  const o = JSON.parse(fs.readFileSync(new URL(f, R), 'utf8'))
  for (const [k, v] of Object.entries(o)) if (k.includes('|') && !k.startsWith('cant:') && v.zh && !v.la) gaps.set(k, [])
}
for (let y = 2021; y <= 2036; y++) {
  const d = JSON.parse(fs.readFileSync(new URL(`days/${y}.json`, R), 'utf8'))
  const p = JSON.parse(fs.readFileSync(new URL(`${y}.json`, P), 'utf8'))
  for (const [date, v] of Object.entries(d)) for (const [src, masses] of Object.entries(v)) for (const m of masses) for (const s of m.s) if (gaps.has(s.key)) {
    const arr = gaps.get(s.key); if (arr.length < 3 && !arr.some(a => a.startsWith(date))) arr.push(`${date} ${src} ${JSON.stringify(p[date]?.s ?? '')} ${(p[date]?.t ?? []).join(',')}`)
  }
}
for (const [k, a] of gaps) console.log(k.padEnd(26), a.join(' || '))
