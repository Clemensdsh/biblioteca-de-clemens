// 答唱咏的叠句与诗节分行：把 parse-rml.mjs 切出的 psalm 块 `lines`（OCR 行）整理为 { refrain, stanzas:[{v?, lines}] }。
// OCR 里叠句标记（℟.）被识别成各种乱码（“�·”“111·”“J!i.”“R.”“iy.”…），出现在两处：首行行首（叠句本身）与每个诗节末尾。
// 做法：按结构识别，不靠枚举——标记是行首/行尾 ≤6 字符的短词元，不含 a/e/o/æ 小写元音，或含符号（·�♀!'<)}*）；
// 纯字母的词元只在前面紧跟句末标点（. : ; ? ! » ” "）时才算标记，避免吃掉真正的拉丁词。
// 诗节编号（行首的 1 2 4 5…）取 v（仅当是干净数字）；行内孤立的数字词元是被 OCR 并入正文的诗节号，删去。
// 此处只做结构整理，不改拉丁字词（错字另在后处理里按候选清单人工复核）。

const SYMBOL = /[·�♀!'<)}*`|]/
const SENT_END = /[.:;?!»”"]$/

// 无 a/e/o/æ 元音、可能出现在行尾/行首的真实拉丁短词（不当作标记）
const LATIN_SHORT = /^(tui|sui|ibi|mihi|tibi|sibi|nisi|cum|sub|ut|in|ad|hic|his|illi|ipsi|nunc|dum|ubi|qui|cui|huic|tu|vis|vir|sum|sunt|fui|mundi|Christi|Iesu|Dei|Domini)[.,;:!?]*$/i

/** 词元是否像叠句标记（不含前后文条件） */
export function looksLikeMarker(tok) {
  if (!tok || tok.length > 7) return false
  const t = tok.replace(/^\*+|\*+$/g, '')
  if (LATIN_SHORT.test(t)) return false
  if (/^R\.?$/.test(t)) return true
  if (/^[»”"“«]+$/.test(tok)) return false
  if (/^\d+$/.test(t)) return false
  if (/[a-zæ]{4,}/.test(t)) return false
  if (SYMBOL.test(tok)) return /^[^\p{L}]*[IiJjLl1!fBpytrR]?[^\p{L}]*[IiJjLlfpt1]?[^\p{L}]*$/u.test(t) || !/[aeoæ]/.test(t)
  return t.length <= 4 && !/[aeoæ]/.test(t) && /\.$/.test(t)
}

/** 取行尾标记：返回 [去掉标记后的行, 是否有标记] */
function stripTrailingMarker(line) {
  const m = /^(.*?)(?:\s+)(\S{1,7})\s*$/.exec(line)
  if (!m) return [line, false]
  const [, rest, tok] = m
  const t = tok.replace(/^\*+|\*+$/g, '')
  const withSymbol = SYMBOL.test(tok) || /^R\.?$/.test(t)
  const ok = looksLikeMarker(tok) && (withSymbol || SENT_END.test(rest.trimEnd()))
  return ok ? [rest.trimEnd(), true] : [line, false]
}

function stripLeadingMarker(line) {
  line = line.replace(/^(\S{1,4})\s+([·.])\s+/, '$1$2 ') // “111 · Benedicam” → “111· Benedicam”
  const m = /^(\S{1,7})\s+(.*)$/.exec(line)
  if (!m) return [line, false]
  const t = m[1].replace(/^\*+|\*+$/g, '')
  const withSymbol = SYMBOL.test(m[1]) || /^R\.?$/.test(t) || /^[IiJjLl1]{1,3}[.]$/.test(t)
  // 行首以句点结尾、≤5 字符、无 a/e/o/æ 元音的词元（“Ifi.”“Pf.”“p.”“ljz.”“yti.”“,.”“I\.”）
  const dotted = !LATIN_SHORT.test(t) && t.length <= 5 && /\.$/.test(t) && !/[aeoæ]/.test(t) && !/^\d+\.$/.test(t) && !/[a-z]{4,}/.test(t)
  return (looksLikeMarker(m[1]) && withSymbol) || dotted ? [m[2], true] : [line, false]
}

/** 叠句有时被 OCR 放进 rref 字段：“cf. 7)♀. Florébit in diébus eius iustitia”“4 bc)R. Tu es sacérdos in ætérnum”，后半句落在下一行 */
function refrainFromRref(rref) {
  const m = /\)\s*(\S{1,6})\s+(.+)$/.exec(rref || '')
  return m && looksLikeMarker(m[1]) ? clean(m[2]) : null
}

const clean = s => s.replace(/<\/?sup>/g, '').replace(/\s+/g, ' ').trim()

/**
 * @param {string[]} lines psalm 块的 OCR 行
 * @returns {{ refrain: string|null, stanzas: Array<{ v?: number, lines: string[] }>, markers: number }}
 */
export function structurePsalm(lines, rref) {
  const src = lines.map(clean).filter(Boolean)
  let refrain = null
  let start = 0
  if (src.length) {
    const [rest, had] = stripLeadingMarker(src[0])
    if (had) {
      refrain = stripTrailingMarker(rest)[0]
      start = 1
    }
    else if ((refrain = refrainFromRref(rref))) {
      // 叠句没有结句标点、且下一行不是诗节（无编号、无标记）→ 下一行是叠句的后半
      if (!/[.!?»]$/.test(refrain) && !/^\d/.test(src[0])) {
        const [cont, ended] = stripTrailingMarker(src[0])
        refrain = `${refrain} ${cont}`
        start = 1
        if (ended) { /* 后半行带了标记，不影响 */ }
      }
    }
  }
  const stanzas = []
  let cur = null
  let markers = 0
  const flush = () => { if (cur?.lines.length) stanzas.push(cur); cur = null }
  for (const raw of src.slice(start)) {
    let [line, ended] = stripTrailingMarker(raw)
    if (ended) markers++
    // 诗节首行的编号
    let v
    const vm = /^(\d{1,3})\s+(.*)$/.exec(line)
    if (vm && !cur) { v = +vm[1]; line = vm[2] }
    // 行内被并入的编号、乱码编号（“1<”“1'”“�”开头）
    line = line.replace(/^(?:\d{1,3}[<'’]?|�)\s+(?=\S)/, '').replace(/\s\d{1,3}[<']?\s+(?=[A-Za-zÀ-ɏ«"“])/g, ' ').trim()
    if (!line) { if (ended) flush(); continue }
    if (!cur) cur = v != null ? { v, lines: [] } : { lines: [] }
    cur.lines.push(line)
    if (ended) flush()
  }
  flush()
  return { refrain, stanzas, markers }
}

/**
 * 福音前欢呼（℟. Allelúia. ℣. 经文 ℟. Allelúia.）：去掉两端与 ℣ 位置的标记乱码（“l!1·”“p.”“-,.”“**R.**”“γ.”“11'·”…），
 * 返回 { refrain:'Allelúia.', verse:[行…] }；找不到两个 Allelúia（如四旬期 versus 只有经文）则返回 null，调用方保留原 lines。
 * 经文按原行断开（行内位置不变），只删标记词元。
 */
export function structureAcclamation(lines) {
  const toks = []
  lines.map(clean).forEach((l, li) => { for (const t of l.split(/\s+/).filter(Boolean)) toks.push({ t, li }) })
  const isAll = t => /^\**Allel\S{0,6}$/i.test(t.t.replace(/[.*]+$/g, '').replace(/^\*+/, '')) && /^\**Allel/i.test(t.t)
  const idx = toks.map((t, i) => isAll(t) ? i : -1).filter(i => i >= 0)
  if (idx.length < 2) return null
  let a = idx[0] + 1
  let z = idx[idx.length - 1] - 1
  // “Alleluia . .., . Prope”：Alleluia 之后可能还有单独的点
  const noLetters = t => !/\p{L}/u.test(t)
  // 标记碎片：字母不超过 3 个且含符号/点（"'I·" "l'·" "y;." "p." "γ."）；真词（In、Si）不含这些符号
  const shortMark = t => ((t.match(/\p{L}/gu) || []).length <= 3 && /[·'`"!�.;:,\-\\/]/.test(t)) || /^[^\p{L}]*\p{L}{0,3}\.[^\p{L}]*$/u.test(t) || /^\**\p{L}{0,3}\.\**$/u.test(t) || /^\**[A-Za-zγ]\.?\**\d?\.?\**$/u.test(t) || /^\**[RV]\.\**$/.test(t) || /^[\d,.\-"'\\/·�]+$/.test(t)
  while (a <= z && (noLetters(toks[a].t) || shortMark(toks[a].t))) a++
  while (z >= a && (noLetters(toks[z].t) || looksLikeMarker(toks[z].t))) z--
  if (a > z) return null
  const out = []
  for (let i = a; i <= z; i++) {
    const last = out[out.length - 1]
    if (last && last.li === toks[i].li) last.s += ` ${toks[i].t}`
    else out.push({ li: toks[i].li, s: toks[i].t })
  }
  return { refrain: 'Allelúia.', verse: out.map(x => x.s) }
}
