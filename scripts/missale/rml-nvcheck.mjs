// 用新拉丁通行本（NV，out/nova/ 全书）当“校对参照”（不作正文）核对 1977 读经 OCR：
//  ① 把每个拉丁读经块的词序列与 NV 同书的对应片段做 LCS 对齐（与出处/节号编排无关，按词定位）；
//  ② 对齐失败的尾部（>6 词连续不在 NV 里）＝混入了别的页的文字；对齐率低（<0.5）＝定位错或文字很不同，列出待查；
//  ③ 1:1 替换且“OCR 词不在词表、NV 词在词表、编辑距离小”→ 候选错字改正（正词的重音写法取自 2002 弥撒经书/读经里最常见的同形词）。
// 输出 out/parsed/rml-nvcheck.json；--apply 把候选写进 rml-spell-manual.json 的 words（只收错词在词表外的）。
// 用法：node scripts/missale/rml-nvcheck.mjs [--apply] [--top 80] [--tails] [--poor]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const P = path.join(here, 'out', 'parsed')
const NVDIR = path.join(here, 'out', 'nova')
const BOOK = { Gen: 'vt_genesis', Ex: 'vt_exodus', Lev: 'vt_leviticus', Num: 'vt_numeri', Deut: 'vt_deuteronomii', Ios: 'vt_iosue', Iudic: 'vt_iudicum', Ruth: 'vt_ruth', '1Sam': 'vt_i-samuelis', '2Sam': 'vt_ii-samuelis', '1Reg': 'vt_i-regum', '2Reg': 'vt_ii-regum', '1Chr': 'vt_i-paralipomenon', '2Chr': 'vt_ii-paralipomenon', Esd: 'vt_esdrae', Neh: 'vt_nehemiae', Tob: 'vt_thobis', Iudit: 'vt_iudith', Est: 'vt_esther', '1Mac': 'vt_i-maccabaeorum', '2Mac': 'vt_ii-maccabaeorum', Iob: 'vt_iob', Prov: 'vt_proverbiorum', Eccle: 'vt_ecclesiastes', Cant: 'vt_canticum-canticorum', Sap: 'vt_sapientiae', Sir: 'vt_ecclesiasticus', Is: 'vt_isaiae', Ier: 'vt_ieremiae', Lam: 'vt_lamentationes', Bar: 'vt_baruch', Ez: 'vt_ezechielis', Dan: 'vt_danielis', Os: 'vt_osee', Ioel: 'vt_ioel', Am: 'vt_amos', Abd: 'vt_abdiae', Ion: 'vt_ionae', Mich: 'vt_michaeae', Nah: 'vt_nahum', Hab: 'vt_habacuc', Soph: 'vt_sophoniae', Agg: 'vt_aggaei', Zac: 'vt_zachariae', Mal: 'vt_malachiae', Mt: 'nt_evang-matthaeum', Mc: 'nt_evang-marcum', Lc: 'nt_evang-lucam', Io: 'nt_evang-ioannem', Act: 'nt_actus-apostolorum', Rom: 'nt_epist-romanos', '1Cor': 'nt_epist-i-corinthios', '2Cor': 'nt_epist-ii-corinthios', Gal: 'nt_epist-galatas', Eph: 'nt_epist-ephesios', Phil: 'nt_epist-philippenses', Col: 'nt_epist-colossenses', '1Thess': 'nt_epist-i-thessalonicenses', '2Thess': 'nt_epist-ii-thessalonicenses', '1Tim': 'nt_epist-i-timotheum', '2Tim': 'nt_epist-ii-timotheum', Tit: 'nt_epist-titum', Philem: 'nt_epist-philemonem', Hebr: 'nt_epist-hebraeos', Iac: 'nt_epist-iacobi', '1Petr': 'nt_epist-i-petri', '2Petr': 'nt_epist-ii-petri', '1Io': 'nt_epist-i-ioannis', '2Io': 'nt_epist-ii-ioannis', '3Io': 'nt_epist-iii-ioannis', Iud: 'nt_epist-iudae', Ap: 'nt_apocalypsis-ioannis' }
const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
// 归一：去重音、ae/oe/æ/œ→e、j→i、v→u（NV 用 u/v 与 1977 一致，但 OCR 常混）
const key = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ae|oe/g, 'e').replace(/j/g, 'i').replace(/v/g, 'u').replace(/[^a-z]/g, '')
const words = s => (s.match(/[\p{L}]+/gu) || [])
const nvCache = new Map()
function nvBook(code) {
  if (nvCache.has(code)) return nvCache.get(code)
  const f = path.join(NVDIR, BOOK[code] + '.html')
  if (!BOOK[code] || !fs.existsSync(f)) { nvCache.set(code, null); return null }
  const h = fs.readFileSync(f, 'utf8')
  const body = h.slice(h.indexOf('<body'))
  const txt = dec(body.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\b\d{1,3}\b/g, ' ')
  const raw = words(txt)
  const toks = raw.map(key)
  const g3 = new Map()
  for (let i = 0; i + 2 < toks.length; i++) { const k = toks[i] + ' ' + toks[i + 1] + ' ' + toks[i + 2]; (g3.get(k) ?? g3.set(k, []).get(k)).push(i) }
  const o = { raw, toks, g3 }
  nvCache.set(code, o)
  return o
}
// 词表（2002 弥撒经书 + 读经集），及“归一形 → 最常见的带重音写法”
const freq = new Map(), best = new Map()
const addText = t => { for (const w of words(t)) { const k = key(w); freq.set(k, (freq.get(k) || 0) + 1); const m = best.get(k) ?? new Map(); m.set(w, (m.get(w) || 0) + 1); best.set(k, m) } }
addText(fs.readFileSync(path.join(P, 'missal-la.json'), 'utf8'))
const freqM = new Map(freq) // 仅 2002 弥撒经书的词频（读经 OCR 自身的错词不算“合法”）
const blocks = JSON.parse(fs.readFileSync(path.join(P, 'rml-blocks-fixed.json'), 'utf8')).filter(b => (b.kind === 'reading' || b.kind === 'gospel') && b.book && b.paras?.length)
for (const b of blocks) addText(b.paras.join(' '))
// NV 全书词集（归一形）：错词若本身是 NV 或弥撒经书里出现过的词，视为合法异形，不当错字
const allNv = new Set()
for (const f of fs.readdirSync(NVDIR)) for (const w of words(dec(fs.readFileSync(path.join(NVDIR, f), 'utf8').replace(/<[^>]+>/g, ' ')))) allNv.add(key(w))
const inVoc = w => (freq.get(key(w)) || 0) >= 3
const legit = w => allNv.has(key(w)) || (freqM.get(key(w)) || 0) >= 1
const accented = (nvWord) => { const m = best.get(key(nvWord)); if (!m) return nvWord; const l = [...m.entries()].sort((a, b) => b[1] - a[1]); const cap = /^\p{Lu}/u.test(nvWord); let w = l[0][0]; if (cap) w = w[0].toUpperCase() + w.slice(1); return w }
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length] }

const report = { poor: [], tails: [], noalign: [], pairs: new Map(), valid: new Map(), checked: 0 }
for (const b of blocks) {
  const nv = nvBook(b.book)
  if (!nv) continue
  const rawT = words(b.paras.join(' '))
  const T = rawT.map(key)
  if (T.length < 12) continue
  // 定位：用 T 前 40 词的 3-gram 投票
  const votes = new Map()
  for (let i = 0; i + 2 < Math.min(T.length, 60); i++) for (const p of nv.g3.get(T[i] + ' ' + T[i + 1] + ' ' + T[i + 2]) ?? []) votes.set(p - i, (votes.get(p - i) || 0) + 1)
  let off = null, bv = 0
  for (const [o, v] of votes) if (v > bv) { bv = v; off = o }
  report.checked++
  if (bv < 2) { report.noalign.push(`${b.vol}/${b.chunk}:${b.line} ${b.book} ${b.ref}`); continue }
  const start = Math.max(0, off - 3)
  const W = nv.toks.slice(start, start + Math.ceil(T.length * 4) + 150)
  // LCS（词精确相等）
  const n = T.length, m = W.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = T[i] === W[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const al = []
  let i = 0, j = 0
  while (i < n && j < m) { if (T[i] === W[j]) { al.push([i, j]); i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++ }
  const frac = al.length / n
  const tag = `${b.vol}/${b.chunk}:${b.line} ${b.book} ${b.ref}`
  if (frac < 0.5) report.poor.push(`${frac.toFixed(2)} ${tag}`)
  // 尾部：最后一个对齐点之后还剩多少词
  const lastI = al.length ? al.at(-1)[0] : -1
  if (n - 1 - lastI > 6 && frac >= 0.5) report.tails.push(`${n - 1 - lastI} ${tag} …${rawT.slice(lastI + 1, lastI + 8).join(' ')}`)
  // 1:1 替换
  for (let a = 0; a + 1 < al.length; a++) {
    const [i1, j1] = al[a], [i2, j2] = al[a + 1]
    if (i2 - i1 === 2 && j2 - j1 === 2) {
      const ti = i1 + 1, wj = j1 + 1
      const bad = rawT[ti], good = nv.raw[start + wj]
      if (!bad || !good || T[ti] === W[wj] || bad.length < 3) continue
      if (legit(bad) && inVoc(good) && lev(T[ti], W[wj]) <= 2) { const kk = bad + '→' + good; const e2 = report.valid.get(kk) ?? { bad, good, n: 0, ctx: rawT.slice(Math.max(0, ti - 3), ti + 4).join(' ') }; e2.n++; report.valid.set(kk, e2) }
      if (legit(bad) || !inVoc(good)) continue
      if (lev(T[ti], W[wj]) > Math.max(2, Math.floor(T[ti].length * 0.34))) continue
      const k = bad
      const e = report.pairs.get(k) ?? { bad, good: accented(good), n: 0, ctx: rawT.slice(Math.max(0, ti - 3), ti + 4).join(' '), alts: new Map() }
      e.n++; e.alts.set(accented(good), (e.alts.get(accented(good)) || 0) + 1); report.pairs.set(k, e)
    }
  }
}
const cands = [...report.pairs.values()].map(e => { const l = [...e.alts.entries()].sort((a, b) => b[1] - a[1]); return { bad: e.bad, good: l[0][0], n: e.n, alt: l.length > 1 ? l.slice(1).map(x => x[0] + '×' + x[1]).join(',') : '', ctx: e.ctx } }).sort((a, b) => b.n - a.n)
fs.writeFileSync(path.join(P, 'rml-nvcheck-valid.json'), JSON.stringify([...report.valid.values()].sort((a, b) => b.n - a.n), null, 1))
fs.writeFileSync(path.join(P, 'rml-nvcheck.json'), JSON.stringify({ checked: report.checked, noalign: report.noalign, poor: report.poor, tails: report.tails, cands }, null, 1))
console.log(`核对块 ${report.checked}；定位失败 ${report.noalign.length}；对齐率<0.5 ${report.poor.length}；尾部疑混入 ${report.tails.length}；候选错字改正 ${cands.length}`)
const top = Number(process.argv[process.argv.indexOf('--top') + 1]) || 0
for (const c of cands.slice(0, top)) console.log(`${String(c.n).padStart(3)} ${c.bad} → ${c.good}${c.alt ? ' (另 ' + c.alt + ')' : ''} ｜${c.ctx}`)
if (process.argv.includes('--tails')) console.log(report.tails.join('\n'))
if (process.argv.includes('--poor')) console.log(report.poor.join('\n'))
if (process.argv.includes('--apply')) {
  const f = path.join(here, 'rml-spell-manual.json')
  let txt = fs.readFileSync(f, 'utf8')
  const cur = JSON.parse(txt)
  const have = new Set(Object.keys(cur.words).map(k => k.toLowerCase()))
  // 合法异形（1977 版与 NV 写法不同，不是错字）与高风险短词：不自动改
  const DENY = /^(quicquam|quemdam|quamdam|unquam|eamdem|eundem|sarra|mercenar\w*|bethleem|cananae\w*|chananae\w*|navim|litt\w+|humer\w+|dea|iri|nem|offers|postero|vocabit|adolescent\w*|adolescens|praesit|extendet|nomina|los|ves|ugum|madre|diimensus|dimensus)$/
  const norm0 = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe')
  const ART = /[fF][iíl]|[hH][lib]|rn|rr?e\b|[a-z]{2}[A-Z]|[0-9ìùòàè]|ii|tt[iu]|[jJ][a-z]/
  const take = cands.filter(c => !c.alt && !have.has(c.bad.toLowerCase()) && !DENY.test(norm0(c.bad)) && (c.n >= 2 || ART.test(c.bad)))
  const lastKey = Object.keys(cur.words).at(-1)
  const anchor = JSON.stringify(lastKey) + ': ' + JSON.stringify(cur.words[lastKey])
  const idx = txt.lastIndexOf(anchor)
  if (idx < 0) throw new Error('anchor')
  const end = idx + anchor.length
  txt = txt.slice(0, end) + (take.length ? ',\n    ' + take.map(c => JSON.stringify(c.bad) + ': ' + JSON.stringify(c.good)).join(',\n    ') : '') + txt.slice(end)
  JSON.parse(txt)
  fs.writeFileSync(f, txt)
  console.log('写入 words：', take.length)
}
