// 从 PaddleOCR 的页面文本里取出每日的月龄字母表（“Luna:” 下面两组字母-数字行）。
// 用法：node scripts/martyrology/extract-luna.mjs <paddle 目录> <输出 json> [--fixes luna-fixes.json]
// 输出：{ "MM-DD": { lower: number[19], upper: number[12] } }（lower：a b c d e f g h i k l m n p q r s t u；
//       upper：A B C D E F F G H M N P，两个 F 是黑色与红色，书里有的日子两者不同）。
// 以原书（PDF）为准：中文译本里手录的月龄行在 7 月底、8 月初有被“规整”掉的错误，不能当标准。
// 识别不规整、或与前一天不连续的天写进 stderr，需对照 PDF 页图人工核对，核对结果放进 luna-fixes.json
// （{ "MM-DD": { lower, upper, note } }，覆盖 OCR）。
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [dir, out, ...rest] = process.argv.slice(2)
const fixesPath = rest.includes('--fixes') ? rest[rest.indexOf('--fixes') + 1] : null
const MONTHS = ['ianuarii', 'februarii', 'martii', 'aprilis', 'maii', 'iunii', 'iulii', 'augusti', 'septembris', 'octobris', 'novembris', 'decembris']

const strip = line => line.replace(/^\s*[\d.]+\s*\|\s*/, '').trim()
// OCR 常把 1 认成 l/I/|，并混进孤立的标点；其余字符一律视为不规整
const clean = s => s.replace(/[lI|]/g, '1').replace(/[.,·•:;−—–‐-]/g, ' ').replace(/\s+/g, ' ').trim()
function numbers(text, count) {
  const parts = clean(text).split(' ').filter(Boolean)
  if (parts.length !== count || !parts.every(p => /^\d{1,2}$/.test(p)))
    return null
  return parts.map(Number)
}

const files = readdirSync(dir).filter(f => /^p\d+\.txt$/.test(f)).sort()
const result = {}
const where = {}
const problems = []
for (const file of files) {
  const lines = readFileSync(join(dir, file), 'utf8').split(/\r?\n/).map(strip)
  for (let i = 0; i < lines.length; i++) {
    const m = /^Die (\d{1,2}) (\p{L}+)\.?$/u.exec(lines[i])
    if (!m)
      continue
    const month = MONTHS.indexOf(m[2].toLowerCase()) + 1
    if (!month)
      continue
    const key = `${String(month).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`
    const at = lines.slice(i + 1, i + 8).findIndex(l => /Luna:?$/.test(l))
    if (at < 0) {
      problems.push(`${key} (${file}): 找不到 Luna 行`)
      continue
    }
    const base = i + 1 + at
    const lower = numbers(lines[base + 2] ?? '', 19)
    const upper = numbers(lines[base + 4] ?? '', 12)
    if (!lower || !upper) {
      problems.push(`${key} (${file}): 数字行不规整 «${lines[base + 2]}» «${lines[base + 4]}»`)
      continue
    }
    if (result[key])
      problems.push(`${key}: 重复出现（${file}）`)
    result[key] = { lower, upper }
    where[key] = file
  }
}

const fixed = []
if (fixesPath) {
  const fixes = JSON.parse(readFileSync(fixesPath, 'utf8'))
  for (const [key, fix] of Object.entries(fixes)) {
    if (key.startsWith('_'))
      continue
    result[key] = { lower: fix.lower, upper: fix.upper }
    fixed.push(key)
  }
}

// 已对照 PDF 页图核对：书里这些相邻日真的不连续（不是 OCR 错），不再报警。
// 01-06→01-07、01-07→01-08：E 位置 30→2→2（书里跳过 1）；02-23→02-24：从 f 起整体 +2（朔望月长度变化）；
// 02-28→02-29：闰日与 02-28 同表。
const EXPECTED = new Set(['01-06 → 01-07', '01-07 → 01-08', '02-23 → 02-24', '02-28 → 02-29'])

// 连续性：同一字母次日应为 +1，或 29/30 之后回到 1（朔望月 29 或 30 天）；两个 F 单独看（可能相差 1）
const keys = Object.keys(result).sort()
const all = k => [...result[k].lower, ...result[k].upper]
const toDate = k => new Date(2024, +k.slice(0, 2) - 1, +k.slice(3)) // 闰年，含 02-29
let odd = 0
for (let n = 1; n < keys.length; n++) {
  const a = keys[n - 1]
  const b = keys[n]
  if (Math.round((toDate(b) - toDate(a)) / 864e5) !== 1) {
    problems.push(`${a} → ${b}：日期不相邻（缺天）`)
    continue
  }
  const x = all(a)
  const y = all(b)
  const bad = x.map((v, i) => (y[i] === v + 1 || (y[i] === 1 && (v === 29 || v === 30)) ? null : i)).filter(i => i !== null)
  if (bad.length && !EXPECTED.has(`${a} → ${b}`)) {
    odd++
    problems.push(`${a} → ${b}：不连续的位置 ${bad.join(',')}（${bad.map(i => `${x[i]}→${y[i]}`).join(' ')}） [${where[a] ?? ''} ${where[b] ?? ''}]`)
  }
}
writeFileSync(out, JSON.stringify({
  _note: '《殉道圣人录》2004 年第二版每日月龄表（Luna:）。lower = a b c d e f g h i k l m n p q r s t u；upper = A B C D E F F G H M N P（两个 F：黑、红）。取自 PaddleOCR，对照 PDF 抽查。由 scripts/martyrology/extract-luna.mjs 生成。',
  fixed,
  days: Object.fromEntries(keys.map(k => [k, result[k]])),
}))
console.log(`取到 ${keys.length} 天；相邻日不连续 ${odd} 处`)
for (const p of problems)
  console.error(p)
