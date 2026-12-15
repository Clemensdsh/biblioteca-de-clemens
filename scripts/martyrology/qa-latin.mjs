// 拉丁文二次核对：把入库的拉丁文（public/data/martyrology/bilingual/MM.json）和 PaddleOCR 独立识别的同一天
// （compare-ocr.mjs 的 --out 输出，paddle-parsed.json）按天整体逐词比对，忽略重音、连字（æ œ ǽ）、大小写、标点和换行连字符。
// 用法：node scripts/martyrology/qa-latin.mjs <月度json目录> <paddle-parsed.json> [--json hunks.json] [--day 03-09] [--cat words|all]
// 输出：每个“差异块”（连续不一致的词）：日期、入库条号、入库的词、Paddle 的词、前后文，供对照 PDF 页图判断。
// 两份 OCR 在同一处出同样的错时本脚本发现不了；它只能找出“两份不一致”的地方。
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [dir, paddlePath, ...rest] = process.argv.slice(2)
const opt = (k, d) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : d)
const OUT = opt('--json', '')
const ONLY_DAY = opt('--day', '')

const norm = s => s
  .normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase()
  .replace(/æ|ǽ/g, 'ae').replace(/œ/g, 'oe')
  .replace(/(\p{L})-\s+(\p{L})/gu, '$1$2') // 行末连字符：Carthá- gine → Carthagine
  .replace(/[^\p{L}\s]/gu, ' ')
  .split(/\s+/).filter(Boolean)

/** 词级 LCS，返回未匹配块：{ a: [起,止), b: [起,止) } */
function hunks(a, b) {
  const n = a.length
  const m = b.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  }
  const out = []
  let i = 0
  let j = 0
  let cur = null
  const flush = () => { if (cur) { out.push(cur); cur = null } }
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { flush(); i++; j++; continue }
    cur ??= { a0: i, b0: j, a1: i, b1: j }
    if (j >= m || (i < n && dp[i + 1][j] >= dp[i][j + 1])) { i++; cur.a1 = i }
    else { j++; cur.b1 = j }
  }
  flush()
  return { lcs: dp[0][0], hunks: out }
}

const paddle = {}
for (const day of JSON.parse(readFileSync(paddlePath, 'utf8')))
  paddle[day.key] = day.entries

const all = []
let words = 0
let matched = 0
for (let month = 1; month <= 12; month++) {
  const data = JSON.parse(readFileSync(join(dir, `${String(month).padStart(2, '0')}.json`), 'utf8')).days
  for (const [key, day] of Object.entries(data)) {
    if (ONLY_DAY && key !== ONLY_DAY)
      continue
    const entries = day.la?.entries ?? []
    const a = []
    const owner = [] // 每个词属于入库的第几条
    for (const entry of entries) {
      for (const w of norm(entry.text)) { a.push(w); owner.push(entry) }
    }
    const b = (paddle[key] ?? []).flatMap(e => norm(e.text))
    const { lcs, hunks: hs } = hunks(a, b)
    words += a.length
    matched += lcs
    for (const h of hs) {
      const entry = owner[Math.min(h.a0, owner.length - 1)]
      all.push({
        key,
        n: entry?.n,
        flag: entry?.ocr || entry?.src || '',
        mine: a.slice(h.a0, h.a1).join(' '),
        theirs: b.slice(h.b0, h.b1).join(' '),
        before: a.slice(Math.max(0, h.a0 - 3), h.a0).join(' '),
        after: a.slice(h.a1, h.a1 + 3).join(' '),
      })
    }
  }
}
console.log(`入库拉丁词数 ${words}，与 Paddle 一致 ${matched}（${(100 * matched / words).toFixed(2)}%），差异块 ${all.length}，涉及 ${new Set(all.map(h => h.key)).size} 天`)
if (OUT)
  writeFileSync(OUT, JSON.stringify(all))
if (ONLY_DAY) {
  for (const h of all)
    console.log(`#${h.n} [${h.flag}] ...${h.before} «${h.mine}» ⇄ «${h.theirs}» ${h.after}...`)
}
