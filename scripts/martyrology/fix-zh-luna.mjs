// 把中文译本（index.md）里每天“月龄表（Luna）”的两行数字，改成原书的数字（public/data/martyrology/bilingual/luna.json）。
// 译本里手录的这些数字从 7 月 31 日起几乎全错（见 docs/MARTYROLOGY_HANDOFF.md）。字母行、条目正文一律不动。
// 用法：node scripts/martyrology/fix-zh-luna.mjs <index.md> <luna.json> [--dry]
// 原地改写（保留原有换行符）；--dry 只报告会改几天。幂等：改过的再跑不会再变。
import { readFileSync, writeFileSync } from 'node:fs'

const [file, lunaPath, flag] = process.argv.slice(2)
const MONTHS = ['ianuarii', 'februarii', 'martii', 'aprilis', 'maii', 'iunii', 'iulii', 'augusti', 'septembris', 'octobris', 'novembris', 'decembris']
const luna = JSON.parse(readFileSync(lunaPath, 'utf8')).days
const text = readFileSync(file, 'utf8')
const eol = text.includes('\r\n') ? '\r\n' : '\n'
const lines = text.split(/\r?\n/)
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

let days = 0
let changed = 0
for (let i = 0; i < lines.length; i++) {
  const m = /^\*\*Die (\d{1,2}) (\p{L}+)\*\*/u.exec(lines[i])
  if (!m)
    continue
  const month = MONTHS.indexOf(plain(m[2])) + 1
  if (!month)
    continue
  const key = `${String(month).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`
  // 标题后 8 行内找四行引用：小写字母、数字、大写字母、数字
  const at = lines.slice(i + 1, i + 9).findIndex(l => /^> a b c d e f g h i k l m n p q r s t u\s*$/.test(l))
  if (at < 0)
    continue
  const base = i + 1 + at
  const book = luna[key]
  if (!book || !/^> [A-Z]( [A-Z])+\s*$/.test(lines[base + 2]))
    throw new Error(`${key}: 表格式不符或 luna.json 没有这天`)
  days++
  const next = [`> ${book.lower.join(' ')}`, `> ${book.upper.join(' ')}`]
  if (lines[base + 1] !== next[0] || lines[base + 3] !== next[1]) {
    changed++
    lines[base + 1] = next[0]
    lines[base + 3] = next[1]
  }
}
console.log(`译本里有月龄表的天数：${days}；需要改的：${changed}`)
if (flag !== '--dry' && changed)
  writeFileSync(file, lines.join(eol), 'utf8')
