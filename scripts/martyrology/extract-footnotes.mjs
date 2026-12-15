// 从 PaddleOCR 页文本里提取《殉道圣人录》的页脚脚注（“13 Quorum nomina: …”：同伴殉道者的名单等）。
// 用法：node scripts/martyrology/extract-footnotes.mjs <paddle 目录> <输出 json>
// 输出：[{ month, n, page, days: ['MM-DD', …], text }]。脚注编号按月连续（每月从 1 起），脚注排在它所在那页的底部。
// 脚注正文跨行：行末连字符接回（“Shiwo-” + “zuka”），到页尾或下一条脚注为止。
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [dir, out] = process.argv.slice(2)
const MONTHS = ['ianuarii', 'februarii', 'martii', 'aprilis', 'maii', 'iunii', 'iulii', 'augusti', 'septembris', 'octobris', 'novembris', 'decembris']
const strip = line => line.replace(/^\s*[\d.]+\s*\|\s*/, '').trim()
// 脚注起始行：“13 Quorum nomina:”。OCR 会把编号丢掉或认成符号（“A Quorum”、“* Quarum”、“Quarum nómina”带重音）
const START = /^(?:(\d{1,2})|[^\p{L}\d\s]|\p{Lu})?\s*((?:Quorum|Quarum) n[oó]mina|Inter quos)\b/u

const result = []
let carryMonth = 1
let lastDay = '01-01' // 上一页结束时正在进行的那一天（本页开头若没有“Die”标题，本页前几条属于它）
for (const file of readdirSync(dir).filter(f => /^p\d+\.txt$/.test(f)).sort()) {
  const page = +file.match(/\d+/)[0]
  const lines = readFileSync(join(dir, file), 'utf8').split(/\r?\n/).map(strip)
  const days = []
  for (const line of lines) {
    const m = /^Die (\d{1,2}) (\p{L}+)\.?$/u.exec(line)
    const month = m ? MONTHS.indexOf(m[2].toLowerCase()) + 1 : 0
    if (month) {
      carryMonth = month
      days.push(`${String(month).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`)
    }
  }
  const continuedDay = lastDay
  if (days.length)
    lastDay = days.at(-1)
  for (let i = 0; i < lines.length; i++) {
    const m = START.exec(lines[i])
    if (!m)
      continue
    // 编号可能是数字、符号、或没有：这里只取数字，其余之后按序补
    const number = m[1] ? +m[1] : 0
    let text = lines[i].slice(lines[i].indexOf(m[2])).trim()
    let j = i + 1
    // 续行：直到页尾、下一条脚注，或纯数字/页眉行
    while (j < lines.length && lines[j] && !START.test(lines[j]) && !/^\d+$/.test(lines[j]) && !/MARTYROLOGIUM ROMANUM/.test(lines[j]) && !/^\p{Lu}{4,}\s+\d+$/u.test(lines[j]))
      text += (/\p{L}-$/u.test(text) ? '' : ' ') + lines[j++]
    text = text.replace(/(\p{L})- ?(?=\p{Ll})/gu, '$1').replace(/\s+/g, ' ').trim()
    result.push({ month: carryMonth, n: number, page, continuedDay, days, text })
  }
}
// 补号：同一个月里脚注按页序排列、编号 1,2,3…；没认出编号的，填到序列里的空缺
for (let mo = 1; mo <= 12; mo++) {
  const list = result.filter(r => r.month === mo)
  list.forEach((r, i) => {
    if (!r.n) {
      r.n = (list[i - 1]?.n ?? 0) + 1
      r.numberInferred = true
    }
  })
}
writeFileSync(out, JSON.stringify(result, null, 1))
console.log(`脚注 ${result.length} 条；按月：${[...new Set(result.map(r => r.month))].map(mo => `${mo}月 ${result.filter(r => r.month === mo).length}`).join('，')}`)
// 检查编号：每月应从 1 连续递增
for (let mo = 1; mo <= 12; mo++) {
  const ns = result.filter(r => r.month === mo).map(r => r.n)
  if (ns.length && ns.some((n, i) => n !== i + 1))
    console.log(`  ${mo} 月编号不连续：${ns.join(',')}`)
}
