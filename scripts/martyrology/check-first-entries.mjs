#!/usr/bin/env node
// 交叉检查：同一页分别用 200dpi 和 300dpi 的 paddle 识别，首条文本是否一致。
// 用法：node check-first-entries.mjs <paddle200-parsed.json> <paddle300-parsed.json> <键1,键2,…>
// 输出每天两遍首条的相似度（按字符的最长公共前缀 + 后缀占较短文本的比例，0–1）和两遍文本的开头。
import { readFileSync } from 'node:fs'

const [a, b, keys] = process.argv.slice(2)
const load = file => new Map(JSON.parse(readFileSync(file, 'utf8')).map(d => [d.key, d]))
const one = load(a)
const two = load(b)
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-zæœ]+/g, '')

// 最长公共子序列比例太慢，用“公共前缀 + 公共后缀”近似：两遍识别若一致，整段应几乎相同
function similarity(x, y) {
  const m = Math.min(x.length, y.length)
  let p = 0
  while (p < m && x[p] === y[p]) p++
  let s = 0
  while (s < m - p && x[x.length - 1 - s] === y[y.length - 1 - s]) s++
  return (p + s) / Math.max(x.length, y.length)
}

for (const key of keys.split(',')) {
  const x = one.get(key)?.entries[0]
  const y = two.get(key)?.entries[0]
  if (!x || !y) {
    console.log(key, '缺一遍结果')
    continue
  }
  const sim = similarity(norm(x.text), norm(y.text))
  console.log(`${key} 相似度 ${sim.toFixed(2)}  200: ${x.text.slice(0, 50)} | 300: ${y.text.slice(0, 50)}`)
}
