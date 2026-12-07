// 受难史拉丁（1977 年 Missale Romanum cum lectionibus）：从 PaddleOCR 的版面结果（rml-paddle.py → out/paddle/*.json）解析成 rml-passion-la.json，
// 供 build-passion.mjs 并入（键 Pass|Mt/Mc/Lc/Io；forms: long/short，paras: [{ t }]；1977 版此处没有角色标记，所以拉丁不带 r）。
// 版面规则（3 倍缩放的像素）：页眉（y<110）丢弃；行首缩进（x0 比本页左边距大 >30）＝新段；斜体提要行（不缩进、大写开头、前后行距都明显大）丢弃但存为 notes；
// 行末连字符＝断词，与下一行接起来；从标题 “Pássio Dómini nostri Iesu Christi secúndum …” 起、到含 “Verbum Dómini” 的行止为一式；标题前有 “vel brevior” 的是短式。
// 词级修补（OCR 的两类系统性错）：①词间空格丢失（“præcédamvos”“inte”）——词表外词若能拆成两个都在词表里的词则拆；
// ②æ 被认成 á/é（“prádium”→“prædium”，“Zebedái”→“Zebedǽi”→按本站惯例写 æ）——词表外词把一处 a/á/e/é 换成 æ 后在词表里则换。
// 之后用 NV 做对齐核对（--check 列出差异，不自动改）。用法：node scripts/missale/rml-passion-la.mjs [--check]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const P = path.join(here, 'out', 'parsed')
const norm = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe')

// ---- 词表 ----
const freq = new Map()
const add = t => { for (const w of t.match(/[\p{L}]+/gu) || []) { const k = norm(w); freq.set(k, (freq.get(k) || 0) + 1) } }
add(fs.readFileSync(path.join(P, 'missal-la.json'), 'utf8'))
const nvDir = path.join(here, 'out', 'nova')
const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
for (const f of fs.readdirSync(nvDir)) add(dec(fs.readFileSync(path.join(nvDir, f), 'utf8').replace(/<[^>]+>/g, ' ')))
const rb = JSON.parse(fs.readFileSync(path.join(P, 'rml-blocks-fixed.json'), 'utf8'))
const rfreq = new Map()
for (const b of rb) for (const p of b.paras ?? []) for (const w of p.match(/[\p{L}]+/gu) || []) { const k = norm(w); rfreq.set(k, (rfreq.get(k) || 0) + 1) }
// 已知词：NV 里出现过（受难史各章本来就在 NV 里，这样不会把 Dormíte、exémit 这类真词当错词），或弥撒经书 ≥2 次，或读经集自身 ≥6 次
const nvSet = new Set()
for (const f of fs.readdirSync(nvDir)) for (const w of dec(fs.readFileSync(path.join(nvDir, f), 'utf8').replace(/<[^>]+>/g, ' ')).match(/[\p{L}]+/gu) || []) nvSet.add(norm(w))
// 注意不用读经集自身的词频：Marker 的 OCR 错词（Iudáis、Hlium…）在读经集里也出现很多次，会被当成真词
const known = w => { const k = norm(w); return nvSet.has(k) || (freq.get(k) || 0) >= 2 }
const score = w => { const k = norm(w); return (freq.get(k) || 0) + (rfreq.get(k) || 0) }

// 人工核定的单词改正（逐个看过页图或 NV 对照）与“是真词、别动”的词（1977 版拼写与 NV 不同）
const MANUAL = { 'præcédamvos': 'præcédam vos', 'numquamscandalizábor': 'numquam scandalizábor', 'appretiavérunta': 'appretiavérunt a', 'adimpletiónemhabent': 'adimpletiónem habent', 'Cómmovetpópulum': 'Cómmovet pópulum', 'Verehic': 'Vere hic', 'indútumveste': 'indútum veste', 'eiusharúndine': 'eius harúndine', 'Suscepétunt': 'Suscepérunt', 'Pilátoprásidi': 'Piláto præsidi', 'eshóminis': 'es hóminis', tempio: 'templo', harúndinemn: 'harúndinem', fremébantin: 'fremébant in', illiaurículam: 'illi aurículam', ills: 'illis', Calvárix: 'Calváriæ', quæx: 'quæ', qux: 'quæ', Numquidego: 'Numquid ego' }
const KEEP = new Set(['eúmdem', 'rétulit', 'Cáiapham', 'Pilátum', 'Pilátus', 'Cæpit', 'tædere', 'angáriant', 'Golgotha', 'sabacthani', 'corbanam'])
const FUNC = new Set('et in ad de ex ab ut ne si ei me te se ac at ob non qui quo est sum eum illi illa vos nos tibi mihi sed cum per pro sub sine ita iam hoc haec id autem enim ergo quia nam aut vel sic tunc'.split(' '))
// 受难史各式的出处（OCR 的出处行常被毁，按 PDF 文字层核定）
const REFS = { 'Mt long': '26, 14 — 27, 66', 'Mt short': '27, 11-54', 'Mc long': '14, 1 — 15, 47', 'Mc short': '15, 1-39', 'Lc long': '22, 14 — 23, 56', 'Lc short': '23, 1-49', 'Io long': '18, 1 — 19, 42' }
/** 词表外的词：①拆成两词；②a/e→æ。返回 [新词串, 规则] 或 undefined */
function fixWord(w) {
  if (MANUAL[w]) return [MANUAL[w], 'manual']
  if (KEEP.has(w) || known(w) || w.length < 3) return undefined
  // ③m 被认成 in / mn / n（euin、eumn、eun、cuin、cumn）
  for (const [re, to] of [[/in$/, 'm'], [/mn$/, 'm'], [/n$/, 'm']]) { const c = w.replace(re, to); if (c !== w && known(c)) return [c, 'm'] }
  // ②æ
  for (let i = 0; i < w.length; i++) {
    if (!/[aeáéAE]/.test(w[i]) || (w[i - 1] && /[aeáé]/.test(w[i - 1]))) continue
    const c = w.slice(0, i) + (w[i] === 'A' || w[i] === 'E' ? 'Æ' : 'æ') + w.slice(i + 1)
    if (known(c)) return [c, 'ae']
  }
  // ①拆词（保留原词的重音）：两部分各 ≥2 字母、都已知，取较小一方频次最高的拆法
  let best
  for (let i = 2; i <= w.length - 2; i++) {
    const a = w.slice(0, i), b = w.slice(i)
    if (known(a) && known(b)) {
      // 只拆“功能词 + 实词”或“两个都很常见的词”，避免把 eúmdem、rétulit 这类真词拆坏
      const fa = FUNC.has(norm(a)), fb = FUNC.has(norm(b))
      const ok = (fa && score(b) >= 5) || (fb && score(a) >= 5) || (a.length >= 3 && b.length >= 3 && score(a) >= 3 && score(b) >= 3 && w.length >= 8)
      const s = ok ? Math.min(score(a), score(b)) : 0
      if (!best || s > best[0]) best = [s, `${a} ${b}`]
    }
  }
  if (best && best[0] >= 5) return [best[1], 'split']
  return undefined
}
const PHRASES = [['Cy renáum', 'Cyrenæum'], ['di gnum', 'dignum'], ['Pilátoprásidi Non licet mittere eos in corbanam quia pretium sanguinis est', 'Piláto præsidi']]
const fixLine = (t, log) => PHRASES.reduce((s, [a, b]) => s.split(a).join(b), t).replace(/[\p{L}]+/gu, (w) => { const f = fixWord(w); if (f) { log.push([w, f[0], f[1]]); return f[0] } return w })

// ---- 版面 → 段 ----
const pages = {}
for (const f of fs.readdirSync(path.join(here, 'out', 'paddle'))) if (/^vol2-passio.*\.json$/.test(f)) Object.assign(pages, JSON.parse(fs.readFileSync(path.join(here, 'out', 'paddle', f), 'utf8')))
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
const lines = [] // 全部页的正文行（按页序）
for (const p of Object.keys(pages).map(Number).sort((a, b) => a - b)) {
  const body = pages[p].filter(r => r.y0 >= 110)
  if (!body.length) continue
  const xs = body.map(r => r.x0).sort((a, b) => a - b)
  const margin = xs[Math.floor(xs.length * 0.25)]
  const pitch = median(body.slice(1).map((r, i) => r.y0 - body[i].y0).filter(g => g > 20 && g < 50)) || 33
  body.forEach((r, i) => lines.push({
    p, t: r.t.trim(), indent: r.x0 - margin > 30, s: r.s,
    gapB: i ? r.y0 - body[i - 1].y0 : null, gapA: i < body.length - 1 ? body[i + 1].y0 - r.y0 : null, pitch,
  }))
}
// 斜体探测：Marker 的输出里斜体写作 *…*（每段提要都是斜体）；Paddle 行的字母二元组大部分落在某个斜体片段里，即视为提要行
const bigrams = s => { const k = norm(s).replace(/[^a-z]/g, ''); const o = new Set(); for (let i = 0; i + 1 < k.length; i++) o.add(k.slice(i, i + 2)); return o }
const italicSets = []
{
  const root = path.join(here, 'out', 'rml1977', 'marker')
  for (const d of fs.readdirSync(root)) if (/^vol2[xyzvw]?$/.test(d)) for (const c of fs.readdirSync(path.join(root, d))) {
    const f = path.join(root, d, c, 'vol2', 'vol2.md')
    if (!fs.existsSync(f)) continue
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?<!\*)\*([^*\n]{8,160})\*(?!\*)/g)) italicSets.push(bigrams(m[1]))
  }
}
const isItalic = t => {
  const b = bigrams(t)
  if (b.size < 8) return false
  return italicSets.some(s => { let n = 0; for (const x of b) if (s.has(x)) n++; const uni = new Set([...b, ...s]).size; return n / uni >= 0.72 })
}
// 提要行（1977 年版每段前的斜体小标题）的特征：①不带任何重音符号（正文几乎每行都有）②不缩进、≥3 词、无数字 ③大写开头且前行距明显大（页首行距未知也算），或紧接着上一提要行（两行以上的提要）
const ACCENT = /[áéíóúÁÉÍÓÚǽ]/
const summaryLike = (l, prev) => !l.indent && !ACCENT.test(l.t) && !/\d/.test(l.t) && (prev ? l.gapB == null || l.gapB <= l.pitch * 1.25 : (l.t.split(/\s+/).length >= 3 || (l.t.split(/\s+/).length >= 2 && l.gapB != null && l.gapB >= l.pitch * 1.35)) && /^[A-ZÆŒ]/.test(l.t) && (l.gapB == null || l.gapB >= l.pitch * 1.35))

const isSummary = l => !l.indent && /^[A-ZÆŒ]/.test(l.t) && !l.t.endsWith('-') && (l.gapB ?? 999) >= l.pitch * 1.5 && (l.gapA ?? 999) >= l.pitch * 1.25 && !(l.gapB == null && l.gapA == null)

/** 同一段的各行接起来：行末连字符＝断词，直接接；否则加空格 */
const joinLines = ls => ls.reduce((acc, t) => acc === '' ? t : acc.endsWith('-') ? acc.slice(0, -1) + t : `${acc} ${t}`, '')
const TITLE = /^P[aá]ssio\s+D[oó]mini\s+nostri/i
const EVANG = [[/Matth/i, 'Mt'], [/Marc/i, 'Mc'], [/Luc/i, 'Lc'], [/Io.?nnem|Joann/i, 'Io']]
const HEAD = { Mt: 'Pássio Dómini nostri Iesu Christi secúndum Matthǽum', Mc: 'Pássio Dómini nostri Iesu Christi secúndum Marcum', Lc: 'Pássio Dómini nostri Iesu Christi secúndum Lucam', Io: 'Pássio Dómini nostri Iesu Christi secúndum Ioánnem' }
const out = {}
const fixes = []
let cur = null
let vel = false
let prevSum = false
for (let i = 0; i < lines.length; i++) {
  const l = lines[i]
  if (!cur) {
    if (/^vel brevior/i.test(l.t)) { vel = true; continue }
    if (TITLE.test(l.t)) {
      const book = EVANG.find(([re]) => re.test(l.t))?.[1]
      if (!book) continue
      // 出处：标题同一行之后的一行（右对齐的 “26, 14 — 27, 66”）
      // 标题后至多两行是出处/星号（出处按 REFS 核定，这里只负责跳过）
      let ref = ''
      for (let j = 1; j <= 2; j++) { const n = lines[i + 1]; if (n && /^[*\d\s,.—–\-]{1,24}$/.test(n.t) && n.t.length < 24) { if (/\d/.test(n.t) && !ref) ref = n.t.replace(/\s*[^\d,\s\-–—.]+\s*/g, ' — ').replace(/\s+/g, ' ').trim(); i++ } }
      cur = { book, id: vel ? 'short' : 'long', ref, paras: [], notes: [], buf: [], first: true }
      vel = false

    }
    continue
  }
  const rub = /^Hic ?genuflectitur/i.test(l.t)
  const sum = !rub && summaryLike(l, prevSum)
  prevSum = sum || rub // 跪下默思的说明之后常紧跟着下一段的提要行
  if (sum) { cur.notes.push(l.t); continue }
  if (rub) { // 仪式说明（跪下默思片刻）：单独成段，标 rubric
    if (cur.buf.length) { cur.paras.push(joinLines(cur.buf)); cur.buf = [] }
    cur.paras.push({ rubric: l.t.replace(/etpausatur/, 'et pausatur').replace(/Hicgenuflectitur/, 'Hic genuflectitur').replace(/^(.*?aliquantulum\.?).*$/, '$1').replace(/\s+/g, ' ').trim() })
    cur.first = false
    continue
  }
  let t = l.t
  const end = /(?:[—–-]\s*)?Verbum D[oó]mini\.?\s*$/.exec(t)
  if (end) t = t.slice(0, end.index).replace(/[—–\-\s]+$/, '')
  const startsPara = l.indent || cur.first
  if (startsPara && cur.buf.length) { cur.paras.push(joinLines(cur.buf)); cur.buf = [] }
  cur.first = false
  if (t) cur.buf.push(t)
  if (end) {
    if (cur.buf.length) cur.paras.push(joinLines(cur.buf))
    ;(out[`Pass|${cur.book}`] ||= { head: HEAD[cur.book], source: '1977-paddleocr', forms: [] }).forms.push({
      id: cur.id, label: cur.book === 'Io' ? 'Totum' : cur.id === 'long' ? 'Forma longior' : 'Forma brevior', ref: REFS[`${cur.book} ${cur.id}`] ?? cur.ref, notes: cur.notes,
      paras: cur.paras.map(t => typeof t === 'object' ? { t: t.rubric, rubric: true } : ({ t: fixLine(t.replace(/\s*\*+/g, '').replace(/(?:^|\s)\d{1,3}(?=\s|$)/g, '').replace(/\s+/g, ' ').trim(), fixes) })).filter(p => p.t),
    })
    cur = null
  }
}
for (const v of Object.values(out)) v.forms.sort((a, b) => (a.id === 'long' ? 0 : 1) - (b.id === 'long' ? 0 : 1))
fs.writeFileSync(path.join(here, 'rml-passion-la.json'), JSON.stringify(out, null, 1))
for (const [k, v] of Object.entries(out)) console.log(k, v.forms.map(f => `${f.id} ${f.ref} ${f.paras.length}段 ${f.paras.map(p => p.t).join(' ').split(/\s+/).length}词 提要${f.notes.length}`).join(' | '))
console.log(`词级修补 ${fixes.length} 处：`, fixes.slice(0, 60).map(([a, b, r]) => `${a}→${b}(${r})`).join('  '))

if (process.argv.includes('--unknown')) {
  const u = new Map()
  for (const v of Object.values(out)) for (const f of v.forms) for (const p of f.paras) for (const w of p.t.match(/[\p{L}]+/gu) || []) if (!known(w) && !KEEP.has(w)) u.set(w, (u.get(w) || 0) + 1)
  console.log('词表外：', [...u.entries()].sort((a, b) => b[1] - a[1]).map(([w, n]) => w + '×' + n).join('  '))
}
