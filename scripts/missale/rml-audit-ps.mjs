// 查圣咏/欢呼块里混入的别段文字（标题、提要、祷词、日期）。node scripts/missale/rml-audit-ps.mjs [--list 40]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const R = path.join(here, '../../public/data/missale/proper/readings/')
const BAD = /(Anno (?:primo|secundo)|Lectio (?:prior|prima|primae|secunda)|\*[A-Z][^*]{20,}\*|Per (?:Christum|D[oó]minum)|Collecta|Super oblata|Post communionem|Ant\. ad|Die [a-z]+ (?:ianuarii|februarii)|Evangelium|Verbum D[oó]mini|Léctio|Lectio)/
let n = 0
const rows = []
for (const f of ['ps.json', 'al.json']) {
  const o = JSON.parse(fs.readFileSync(path.join(R, f), 'utf8'))
  for (const [k, v] of Object.entries(o)) {
    const la = v.la
    if (!la) continue
    const L = [...(la.refrain ? [la.refrain] : []), ...((la.stanzas ?? []).map(s => s.lines.join(' / '))), ...(la.verse ?? []), ...(la.lines ?? [])]
    const bad = L.find(x => BAD.test(x))
    if (bad) { n++; rows.push(`${k.padEnd(28)} ${la.vol}/${la.chunk} ｜${bad.slice(0, 110)}`) }
  }
}
console.log('混入别段文字的圣咏/欢呼', n)
const ln = Number(process.argv[process.argv.indexOf('--list') + 1]) || 0
if (ln) console.log(rows.slice(0, ln).join('\n'))
