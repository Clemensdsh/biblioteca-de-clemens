import type { Part } from './data'

/**
 * Choices whose options come from a common (option.src: 殉道者通用部分、牧人通用部分…) are carried on down the page:
 * after the choice at `after` picked source `src`, every choice below it that offers that source takes it too;
 * the choices above it and the ones without that source keep what they have. Returns the new picks (by choice name).
 * Choices of the same name (a short reading and its responsory) share one pick, as before.
 */
export function carrySource(parts: readonly Part[], picked: Record<string, number>, src: string, after: number): Record<string, number> {
  const next = { ...picked }
  parts.forEach((part, j) => {
    if (j <= after || !('choice' in part))
      return
    const k = part.options.findIndex(option => option.src === src)
    if (k >= 0)
      next[part.choice] = k
  })
  return next
}
