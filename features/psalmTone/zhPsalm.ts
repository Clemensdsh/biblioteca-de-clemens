// A Chinese psalm of the page (its body lines) pointed in one tone: the HTML of each body line, and what is to be
// told about the verses that were not pointed or that carry a warning.
import { lineHtml, parseLine, pointVerses } from './zhPoint'
import type { Options } from './zhPoint'
import type { ZhApplied } from './overrides'
import type { ZhTone } from './zhTones'
import { PSALM_KEY } from '../liturgiaHorarum/align'

/**
 * Every psalm and canticle of the page may take a Chinese tone (the key is a PSALM_KEY). A verse the rules cannot place with certainty
 * is shown as it is, with the reason, and listed for review (zhReview.ts, docs/psalm-tones-review/): see zhPoint.ts.
 */
export const zhToneAllowed = (key: string | null | undefined): boolean => Boolean(key) && PSALM_KEY.test(key!)

export interface VerseNote { verse: number, kind: 'issue' | 'warning', text: string }

export interface ZhPointedPsalm {
  /** per body line, in order: the HTML with its characters marked, or null where the line is shown as it was */
  html: Array<string | null>
  notes: VerseNote[]
  /** per verse: where each part falls (for the review table) */
  rows: Array<{ verse: number, /** first body line of the verse, 1-based */ firstLine: number, lines: string[], manual?: boolean, parts?: { start: string, flex: string, mediant: string, term: string }, issues: string[], warnings: string[] }>
}

/**
 * pplied is the manual edit data for this text (applyZhOverrides): marks it adds to lines and parts placed by hand.
 * The shown text is always ody, as the data has it.
 */
export function pointBody(body: string[], tone: ZhTone, options: Options, applied?: ZhApplied): ZhPointedPsalm {
  const results = pointVerses(applied?.lines ?? body, tone, options, applied?.places ?? [])
  const html: Array<string | null> = []
  const notes: VerseNote[] = []
  const rows: ZhPointedPsalm['rows'] = []
  // the body lines the verses were made of, in order (empty lines are not in any verse)
  const nonEmpty = body.map((raw, i) => ({ raw, i })).filter(({ raw }) => raw.trim())
  let k = 0
  results.forEach((result, v) => {
    const lines = [...result.verse.first, ...result.verse.second]
    lines.forEach((line, li) => {
      const slot = nonEmpty[k++]
      html[slot.i] = result.ok ? lineHtml(result.placed, li, parseLine(slot.raw)) : null
    })
    if (result.ok) {
      const p = result.placed
      for (const w of p.warnings)
        notes.push({ verse: v + 1, kind: 'warning', text: w })
      rows.push({ verse: v + 1, firstLine: lines[0].index + 1, lines: lines.map(l => l.raw), manual: p.manual, parts: { start: p.start, flex: p.flex, mediant: p.mediant, term: p.term }, issues: [], warnings: p.warnings })
    }
    else {
      for (const text of result.issues)
        notes.push({ verse: v + 1, kind: 'issue', text })
      rows.push({ verse: v + 1, firstLine: lines[0].index + 1, lines: lines.map(l => l.raw), issues: result.issues, warnings: [] })
    }
  })
  return { html: body.map((_, i) => html[i] ?? null), notes, rows }
}
