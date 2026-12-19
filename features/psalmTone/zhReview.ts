// The review list of the Chinese psalm tones: every verse the rules do not point (shown as it is, no tone), and every
// verse pointed with a warning. The tones are not applied by hand verse by verse; what the rules cannot place goes here.
import { pointBody } from './zhPsalm'
import { UNSURE_END } from './zhPoint'
import type { ZhTone } from './zhTones'

export const REVIEW_KINDS = {
  'no-mediant': '没有中止',
  'multi-mediant': '多中止',
  'no-second': '中止之后没有下半句',
  'multi-flex': '多折转',
  'bad-mark': '行末标记不认识',
  'unsure-end': '下半句有多行，末行不以句末标点结尾（节末不确定）',
  'short': '半句字数不够',
  'weak': '「的、了、之」落在终止式末两字（已点词，只提示）',
} as const
export type ReviewKind = keyof typeof REVIEW_KINDS

/** the kind of a note of pointBody; null for a note that is not one of the known kinds (a bug, the test fails on it) */
export function reviewKind(note: { kind: 'issue' | 'warning', text: string }): ReviewKind | null {
  const t = note.text
  if (note.kind === 'warning')
    return /^「[的了之]」落在终止式末两字$/.test(t) ? 'weak' : null
  if (t === '没有中止（* ※）') return 'no-mediant'
  if (/^一节有 \d+ 个中止$/.test(t)) return 'multi-mediant'
  if (t === '中止之后没有下半句') return 'no-second'
  if (/^一节有 \d+ 个折转$/.test(t)) return 'multi-flex'
  if (t === '行末标记不是 * ※ † ＋') return 'bad-mark'
  if (t === UNSURE_END) return 'unsure-end'
  if (/^(折转前的半句|中止前的半句|上半句|下半句) \d+ 字/.test(t)) return 'short'
  return null
}

export interface ReviewItem {
  version: string
  key: string
  title: string
  /** 1-based verse number within the text, as the page counts it */
  verse: number
  kind: ReviewKind
  text: string
  lines: string[]
}

export interface ReviewedText { version: string, key: string, title: string, body: string[] }

/** the review items of one psalm text in one tone (the structural kinds do not depend on the tone; short and weak do) */
export function reviewText(psalm: ReviewedText, tone: ZhTone, startEveryVerse = false): { items: ReviewItem[], verses: number, pointed: number } {
  const r = pointBody(psalm.body, tone, { startEveryVerse })
  const items: ReviewItem[] = []
  for (const note of r.notes) {
    const kind = reviewKind(note)
    if (!kind)
      throw new Error(`unknown note of ${psalm.version} ${psalm.key} verse ${note.verse}: ${note.text}`)
    const row = r.rows[note.verse - 1]
    items.push({ version: psalm.version, key: psalm.key, title: psalm.title, verse: note.verse, kind, text: note.text, lines: row.lines })
  }
  return { items, verses: r.rows.length, pointed: r.rows.filter(row => !row.issues.length).length }
}
