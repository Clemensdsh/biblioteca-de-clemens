// 逐词次的“义项缺口”体检（不耗模型 token）：
// 对每个实词（名/动/形/副/数），看词典里的简义与备注有没有出现在思高同节及前后各一节里；
// 没出现的词次记为“缺口”，按词元汇总，输出 TSV/JSON 供甄别或补义项。
// 用法：node scripts/bible/latin-sense-misses.mjs [输出前缀]   （读四福音全部章）
import fs from 'node:fs'

const out = process.argv[2] ?? 'Q:/Web-biblioteca/_sources/latin-gloss/sense-misses'
const dict = JSON.parse(fs.readFileSync('public/data/biblia/interlinear/la/dict.json', 'utf8'))
const CONTENT = new Set(['NOUN', 'VERB', 'ADJ', 'ADV', 'NUM'])
const STOP = new Set([...'的了是不一有在人他我你这那之而为以者所也就都与其于'])
const lem = new Map()
let tokens = 0
let miss = 0
for (const book of ['mt', 'mc', 'lc', 'jo']) {
  const sg = JSON.parse(fs.readFileSync(`public/data/biblia/sigao/${book}.json`, 'utf8'))
  const verseText = (c, v) => sg.chapters.find((x) => x.n === c)?.verses.find((x) => x.v === v)?.text ?? ''
  const xo = JSON.parse(fs.readFileSync(`public/data/biblia/xiao/${book}.json`, 'utf8'))
  const xText = (c, v) => xo.chapters.find((x) => x.n === c)?.verses.find((x) => x.v === v)?.text ?? ''
  const nCh = sg.chapters.length
  for (let c = 1; c <= nCh; c++) {
    const file = `public/data/biblia/interlinear/la/${book}/${c}.json`
    if (!fs.existsSync(file)) continue
    const ch = JSON.parse(fs.readFileSync(file, 'utf8'))
    for (const v of ch.verses) {
      const zh = [v.v - 1, v.v, v.v + 1].map((k) => verseText(c, k) + xText(c, k)).join('')
      for (const line of v.lines) {
        for (const t of line) {
          if (!CONTENT.has(t.p) || !/[A-Za-z]/.test(t.t)) continue
          const e = dict[t.l]
          if (!e) continue
          tokens++
          const forms = [e.g, ...(e.n ?? '').split(/[ ,，、；;（）()“”]/).filter((s) => /^[一-鿿]{1,4}$/.test(s))]
          const hit = forms.some((f) => (f.length <= 1 ? zh.includes(f) : [...f].some((ch) => !STOP.has(ch) && zh.includes(ch))))
          const r = lem.get(t.l) ?? { n: 0, miss: 0, ex: [] }
          r.n++
          if (!hit) {
            r.miss++
            miss++
            if (r.ex.length < 6) r.ex.push({ ref: `${book} ${c}:${v.v}`, t: t.t, la: line.map((x) => x.t).join(' '), zh: verseText(c, v.v) })
          }
          lem.set(t.l, r)
        }
      }
    }
  }
}
const rows = [...lem].filter(([, r]) => r.miss > 0).sort((a, b) => b[1].miss - a[1].miss)
console.log(`实词词次 ${tokens}，缺口词次 ${miss}（${((miss / tokens) * 100).toFixed(1)}%），词元 ${lem.size}，有缺口的词元 ${rows.length}`)
for (const th of [1, 2, 3, 5, 10]) console.log(`缺口≥${th} 的词元：${rows.filter(([, r]) => r.miss >= th).length}`)
fs.writeFileSync(`${out}.json`, JSON.stringify(rows.map(([l, r]) => ({ l, g: dict[l].g, n: dict[l].n ?? '', total: r.n, miss: r.miss, ex: r.ex })), null, 1))
fs.writeFileSync(`${out}.tsv`, ['词元\t简义\t备注\t总次数\t缺口\t示例(节 词形 | 思高)', ...rows.map(([l, r]) => [l, dict[l].g, dict[l].n ?? '', r.n, r.miss, r.ex.slice(0, 3).map((x) => `${x.ref} ${x.t} | ${x.zh.slice(0, 60)}`).join(' ‖ ')].join('\t'))].join('\n'))
for (const k of ['puer']) console.log(k, JSON.stringify(lem.get(k)?.ex?.map((x) => `${x.ref} ${x.t}`)), lem.get(k)?.n, lem.get(k)?.miss)


