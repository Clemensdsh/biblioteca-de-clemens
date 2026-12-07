// 1977 年读经集 OCR（rml-blocks.json）的拉丁错字纠正：out/parsed/rml-blocks.json → rml-blocks-fixed.json（+ rml-spell-report.json/.tsv）。
// 用户定（2026-12-02）：按语境与含义纠正，不只列候选。做法与约束：
//  ① 只纠正有规律的 OCR 误识（æ→re、ci/ti→d、I→l、ó→6、h→b 等）；
//  ② 一个词只有在“不在词表”且“按规则变换后恰好落在可靠词表”时才改；候选多个时取词表频次最高者，频次相同则不改、记入 ambiguous；
//  ③ 可靠词表＝2002 年《罗马弥撒经书》全文词 ∪ 读经 OCR 里带重音/æ 的词（这些段落 OCR 质量好）∪ 第二轮：同一读经集里出现≥3 次且不含可疑模式的词（圣经专名如 Hierosolyma）；
//  ④ 每处改动记在该块的 `fixes: [[原词, 新词], …]`，原文可恢复；全部改动按频次汇总到 rml-spell-report.tsv 供抽查；
//  ⑤ 读经/福音正文里的孤立数字（并入的诗节号）删去（计入 `versesDropped`）；
//  ⑥ 不改标点、不改词序、不增删词（除上述数字）；词表之外且规则也救不了的词原样保留，汇总在报告 unresolved 里。
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const P = join(here, 'out', 'parsed')
const read = n => JSON.parse(readFileSync(join(P, n), 'utf8'))

export const fold = w => w.toLowerCase().replace(/[æǽ]/g, 'ae').replace(/œ/g, 'oe').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/j/g, 'i')
const ACCENTED = /[áéíóúýǽÁÉÍÓÚÝæÆœŒ]/

/** 一块里所有拉丁文本字段 */
function eachText(b, fn) {
  if (b.paras) b.paras = b.paras.map(fn)
  if (b.lines && !b.verse && !b.stanzas) b.lines = b.lines.map(fn) // 欢呼/答唱咏已结构化（verse/stanzas）时 lines 是含标记乱码的原始行（溯源用），不纠正也不用
  if (b.verse) b.verse = b.verse.map(fn)
  if (b.refrain) b.refrain = fn(b.refrain)
  if (b.stanzas) b.stanzas = b.stanzas.map(s => ({ ...s, lines: s.lines.map(fn) }))
  if (b.incipit) b.incipit = fn(b.incipit)
}
const textsOf = (b) => { const out = []; const c = JSON.parse(JSON.stringify(b)); eachText(c, (s) => { out.push(s); return s }); return out }

// ---- 词表 ----
function buildLexicon(blocks) {
  const missal = read('missal-la.json')
  const L1 = new Map()
  const add = (m, t, n = 1) => { const f = fold(t); m.set(f, (m.get(f) || 0) + n) }
  const walk = (o) => {
    if (typeof o === 'string') for (const t of o.match(/\p{L}+/gu) || []) add(L1, t)
    else if (Array.isArray(o)) o.forEach(walk)
    else if (o && typeof o === 'object') Object.values(o).forEach(walk)
  }
  walk(missal)
  for (const n of [...NAMES, ...EXTRA]) L1.set(fold(n), (L1.get(fold(n)) || 0) + 5)
  const L0 = new Map(L1) // 弥撒经书 + 专名/补充词：判断“带重音的 OCR 词是否其实是误识”的基准
  const rmlCount = new Map()
  const accented = new Map()
  for (const b of blocks) for (const s of textsOf(b)) for (const t of s.match(/\p{L}+/gu) || []) {
    if (ACCENTED.test(t)) accented.set(t, (accented.get(t) || 0) + 1)
    add(rmlCount, t)
  }
  // 带重音/æ 的 OCR 词多半质量好，收入可靠词表；但 retérnum（应为 ætérnum）这类“带重音的误识”不能收：按规则能被 L0 救回的不收
  for (const [t, n] of accented) if (!correctToken(t, L0, 0, L0)) add(L1, t, n)
  return { L1, rmlCount }
}

// ---- 规则：对原词（保留大小写与重音）生成变换后的候选 ----
// [正则, 替换]；每个正则的每个匹配位置各生成一个候选（全局替换会漏掉“只有一处该变”的情形）。
// A 档：有把握的系统性误识，可连用至多两步。B 档：通用字符互换，只对全书出现≤2 次的罕见词、且只一步（否则会把罕见真词改成别的词，如 mille→mitte）。
const RULES_A = [
  [/re/g, 'æ'], [/Re/g, 'Æ'], [/ee/g, 'æ'], // qure→quæ, terrre→terræ, hrec→hæc, creli→cæli, quee→quæ
  [/d/g, 'ci'], [/d/g, 'ti'], // disdpulis→discipulis, iusdtire→iustitire
  [/6/g, 'ó'], [/6/g, 'o'], [/0/g, 'o'], // d6minus→dóminus
  [/^l(?=[a-zæ])/g, 'I'], [/^L(?=[a-zæ])/g, 'I'], // lesus→Iesus, lsrael→Israel, lerusalem→Ierusalem
  [/uh/g, 'ub'], [/ah/g, 'ab'], [/Uh/g, 'Ub'], [/Ah/g, 'Ab'], [/ili/g, 'ill'], // uhi→ubi, ilio→illo
  [/rh/g, 'rb'], [/lh/g, 'lb'], // Verhum→Verbum
  // f 实为 i：拉丁文里 f 不会紧跟 d/t/v/p/x/m，也不会在词首接 n（dedfsti→dedisti, vfrgines, propftius, fnvicem）
  [/(?<=[dtvpxmDTVPXM])f/g, 'i'], [/^f(?=n)/g, 'i'], [/^F(?=n)/g, 'I'],
  [/^I(?=[a-zæ]*[aeiou])/g, 'l'], // Ianceas→lanceas（词首 I 实为 l）
  [/(?<=[iI])ru(?=[dt])/g, 'tu'], // fortirudo→fortitudo, servirutis→servitutis, multirudine→multitudine（-itudo/-itutis 的 t 被认成 r）
]
const RULES_B = [
  [/l/g, 'i'], [/i/g, 'l'], // Fllius→Filius, mllibus→milibus（不做 l↔I 词中互换：Flebat→FIebat 是坏改）
  [/h/g, 'b'], [/b/g, 'h'], // hahet→habet, bomines→homines
  [/rn/g, 'm'], [/m/g, 'rn'], [/ii/g, 'u'], [/u/g, 'ii'], [/n/g, 'u'], [/u/g, 'n'], // spiriturn→spiritum, voliintas→voluntas
  [/c/g, 'e'], [/e/g, 'c'], [/1/g, 'l'], [/1/g, 'i'], [/5/g, 's'], [/9/g, 'g'],
]
/** 读经里常见而弥撒经书词表缺的普通词形（用 æ 拼写；只补词表，不改文本） */
// -rre 结尾的正常动词原形（否则会被 re→æ 的规则误改成 auferæ）
const EXTRA_VERBS = 'auferre ferre offerre conferre referre differre inferre deferre transferre praeferre afferre currere'.split(' ')
const EXTRA = [...EXTRA_VERBS, ...'pænitentia pænitentiam pænitentiæ pænitere pænitet pænitentes pænitentiis prædicans prædicare prædicabat prædicatio ædificare ædificatio æstimare æquitas'.split(' ')]

/** 圣经专名与少量常见词（词表里常缺）；不在弥撒经书里，也未必出现≥3 次 */
const NAMES = 'Isaias Isaiae Hieremias Hierusalem Hierosolyma Hierosolymam Ioannes Ioannis Ioanni Iohannes Iesus Iesu Iesum Israel Iacob Iudaea Iudaeam Moyses Moysen Moysi Abraham Abrahae Isaac David Salomon Samuel Saul Eliseus Elias Ezechiel Daniel Ionas Ioel Amos Osee Michaeas Habacuc Sophonias Aggaeus Zacharias Malachias Baruch Tobias Iudith Esther Iob Matthaeus Marcus Lucas Paulus Petrus Timotheus Titus Philemon Barnabas Silvanus Corinthios Galatas Ephesios Philippenses Colossenses Thessalonicenses Hebraeos Romanos Iosue Iosias Ezechias Nehemias Esdras Tharsis Babylon Sion Nazareth Bethlehem Galilaea Samaria Capharnaum Iordanis Iordanem Pharisaei Sadducaei'.split(' ')
function once(tok, rules) {
  const out = new Set()
  for (const [re, rep] of rules) {
    for (const m of tok.matchAll(re)) {
      out.add(tok.slice(0, m.index) + rep + tok.slice(m.index + m[0].length))
    }
  }
  return out
}
function candidates(tok, rare) {
  const c1 = once(tok, RULES_A)
  const all = new Map([...c1].map(c => [c, 1]))
  for (const c of c1) for (const d of once(c, RULES_A)) if (!all.has(d)) all.set(d, 2)
  if (rare) for (const c of once(tok, RULES_B)) if (!all.has(c)) all.set(c, 3) // 3＝B 档，排在 A 档之后
  all.delete(tok)
  return all
}

const isWord = t => /^[\p{L}\d]*\p{L}[\p{L}\d]*$/u.test(t) // 含撇号的是 OCR 标记碎片（Il' li'），不动；词内可含被误识的数字（d6minus、p6pulum）
const MIN_LEX = 2 // 候选在词表里至少出现 2 次（避免单次出现的缩写/碎片如 Iji）

/** 词表词的前 6 个字母（折叠后）集合：用于“词干检验”——词表里没有这个词形，但有同词干的词（prædicabunt ↔ prædicare） */
const stemCache = new WeakMap()
function stems(lex) {
  if (!stemCache.has(lex)) {
    const s = new Set()
    for (const w of lex.keys()) if (w.length >= 7) s.add(w.slice(0, 6))
    stemCache.set(lex, s)
  }
  return stemCache.get(lex)
}

// ---- 通配修复（W 档）：词里出现拉丁文不会有的字符（数字、k/w/y、词中大写）= OCR 把某个（些）字母认成了它 ----
// 把每个可疑字符换成 a–z 或常见双字母（ci ti li ll ni ri ic il），至多换两处；换出的词在词表里唯一（按频次，≥2 次）才改。
// 例：AlJeluia→Alleluia（J→l）、aJtare→altare、aHcui→alicui（H→li）、benedkat→benedicat（k→ic）、a3ternam→æternam（3→e）。
const SUSPECT = /[\dkwyKWY`]|(?<=\p{Ll})\p{Lu}/gu
const FILL = [...'abcdefghilmnoprstuæ', 'ci', 'ti', 'li', 'll', 'ni', 'ri', 'ic', 'il', 'ra', 'ui']
function wildcard(tok, lex) {
  if (tok.length < 5) return null // 短词（Moy→Mori、l11→leo）太容易误改
  const spots = [...tok.matchAll(SUSPECT)].map(m => m.index)
  if (!spots.length || spots.length > 2) return null
  const hits = new Map()
  const build = (i, cur) => {
    if (i === spots.length) { const f = fold(cur); if (lex.has(f) && lex.get(f) >= MIN_LEX) hits.set(cur, lex.get(f)); return }
    // 按位置顺序替换：已替换部分的长度变化用 offset 跟踪
    for (const r of FILL) {
      const off = cur.length - tok.length
      const p = spots[i] + off
      build(i + 1, cur.slice(0, p) + r + cur.slice(p + 1))
    }
  }
  build(0, tok)
  if (!hits.size) return null
  const sorted = [...hits].sort((a, b) => b[1] - a[1])
  if (sorted.length > 1 && sorted[0][1] === sorted[1][1] && fold(sorted[0][0]) !== fold(sorted[1][0])) return null
  // 首字母大小写保持原样
  let fixed = sorted[0][0]
  if (/^\p{Lu}/u.test(tok) && /^\p{Ll}/u.test(fixed)) fixed = cap(fixed)
  return fixed
}

// 无歧义的误识（拉丁文里不存在这些字母组合），不查词表直接转换：词首 prre-、qure、sreculu-、hrec、词首 lret-、词首 crel-、dremon-
const BLIND = [
  [/^([Pp])rre/, '$1ræ'], [/qure/g, 'quæ'], [/^([Ss])reculu/, '$1æculu'], [/^([Hh])rec$/, '$1æc'],
  [/^([Ll])ret(?=[aeiou])/, '$1æt'], [/^([Cc])rel(?=[aeiou])/, '$1æl'], [/^([Dd])remon/, '$1æmon'],
  [/^l:?E(?=[a-zé])/, 'Æ'], // lEgypti、lEdificans、l:Egypti
  [/(?<=\p{L})i6c(?=\p{L})/u, 'ific'], // sancti6cationis→sanctificationis（fi 被识别成 6）
  // 词内的数字 6 一律是 ó（contenti6ne→contentióne、cust6diens、mut6rum）；下一遍再按词表补其他错
  [/(?<=\p{L})6(?=\p{L})/u, 'ó'], [/^6(?=\p{L})/u, 'ó'],
  // 拉丁文没有 k：词中的 k 是 ic（iudkiis→iudiciis、maledktus→maledictus、radkem→radicem、derelkta→derelicta）
  [/(?<=\p{L})k(?=\p{L})/u, 'ic'],
  // 词内两侧都是字母的数字 1 是 i（synagog1s→synagogis、susc1p1am→suscipiam）
  [/(?<=\p{L})1(?=\p{L})/u, 'i'],
]

export function correctToken(tok, lex, count = Infinity, stemLex = lex) {
  if (!isWord(tok) || tok.length < 3) return null
  const f = fold(tok)
  if (lex.has(f)) return null
  for (const [re, rep] of BLIND) if (re.test(tok)) return { tok, fixed: tok.replace(re, rep), tier: 'K' }
  // 先让 A 档规则（含 6→ó、0→o）试过，不行再用通配修复
  const w = (() => { const a = candidates(tok, false); for (const [c] of a) if (lex.has(fold(c)) && lex.get(fold(c)) >= MIN_LEX) return null; return wildcard(tok, lex) })()
  if (w) return { tok, fixed: w, tier: 'W' }
  const cands = candidates(tok, count <= 1) // B 档只对全书仅出现 1 次的词（出现 2 次的如 Flebat、area 可能是真词）
  let best = null, ambiguous = false
  const midCap = /\p{Ll}\p{Lu}/u
  // 词干档（S）：词表里没有候选这个词形，但前 6 个字母与词表某词相同；只接受 A 档一步变换、原词≥7 字母、变换含 æ（æ 误识成 re/ee 是最典型的）
  // 约束：①原词自己的前 6 个字母若已是词表词干，则原词多半是合法词（destrueret、ieiunare），不改；②æ 不能紧跟元音（iæ 除外）
  // 词干只用可靠词表（弥撒经书 + 带重音词），不用含 OCR 错词的第二轮词表
  if (tok.length >= 7 && !stems(stemLex).has(f.slice(0, 6))) {
    const afterVowel = /[aeouAEOU][æÆ]/
    const sc = [...cands].filter(([c, steps]) => steps === 1 && /[æÆ]/.test(c) && !/[æÆ]/.test(tok) && !afterVowel.test(c) && stems(stemLex).has(fold(c).slice(0, 6)) && !(midCap.test(c) && !midCap.test(tok)))
    const picks = [...new Set(sc.map(([c]) => c))]
    // 词表里有精确词形的候选优先（走下面的主流程）；这里只处理主流程找不到时
    const exact = [...cands].some(([c, s]) => lex.has(fold(c)) && lex.get(fold(c)) >= (s === 3 ? 8 : MIN_LEX))
    if (!exact && picks.length === 1) return { tok, fixed: picks[0], tier: 'S' }
  }
  for (const [c, steps] of cands) {
    const fc = fold(c)
    if (!lex.has(fc) || lex.get(fc) < (steps === 3 ? 8 : MIN_LEX) || fc.length < 4 && steps > 1) continue // B 档候选须在词表里常见（≥8 次）
    if (midCap.test(c) && !midCap.test(tok)) continue // 不产生词中大写（FIlius）
    const score = [steps, -lex.get(fc)]
    if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && score[1] < best.score[1])) { best = { c, score, fc }; ambiguous = false }
    else if (score[0] === best.score[0] && score[1] === best.score[1] && fold(c) !== best.fc) ambiguous = true
  }
  if (!best) return null
  return ambiguous ? { ambiguous: true, tok, pick: best.c } : { tok, fixed: best.c, tier: best.score[0] === 3 ? 'B' : 'A' }
}

// ---- 人工纠正表（按语境逐个判断的结果）：scripts/missale/rml-spell-manual.json ----
// { "phrases": [["idip urn sapel'e", "idipsum sapere"]],  // 整串替换（词被 OCR 拆开/并起来的）
//   "words":   { "usdpite": "suscípite" } }                // 单词替换；键大小写敏感，首字母大写的变体自动按小写键处理
const MANUAL = (() => { try { return JSON.parse(readFileSync(join(here, 'rml-spell-manual.json'), 'utf8')) } catch { return { phrases: [], words: {} } } })()
const cap = s => s.charAt(0).toUpperCase() + s.slice(1)
function manualWord(tok) {
  const w = MANUAL.words || {}
  if (w[tok] != null) return w[tok]
  const low = tok.charAt(0).toLowerCase() + tok.slice(1)
  if (low !== tok && w[low] != null) return cap(w[low])
  return null
}
function applyPhrases(s, log) {
  for (const [from, to] of MANUAL.phrases || []) if (s.includes(from)) { s = s.split(from).join(to); log.fixes.push([from, to, 'M']) }
  return s
}

function fixLine(s, lex, log, counts, stemLex) {
  s = applyPhrases(s, log)
  return s.replace(/[\p{L}\d'’]*\p{L}[\p{L}\d'’]*/gu, (tok0) => {
    // 紧贴在词首的诗节号（0Crédidi、2Domus、18Vota）：去掉数字
    let tok = tok0
    // 词首多余的撇号（'Dominum、'qui）：OCR 把开引号认成了撇号
    const q = /^['’]+(?=\p{L})/u.exec(tok0)
    if (q) { tok = tok0.slice(q[0].length); log.fixes.push([tok0, tok, 'Q']) }
    const lead = /^(\d{1,3})(?=\p{Lu})/u.exec(tok)
    if (lead) { const t1 = tok.slice(lead[1].length); log.fixes.push([tok, t1, 'V']); tok = t1 }
    else {
      // 小写词前的数字（12et）：去掉数字后恰好是词表词才去
      const l2 = /^(\d{1,3})(?=\p{Ll}{2,})/u.exec(tok0)
      if (l2 && lex.has(fold(tok0.slice(l2[1].length)))) { tok = tok0.slice(l2[1].length); log.fixes.push([tok0, tok, 'V']) }
    }
    const m = manualWord(tok)
    if (m != null) { log.fixes.push([tok, m, 'M']); return m }
    // 词中间的大写字母（LocUtus、fUerint、exsUltet）是 OCR 噪声：除首字母外全部小写（AllelUia→Allelúia 之类交给词表）
    if (/\p{Ll}\p{Lu}/u.test(tok) && !/^\p{Lu}+$/u.test(tok)) {
      const low = tok.charAt(0) + tok.slice(1).toLowerCase()
      if (low !== tok) { log.fixes.push([tok, low, 'C']); tok = low }
    }
    const r = correctToken(tok, lex, counts.get(fold(tok)) || 0, stemLex)
    if (!r) return tok
    if (r.ambiguous) { log.ambiguous.push([tok, r.pick]); return tok }
    let cur = r.fixed
    let tier = r.tier
    // 第二遍：词首无歧义转换（lretitire→lætitire）后，词尾的 re→æ 等再按词表补一次
    const r2 = correctToken(cur, lex, 0, stemLex)
    if (r2 && !r2.ambiguous) { cur = r2.fixed; tier = `${tier}${r2.tier}` }
    log.fixes.push([tok, cur, tier])
    return cur
  })
}

if (process.argv[1] && process.argv[1].endsWith('rml-spell.mjs')) {
  const blocks = read('rml-blocks.json')
  const { L1, rmlCount } = buildLexicon(blocks)
  // 第二轮词表：读经集里出现≥3 次的词，且按规则没有救得回 L1 词表的候选（避免把系统性误识当作“正确”词）
  const counts = new Map()
  for (const [f, n] of rmlCount) counts.set(fold(f), (counts.get(fold(f)) || 0) + n)
  const L2 = new Map(L1)
  for (const [key, n] of counts) {
    // 只有 A 档规则能救回的词（系统性误识）不进词表；其余（真词如 mille、mari、arcam）按出现次数收入
    if (n >= 3 && !L1.has(key) && !correctToken(key, L1, 0)) L2.set(key, n)
  }
  const log = { fixes: [], ambiguous: [] }
  let touched = 0, versesDropped = 0, dots = 0
  const out = blocks.map((b) => {
    const nb = JSON.parse(JSON.stringify(b))
    const local = { fixes: [], ambiguous: [] }
    const isReading = nb.kind === 'reading' || nb.kind === 'gospel'
    eachText(nb, (s) => {
      let t = s
      if (isReading) {
        const before = t
        t = t.replace(/(^|\s)\d{1,3}(?=\s)/g, '$1').replace(/\s{2,}/g, ' ').trim()
        if (t !== before) versesDropped++
      }
      // 词中夹的句点（cæ.lorum、vitu.lus、si.mal）：OCR 把断行连字符识别成了句点；两个小写字母之间的句点不可能是标点
      t = t.replace(/(\p{Ll})\.(?=\p{Ll})/gu, (m, a) => { dots++; return a })
      // 词中的 '. 或 ': （iusti'.tia、habui'.stis、nostr::e 的残留）：断行连字符的识别碎片
      t = t.replace(/(\p{L})'\.(?=\p{L})/gu, (m, a) => { dots++; return a })
      // 残留的叠句标记碎片（Il'· I!'· il'·）：以“·”结尾的短词元，拉丁文里不会有“·”
      t = t.replace(/(^|\s)\S{0,4}·(?=\s|$)/gu, '$1').replace(/\s{2,}/g, ' ').trim()
      return fixLine(t, L2, local, counts, L1)
    })
    if (local.fixes.length) { nb.fixes = local.fixes.map(([a, c]) => [a, c]); touched++ }
    log.fixes.push(...local.fixes); log.ambiguous.push(...local.ambiguous)
    return nb
  })
  writeFileSync(join(P, 'rml-blocks-fixed.json'), JSON.stringify(out))
  const tally = (pairs) => { const m = new Map(); for (const [a, b, t] of pairs) { const k = `${a}\t${b}${t ? `\t${t}` : ''}`; m.set(k, (m.get(k) || 0) + 1) } return [...m.entries()].sort((x, y) => y[1] - x[1]) }
  const fx = tally(log.fixes)
  writeFileSync(join(P, 'rml-spell-report.tsv'), fx.map(([k, n]) => `${n}\t${k}`).join('\n'))
  // 仍不在词表的词（按频次）
  const unresolved = new Map()
  for (const b of out) for (const s of textsOf(b)) for (const t of s.match(/[\p{L}\d'’]*\p{L}[\p{L}\d'’]*/gu) || []) if (t.length >= 3 && !L2.has(fold(t))) unresolved.set(t, (unresolved.get(t) || 0) + 1)
  const un = [...unresolved.entries()].sort((a, b) => b[1] - a[1])
  writeFileSync(join(P, 'rml-spell-report.json'), JSON.stringify({ 改正词次: log.fixes.length, 改正词种: fx.length, 含改动的块: touched, 删去的诗节号行: versesDropped, 歧义: tally(log.ambiguous).slice(0, 80), 仍不在词表词种: un.length, 仍不在词表前200: un.slice(0, 200) }, null, 1))
  console.log({ 词表L1: L1.size, 词表L2: L2.size, 改正词次: log.fixes.length, 改正词种: fx.length, 含改动的块: touched, 删去的诗节号行: versesDropped, 删去词中句点: dots, 歧义: log.ambiguous.length, 仍不在词表词种: un.length })
  console.log('前40项改动：', fx.slice(0, 40).map(([k, n]) => `${k.replace('\t', '→')}×${n}`).join('  '))
  console.log('仍不在词表前60：', un.slice(0, 60).map(([w, n]) => `${w}×${n}`).join('  '))

  // ---- --suspects：不在词表、且与词表词编辑距离≤2 的词（可能是 OCR 错字）+ 上下文，供按语境人工判断 ----
  if (process.argv.includes('--suspects')) {
    const lev = (a, b, max) => {
      if (Math.abs(a.length - b.length) > max) return max + 1
      let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
      for (let i = 1; i <= a.length; i++) {
        const cur = [i]
        let rowMin = i
        for (let j = 1; j <= b.length; j++) {
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
          if (cur[j] < rowMin) rowMin = cur[j]
        }
        if (rowMin > max) return max + 1
        prev = cur
      }
      return prev[b.length]
    }
    const byLen = new Map()
    for (const [w, n] of L2) { if (n < 2) continue; (byLen.get(w.length) || byLen.set(w.length, []).get(w.length)).push([w, n]) }
    const occ = new Map() // token → { n, ctx:[] }
    out.forEach((b, bi) => {
      for (const s of textsOf(b)) {
        const words = s.split(/\s+/)
        words.forEach((wd, wi) => {
          for (const tok of wd.match(/[\p{L}\d'’]*\p{L}[\p{L}\d'’]*/gu) || []) {
            if (tok.length < 4 || L2.has(fold(tok))) continue
            const o = occ.get(tok) || occ.set(tok, { n: 0, ctx: [] }).get(tok)
            o.n++
            if (o.ctx.length < 2) o.ctx.push(`${b.kind} ${b.ref || ''} | …${words.slice(Math.max(0, wi - 5), wi + 6).join(' ')}…`)
          }
        })
      }
    })
    const sus = []
    // 已审阅且判断为真词（或暂不处理）的词：scripts/missale/rml-spell-reviewed.json {"words":[…]}，不再出现在待审列表里
    const reviewed = new Set((() => { try { return JSON.parse(readFileSync(join(here, 'rml-spell-reviewed.json'), 'utf8')).words } catch { return [] } })())
    for (const [tok, o] of occ) {
      if (reviewed.has(tok)) continue
      const f = fold(tok)
      const near = []
      for (let L = f.length - 2; L <= f.length + 2; L++) for (const [w, n] of byLen.get(L) || []) {
        const d = lev(f, w, 2)
        if (d <= 2) near.push([w, d, n])
      }
      // 差异只在词尾（共同前缀≥长度-3）多半是词表缺的变格（ursus/ursum），不是 OCR 错字：跳过；OCR 错字多出在词中
      const stemShared = w => { let i = 0; while (i < f.length && i < w.length && f[i] === w[i]) i++; return i }
      const mid = near.filter(([w]) => stemShared(w) < Math.max(f.length, w.length) - 3)
      if (!mid.length) continue
      near.length = 0; near.push(...mid)
      near.sort((a, b) => a[1] - b[1] || b[2] - a[2])
      sus.push({ tok, n: o.n, near: near.slice(0, 4).map(([w, d, n]) => `${w}(${d},${n})`), ctx: o.ctx })
    }
    sus.sort((a, b) => b.n - a.n || a.tok.localeCompare(b.tok))
    writeFileSync(join(P, 'rml-suspects.json'), JSON.stringify(sus, null, 1))
    console.log('可疑词种（不在词表、编辑距离≤2 有近邻）：', sus.length, '词次', sus.reduce((a, s) => a + s.n, 0))
  }
}
