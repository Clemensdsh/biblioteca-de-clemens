#!/usr/bin/env node
// 检查前端打包产物里没有 @hebcal 的代码（@hebcal/core 是 GPL，只允许在 scripts/siddur/build-readings.mjs 里用）。
//
//   pnpm run build && node scripts/siddur/check-bundle.mjs [dist]
//
// 做法：取几段 hebcal 源码里才有的字符串（压缩后仍会保留的字面量），先确认它们确实出现在
// node_modules 里 hebcal 自己的打包文件中（对照组），再在 dist 下所有 .js/.mjs 文件里搜索。
// 只搜 JS：public/data/siddur/*.json 里本来就有节日名，那是数据，不是代码。
import fs from 'node:fs'
import path from 'node:path'

const dist = path.resolve(process.argv[2] || 'dist')
const MARKERS = ['@hebcal', 'Shabbat Mevarchim', 'Erev Rosh Hashana', 'Vezot Haberakhah', 'fullkriyah']

function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory())
      return jsFiles(p)
    return /\.m?js$/.test(e.name) ? [p] : []
  })
}

// 对照组：每个标记至少出现在 hebcal 的一个打包文件里
const hebcal = [...jsFiles(path.resolve('node_modules/@hebcal/core/dist')), ...jsFiles(path.resolve('node_modules/@hebcal/leyning/dist'))]
  .map(f => fs.readFileSync(f, 'utf8'))
for (const m of MARKERS) {
  if (!hebcal.some(s => s.includes(m))) {
    console.error(`对照组失败：hebcal 打包文件里找不到“${m}”，标记需要更新`)
    process.exit(1)
  }
}

if (!fs.existsSync(dist)) {
  console.error(`没有 ${dist}，先运行 pnpm run build`)
  process.exit(1)
}
const files = jsFiles(dist)
const hits = []
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8')
  for (const m of MARKERS) {
    if (s.includes(m))
      hits.push(`${path.relative(dist, f)}: ${m}`)
  }
}
console.log(`搜索了 ${files.length} 个 JS 文件，标记：${MARKERS.join('、')}`)
if (hits.length) {
  console.error(`发现 hebcal 代码：\n${hits.join('\n')}`)
  process.exit(1)
}
console.log('未发现 hebcal 代码')
