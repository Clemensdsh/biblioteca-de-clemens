// 从已确认的 错词→正词 对（rml-spell-manual.json words）学出“典型 OCR 误识”（字符替换/增删，如 f→i、re→æ、h→b、rn→m），
// 再对仍在词表外的词（rml-oov 口径）试用这些替换（至多两处），只在“结果是词表词且唯一”时给出候选。
// 用法：node scripts/missale/rml-learn.mjs [--apply] [--show 80] [--min 3]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const P = path.join(here, 'out', 'parsed')
const R = path.join(here, '../../public/data/missale/proper/readings/')
const base = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe')
const manual = JSON.parse(fs.readFileSync(path.join(here, 'rml-spell-manual.json'), 'utf8'))
// 1) 学：对每个训练对做字符级最小编辑路径，抽取 (原片段→新片段) 的操作
function ops(a, b) {
  a = base(a); b = base(b)
  const n = a.length, m = b.length
  const d = Array.from({ length: n + 1 }, (_, i) => [i, ...Array(m).fill(0)])
  for (let j = 1; j <= m; j++) d[0][j] = j
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  if (d[n][m] > 3) return []
  const out = []
  let i = n, j = m
  const seq = []
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) { seq.push(['=', a[i - 1], b[j - 1]]); i--; j-- }
    else if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + 1) { seq.push(['s', a[i - 1], b[j - 1]]); i--; j-- }
    else if (i > 0 && d[i][j] === d[i - 1][j] + 1) { seq.push(['d', a[i - 1], '']); i-- }
    else { seq.push(['i', '', b[j - 1]]); j-- }
  }
  seq.reverse()
  // 相邻的非 = 操作合并成一个片段
  let cur = null
  for (const [t, x, y] of seq) {
    if (t === '=') { if (cur) { out.push(cur); cur = null } } else { cur = cur ?? ['', '']; cur[0] += x; cur[1] += y }
  }
  if (cur) out.push(cur)
  return out.map(([x, y]) => `${x}>${y}`)
}
const opFreq = new Map()
for (const [bad, good] of Object.entries(manual.words)) for (const o of ops(bad, good)) opFreq.set(o, (opFreq.get(o) || 0) + 1)
const min = Number(process.argv[process.argv.indexOf('--min') + 1]) || 3
const rules = [...opFreq.entries()].filter(([o, n]) => n >= min && o.length <= 7 && !/^>/.test(o)).sort((a, b) => b[1] - a[1]).map(([o, n]) => ({ from: o.split('>')[0], to: o.split('>')[1], n }))
console.log('学到规则', rules.length, '；前 40：', rules.slice(0, 40).map(r => `${r.from || '∅'}→${r.to || '∅'}×${r.n}`).join(' '))
// 2) 词表：2002 弥撒经书 + NV 全书 + 读经里频次≥8 的词
const freq = new Map()
const addT = (t, w = 1) => { for (const x of t.match(/[\p{L}]+/gu) || []) { const k = base(x); freq.set(k, (freq.get(k) || 0) + w) } }
addT(fs.readFileSync(path.join(P, 'missal-la.json'), 'utf8'))
const nvDir = path.join(here, 'out', 'nova')
for (const f of fs.readdirSync(nvDir)) addT(fs.readFileSync(path.join(nvDir, f), 'utf8').replace(/<[^>]+>/g, ' '), 3)
const best = new Map()
const noteForm = t => { for (const x of t.match(/[\p{L}]+/gu) || []) { const k = base(x); const m = best.get(k) ?? new Map(); m.set(x, (m.get(x) || 0) + 1); best.set(k, m) } }
noteForm(fs.readFileSync(path.join(P, 'missal-la.json'), 'utf8'))
const tokens = new Map()
for (const f of fs.readdirSync(R)) {
  if (!f.endsWith('.json') || /^(index|report)\.json$/.test(f)) continue
  const o = JSON.parse(fs.readFileSync(path.join(R, f), 'utf8'))
  for (const v of Object.values(o)) {
    if (!v.la || v.la.source) continue
    const L = [...(v.la.paras ?? []), ...(v.la.refrain ? [v.la.refrain] : []), ...((v.la.stanzas ?? []).map(s => s.lines.join(' '))), ...(v.la.verse ?? []), ...(v.la.lines ?? [])]
    for (const p of L) for (const x of p.match(/[\p{L}]+/gu) || []) tokens.set(x, (tokens.get(x) || 0) + 1)
  }
}
const rfreq = new Map()
for (const [x, n] of tokens) { const k = base(x); rfreq.set(k, (rfreq.get(k) || 0) + n) }
const inVoc = w => (freq.get(base(w)) || 0) >= 1 || (rfreq.get(base(w)) || 0) >= 8
const oov = [...tokens.keys()].filter(w => w.length >= (process.argv.includes('--strict') ? 6 : 4) && !inVoc(w) && !/^\p{Lu}/u.test(w))
const accent = (cand, like) => { const m = best.get(cand); let w = m ? [...m.entries()].sort((a, b) => b[1] - a[1])[0][0] : cand; if (/^\p{Lu}/u.test(like)) w = w[0].toUpperCase() + w.slice(1); return w }
const MAXD = process.argv.includes('--strict') ? 1 : 2
const MINRULE = 0
// --strict：只用“典型 OCR 字形混淆”规则（不用会造出语法变形的 i→a、a→u、o→u、t→i…）；再加 re/rre→ae（æ 被读成 re）
if (process.argv.includes('--strict')) {
  const WHITE = new Set(['f>i', 'l>i', 'h>b', 'rn>m', 'h>li', 'h>fi', 'j>l', 'j>i', 'b>h', 'i>l', 'o>n', 'oo>n', 'ii>u', 'c>e', 'e>c', 'tt>tu', 'cl>d', 'ij>ll', 'h>ll', 'fi>fl', 'ffi>ffl'])
  const keep = rules.filter(r => WHITE.has(`${r.from}>${r.to}`))
  for (const x of [['re', 'ae'], ['rre', 'ae'], ['rr', 'a'], ['fi', 'li'], ['ft', 'it'], ['fs', 'is'], ['fn', 'in']]) if (!keep.some(r => r.from === x[0] && r.to === x[1])) keep.push({ from: x[0], to: x[1], n: 99 })
  rules.length = 0; rules.push(...keep)
}
function gen(w) {
  const b = base(w)
  const out = new Map()
  const apply = (s, depth) => {
    if (depth > MAXD) return
    for (const r of rules) {
      if (r.n < MINRULE) continue
      let i = -1
      while ((i = s.indexOf(r.from, i + 1)) >= 0 && r.from) {
        const t = s.slice(0, i) + r.to + s.slice(i + r.from.length)
        if (t !== s && (freq.get(t) || 0) >= 2 && !out.has(t)) out.set(t, (out.get(t) || 0) + 1)
        if (depth < 2) apply(t, depth + 1)
      }
    }
  }
  apply(b, 1)
  return [...out.keys()]
}
const cands = []
for (const w of oov) {
  const c = gen(w)
  if (c.length === 1) cands.push({ bad: w, good: accent(c[0], w), n: tokens.get(w) })
  else if (c.length > 1) { const top = c.sort((a, b) => (freq.get(b) || 0) - (freq.get(a) || 0)); if ((freq.get(top[0]) || 0) >= 4 * (freq.get(top[1]) || 1)) cands.push({ bad: w, good: accent(top[0], w), n: tokens.get(w) }) }
}
// 词首小写 l 其实是专名的 I（ludam→Iudam、lsraél→Israél、legyptus→Ægyptus 的 l 另算）：NV 里该词以大写 I 开头且从不以小写出现
{
  const names = new Set()
  const lower = new Set()
  const nvLower = new Set()
  for (const f of fs.readdirSync(nvDir)) for (const w of fs.readFileSync(path.join(nvDir, f), 'utf8').replace(/<[^>]+>/g, ' ').match(/[A-Za-z]+/g) || []) nvLower.add(w.toLowerCase())
  for (const f of fs.readdirSync(nvDir)) for (const w of fs.readFileSync(path.join(nvDir, f), 'utf8').replace(/<[^>]+>/g, ' ').match(/[A-Za-z]+/g) || []) { if (/^I[a-z]+$/.test(w)) names.add(w); if (/^i[a-z]+$/.test(w)) lower.add(w) }
  const have = new Set(cands.map(c => c.bad))
  for (const [w, n] of tokens) {
    if (!/^l[a-zæœ́]{3,}$/u.test(w) || nvLower.has(base(w)) || have.has(w)) continue
    const k = 'I' + base(w).slice(1)
    if (names.has(k) && !lower.has(k.toLowerCase())) { const m = best.get(k.toLowerCase()); const form = m ? [...m.entries()].sort((a, b) => b[1] - a[1])[0][0] : k; cands.push({ bad: w, good: form[0].toUpperCase() + form.slice(1), n }) }
  }
  cands.sort((a, b) => b.n - a.n)
}
console.log('词表外词种', oov.length, '→ 候选', cands.length)
const show = Number(process.argv[process.argv.indexOf('--show') + 1]) || 0
console.log(cands.slice(0, show).map(c => `${c.bad}→${c.good}${c.n > 1 ? '×' + c.n : ''}`).join('  '))
fs.writeFileSync(path.join(P, 'rml-learn.json'), JSON.stringify(cands, null, 1))
if (process.argv.includes('--apply')) {
  const f = path.join(here, 'rml-spell-manual.json')
  let txt = fs.readFileSync(f, 'utf8')
  const cur = JSON.parse(txt)
  const have = new Set(Object.keys(cur.words).map(k => k.toLowerCase()))
  // 词首 l→I（lntroisti/lsraéli）大小写取决于句中位置，交给 rml-spell 的 A 档规则；少数已核对过的误报也排除
  const take = cands.filter(c => !have.has(c.bad.toLowerCase()) && !(c.bad[0] === 'l' && /^[iI]/.test(c.good)) && !/^(transfret|exaetor|perferat|profecísti|divérsre|lecytbo|lécytbo|hereclitatem)$/.test(c.bad) && c.good === c.good.toLowerCase().replace(/^./, m => c.bad[0] === c.bad[0].toUpperCase() ? m.toUpperCase() : m) || (!have.has(c.bad.toLowerCase()) && /^\p{Lu}/u.test(c.bad) && /^\p{Lu}/u.test(c.good)))
  const lastKey = Object.keys(cur.words).at(-1)
  const anchor = JSON.stringify(lastKey) + ': ' + JSON.stringify(cur.words[lastKey])
  const idx = txt.lastIndexOf(anchor)
  if (idx < 0) throw new Error('anchor')
  const end = idx + anchor.length
  txt = txt.slice(0, end) + (take.length ? ',\n    ' + take.map(c => JSON.stringify(c.bad) + ': ' + JSON.stringify(c.good)).join(',\n    ') : '') + txt.slice(end)
  JSON.parse(txt)
  fs.writeFileSync(f, txt)
  console.log('写入 words：', take.length)
}
