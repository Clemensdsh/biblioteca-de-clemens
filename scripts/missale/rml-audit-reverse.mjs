// 反向审：拉丁（1977）里解析出的读经/福音，哪些出处（书卷|章节）没有被任何中文键用到？——中文数据没有这一篇，或没配上。
// 用法：node scripts/missale/rml-audit-reverse.mjs [--list]
import fs from 'node:fs'
const R = new URL('../../public/data/missale/proper/readings/', import.meta.url)
const blocks = JSON.parse(fs.readFileSync(new URL('./out/parsed/rml-blocks-fixed.json', import.meta.url), 'utf8')).filter(b => (b.kind === 'reading' || b.kind === 'gospel') && b.book && b.ref)
const nums = s => (s.replace(/[Oo]/g, '0').replace(/[abc](?![a-z])/gi, '').match(/\d+/g) || []).join('.')
const used = new Set()
for (const f of fs.readdirSync(R)) {
  if (!f.endsWith('.json') || /^(index|report|ps|al)\.json$/.test(f)) continue
  const o = JSON.parse(fs.readFileSync(new URL(f, R), 'utf8'))
  for (const v of Object.values(o)) if (v.la?.ref && v.la.head !== undefined && !v.la.source) used.add(`${v.la.vol}/${v.la.chunk}/${v.la.ref}`)
}
const seen = new Map()
for (const b of blocks) {
  const key = `${b.book}|${nums(b.ref)}`
  if (used.has(`${b.vol}/${b.chunk}/${b.ref}`)) continue
  // 同一出处有任一块被用到就不算
  seen.set(key, [...(seen.get(key) ?? []), `${b.vol}/${b.chunk}`])
}
const usedKeys = new Set()
for (const b of blocks) if (used.has(`${b.vol}/${b.chunk}/${b.ref}`)) usedKeys.add(`${b.book}|${nums(b.ref)}`)
const out = [...seen.entries()].filter(([k]) => !usedKeys.has(k)).sort()
console.log('拉丁读经/福音不同出处', new Set(blocks.map(b => `${b.book}|${nums(b.ref)}`)).size, '；未被中文用到', out.length)
if (process.argv.includes('--list')) for (const [k, v] of out) console.log(k.padEnd(28), v.slice(0, 3).join(' '))
