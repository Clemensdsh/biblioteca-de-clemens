// 比较“Marker 旧基线”与当前 readings 的拉丁匹配：丢了哪些键、新增哪些键、匹配类型/出处变了哪些。旧基线在 out/readings-marker-backup/（2026-12-08 切换 Paddle 前备份）。用法：node scripts/missale/rml-paddle-compare.mjs
import fs from 'node:fs'
const NEW = '../../public/data/missale/proper/readings/', OLD = 'out/readings-marker-backup/'
const load = dir => { const m = {}; for (const f of fs.readdirSync(dir)) { if (!f.endsWith('.json') || /^(index|report|passion)\.json$/.test(f)) continue; Object.assign(m, JSON.parse(fs.readFileSync(dir + f, 'utf8'))) } return m }
const A = load(OLD), B = load(NEW)
const lost = [], gained = [], changed = []
for (const k of Object.keys(A)) {
  const a = A[k]?.la, b = B[k]?.la
  if (a && !b) lost.push(k + ' (' + a.match + ' ' + a.ref + ')')
  else if (!a && b) gained.push(k + ' (' + b.match + ' ' + b.ref + ')')
  else if (a && b && (a.match !== b.match || a.ref !== b.ref)) changed.push(`${k}: ${a.match} ${a.ref} → ${b.match} ${b.ref}`)
}
console.log('旧有拉丁而新无：', lost.length); console.log(lost.join('\n'))
console.log('新有旧无：', gained.length); console.log(gained.slice(0, 40).join('\n'))
console.log('匹配类型或出处变了：', changed.length); console.log(changed.slice(0, 60).join('\n'))
