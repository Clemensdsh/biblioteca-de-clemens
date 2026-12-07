// 解析 out/rml1977/index-v<N>.md（各卷末尾 INDEX LECTIONUM 的 OCR 表）→ out/parsed/rml-index.json
//   [{vol, book, ch, verses, pages:[印刷页], raw}]；book 用与 parse-rml 相同的缩写（1Cor、Lc…）。
// 表格列：章 | 节 | （续节）| 页码；章号缺省沿用上一行。无法识别的标题/行写进 out/parsed/rml-index-unparsed.json。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const base = path.join(here, 'out', 'rml1977')
const P = path.join(here, 'out', 'parsed')

// 标题（OCR 噪声大，先小写、去括号、l/I 统一）→ 书卷缩写。序号在标题开头的数字。
const H = [
  [/^genes/, 'Gen'], [/^ex[o0c]/, 'Ex'], [/^leviti/, 'Lev'], [/^numer/, 'Num'], [/^deuter/, 'Deut'], [/^[il]osue/, 'Ios'], [/^[il]udic/, 'Iudic'],
  [/^ruth/, 'Ruth'], [/^samuel/, 'Sam'], [/^regum/, 'Reg'], [/^c.{0,3}r?onic|^paralip/, 'Chr'], [/^esdr/, 'Esd'], [/^nehem/, 'Neh'], [/^tobi/, 'Tob'],
  [/^[il]udith/, 'Iudit'], [/^esther/, 'Est'], [/^maccab|^mach/, 'Mac'], [/^[il]ob\b/, 'Iob'], [/^prover/, 'Prov'], [/^eccles(?!iastici)|^qohel/, 'Eccle'],
  [/^cantic/, 'Cant'], [/^sapient/, 'Sap'], [/^sirac|^ecclesiastici/, 'Sir'], [/^[il]sa[iíl]/, 'Is'], [/^[il]erem/, 'Ier'], [/^lament/, 'Lam'],
  [/^baruch/, 'Bar'], [/^ezech/, 'Ez'], [/^daniel/, 'Dan'], [/^[o0]see|^ose[ea]/, 'Os'], [/^[il]oel/, 'Ioel'], [/^amos/, 'Am'], [/^abdi/, 'Abd'],
  [/^[il]on[aeí]/, 'Ion'], [/^mich/, 'Mich'], [/^nahum/, 'Nah'], [/^habac/, 'Hab'], [/^sophon/, 'Soph'], [/^agg/, 'Agg'], [/^zachar/, 'Zac'], [/^malach/, 'Mal'],
  [/^matth|^matt[wv]/, 'Mt'], [/^marc/, 'Mc'], [/^luca/, 'Lc'], [/^[il]o[ao]nn[ei]s?\b|^[il]o?anne|^[jl][o0]anne|^fo?anne|^[il]o[ao]nn/, 'Io'],
  [/^actus/, 'Act'], [/^ad roman/, 'Rom'], [/^ad cor|^ad c[o0]r/, 'Cor'], [/^ad galat/, 'Gal'], [/^ad ephes/, 'Eph'], [/^ad p.{0,3}l.{0,3}pp/, 'Phil'],
  [/^ad coloss/, 'Col'], [/^ad thes/, 'Thess'], [/^ad tim/, 'Tim'], [/^ad tit/, 'Tit'], [/^ad philem/, 'Philem'], [/^ad hebr|^ad hebr/, 'Hebr'],
  [/^[il]a[ce]obus|^[il]ac/, 'Iac'], [/^petri/, 'Petr'], [/^[il]ud[ae]\b/, 'Iud'], [/^apocal/, 'Ap'],
]
const ORDBOOKS = new Set(['Cor', 'Thess', 'Tim', 'Petr', 'Io', 'Sam', 'Reg', 'Chr', 'Mac'])
const isPages = s => /^[\d\s,.]+$/.test(s) && /\d/.test(s) && s.split(',').every(t => { const d = t.replace(/\s+/g, ''); return d === '' || d === '.' || /^\d{1,4}$/.test(d) })
const toPages = s => s.split(',').map(t => t.replace(/[\s.]+/g, '')).filter(Boolean).map(Number)

function bookOf(headRaw) {
  let h = headRaw.replace(/[#\[\]()*]/g, '').trim().toLowerCase().replace(/^\s*|\s*$/g, '')
  const m = h.match(/^([123])\s+(.*)$/)
  const ord = m ? Number(m[1]) : null
  if (m) h = m[2]
  for (const [re, code] of H) if (re.test(h)) return ORDBOOKS.has(code) && ord ? ord + code : (code === 'Io' && !ord ? 'Io' : code)
  return null
}

const entries = [], unparsed = []
for (const vol of [1, 2, 3, 4]) {
  const f = path.join(base, `index-v${vol}.md`)
  const L = fs.readFileSync(f, 'utf8').split('\n')
  let book = null, ch = null
  for (const [i, raw] of L.entries()) {
    const t = raw.trim()
    if (!t) continue
    if (/^<!--/.test(t)) continue
    if (/^#/.test(t)) {
      if (/index lectionum/i.test(t)) continue // 页眉
      const b = bookOf(t.replace(/^#+\s*/, ''))
      if (b) { book = b; ch = null } else unparsed.push({ vol, line: i + 1, why: '标题未识别', t })
      continue
    }
    if (!t.startsWith('|')) { if (/\S/.test(t) && !/^\d{3,4}$/.test(t)) unparsed.push({ vol, line: i + 1, why: '非表格行', t }); continue }
    if (/^\|[-\s|:]+\|?$/.test(t)) continue
    const cells = t.split('|').slice(1, t.endsWith('|') ? -1 : undefined).map(s => s.trim())
    if (!book) { unparsed.push({ vol, line: i + 1, why: '无书卷', t }); continue }
    // 页码＝最后一个非空格；其余为章/节
    let k = cells.length - 1
    while (k >= 0 && (cells[k] === '' || cells[k] === '.')) k--
    if (k < 0) continue
    let pages = []
    let pre
    if (isPages(cells[k]) && k >= 1 && !/-/.test(cells[k])) { pages = toPages(cells[k]); pre = cells.slice(0, k) } else pre = cells.slice(0, k + 1)
    pre = pre.filter(c => c !== '' && c !== '.')
    if (!pre.length) { unparsed.push({ vol, line: i + 1, why: '无章节', t }); continue }
    let verses
    const m0 = pre[0].match(/^(\d{1,3})\s+(\S.*)$/)
    if (/^\d{1,3}$/.test(pre[0]) && pre.length >= 2) { ch = Number(pre[0]); verses = pre.slice(1).join(' ') }
    else if (m0) { ch = Number(m0[1]); verses = [m0[2], ...pre.slice(1)].join(' ') }
    else verses = pre.join(' ')
    if (ch == null) { unparsed.push({ vol, line: i + 1, why: '无章号', t }); continue }
    if (!pages.length) unparsed.push({ vol, line: i + 1, why: '无页码', t })
    entries.push({ vol, book, ch, verses, pages, raw: t })
  }
}
fs.writeFileSync(path.join(P, 'rml-index.json'), JSON.stringify(entries))
fs.writeFileSync(path.join(P, 'rml-index-unparsed.json'), JSON.stringify(unparsed, null, 1))
const by = {}
for (const e of entries) by[e.vol + ':' + e.book] = (by[e.vol + ':' + e.book] || 0) + 1
console.log('条目', entries.length, '无法解析', unparsed.length)
for (const v of [1, 2, 3, 4]) console.log('vol' + v, Object.entries(by).filter(([k]) => k.startsWith(v + ':')).map(([k, n]) => k.slice(2) + n).join(' '))
const why = {}
for (const u of unparsed) why[u.why] = (why[u.why] || 0) + 1
console.log(why)
console.log(unparsed.filter(u => u.why === '标题未识别').map(u => u.vol + ':' + u.t).join(' | '))
