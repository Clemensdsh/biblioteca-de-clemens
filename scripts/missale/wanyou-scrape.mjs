// 万有真原“弥撒及读经”抓取：node scripts/missale/wanyou-scrape.mjs [起 YYYY-MM-DD] [止 YYYY-MM-DD]
// 页面 https://www.wanyouzhenyuan.cn/index.php?m=daily&stype=mass&date=…
// 只存正文块原始 HTML（<h3>礼仪日名</h3> 起，到 <hr/> 止）到 scripts/missale/out/wanyou/<日期>.html，可续跑；解析另做。
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const out = join(dirname(fileURLToPath(import.meta.url)), 'out', 'wanyou')
mkdirSync(out, { recursive: true })
const [from = '2024-12-01', to = '2027-12-31'] = process.argv.slice(2)
const sleep = ms => new Promise(r => setTimeout(r, ms))
const days = []
for (let d = new Date(from + 'T00:00:00Z'); d <= new Date(to + 'T00:00:00Z'); d = new Date(d.getTime() + 86400000)) days.push(d.toISOString().slice(0, 10))

let done = 0, fail = 0, empty = 0
async function one(d) {
  const f = join(out, d + '.html')
  if (existsSync(f)) return
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(`https://www.wanyouzhenyuan.cn/index.php?m=daily&stype=mass&date=${d}`, { headers: { 'User-Agent': 'Mozilla/5.0' } })
      if (!r.ok) throw new Error('HTTP ' + r.status)
      const html = await r.text()
      const i = html.search(/<h3[^>]*>/)
      const j = html.indexOf('<hr/>', i)
      if (i < 0 || j < 0 || !html.includes('<strong>')) { empty++; writeFileSync(f, '<!-- 无内容 -->\n'); return }
      writeFileSync(f, html.slice(i, j) + '\n')
      done++
      return
    } catch (e) {
      if (attempt === 3) { fail++; console.log(d, '失败', e.message) } else await sleep(1500 * attempt)
    }
  }
}
const queue = days.slice()
async function worker() {
  while (queue.length) { await one(queue.shift()); await sleep(350); if ((done + empty) % 50 === 0 && done + empty) console.log(`已抓 ${done}，空 ${empty}，失败 ${fail}，剩 ${queue.length}`) }
}
await Promise.all([worker(), worker()])
console.log(`完成：新抓 ${done}，空 ${empty}，失败 ${fail}`)
