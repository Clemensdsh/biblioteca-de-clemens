// Synced from officium-engine/src/do/subst.ts via tools/bundle/sync-to-site.ts.
// Perl `s/PATTERN/REPLACEMENT/FLAGS` as used in Divinum Officium inclusion directives
// (`@file:Section:s/a/b/g`), evaluated upstream with eval "\$\$text =~ s/$s/$r/$f".
// Covers the constructs found in the data (see tools/difftest): Unicode \w \p{..}, `$` before a
// final newline, replacement escapes \n \1 $1 $& \l \u \L \U \E and escaped literals.
import { W } from './perl'

const JS_SYNTAX = new Set('^$\\.*+?()[]{}|/'.split(''))

/** Translate a Perl pattern to a JS (u-flag) pattern. */
export function perlPatternToJs(p: string, multiline: boolean): string {
  let out = ''
  let inClass = false
  for (let i = 0; i < p.length; i++) {
    const c = p[i]
    if (c === '\\') {
      const n = p[i + 1] ?? ''
      i++
      if (n === 'p' || n === 'P') {
        const m = /^\{([^}]*)\}|^([A-Za-z])/.exec(p.slice(i + 1))
        const name = m ? (m[1] ?? m[2]) : ''
        const norm = name.length === 1 ? name.toUpperCase() : name.length === 2 ? name[0].toUpperCase() + name[1].toLowerCase() : name
        out += `\\${n}{${norm}}`
        i += m ? m[0].length : 0
      }
      else if (n === 'w') out += inClass ? '\\p{L}\\p{M}\\p{N}\\p{Pc}' : W
      else if (n === 'W') out += inClass ? '\\W' : `[^\\p{L}\\p{M}\\p{N}\\p{Pc}]`
      else if (n === 'b') out += `(?:(?<=${W})(?!${W})|(?<!${W})(?=${W}))`
      else if (n === 'B') out += `(?:(?<=${W})(?=${W})|(?<!${W})(?!${W}))`
      else if (n === 'z') out += '(?![\\s\\S])'
      else if (n === 'Z') out += '(?=\\n?(?![\\s\\S]))'
      else if (n === 'A') out += '(?<![\\s\\S])'
      else if (/[0-9dDsSntrfv]/.test(n)) out += `\\${n}`
      else if (JS_SYNTAX.has(n) || (inClass && n === '-')) out += `\\${n}`
      else out += n // escaped literal such as \, or \;
      continue
    }
    if (inClass) {
      if (c === ']') inClass = false
      out += c
      continue
    }
    if (c === '[') { inClass = true; out += c; if (p[i + 1] === '^') { out += '^'; i++ } if (p[i + 1] === ']') { out += '\\]'; i++ } continue }
    if (c === '$' && !multiline) { out += '(?=\\n?(?![\\s\\S]))'; continue }
    out += c
  }
  return out
}

/** Expand a Perl replacement string for one match. */
function expandReplacement(r: string, match: string, groups: (string | undefined)[]): string {
  let out = ''
  let caseNext: '' | 'l' | 'u' = ''
  let caseSpan: '' | 'L' | 'U' = ''
  const put = (s: string) => {
    for (const ch of s) {
      let x = caseSpan === 'L' ? ch.toLowerCase() : caseSpan === 'U' ? ch.toUpperCase() : ch
      if (caseNext) { x = caseNext === 'l' ? x.toLowerCase() : x.toUpperCase(); caseNext = '' }
      out += x
    }
  }
  for (let i = 0; i < r.length; i++) {
    const c = r[i]
    if (c === '\\') {
      const n = r[++i] ?? ''
      if (n === 'n') put('\n')
      else if (n === 't') put('\t')
      else if (n === 'l' || n === 'u') caseNext = n
      else if (n === 'L' || n === 'U') caseSpan = n
      else if (n === 'E') caseSpan = ''
      else if (/[1-9]/.test(n)) put(groups[Number(n) - 1] ?? '')
      else put(n)
      continue
    }
    if (c === '$') {
      const m = /^\{(\d+)\}|^(\d+)|^&/.exec(r.slice(i + 1))
      if (m) {
        put(m[0] === '&' ? match : (groups[Number(m[1] ?? m[2]) - 1] ?? ''))
        i += m[0].length
        continue
      }
    }
    put(c)
  }
  return out
}

/** Apply s/pattern/replacement/flags to text. */
export function perlSubst(text: string, pattern: string, replacement: string, flags: string): string {
  // upstream builds the s/// with eval; a replacement ending in a lone `$` does not compile
  // ("Final $ should be \$ or $name"), the eval fails and the text is left unchanged
  if (/(?:^|[^\\])(?:\\\\)*\$$/u.test(replacement)) return text
  const js = perlPatternToJs(pattern, flags.includes('m'))
  const re = new RegExp(js, `u${flags.includes('g') ? 'g' : ''}${flags.includes('i') ? 'i' : ''}${flags.includes('m') ? 'm' : ''}${flags.includes('s') ? 's' : ''}`)
  return text.replace(re, (match: string, ...rest: unknown[]) => {
    const groups = rest.slice(0, rest.findIndex(x => typeof x === 'number')) as (string | undefined)[]
    return expandReplacement(replacement, match, groups)
  })
}
