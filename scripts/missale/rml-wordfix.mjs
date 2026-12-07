// PaddleOCR 拉丁文的词级修补（读经、答唱咏、欢呼共用；受难史 rml-passion-la.mjs 里有同源的一份）。只动“词表外”的词：
//   ①字形：ø→œ、ÆE→Æ、ì→（删）、ı→i；o/ó→œ（fóderis→fœderis）；a/á/e/é→æ（prádium→prædium、Zebedái→Zebedæi）；x→æ（sux→suæ）
//   ②fi 连字丢 i（confrmásti→confirmásti）：插入一个 i 后唯一已知
//   ③m：词尾 in/mn/n → m（euin→eum、eumn→eum、eun→eum）
//   ④拆粘连词（递归，至多 3 段）：各部分都是已知词（至少一个是功能词，或都常见）才拆（VerbumDómini、spargéndumportántes）
//   ⑤合并断词：行末连字符丢了，“voluntá tem”→“voluntátem”（前一词词表外而合起来是已知词）
// 已知词＝NV 全书出现过、或 2002 年弥撒经书出现 ≥2 次。不用读经集自身词频（Marker 时代的 OCR 错词在里面也很多）。
// 人工表 rml-wordfix-manual.json：{ words: {错→对}, keep: [真词，别动], phrases: [[找, 换]] }。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
export const norm = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe')
const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
const freq = new Map(), nvSet = new Set()
for (const w of fs.readFileSync(path.join(here, 'out', 'parsed', 'missal-la.json'), 'utf8').match(/[\p{L}]+/gu) || []) { const k = norm(w); freq.set(k, (freq.get(k) || 0) + 1) }
const nvDir = path.join(here, 'out', 'nova')
for (const f of fs.readdirSync(nvDir)) for (const w of dec(fs.readFileSync(path.join(nvDir, f), 'utf8').replace(/<[^>]+>/g, ' ')).match(/[\p{L}]+/gu) || []) { const k = norm(w); nvSet.add(k); freq.set(k, (freq.get(k) || 0) + 1) }
export const known = w => { const k = norm(w); return nvSet.has(k) || (freq.get(k) || 0) >= 2 }
const score = w => freq.get(norm(w)) || 0
let MAN = { words: {}, keep: [], phrases: [] }
try { MAN = { ...MAN, ...JSON.parse(fs.readFileSync(path.join(here, 'rml-wordfix-manual.json'), 'utf8')) } } catch { /* 没有则跳过 */ }
const KEEP = new Set(MAN.keep)
const FUNC = new Set('illo illud illis ipsi ipsum omni et in ad de ex ab ut ne si ei me te se ac at ob non qui quo est sum eum illi illa vos nos tibi mihi sed cum per pro sub sine ita iam hoc haec id autem enim ergo quia nam aut vel sic tunc nec quod quam quem cuius ille ipse omnes omnis suis suum eius sunt erat eis eos'.split(' '))

// 拆粘连词：只拆成两段，两段都必须是已知词，并且有证据表明是粘连而不是一个真词：
//  ①这两个词在语料里相邻出现过 ≥2 次（“in conspéctu”“et inhabitábo”“díriget mansuétos”——别处干净识别的地方出现过）；或
//  ②一段是功能词（非介词性前缀）、另一段已知且 ≥3 字母、词频 ≥5（et|ut|non|sed… + 实词）。
// 没有证据的不拆（Perambulábam、narrábis、posteritátis 是真词；曾被拆成 narrá bis、post erit át is）。
let bigram = new Map()
export const setBigram = m => { bigram = m }
export const bigramKey = (a, b) => norm(a) + ' ' + norm(b)
const PREFIX = new Set(['in', 'ad', 'de', 'ex', 'ab', 'ob', 'per', 'pro', 'sub', 'cum', 're'])
function split(w) {
  let best
  for (let i = 2; i <= w.length - 2; i++) {
    const a = w.slice(0, i), b = w.slice(i)
    if (!(known(a) && known(b))) continue
    const fa = FUNC.has(norm(a)) && !PREFIX.has(norm(a)), fb = FUNC.has(norm(b))
    const evidence = (bigram.get(bigramKey(a, b)) || 0) >= 2
    const strong = (fa && b.length >= 3 && score(b) >= 5) || (fb && a.length >= 3 && score(a) >= 5 && (b.length >= 3 || evidence))
    if (!(evidence || strong)) continue
    const s = (bigram.get(bigramKey(a, b)) || 0) * 1000 + Math.min(score(a), score(b))
    if (!best || s > best[0]) best = [s, a, b]
  }
  return best ? best[1] + ' ' + best[2] : undefined
}

export function fixWord(w) {
  if (MAN.words[w]) return [MAN.words[w], 'manual']
  if (/[øıì]/.test(w)) { const c = w.replace(/ø/g, 'œ').replace(/ı/g, 'i').replace(/ì/g, ''); if (c !== w) { const f2 = fixWord(c); return [f2 ? f2[0] : c, 'glyph'] } }
  if (/^ÆE/.test(w) || /^æe/.test(w)) { const c = w.replace(/^ÆE/, 'Æ').replace(/^æe/, 'æ'); const f2 = fixWord(c); return [f2 ? f2[0] : c, 'glyph'] }
  // 词中出现“小写+大写”＝两个词粘在一起（VerbumDómini、etIerúsalem）：拉丁词不会有词中大写，直接在大写处断开，各段再单独修
  if (/[a-zæœáéíóú][A-ZÆŒÁÉÍÓÚ]/.test(w)) return [w.replace(/([a-zæœáéíóú])(?=[A-ZÆŒÁÉÍÓÚ])/g, '$1 ').split(' ').map(p => { const f = fixWord(p); return f ? f[0] : p }).join(' '), 'split-cap']
  if (KEEP.has(w) || known(w) || w.length < 3) return undefined
  // æ → œ（fædus→fœdus：œ 常被读成 æ）
  for (let i = 0; i < w.length; i++) if (w[i] === 'æ') { const c = w.slice(0, i) + 'œ' + w.slice(i + 1); if (known(c)) return [c, 'ae-oe'] }
  // o/ó → œ（fóderis→fœderis）
  for (let i = 0; i < w.length; i++) if (/[oó]/.test(w[i])) { const c = w.slice(0, i) + 'œ' + w.slice(i + 1); if (known(c) && !known(w)) return [c, 'oe'] }
  // 丢了 i（confrmásti）：在每个 f/l/c/r/p 之后试插一个 i，唯一已知才收
  const ins = new Set()
  for (let i = 1; i < w.length; i++) { if (w[i - 1] !== 'f' || w[i] === 'i') continue; const c = w.slice(0, i) + 'i' + w.slice(i); if (known(c) && score(c) >= 5) ins.add(c) }
  if (ins.size === 1) return [[...ins][0], 'ins-i']
  // 字形混淆：m 被读成 rn / in / ni（eurn→eum、oinni→omni、auteni→autem），u→ii（单处替换、结果已知才收，且唯一）
  { const sub = new Set(); for (const [a, b] of [['rn', 'm'], ['in', 'm'], ['ni', 'm'], ['ii', 'u']]) { let i = -1; while ((i = w.indexOf(a, i + 1)) >= 0) { const c = w.slice(0, i) + b + w.slice(i + a.length); if (c !== w && known(c) && score(c) >= 5) sub.add(c) } } if (sub.size === 1) return [[...sub][0], 'confusion'] }
  { const insA = new Set(); for (let i = 1; i < w.length; i++) { const c = w.slice(0, i) + 'æ' + w.slice(i); if (known(c) && score(c) >= 5) insA.add(c) } if (insA.size === 1) return [[...insA][0], 'ins-ae'] }
  for (const [re, to] of [[/in$/, 'm'], [/mn$/, 'm'], [/n$/, 'm']]) { const c = w.replace(re, to); if (c !== w && known(c)) return [c, 'm'] }
  if (/x$/.test(w)) { const c = w.replace(/x$/, 'æ'); if (known(c)) return [c, 'ae'] }
  for (let i = 0; i < w.length; i++) {
    if (!(/[áéÁÉ]/.test(w[i]) || (i === 0 && /[Ee]/.test(w[i]))) || (w[i - 1] && /[aeáé]/.test(w[i - 1]))) continue
    const c = w.slice(0, i) + (w[i] === 'A' || w[i] === 'E' ? 'Æ' : 'æ') + w.slice(i + 1)
    if (known(c)) return [c, 'ae']
  }
  const sp = split(w)
  if (sp) return [sp, 'split']
  return undefined
}
/** 修一行文字；log 收集 [原词, 新词, 规则] */
export function fixLine(t, log = []) {
  let s = (MAN.phrases ?? []).reduce((acc, [a, b]) => acc.split(a).join(b), t)
  s = s.replace(/[$_]+/g, ' ').replace(/([a-zæœáéíóúǽ])([,;:])(?=[a-zæœáéíóúǽ])/gi, '$1$2 ').replace(/\s{2,}/g, ' ').replace(/^\s+|\s+$/g, '')
  s = s.replace(/[\p{L}]+/gu, (w) => { const f = fixWord(w); if (f && f[0] !== w) { log.push([w, f[0], f[1]]); return f[0] } return w })
  // ⑤合并断词：“voluntá tem”
  // （逐词顺序扫描：用正则一次吃掉两词会漏掉“et pru déntia”里的 pru déntia）
  const joinSeq = (str, test, rule) => {
    const out = []
    for (const tok of str.split(' ')) {
      const prev = out[out.length - 1]
      if (prev !== undefined && /^[\p{L}]{2,}$/u.test(prev) && /^[\p{L}]{2,}$/u.test(tok) && test(prev, tok)) { log.push([prev + ' ' + tok, prev + tok, rule]); out[out.length - 1] = prev + tok }
      else out.push(tok)
    }
    return out.join(' ')
  }
  s = joinSeq(s, (a, b) => !known(a) && !KEEP.has(a) && known(a + b) && score(a + b) >= 3, 'join')
  // 断词中间夹着页边诗节号或误识的标点（pópu- 19 lum、communió. nem）：去掉夹杂物后是已知词才合并
  s = s.replace(/([\p{L}]{2,})(?:-\s*(?:\d{1,3}\s+)?|\.\s+)([\p{L}]{2,})(?![\p{L}])/gu, (m, a, b) => (!KEEP.has(b) && (m.includes('-') ? known(a + b) && score(a + b) >= 3 : (!known(b) && known(a + b) && score(a + b) >= 5))) ? (log.push([m, a + b, 'join3']), a + b) : m)
  // 前一段是（碰巧已知的）词、后一段是词表外的短碎片（Pa trem、hómi nem、communió nem）：合起来是已知词才合并
  s = joinSeq(s, (a, b) => b.length <= 5 && !known(b) && !KEEP.has(b) && !FUNC.has(norm(a)) && known(a + b) && score(a + b) >= 3, 'join2')
  return s
}
