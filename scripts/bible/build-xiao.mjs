// 萧静山《新经全集》解析结果 → 站内分片 public/data/biblia/xiao/<id>.json
// 输入是 scripts/bible-xiao/ 的输出（reconcile 后，人工核对后用 final-reviewed）。
// 用法：node scripts/bible/build-xiao.mjs <含 NN.json 的目录> [输出目录]
// 文件 NN.json 的卷序 = 目录里的 idx；站内 id 见 ID。发布前先看 docs/status/bible-xiao.md 的“上线前检查”。
import fs from 'node:fs'
import path from 'node:path'

const [src, out = 'public/data/biblia/xiao'] = process.argv.slice(2)
const ID = { 玛窦福音: 'mt', 玛尔谷福音: 'mc', 路加福音: 'lc', 若望福音: 'jo' }
fs.mkdirSync(out, { recursive: true })
for (const f of fs.readdirSync(src).filter((x) => /^\d\d\.json$/.test(x))) {
  const b = JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'))
  const id = ID[b.name]
  if (!id) continue
  // 末节里残留的“\n”续文是章末注释被误接过来的尾行（路加 15:32）：剪回最后一条注释
  for (const c of b.chapters) {
    const last = c.verses[c.verses.length - 1]
    const k = last?.text.indexOf('\n') ?? -1
    if (k >= 0) {
      const tail = last.text.slice(k + 1)
      last.text = last.text.slice(0, k)
      if (last.g) last.g = last.g.map(([s, e]) => [s, Math.min(e, k)]).filter(([s, e]) => e > s)
      if (c.notes.length) c.notes[c.notes.length - 1].text += '\n' + tail
      else c.notes.push({ a: null, b: null, text: tail })
      console.log('末节尾行并入注释', b.name, c.n, tail.slice(0, 12))
    }
  }
  const chapters = b.chapters
    .slice()
    .sort((x, y) => x.n - y.n)
    .map((c) => ({
      n: c.n,
      ...(c.title ? { title: c.title } : {}),
      verses: c.verses.map((v) => {
        // 换页处无节号的续文曾被接成“\n”：同一节内直接连上，小字区间随之前移
        let text = v.text
        let g = v.g
        if (text.includes('\n')) {
          const cuts = [...text].flatMap((ch, i) => (ch === '\n' ? [i] : []))
          g = g?.map(([s, e]) => [s - cuts.filter((i) => i < s).length, e - cuts.filter((i) => i < e).length])
          text = text.replace(/\n/g, '')
        }
        const o = { v: v.v, text }
        v = { ...v, g }
        if (v.h) o.h = v.h
        if (v.pb) o.pb = true
        if (v.g?.length) o.g = v.g
        return o
      }),
      notes: c.notes.map((n) => ({ a: n.a, b: n.b, text: n.text })),
    }))
  fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ id, name: b.name, chapters }))
  console.log(id, 'chapters', chapters.length, 'verses', chapters.reduce((s, c) => s + c.verses.length, 0), 'notes', chapters.reduce((s, c) => s + c.notes.length, 0))
}
