// 拉丁文入库前的确定性清理（由 build-bilingual.mjs 在 paddle 补全和手工修正之后调用）。
// 这些问题都对照 PDF 页图确认过：2004 年版每天第一条（有时第二条）以两行高的装饰首字母开头，OCR 对它的处理有几种固定的坏法；
// 页脚脚注的编号、带星号的条目编号也各有固定的坏法。规则只处理这些已知形态，其余差异交给 qa-latin.mjs 报告、人工核对。
//
//  1. 带星号的条目编号（“17*.”）被识别成 LaTeX 公式 `$1 7 ^ { * }$`，原 OCR 因此把下一条粘在上一条后面，
//     而 paddle 补条目时又单独插了一次 → 文字重复。在公式处截断；下一条若是 paddle 补的、而被粘的原文同样完整，改用原 OCR 的版本。
//  2. 脚注编号（上标）混进行文：“sociórum,13 mártyrum”。这里只用哨兵字符记住位置；脚注正文（页脚小字，多为“Quorum nomina: …”名单）
//     原 OCR 没有，由 extract-footnotes.mjs 从 PaddleOCR 页文本提取，最后一步 attachFootnotes 挂到条目上（entry.notes[{ n, at, la }]）。
//  3. 装饰首字母的下半截被认成插在第二行里的孤立大写字母（C D H O）：只在首条/带 initial 标记的条目开头 330 字符内删除，
//     删后重新接上行末断词（“soció- D rum” → “sociórum”）。
//  4. 装饰首字母 S 丢失：“ancti Sebastiáni” → “Sancti Sebastiáni”（只处理 initial-missing 的条目）。
//  5. 越南国王名：“T Đúc” → “Tự Đức”（OCR 丢了带圈符的元音；全书 40 处）。
export const MARK_OPEN = '\uE000'
export const MARK_CLOSE = '\uE001'
//  6. 朝鲜罗马字（McCune–Reischauer）的 ŏ ŭ 在书里印的是短音符（breve），OCR 都识成了抑扬符（caron ǒ ǔ）：统一改回。
//     拉丁文里没有 caron 的合法用法，所以全书（条目和脚注）直接替换。
export const koreanBreve = text => text.replace(/ǒ/g, 'ŏ').replace(/Ǒ/g, 'Ŏ').replace(/ǔ/g, 'ŭ').replace(/Ǔ/g, 'Ŭ')
const VIETNAMESE_NAMES = [['Minh Mng', 'Minh Mạng'], ['Ngh An', 'Nghệ An'], ['Trnh Sâm', 'Trịnh Sâm']]
const FIRST_LINES = 330
const DROP_CAP_RESIDUE = /(?<=[\p{L},;.)-]) [CDHO] (?=\p{Ll})/gu
const INITIAL_FLAGS = new Set(['initial-missing', 'initial-restored', 'replaced-by-paddle', 'manual'])
const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/æ|ǽ/g, 'ae').replace(/œ/g, 'oe').replace(/[^\p{L}]+/gu, '')

export function cleanLatin(latin, warn, stats) {
  const s = stats.cleanup = { glueCut: 0, glueTailUsed: 0, footnoteMarkers: 0, dropCapResidue: 0, initialS: 0, tuDuc: 0 }
  for (const [key, day] of latin) {
    const entries = day.entries
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]
      // 1. LaTeX 公式式的条目编号
      const glue = /\s*\$[^$]*\$\s*[.,]?\s*/.exec(entry.text)
      if (glue && /\^\s*\{/.test(glue[0])) {
        const tail = entry.text.slice(glue.index + glue[0].length).trim()
        entry.text = entry.text.slice(0, glue.index).trim()
        // 句末的句号常和编号公式一起被吞掉（“exímii $1 6 ^ { * }$ .”）；赞辞都以句号结束
        if (!/[.!?)]$/.test(entry.text))
          entry.text += '.'
        s.glueCut++
        const next = entries[i + 1]
        if (next?.src === 'paddle' && fold(next.text).startsWith(fold(tail).slice(0, 40))) {
          if (tail.length >= 0.9 * next.text.length) {
            // 被粘的原文与 paddle 补的是同一条，且同样完整：用原 OCR（重音更可靠）
            next.text = tail
            delete next.src
            next.ocr = 'glue-split'
            s.glueTailUsed++
          }
          else {
            warn(key, 'la-glue-tail-shorter', `第 ${next.n} 条保留 paddle 版本`)
          }
        }
        else {
          warn(key, 'la-glue-no-match', `第 ${entry.n} 条公式后的文字与下一条对不上`)
        }
      }
      // 2. 脚注编号：保留位置（哨兵 + 编号 + 哨兵），最后一步 attachFootnotes 换算成 notes[].at 并从正文去掉
      // 上标在 OCR 里有几种样子：普通数字、上标字符（² ³ ⁵ 1⁰）、º（“9”）、撇号（“1”）；撇号只在 “sociórum” 一类词后面才算
      entry.text = entry.text.replace(/(?<=\p{L})(,?)([0-9⁰¹²³⁴⁵⁶⁷⁸⁹º'’]{1,3})(?=\s)/gu, (whole, comma, raw, offset, text) => {
        if (/^['’]$/.test(raw) && !/soci\p{L}*$/iu.test(text.slice(0, offset)))
          return whole
        s.footnoteMarkers++
        return `${comma}${MARK_OPEN}${raw}${MARK_CLOSE}`
      })
      // 3. 装饰首字母残留（首条或带 initial 标记）
      if (i === 0 || INITIAL_FLAGS.has(entry.ocr)) {
        const head = entry.text.slice(0, FIRST_LINES)
        const cleaned = head.replace(DROP_CAP_RESIDUE, () => { s.dropCapResidue++; return ' ' })
        if (cleaned !== head) {
          entry.text = (cleaned + entry.text.slice(FIRST_LINES)).replace(/(\p{L})-\s+(\p{Ll})/gu, '$1$2')
        }
      }
      // 4. 缺失的装饰首字母 S
      if (entry.ocr === 'initial-missing' && /^anct(i|æ|ae|órum|árum)(?=\s)/u.test(entry.text)) {
        entry.text = `S${entry.text}`
        entry.ocr = 'initial-s-restored'
        s.initialS++
      }
      // 5. 越南国王名
      entry.text = entry.text.replace(/\bT Đúc\b/gu, () => { s.tuDuc++; return 'Tự Đức' })
      // 其余同类的越南专名（OCR 吃掉了带多个符号的元音；皇帝名、省名、郑王名），不在 B 任务的人名清单里
      for (const [wrong, right] of VIETNAMESE_NAMES)
        entry.text = entry.text.replaceAll(wrong, right)
      // 6. 朝鲜罗马字的短音符
      entry.text = koreanBreve(entry.text)
      // 7. 月末最后一条后面粘着下一页的月份标题（“… occúbuit. ## IULIUS”“## Quolibet anno:”）：去掉
      entry.text = entry.text.replace(/\s+##\s+[\p{L}: ]+$/u, () => { s.pageHeading = (s.pageHeading ?? 0) + 1; return '' })
    }
  }
  return s
}


const SUPERSCRIPT = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' }
/** OCR 出来的上标 → 数字（认不出的返回 null：º、撇号只能靠顺序） */
const markerNumber = raw => (/^[0-9⁰¹²³⁴⁵⁶⁷⁸⁹]+$/.test(raw) ? Number([...raw].map(c => SUPERSCRIPT[c] ?? c).join('')) : null)

/**
 * 最后一步：把正文里的脚注号换算成 notes[].at（脚注号在去掉哨兵后的正文里的位置），并挂上页脚脚注的正文。
 * footnotes：extract-footnotes.mjs 的输出 [{ month, n, page, text, … }]，每月从 1 起连续编号，页序排列。
 * 脚注号在 OCR 里有各种样子（见上），所以不看它写的是几，而是按“每月里出现的先后”一一对应脚注 1、2、3…；
 * 能读出数字的会核对（不符就告警）。正文里完全找不到脚注号的，用 placements 手工指定：
 * [{ month, n, key, entry, after }]，after 是该条正文里恰好出现一次的短语，脚注号放在它后面。
 */
export function attachFootnotes(latin, footnotes, placements, warn, stats) {
  const sentinel = new RegExp(`${MARK_OPEN}([^${MARK_CLOSE}]*)${MARK_CLOSE}`, 'gu')
  const manual = new Map()
  for (const p of placements)
    manual.set(`${p.key}#${p.entry}`, [...(manual.get(`${p.key}#${p.entry}`) ?? []), p])
  // 1. 去掉哨兵，记下每个脚注号的位置
  const found = Array.from({ length: 13 }, () => [])
  for (const key of [...latin.keys()].sort()) {
    const month = Number(key.slice(0, 2))
    for (const entry of latin.get(key).entries) {
      let text = ''
      let last = 0
      let m
      sentinel.lastIndex = 0
      while ((m = sentinel.exec(entry.text))) {
        text += entry.text.slice(last, m.index)
        last = m.index + m[0].length
        found[month].push({ key, entry, at: text.length, raw: m[1] })
      }
      text += entry.text.slice(last)
      entry.text = text
      for (const p of manual.get(`${key}#${entry.n}`) ?? []) {
        const parts = entry.text.split(p.after)
        if (parts.length !== 2)
          warn(key, 'footnote-placement-failed', `${p.month} 月脚注 ${p.n}：“${p.after}”在第 ${entry.n} 条出现 ${parts.length - 1} 次`)
        else
          found[month].push({ key, entry, at: parts[0].length + p.after.length, raw: '', forced: p.n })
      }
    }
  }
  // 2. 每月：按（日期、条号、位置）排序后与脚注 1..k 一一对应；手工指定的脚注号固定
  stats.notesAttached = 0
  stats.notesUnplaced = 0
  for (let month = 1; month <= 12; month++) {
    const notes = footnotes.filter(f => f.month === month).sort((a, b) => a.n - b.n)
    const markers = found[month].sort((a, b) => (a.key === b.key ? (a.entry.n - b.entry.n || a.at - b.at) : a.key.localeCompare(b.key)))
    const forced = new Set(markers.filter(x => x.forced).map(x => x.forced))
    const free = notes.filter(f => !forced.has(f.n))
    const auto = markers.filter(x => !x.forced)
    const mm = String(month).padStart(2, '0')
    if (auto.length !== free.length)
      warn(mm, 'footnote-count-mismatch', `${month} 月正文里有 ${auto.length} 个脚注号，页脚有 ${free.length} 条（另有 ${forced.size} 条手工指定）`)
    const pair = [...auto.map((x, i) => ({ x, f: free[i] })), ...markers.filter(x => x.forced).map(x => ({ x, f: notes.find(n => n.n === x.forced) }))]
    for (const { x, f } of pair) {
      if (!f) {
        warn(x.key, 'footnote-marker-without-body', `第 ${x.entry.n} 条的脚注号 ${x.raw} 没有对应的页脚脚注`)
        continue
      }
      const read = markerNumber(x.raw)
      if (read !== null && read !== f.n)
        warn(x.key, 'footnote-number-mismatch', `第 ${x.entry.n} 条的脚注号读作 ${read}，按顺序对应的是脚注 ${f.n}`)
      ;(x.entry.notes ??= []).push({ n: f.n, at: x.at, la: f.text })
      stats.notesAttached++
    }
    stats.notesUnplaced += Math.max(0, notes.length - pair.filter(p => p.f).length)
  }
  for (const day of latin.values()) {
    for (const entry of day.entries) {
      if (entry.notes)
        entry.notes.sort((a, b) => a.at - b.at)
    }
  }
}
