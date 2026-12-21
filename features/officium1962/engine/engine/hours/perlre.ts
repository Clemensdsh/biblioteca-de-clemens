// Synced from officium-engine/src/engine/hours/perlre.ts via tools/bundle/sync-to-site.ts.
// Perl regex/flip-flop semantics needed by the hour scripts.

/**
 * Perl's `$` without /m matches at the end or before a final newline. Use END in pattern sources
 * where that matters (JS `$` only matches at the very end).
 */
export const END = '(?=\\n?$)'

/**
 * A Perl flip-flop operator (`A .. B` or `A ... B`) at one place in the source. Its state lives as
 * long as the program (it is not reset between calls of the enclosing sub), so each operator in
 * the Perl source gets one FlipFlop instance at module level.
 */
export class FlipFlop {
  private on = false
  private seq = 0
  private threeDots: boolean
  constructor(threeDots: boolean) { this.threeDots = threeDots }
  /** evaluate; `left`/`right` are only called when Perl would evaluate them */
  test(left: () => boolean, right: () => boolean): boolean {
    if (!this.on) {
      if (!left()) return false
      this.on = true
      this.seq = 1
      if (!this.threeDots && right()) this.on = false
      return true
    }
    this.seq++
    if (right()) this.on = false
    return true
  }
}

/** Perl split(' ', $s): awk mode (leading whitespace ignored, split on runs of whitespace). */
export function splitWords(s: string): string[] {
  const t = s.replace(/^\s+/u, '')
  if (!t) return []
  const parts = t.split(/\s+/u)
  while (parts.length && parts[parts.length - 1] === '') parts.pop()
  return parts
}
