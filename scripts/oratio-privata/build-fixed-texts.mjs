// 生成 features/oratioPrivata/fixedTexts.json：私人晨晚祷的全部固定文本（拉丁、中文、出处、确认状态）。
// 用法：node scripts/oratio-privata/build-fixed-texts.mjs [--check]
// 依赖同级目录 lh-engine（data/latin/rows.json、data/zh/wanyou.json）。--check 只核对不写文件。
// 中文一律来自仓库现有文本或任务书（Preces），不生成译文。核对不过则报错退出。
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { KYRIE, PRECES } from './preces-data.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const LH = path.resolve(ROOT, '../lh-engine')
const OUT = path.join(ROOT, 'features/oratioPrivata/fixedTexts.json')
const check = process.argv.includes('--check')
const read = p => readFileSync(p, 'utf8').replace(/^﻿/, '')
const rows = JSON.parse(read(path.join(LH, 'data/latin/rows.json')))
const wanyou = JSON.parse(read(path.join(LH, 'data/zh/wanyou.json')))
const sigao = JSON.parse(read(path.join(ROOT, 'resources/officium1962-readings/sigao-bible.json'))).bible
const DO = f => read(path.join(ROOT, 'resources/oratio-privata/do', f))

const problems = []
const fail = m => problems.push(m)
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const rowKey = (la, key) => createHash('sha1').update(`${key ?? ''}\0${la}`).digest('hex').slice(0, 12)

/** 引擎的拉丁行 html → 文本行（保留分行；去掉节号、标签） */
function htmlLines(html) {
  return html
    .replace(/<sup>[^<]*<\/sup>/g, '')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<\/(p|div)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#8239;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map(l => l.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
}

/** 引擎行 rid → { la, zh }（la 为多行字符串，zh 取万有真原） */
function engineRow(rid, key) {
  const [la, k] = rows[rid]
  if (key && k !== key) fail(`行 ${rid} 的键是 ${k}，期望 ${key}`)
  const z = wanyou[rowKey(la, k)]
  if (!z) fail(`行 ${rid}（${k}）没有万有真原中文`)
  return { la: htmlLines(la).join('\n'), laHtml: la, zh: z ? z.zh[1] : '', row: rid, key: k, ...(z?.manual ? { manual: z.manual } : {}) }
}

const official = (rid, key) => {
  const r = engineRow(rid, key)
  return {
    la: r.la,
    laHtml: r.laHtml,
    key: r.key,
    zh: r.zh,
    ...(r.manual ? { manual: r.manual } : {}),
    source: { kind: 'lh-engine', row: r.row, key: r.key, la: 'Liturgia Horarum（lh-engine rows.json）', zh: '万有真原（lh-engine zh/wanyou.json）' },
    status: 'official',
    needsUserConfirmation: false,
  }
}

const items = {
  opening: official(566, 'FIX:OPENING+ALLELUIA'),
  openingLent: official(648, 'FIX:OPENING'),
  teDeum: official(338, 'FIX:TE_DEUM'),
  benedictus: official(316, 'FIX:BENEDICTUS'),
  magnificat: official(345, 'FIX:MAGNIFICAT'),
  nuncDimittis: official(602, 'FIX:NUNC_DIMITTIS'),
  pater: official(267, 'FIX:PATER'),
  blessingMorning: official(318, 'FIX:CONCLUSIO_MAJOR'),
  noctemQuietam: official(606, 'FIX:CONCLUSIO_COMPLETORII'),
  examen: official(568, 'FIX:CONF1_PAUSE'),
  invOpening: official(3, 'FIX:INV_OPENING'),
}

// ---- 忏悔词三式（引擎行；无键的拉丁礼规行不收）
const confiteorSets = [
  { id: 'conf1', la: 'Confíteor', zh: '忏悔词第一式', from: 568, to: 577 },
  { id: 'conf2', la: 'Miserére nostri', zh: '忏悔词第二式', from: 579, to: 586 },
  { id: 'conf3', la: 'Kýrie, eléison', zh: '忏悔词第三式', from: 588, to: 594 },
].map(s => {
  const rs = []
  for (let i = s.from; i <= s.to; i++) {
    if (i === 568) continue // 静默片刻已作省察提示
    if (rows[i][1] === null) continue
    const r = engineRow(i)
    rs.push({ la: r.la, laHtml: r.laHtml, key: r.key, zh: r.zh, row: i })
  }
  return { id: s.id, la: s.la, zh: s.zh, rows: rs, source: 'lh-engine 行 ' + s.from + '–' + s.to, status: 'official', needsUserConfirmation: false }
})

// ---- 圣母对经（引擎行 + Salve、Regina caeli 的 DO 应答句）
function doSection(file, name) {
  const t = DO(file)
  const m = new RegExp(`^\\[${name}\\]\\s*$`, 'm').exec(t)
  if (!m) { fail(`${file} 没有 [${name}]`); return [] }
  const rest = t.slice(m.index + m[0].length)
  const next = rest.search(/^\[/m)
  return (next < 0 ? rest : rest.slice(0, next)).split(/\r?\n/)
}
function doVersicle(section) {
  const lines = doSection('Mariaant.txt', section)
  const v = lines.find(l => /^V\./.test(l))
  const r = lines.find(l => /^R\./.test(l))
  if (!v || !r) { fail(`Mariaant.txt [${section}] 缺应答句`); return null }
  const clean = (s, p) => s.replace(new RegExp(`^${p}\\.\\s*`), '').replace(/\{::\}/g, '').replace(/\s+/g, ' ').trim()
  return { V: clean(v, 'V'), R: clean(r, 'R') }
}
function marian(rid, key, doSec) {
  const base = official(rid, key)
  if (!doSec) return base
  const vr = doVersicle(doSec)
  if (vr) {
    base.la += `\n℣. ${vr.V}\n℟. ${vr.R}`
    base.laHtml += `\n<div class="respons"><p class="respV">${esc(vr.V)}</p><p class="respR">${esc(vr.R)}</p></div>`
    base.source.laExtra = `应答句取 Divinum Officium Psalterium/Mariaant.txt [${doSec}]（中文行已含对应应答句）`
  }
  return base
}
const marianItems = {
  alma: marian(608, 'FIX:MARIAN_ALMA'),
  ave: marian(609, 'FIX:MARIAN_AVE'),
  regina: marian(655, 'FIX:MARIAN_REGINA_CAELI', 'Paschalis'),
  salve: marian(610, 'FIX:MARIAN_SALVE', 'Postpentecost'),
}

// ---- 圣咏 94：照时辰礼仪序经（引擎 core.invPsalms[0] 第一式：各段与光荣颂），不带对经
const core = JSON.parse(read(path.join(LH, 'data/latin/core.json')))
const inv = core.invPsalms[0].variants[0]
const ps94 = {
  rows: [...inv.stanzas, inv.gloria].map((rid) => {
    const r = engineRow(rid)
    if (!/^FIX:INV_PS95#/.test(r.key)) fail(`序经圣咏行 ${rid} 的键是 ${r.key}`)
    return { la: r.la, laHtml: r.laHtml, key: r.key, zh: r.zh, row: rid, ...(r.manual ? { manual: r.manual } : {}) }
  }),
  source: 'lh-engine core.invPsalms[0]（时辰礼仪序经圣咏 94(95)）；中文万有真原',
  status: 'official',
  needsUserConfirmation: false,
}

// ---- 弥撒读经前后的应答（弥撒常规，features/missale/ordoMissae.json）
const ordoVerbi = JSON.parse(read(path.join(ROOT, 'features/missale/ordoMissae.json'))).sections.find(s => s.id === 'liturgia-verbi')
const ordoTexts = []
;(function walk(o) {
  if (Array.isArray(o)) o.forEach(walk)
  else if (o && typeof o === 'object') {
    if (o.type === 'text' && Array.isArray(o.la)) ordoTexts.push({ la: o.la.join(' '), zh: o.zh })
    Object.values(o).forEach(walk)
  }
})(ordoVerbi)
const ordoText = (la) => {
  const t = ordoTexts.find(x => x.la === la)
  if (!t) fail(`弥撒常规里找不到 ${la}`)
  return t ? { la: t.la, zh: t.zh } : { la, zh: '' }
}
const acclamations = {
  verbum: ordoText('Verbum Dómini.'),
  deoGratias: ordoText('Deo grátias.'),
  gloriaTibi: ordoText('Glória tibi, Dómine.'),
  laudTibi: ordoText('Laus tibi, Christe.'),
  source: '弥撒常规（features/missale/ordoMissae.json；中文《感恩祭典》）；“上主的圣言”“基督的福音”取当日读经中文的结尾',
}

// ---- 天主经按拉丁分行（只断行，不改字；断行后拼回须与原文相同）
const PATER_LA = ['Pater noster, qui es in cælis,', 'sanctificétur nomen tuum;', 'advéniat regnum tuum;', 'fiat volúntas tua, sicut in cælo et in terra.', 'Panem nostrum cotidiánum da nobis hódie;', 'et dimítte nobis débita nostra,', 'sicut et nos dimíttimus debitóribus nostris;', 'et ne nos indúcas in tentatiónem;', 'sed líbera nos a malo.']
const PATER_ZH = ['我们的天父，', '愿你的名受显扬；', '愿你的国来临；', '愿你的旨意奉行在人间，如同在天上。', '求你今天赏给我们日用的食粮；', '求你宽恕我们的罪过，', '如同我们宽恕别人一样；', '不要让我们陷于诱惑，', '但救我们免于凶恶。']
const squash = s => s.replace(/\s+/g, '')
const paterRow = engineRow(267, 'FIX:PATER')
if (squash(PATER_LA.join(' ')) !== squash(paterRow.la)) fail('天主经拉丁分行与引擎行不一致')
if (squash(PATER_ZH.join('')) !== squash(paterRow.zh)) fail('天主经中文分行与引擎行不一致')
const paterLines = PATER_LA.map((la, i) => ({ la, zh: PATER_ZH[i] }))

// ---- 垂怜经三行（任务书）
const kyrieLines = [
  { la: 'Kýrie, eléison.', zh: '上主，求你垂怜。' },
  { la: 'Christe, eléison.', zh: '基督，求你垂怜。' },
  { la: 'Kýrie, eléison.', zh: '上主，求你垂怜。' },
]
if (kyrieLines.map(k => k.la).join(' ') !== KYRIE.la || kyrieLines.map(k => k.zh).join('') !== KYRIE.zh) fail('垂怜经分行与任务书不一致')

// ---- Preces
const norm = s => s.replace(/\s+/g, ' ').replace(/\s*~\s*/g, ' ').trim()
function doPreces() {
  const out = []
  let pend = null
  for (const line of doSection('Preces.txt', 'Preces feriales Laudes')) {
    const m = /^([VR])\.\s*(.*)$/.exec(line)
    const n = /^r\.\s*N\.\s*$/.exec(line)
    if (n && pend) { pend.t = `${pend.t} N.`; continue }
    if (!m) continue
    pend = { role: m[1], t: norm(m[2]) }
    out.push(pend)
  }
  return out
}
const doP = doPreces()
const domExaudi = doSection('Prayers.txt', 'Dominus').filter(l => /^[VR]\./.test(l)).slice(2).map(l => ({ role: l[0], t: l.replace(/^[VR]\.\s*/, '').trim() }))
const doAll = [...doP, ...domExaudi]
const flat = PRECES.flatMap(p => [{ role: 'V', t: p[3] }, { role: 'R', t: p[4] }])
// DO 里 Domine, Deus virtutum 在 Domine exaudi 之前；任务书把 Domine exaudi 放到最后，只比较集合与各自内容
const keyOf = x => `${x.role}|${x.t}`
const doSet = new Set(doAll.map(keyOf))
for (const x of flat) if (!doSet.has(keyOf(x))) fail(`Preces 拉丁在 DO 里找不到：${x.role}. ${x.t}`)
const flatSet = new Set(flat.map(keyOf))
for (const x of doAll) if (!flatSet.has(keyOf(x))) fail(`DO Preces 有、任务书没有：${x.role}. ${x.t}`)

const strip = s => s.replace(/[^一-鿿]/g, '')
const preces = PRECES.map((p, i) => {
  const [ref, sV, sR, laV, laR, zhV, zhR, subst] = p
  if (sV === 'sigao' && sR === 'sigao') {
    // 思高原文：中文与思高经文（去标点）逐字相同
    const m = /^咏(\d+):(\d+)$/.exec(ref)
    const verse = m && sigao['圣咏集'][m[1]]?.[m[2]]
    const want = verse ? strip(String(verse).replace(/\s*第\d+章[\s\S]*$/, '')) : null
    if (want === null) fail(`Preces ${i + 1}：找不到思高 ${ref}`)
    else if (want !== strip(zhV + zhR)) fail(`Preces ${i + 1}（${ref}）与思高不一致：${want} ≠ ${strip(zhV + zhR)}`)
  }
  const needs = [sV, sR].some(s => s !== 'sigao')
  return {
    n: i + 1,
    ref,
    V: { la: laV, zh: zhV, status: sV },
    R: { la: laR, zh: zhR, status: sR },
    ...(subst ? { subst } : {}),
    needsUserConfirmation: needs,
  }
})

// 思高改 / 自译 的条目对照思高原文，供人工复核（只打印）
const diffs = []
for (const p of preces) {
  const m = p.ref && /^咏(\d+):(\d+)/.exec(p.ref)
  if (m && p.needsUserConfirmation) diffs.push(`${p.n}. ${p.ref} 思高：${String(sigao['圣咏集'][m[1]][m[2]]).replace(/\s*第\d+章[\s\S]*$/, '')}\n    本站：${p.V.zh}｜${p.R.zh}`)
}

// ---- 信经（弥撒常规，台湾主教团《感恩祭典》）
const ordo = JSON.parse(read(path.join(ROOT, 'features/missale/ordoMissae.json')))
const credoChoice = ordo.sections[1].parts[2].items[0].items.find(i => i.type === 'choice')
const credo = credoChoice.options.map(o => ({
  id: o.id,
  la: o.la,
  zh: o.zh,
  rows: o.items.filter(i => (i.type === 'text' || (i.type === 'rubric' && i.zh)) && i.la?.length).map(i => ({ rubric: i.type === 'rubric', la: i.la.join('\n'), zh: i.zh ?? '' })),
}))
if (credo.length !== 2 || credo.some(c => !c.rows.length)) fail('信经取不到')


// ---- 圣周五主受难日礼仪的开始祷词（本日没有弥撒专有集祷经，取礼仪里的“祷词（一）”）
const triduum = JSON.parse(read(path.join(ROOT, 'features/missale/ordoTriduum.json')))
const gfChoice = triduum.sections.find(s => s.id === 'gf-initium')?.parts[0]?.items.find(i => i.type === 'choice')
const gfText = gfChoice?.options?.[0]?.items?.find(i => i.type === 'text' && i.who === 'sacerdos')
if (!gfText) fail('取不到圣周五开始祷词')
const goodFridayCollect = gfText && {
  la: gfText.la.join('\n'),
  zh: gfText.zh,
  source: '圣周五主受难日礼仪“祷词（一）”（features/missale/ordoTriduum.json；中文《感恩祭典》）',
  status: 'official',
  needsUserConfirmation: false,
}

const data = {
  schema: 1,
  note: '私人晨晚祷固定文本。由 scripts/oratio-privata/build-fixed-texts.mjs 生成，不要手改。status：official＝官方译本照用；sigao＝思高原文；sigao-mod＝思高按拉丁礼文改动；self＝自译。后两类 needsUserConfirmation。',
  items,
  marian: marianItems,
  confiteor: confiteorSets,
  ps94,
  acclamations,
  paterLines,
  kyrieLines,
  kyrie: { ...KYRIE, source: '用户任务书 2026-12-29', status: 'official', needsUserConfirmation: false },
  preces,
  credo,
  goodFridayCollect,
  credoSource: '拉丁 Missale Romanum 2002；中文《感恩祭典》台湾地区主教团礼仪委员会译本（features/missale/ordoMissae.json）',
}

for (const d of diffs) console.log(d)
if (problems.length) {
  console.error(`\n${problems.length} 个问题：\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
if (!check) {
  writeFileSync(OUT, `${JSON.stringify(data, null, 1)}\n`, 'utf8')
  console.log(`写入 ${path.relative(ROOT, OUT)}`)
}
else {
  console.log('核对通过')
}