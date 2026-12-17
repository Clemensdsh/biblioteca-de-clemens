// Reading and rewriting the Latin psalm HTML of the Liturgia Horarum data:
//   <div class="psalm"> <div class="psalm-name">…</div> … <p class="verse start"><sup>2</sup>text,&nbsp;*</p>
//   <p class="verse cont">text.</p> … </div>
// A "start" line begins a verse; "cont" lines continue it. A verse is cut by "*" (mediant) and "†" (flex).
//
// Only the words are ever replaced. Everything else on a line (verse numbers, the red † and ✠ spans, quotation
// marks, dashes, the separators between tokens, an unclosed <p>) is kept exactly as it was.

export type Segment = { kind: 'html', html: string } | { kind: 'psalm', html: string, name: string }

const OPEN = '<div class="psalm">'

/** Split a block into runs of ordinary HTML and whole psalm elements (balanced <div>s). */
export function splitPsalms(html: string): Segment[] {
  const out: Segment[] = []
  let pos = 0
  for (;;) {
    const start = html.indexOf(OPEN, pos)
    if (start < 0)
      break
    let depth = 0
    let end = -1
    const re = /<div\b|<\/div>/g
    re.lastIndex = start
    for (let m = re.exec(html); m; m = re.exec(html)) {
      depth += m[0] === '</div>' ? -1 : 1
      if (depth === 0) {
        end = m.index + m[0].length
        break
      }
    }
    if (end < 0)
      break
    if (start > pos)
      out.push({ kind: 'html', html: html.slice(pos, start) })
    const psalm = html.slice(start, end)
    out.push({ kind: 'psalm', html: psalm, name: psalmName(psalm) })
    pos = end
  }
  if (pos < html.length)
    out.push({ kind: 'html', html: html.slice(pos) })
  return out
}

/** The psalm's name as the data prints it (Psalmus 62 (63), 2-9, Canticum); empty where it has none. */
export function psalmName(psalmHtml: string): string {
  return /<div class="psalm-name">([\s\S]*?)<\/div>/.exec(psalmHtml)?.[1].replace(/<[^>]+>/g, '').trim() ?? ''
}

/** Text of a piece of HTML: tags gone, entities decoded. */
export function decode(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, '\u00A0')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&amp;/g, '&')
}

const PRE_QUOTE = /^(?:[\u00AB\u2039\u201C\u2018](?:&#8239;|&#x202F;|&nbsp;|[\u202F\u00A0])?)+/
const POST_QUOTE = /(?:&#8239;|&#x202F;|&nbsp;|[\u202F\u00A0])?[\u00BB\u203A\u201D\u2019][^\p{L}<>&]*$/u
const LEADING_SUP = /^(?:<sup>[^<]*<\/sup>)+/
const TRAILING_SUP = /(?:<sup>[^<]*<\/sup>)+$/
const HAS_LETTER = /\p{L}/u

/** What a token of a verse line is. */
export type Token =
  | { kind: 'word', sep: string, pre: string, core: string, text: string, suf: string }
  | { kind: 'mark', sep: string, ch: '*' | '†', html: string }
  | { kind: 'other', sep: string, html: string }

export interface VerseLine { start: number, end: number, cls: string, tokens: Token[], tail: string }

export interface Verse {
  lines: VerseLine[]
  /** the marks "*" / "†" in the order they occur */
  marks: Array<'*' | '†'>
  /** marks before the first word of the verse (a † that begins a verse joins it to the one before: not a cut of this verse) */
  leadingMarks: string[]
  /** marks after the last word (the same, at the end: it joins the verse to the next one) */
  trailingMarks: string[]
  /** the verse as jgabc takes it: words, with " * " and " † " between the parts */
  jtext: string
  words: Array<Extract<Token, { kind: 'word' }>>
  /** every word and mark of the verse as the data has them, leading and trailing marks included: what a manual override is keyed to */
  raw: string
  /** why this verse cannot be pointed (unsupported marks, markup inside a word…); undefined if it can */
  problem?: string
}

const SKIP_LINE = /^\s*\(?\s*(?:R|V|Ant)\.|^\s*$/

/** Tokens of one line: runs of text between separators (spaces, &nbsp;) that lie outside tags. */
function tokenize(inner: string): { tokens: Token[], tail: string, problem?: string } {
  const raw: Array<{ sep: string, html: string }> = []
  let i = 0
  let sep = ''
  let cur = ''
  const flush = () => {
    if (cur) {
      raw.push({ sep, html: cur })
      sep = ''
      cur = ''
    }
  }
  while (i < inner.length) {
    const ch = inner[i]
    if (ch === '<') {
      const close = inner.indexOf('>', i)
      const end = close < 0 ? inner.length : close + 1
      cur += inner.slice(i, end)
      i = end
      continue
    }
    const ws = /^(?:&nbsp;|[ \t\r\n\f\u00A0])+/.exec(inner.slice(i, i + 64))
    if (ws) {
      flush()
      sep += ws[0]
      i += ws[0].length
      continue
    }
    cur += ch
    i++
  }
  flush()
  const tail = sep
  const tokens: Token[] = []
  let problem: string | undefined
  for (const { sep: s, html } of raw) {
    const plain = decode(html).replace(/\u00A0/g, ' ').trim()
    if (plain === '*' || plain === '†') {
      tokens.push({ kind: 'mark', sep: s, ch: plain, html })
      continue
    }
    let rest = html
    const pre0 = LEADING_SUP.exec(rest)?.[0] ?? ''
    rest = rest.slice(pre0.length)
    const suf0 = TRAILING_SUP.exec(rest)?.[0] ?? ''
    rest = rest.slice(0, rest.length - suf0.length)
    // a word wrapped in one styling span (<span class="smallcaps">Dóminus</span>): the span stays around the pointed word
    const wrap = /^(<span[^>]*>)([^<]*)(<\/span>)([^<]*)$/.exec(rest)
    const wrapPre = wrap ? wrap[1] : ''
    const wrapSuf = wrap ? wrap[3] + wrap[4] : ''
    if (wrap)
      rest = wrap[2]
    if (rest.includes('<')) {
      if (HAS_LETTER.test(decode(rest)))
        problem ??= `markup inside a word: ${rest.slice(0, 40)}`
      tokens.push({ kind: 'other', sep: s, html })
      continue
    }
    const quotePre = PRE_QUOTE.exec(rest)?.[0] ?? ''
    rest = rest.slice(quotePre.length)
    const quoteSuf = POST_QUOTE.exec(rest)?.[0] ?? ''
    rest = rest.slice(0, rest.length - quoteSuf.length)
    const text = decode(rest)
    if (!HAS_LETTER.test(text)) {
      tokens.push({ kind: 'other', sep: s, html })
      continue
    }
    if (/[<>&\u00A0]/.test(text))
      problem ??= `unexpected character in word: ${text.slice(0, 40)}`
    tokens.push({ kind: 'word', sep: s, pre: pre0 + wrapPre + quotePre, core: rest, text, suf: quoteSuf + wrapSuf + suf0 })
  }
  return { tokens, tail, problem }
}

/** Verses of a psalm element, grouped as the printed verses are (a "start" line begins one). */
export function parseVerses(psalmHtml: string): Verse[] {
  const verses: Verse[] = []
  let current: Verse | null = null
  const opener = /<p class="([^"]*)">/g
  for (let m = opener.exec(psalmHtml); m; m = opener.exec(psalmHtml)) {
    const cls = m[1]
    const start = m.index + m[0].length
    // a line ends at its </p>, or where the next element begins (some data leaves a <p> unclosed)
    const rest = psalmHtml.slice(start)
    const end = start + Math.min(...[/<\/p>/, /<p[\s>]/, /<\/?div\b/].map((re) => {
      const hit = re.exec(rest)
      return hit ? hit.index : rest.length
    }))
    if (!/^verse\b/.test(cls))
      continue
    const inner = psalmHtml.slice(start, end)
    if (SKIP_LINE.test(decode(inner).replace(/\u00A0/g, ' '))) {
      current = null // a response ("R.", "(R. Allelúia.)") or an empty line: no verse part, and it ends the verse before it
      continue
    }
    const { tokens, tail, problem } = tokenize(inner)
    if (!current || /\bstart\b/.test(cls)) {
      current = { lines: [], marks: [], leadingMarks: [], trailingMarks: [], raw: '', jtext: '', words: [] }
      verses.push(current)
    }
    current.lines.push({ start, end, cls, tokens, tail })
    if (problem)
      current.problem ??= problem
  }
  for (const verse of verses) {
    const parts: string[] = []
    const raw: string[] = []
    for (const line of verse.lines) {
      for (const t of line.tokens) {
        if (t.kind === 'word')
          raw.push(t.text)
        else if (t.kind === 'mark')
          raw.push(t.ch)
        if (t.kind === 'word') {
          verse.words.push(t)
          parts.push(t.text)
        }
        else if (t.kind === 'mark') {
          if (!verse.words.length) {
            verse.leadingMarks.push(t.ch)
            continue
          }
          verse.marks.push(t.ch)
          parts.push(t.ch)
        }
      }
    }
    while (parts.length && (parts[parts.length - 1] === '*' || parts[parts.length - 1] === '†')) {
      verse.trailingMarks.unshift(parts.pop()!)
      verse.marks.pop()
    }
    verse.jtext = parts.join(' ')
    verse.raw = raw.join(' ')
    verse.problem ??= structureProblem(verse.marks, verse.jtext)
  }
  return verses
}

/** The part structures jgabc's rules cover: "A * B" (mediant, termination), "A † B * C" (flex, mediant, termination), and a verse with no mark. */
export function structureProblem(verseMarks: string[], jtext: string): string | undefined {
  const marks = verseMarks.join(' ')
  if (marks !== '' && marks !== '*' && marks !== '† *')
    return `marks "${marks}" (only "*" and "† *" are covered)`
  const words = jtext.split(/ [*†] /)
  if (words.some(part => !HAS_LETTER.test(part)))
    return 'a part of the verse has no words (a verse that starts with a mark, or two marks side by side)'
  return undefined
}

/** The pointed HTML of each word of a verse: jgabc's output cut at its spaces, marks left out. Null if the count is not the verse's word count. */
export function pointedWords(pointed: string): string[] {
  return pointed
    .replace(/&nbsp;/g, ' ')
    .split(' ')
    .filter(token => token !== '' && token !== '*' && token !== '†')
}

/**
 * Put pointed words into the psalm element. `pointed[i]` is jgabc's output for verses[i] (or null: leave it).
 * A verse whose pointed words are not exactly its words (text compared word by word, tags aside) is left as it
 * was and reported with its reason; nothing is guessed.
 */
export function applyPointed(psalmHtml: string, verses: Verse[], pointed: Array<string | null>): { html: string, skipped: Array<{ verse: number, reason: string }> } {
  const edits: Array<{ start: number, end: number, html: string }> = []
  const skipped: Array<{ verse: number, reason: string }> = []
  verses.forEach((verse, v) => {
    if (verse.problem) {
      skipped.push({ verse: v + 1, reason: verse.problem })
      return
    }
    const out = pointed[v]
    if (out === null || out === undefined) {
      skipped.push({ verse: v + 1, reason: 'not pointed' })
      return
    }
    const words = pointedWords(out)
    if (words.length !== verse.words.length) {
      skipped.push({ verse: v + 1, reason: `jgabc returned ${words.length} words for ${verse.words.length}` })
      return
    }
    for (let i = 0; i < words.length; i++) {
      if (decode(words[i]).replace(/\u00A0/g, ' ') !== verse.words[i].text) {
        skipped.push({ verse: v + 1, reason: `word ${i + 1} changed: "${verse.words[i].text}" -> "${decode(words[i])}"` })
        return
      }
    }
    let n = 0
    for (const line of verse.lines) {
      let html = ''
      for (const t of line.tokens) {
        if (t.kind === 'word')
          html += `${t.sep}${t.pre}${words[n++]}${t.suf}`
        else
          html += `${t.sep}${t.kind === 'mark' ? t.html : t.html}`
      }
      edits.push({ start: line.start, end: line.end, html: html + line.tail })
    }
  })
  let html = psalmHtml
  for (const edit of edits.sort((a, b) => b.start - a.start))
    html = html.slice(0, edit.start) + edit.html + html.slice(edit.end)
  return { html, skipped }
}
