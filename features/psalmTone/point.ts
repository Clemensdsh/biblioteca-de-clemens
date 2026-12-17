import { rebuildPsalm, splitPointed, verseGroups } from './psalmHtml'
import { protectVerse, restorePieces } from './protect'

export type PointVerses = (verses: string[], tone: string, ending: string) => Promise<string[]>

export type PointResult = { ok: true, html: string } | { ok: false, reason: string }

/**
 * A psalm element pointed in one tone by jgabc. Where the result cannot be put back exactly the reason is
 * returned (and the caller shows the original): see rebuildPsalm.
 */
export async function pointPsalm(psalmHtml: string, tone: string, ending: string, pointVerses: PointVerses): Promise<PointResult> {
  const { verses } = verseGroups(psalmHtml)
  if (!verses.length)
    return { ok: false, reason: 'no verses' }
  const protectedVerses = verses.map(v => protectVerse(v.text))
  const pointed = await pointVerses(protectedVerses.map(p => p.clean), tone, ending)
  if (pointed.length !== verses.length)
    return { ok: false, reason: `jgabc returned ${pointed.length} verses for ${verses.length}` }
  const pieces: string[][] = []
  for (let i = 0; i < verses.length; i++) {
    const split = splitPointed(pointed[i])
    const restored = restorePieces(split, protectedVerses[i].affixes)
    if (!restored)
      return { ok: false, reason: `verse ${i + 1}: words and quotation marks do not match` }
    pieces.push(restored)
  }
  const html = rebuildPsalm(psalmHtml, verses, pieces)
  if (!html)
    return { ok: false, reason: 'a verse does not split into its lines, or its text changed' }
  return { ok: true, html }
}
