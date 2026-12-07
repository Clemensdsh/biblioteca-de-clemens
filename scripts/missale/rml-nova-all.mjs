// 下载新拉丁通行本（梵蒂冈官网）全部圣经书卷页面到 out/nova/（校对 1977 年读经 OCR 用的参照，不作正文）。node scripts/missale/rml-nova-all.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const dir = path.join(here, 'out', 'nova')
fs.mkdirSync(dir, { recursive: true })
const BASE = 'https://www.vatican.va/archive/bible/nova_vulgata/documents/'
const names = new Set()
for (const idx of ['novum-testamentum', 'vetus-testamentum']) {
  const t = await (await fetch(`${BASE}nova-vulgata_${idx}_lt.html`)).text()
  for (const m of t.matchAll(/nova-vulgata_((?:nt|vt)_[a-z0-9-]+)_lt\.html/g)) names.add(m[1])
}
console.log('书卷页', names.size)
for (const n of names) {
  const f = path.join(dir, n + '.html')
  if (fs.existsSync(f)) continue
  const r = await fetch(`${BASE}nova-vulgata_${n}_lt.html`)
  if (!r.ok) { console.log('失败', n, r.status); continue }
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()))
  process.stdout.write(n + ' ')
}
console.log('\n完成')
