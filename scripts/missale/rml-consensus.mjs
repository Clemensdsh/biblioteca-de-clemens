// 同一篇读经在 1977 年读经集里常出现多次（不同卷/不同 OCR 轮次），文字应相同；逐词比对，差异几乎都是 OCR 错字。
// 本脚本：按“拉丁出处键”把同一篇的多个块逐词对齐（LCS），统计“词不在词表 ↔ 对方是词表词”的替换对，
// 输出候选（错词→正词，次数，例句）到 out/parsed/rml-consensus.json；--apply 把【错词不在词表、正词在词表、各处一致】的写进 rml-spell-manual.json 的 words。
// 用法：node scripts/missale/rml-consensus.mjs [--apply] [--top 80]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const P = path.join(here, 'out', 'parsed')
const blocks = JSON.parse(fs.readFileSync(path.join(P, 'rml-blocks-fixed.json'), 'utf8')).filter(b => (b.kind === 'reading' || b.kind === 'gospel') && b.book && b.ref && b.paras?.length)
const nums = s => (s.replace(/[Oo]/g, '0').replace(/[abc](?![a-z])/gi, '').match(/\d+/g) || []).join('.')
// 词表：2002 弥撒经书全文词（多次出现） + 读经集里出现≥4 次的词
const norm = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const freq = new Map()
const add = t => { for (const w of t.match(/[\p{L}]+/gu) || []) { const k = norm(w); freq.set(k, (freq.get(k) || 0) + 1) } }
add(fs.readFileSync(path.join(P, 'missal-la.json'), 'utf8'))
const freqMissal = new Map(freq) // 只含 2002 弥撒经书：读经 OCR 里高频的错词（Hlium×285）不能算“真词”，否则会把 filium 改成 Hlium
for (const b of blocks) add(b.paras.join(' '))
// NV 缓存页（out/nova/*.html）里的词也算“真词”：1977 版与 NV 个别写法不同（Circuíbat/Circumibat），不能当错字
const nv = new Set()
const nvDir = path.join(here, 'out', 'nova')
if (fs.existsSync(nvDir)) for (const f of fs.readdirSync(nvDir)) { const h = fs.readFileSync(path.join(nvDir, f), 'utf8'); for (const w of h.replace(/<[^>]+>/g, ' ').match(/[A-Za-zæœÆŒ]+/g) || []) nv.add(norm(w).replace(/ae/g, 'æ').replace(/oe/g, 'œ')) }
const nvHas = w => nv.has(norm(w)) || nv.has(norm(w).replace(/æ/g, 'ae')) || nv.has(norm(w).replace(/ae/g, 'æ').replace(/oe/g, 'œ'))
const isWord = w => (freqMissal.get(norm(w)) || 0) >= 2 || nvHas(w)
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length] }
const groups = new Map()
for (const b of blocks) { const k = `${b.book}|${nums(b.ref)}`; (groups.get(k) ?? groups.set(k, []).get(k)).push(b) }
const tok = b => b.paras.join(' ¶ ').split(/\s+/).filter(Boolean)
const core = t => norm(t.replace(/[^\p{L}]/gu, ''))
function lcsAlign(a, b) {
  const n = a.length, m = b.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = core(a[i]) === core(b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const out = []
  let i = 0, j = 0
  while (i < n && j < m) {
    if (core(a[i]) === core(b[j])) { out.push(['=', i, j]); i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(['a', i, -1]); i++ } else { out.push(['b', -1, j]); j++ }
  }
  return out
}
const pairs = new Map()
for (const [k, bs] of groups) {
  if (bs.length < 2) continue
  const base = bs[0]
  const A = tok(base)
  for (const other of bs.slice(1)) {
    const B = tok(other)
    const al = lcsAlign(A, B)
    // 连续的 a…/b… 夹在 = 之间：若各恰好 1 个词，视为替换
    for (let x = 0; x < al.length; x++) {
      if (al[x][0] === '=') continue
      let y = x
      const as = [], bsx = []
      while (y < al.length && al[y][0] !== '=') { if (al[y][0] === 'a') as.push(al[y][1]); else bsx.push(al[y][2]); y++ }
      if (as.length === 1 && bsx.length === 1) {
        const wa = core(A[as[0]]), wb = core(B[bsx[0]])
        if (wa && wb && wa !== wb) {
          for (const [bad, good, ctx] of [[A[as[0]], B[bsx[0]], A.slice(Math.max(0, as[0] - 3), as[0] + 4).join(' ')], [B[bsx[0]], A[as[0]], B.slice(Math.max(0, bsx[0] - 3), bsx[0] + 4).join(' ')]]) {
            const kb = core(bad), kg = core(good)
            if (!isWord(good) || isWord(bad)) continue
            const key = `${kb}→${kg}`
            const e = pairs.get(key) ?? { bad: bad.replace(/[^\p{L}]/gu, ''), good: good.replace(/[^\p{L}]/gu, ''), n: 0, ctx, keys: new Set() }
            e.n++; e.keys.add(k); pairs.set(key, e)
          }
        }
      }
      x = y - 1
    }
  }
}
// 同一错词指向多个正词的取最多者；正词保留重音（取出现频率最高的写法）
const byBad = new Map()
for (const e of pairs.values()) { const l = byBad.get(norm(e.bad)) ?? []; l.push(e); byBad.set(norm(e.bad), l) }
const cands = []
for (const l of byBad.values()) { l.sort((x, y) => y.n - x.n); cands.push({ bad: l[0].bad, good: l[0].good, n: l[0].n, alt: l.length > 1 ? l.slice(1).map(z => z.good + '×' + z.n).join(',') : '', ctx: l[0].ctx, keys: [...l[0].keys].slice(0, 2) }) }
cands.sort((a, b) => b.n - a.n)
fs.writeFileSync(path.join(P, 'rml-consensus.json'), JSON.stringify(cands, null, 1))
const top = Number(process.argv[process.argv.indexOf('--top') + 1]) || 60
console.log('有 ≥2 个块的读经出处', [...groups.values()].filter(x => x.length > 1).length, '／', groups.size, '；候选错词→正词', cands.length)
for (const c of cands.slice(0, top)) console.log(`${String(c.n).padStart(3)} ${c.bad} → ${c.good}${c.alt ? '  (另 ' + c.alt + ')' : ''}  ｜${c.ctx}`)
if (process.argv.includes('--apply')) {
  const f = path.join(here, 'rml-spell-manual.json')
  let txt = fs.readFileSync(f, 'utf8')
  const cur = JSON.parse(txt)
  const have = new Set(Object.keys(cur.words).map(k => k.toLowerCase()))
  const take = cands.filter(c => !c.alt && !have.has(c.bad.toLowerCase()) && c.bad.length >= 3 && lev(norm(c.bad).replace(/ae|oe/g, 'e'), norm(c.good).replace(/ae|oe/g, 'e')) <= Math.max(2, Math.floor(c.bad.length * 0.34)))
  const rej = cands.filter(c => !take.includes(c)).slice(0, 40)
  console.log('未采纳（有歧义或编辑距离过大）示例：', rej.map(c => c.bad + '→' + c.good + (c.alt ? '[' + c.alt + ']' : '')).join(' '))
  const lastKey = Object.keys(cur.words).at(-1)
  const anchor = JSON.stringify(lastKey) + ': ' + JSON.stringify(cur.words[lastKey])
  const idx = txt.lastIndexOf(anchor)
  if (idx < 0) throw new Error('anchor')
  const end = idx + anchor.length
  txt = txt.slice(0, end) + ',\n    ' + take.map(c => JSON.stringify(c.bad) + ': ' + JSON.stringify(c.good)).join(',\n    ') + txt.slice(end)
  JSON.parse(txt)
  fs.writeFileSync(f, txt)
  console.log('写入 rml-spell-manual.json words：', take.length)
}
