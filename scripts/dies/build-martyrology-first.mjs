// 今日礼仪页用：把《殉道圣人录》每天的第一条抽出来，写成 public/data/dies/martyrology-first.json，
// 页面就不必加载 1.5 MB 的译稿全文。键是“MM-DD”，值是 { zh?, la? }：
//   zh：中文译稿（pages/martyrologium-translation/index.md）的第一条，译稿尚未译到的日期没有；
//   la：拉丁原文（public/data/martyrology/bilingual/MM.json）的第一条，全年都有。
// 圣人录的当日赞辞按惯例在前一日诵读，其第一条通常就是当日庆节的介绍。
// 用法：node scripts/dies/build-martyrology-first.mjs

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseMartyrologyDayFromTranslation } from '../../features/martyrology/parser.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const markdown = readFileSync(resolve(root, 'pages/martyrologium-translation/index.md'), 'utf8')

const out = {}
let zhCount = 0
const noText = []
for (let month = 1; month <= 12; month++) {
  const mm = String(month).padStart(2, '0')
  const bilingual = JSON.parse(readFileSync(resolve(root, `public/data/martyrology/bilingual/${mm}.json`), 'utf8'))
  const days = new Date(2024, month, 0).getDate() // 2024 是闰年，含 02-29
  for (let day = 1; day <= days; day++) {
    const key = `${mm}-${String(day).padStart(2, '0')}`
    const zh = parseMartyrologyDayFromTranslation(markdown, key)?.entries[0]?.text
    const la = bilingual.days[key]?.la?.entries?.[0]?.text
    if (zh)
      zhCount++
    if (zh || la)
      out[key] = { ...(zh && { zh }), ...(la && { la }) }
    else
      noText.push(key)
  }
}

const target = resolve(root, 'public/data/dies/martyrology-first.json')
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, `${JSON.stringify(out)}\n`)
console.log(`wrote ${Object.keys(out).length} days (${zhCount} with Chinese) to ${target}`)
if (noText.length)
  console.warn(`no entry at all for: ${noText.join(', ')}`)
