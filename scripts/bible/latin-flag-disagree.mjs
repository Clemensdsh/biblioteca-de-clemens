// 重算“两个模型意见不一致”的标记 u：只保留对学习者有影响的不一致，去掉表示法差异造成的假不一致。
// 输入：public/data/biblia/interlinear/la/<卷>/<章>.json（lg，主标注）与另一套 md 标注（默认 _sources/latin-gloss/md）
// 用法：node scripts/bible/latin-flag-disagree.mjs [md 目录] [卷id ...]
// 规则（一侧没有的特征不算不一致）：
//   格、数、时、式、语态、动词形式：两边都有且不同 → u
//   性：两边都有且不同，且不是专名 → u（lg 给专名标性、md 不标，是表示法差异）
//   人称：忽略（lg 用 PronType，md 用 Person，表示法不同）
//   词性：只有“大类”不同才算（名/动/形/代/限定/副/介/连词等），ADV↔PART、NOUN↔PROPN、DET↔PRON 之类的互换不算
//   词元：只是 u/v、i/j、-us/-um 等拼写变体不算；词元完全不同才算（此处只比较去掉 u v i j 后是否相同）
import fs from 'node:fs'

const mdDir = process.argv[2] ?? 'Q:/Web-biblioteca/_sources/latin-gloss/md'
const ids = process.argv.slice(3).length ? process.argv.slice(3) : ['mt', 'mc', 'lc', 'jo']
const books = JSON.parse(fs.readFileSync('public/data/biblia/vulgata/books.json', 'utf8')).books
const fm = (m) => Object.fromEntries((m ?? '').split('|').filter(Boolean).map((x) => x.split('=')))
const MINOR = [['ADV', 'PART'], ['NOUN', 'PROPN'], ['DET', 'PRON'], ['ADJ', 'DET'], ['ADJ', 'NOUN'], ['ADJ', 'PROPN'], ['AUX', 'VERB'], ['ADP', 'ADV'], ['CCONJ', 'SCONJ'], ['ADV', 'SCONJ'], ['ADV', 'CCONJ'], ['PART', 'CCONJ'], ['INTJ', 'ADV'], ['INTJ', 'PART'], ['INTJ', 'X']]
const minorPair = (a, b) => MINOR.some(([x, y]) => (a === x && b === y) || (a === y && b === x))
const canon = (l) => l.toLowerCase().replace(/[uvij]/g, 'i').replace(/(us|um|a)$/, '')
const stat = { tokens: 0, u: 0, why: {} }
for (const id of ids) {
  const nCh = books.find((b) => b.id === id).chapters
  for (let c = 1; c <= nCh; c++) {
    const file = `public/data/biblia/interlinear/la/${id}/${c}.json`
    const a = JSON.parse(fs.readFileSync(file, 'utf8'))
    const b = JSON.parse(fs.readFileSync(`${mdDir}/${id}/${c}.json`, 'utf8'))
    for (const v of a.verses) {
      const bv = b.verses.find((x) => x.v === v.v)
      v.lines.forEach((ln, li) => {
        const seen = {}
        ;(bv?.lines[li] ?? []).forEach((o) => (seen[o.t] ??= []).push(o))
        const used = {}
        for (const t of ln) {
          delete t.u
          if (t.p === 'PUNCT' || t.p === 'SPACE') continue
          stat.tokens++
          const k = (used[t.t] ??= 0)
          used[t.t]++
          const o = (seen[t.t] ?? [])[k]
          if (!o) continue
          const why = []
          if (t.p !== o.p && !minorPair(t.p, o.p)) why.push('词性')
          if (canon(t.l) !== canon(o.l) && t.p !== 'PROPN') why.push('词元')
          const fa = fm(t.m)
          const fb = fm(o.m)
          for (const key of ['Case', 'Number', 'Tense', 'Mood', 'Voice', 'VerbForm']) if (fa[key] && fb[key] && fa[key] !== fb[key]) why.push(key)
          if (fa.Gender && fb.Gender && fa.Gender !== fb.Gender && t.p !== 'PROPN') why.push('Gender')
          if (why.length) {
            t.u = 1
            stat.u++
            for (const w of why) stat.why[w] = (stat.why[w] ?? 0) + 1
          }
        }
      })
    }
    fs.writeFileSync(file, JSON.stringify(a))
  }
}
console.log(`词次 ${stat.tokens}；标 u ${stat.u}（${((stat.u / stat.tokens) * 100).toFixed(1)}%）`)
console.log(Object.entries(stat.why).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k}:${n}`).join('  '))
