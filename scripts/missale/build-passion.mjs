// 受难史（圣枝主日 A/B/C 的玛窦/马尔谷/路加受难史、圣周五的若望受难史）装配：在 build-readings 之后运行（rml-clean 的最后一步）。
// 为什么单独做：受难史在万有真原里是无出处的 gospel/other（“长式”“短式”）条目，台湾版则整段挤在一个 gospel 条目里，按“出处键”驱动的 build-readings 一直丢掉它们。
// 数据模型（readings/passion.json，键 Pass|Mt / Pass|Mc / Pass|Lc / Pass|Io）：
//   { passion: true,
//     la?: { head, source, forms: [{ id: 'long'|'short', label, ref, paras: [{ r?: '+'|'C'|'S'|'P', t }] }] },    // 拉丁（1977 年版），由 rml-passion-la.json 供给（见 passion-la 步骤）
//     zh: { wanyou?|taiwan?: { cast?: [{ r, t }], forms: [{ id, label, title, ref, lines: [{ r?, t }] }] }, … } }
//   角色 r：'+' 基督（㊉/⊕）、'C' 叙述（△/▲/○△）、'S' 个人（✽/※/❆）、'P' 群众（众/眾）；没有标记的行（短式）不带 r。
// 日程：圣枝主日把 Pass|X 作为福音位置第一篇（原先的“游行福音”排在后面并加 note），圣周五加福音位置 Pass|Io，并补上缺读经一的万有真原日。
// 用法：node scripts/missale/build-passion.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.join(here, '..', '..', 'public', 'data', 'missale', 'proper', 'readings')
const W = JSON.parse(fs.readFileSync(path.join(here, 'out', 'parsed', 'wanyou.json'), 'utf8'))
const T = JSON.parse(fs.readFileSync(path.join(here, 'out', 'parsed', 'taiwan.json'), 'utf8'))

const ROLE = { '㊉': '+', '＋': '+', '+': '+', '⊕': '+', '△': 'C', '▲': 'C', '✽': 'S', '※': 'S', '❆': 'S', '众': 'P', '眾': 'P' }
const BOOK_OF = { 玛窦: 'Mt', 玛: 'Mt', 瑪竇: 'Mt', 马尔谷: 'Mc', 馬爾谷: 'Mc', 路加: 'Lc', 若望: 'Io' }
const BOOK_RE = '(玛窦|瑪竇|马尔谷|馬爾谷|路加|若望)'
const headerRe = new RegExp(`恭[读讀][圣聖]${BOOK_RE}所[记記]吾主耶[稣穌]基督受[难難]史`)
const refRe = /^(?:[一-鿿]{1,3})?\s*[0-9一二三四五六七八九十廿]+\s*[:：]?\s*[0-9]+[0-9\s\-–—:：]*[0-9]*$/
const clean = s => s.replace(/&oplus;/g, '⊕').replace(/&dagger;/g, '†').replace(/\s+/g, ' ').trim()
const stripEnd = t => t.replace(/[＃#]\s*$/, '').replace(/[—─-]{1,3}\s*(基督的福音|上主的圣言|上主的聖言)[。.]?\s*$/, '').replace(/[＃#]\s*$/, '').trim()

// ---- 万有真原：每日解析结果里找受难史条目 ----
const roleLine = raw => {
  const m = /^(㊉|＋|\+|⊕|△|▲|✽|※|❆|众|眾)\s*[:：]\s*(.*)$/.exec(raw)
  return m ? { r: ROLE[m[1]], t: m[2].trim() } : { t: raw }
}
function wanyouForms(day) {
  const out = []
  for (const mass of day.masses) {
    let cast = []
    for (const it of mass.items) {
      if (!['gospel', 'other'].includes(it.key) || !it.lines?.length) continue
      const raw = it.lines.map(l => clean(l.t ?? l)).filter(Boolean)
      for (const l of raw) { const m = /^(㊉|＋|\+|⊕|△|▲|✽|※|❆|众|眾)\s*[:：]?\s*((?:男[低中高]音|唱经班|代表).*)$/.exec(l); if (m) cast.push({ r: ROLE[m[1]], t: m[2].trim() }) }
      const h = raw.findIndex(l => headerRe.test(l))
      if (h < 0) continue
      const hm = headerRe.exec(raw[h])
      const title = hm[0]
      // 出处：同一行标题后、下一行、或上一行
      let ref = (raw[h].slice(raw[h].indexOf('受难史') + 3).replace(/^[。\s]+/, '').trim()) || ''
      let start = h + 1
      if (!ref && raw[h + 1] && refRe.test(raw[h + 1])) { ref = raw[h + 1]; start = h + 2 }
      if (!ref && raw[h - 1] && refRe.test(raw[h - 1])) ref = raw[h - 1]
      const body = raw.slice(start).map(roleLine)
      // 去掉后续附注（讲道提示等）与末尾“——基督的福音”
      while (body.length && /^[（(].*[）)]$/.test(body.at(-1).t) && /讲道|默想|静默/.test(body.at(-1).t)) body.pop()
      if (body.length) body[body.length - 1] = { ...body.at(-1), t: stripEnd(body.at(-1).t) }
      const label = it.label === '短式' ? 'short' : 'long'
      out.push({ book: BOOK_OF[hm[1]], id: label, title, ref, lines: body.filter(l => l.t), cast: cast.slice(0, 4) })
    }
  }
  return out
}

// ---- 台湾：gospel 条目的各行直接首尾相接（PDF 折行），内含 “長式 … ──上主的聖言。短式 …” ----
// 台湾版的角色标记：⊕：基督　○△：叙述　（私用区字符 U+F0D9）：个人（司祭长、比拉多、伯多禄等）　眾：群眾
const PUA = '\uf0d9'
const TROLE = [['⊕：', '+'], ['○△：', 'C'], [`${PUA}：`, 'S'], ['眾：', 'P']]
const TSPLIT = new RegExp(`(?=⊕：|○△：|${PUA}：|眾：)`)
const tseg = seg => { const r = TROLE.find(([k]) => seg.startsWith(k)); return r ? { r: r[1], t: seg.slice(r[0].length).trim() } : { t: seg.trim() } }
const NUMS = '[0-9廿一二三四五六七八九十]'
function taiwanForms(day) {
  const out = []
  for (const mass of day.masses) for (const it of mass.items) {
    if (it.key !== 'gospel' || !it.lines?.length) continue
    const text = it.lines.map(l => (l.t ?? l)).join('').replace(/\[object Object\]/g, '')
    const hs = [...text.matchAll(new RegExp(`恭[读讀][圣聖]${BOOK_RE}所[记記]吾主耶[稣穌]基督受[难難]史[。\\s]*(?:([路瑪谷馬若]?${NUMS}[0-9廿一二三四五六七八九十\\-–—]*))?`, 'g'))]
    if (!hs.length) continue
    // 开头角色说明（⊕：男低音执事…）
    const cast = text.slice(0, hs[0].index).split(TSPLIT).map(tseg).filter(s => s.r && /執事|唱經班|代表/.test(s.t)).map(s => ({ ...s, t: s.t.replace(/[○△]+$/, '').trim() }))
    hs.forEach((m, i) => {
      const from = m.index + m[0].length
      const end = text.indexOf('上主的聖言', from)
      const body = text.slice(from, end >= 0 ? end : text.length).replace(/[#＃]?[─—]{1,3}$/, '').trim()
      const before = text.slice(i ? hs[i - 1].index : 0, m.index)
      const short = /短式\s*$/.test(before)
      const lines = body.split(TSPLIT).map(tseg).filter(s => s.t).map(s => ({ ...s, t: s.t.replace(/[#＃]$/, '').trim() }))
      out.push({ book: BOOK_OF[m[1]], id: short ? 'short' : 'long', title: `恭讀聖${m[1]}所記吾主耶穌基督受難史`, ref: (m[2] ?? /^(?:長式|短式)?\s*([路瑪谷馬若][0-9廿一二三四五六七八九十\-–—]+)/.exec(text)?.[1] ?? '').trim(), lines, cast })
    })
  }
  return out
}

// ---- 汇总：按书卷×式，取各年里出现最多的版本 ----
const vote = list => {
  const m = new Map()
  for (const f of list) { const k = JSON.stringify(f.lines); (m.get(k) ?? m.set(k, { f, n: 0, years: [] }).get(k)).n++; m.get(k).years.push(f.date) }
  return [...m.values()].sort((a, b) => b.n - a.n)[0]
}
const isPalm = (title = '') => /圣枝主日|聖枝主日|苦难主日|苦難主日/.test(title)
const isGoodFriday = (title = '') => /^耶稣受难|救主受難|救主受难|^圣周星期五|^聖周星期五|^聖周五/.test(title)
const dayTitle = d => d.title || d.masses?.[0]?.name || ''

const pass = { 'Pass|Mt': {}, 'Pass|Mc': {}, 'Pass|Lc': {}, 'Pass|Io': {} }
const dates = { palm: [], gf: [] } // 日期 → 福音书
function collect(src, version) {
  const by = {}
  for (const [date, day] of Object.entries(src)) {
    const t = dayTitle(day)
    if (!isPalm(t) && !isGoodFriday(t)) continue
    for (const f of version === 'wanyou' ? wanyouForms(day) : taiwanForms(day)) {
      if (!f.book) continue
      f.date = date
      ;((by[f.book] ||= {})[f.id] ||= []).push(f)
      if (version === 'wanyou' && f.id === 'long') (isPalm(t) ? dates.palm : dates.gf).push([date, f.book])
    }
  }
  for (const [book, forms] of Object.entries(by)) {
    const entry = (pass[`Pass|${book}`] ||= {})
    const zh = { forms: [] }
    for (const id of ['long', 'short']) {
      const v = forms[id] && vote(forms[id])
      if (!v) continue
      const f = v.f
      zh.cast ||= f.cast?.length ? f.cast : undefined
      zh.forms.push({ id, label: book === 'Io' ? '全文' : id === 'long' ? '长式' : '短式', title: f.title, ref: f.ref, lines: f.lines, years: v.n })
    }
    entry.zh = { ...(entry.zh ?? {}), [version]: zh }
  }
}
collect(W, 'wanyou')
collect(T, 'taiwan')
const taiwanPalm = Object.entries(T).filter(([, d]) => isPalm(dayTitle(d))).map(([k]) => k)

// ---- 拉丁（若已解析）----
const laFile = path.join(here, 'rml-passion-la.json')
if (fs.existsSync(laFile)) {
  const LA = JSON.parse(fs.readFileSync(laFile, 'utf8'))
  for (const [k, v] of Object.entries(LA)) if (k.startsWith('Pass|')) (pass[k] ||= {}).la = { ...v, forms: v.forms.map(({ notes, ...f }) => f) } // notes＝丢弃的斜体提要行，不进页面数据
}
const final = {}
for (const [k, v] of Object.entries(pass)) if (v.zh || v.la) final[k] = { passion: true, ...(v.la ? { la: v.la } : {}), zh: v.zh ?? {} }
fs.writeFileSync(path.join(OUT, 'passion.json'), JSON.stringify(final))

// ---- 索引与日程 ----
const idxFile = path.join(OUT, 'index.json')
const idx = JSON.parse(fs.readFileSync(idxFile, 'utf8'))
for (const k of Object.keys(final)) idx[k] = 'passion'
fs.writeFileSync(idxFile, JSON.stringify(idx))

// 年周期：复活节所在公历年 %3：1＝甲(Mt) 2＝乙(Mc) 0＝丙(Lc)
const cycleBook = date => ({ 1: 'Mt', 2: 'Mc', 0: 'Lc' })[Number(date.slice(0, 4)) % 3]
const palmBook = new Map(dates.palm)
const gfDates = new Set(dates.gf.map(([d]) => d))
const years = new Map()
const dayFile = y => { if (!years.has(y)) years.set(y, JSON.parse(fs.readFileSync(path.join(OUT, 'days', `${y}.json`), 'utf8'))); return years.get(y) }
let nPalm = 0, nGf = 0, nRead = 0
const PROC_NOTE = '游行福音（进堂前）——本日弥撒的福音是受难史'
const patchMass = (mass, key) => {
  const procession = []
  mass.s = mass.s.filter((s) => {
    // 旧：台湾 2025 的受难史曾被错配成 Lc 22,14-20.24-30（拉丁为 NV）
    if (s.key.startsWith('Pass|') || (s.slot === 'evangelium' && s.key === 'Lc|22.14.23.56')) return false
    if (s.slot === 'evangelium' && palmDay) { s.note = PROC_NOTE; procession.push(s); return false }
    return true
  })
  mass.s.push({ slot: 'evangelium', key }, ...procession)
}
let palmDay = false
const allDays = new Set([...Object.keys(W), ...Object.keys(T)])
for (const date of allDays) {
  const wTitle = dayTitle(W[date] ?? {}), tTitle = dayTitle(T[date] ?? {})
  const palm = isPalm(wTitle) || isPalm(tTitle), gf = isGoodFriday(wTitle) || isGoodFriday(tTitle)
  if (!palm && !gf) continue
  const day = dayFile(date.slice(0, 4))[date]
  if (!day) continue
  palmDay = palm
  const book = gf ? 'Io' : (palmBook.get(date) ?? cycleBook(date))
  for (const v of ['wanyou', 'taiwan']) {
    const masses = day[v]
    if (!masses?.length) continue
    const m = masses[0]
    patchMass(m, `Pass|${book}`)
    if (gf) {
      nGf++
      // 万有真原多数年份把读经一（依 52:13-53:12）写在无出处的“第一部分 圣道礼仪”里，读经二（希 4:14-16; 5:7-9）因而被当成读经一
      if (!m.s.some(s => s.key === 'Is|52.13.53.12')) {
        for (const s of m.s) if (s.slot === 'lectio-1') s.slot = 'lectio-2'
        m.s.unshift({ slot: 'lectio-1', key: 'Is|52.13.53.12' })
        nRead++
      }
    } else nPalm++
  }
}
// 圣周五答唱咏：万有真原写“路23:46; 咏31”（希伯来编号），键 cant:23.46.31 被配到拉丁的 Ps 31（Beatus cui remissa est iniquitas，另一篇圣咏）；
// 这一日的拉丁是武加大编号的 Ps 30（Pater, in manus tuas…，叠句 Lc 23, 46）——与台湾版的键 cant:23.46.30 同一篇，直接取它的拉丁。
{
  const pf = path.join(OUT, 'ps.json')
  const ps = JSON.parse(fs.readFileSync(pf, 'utf8'))
  const good = ps['cant:23.46.30']?.la
  const bad = ps['cant:23.46.31']
  if (good && bad && bad.la?.ref !== good.ref) { bad.la = { ...good, match: 'manual' }; fs.writeFileSync(pf, JSON.stringify(ps)); console.log('圣周五答唱咏：cant:23.46.31 的拉丁改取 Ps 30（武加大编号）') }
}
// ---- 额外读经（读经表里没有的：复活前夕的书信 罗 6:3-11）：拉丁取 1977 年读经集的块，中文取《感恩祭典》（rml-extra-readings.json）----
{
  const EXTRA = JSON.parse(fs.readFileSync(path.join(here, 'rml-extra-readings.json'), 'utf8'))
  const blocks = JSON.parse(fs.readFileSync(path.join(here, 'out', 'parsed', 'rml-blocks-fixed.json'), 'utf8'))
  const odd = b => ((b.paras ?? []).join(' ').match(/[^\p{L}\s,.;:?!«»"'()\-—–*·]/gu) || []).length
  const idx2 = JSON.parse(fs.readFileSync(idxFile, 'utf8'))
  for (const [key, e] of Object.entries(EXTRA)) {
    if (key.startsWith('_')) continue
    const [book] = key.split('|')
    const cands = blocks.filter(b => b.kind === 'reading' && b.book === book && (b.ref ?? '').replace(/\s+/g, ' ') === e.latRef).sort((x, y) => odd(x) - odd(y))
    const b = cands[0]
    const entry = { zh: e.zh }
    if (b) entry.la = { head: b.head ?? '', ref: b.ref, match: 'manual', vol: b.vol, chunk: b.chunk, paras: b.paras, suspect: odd(b), ...(b.fixes?.length ? { fixes: b.fixes } : {}) }
    const file = path.join(OUT, book + '.json')
    const o = JSON.parse(fs.readFileSync(file, 'utf8'))
    o[key] = entry
    fs.writeFileSync(file, JSON.stringify(o))
    idx2[key] = book
    console.log('额外读经', key, b ? 'la:' + b.vol + '/' + b.chunk : 'la: 无')
  }
  fs.writeFileSync(idxFile, JSON.stringify(idx2))
}

// ---- 复活前夕守夜礼：日程重排成专门界面的位置 ----
// 万有真原/台湾把七篇旧约读经依次放在 lectio-1、lectio-2（后者重复），七篇答唱咏与最后的咏 117 都叫 psalmus，书信缺。这里改成：
//   vp-lectio-1…7 / vp-psalmus-1…7 / vp-epistola（罗 6:3-11）/ vp-alleluia（咏 117，最后一个 psalmus）/ evangelium（按年），
// 与 resources/missale/triduum-vigilia.txt 里的空位 id 一一对应。读经不是 7 篇的日子不动。
let nVigil = 0
for (const date of allDays) {
  const t = dayTitle(W[date] ?? {}) + dayTitle(T[date] ?? {})
  if (!/复活节前夕|復活節前夕|基督安眠墓中|守夜/.test(t) && !/守夜/.test(JSON.stringify((W[date] ?? T[date] ?? {}).masses?.map(m => m.name) ?? []))) continue
  const day = dayFile(date.slice(0, 4))[date]
  if (!day) continue
  for (const v of ['wanyou', 'taiwan']) {
    const m = day[v]?.[0]
    if (!m || !/守夜|前夕/.test(m.n ?? '')) continue
    const reads = m.s.filter(x => x.slot === 'lectio-1' || x.slot === 'lectio-2').map(x => x.key)
    const psalms = m.s.filter(x => x.slot === 'psalmus').map(x => x.key)
    const gospels = m.s.filter(x => x.slot === 'evangelium')
    if (reads.length !== 7 || psalms.length < 8) continue
    const out = []
    for (let i = 0; i < 7; i++) out.push({ slot: 'vp-lectio-' + (i + 1), key: reads[i] }, { slot: 'vp-psalmus-' + (i + 1), key: psalms[i] })
    out.push({ slot: 'vp-epistola', key: 'Rom|6.3.11' }, { slot: 'vp-alleluia', key: psalms[7] }, ...gospels)
    if (!gospels.length) out.push({ slot: 'evangelium', key: { Mt: 'Mt|28.1.10', Mc: 'Mc|16.1.8', Lc: 'Lc|24.1.12' }[cycleBook(date)] }) // 该家当年没列福音：按甲乙丙年补
    m.s = out
    nVigil++
  }
}
console.log('复活前夕日程重排', nVigil, '台')

for (const [y, d] of years) fs.writeFileSync(path.join(OUT, 'days', `${y}.json`), JSON.stringify(d))
console.log(`受难史：${Object.keys(final).join(' ')}；圣枝主日日程 ${nPalm}，圣周五 ${nGf}，补圣周五读经一 ${nRead}`)
for (const [k, v] of Object.entries(final)) console.log(k, 'zh:', Object.entries(v.zh).map(([ver, z]) => `${ver}[${z.forms.map(f => `${f.id}:${f.lines.length}行/${f.years ?? ''}年 ${f.ref}`).join(' ')}]`).join(' '), 'la:', v.la ? v.la.forms.map(f => f.id).join('/') : '—')
