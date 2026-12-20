import { applyOverrides } from './overrides'
import type { OverrideEntry, Stale } from './overrides'
import { applyPointed, parseVerses, psalmName } from './psalmHtml'

export type PointVerses = (verses: string[], tone: string, ending: string) => Promise<Array<string | null>>

export interface Skipped { verse: number, reason: string }
export type PointResult =
  | { ok: true, html: string, skipped: Skipped[], pointed: number, applied: OverrideEntry[], stale: Stale[] }
  | { ok: false, reason: string }

/**
 * A psalm element pointed in one tone by jgabc. Verses jgabc's rules do not cover, or whose words come back
 * changed, are left exactly as they were and listed in `skipped` with the reason (number is 1-based).
 * `overrides` are the manual edit data (cuts, verses to leave out), used only where their hash fits the text.
 */
export async function pointPsalm(psalmHtml: string, tone: string, ending: string, pointVerses: PointVerses, overrides: OverrideEntry[] = []): Promise<PointResult> {
  const parsed = parseVerses(psalmHtml)
  if (!parsed.length)
    return { ok: false, reason: 'no verses' }
  const { verses, applied, stale } = applyOverrides(psalmName(psalmHtml), parsed, overrides)
  const sendIndex = verses.map((v, i) => (v.problem ? -1 : i)).filter(i => i >= 0)
  const answers = sendIndex.length ? await pointVerses(sendIndex.map(i => verses[i].jtext), tone, ending) : []
  const pointed: Array<string | null> = verses.map(() => null)
  sendIndex.forEach((verseIndex, k) => { pointed[verseIndex] = answers[k] ?? null })
  const { html, skipped } = applyPointed(psalmHtml, verses, pointed)
  return { ok: true, html, skipped, pointed: verses.length - skipped.length, applied, stale }
}