// node debug-page.mjs <ocrDir> <pdfPage...>  打印一页各行的高度、缩进、字宽
import fs from 'node:fs'
import path from 'node:path'
const [dir, ...pages] = process.argv.slice(2)
for (const p of pages) {
  const pg = JSON.parse(fs.readFileSync(path.join(dir, 'json', `p${String(p).padStart(4, '0')}.json`), 'utf8'))
  console.log('== pdf', p)
  for (const l of pg.lines) {
    const ws = (l.c ?? []).filter(([c]) => /[一-鿿]/.test(c)).map(([, a, b]) => b - a).sort((a, b) => a - b)
    const med = ws.length ? ws[Math.floor(ws.length / 2)] : 0
    console.log(`x0=${String(l.box[0]).padStart(4)} y0=${String(l.box[1]).padStart(4)} h=${l.box[3] - l.box[1]} w~${med} s=${l.s} ${l.t.slice(0, 40)}`)
  }
}
