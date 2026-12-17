// Manual edit data for psalm tones: where the cuts of a verse are (mediant "*", flex "†") when the printed marks do
// not say (or say something jgabc's rules do not cover), and verses to leave unpointed. It is data in the
// repository (public/data/psalm-tones/latin-overrides.json), published with the site.
//
// An entry is keyed by the psalm's name, a range of verses (1-based, inclusive) and the hash of the text of those
// verses as the data has them. If the text changes the hash no longer fits and the entry is NOT applied (it is
// reported as stale: see `findStale` and the test); it is never put on a line it was not written for.
import { structureProblem } from './psalmHtml'
import type { Verse } from './psalmHtml'

export interface Cut {
  /** 1-based verse number within the psalm element */
  verse: number
  /** the cut falls after this word (0-based index among the verse's words) */
  after: number
  mark: '*' | '†'
}

export interface OverrideEntry {
  psalm: string
  from: number
  to: number
  /** hash of the raw text (words and marks) of verses from..to */
  hash: string
  /** that text, for the person editing (not used for matching) */
  text: string
  cuts: Cut[]
  /** leave these verses unpointed */
  skip?: boolean
  note?: string
}

export interface OverrideFile { version: 1, latin: OverrideEntry[] }

/** cyrb53: a small, fast, well-spread 53-bit string hash; no crypto needed */
export function hash53(text: string, seed = 0): string {
  let h1 = 0xDEADBEEF ^ seed
  let h2 = 0x41C6CE57 ^ seed
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0')
}

export const rangeText = (verses: Verse[], from: number, to: number) => verses.slice(from - 1, to).map(v => v.raw).join('\n')
export const rangeHash = (verses: Verse[], from: number, to: number) => hash53(rangeText(verses, from, to))

/** the verse as jgabc takes it, cut as the entry says */
function cutText(verse: Verse, cuts: Cut[]): { jtext: string, marks: string[] } {
  const sorted = [...cuts].sort((a, b) => a.after - b.after)
  const words = verse.words.map(w => w.text)
  const parts: string[] = []
  let at = 0
  for (const cut of sorted) {
    parts.push(words.slice(at, cut.after + 1).join(' '), cut.mark)
    at = cut.after + 1
  }
  parts.push(words.slice(at).join(' '))
  return { jtext: parts.join(' '), marks: sorted.map(c => c.mark) }
}

const wordSet = (text: string) => new Set(text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean))
function similarity(a: string, b: string) {
  const x = wordSet(a)
  const y = wordSet(b)
  const common = [...x].filter(w => y.has(w)).length
  return common / Math.max(1, new Set([...x, ...y]).size)
}

export interface Stale { entry: OverrideEntry, found: string }

/**
 * The verses of a psalm element with the entries for it applied, and the entries that look like theirs but no
 * longer fit (same psalm and verses, text changed a little).
 */
export function applyOverrides(psalm: string, verses: Verse[], entries: OverrideEntry[]): { verses: Verse[], applied: OverrideEntry[], stale: Stale[] } {
  const out = verses.map(v => ({ ...v }))
  const applied: OverrideEntry[] = []
  const stale: Stale[] = []
  for (const entry of entries) {
    if (entry.psalm !== psalm || entry.to > verses.length || entry.from < 1)
      continue
    const found = rangeText(verses, entry.from, entry.to)
    if (hash53(found) !== entry.hash) {
      if (similarity(found, entry.text) >= 0.6)
        stale.push({ entry, found })
      continue
    }
    applied.push(entry)
    for (let n = entry.from; n <= entry.to; n++) {
      const verse = out[n - 1]
      if (entry.skip) {
        verse.problem = `left unpointed (manual data${entry.note ? `: ${entry.note}` : ''})`
        continue
      }
      const cuts = entry.cuts.filter(c => c.verse === n)
      const { jtext, marks } = cutText(verse, cuts)
      verse.jtext = jtext
      verse.marks = marks as Array<'*' | '†'>
      verse.problem = structureProblem(marks, jtext)
    }
  }
  return { verses: out, applied, stale }
}

/** An entry for verses from..to of a psalm element, with the hash and text of the data as it is now. */
export function makeEntry(psalm: string, verses: Verse[], from: number, to: number, cuts: Cut[], extra: { skip?: boolean, note?: string } = {}): OverrideEntry {
  return { psalm, from, to, hash: rangeHash(verses, from, to), text: rangeText(verses, from, to), cuts, ...extra }
}

const sameKey = (a: OverrideEntry, b: OverrideEntry) => a.psalm === b.psalm && a.from === b.from && a.to === b.to && a.hash === b.hash

/** The site's file with the reader's local edits merged in (an edit replaces the entry with the same key). */
export function mergeEntries(site: OverrideEntry[], local: OverrideEntry[]): OverrideEntry[] {
  return [...site.filter(s => !local.some(l => sameKey(s, l))), ...local]
}

export function exportFile(entries: OverrideEntry[]): string {
  const sorted = [...entries].sort((a, b) => a.psalm.localeCompare(b.psalm) || a.from - b.from)
  return `${JSON.stringify({ version: 1, latin: sorted } satisfies OverrideFile, null, 2)}\n`
}

/** The cuts a verse has now (after the entries are applied), read back from the text jgabc takes. */
export function cutsOf(verseNumber: number, jtext: string): Cut[] {
  const cuts: Cut[] = []
  let words = 0
  for (const token of jtext.split(' ')) {
    if (token === '*' || token === '†')
      cuts.push({ verse: verseNumber, after: words - 1, mark: token })
    else if (token)
      words++
  }
  return cuts
}