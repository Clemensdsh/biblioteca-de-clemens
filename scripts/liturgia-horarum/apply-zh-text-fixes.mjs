// 把 zh-text-fixes.json 里已核实的中文文字错误，整串替换进 public/data/liturgia-horarum/zh/<version>/**/*.json。幂等：已改过的不会再变。
// 用法：node scripts/liturgia-horarum/apply-zh-text-fixes.mjs [--check]    （--check 只报告还有多少处没改，不写文件）
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const ROOT = join(here, '..', '..', 'public', 'data', 'liturgia-horarum', 'zh')
const { fixes } = JSON.parse(readFileSync(join(here, 'zh-text-fixes.json'), 'utf8'))
const checkOnly = process.argv.includes('--check')

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walk(p)
    else if (name.endsWith('.json')) yield p
  }
}

let total = 0
for (const fix of fixes) {
  const dir = join(ROOT, fix.version)
  let files = 0
  let count = 0
  for (const p of walk(dir)) {
    const text = readFileSync(p, 'utf8')
    if (!text.includes(fix.find)) continue
    const n = text.split(fix.find).length - 1
    count += n
    files++
    if (!checkOnly) {
      const next = text.split(fix.find).join(fix.replace)
      JSON.parse(next) // 改后仍须是合法 JSON
      writeFileSync(p, next)
    }
  }
  console.log(`${fix.version}：“${fix.find}” → “${fix.replace}”：${checkOnly ? '尚未改' : '已改'} ${count} 处，${files} 个文件`)
  total += count
}
if (checkOnly && total) process.exitCode = 1
