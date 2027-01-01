// node find-lines.mjs <ocrDir> <regex>  列出 OCR 行中匹配的页与行（调试用）
import fs from 'node:fs'
import path from 'node:path'
const [dir, re] = process.argv.slice(2)
const rx = new RegExp(re)
for (const f of fs.readdirSync(path.join(dir, 'json')).sort()) {
  const pg = JSON.parse(fs.readFileSync(path.join(dir, 'json', f), 'utf8'))
  for (const l of pg.lines) if (rx.test(l.t.replace(/\s+/g, ''))) console.log(f.slice(1, 5), `x0=${l.box[0]} y0=${l.box[1]} h=${l.box[3] - l.box[1]}`, l.t.slice(0, 40))
}
