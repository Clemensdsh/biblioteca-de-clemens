#!/usr/bin/env node
// 用 PaddleOCR 对 PDF 前部（短读经、祷词）重识别的页文本，抽查 frame.json 里拉丁文是否被 OCR 截断或丢字：
// 每段拉丁文取开头 40 个和结尾 40 个字符（去重音、去非字母），在 paddle 页文本的同样归一化串里找。
// 用法：node check-frame-ocr.mjs <frame.json> <paddle-front 目录>
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const [framePath, dir] = process.argv.slice(2)
const frame = JSON.parse(readFileSync(framePath, 'utf8'))
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/[^a-z]+/g, '')

let corpus = ''
for (const file of readdirSync(dir).filter(f => /^p\d+\.txt$/.test(f)).sort()) {
  for (const raw of readFileSync(join(dir, file), 'utf8').split(/\r?\n/)) {
    const m = /^\d\.\d\d \| (.*)$/.exec(raw)
    if (m && !/MARTYROLOGIUM ROMANUM/.test(m[1]))
      corpus += `${m[1].replace(/-$/, '')}${m[1].endsWith('-') ? '' : ' '}`
  }
}
const haystack = norm(corpus)

const texts = []
for (const r of frame.readings) {
  r.variants.forEach((v, k) => v.la && texts.push([`readings ${r.n}.${k}`, v.la]))
}
for (const p of frame.prayers.items)
  texts.push([`prayers ${p.n}`, p.la.join(' ')])
for (const m of frame.movable)
  m.la.forEach((text, k) => texts.push([`movable ${m.n}.${k}`, text]))
for (const o of [...frame.ordo.intra, ...frame.ordo.extra])
  o.la.forEach((text, k) => texts.push([`ordo ${o.n}.${k}`, text]))
for (const text of frame.luna.la)
  texts.push(['luna', text])

let ok = 0
const bad = []
for (const [label, text] of texts) {
  const n = norm(text)
  if (n.length < 60) {
    ok++
    continue
  }
  const head = haystack.includes(n.slice(0, 40))
  const tail = haystack.includes(n.slice(-40))
  if (head && tail)
    ok++
  else
    bad.push(`${label} 开头${head ? '✓' : '✗'} 结尾${tail ? '✓' : '✗'}  ${text.slice(0, 50)}…${text.slice(-30)}`)
}
console.log(`抽查 ${texts.length} 段拉丁文：首尾都能在 paddle 页文本里找到 ${ok} 段；找不到 ${bad.length} 段`)
console.log(bad.join('\n'))
