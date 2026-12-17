// jgabc's word reader drops characters it has no rule for: the guillemets « » of the data, and the narrow
// no-break spaces inside them (Ps 4, 6: "« Quis osténdit nobis bona ? »."). They are taken off each word before
// the verse goes to jgabc and put back on the same word afterwards, so jgabc sees only what it understands.

const OPENING = /^[\u00AB\u2039\u201C\u2018][\u202F\u00A0]?/
const CLOSING = /[\u202F\u00A0]?[\u00BB\u203A\u201D\u2019][^\p{L}]*$/u
const MARKS = new Set(['*', '†'])

export interface Affix { pre: string, suf: string }

/** Verse text without the affixes, and the affix of each word (in order; "*" and "†" are not words). */
export function protectVerse(text: string): { clean: string, affixes: Affix[] } {
  const affixes: Affix[] = []
  const words = text.split(' ').map((token) => {
    if (!token || MARKS.has(token))
      return token
    const pre = OPENING.exec(token)?.[0] ?? ''
    let rest = token.slice(pre.length)
    const suf = CLOSING.exec(rest)?.[0] ?? ''
    rest = rest.slice(0, rest.length - suf.length)
    affixes.push({ pre, suf })
    return rest
  })
  return { clean: words.join(' '), affixes }
}

/**
 * Put the affixes back on the words of the pointed pieces (the pointed verse split at "*" / "†").
 * Null if the number of words is not the number of affixes: then nothing is guessed.
 */
export function restorePieces(pieces: string[], affixes: Affix[]): string[] | null {
  let n = 0
  const out = pieces.map(piece => piece.split(' ').map((token) => {
    if (!token)
      return token
    const a = affixes[n++]
    return a ? a.pre + token + a.suf : token
  }).join(' '))
  return n === affixes.length ? out : null
}
