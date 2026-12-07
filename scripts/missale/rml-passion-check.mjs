// 受难史拉丁与 NV 的逐词对齐核对：node scripts/missale/rml-passion-check.mjs [--list]  列出 rml-passion-la.json 各式里与 NV 不一致的词（OCR 错字或 1977 与 NV 的异文），供人工判断；不自动改。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const dir = path.join(here, 'out', 'nova')
const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
function parse(page) {
  const t = fs.readFileSync(path.join(dir, page + '.html'), 'utf8')
  const body = t.slice(t.indexOf('<body'))
  const txt = dec(body.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, ''))
  const lines = txt.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const V = {}
  let ch = 0, last = 0
  for (const l of lines) {
    if (/^\d{1,3}$/.test(l)) { ch = Number(l); last = 0; V[ch] = {}; continue }
    // 一行里可能有多节（"… Christi. 8 Propter quod dicit:"）：按“下一节号 + 空格 + 大写/引号开头”切
    let rest = l.replace(/^\(\d{1,3}\)\s*/, '') // “(17) 18 Exclamavit…”：括号里的是新拉丁通行本删去的节
    while (ch && rest) {
      if (last && rest.startsWith((last + 2) + ' ') && !rest.startsWith((last + 1) + ' ')) last += 1 // 新拉丁通行本删去的异文节（如路 23,17）：节号跳一
      const n1 = last + 1
      // 行首：下一节号后接任意字；行中：须接大写字母或引号（避免把正文里的数字当节号）
      const re = rest.startsWith(n1 + ' ') ? new RegExp('^' + n1 + '\\s+(?=\\S)') : new RegExp('\\s' + n1 + '\\s+(?=[A-Z“‘"«])')
      const m = re.exec(rest)
      if (!m) break
      const before = rest.slice(0, m.index).trim()
      if (before && last) V[ch][last] += ' ' + before
      last += 1
      rest = rest.slice(m.index + m[0].length)
      V[ch][last] = ''
    }
    if (ch && last && rest && !/^(Vatican|©|Copyright)/.test(rest)) V[ch][last] = (V[ch][last] + ' ' + rest).trim()
  }
  return V
}


const norm = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/j/g, 'i').replace(/v/g, 'u')
const WORDS = s => s.match(/[\p{L}]+/gu) || []
const PAGE = { Mt: 'nt_evang-matthaeum', Mc: 'nt_evang-marcum', Lc: 'nt_evang-lucam', Io: 'nt_evang-ioannem' }
// 每式在 NV 里的范围：[章, 起节, 止节] 列表
const RANGE = {
  'Mt long': [[26, 14, 75], [27, 1, 66]], 'Mt short': [[27, 11, 54]],
  'Mc long': [[14, 1, 72], [15, 1, 47]], 'Mc short': [[15, 1, 39]],
  'Lc long': [[22, 14, 71], [23, 1, 56]], 'Lc short': [[23, 1, 49]],
  'Io long': [[18, 1, 40], [19, 1, 42]],
}
const LA = JSON.parse(fs.readFileSync(path.join(here, 'rml-passion-la.json'), 'utf8'))
const cache = {}
let totalDiff = 0
for (const [k, v] of Object.entries(LA)) {
  const book = k.split('|')[1]
  const V = (cache[PAGE[book]] ??= parse(PAGE[book]))
  for (const f of v.forms) {
    const nv = []
    for (const [c, a, b] of RANGE[`${book} ${f.id}`]) for (let n = a; n <= b; n++) if (V[c]?.[n]) nv.push(...WORDS(V[c][n]))
    const ours = WORDS(f.paras.map(p => p.t).join(' '))
    const A = ours.map(norm), B = nv.map(norm)
    // LCS（DP，词数 ≤ ~2500）
    const n = A.length, m = B.length
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    const hunks = []
    let i = 0, j = 0, cur = null
    while (i < n || j < m) {
      if (i < n && j < m && A[i] === B[j]) { if (cur) { hunks.push(cur); cur = null } i++; j++; continue }
      cur ??= { at: i, o: [], v: [] }
      if (j >= m || (i < n && dp[i + 1][j] >= dp[i][j + 1])) { cur.o.push(ours[i]); i++ } else { cur.v.push(nv[j]); j++ }
    }
    if (cur) hunks.push(cur)
    totalDiff += hunks.length
    console.log(`\n== ${k} ${f.id} ${f.ref}：我们 ${n} 词，NV ${m} 词，匹配 ${dp[0][0]}，差异 ${hunks.length} 处`)
    if (process.argv.includes('--list')) for (const h of hunks) console.log(`  ${(ours.slice(Math.max(0, h.at - 3), h.at).join(' '))} [${h.o.join(' ')}] ⇄ [${h.v.join(' ')}] ${ours.slice(h.at + h.o.length, h.at + h.o.length + 2).join(' ')}`)
  }
}
console.log('\n差异合计', totalDiff)
