#!/usr/bin/env node
// 把 PaddleOCR 重新识别的页文本（ocr-paddle-batch.py 的输出）按日期切成条目，
// 与 build-bilingual.mjs 生成的现有拉丁文 OCR 逐日比较，报告条目编号的差异。
// 用法：node compare-ocr.mjs --paddle <paddle目录> --json <月度json目录> [--out <paddle解析结果.json>]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, item, i, all) => item.startsWith('--') ? [...acc, [item.slice(2), all[i + 1]]] : acc, []))
const MONTHS = ['ianuarii', 'februarii', 'martii', 'aprilis', 'maii', 'iunii', 'iulii', 'augusti', 'septembris', 'octobris', 'novembris', 'decembris']
const pad = n => String(n).padStart(2, '0')
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// ---- 读 paddle 页文本，去掉置信度前缀和页眉，保留每行最低置信度
const lines = []
for (const file of readdirSync(args.paddle).filter(f => /^p\d+\.txt$/.test(f)).sort()) {
  for (const raw of readFileSync(join(args.paddle, file), 'utf8').split(/\r?\n/)) {
    const m = /^(\d\.\d\d) \| (.*)$/.exec(raw)
    if (!m)
      continue
    const text = m[2].trim()
    // 页眉页码："384 MARTYROLOGIUM ROMANUM"、"IANUARIUS 119"、"IULIUS"
    if (/^(\d+\s+)?MARTYROLOGIUM ROMANUM(\s+\d+)?$/i.test(text) || /^\d{1,3}$/.test(text)
      || /^(\d+\s+)?(IANUARIUS|FEBRUARIUS|MARTIUS|APRILIS|MAIUS|IUNIUS|IULIUS|AUGUSTUS|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)(\s+\d+)?$/.test(text))
      continue
    lines.push({ text, score: Number(m[1]), page: file })
  }
}

// ---- 按 "Die N mensis" 切天，天内按行首编号切条
const days = new Map()
let day = null
let previousPage = null
for (let { text, score, page } of lines) {
  // 页码不连续（只重识别了部分页）时，新页开头的续文不属于上一页最后一天
  const pageNo = Number(/\d+/.exec(page)[0])
  if (previousPage !== null && pageNo !== previousPage && pageNo !== previousPage + 1)
    day = null
  previousPage = pageNo
  const heading = /^Die\s+(\d{1,2})\s+([A-Za-zÀ-ž]+)\s*$/.exec(text)
  const month = heading ? MONTHS.indexOf(fold(heading[2])) + 1 : 0
  if (heading && month) {
    const key = `${pad(month)}-${pad(Number(heading[1]))}`
    day = { key, page, entries: [], roman: '' }
    if (!days.has(key))
      days.set(key, day)
    continue
  }
  if (!day)
    continue
  if (/Luna:?\s*$/.test(text)) {
    day.roman = text.replace(/\.?\s*Luna:?\s*$/, '') || day.roman
    day.started = true
    continue
  }
  if (!day.started) {
    day.roman = text // "Luna:" 有时另起一行：罗马日期在它前一行
    continue
  }
  // 月龄表：19 个单字母（a b c d e f g h i k l m n p q r s t u）一行，数字行、大写字母行同理；
  // 字母行后面有时紧跟着首条正文（含装饰首字母）：先切掉前 19 个单字符记号
  const tokens = text.split(' ')
  if (tokens.length >= 19 && tokens.slice(0, 19).every(t => t.length === 1)) {
    text = tokens.slice(19).join(' ')
    if (!text)
      continue
  }
  if (tokens.length >= 11 && tokens.every(t => /^[A-Za-z0-9.]{1,2}$/.test(t)))
    continue
  const m = /^(\d+)\s?(\*)?\.\s*(.*)$/.exec(text)
  const last = day.entries.at(-1)
  if (m && Number(m[1]) > (last?.n ?? 0) && Number(m[1]) <= (last?.n ?? 0) + 3) {
    day.entries.push({ n: Number(m[1]), ...(m[2] ? { star: true } : {}), text: m[3], score })
  }
  else if (last) {
    last.text += ` ${text}`
    last.score = Math.min(last.score, score)
  }
  else {
    day.entries.push({ n: 1, text, score, noNumber: true })
  }
}
for (const d of days.values()) {
  for (const e of d.entries)
    e.text = e.text.replace(/(\p{L})-\s+(\p{Ll})/gu, '$1$2')
}
if (args.out)
  writeFileSync(args.out, JSON.stringify([...days.values()]))

// ---- 与现有 OCR 比较
let same = 0
const report = []
for (let month = 1; month <= 12; month++) {
  const current = JSON.parse(readFileSync(join(args.json, `${pad(month)}.json`), 'utf8')).days
  for (const [key, value] of Object.entries(current)) {
    const old = value.la?.entries.map(e => e.n) ?? []
    const fresh = days.get(key)?.entries.map(e => e.n) ?? []
    const onlyOld = old.filter(n => !fresh.includes(n))
    const onlyNew = fresh.filter(n => !old.includes(n))
    if (!days.has(key))
      report.push(`${key} paddle 没找到这一天`)
    else if (onlyOld.length || onlyNew.length)
      report.push(`${key} 现有 ${old.length} 条/paddle ${fresh.length} 条；仅现有：[${onlyOld}] 仅paddle：[${onlyNew}]`)
    else
      same++
  }
}
console.log(`paddle 解析 ${days.size} 天；编号集合与现有 OCR 完全一致 ${same} 天；不一致 ${report.length} 天`)
console.log(report.join('\n'))
