// 读经装配：中文语料（万有真原/台湾）每日的读经一/二、答唱咏、福音前欢呼、福音 ↔ 拉丁（1977 年 Missale Romanum cum lectionibus 的 Marker OCR，rml-blocks.json）。
// 产出 public/data/missale/proper/readings/（格式见 features/missale/readings.ts 文件头）：
//   days/<年>.json   日期 → { wanyou?: [{n?, s:[{slot,key}]}], taiwan?: [...] }   中文各自的当日列表（移日/地区礼仪已在其中）
//   index.json       出处键 → 文件组
//   <组>.json        出处键 → { la?, zh:{wanyou?,taiwan?} }；组＝书卷缩写 | ps | al
//   report.json      统计（拉丁匹配：strict 出处全同 / loose 仅章首节同 / nums 仅数字同（欢呼）/ 无）
// 用法：node --experimental-transform-types --no-warnings scripts/missale/build-readings.mjs [起 止]   （默认 2021-01-01 至 2036-12-31）
// 只收有拉丁匹配或有中文的键；拉丁匹配多个候选时取 OCR 可疑符号最少者（并记 dup）。拉丁文本是 OCR 原样，错字另在后处理里按候选清单复核（suspect 字段暂记符号数）。
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cn, nums, zhReading } from './refs.mjs'
import { parseLongShort } from '../../features/missale/readings.ts'

const here = dirname(fileURLToPath(import.meta.url))
const parsed = n => JSON.parse(readFileSync(join(here, 'out', 'parsed', n), 'utf8'))
const OUT = join(here, '..', '..', 'public', 'data', 'missale', 'proper', 'readings')
const [FROM = '2021-01-01', TO = '2036-12-31'] = process.argv.slice(2).filter(a => !a.startsWith('--'))

// 优先用错字纠正后的块（rml-spell.mjs 产出，原词记在块的 fixes 里）；没有则用 OCR 原样
const blocks = (() => { try { return parsed('rml-blocks-fixed.json') } catch { return parsed('rml-blocks.json') } })()
const SOURCES = { wanyou: parsed('wanyou.json'), taiwan: parsed('taiwan.json') }

// ---- 拉丁索引 ----
const oddness = (b) => {
  const text = [...(b.paras || []), ...(b.lines || []), ...(b.verse || []), b.refrain || '', ...(b.stanzas || []).flatMap(s => s.lines)].join(' ')
  return (text.match(/[^\p{L}\s,.;:?!«»"'()\-—–*·]/gu) || []).length
}
const textLen = b => [...(b.paras || []), ...(b.lines || [])].join('').length + (b.stanzas || []).flatMap(s => s.lines).join('').length
// 同一篇读经常出现在多处（平日、主日、圣人日各一份）：先排除被页界截断（truncated）的副本，再取 OCR 可疑符号最少、最长者
const best = list => list.slice().sort((a, b) => (a.truncated ? 1 : 0) - (b.truncated ? 1 : 0) || oddness(a) - oddness(b) || textLen(b) - textLen(a))[0]

const idx = { strict: new Map(), loose: new Map(), tail: new Map(), psalm: new Map(), psalmNo: new Map(), alleluia: new Map() }
const push = (m, k, b) => { (m.get(k) || m.set(k, []).get(k)).push(b) }
for (const b of blocks) {
  if ((b.kind === 'reading' || b.kind === 'gospel') && b.book && b.ref) {
    const ns = nums(b.ref, true)
    if (ns.length < 2) continue
    push(idx.strict, `${b.book}|${ns.join('.')}`, b)
    push(idx.loose, `${b.book}|${ns.slice(0, 2).join('.')}`, b)
    push(idx.tail, `${b.book}|${ns.slice(1).join('.')}`, b)
  }
  if (b.kind === 'psalm' && b.ref) {
    const ns = nums(b.ref, true)
    if (ns.length >= 2) push(idx.psalm, `${ns[0]}|${ns[1]}`, { ...b, _ns: ns })
    if (ns.length >= 1) push(idx.psalmNo, `${ns[0]}`, b)
  }
  if ((b.kind === 'alleluia' || b.kind === 'versus') && b.ref) {
    const ns = nums(b.ref, true)
    if (ns.length >= 2) push(idx.alleluia, ns.join('.'), b)
  }
}

function latinPayload(b, match) {
  const o = { head: b.head ?? '', ref: b.ref, match, vol: b.vol, chunk: b.chunk }
  if (b.incipit) o.incipit = b.incipit
  if (b.kind === 'psalm') { o.rref = b.rref; o.refrain = b.refrain; o.stanzas = b.stanzas }
  else if (b.verse) { o.refrain = b.refrain; o.verse = b.verse }
  else if (b.kind === 'alleluia' || b.kind === 'versus') o.lines = b.lines
  else o.paras = b.paras
  if (b.fixes?.length) o.fixes = b.fixes
  if (b.refFrom) o.refFrom = b.refFrom
  if (b.truncated) o.truncated = true
  o.suspect = oddness(b)
  return o
}

// ---- 节号范围匹配（range）：中文与拉丁（1977 版）对同一篇读经的起止节有时划得不同（Eph 1,17-23 ↔ 1,15-23；Lc 7,18-23 ↔ 7,19-23）----
// 只看首章：把两边出处化成“章 + 节集合”，Jaccard 相似度 ≥0.75，且最佳明显优于第二名才收；仍标 range，页面提示请核对。
// 节号重叠 ≠ 同一篇（Lc 2,21-24 圣名 与 Lc 2,22-35 献主 是两个庆日），所以阈值要严，且长度比不能悬殊。
function latinVerseSet(ref) {
  const s = (ref || '').replace(/\s+/g, ' ').replace(/[a-cA-C](?=\s*[-–.;,]|\s|$)/g, '').trim()
  const m = /^(\d{1,3})\s*[,']\s*(.*)$/.exec(s)
  if (!m) return null
  const set = new Set()
  for (const part of m[2].split(/;/)[0].split(/\.|\bet\b/)) {
    const r = /^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/.exec(part)
    if (r) { const a = +r[1], b = r[2] ? +r[2] : a; for (let v = a; v <= Math.min(b, a + 80); v++) set.add(v) }
  }
  return set.size ? { ch: +m[1], set } : null
}
function zhVerseSet(header) {
  const s = (header || '').replace(/^(恭读|恭讀)/, '').replace(/：/g, ':')
  const i = s.search(/[\d一二三四五六七八九十廿卅〇Ο]/)
  if (i < 0) return null
  const body = s.slice(i).replace(/[a-cA-C]/g, '').replace(/\s+/g, '')
  const m = /^([\d一二三四五六七八九十廿卅〇Ο]+):(.*)$/.exec(body)
  if (!m) return null
  const set = new Set()
  for (const part of m[2].split(/;/)[0].split(',')) {
    const r = /^(\d+)(?:-(\d+))?$/.exec(part.split(':')[0])
    if (r) { const a = +r[1], b = r[2] ? +r[2] : a; for (let v = a; v <= Math.min(b, a + 80); v++) set.add(v) }
  }
  return set.size ? { ch: nums(m[1] + ':1', false)[0], set } : null
}
const byBook = new Map()
for (const b of blocks) if ((b.kind === 'reading' || b.kind === 'gospel') && b.book && b.ref) { const v = latinVerseSet(b.ref); if (v) push(byBook, b.book, { b, v }) }
function rangeMatch(book, intro) {
  const z = zhVerseSet(intro)
  if (!z || z.set.size < 3) return null
  const scored = (byBook.get(book) || []).filter(x => x.v.ch === z.ch).map((x) => {
    let inter = 0
    for (const v of z.set) if (x.v.set.has(v)) inter++
    return { x, j: inter / (z.set.size + x.v.set.size - inter) }
  }).sort((a, b) => b.j - a.j)
  if (!scored.length || scored[0].j < 0.75) return null
  if (scored[1] && scored[1].j > scored[0].j - 0.1 && scored[1].x.b.ref !== scored[0].x.b.ref) return null
  return scored[0].x.b
}

// ---- 答唱咏/圣歌匹配（按“书卷 + 咏号/章 + 节集合”）----
// 拉丁读经集的答唱咏位置既有圣咏（Ps 71, 1-2. 7-8…）也有圣歌（Is 12, 2-6；Lc 1, 46-55；Dan 3, 57…）。中文出处的写法很多：
//   “咏七二(71):7; 2,7-8,12-13,17”（括号内＝武加大编号，分号前是叠句所在节）、“詠七一7, 2, 7-8”（台湾）、“8:4-9”（无“咏”字）、
//   “若6:69; 咏一九(18):8-11”（叠句出处在前）、“依12:2-6”“路1:46-55”“達三52, 53”（圣歌，书名简称）。
const ZH_CANT = { 路: 'Lc', 依: 'Is', 达: 'Dan', 達: 'Dan', 申: 'Deut', 出: 'Ex', 多: 'Tob', 耶: 'Ier', 撒上: '1Sam', 友: 'Iudit', 编上: '1Chr', 纳: 'Ion', 哈: 'Hab', 欧: 'Os', 智: 'Sap', 德: 'Sir', 厄: 'Ez' }
const ZHNUM = '一二三四五六七八九十廿卅百零〇Ο'
const numOf = s => /^\d+$/.test(s) ? +s : cn(s)
// 节号后的字母后缀（4 bc、5 ab、7 be〔bc 的 OCR 变形〕、25-27 a）：紧跟数字、后面是分隔符/et/下一个数字的 1–3 个字母，整段去掉
const stripVerseLetters = s => s.replace(/(?<=\d)\s*[a-hA-H]{1,3}(?=\s*(?:[.\-–,;]|$)|\s+(?:et\b|\d))/g, '')
function expandVerses(text, sep) {
  const set = new Set()
  for (const part of text.split(sep)) {
    const r = /^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/.exec(part)
    if (r) { const a = +r[1], b = r[2] ? +r[2] : a; for (let v = a; v <= Math.min(b, a + 160); v++) set.add(v) }
  }
  return set
}
function parsePsalmLikeZh(ref) {
  let s = (ref || '').trim().replace(/：/g, ':').replace(/[（]/g, '(').replace(/[）]/g, ')')
  if (!s) return null
  // 台湾本把 0 写成字母 O（“詠一O 九1-4”＝109、“詠一一O1-6”＝110）：O 当 零，并去掉汉字数字之间的空格
  s = s.replace(/(?<=[一二三四五六七八九十零〇Ο])\s*[OoΟ]\s*(?=[一二三四五六七八九十\d]|$)/g, '零').replace(/(?<=[一二三四五六七八九十零〇Ο])\s+(?=[一二三四五六七八九十零〇Ο])/g, '')
  // 叠句出处在前：“若6:69; 咏一九(18):8-11”“格前10:16; 咏116:12-18”
  const pi = s.search(/[咏詠]/)
  if (pi > 0 && /;/.test(s.slice(0, pi))) s = s.slice(pi)
  let book, ch, rest
  // 咏号/章号：汉字数字（一二二、一零五、十六）与阿拉伯数字分开处理——汉字数字后面的阿拉伯数字是节（“詠七一7, 2”＝71 篇、节 7,2），
  // 阿拉伯数字后面必须是冒号或空格才算节（“咏116:12-18”“8:4-9”）；圆括号里的是武加大编号，有则优先。
  const parseNum = (t) => {
    let m = new RegExp(`^([${ZHNUM}]+)\\s*(?:\\(\\s*(\\d+)\\s*\\))?\\s*:?\\s*(.*)$`).exec(t)
    if (m) return { n: m[2] ? +m[2] : cn(m[1]), rest: m[3] }
    m = /^(\d{1,3})\s*(?:\(\s*(\d+)\s*\))?\s*:?\s*(.*)$/.exec(t)
    if (m) return { n: m[2] ? +m[2] : +m[1], rest: m[3] }
    return null
  }
  let body = null
  if (/^[咏詠]/.test(s)) body = s.slice(1).trim()
  else if (new RegExp(`^[${ZHNUM}]`).test(s)) body = s // 台湾本有时省略“詠”（“八八2-5”“一二二(121):1,1-4”）
  else if (/^\d{1,3}\s*:/.test(s)) body = s // “8:4-9”＝诗 8
  if (body != null) {
    const pn = parseNum(body)
    if (!pn || !pn.n || Number.isNaN(pn.n)) return null
    book = 'Ps'; ch = pn.n; rest = pn.rest
  }
  else {
    const key = Object.keys(ZH_CANT).sort((a, b) => b.length - a.length).find(k => s.startsWith(k))
    if (!key) return null
    book = ZH_CANT[key]
    const pn = parseNum(s.slice(key.length))
    if (!pn || !pn.n || Number.isNaN(pn.n)) return null
    ch = pn.n; rest = pn.rest
  }
  if (!ch || Number.isNaN(ch)) return null
  rest = stripVerseLetters(rest || '').replace(/\s+/g, '')
  rest = rest.split(/;(?=\d+:)/)[0] // 多章只取首章
  const hasRefrain = /;/.test(rest) && !/;\d+:/.test(rest)
  const verses = rest ? expandVerses(rest.replace(/;/g, ','), ',') : new Set()
  return { book, ch, set: verses.size ? verses : null, refrainFirst: hasRefrain || /^\d+,\d+/.test(rest) }
}
function parsePsalmLikeLa(ref) {
  let s = (ref || '').replace(/\([^)]*\)?/g, ' ').replace(/<\/?sup>/g, '').replace(/\s+/g, ' ').trim()
  const m = /^(?:Cf\.\s*)?((?:[1-3]\s?)?[A-Za-z]{1,5})\.?\s*(\d{1,3})\s*[,']\s*(.*)$/.exec(s)
  if (!m) return null
  const book = m[1].replace(/\s/g, '').replace(/^ls$/, 'Is').replace(/^Le$/, 'Lc')
  const rest = stripVerseLetters(m[3].split(/;(?=\s*[A-Za-z0-9]+\s*\d+\s*,)/)[0])
  const set = expandVerses(rest.replace(/\bet\b/g, '.'), /\.|;/)
  return set.size ? { book, ch: +m[2], set } : null
}
const lps = new Map()
for (const b of blocks) {
  if (b.kind !== 'psalm' || !b.ref) continue
  const p = parsePsalmLikeLa(b.ref)
  if (p) push(lps, `${p.book}|${p.ch}`, { b, p })
}
const jac = (A, B) => { let i = 0; for (const v of A) if (B.has(v)) i++; return i / (A.size + B.size - i) }
function psalmLikeMatch(ref) {
  const z = parsePsalmLikeZh(ref)
  if (!z) return null
  const tryCh = z.book === 'Ps' ? [[z.ch, 0.6], [z.ch - 1, 0.75], [z.ch + 1, 0.75]] : [[z.ch, 0.6]]
  for (const [ch, thr] of tryCh) {
    const cands = lps.get(`${z.book}|${ch}`) || []
    if (!cands.length) continue
    if (!z.set) { // 只有咏号/章：取最长的一块
      const best = cands.slice().sort((a, b) => b.p.set.size - a.p.set.size)[0]
      return [best.b, 'psalm-only', cands.length]
    }
    // 叠句所在节可能排在最前（“7; 2,7-8…”），有无它各算一次取大者
    const withoutFirst = z.refrainFirst ? new Set([...z.set].filter(v => v !== [...z.set][0])) : null
    const scored = cands.map(c => ({ c, j: Math.max(jac(z.set, c.p.set), withoutFirst?.size ? jac(withoutFirst, c.p.set) : 0) })).sort((a, b) => b.j - a.j)
    if (scored[0].j >= thr) {
      const exact = scored[0].j === 1
      const pool = scored.filter(x => x.j === scored[0].j).map(x => x.c.b)
      return [best(pool), exact ? 'strict' : 'approx', scored.length]
    }
  }
  return null
}

// 人工对应表（中文键 → 拉丁块的“书卷|章.节…”键）：由人读过拉丁正文确认的章号丢位等；见 chapCandidates 输出
const MANUAL_REF = (() => { try { return JSON.parse(readFileSync(join(here, 'rml-ref-manual.json'), 'utf8')) } catch { return {} } })()
const REJECT = new Set(MANUAL_REF._reject ?? [])
const NUMBERING = new Set(MANUAL_REF._numbering ?? []) // 武加大编号与中文节号错位的对应（页面提示不同于“出处识别有误”）
const NOVA = (() => { try { return JSON.parse(readFileSync(join(here, 'rml-nova-readings.json'), 'utf8')) } catch { return {} } })() // 1977 版缺的读经：取自新拉丁通行本（rml-nova.mjs）
const chapCandidates = []

function findLatin(kind, book, ns, canticle, intro, zhRef) {
  if (kind === 'psalm') { const pm = psalmLikeMatch(zhRef); if (pm) return pm }
  if (kind === 'reading' || kind === 'gospel') {
    // 人工审出的“拉丁（1977）配的是另一段/只含一小部分”的错配，撤销（改用 rml-nova-readings.json 或留空）
    if (REJECT.has(`${book}|${ns.join('.')}`)) return null
    const mk = MANUAL_REF[`${book}|${ns.join('.')}`]
    if (mk && idx.strict.get(mk)) return [best(idx.strict.get(mk)), NUMBERING.has(`${book}|${ns.join('.')}`) ? 'vulg' : 'manual', idx.strict.get(mk).length]
    const hit = idx.strict.get(`${book}|${ns.join('.')}`)
    if (hit) return [best(hit), 'strict', hit.length]
    const loose = idx.loose.get(`${book}|${ns.slice(0, 2).join('.')}`)
    if (loose) return [best(loose), 'loose', loose.length]
    // 章号丢位修复：OCR 常把“21”识别成“1”（Lc 21,29-33 → “1, 29-33”）。同一书卷、节号尾部完全一致、拉丁章号是中文章号的数字子序列、候选唯一才接受，页面标“章号待核”
    const tail = ns.slice(1).join('.')
    const cands = (idx.tail.get(`${book}|${tail}`) || []).filter(b => {
      const lc = String(nums(b.ref, true)[0]), zc = String(ns[0])
      return lc !== zc && lc.length < zc.length && [...lc].every((ch, i) => zc.includes(ch)) && zc.indexOf(lc) >= 0
    })
    const chapters = new Set(cands.map(b => nums(b.ref, true)[0]))
    // 规则无法区分“章号丢位”与“真有这篇读经”（Lc 21,1-4 ↔ [1, 1-4] 其实是路加序言），所以只收集候选，由人读过拉丁正文确认后写进 rml-ref-manual.json
    const rb = rangeMatch(book, intro)
    if (rb) return [rb, 'range', 1]
    if (cands.length && chapters.size === 1) chapCandidates.push({ key: `${book}|${ns.join('.')}`, latinRef: best(cands).ref, vol: best(cands).vol, chunk: best(cands).chunk, start: (best(cands).paras || []).join(' ').slice(0, 110) })
    return null
  }
  if (kind === 'psalm' && canticle) return null // 圣歌（撒上二、依十二…）：拉丁 1977 的 canticum 另有出处写法，暂不配
  if (kind === 'psalm' && ns.length === 1) {
    // 只有咏号（圣周三日、复活前夕等整篇圣咏）：取该号（±1）里文字最长的一块
    const cands = [ns[0], ns[0] - 1, ns[0] + 1].flatMap(p => idx.psalmNo.get(`${p}`) || [])
    return cands.length ? [cands.slice().sort((a, b) => textLen(b) - textLen(a))[0], 'psalm-only', cands.length] : null
  }
  if (kind === 'psalm') {
    // 圣咏的节号在希伯来/拉丁编号间常差 1，中文出处还可能带叠句所在节（“咏七二(71):7; 2,7-8,…”）。
    // 取咏号 ±1 的全部候选，按节号集合的相似度（每个节号在对方找一个差≤1的）打分，≥0.6 才算。
    const cands = [ns[0], ns[0] - 1, ns[0] + 1].flatMap(p => idx.psalmNo.get(`${p}`) || []).filter(c => /^\s*Ps\b/.test(c.ref))
    const A = ns.slice(1)
    const sim = (c) => {
      const B = nums(c.ref, true).slice(1)
      if (Math.abs(A[A.length - 1] - B[B.length - 1]) > 1) return 0 // 末节须相同（容差 1）
      const used = new Set()
      let hit = 0
      for (const x of A) { const j = B.findIndex((y, i) => !used.has(i) && Math.abs(x - y) <= 1); if (j >= 0) { used.add(j); hit++ } }
      return hit / Math.max(A.length, B.length, 1)
    }
    const scored = cands.map(c => [c, sim(c)]).filter(([, s]) => s >= 0.6)
    if (!scored.length) return null
    const top = Math.max(...scored.map(([, s]) => s))
    const pool = scored.filter(([, s]) => s === top).map(([c]) => c)
    const exact = pool.some(c => nums(c.ref, true).slice(1).join() === A.join())
    return [best(pool), exact ? 'strict' : 'approx', scored.length]
  }
  if (kind === 'alleluia') {
    const cands = [ns[0], ns[0] - 1, ns[0] + 1].flatMap(p => idx.alleluia.get([p, ...ns.slice(1)].join('.')) || [])
    return cands.length ? [best(cands), 'nums', cands.length] : null
  }
  return null
}

// ---- 中文 ----
const ZH_KIND = { reading: 'reading', gospel: 'gospel', psalm: 'psalm', alleluia: 'alleluia' }
const GROUP = (kind, book) => kind === 'psalm' ? 'ps' : kind === 'alleluia' ? 'al' : book
const entries = {} // 组 → { 键 → entry }
const stats = { reading: {}, gospel: {}, psalm: {}, alleluia: {} }
const bump = (kind, k) => { stats[kind][k] = (stats[kind][k] || 0) + 1 }
const seenKey = new Set()
const byYear = {}

const zhLines = ls => ls.map(l => l.r ? { r: l.r, t: l.t } : l.t)

function zhEntry(version, it) {
  const lines = it.lines || []
  if (!lines.length) return null
  let ls
  let body = lines.slice()
  if (it.key === 'gospel' || it.key === 'reading') {
    const m = parseLongShort(body[0].t || '')
    if (m) { ls = m; body = body.slice(1) }
  }
  let kind = ZH_KIND[it.key]
  let book, ns, intro
  if (kind === 'reading' || kind === 'gospel') {
    const h = body[0]?.t || ''
    const r = zhReading(h, kind === 'gospel')
    if (!r.ok) return { skip: 'ref' }
    book = r.book; ns = r.nums; intro = h; body = body.slice(1)
  }
  else {
    if (!it.ref) return { skip: 'ref' }
    ns = nums(it.ref, false)
    if (ns.length < 1) return { skip: 'ref' }
    if (ns.length < 2 && kind !== 'psalm') return { skip: 'ref' }
  }
  const canticle = kind === 'psalm' && !/^\s*[咏詠]/.test(it.ref || '')
  const key = kind === 'psalm' ? `${canticle ? 'cant' : 'ps'}:${ns.join('.')}` : kind === 'alleluia' ? `al:${ns.join('.')}` : `${book}|${ns.join('.')}`
  const zh = { ref: it.ref || undefined, intro, lines: zhLines(body) }
  if (ls) zh.ls = ls
  if (it.summary) zh.summary = it.summary
  return { kind, book, ns, key, zh, canticle }
}

for (const [version, data] of Object.entries(SOURCES)) {
  for (const [date, day] of Object.entries(data)) {
    if (date < FROM || date > TO) continue
    const masses = []
    for (const m of day.masses || []) {
      const s = []
      let nReading = 0
      for (const it of m.items || []) {
        if (!ZH_KIND[it.key]) continue
        const e = zhEntry(version, it)
        if (!e) continue
        if (e.skip) { bump(ZH_KIND[it.key], `中文无法解析出处`); continue }
        const group = GROUP(e.kind, e.book)
        const file = entries[group] || (entries[group] = {})
        let ent = file[e.key]
        if (!ent) {
          ent = file[e.key] = { zh: {} }
          const hit = findLatin(e.kind, e.book, e.ns, e.canticle, e.zh.intro, e.zh.ref)
          if (hit) { ent.la = latinPayload(hit[0], hit[1]); if (hit[2] > 1) ent.la.dup = hit[2] }
          else if (NOVA[e.key]) { const n = NOVA[e.key]; ent.la = { head: n.head, ref: n.ref, match: 'nova', source: 'nova-vulgata', url: n.url, paras: n.paras, suspect: 0 } }
          bump(e.kind, hit ? hit[1] : NOVA[e.key] ? 'nova' : '无拉丁')
        }
        // 台湾版圣油弥撒福音末尾粘着下一段礼仪的提示（重发司铎誓愿、祝福圣油），不是福音正文：摘出作为 outro 注释
        const TAIL = '重發司鐸誓願祝福病人油、候洗油，祝聖聖化聖油'
        const lastLine = e.zh.lines?.[e.zh.lines.length - 1]
        const lastText = typeof lastLine === 'string' ? lastLine : lastLine?.t
        if (lastText?.endsWith(TAIL))
          e.zh = { ...e.zh, lines: [...e.zh.lines.slice(0, -1), typeof lastLine === 'string' ? lastText.slice(0, -TAIL.length) : { ...lastLine, t: lastText.slice(0, -TAIL.length) }], outro: '台湾主教团原文在福音后附有礼仪提示（不属福音正文）：重發司鐸誓願，祝福病人油、候洗油，祝聖聖化聖油。' }
        if (!ent.zh[version]) ent.zh[version] = { ...e.zh, n: 1 }
        else { ent.zh[version].n++; if (JSON.stringify(ent.zh[version].lines) !== JSON.stringify(e.zh.lines)) ent.zh[version].variants = (ent.zh[version].variants || 1) + 1 }
        let slot = e.kind === 'psalm' ? 'psalmus' : e.kind === 'alleluia' ? 'alleluia' : e.kind === 'gospel' ? 'evangelium' : (nReading++ === 0 ? 'lectio-1' : 'lectio-2')
        // 多于两篇读经（复活前夕等）：按出现顺序都放进 s，后续读经也记为 lectio-2，页面按数组顺序处理
        s.push({ slot, key: e.key })
        seenKey.add(e.key)
      }
      if (s.length) masses.push(m.name ? { n: m.name, s } : { s })
    }
    if (masses.length) ((byYear[date.slice(0, 4)] ||= {})[date] ||= {})[version] = masses
  }
}

// ---- 写出 ----
rmSync(OUT, { recursive: true, force: true })
mkdirSync(join(OUT, 'days'), { recursive: true })
const index = {}
for (const [g, file] of Object.entries(entries)) {
  writeFileSync(join(OUT, `${g}.json`), JSON.stringify(file))
  for (const k of Object.keys(file)) index[k] = g
}
writeFileSync(join(OUT, 'index.json'), JSON.stringify(index))
for (const [y, d] of Object.entries(byYear)) writeFileSync(join(OUT, 'days', `${y}.json`), JSON.stringify(d))
const keys = Object.keys(index).length
const withLa = Object.values(entries).flatMap(f => Object.values(f)).filter(e => e.la).length
writeFileSync(join(here, 'out', 'parsed', 'rml-chap-candidates.json'), JSON.stringify(chapCandidates, null, 1))
const report = { range: [FROM, TO], 出处键: keys, 有拉丁: withLa, 各类拉丁匹配: stats, 章号待确认候选: chapCandidates.length }
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1))
console.log(JSON.stringify(report, null, 1))
