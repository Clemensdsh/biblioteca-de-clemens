// 把整卷 PaddleOCR 的版面结果（rml-paddle-vol.py → out/paddle/vol<N>.jsonl）解析成读经块 → out/parsed/rml-blocks-paddle.json
// 块的字段与旧解析器（parse-rml.mjs，Marker md）一致，build-readings 可直接用：
//   reading/gospel：{ vol, chunk:'p<页>', line, page, endPage, kind, book, ref, head, incipit, paras }
//   psalm：{ …, kind:'psalm', ref, rref, refrain, stanzas:[{lines}], lines }     alleluia/versus：{ …, ref, refrain, verse, lines }
// 版面规则（3 倍缩放的像素；见 rml-paddle.py/passion 的经验）：
//   ①y<90 的行是页眉（页码、周名），丢弃；页边诗节号（x1 在左边距之内、1–3 位数字/单字母）丢弃，只记在行上（vnum）；
//   ②同一基线（中心 y 相差 ≤14）的框合并成一行（出处右对齐，合并后落在标题行末；答唱咏每节末的 “R.” 也并到该节末行）；
//   ③读经正文：行首缩进（x0 > 本页左边距+30）＝新段；行末连字符＝断词；读经跨页无缝（整卷按页序成一个流），不再有“截断/续页”问题；
//   ④从标题（Léctio libri… / Léctio Epístolæ… / Léctio sancti Evangélii… / Initium…）起，到 “Verbum Dómini” 止；没有时遇到下一个分段标志止；
//   ⑤提要（斜体小标题，不带重音符号）在标题之前，取作 incipit；
//   ⑥答唱咏：“Psalmus responsorius” + 出处行（含 “(R.: 1 b)”）；叠句＝首个 “R.” 行（至第一个大行距）；诗节在行末 “R.” 处分；欢呼/Versus 同理。
// 用法：node scripts/missale/rml-paddle-parse.mjs [--vol 1,2,3,4] [--stats]
import fs from 'node:fs'
import path from 'node:path'
import { nvBook, refVerses } from './rml-nvtext.mjs'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const PD = path.join(here, 'out', 'paddle')
const argVols = (process.argv.includes('--vol') ? process.argv[process.argv.indexOf('--vol') + 1] : '1,2,3,4').split(',')

const flat = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/Æ/g, 'AE').toLowerCase()
// ---- 书卷（同 parse-rml.mjs；Paddle 文本干净，OCR 容错项仍保留以防万一）----
const BOOKS = [
  [/genes/, 'Gen'], [/exod/, 'Ex'], [/leviti/, 'Lev'], [/numer/, 'Num'], [/deuter/, 'Deut'], [/[il]osue|iosu/, 'Ios'], [/[il]udith/, 'Iudit'], [/[il]udic/, 'Iudic'],
  [/ruth/, 'Ruth'], [/samuel/, 'Sam'], [/regum|regnum/, 'Reg'], [/paralip|chronic/, 'Chr'], [/esdr/, 'Esd'], [/nehem/, 'Neh'],
  [/tobi/, 'Tob'], [/esther/, 'Est'], [/macch|mach/, 'Mac'], [/\biob\b/, 'Iob'], [/prover/, 'Prov'],
  [/eccles(?!iastici)|qohel/, 'Eccle'], [/cantici/, 'Cant'], [/sapient/, 'Sap'], [/sirac|ecclesiastici/, 'Sir'], [/isai|\bisa\b/, 'Is'], [/[il]erem/, 'Ier'],
  [/lament|threni/, 'Lam'], [/baruch/, 'Bar'], [/ezech/, 'Ez'], [/daniel/, 'Dan'], [/\bose[ea]/, 'Os'], [/[il]oel/, 'Ioel'], [/\bamos/, 'Am'],
  [/abdi/, 'Abd'], [/\bion[aeif]/, 'Ion'], [/mich/, 'Mich'], [/nahum/, 'Nah'], [/habac/, 'Hab'], [/sophon/, 'Soph'], [/agg/, 'Agg'],
  [/zachar/, 'Zac'], [/malach/, 'Mal'],
  [/apocal|apoc\S{0,5}s/, 'Ap'], // 须在 Io 之前
  [/roman/, 'Rom'], [/corinth/, 'Cor'], [/galat/, 'Gal'], [/ephes/, 'Eph'], [/philipp/, 'Phil'], [/coloss/, 'Col'],
  [/thessal/, 'Thess'], [/timoth/, 'Tim'], [/\btit/, 'Tit'], [/philem/, 'Philem'], [/hebr/, 'Hebr'], [/iacob/, 'Iac'],
  [/petri/, 'Petr'], [/ioannis/, 'Io'], [/iud(ae|as)\b/, 'Iud'], [/actuum|actus/, 'Act'],
]
const GOSPELS = [[/matth/, 'Mt'], [/marc/, 'Mc'], [/luc/, 'Lc'], [/[il]oann/, 'Io']]
const ORDINAL_BOOKS = ['Cor', 'Thess', 'Tim', 'Petr', 'Io', 'Sam', 'Reg', 'Chr', 'Mac']

// ---- 行模型 ----
const ACCENT = /[áéíóúÁÉÍÓÚǽ]/
function loadVol(vol) {
  const f = path.join(PD, `vol${vol}.jsonl`)
  if (!fs.existsSync(f)) return []
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).sort((a, b) => a.p - b.p)
}
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
/** 一页的框 → 行 [{ p, t, x0, x1, y0, cols:[{x0,x1,t}], indent, gapB, vnum }] */
function pageLines(pg) {
  const numRow = pg.rows.filter(r => r.y0 < 260 && /^\d{1,4}$/.test(r.t.trim()) && r.x1 - r.x0 < 90).sort((a, b) => a.y0 - b.y0)[0]
  const cut = numRow ? numRow.y0 + 22 : 90
  const rows = pg.rows.filter(r => r.y0 >= cut && r.t.trim())
  if (!rows.length) return []
  const wide = rows.filter(r => r.x1 - r.x0 >= 300).map(r => r.x0).sort((a, b) => a - b)
  const margin = wide.length ? wide[Math.floor(wide.length * 0.15)] : Math.min(...rows.map(r => r.x0))
  // 页边诗节号：窄、在左边距之内、纯数字（或单个小写字母）
  const body = [], marg = []
  for (const r of rows) (r.x1 - r.x0 < 50 && r.x1 <= margin + 10 && /^(\d{1,3}|[a-z])$/i.test(r.t.trim()) ? marg : body).push(r)
  body.sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2)
  const lines = []
  for (const r of body) {
    const cy = (r.y0 + r.y1) / 2
    const last = lines.at(-1)
    if (last && Math.abs(cy - last.cy) <= 14) { last.cols.push(r); last.cy = (last.cy * (last.cols.length - 1) + cy) / last.cols.length }
    else lines.push({ cy, cols: [r] })
  }
  const out = lines.map((ln) => {
    ln.cols.sort((a, b) => a.x0 - b.x0)
    const x0 = ln.cols[0].x0
    return { p: pg.p, cy: ln.cy, x0, x1: ln.cols.at(-1).x1, t: ln.cols.map(c => c.t.trim()).join(' ').replace(/\s+/g, ' ').trim(), cols: ln.cols.map(c => ({ x0: c.x0, x1: c.x1, t: c.t.trim() })), indent: x0 - margin > 30, margin, vnum: null }
  })
  for (const m of marg) { const l = out.reduce((b, x) => Math.abs(x.cy - (m.y0 + m.y1) / 2) < Math.abs(b.cy - (m.y0 + m.y1) / 2) ? x : b, out[0]); if (l && Math.abs(l.cy - (m.y0 + m.y1) / 2) < 26 && /^\d/.test(m.t)) l.vnum = Number(m.t) }
  const pitch = median(out.slice(1).map((l, i) => l.cy - out[i].cy).filter(g => g > 20 && g < 50)) || 33
  out.forEach((l, i) => { l.pitch = pitch; l.gapB = i ? l.cy - out[i - 1].cy : null })
  return out
}

// ---- 分段标志 ----
const REFPAT = /(\d{1,3}\s*,\s*\d(?:[\d\s.,;\-–—=−()]|[a-c](?![a-zæ]))*)/
const PSREF = /^\s*(?:[Cc]f\.?\s*)?((?:[1-3]\s?)?[A-Z][a-z]{1,5}\.?\s*\d{1,3}\s*[,.]\s*\d.*)$/
const TITLE_KEY = /(libri|epist|actuum|apocal|sancti evang|evangelii|prophet|pauli|iacobi|petri|ioannis|iudae|cantic|baruch|ad (rom|cor|gal|eph|phil|col|thess|tim|tit|hebr))/i
const isTitle = t => { const s = t.replace(/^[^A-Za-z]{0,3}/, ''); return /^(l[eé]ctio(?!nes)|in[ií]tium|ln[ií]tium|inftium)/iu.test(s) && TITLE_KEY.test(flat(s)) && !/^l[eé]ctio\s*(prior|prima|secunda|altera|tertia|quarta|quinta|sexta|septima)\s*$/i.test(s.trim()) }
const isStop = t => /^[^A-Za-z]{0,3}(Lectio\s*(prior|prima|secunda|altera|tertia|quarta|quinta|sexta|septima)|Anno\s*([ABC]\b|primo|secundo)|Evangelium|Psalmus|Alleluia|Allelúia|Versus ante|Cantus ante|Super oblata|Collecta|Ant\.|Post communionem|Pr[aæ]fatio|Feria\b|Dominica\b|DOMINICA\b|Hebdomada\b|Sabbato\b|Memoria\b|Ad Missam|Sequentia|In Vigilia|Missa\b|Oratio\b)/.test(t.trim())
const VERBUM = /(?:^|[.?!»”"’)\s—–-])\s*Verbu[mn][._\s]*D[oó]\s?mini[.,]?\s*\S{0,3}\s*$/ // 允许 “Verbum Dómini tiu”“VerbumDómini.” “Verbu m Dómini. r” 这类尾部噪声

const dehyph = ls => ls.reduce((acc, t) => acc === '' ? t : acc.endsWith('-') ? acc.slice(0, -1) + t : `${acc} ${t}`, '')
// 出处规范化。注意：印刷出处里节段之间是“. ”（句点+空格），句点后无空格的 “1.18” 是连字符被读成了句点（＝1-18）；“10,1”补空格成 “10, 1”
const normRef = s => s.replace(/[=−‒]/g, '—').replace(/([-–]\d)\s+(\d)(?=\D|$)/g, '$1$2').replace(/(\d[a-c]?)\s+\d{1,3}\s*$/, (m, a) => /,/.test(s.slice(0, s.length - m.length + a.length)) ? a : m).replace(/(\d)\.(?=\d)/g, '$1-').replace(/(\d),(?=\d)/g, '$1, ').replace(/\s+/g, ' ').replace(/(\d[a-c]?)\s*[—–]\s*(\d+\s*,)/g, '$1 — $2').replace(/(\d[a-c]?)\s{1,3}(?=\d{1,3}\s*,\s*\d)/g, '$1 — ').replace(/(?<=\d)\s*[Oo](?=\s*[,.\-–;]|\s|$)/g, '0').trim()

// ---- 主解析：整卷按页序成一个行流 ----
function parseVol(volNo) {
  const vol = `vol${volNo}`
  const pages = loadVol(volNo)
  const L = []
  for (const pg of pages) L.push(...pageLines(pg).map(l => ({ ...l, vol })))
  const blocks = []
  let recent = [] // 最近的非正文行（找提要）
  for (let i = 0; i < L.length; i++) {
    const l = L[i]
    const t = l.t.replace(/^[^A-Za-z0-9«»"“]{0,3}/, (m) => /^[«"“]/.test(m) ? m : '')
    // ---- 读经 / 福音 ----
    if (isTitle(l.t)) {
      let head = l.t.replace(/^[^A-Za-z]{0,3}/, '')
      let ref = null
      const m = REFPAT.exec(head)
      if (m && m.index > 8) { ref = m[1]; head = head.slice(0, m.index).trim() }
      let j = i + 1
      // 标题折行 / 出处在下一行
      for (let g = 0; g < 3 && j < L.length; g++, j++) {
        const n = L[j]
        const nt = n.t.replace(/^[^A-Za-z0-9]{0,3}/, '')
        const rm = !ref && REFPAT.exec(nt)
        if (!ref && rm && nt.length - rm[1].length < 45 && (rm.index === 0 || /^(ad\s?[A-Z]|et |beáti|beati|apóst|Pauli|Petri|Ioannis|Iacobi|prim|secund|tert|secúndum|secundum)/i.test(nt))) { ref = rm[1]; const pre = nt.slice(0, rm.index).trim(); if (pre) head += ' ' + pre; continue }
        if (!ref && /^(ad\s?[A-Z]|et |beáti|beati|apóst|Pauli|Petri|Ioannis|Iacobi|prim|secund|tert|Iudæ|prophétæ|prophetae|secúndum|secundum)/i.test(nt) && nt.length < 60 && !n.indent) { head += ' ' + nt; continue }
        break
      }
      const fh = flat(head)
      if (/secundum n\b|secund\w*\s+n\.?\s*,?$/.test(fh)) continue // 弥撒经书说明里的 “Léctio sancti Evangélii secúndum N.”，不是读经
      const isGospel = /evangel|secund\w*\s+(matth|marc|luc|ioann)/.test(fh)
      let book = null
      if (isGospel) book = GOSPELS.find(([re]) => re.test(fh))?.[1] ?? null
      else {
        const hit = BOOKS.find(([re]) => re.test(fh))
        book = hit?.[1] ?? null
        const ord = /\bprim/.test(fh) ? 1 : /\bsecund/.test(fh) ? 2 : /\bterti/.test(fh) ? 3 : 0
        if (ord && book && ORDINAL_BOOKS.includes(book)) book = ord + book
      }
      // 提要：标题之前、上一个分段标志之后的无重音短行
      if (!ref && ['Iud', 'Philem', '2Io', '3Io', 'Abd'].includes(book)) { const n = L[j]; if (n && /^\d[\d\sa-c.\-–]*$/.test(n.t.trim()) && n.t.length < 25) { ref = n.t.trim(); j++ } }
      const sum = recent.filter(r => !ACCENT.test(r.t) && !isStop(r.t) && r.t.length > 8 && !/^\d+$/.test(r.t)).map(r => r.t).slice(-2)
      const body = []
      let k = j, endPage = l.p, done = false
      for (; k < L.length && k < j + 400; k++) {
        const b = L[k]
        if (body.length && (isTitle(b.t) || isStop(b.t) || /^vel\s+(brevior|longior)/i.test(b.t))) break // 注意不能用 \b：“velánda”里 vel 后的 á 在 JS 里算非词字符
        const vm = VERBUM.exec(b.t)
        if (vm) { const txt = b.t.slice(0, vm.index + (/^[.?!»”"’)]/.test(vm[0]) ? 1 : 0)).replace(/[—–\-\s]+$/, ''); if (txt) body.push({ t: txt, indent: b.indent }); endPage = b.p; k++; done = true; break }
        endPage = b.p
        body.push({ t: b.t, indent: b.indent })
      }
      const paras = []
      let buf = []
      body.forEach((b, n) => { if ((b.indent || n === 0) && buf.length) { paras.push(dehyph(buf)); buf = [] } buf.push(b.t) })
      if (buf.length) paras.push(dehyph(buf))
      if (paras.length) blocks.push({ vol, chunk: `p${l.p}`, line: l.p * 1000 + (i % 1000), page: l.p, endPage, kind: isGospel ? 'gospel' : 'reading', book, ref: ref ? normRef(ref) : null, head: head.replace(/\s+/g, ' ').trim(), incipit: sum.join(' '), paras, complete: done, ...(!done && !/[.»?!:”"’)]\s*$/.test(paras.at(-1) ?? '') ? { truncated: true } : {}) })
      i = k - 1
      recent = []
      continue
    }
    // ---- 答唱咏 ----
    if (/^Psalmus\s*resp/i.test(l.t)) {
      let ref = null
      const rest = l.t.replace(/^Psalmus\s*responsorius\.?\s*/i, '').trim()
      if (PSREF.test(rest)) ref = rest
      let j = i + 1
      const body = []
      for (; j < L.length && j < i + 90; j++) {
        const b = L[j]
        if (!ref && !body.length && PSREF.test(b.t) && b.t.length < 70) { ref = b.t; continue }
        if (/^vel\s+Allel/i.test(b.t)) continue // 叠句的替代（复活期用 Allelúia），不属于诗节
        if (isStop(b.t) || isTitle(b.t)) break
        body.push(b)
      }
      if (ref && body.length) blocks.push(psalmBlock(vol, l, ref, body))
      i = j - 1
      recent = []
      continue
    }
    // ---- 福音前欢呼 / Versus ----
    const am = /^(Alleluia|Allelúia|Versus ante Evangelium|Cantus ante Evangelium)\.?\s*(.*)$/i.exec(l.t)
    if (am && !/^Alleluia\.\s*[A-Z]/.test(l.t)) {
      let ref = null
      const rest = am[2].trim()
      if (rest && PSREF.test(rest) && rest.length < 40) ref = rest
      const body = []
      let j = i + 1
      if (rest && !ref && rest.length > 3) body.push({ t: rest })
      for (; j < L.length && j < i + 12; j++) {
        const b = L[j]
        if (isStop(b.t) || isTitle(b.t)) break
        if (!ref && !body.length && PSREF.test(b.t) && b.t.length < 40) { ref = b.t; continue }
        body.push(b)
      }
      // 四旬期式：正文后一行是出处
      if (!ref && body.length) { const last = body.at(-1).t; if (PSREF.test(last) && last.length < 30) { ref = last; body.pop() } }
      // 前言里提到 Alleluia 的说明文字不是欢呼：欢呼块首行必须带叠句/经文标记或 Allelúia，且不超过 8 行
      const okAl = /^(?:[RB℟]\.?|[.,])?\s*All[eé]l[uú]ia|^[^\p{L}]*[℣yvVxXY]\./u.test(body[0]?.t ?? '') || /^(?:Versus|Cantus)/i.test(am[1])
      if (body.length && body.length <= 8 && okAl) blocks.push(alleluiaBlock(vol, l, am[1], ref, body))
      i = j - 1
      recent = []
      continue
    }
    recent.push(l)
    if (recent.length > 4 || isStop(l.t)) recent = isStop(l.t) ? [] : recent.slice(-4)
  }
  return blocks
}

function psalmBlock(vol, l, refLine, body) {
  const head = refLine.replace(/\*/g, '').trim()
  const pm = /^(.*?)\(\s*\S{0,4}\s*\.?\s*:\s*(.*?)\)?\s*$/.exec(head)
  const ref = (pm?.[1] ?? head).trim().replace(/\s+/g, ' ')
  const rref = pm?.[2]?.trim() || null
  const MARK = /(?<=[.;:?!»”"’)])\s*(?:[RB℟]\.?|,)\s*$/
  // 叠句：首个以 R. 起头的行起，到第一个大行距（含）前
  let refrain = null, start = 0
  const first = body.findIndex(b => /^(?:[RB℟]\.?|[.,])\s*(?=[A-ZÆ«"])/.test(b.t))
  if (first >= 0 && first <= 2) {
    const rl = [body[first].t.replace(/^(?:[RB℟]\.?|[.,])\s*/, '')]
    let n = first + 1
    while (n < body.length && !(body[n].gapB != null && body[n].gapB >= body[n].pitch * 1.22) && !MARK.test(rl.at(-1)) && rl.length < 3 && n < first + 3) { rl.push(body[n].t); n++ }
    // 叠句后紧跟的是诗节（有大行距），否则只取第一行
    refrain = rl.join(' ').replace(/\s*(?:℟|R)\.?\s*$/, '').trim()
    start = n
    if (rl.length > 1 && !(body[start]?.gapB >= body[start]?.pitch * 1.22)) { refrain = rl[0].replace(/\s*(?:℟|R)\.?\s*$/, '').trim(); start = first + 1 }
  }
  const stanzas = []
  let cur = []
  const flush = () => { if (cur.length) stanzas.push({ lines: cur }); cur = [] }
  for (let n = start; n < body.length; n++) {
    const b = body[n]
    let t = b.t
    const marked = MARK.test(t) && t.replace(MARK, '').length > 0
    t = t.replace(MARK, '').trim()
    if (b.gapB != null && b.gapB >= b.pitch * 1.3 && cur.length && !marked) flush()
    if (t) cur.push(t)
    if (marked) flush()
  }
  flush()
  const lines = body.map(b => b.t)
  const out = { vol, chunk: `p${l.p}`, page: l.p, kind: 'psalm', ref, rref, lines, stanzas }
  if (refrain) out.refrain = refrain
  return out
}

function alleluiaBlock(vol, l, kw, ref, body) {
  const lines = body.map(b => b.t)
  const text = lines.join(' ').replace(/\s+/g, ' ').trim()
  const kind = /^versus|^cantus/i.test(kw) ? 'versus' : 'alleluia'
  const out = { vol, chunk: `p${l.p}`, page: l.p, kind, ref, lines }
  if (kind === 'alleluia') {
    // “. Allelúia. ℣. 经文 ℟. Allelúia.”
    // 标记 ℣ 常被识别成 y. / V. / x. / v. 或丢失；结尾的 “R. Allelúia.” 可能被页界截掉
    const m = /^[^\p{L}]*(?:[RB℟]\.?)?\s*All[eé]l[uú]ia\.?[\s.]*(?:[℣yvVxXY]\.\s*)?(.*?)\s*(?:(?:[RB℟]\.?|[.,])\s*All[eé]l[uú]ia\.?)?\s*$/su.exec(text)
    if (m && m[1].trim().length > 5) { out.refrain = 'Allelúia.'; out.verse = [m[1].trim().replace(/^[.\s]+/, '').replace(/\s*(?:[RB℟]\.?|[.,])?\s*All[eé]l[uú]ia\.?\s*$/, '')] }
  }
  return out
}

// ---- 出处修复：OCR 丢了章与节之间的逗号（“42-6”＝4, 2-6；“421-30”＝4, 21-30；“1 7-11”＝1, 7-11），或出处落在第一段末（“Caríssimi: 3, 22 — 4, 6”）。
// 候选按“在各位置插逗号”生成，只收在中文出处键里存在（同书卷、章+首节相同）的唯一候选。
const IDX = (() => { try { return Object.keys(JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'public', 'data', 'missale', 'proper', 'readings', 'index.json'), 'utf8'))) } catch { return [] } })()
const zhFirst = new Map() // 书卷 → Set('章,首节')
for (const k of IDX) { const [bk, ns] = k.split('|'); if (!ns || !/^\d/.test(ns)) continue; const p = ns.split('.'); (zhFirst.get(bk) ?? zhFirst.set(bk, new Set()).get(bk)).add(`${p[0]},${p[1]}`) }
function repairRef(b) {
  if (b.ref) return
  // 只有一章的书（犹达书、费肋孟书、若望二三书、亚北底亚）出处没有章号：“17. 20-25”（中文键同样不带章）
  if (['Iud', 'Philem', '2Io', '3Io', 'Abd'].includes(b.book)) { const m1 = /(\d[\d.\s\-–a-c]*)$/.exec(b.head); if (m1) { b.ref = m1[1].replace(/\s+/g, ' ').trim(); b.head = b.head.slice(0, m1.index).trim(); return }
    const p0 = b.paras[0] ?? ''; const m2 = /^(.{0,25}?:)?\s*(\d[\d.\s\-–a-c]*)$/.exec(p0)
    if (m2 && p0.length < 50) { b.ref = m2[2].replace(/\s+/g, ' ').trim(); if (m2[1]) b.paras[0] = m2[1]; else b.paras.shift(); return } }
  // 第一段末尾的出处
  const p0 = b.paras[0] ?? ''
  const m = /(\d{1,3}\s*,\s*\d[\d\s.,;\-–—a-c]*)\s*$/.exec(p0)
  if (m && p0.length < 80) { b.ref = normRef(m[1]); b.paras[0] = p0.slice(0, m.index).trim() || b.paras[0]; if (!b.paras[0]) b.paras.shift(); return }
  // 第一段开头的出处残片：取到第一个大写开头词之前的纯数字串
  let fromPara = null
  {
    const p0 = b.paras[0] ?? ''
    const pm = /^([\d\s.,;\-–a-c]{3,40}?)\s*(?=(?:[A-ZÆ]|$))/.exec(p0)
    if (pm && /\d/.test(pm[1]) && !/^\d{1,3}\s*,\s*\d/.test(pm[1].trim())) { fromPara = pm[1].replace(/[\s,.]+$/, ''); }
  }
  // 标题行末的残片：“851-59”（8, 51-59）、“331-36”、“21 1-5 a. 6 b-7”（章与节之间的逗号丢了）。用 NV 验证“章,首节”是否存在；多个候选再用中文出处键。
  const mm = /(\d[\d\s]*[-–.][\d.\sa-c\-–;,]*|\d+\s+\d[\d.\sa-c\-–;,]*)\s*$/.exec(b.head) ?? (fromPara ? { 1: fromPara, index: -1 } : null)
  if (!mm) return
  const V = nvBook(b.book) ?? {}
  const frag = mm[1].trim().replace(/^(\d+)\.\s+(?=\d)/, '$1 ').replace(/^(\d+),\.\s*/, '$1 ')  // “7. 7-12”“17,. 20-26”＝章 节
  const ok = (c, v) => !!V[c]?.[v]
  let cands = []
  const sp = /^(\d{1,3})\s+(\d.*)$/.exec(frag)
  if (sp) { const v = parseInt(sp[2]); if (ok(Number(sp[1]), v)) cands.push(`${Number(sp[1])}, ${sp[2].replace(/\s+/g, ' ')}`) }
  const lead = /^(\d+)([-–.].*)$/.exec(frag.replace(/\s+/g, ''))
  if (!cands.length && lead) {
    const digits = lead[1]
    for (let n = 1; n < digits.length; n++) { const ch = Number(digits.slice(0, n)), v = Number(digits.slice(n)); if (ok(ch, v)) cands.push(`${ch}, ${v}${lead[2]}`) }
  }
  if (cands.length > 1) { const set = zhFirst.get(b.book) ?? new Set(); const z = cands.filter(c => set.has(c.split(/[-–.]/)[0].replace(/\s/g, ''))); if (z.length) cands = z }
  if (cands.length >= 1) { b.ref = normRef(cands[0]); b.refFrom = 'repair'; if (mm.index >= 0) b.head = b.head.slice(0, mm.index).trim(); else { b.paras[0] = b.paras[0].slice(mm[1].length).replace(/^[\s,.]+/, ''); if (!b.paras[0]) b.paras.shift() } }
}

// 序号书（撒慕尔/列王/编年/玛加伯/格林多…）标题里的 primi/secundi 被 OCR 毁了、没认出序号时：用 NV 同章节的词对第一段做重合度，取最高者
const keyw = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/j/g, 'i').replace(/v/g, 'u').replace(/[^a-z]/g, '')
function fixOrdinal(b) {
  if (b.kind !== 'reading' || !ORDINAL_BOOKS.includes(b.book) || !b.ref) return // 福音的 Io 是若望福音，不是书信
  const words = new Set((b.paras.join(' ').match(/[\p{L}]+/gu) || []).slice(0, 80).map(keyw))
  let best = null
  for (const o of ['1', '2', '3']) {
    const V = nvBook(o + b.book)
    const vs = V && refVerses(b.ref, V)
    if (!vs) continue
    const nv = new Set(vs.flatMap(([c, v]) => (V[c]?.[v] ?? '').match(/[\p{L}]+/gu) || []).map(keyw))
    let hit = 0
    for (const w of words) if (nv.has(w)) hit++
    if (!best || hit > best[0]) best = [hit, o]
  }
  if (best && best[0] >= 8) { b.book = best[1] + b.book; b.refFrom = (b.refFrom ?? '') + 'ordinal' }
}

const all = []
for (const v of argVols) {
  const bl = parseVol(v)
  for (const b of bl) if (b.kind === 'reading' || b.kind === 'gospel') { repairRef(b); fixOrdinal(b) }
  all.push(...bl)
  console.log(`vol${v}：${bl.length} 块（reading ${bl.filter(b => b.kind === 'reading').length}，gospel ${bl.filter(b => b.kind === 'gospel').length}，psalm ${bl.filter(b => b.kind === 'psalm').length}，alleluia ${bl.filter(b => b.kind === 'alleluia').length}，versus ${bl.filter(b => b.kind === 'versus').length}；无书卷 ${bl.filter(b => (b.kind === 'reading' || b.kind === 'gospel') && !b.book).length}，无出处 ${bl.filter(b => (b.kind === 'reading' || b.kind === 'gospel') && !b.ref).length}，没认出 Verbum ${bl.filter(b => b.complete === false).length}）`)
}
fs.mkdirSync(path.join(here, 'out', 'parsed'), { recursive: true })
fs.writeFileSync(path.join(here, 'out', 'parsed', 'rml-blocks-paddle.json'), JSON.stringify(all))
