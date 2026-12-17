// Reading and rewriting the Latin psalm HTML of the Liturgia Horarum data:
//   <div class="psalm"> <div class="psalm-name">…</div> … <p class="verse start"><sup>2</sup>text,&nbsp;*</p>
//   <p class="verse cont">text.</p> … </div>
// A "start" line begins a verse; "cont" lines continue it. A line ends with the mediant "*" or a flex "†".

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
    const name = /<div class="psalm-name">([\s\S]*?)<\/div>/.exec(psalm)?.[1].replace(/<[^>]+>/g, '').trim() ?? ''
    out.push({ kind: 'psalm', html: psalm, name })
    pos = end
  }
  if (pos < html.length)
    out.push({ kind: 'html', html: html.slice(pos) })
  return out
}

export interface VerseLine { open: string, sup: string, body: string, mark: string }
export interface Verse { lines: VerseLine[], text: string }

/** Plain text of a line body: tags and nbsp removed, entities decoded, spaces collapsed. */
function plain(html: string) {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|\u00A0/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&amp;/g, '&')
    .replace(/[ \t\r\n\f]+/g, ' ')
    .trim()
}

/** The verse lines of a psalm, grouped into verses, as jgabc takes them: half-verses joined by " * " (flex " † " stays in the text). */
export function verseGroups(psalmHtml: string): { verses: Verse[], lineCount: number } {
  const verses: Verse[] = []
  let lineCount = 0
  const re = /<p class="(verse[^"]*)">([\s\S]*?)<\/p>/g
  for (let m = re.exec(psalmHtml); m; m = re.exec(psalmHtml)) {
    lineCount++
    const sup = /^(?:<sup>[^<]*<\/sup>)*/.exec(m[2])![0]
    let rest = m[2].slice(sup.length)
    const mark = /(?:&nbsp;|\s)*([*†])\s*$/.exec(rest)
    if (mark)
      rest = rest.slice(0, mark.index)
    const line: VerseLine = { open: m[1], sup, body: rest, mark: mark?.[1] ?? '' }
    if (/\bstart\b/.test(m[1]) || !verses.length)
      verses.push({ lines: [line], text: '' })
    else
      verses[verses.length - 1].lines.push(line)
  }
  for (const verse of verses) {
    verse.text = verse.lines.map(l => plain(l.body) + (l.mark ? ` ${l.mark}` : '')).join(' ')
      // the data's "*" lines become jgabc's " * "; a "†" stays in the running text
      .replace(/\s+\*\s*/g, ' * ')
  }
  return { verses, lineCount }
}

/** The pointed HTML of one verse cut at its "*" and "†" signs: one piece per line of the verse. */
export const splitPointed = (pointed: string) => pointed.split(/(?:&nbsp;|\s)*[*†]\s*/)

/**
 * Put the pointed verses (one array of pieces per verse, a piece per line) back into the psalm element.
 * Returns null if a verse has not as many pieces as lines, or if its text is not the original text, only
 * marked up: then the caller shows the psalm unpointed; nothing is guessed.
 */
export function rebuildPsalm(psalmHtml: string, verses: Verse[], pieces: string[][]): string | null {
  if (verses.length !== pieces.length)
    return null
  const lineHtml: string[] = []
  const norm = (s: string) => plain(s).replace(/[*†]/g, '').replace(/\s+/g, '')
  for (let v = 0; v < verses.length; v++) {
    const lines = verses[v].lines
    if (pieces[v].length !== lines.length)
      return null
    if (norm(pieces[v].join(' ')) !== norm(lines.map(l => l.body).join(' ')))
      return null
    lines.forEach((l, i) => {
      lineHtml.push(`<p class="${l.open}">${l.sup}${pieces[v][i].trim()}${l.mark ? `&nbsp;${l.mark}` : ''}</p>`)
    })
  }
  let i = 0
  return psalmHtml.replace(/<p class="verse[^"]*">[\s\S]*?<\/p>/g, () => lineHtml[i++])
}