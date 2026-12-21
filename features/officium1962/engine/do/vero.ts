// Synced from officium-engine/src/do/vero.ts via tools/bundle/sync-to-site.ts.
// Port of vero() and its %subjects / %predicates from
// divinum-officium web/cgi-bin/DivinumOfficium/SetupString.pl (commit 515a213f).
// A condition is "subject predicate" terms joined by `et` / `nisi`, alternatives joined by `aut`
// (aut binds tighter than et). Unknown predicates are regexes tested against the subject value.
import { B_END, B_START, perlNum, perlRegex, perlSplit, perlStr, perlTrue } from './perl'

/** Values the subjects stand for at the moment of evaluation (names as in SetupString.pl). */
export interface SubjectValues {
  rubrica: string // $version
  tempore?: string // get_tempus_id()
  missa?: string | number | null // $missanumber
  die?: string // get_dayname_for_condition()
  feria?: number // $dayofweek + 1
  commune?: string | null
  votiva?: string | null
  officio?: string | null // $dayname[1]
  ad?: string // 'missam' or $hora
  mense?: number | null
  dioecesis?: string
  tonus?: string // chant tone (GABC only)
}

const SUBJECTS: Record<string, (v: SubjectValues) => unknown> = {
  rubricis: v => v.rubrica,
  rubrica: v => v.rubrica,
  tempore: v => v.tempore,
  missa: v => v.missa,
  communi: v => v.rubrica,
  die: v => v.die,
  feria: v => v.feria,
  commune: v => v.commune,
  votiva: v => v.votiva,
  officio: v => v.officio,
  ad: v => v.ad,
  mense: v => v.mense,
  dioecesis: v => v.dioecesis,
  tonus: v => v.tonus,
  toni: v => v.tonus,
}

const PREDICATES: Record<string, (x: unknown) => boolean> = {
  tridentina: x => /Trident/.test(perlStr(x)),
  monastica: x => /Monastic/.test(perlStr(x)),
  innovata: x => /2020 USA|NewCal/i.test(perlStr(x)),
  innovatis: x => /2020 USA|NewCal/i.test(perlStr(x)),
  paschali: x => /Paschæ|Ascensionis|Octava Pentecostes/iu.test(perlStr(x)),
  'post septuagesimam': x => /Septua|Quadra|Passio/i.test(perlStr(x)),
  prima: x => perlNum(x) === 1,
  secunda: x => perlNum(x) === 2,
  tertia: x => perlNum(x) === 3,
  longior: x => perlNum(x) === 1,
  brevior: x => perlNum(x) === 2,
  // sic: the upstream pattern has a stray ']' (`194[2-9]]`), so 1942-1949 never match
  'summorum pontificum': x => /194[2-9]\]|195[45]|196/.test(perlStr(x)),
  feriali: x => /feria|vigilia/i.test(perlStr(x)),
  'in solemnitatibus': x => /solemnis|resurrectionis/i.test(perlStr(x)),
  'in hieme': x => /hieme|Adventus|Nativitatis|Epiphani|gesimæ|Passionis/iu.test(perlStr(x)),
  'in æstate': x => !/hieme|Adventus|Nativitatis|Epiphani|gesimæ|Passionis/iu.test(perlStr(x)),
}

const AUT = new RegExp(`${B_START}aut${B_END}`, 'u')
const ET_NISI = new RegExp(`${B_START}(et|nisi)${B_END}`, 'u')

/** One term ("subject predicate") as vero() reads it: [subject key, predicate text]. */
export function parseTerm(term: string): [string, string] {
  const t = term.replace(/^\s*(.*?)\s*$/su, '$1').replace(/\s+/gu, ' ')
  const space = t.indexOf(' ')
  let subject = space < 0 ? t : t.slice(0, space)
  let predicate: string | undefined = space < 0 ? undefined : t.slice(space + 1)
  if (t === '') { subject = ''; predicate = undefined }
  if (!perlTrue(predicate)) { predicate = subject; subject = '' }
  if (perlTrue(subject) && !(subject.toLowerCase() in SUBJECTS)) {
    predicate = `${subject} ${predicate}`
    subject = ''
  }
  return [perlTrue(subject) ? subject : 'tempore', predicate ?? '']
}

function testTerm(term: string, values: SubjectValues): boolean {
  const [subject, predicateText] = parseTerm(term)
  const value = SUBJECTS[subject.toLowerCase()](values)
  // An empty term (left of a leading `nisi`) is an empty Perl pattern, which re-uses the last
  // successful match in vero() (the trim substitution, which matches anything): true.
  if (predicateText === '') return true
  const known = PREDICATES[predicateText.toLowerCase()]
  return known ? known(value) : perlRegex(predicateText).test(perlStr(value))
}

/** vero()'s control flow with the truth of each term supplied by `term`. */
export function veroWith(condition: string, term: (part: string) => boolean): boolean {
  const c = condition.replace(/^\s*/u, '').replace(/\s*$/u, '')
  if (!c) return true
  alternatives: for (const alt of perlSplit(c, AUT)) {
    let negation = false
    for (const part of perlSplit(alt, ET_NISI)) {
      if (/nisi/.test(part)) negation = true // sic: substring test, as upstream
      if (/et|nisi/.test(part)) continue // sic: any term containing "et" is skipped, as upstream
      if (term(part) === negation) continue alternatives
    }
    return true
  }
  return false
}

/** vero($condition): true if the condition holds for these subject values. */
export function vero(condition: string, values: SubjectValues): boolean {
  return veroWith(condition, part => testTerm(part, values))
}

/**
 * Decide a condition for a fixed version with everything else unknown: true/false when no
 * combination of the non-version terms can change the result, otherwise 'context'.
 */
/**
 * Every value some subjects can take in the Roman Office (horas, not missa). A term on one of
 * these subjects that comes out the same for every value is decided, not date-dependent.
 * Subjects not listed (tempore, die, commune, officio, ...) are always treated as unknown.
 */
export const HORAS_DOMAINS: Partial<Record<keyof SubjectValues, unknown[]>> = {
  ad: ['Matutinum', 'Laudes', 'Prima', 'Tertia', 'Sexta', 'Nona', 'Vespera', 'Completorium'],
  feria: [1, 2, 3, 4, 5, 6, 7],
  mense: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  votiva: ['Hodie'],
  dioecesis: ['Generale'],
  missa: [undefined],
}

function termOverDomain(part: string, version: string, domains: Partial<Record<keyof SubjectValues, unknown[]>>): boolean | undefined {
  const [subject] = parseTerm(part)
  const key = (subject.toLowerCase() === 'rubricis' || subject.toLowerCase() === 'communi' ? 'rubrica' : subject.toLowerCase()) as keyof SubjectValues
  if (key === 'rubrica') return testTerm(part, { rubrica: version })
  const domain = domains[key]
  if (!domain) return undefined
  const results = new Set(domain.map(v => testTerm(part, { rubrica: version, [key]: v } as SubjectValues)))
  return results.size === 1 ? [...results][0] : undefined
}

export function classifyForVersion(condition: string, version: string, domains: Partial<Record<keyof SubjectValues, unknown[]>> = HORAS_DOMAINS): boolean | 'context' {
  const unknown: string[] = []
  const seen = (part: string) => {
    const [, predicate] = parseTerm(part)
    return predicate !== '' && termOverDomain(part, version, domains) === undefined
  }
  veroWith(condition, (part) => { if (seen(part) && !unknown.includes(part)) unknown.push(part); return true })
  // collect every term (the probe above stops early on some paths)
  for (const alt of perlSplit(condition.trim(), AUT)) {
    for (const part of perlSplit(alt, ET_NISI)) {
      if (!/et|nisi/.test(part) && seen(part) && !unknown.includes(part)) unknown.push(part)
    }
  }
  if (unknown.length > 12) throw new Error(`too many date-dependent terms: ${condition}`)
  const results = new Set<boolean>()
  for (let bits = 0; bits < 2 ** unknown.length; bits++) {
    results.add(veroWith(condition, (part) => {
      const i = unknown.indexOf(part)
      return i >= 0 ? ((bits >> i) & 1) === 1 : (termOverDomain(part, version, domains) ?? true)
    }))
    if (results.size > 1) return 'context'
  }
  return [...results][0]
}

/** Subjects a condition refers to (used to tell version-only conditions from date-dependent ones). */
export function subjectsOf(condition: string): Set<string> {
  const out = new Set<string>()
  for (const alt of perlSplit(condition.trim(), AUT)) {
    for (const part of perlSplit(alt, ET_NISI)) {
      if (/et|nisi/.test(part)) continue
      const [subject, predicate] = parseTerm(part)
      if (predicate !== '') out.add(subject.toLowerCase())
    }
  }
  return out
}
