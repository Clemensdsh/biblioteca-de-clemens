// Synced from officium-engine/src/do/perl.ts via tools/bundle/sync-to-site.ts.
// Small helpers reproducing Perl behaviour that Divinum Officium's data code relies on.

// Perl \w under `use utf8` (letters, marks, digits, connector punctuation). JS \b is ASCII-only,
// so word boundaries are written with these look-arounds instead.
export const W = '[\\p{L}\\p{M}\\p{N}\\p{Pc}]'
export const B_START = `(?<!${W})` // \b before a word character
export const B_END = `(?!${W})` // \b after a word character

/** Perl `split /re/, $s` with capturing groups: keeps captures, drops trailing empty fields. */
export function perlSplit(s: string, re: RegExp): string[] {
  const parts = s.split(re).map(p => p ?? '')
  while (parts.length && parts[parts.length - 1] === '') parts.pop()
  return parts
}

/** Perl numeric value of a scalar: leading number of a string, 0 for undef/non-numeric. */
export function perlNum(v: unknown): number {
  if (typeof v === 'number') return v
  if (v === undefined || v === null) return 0
  const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/.exec(String(v))
  return m ? Number(m[1]) : 0
}

/** Perl string value of a scalar (undef -> ''). */
export function perlStr(v: unknown): string {
  return v === undefined || v === null ? '' : String(v)
}

/** Perl truthiness of a string. */
export function perlTrue(s: string | undefined | null): boolean {
  return !!s && s !== '0'
}

/** Compile a data-supplied Perl pattern used with /i. */
export function perlRegex(pattern: string, flags = 'i'): RegExp {
  try { return new RegExp(pattern, `${flags}u`) }
  catch { return new RegExp(pattern, flags) }
}
