// Pointing a Chinese psalm in one of the eight tones of 《天路妙音》127-134 (zhTones.ts).
//
// The Chinese text's own marks decide: "※" and "*" at the end of a line are the mediant (中止), "†" and "＋" at the
// end of a line are the flex (折转); a "†" at the start of a line joins it to the line before and cuts nothing. The
// Latin text is not consulted, and a disagreement with it is not an error.
//
// One character = one 字位; punctuation and quotation marks take none. In a verse:
//   起始   the first characters of the verse's first part (the first verse only, unless "every verse" is on)
//   折转   the one character before a † (a verse with a flex: A † B * C)
//   中止   the last characters before the *
//   终止   the last characters of the verse
//   everything else is on the recitation note.
// Nothing is squeezed or guessed: a verse without a mediant, with more than one, with a part too short for its
// parts, or whose structure is not the above is listed (`issues`) and left unpointed.
import type { ZhTone } from './zhTones'

export type Role = 'start' | 'tenor' | 'flex' | 'mediant' | 'term'
const MEDIANT = new Set(['※', '*'])
const FLEX = new Set(['†', '＋'])
const SENTENCE_END = /[。][\u201D\u300D\u300F\u2019\uFF09)]*$/
/** a line that ends the second part of a verse */
const SECOND_END = /[。！？；][\u201D\u300D\u300F\u2019\uFF09)]*$/
/** the issue of a verse whose second half does not end at a sentence end (待审: the end of the verse is not certain) */
export const UNSURE_END = '下半句有多行，末行不以句末标点结尾，可能属于下一节，节末不确定'
const LETTER = /[\p{L}\p{N}]/u
/** particles that should not fall on the last two characters of a termination: reported, never changed */
const WEAK = new Set(['的', '了', '之'])

export interface Line {
  /** the line's place among the body lines given (0-based) */
  index: number
  /** the line as given */
  raw: string
  /** its text without the marks at its two ends */
  text: string
  /** a mark at the start of the line ("†" joins the line to the one before) */
  leading: string
  /** the mark at the end of the line, if any */
  trailing: string
}

export function parseLine(raw: string, index = -1): Line {
  let text = raw.trim()
  let leading = ''
  let trailing = ''
  while (text && (FLEX.has(text[0]) || MEDIANT.has(text[0]))) {
    leading += text[0]
    text = text.slice(1).trimStart()
  }
  while (text && (FLEX.has(text.at(-1)!) || MEDIANT.has(text.at(-1)!))) {
    trailing = text.at(-1)! + trailing
    text = text.slice(0, -1).trimEnd()
  }
  return { index, raw, text, leading, trailing }
}

export interface Verse {
  /** lines of the first part (up to and including the line that ends with the mediant, if there is one) */
  first: Line[]
  /** lines after the mediant: one line */
  second: Line[]
  /** what is wrong with the structure, if anything (then the verse is not pointed) */
  issues: string[]
}

/**
 * Cut the body lines of a psalm into verses by the marks and the punctuation (the data marks no verse boundary:
 * no blank lines, no numbers):
 *  - the first part runs to the line that ends with a mediant;
 *  - the second part is the lines after it, up to and including the first that ends a sentence (。！？；), or up to
 *    the line before the next line that carries a mark (that line begins the next verse);
 *  - a mediant line straight after a mediant line (no second part between) is a second mediant of the same verse;
 *  - an unmarked line ending in 。 before any mediant ends a verse that has none.
 */
export function groupVerses(lines: string[]): Verse[] {
  const verses: Verse[] = []
  let cur: Verse = { first: [], second: [], issues: [] }
  let state: 'first' | 'second' = 'first'
  const close = () => {
    if (cur.first.length || cur.second.length)
      verses.push(cur)
    cur = { first: [], second: [], issues: [] }
    state = 'first'
  }
  const isMediant = (l: Line) => [...l.trailing].some(c => MEDIANT.has(c))
  const parsed = lines.map((raw, i) => parseLine(raw, i)).filter(l => l.text || l.trailing || l.leading)
  for (let i = 0; i < parsed.length; i++) {
    const line = parsed[i]
    if (state === 'second') {
      if (isMediant(line) && !cur.second.length) {
        cur.first.push(line) // a second mediant: the verse has more than one
        continue
      }
      if (line.trailing) {
        close() // a marked line begins the next verse
      }
      else {
        cur.second.push(line)
        if (SECOND_END.test(line.text))
          close()
        continue
      }
    }
    cur.first.push(line)
    if (isMediant(line))
      state = 'second'
    else if (SENTENCE_END.test(line.text) && !line.trailing)
      close()
  }
  close()
  for (const verse of verses) {
    const all = [...verse.first, ...verse.second]
    const mediants = all.filter(isMediant).length
    const flexInFirst = verse.first.filter((l, i) => i < verse.first.length - 1 && [...l.trailing].some(c => FLEX.has(c))).length
    if (mediants === 0)
      verse.issues.push('没有中止（* ※）')
    if (mediants > 1)
      verse.issues.push(`一节有 ${mediants} 个中止`)
    if (mediants === 1 && !verse.second.length)
      verse.issues.push('中止之后没有下半句')
    if (flexInFirst > 1)
      verse.issues.push(`一节有 ${flexInFirst} 个折转`)
    // a second half of more than one line that was cut at the next marked line, not at a sentence end: its last line may begin
    // the next verse's first part, so the termination could fall on the wrong characters. A second half of one line is certain:
    // the line after a mediant always belongs to that verse (a verse with a mediant has a second half), whatever its last mark
    if (mediants === 1 && verse.second.length > 1 && !SECOND_END.test(verse.second.at(-1)!.text))
      verse.issues.push(UNSURE_END)
    if (verse.first.some(l => /[\p{L}]/u.test(l.trailing)))
      verse.issues.push('行末标记不是 * ※ † ＋')
  }
  return verses
}
/** characters that take a place: letters and digits (punctuation and quotation marks do not) */
const chars = (text: string) => [...text].filter(c => LETTER.test(c))

export interface Placed {
  /** per line (first lines then second lines), the role of each 字位, in order */
  roles: Role[][]
  /** per line, per 字位: does it carry two notes (a group of two letters in the tone) */
  two: boolean[][]
  /** where each part falls, as the characters themselves */
  start: string
  flex: string
  mediant: string
  term: string
  warnings: string[]
  /** some part was placed by hand */
  manual: boolean
  /** the parts' character counts (needed / available), for the list */
  counts: { start: number, flex: number, mediant: number, term: number }
}

export type PointedVerse =
  | { ok: true, verse: Verse, placed: Placed }
  | { ok: false, verse: Verse, issues: string[] }

export interface Options {
  /** every verse begins with the start (default: the first verse only) */
  startEveryVerse: boolean
}

/** the number of 字位 of a part of the tone ("f gh" has 2) and the groups with two notes */
const groups = (part: string) => part.split(' ')

/** where a part begins, set by hand (manual edit data): lines 1-based among the body lines, covering the lines from..to */
export type Places = Array<{ from: number, to: number, place: Partial<Record<'start' | 'flex' | 'mediant' | 'term', { line: number, char: number }>> }>

export function pointVerses(lines: string[], tone: ZhTone, options: Options = { startEveryVerse: false }, places: Places = []): PointedVerse[] {
  const startN = groups(tone.start).length
  const flexN = groups(tone.flex).length
  const medN = groups(tone.mediant).length
  const termN = groups(tone.termination).length
  return groupVerses(lines).map((verse, index): PointedVerse => {
    if (verse.issues.length)
      return { ok: false, verse, issues: verse.issues }
    const issues: string[] = []
    const manual = places.filter(p => [...verse.first, ...verse.second].some(l => l.index + 1 >= p.from && l.index + 1 <= p.to))
    const lastFirst = verse.first.length - 1
    const flexAt = verse.first.findIndex((l, i) => i < lastFirst && [...l.trailing].some(c => FLEX.has(c)))
    const partA = flexAt >= 0 ? verse.first.slice(0, flexAt + 1) : []
    const partB = flexAt >= 0 ? verse.first.slice(flexAt + 1) : verse.first
    const count = (ls: Line[]) => ls.reduce((n, l) => n + chars(l.text).length, 0)
    const withStart = options.startEveryVerse || index === 0
    // a part must hold its notes; start shares the first part with the flex (or the mediant)
    if (flexAt >= 0) {
      const needA = flexN + (withStart ? startN : 0)
      if (count(partA) < needA)
        issues.push(`折转前的半句 ${count(partA)} 字，起始 ${withStart ? startN : 0} + 折转 ${flexN} 需要 ${needA} 字`)
      if (count(partB) < medN)
        issues.push(`中止前的半句 ${count(partB)} 字，中止需要 ${medN} 字`)
    }
    else {
      const need = medN + (withStart ? startN : 0)
      if (count(partB) < need)
        issues.push(`上半句 ${count(partB)} 字，起始 ${withStart ? startN : 0} + 中止 ${medN} 需要 ${need} 字`)
    }
    if (count(verse.second) < termN)
      issues.push(`下半句 ${count(verse.second)} 字，终止需要 ${termN} 字`)
    // a part placed by hand takes the rules' shortage checks out of the way: the person has said where it goes
    if (issues.length && !manual.length)
      return { ok: false, verse, issues }

    const all = [...verse.first, ...verse.second]
    const per = all.map(l => chars(l.text).map((): Role => 'tenor'))
    const twoFlags = all.map(l => chars(l.text).map(() => false))
    const index2 = (line: Line) => all.indexOf(line)
    // flat list of [line index, char index] for a run of lines
    const flat = (ls: Line[]) => ls.flatMap((l) => {
      const li = index2(l)
      return chars(l.text).map((_, ci) => [li, ci] as const)
    })
    const mark = (cells: ReadonlyArray<readonly [number, number]>, role: Role, part: string) => cells.forEach(([li, ci], k) => {
      per[li][ci] = role
      const g = groups(part)[k]
      twoFlags[li][ci] = Boolean(g && g !== 'ixi' && g.length === 2)
    })
    const textOf = (cells: ReadonlyArray<readonly [number, number]>) => cells.map(([li, ci]) => chars(all[li].text)[ci]).join('')

    const a = flat(partA)
    const b = flat(partB)
    const second = flat(verse.second)
    const firstPart = flexAt >= 0 ? a : b
    let startCells = withStart ? firstPart.slice(0, startN) : []
    let flexCells = flexAt >= 0 ? a.slice(-flexN) : []
    let medCells = b.slice(-medN)
    let termCells = second.slice(-termN)
    // by hand: a part begins at the character given and covers as many as the part has (manual wins over the rules)
    const everything = flat(all)
    const manualIssues: string[] = []
    const at = (part: string, n: number, pos: { line: number, char: number }) => {
      const k = everything.findIndex(([li, ci]) => all[li].index + 1 === pos.line && ci === pos.char)
      const cells = k >= 0 ? everything.slice(k, k + n) : []
      if (cells.length < n)
        manualIssues.push(`手动位置：${part}从第 ${pos.line} 行第 ${pos.char + 1} 字起，不足 ${n} 字或不在本节内`)
      return cells
    }
    for (const m of manual) {
      if (m.place.start) startCells = at('起始', startN, m.place.start)
      if (m.place.flex) flexCells = at('折转', flexN, m.place.flex)
      if (m.place.mediant) medCells = at('中止', medN, m.place.mediant)
      if (m.place.term) termCells = at('终止', termN, m.place.term)
    }
    if (manualIssues.length)
      return { ok: false, verse, issues: manualIssues }
    if (!manual.length && issues.length)
      return { ok: false, verse, issues }
    mark(startCells, 'start', tone.start)
    mark(flexCells, 'flex', tone.flex)
    mark(medCells, 'mediant', tone.mediant)
    mark(termCells, 'term', tone.termination)

    const warnings: string[] = []
    const lastTwo = termCells.slice(-2).map(([li, ci]) => chars(all[li].text)[ci])
    for (const c of lastTwo) {
      if (WEAK.has(c))
        warnings.push(`「${c}」落在终止式末两字`)
    }
    return {
      ok: true,
      verse,
      placed: {
        roles: per,
        two: twoFlags,
        start: textOf(startCells),
        flex: textOf(flexCells),
        mediant: textOf(medCells),
        term: textOf(termCells),
        warnings,
        counts: { start: startCells.length, flex: flexCells.length, mediant: medN, term: termN },
        manual: manual.length > 0,
      },
    }
  })
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * The HTML of one line of a pointed verse: every 字位 in a span (class zt-<role>; zt-two where the character has two
 * notes), punctuation and marks as they were. The page's style makes the termination bold and the two-note
 * characters underlined; with the check mode on the other parts show too.
 */
export function lineHtml(placed: Placed, lineIndex: number, line: Line): string {
  const roles = placed.roles[lineIndex]
  const two = placed.two[lineIndex]
  let ci = 0
  let html = ''
  for (const c of line.raw) {
    if (!LETTER.test(c)) {
      html += escapeHtml(c)
      continue
    }
    const role = roles[ci]
    html += `<span class="zt zt-${role}${two[ci] ? ' zt-two' : ''}">${escapeHtml(c)}</span>`
    ci++
  }
  return html
}