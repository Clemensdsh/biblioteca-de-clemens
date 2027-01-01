// 不耗模型 token 的逐词数据体检：用规则与中文译本做交叉检查，给出出错率估计与“可疑清单”。
// 用法：node scripts/bible/latin-audit.mjs <卷id> <起章> <止章> [输出 json]
// 检查项：
//  1 介词—名词格：介词后的第一个有格的实词，格是否在该介词允许的格里（违例＝词形标注或介词词元有误）
//  2 形容词/限定词—名词一致：紧邻的“形容词/限定词 + 名词”性数格是否一致（中性复数、主宾同形按宽松处理）
//  3 释义命中率：释义（及备注里的义项）是否出现在思高或萧译同一节里。逐词元统计，命中率低的多半要改。
import fs from 'node:fs'

const [book, c0, c1, outFile] = process.argv.slice(2)
const dict = JSON.parse(fs.readFileSync('public/data/biblia/interlinear/la/dict.json', 'utf8'))
const read = (v) => {
  try {
    return JSON.parse(fs.readFileSync(`public/data/biblia/${v}/${book}.json`, 'utf8'))
  }
  catch {
    return null
  }
}
const sg = read('sigao')
const xo = read('xiao')
const verseText = (b, c, v) => b?.chapters.find((x) => x.n === c)?.verses.find((x) => x.v === v)?.text ?? ''

const PREP = {
  a: ['Abl'], ab: ['Abl'], abs: ['Abl'], de: ['Abl'], e: ['Abl'], ex: ['Abl'], cum: ['Abl'], sine: ['Abl'], pro: ['Abl'], prae: ['Abl'], coram: ['Abl'],
  in: ['Abl', 'Acc'], sub: ['Abl', 'Acc'], super: ['Abl', 'Acc'],
  ad: ['Acc'], per: ['Acc'], ante: ['Acc'], post: ['Acc'], contra: ['Acc'], inter: ['Acc'], propter: ['Acc'], circa: ['Acc'], iuxta: ['Acc'],
  secundum: ['Acc'], supra: ['Acc'], trans: ['Acc'], ob: ['Acc'], apud: ['Acc'], ultra: ['Acc'], intra: ['Acc'], extra: ['Acc'], juxta: ['Acc'],
}
const feat = (m, k) => m?.match(new RegExp(`${k}=(\\w+)`))?.[1]

const stats = { prep: { n: 0, bad: 0 }, agree: { n: 0, bad: 0 }, tokens: 0 }
const badPrep = []
const badAgree = []
const lem = new Map() // 词元 → {n, hit, miss:[ref]}
for (let c = +c0; c <= +c1; c++) {
  const ch = JSON.parse(fs.readFileSync(`public/data/biblia/interlinear/la/${book}/${c}.json`, 'utf8'))
  for (const v of ch.verses) {
    // 思高与武加大的节序偶有出入（如真福八端），所以取前后各一节一起比
    const zh = [v.v - 1, v.v, v.v + 1].map((k) => verseText(sg, c, k) + verseText(xo, c, k)).join('')
    for (const line of v.lines) {
      line.forEach((t, i) => {
        if (t.p === 'PUNCT') return
        stats.tokens++
        // 1 介词—名词格
        const allowed = t.p === 'ADP' ? PREP[t.l.toLowerCase()] : null
        if (allowed) {
          const nx = line.slice(i + 1, i + 5).find((x) => feat(x.m, 'Case') && ['NOUN', 'PROPN', 'PRON', 'ADJ', 'DET', 'NUM'].includes(x.p))
          if (nx) {
            stats.prep.n++
            if (!allowed.includes(feat(nx.m, 'Case'))) {
              stats.prep.bad++
              badPrep.push(`${c}:${v.v} ${t.t} ${nx.t}(${nx.l} ${feat(nx.m, 'Case')}) ${line.map((x) => x.t).join(' ').slice(0, 70)}`)
            }
          }
        }
        // 2 形容词/限定词 + 紧邻名词
        const nx = line[i + 1]
        if ((t.p === 'ADJ' || t.p === 'DET') && nx && nx.p === 'NOUN' && feat(t.m, 'Case') && feat(nx.m, 'Case')) {
          stats.agree.n++
          const g1 = feat(t.m, 'Gender')
          const g2 = feat(nx.m, 'Gender')
          const n1 = feat(t.m, 'Number')
          const n2 = feat(nx.m, 'Number')
          const c1_ = feat(t.m, 'Case')
          const c2_ = feat(nx.m, 'Case')
          const caseOk = c1_ === c2_ || (['Nom', 'Acc', 'Voc'].includes(c1_) && ['Nom', 'Acc', 'Voc'].includes(c2_) && (g1 === 'Neut' || g2 === 'Neut'))
          if (!(caseOk && (!g1 || !g2 || g1 === g2) && (!n1 || !n2 || n1 === n2))) {
            stats.agree.bad++
            badAgree.push(`${c}:${v.v} ${t.t}(${t.m?.replace(/\|/g, ' ')}) + ${nx.t}(${nx.m?.replace(/\|/g, ' ')})`)
          }
        }
        // 3 释义命中率
        if (t.p === 'PROPN' || !/[A-Za-z]/.test(t.t)) return
        const e = dict[t.l]
        if (!e) return
        const forms = [e.g, ...(e.n ?? '').split(/[ ,，、；;（）()“”]/).filter((s) => /^[一-鿿]{1,4}$/.test(s))]
        const hit = forms.some((f) => f.replace(/…/g, '').split('').some((_, k, a) => f.length <= 2 ? zh.includes(f) : zh.includes(f.slice(0, 2))))
        const r = lem.get(t.l) ?? { n: 0, hit: 0, miss: [], ex: `${c}:${v.v} ${line.map((x) => x.t).join(' ')}`, zh: verseText(sg, c, v.v) }
        r.n++
        if (hit) r.hit++
        else if (r.miss.length < 2) r.miss.push(`${c}:${v.v}`)
        lem.set(t.l, r)
      })
    }
  }
}
const low = [...lem].filter(([, r]) => r.hit / r.n < 0.34 && r.n >= 1).sort((a, b) => b[1].n - a[1].n)
const pct = (o) => (o.n ? `${((o.bad / o.n) * 100).toFixed(1)}%（${o.bad}/${o.n}）` : '无')
console.log(`词数 ${stats.tokens}；介词—名词格违例 ${pct(stats.prep)}；形容词/限定词—名词不一致 ${pct(stats.agree)}`)
console.log(`释义命中率低的词元 ${low.length} / ${lem.size}`)
if (outFile) {
  // 给审核者的 TSV：命中率低的词元在前，同组内按出现次数多到少
  const rows = [...lem].sort((a, b) => (a[1].hit / a[1].n < 0.34 ? 0 : 1) - (b[1].hit / b[1].n < 0.34 ? 0 : 1) || b[1].n - a[1].n)
  const head = ['词元', '简义', '备注', '次数', '命中', '用例(拉丁)', '同节思高'].join('\t')
  fs.writeFileSync(outFile.replace(/\.json$/, '.tsv'), [head, ...rows.map(([l, r]) => [l, dict[l].g, dict[l].n ?? '', r.n, r.hit, r.ex, r.zh].join('\t'))].join('\n'))
}
const report = { stats, badPrep, badAgree, lowHit: low.map(([l, r]) => ({ l, g: dict[l].g, n: r.n, hit: r.hit, miss: r.miss })) }
if (outFile) fs.writeFileSync(outFile, JSON.stringify(report, null, 1))
console.log('-- 介词违例示例', badPrep.slice(0, 8).join('\n   '))
console.log('-- 一致性违例示例', badAgree.slice(0, 8).join('\n   '))
