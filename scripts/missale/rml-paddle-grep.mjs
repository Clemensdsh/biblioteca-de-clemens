// 在 Paddle 整卷结果里按正则找行（全部满足）：node scripts/missale/rml-paddle-grep.mjs "正则1" ["正则2" …]  输出 vol:页 x y 文字
import fs from 'node:fs'
const pats = process.argv.slice(2).map(p => new RegExp(p, 'i'))
for (const v of [1, 2, 3, 4]) for (const line of fs.readFileSync(`out/paddle/vol${v}.jsonl`, 'utf8').split('\n').filter(Boolean)) {
  const d = JSON.parse(line)
  for (const r of d.rows) if (pats.every(p => p.test(r.t))) console.log(`vol${v}:${d.p} x${r.x0} y${r.y0} ${r.t.slice(0, 100)}`)
}
