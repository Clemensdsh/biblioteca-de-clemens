// Paddle 读经块与 NV 的逐块对齐核对：node scripts/missale/rml-paddle-check.mjs [--list N] [--sub] [--file rml-blocks-fixed.json]
// 对每个 reading/gospel 块：按出处（章,节）取 NV 同段（节号不含 a/b/c 后缀，半节会多出几个词），用词序列 LCS 对齐，报告
//   cov＝NV 词被覆盖的比例（低＝我们缺文字：被截断/漏行）、pur＝我们的词能对上 NV 的比例（低＝多出文字：混入别篇/页眉/OCR 错字多）、
//   头/尾：开头/末尾连续对不上的词数（尾部多出＝混入；NV 尾部未覆盖＝截断）。
// --sub：列出 1:1 替换（我们的词不在词表、NV 词与之编辑距离≤2）——残留的 OCR 错字候选，供补进 rml-wordfix-manual.json。
// 输出 out/parsed/rml-paddle-check.json（每块一行指标），并在 stdout 汇总。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { known } from './rml-wordfix.mjs'
import { nvBook, refVerses } from './rml-nvtext.mjs'
const here = path.dirname(fileURLToPath(import.meta.url))
const P = path.join(here, 'out', 'parsed')
const key = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/j/g, 'i').replace(/v/g, 'u').replace(/[^a-z]/g, '')
const WORDS = s => (s.match(/[\p{L}]+/gu) || [])
const nvBookC = nvBook

const file = process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'rml-blocks-fixed.json'
const blocks = JSON.parse(fs.readFileSync(path.join(P, file), 'utf8')).filter(b => (b.kind === 'reading' || b.kind === 'gospel') && b.book && b.ref && b.paras?.length)
const rows = [], subs = new Map()
for (const b of blocks) {
  const V = nvBookC(b.book)
  if (!V) { rows.push({ vol: b.vol, chunk: b.chunk, book: b.book, ref: b.ref, note: '无 NV 页' }); continue }
  const vs = refVerses(b.ref, V)
  if (!vs) { rows.push({ vol: b.vol, chunk: b.chunk, book: b.book, ref: b.ref, note: '出处解析失败' }); continue }
  const nvw = []
  for (const [c, v] of vs) if (V[c]?.[v]) nvw.push(...WORDS(V[c][v]))
  if (!nvw.length) { rows.push({ vol: b.vol, chunk: b.chunk, book: b.book, ref: b.ref, note: 'NV 无此节' }); continue }
  const ours = WORDS(b.paras.join(' '))
  const A = ours.map(key), B = nvw.map(key)
  const n = A.length, m = B.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  // 回溯：头尾未对上的数目、1:1 替换
  let i = 0, j = 0, firstMatch = null, lastMatch = null
  const hunks = []
  let cur = null
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { if (cur) { hunks.push(cur); cur = null } if (firstMatch == null) firstMatch = [i, j]; lastMatch = [i, j]; i++; j++; continue }
    cur ??= { at: i, o: [], v: [] }
    if (j >= m || (i < n && dp[i + 1][j] >= dp[i][j + 1])) { cur.o.push(ours[i]); i++ } else { cur.v.push(nvw[j]); j++ }
  }
  if (cur) hunks.push(cur)
  const lcs = dp[0][0]
  for (const h of hunks) if (h.o.length === 1 && h.v.length === 1 && !known(h.o[0]) && h.o[0].length > 2) subs.set(`${h.o[0]}→${h.v[0]}`, (subs.get(`${h.o[0]}→${h.v[0]}`) || 0) + 1)
  rows.push({ vol: b.vol, chunk: b.chunk, page: b.page, book: b.book, ref: b.ref, ours: n, nv: m, cov: +(lcs / m).toFixed(3), pur: +(lcs / n).toFixed(3), head: firstMatch ? firstMatch[0] : n, tailExtra: lastMatch ? n - 1 - lastMatch[0] : n, tailMissing: lastMatch ? m - 1 - lastMatch[1] : m, trunc: !!b.truncated, cut: lastMatch ? ours.slice(Math.max(0, lastMatch[0] - 2), lastMatch[0] + 12).join(' ') : '', lastNv: nvw.slice(-6).join(' ') })
}
fs.writeFileSync(path.join(P, 'rml-paddle-check.json'), JSON.stringify(rows))
const ok = rows.filter(r => r.cov != null)
const bad = ok.filter(r => r.cov < 0.85 || r.pur < 0.85)
console.log(`块 ${rows.length}，有 NV 对照 ${ok.length}（无 NV/出处解析失败 ${rows.length - ok.length}）；cov<0.85 ${ok.filter(r => r.cov < 0.85).length}，pur<0.85 ${ok.filter(r => r.pur < 0.85).length}；尾部多出≥8 词 ${ok.filter(r => r.tailExtra >= 8).length}；NV 尾部未覆盖≥8 词 ${ok.filter(r => r.tailMissing >= 8).length}`)
const L = Number(process.argv[process.argv.indexOf('--list') + 1]) || 0
if (L) for (const r of bad.sort((a, b) => Math.min(a.cov, a.pur) - Math.min(b.cov, b.pur)).slice(0, L)) console.log(`  ${r.vol}/${r.chunk} ${r.book} ${r.ref}  cov ${r.cov} pur ${r.pur} 头${r.head} 尾多${r.tailExtra} 尾缺${r.tailMissing}${r.trunc ? ' TRUNC' : ''}`)
if (process.argv.includes('--tails')) for (const r of ok.filter(r => r.tailExtra >= 8 && r.cov >= 0.8).slice(0, 40)) console.log(`  ${r.vol}/${r.chunk} ${r.book} ${r.ref} 尾多${r.tailExtra}：…${r.cut}`)
if (process.argv.includes('--sub')) console.log([...subs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 200).map(([k, n]) => `${k}×${n}`).join('  '))
