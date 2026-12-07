// 审 rml-spell-manual.json 的 words：键（错词）本身若是 NV/弥撒经书里的合法词（且归一形不同于正词），多半是“反向”或误改；列出供人工核对。
// 用法：node scripts/missale/rml-audit-manual.mjs [--drop]（--drop 只删“较新且可疑”的：与 out/rml-spell-manual.bak0.json 对比新增的）
import fs from 'node:fs'
import path from 'node:path'
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\//, ''))
const key = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ae|oe/g, 'e').replace(/j/g, 'i').replace(/v/g, 'u').replace(/[^a-z]/g, '')
const words = s => (s.match(/[\p{L}]+/gu) || [])
const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
const nv = new Set()
for (const f of fs.readdirSync(path.join(here, 'out/nova'))) for (const w of words(dec(fs.readFileSync(path.join(here, 'out/nova', f), 'utf8').replace(/<[^>]+>/g, ' ')))) nv.add(key(w))
const mf = new Map()
for (const w of words(fs.readFileSync(path.join(here, 'out/parsed/missal-la.json'), 'utf8'))) mf.set(key(w), (mf.get(key(w)) || 0) + 1)
const f = path.join(here, 'rml-spell-manual.json')
const txt = fs.readFileSync(f, 'utf8')
const cur = JSON.parse(txt).words
const bak = path.join(here, 'out/rml-spell-manual.bak0.json')
const old = fs.existsSync(bak) ? JSON.parse(fs.readFileSync(bak, 'utf8')).words : {}
const KEEP = new Set(['lamine'])
const sus = []
const drop = new Set()
for (const [bad, good] of Object.entries(cur)) {
  const kb = key(bad), kg = key(good)
  if (kb === kg || KEEP.has(bad)) continue
  const lb = mf.get(kb) || 0, lg = mf.get(kg) || 0
  if (nv.has(kb) || lb >= 1 || lb > lg) {
    sus.push((bad in old ? '旧 ' : '新 ') + bad + '→' + good + '  (NV:' + nv.has(kb) + ' 弥撒频 ' + lb + ' vs ' + lg + ')')
    if (!(bad in old)) drop.add(bad)
  }
}
console.log('条目', Object.keys(cur).length, '可疑', sus.length, '其中较新的', drop.size)
console.log(sus.join('\n'))
if (process.argv.includes('--drop')) {
  const out = []
  for (const line of txt.split('\n')) {
    const m = /^\s*"((?:[^"\\]|\\.)*)":\s*"((?:[^"\\]|\\.)*)"\s*,?\s*$/.exec(line)
    if (m && drop.has(JSON.parse('"' + m[1] + '"'))) continue
    out.push(line)
  }
  const res = out.join('\n').replace(/,(\s*\n\s*\})/g, '$1')
  JSON.parse(res)
  fs.writeFileSync(f, res)
  console.log('已删', drop.size)
}
