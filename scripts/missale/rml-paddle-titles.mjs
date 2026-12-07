// 审计：Paddle 页里像读经标题（Léctio/Inítium libri…）的行比解析出的读经块多的页（漏标题）。用法：node scripts/missale/rml-paddle-titles.mjs
import fs from 'node:fs'
const B = JSON.parse(fs.readFileSync('out/parsed/rml-blocks-paddle.json', 'utf8'))
const have = new Map()
for (const b of B) if (b.kind === 'reading' || b.kind === 'gospel') have.set(b.vol + ':' + b.page, (have.get(b.vol + ':' + b.page) || 0) + 1)
let n = 0
for (const v of [1, 2, 3, 4]) {
  for (const line of fs.readFileSync(`out/paddle/vol${v}.jsonl`, 'utf8').split('\n').filter(Boolean)) {
    const d = JSON.parse(line)
    const titles = d.rows.filter(r => /^[^A-Za-z]{0,3}(L[eé]ctio|In[ií]tium|ln[ií]tium|Lectio)\s+(libri|Epíst|Epist|Actuum|Apoc|Prophet|sancti|Pauli|primi|secundi)/i.test(r.t.trim()) && !/^[^A-Za-z]{0,3}Lectio\s+(prior|prima|secunda)/i.test(r.t.trim()))
    const k = 'vol' + v + ':' + d.p
    if (titles.length > (have.get(k) || 0)) { n++; if (n <= 60) console.log(k, 'titles', titles.length, 'blocks', have.get(k) || 0, '|', titles.map(t => t.t.slice(0, 60)).join(' || ')) }
  }
}
console.log('页数', n)
