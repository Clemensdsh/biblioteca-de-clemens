// Synced from officium-engine/src/engine/hours/texttools.ts via tools/bundle/sync-to-site.ts.
// Port of DivinumOfficium::LanguageTextTools (web/cgi-bin/DivinumOfficium/LanguageTextTools.pm,
// commit 515a213f) for Rubrics 1960, Latin, Office (no missa), no GABC.
//
// load_languages_data('Latin', 'Latin', 'English', $version, 0) loads Latin and the English
// fallback. tools/difftest/lang-consts.pl showed that no key of Prayers / Rubricae / Preces /
// Translate / Comment exists (non-empty) in English but not in Latin, so the English fallback of
// prayer()/rubric()/prex()/translate() is never taken and is not ported. English only leaks into
// the two regexps, whose alternatives are reproduced literally:
//   $alleluia_regexp = qr/(?:\L$alleluias)/i   with $alleluias = 'allelúja|alleluia|allel[uú][ij]a'
//   $omit_regexp     = qr/\b(?:omittitur|omittitur|omit|omit)\b/
// (the Latin and English alleluia() values, lower-cased; Comment.txt Preces[1] and Suffragium[0]
// of both languages). Both come from the preloaded files, which do not depend on the date.
import { B_END, B_START, perlSplit, perlTrue } from '../../do/perl'
import type { Sections } from '../../do/setupstring'

export const ALLELUIA_RE_SRC = '(?:allelúja|alleluia|allel[uú][ij]a)'
export const OMIT_RE = new RegExp(`${B_START}(?:omittitur|omittitur|omit|omit)${B_END}`, 'u')

/** The four files load_languages_data() preloads for Latin (setupstring results). */
export interface LanguageData {
  prayers: Sections
  rubrics: Sections
  preces: Sections
  translate: Sections
}

export class TextTools {
  private d: LanguageData
  constructor(d: LanguageData) { this.d = d }

  /** alleluia($lang): 'Allelúja' (first line of [Alleluia] without "v. " and the full stop) */
  alleluia(): string {
    const text = this.prayer('Alleluia')
    // $text =~ s/^v. (.*?)\..*/$1/rs
    return text.replace(/^v. ([\s\S]*?)\.[\s\S]*/u, '$1')
  }

  /** translate($name, 'Latin') */
  translate(name: string): string {
    let prefix = ''
    const m = /^([$&])/u.exec(name)
    if (m) { prefix = m[1]; name = name.slice(1) }
    const t = (this.d.translate[name] ?? '').replace(/\s*$/u, '')
    return prefix + (perlTrue(t) ? t : name)
  }

  /** prayer($name, 'Latin') (no Cistercian handling) */
  prayer(name: string): string {
    const p = this.d.prayers[name]
    return perlTrue(p) ? p : name
  }

  rubric(name: string): string {
    const p = this.d.rubrics[name]
    return perlTrue(p) ? p : name
  }

  prex(name: string): string {
    const p = this.d.preces[name]
    return perlTrue(p) ? p : name
  }

  /** suppress_alleluia(\$text, 0) */
  suppressAlleluia(text: string): string {
    return text.replace(new RegExp(`[,.]?\\s*${ALLELUIA_RE_SRC}`, 'giu'), '')
  }

  /** process_inline_alleluias(\$text, 'Latin', $paschalf) */
  processInlineAlleluias(text: string, paschal: boolean): string {
    if (paschal) return text.replace(new RegExp(`\\((${ALLELUIA_RE_SRC}[\\s\\S]*?)\\)`, 'giu'), ' $1 ')
    return text.replace(new RegExp(`\\(${ALLELUIA_RE_SRC}[\\s\\S]*?\\)`, 'giu'), '')
  }

  /** ensure_single_alleluia(\$text, 'Latin') */
  ensureSingleAlleluia(text: string | undefined): string | undefined {
    if (!perlTrue(text)) return text
    // unless $$text_ref =~ /$alleluia_regexp\p{P}?\)?\s*$/
    if (new RegExp(`${ALLELUIA_RE_SRC}\\p{P}?\\)?\\s*$`, 'iu').test(text!)) return text
    // s/\p{P}?\s*$/ ", " . lc(alleluia($lang)) . '.'/e  -- first match of \p{P}?\s*$ (Perl $ also
    // matches before a final newline, but \s* takes the newline, so the leftmost match is the same)
    return replaceFirstAtEnd(text!, /\p{P}?\s*$/u, `, ${this.alleluia().toLowerCase()}.`)
  }

  /** ensure_double_alleluia(\$text, 'Latin') */
  ensureDoubleAlleluia(text: string): string {
    if (new RegExp(`${ALLELUIA_RE_SRC}[,.] ${ALLELUIA_RE_SRC}\\p{P}?\\s*$`, 'iu').test(text)) return text
    // s/\s*\*\s*(.)/ \l$1/
    text = text.replace(/\s*\*\s*(.)/u, (_m, c: string) => ` ${c.toLowerCase()}`)
    const a = this.alleluia()
    return replaceFirstAtEnd(text, /\p{P}?\s*$/u, `, * ${a}, ${`${a}.`.toLowerCase()}`)
  }

  /** alleluia_ant($lang): 'Allelúja, * allelúja, allelúja.' */
  alleluiaAnt(): string {
    const u = this.alleluia()
    const l = u.toLowerCase()
    return `${u}, * ${l}, ${l}.`
  }
}

/**
 * Perl s/X$/r/ where X can match empty: the leftmost position at which X matches and the match
 * reaches the end (or the end minus a final newline). JS has no backtracking into the start
 * position the same way, so search explicitly.
 */
export function replaceFirstAtEnd(text: string, re: RegExp, repl: string): string {
  const src = re.source.replace(/\$$/u, '')
  const anchored = new RegExp(`^(?:${src})(?=\\n?$)`, re.flags.replace('g', ''))
  for (let i = 0; i <= text.length; i++) {
    const m = anchored.exec(text.slice(i))
    if (m) return text.slice(0, i) + repl + text.slice(i + m[0].length)
  }
  return text
}

export const splitLines = (s: string) => perlSplit(s, /\n/u)
