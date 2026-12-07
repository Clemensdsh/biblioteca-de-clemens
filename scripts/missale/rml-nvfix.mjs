// 逐处（不是全局）用 NV 校对参照改“词表内的错词”：OCR 把真词读成另一个真词（bis←his、lam←Iam、eum←cum、domo←homo、dem←fidem…），
// 全局替换会改坏真实用法（Mc 14,30 的 bis），所以只在“该块与 NV 同书对应片段 1:1 对齐、编辑距离 1、替换的字符对属 OCR 常见混淆、
// 且 NV 词在弥撒经书里远比 OCR 词常见”时，改这一处。读 out/parsed/rml-blocks-fixed.json，写回，并在块的 fixes 里记 [原词,新词,'NV']。
// 用法：node scripts/missale/rml-nvfix.mjs [--dry] [--show 60]（rml-clean.mjs 在 rml-spell 之后自动调用）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const P = path.join(here, 'out', 'parsed')
const NVDIR = path.join(here, 'out', 'nova')
const BOOK = { Gen: 'vt_genesis', Ex: 'vt_exodus', Lev: 'vt_leviticus', Num: 'vt_numeri', Deut: 'vt_deuteronomii', Ios: 'vt_iosue', Iudic: 'vt_iudicum', Ruth: 'vt_ruth', '1Sam': 'vt_i-samuelis', '2Sam': 'vt_ii-samuelis', '1Reg': 'vt_i-regum', '2Reg': 'vt_ii-regum', '1Chr': 'vt_i-paralipomenon', '2Chr': 'vt_ii-paralipomenon', Esd: 'vt_esdrae', Neh: 'vt_nehemiae', Tob: 'vt_thobis', Iudit: 'vt_iudith', Est: 'vt_esther', '1Mac': 'vt_i-maccabaeorum', '2Mac': 'vt_ii-maccabaeorum', Iob: 'vt_iob', Prov: 'vt_proverbiorum', Eccle: 'vt_ecclesiastes', Cant: 'vt_canticum-canticorum', Sap: 'vt_sapientiae', Sir: 'vt_ecclesiasticus', Is: 'vt_isaiae', Ier: 'vt_ieremiae', Lam: 'vt_lamentationes', Bar: 'vt_baruch', Ez: 'vt_ezechielis', Dan: 'vt_danielis', Os: 'vt_osee', Ioel: 'vt_ioel', Am: 'vt_amos', Abd: 'vt_abdiae', Ion: 'vt_ionae', Mich: 'vt_michaeae', Nah: 'vt_nahum', Hab: 'vt_habacuc', Soph: 'vt_sophoniae', Agg: 'vt_aggaei', Zac: 'vt_zachariae', Mal: 'vt_malachiae', Mt: 'nt_evang-matthaeum', Mc: 'nt_evang-marcum', Lc: 'nt_evang-lucam', Io: 'nt_evang-ioannem', Act: 'nt_actus-apostolorum', Rom: 'nt_epist-romanos', '1Cor': 'nt_epist-i-corinthios', '2Cor': 'nt_epist-ii-corinthios', Gal: 'nt_epist-galatas', Eph: 'nt_epist-ephesios', Phil: 'nt_epist-philippenses', Col: 'nt_epist-colossenses', '1Thess': 'nt_epist-i-thessalonicenses', '2Thess': 'nt_epist-ii-thessalonicenses', '1Tim': 'nt_epist-i-timotheum', '2Tim': 'nt_epist-ii-timotheum', Tit: 'nt_epist-titum', Philem: 'nt_epist-philemonem', Hebr: 'nt_epist-hebraeos', Iac: 'nt_epist-iacobi', '1Petr': 'nt_epist-i-petri', '2Petr': 'nt_epist-ii-petri', '1Io': 'nt_epist-i-ioannis', '2Io': 'nt_epist-ii-ioannis', '3Io': 'nt_epist-iii-ioannis', Iud: 'nt_epist-iudae', Ap: 'nt_apocalypsis-ioannis' }
const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
const key = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ae|oe/g, 'e').replace(/j/g, 'i').replace(/v/g, 'u').replace(/[^a-z]/g, '')
const WRE = /[\p{L}]+/gu
const words = s => s.match(WRE) || []
const cache = new Map()
function nvBook(code) {
  if (cache.has(code)) return cache.get(code)
  const f = path.join(NVDIR, (BOOK[code] ?? '') + '.html')
  if (!BOOK[code] || !fs.existsSync(f)) { cache.set(code, null); return null }
  const h = fs.readFileSync(f, 'utf8')
  const txt = dec(h.slice(h.indexOf('<body')).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\b\d{1,3}\b/g, ' ')
  const raw = words(txt), toks = raw.map(key), g3 = new Map()
  for (let i = 0; i + 2 < toks.length; i++) { const k = toks[i] + ' ' + toks[i + 1] + ' ' + toks[i + 2]; (g3.get(k) ?? g3.set(k, []).get(k)).push(i) }
  const o = { raw, toks, g3 }
  cache.set(code, o)
  return o
}
const mf = new Map()
const forms = new Map()
for (const w of words(fs.readFileSync(path.join(P, 'missal-la.json'), 'utf8'))) { const k = key(w); mf.set(k, (mf.get(k) || 0) + 1); const m = forms.get(k) ?? new Map(); m.set(w.toLowerCase(), (m.get(w.toLowerCase()) || 0) + 1); forms.set(k, m) }
const FORM = new Map([...forms].map(([k, m]) => [k, [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]]))
// OCR 常见的单字符混淆对（归一形上）
const CONF = new Set(['b|h', 'h|b', 'l|i', 'i|l', 'c|e', 'e|c', 'c|o', 'o|c', 'u|n', 'n|u', 't|l', 'l|t', 'f|t', 't|f', 'f|i', 'i|f', 'r|n', 'n|r', 'u|a', 'a|u', 'o|e', 'e|o', 'd|h', 'h|d', 'm|n', 'n|m', 's|a', 'a|s'])
function confusable(a, b) {
  if (a.length === b.length) { let d = -1; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { if (d >= 0) return false; d = i } return d >= 0 && CONF.has(a[d] + '|' + b[d]) }
  return false
}
const dry = process.argv.includes('--dry')
const blocks = JSON.parse(fs.readFileSync(path.join(P, 'rml-blocks-fixed.json'), 'utf8'))
let changed = 0, nb = 0
const tails = []
const seen = new Map()
for (const b of blocks) {
  if ((b.kind !== 'reading' && b.kind !== 'gospel') || !b.paras?.length || !b.book) continue
  const nv = nvBook(b.book)
  if (!nv) continue
  // 取各段词的位置
  const spans = []
  b.paras.forEach((p, pi) => { for (const m of p.matchAll(WRE)) spans.push({ pi, at: m.index, w: m[0] }) })
  const T = spans.map(s => key(s.w))
  if (T.length < 12) continue
  const votes = new Map()
  for (let i = 0; i + 2 < Math.min(T.length, 60); i++) for (const p of nv.g3.get(T[i] + ' ' + T[i + 1] + ' ' + T[i + 2]) ?? []) votes.set(p - i, (votes.get(p - i) || 0) + 1)
  let off = null, bv = 0
  for (const [o, v] of votes) if (v > bv) { bv = v; off = o }
  if (bv < 2) continue
  const start = Math.max(0, off - 3)
  const W = nv.toks.slice(start, start + Math.ceil(T.length * 4) + 150)
  const n = T.length, m = W.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = T[i] === W[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const al = []
  let i = 0, j = 0
  while (i < n && j < m) { if (T[i] === W[j]) { al.push([i, j]); i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++ }
  if (al.length / n < 0.6) continue
  // 尾部混入：最后一个对齐点之后还有≥4 个词、且含祷词/标题/欢呼等标志——截去（只在块尾，截点取标志出现处）
  {
    const lastI = al.at(-1)?.[0] ?? -1
    if (n - 1 - lastI >= 4) {
      const tailSpans = spans.slice(lastI + 1)
      const tailText = tailSpans.map(s => s.w).join(' ')
      const mk = /(Alleluia|Allel[uú]ia|Verbum D[oó]mini|Collecta|[Ss]uper oblata|Post communionem|De Communi|Per Christum|Per D[oó]minum|Ant ad|Die (?:ianuarii|februarii|martii|aprilis|maii|iunii|iulii|augusti|septembris|octobris|novembris|decembris)|Pro missionariis)/.exec(b.book === 'Ap' ? tailText.replace(/Allel[uú]?ia/g, '') : tailText)
      if (mk) {
        // 标志在 tailText 中的词序号 → span
        const upto = tailText.slice(0, mk.index).split(' ').filter(Boolean).length
        const cutSpan = tailSpans[upto]
        if (cutSpan) {
          tails.push(`${b.vol}/${b.chunk}:${b.line} ${b.book} ${b.ref} 截自“${tailText.slice(Math.max(0, mk.index - 20), mk.index + 40)}”`)
          if (!dry) {
            b.paras[cutSpan.pi] = b.paras[cutSpan.pi].slice(0, cutSpan.at).replace(/[\s,;:]+$/, '')
            b.paras = b.paras.slice(0, cutSpan.pi + 1).filter(p => p.trim())
            ;(b.fixes ??= []).push(['(尾部混入)', tailText.slice(mk.index, mk.index + 30), 'NV-tail'])
          }
          continue
        }
      }
    }
  }
  const edits = []
  for (let a = 0; a + 1 < al.length; a++) {
    const [i1, j1] = al[a], [i2, j2] = al[a + 1]
    if (i2 - i1 !== 2 || j2 - j1 !== 2) continue
    const ti = i1 + 1, wj = j1 + 1
    const kb = T[ti], kg = W[wj]
    if (kb === kg || kb.length < 2 || !confusable(kb, kg)) continue
    if (kb.length <= 2 && !['ah', 'ci', 'bi'].includes(kb)) continue
    const fb = mf.get(kb) || 0, fg = mf.get(kg) || 0
    if (fb >= 15 || fg < 10 + 20 * fb) continue // NV 词须远比 OCR 词常见，且 OCR 词本身不是常用词
    // 新词写法：取弥撒经书里最常见的同形写法（带重音）；词首大小写：随原词，或原词在段首/句首时大写
    const orig = spans[ti].w
    const sp = spans[ti]
    const before = b.paras[sp.pi].slice(0, sp.at).replace(/[\s«"“‘'(]+$/u, '')
    const sentStart = before === '' || /[.?!:;]$/.test(before) || /[.?!»”"]$/.test(before)
    let neu = FORM.get(kg) ?? nv.raw[start + wj].toLowerCase()
    neu = (/^\p{Lu}/u.test(orig) || (sentStart && /^[lI]/.test(orig))) ? neu[0].toUpperCase() + neu.slice(1) : neu[0].toLowerCase() + neu.slice(1)
    edits.push({ ti, orig, neu })
  }
  if (!edits.length) continue
  nb++
  for (const e of edits.sort((x, y) => y.ti - x.ti)) {
    const s = spans[e.ti]
    b.paras[s.pi] = b.paras[s.pi].slice(0, s.at) + e.neu + b.paras[s.pi].slice(s.at + e.orig.length)
    ;(b.fixes ??= []).push([e.orig, e.neu, 'NV'])
    changed++
    const k = e.orig + '→' + e.neu
    seen.set(k, (seen.get(k) || 0) + 1)
  }
}
console.log(`尾部混入截去 ${tails.length} 处`)
if (process.argv.includes('--tails')) console.log(tails.join('\n'))
console.log(`NV 逐处校改：${nb} 块、${changed} 处；种类 ${seen.size}`)
const show = Number(process.argv[process.argv.indexOf('--show') + 1]) || 0
if (show) console.log([...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, show).map(([k, n]) => k + '×' + n).join('  '))
if (!dry) fs.writeFileSync(path.join(P, 'rml-blocks-fixed.json'), JSON.stringify(blocks))
