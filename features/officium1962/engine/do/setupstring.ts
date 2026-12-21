// Synced from officium-engine/src/do/setupstring.ts via tools/bundle/sync-to-site.ts.
// Port of the Latin path of setupstring(), setupstring_parse_file(), get_loadtime_inclusion(),
// do_inclusion_substitutions() and checklatinfile() from divinum-officium
// web/cgi-bin/DivinumOfficium/SetupString.pl (commit 515a213f). Horas only (no missa), Latin only.
//
// A data file is a list of "[Section]" blocks, optionally "[Section] (condition)". Lines may carry
// conditional directives (see conditionals.ts) and "@file:Section:substitutions" inclusions.
// Conditions are decided with vero() against the subject values current when the file is first
// parsed (the parse is cached, as upstream), so the caller supplies those values through `context`.
import { CONDITIONAL, matchDirective, processConditionalLines } from './conditionals'
import { readLines } from './fileio'
import { perlSplit, perlTrue } from './perl'
import { perlSubst } from './subst'
import { type SubjectValues, vero } from './vero'

export type Sections = Record<string, string>

export const RESOLVE_NONE = 0
export const RESOLVE_WHOLEFILE = 1
export const RESOLVE_ALL = 2

/** Reads data files by path relative to web/www/horas (e.g. "Latin/Sancti/12-25.txt"). */
export interface DataSource {
  read: (path: string) => string | undefined
}

export interface LoadContext {
  values: SubjectValues
  /** $dayname[0], e.g. "Pasc2-3": in Paschaltide @Commune/C2 inclusions become C2p */
  dayname0: string
}

/** $InclusionRegex: 1 file, 2 section, 3 substitutions. */
const INCLUSION = /^\s*@([^\n:]+)?(?::([^\n:]+?))?[^\S\n\r]*(?::(.*))?$\n?/gmu
const SECTION_HEADER = new RegExp(`^\\s*\\[([\\p{L}\\p{N}_ #,:-]+)\\](?:\\s*${CONDITIONAL})?`, 'iu')
const SUBSTITUTION = /(?:s\/([^/]*)\/([^/]*)\/([gism]*))|(?:(!?)(\d+)(-(\d+))?)/gu

/** do_inclusion_substitutions(): select lines ("3", "2-4", "!1") or apply s/// in order. */
export function doInclusionSubstitutions(text: string, subs: string | undefined): string {
  if (!subs) return text
  for (const m of subs.matchAll(SUBSTITUTION)) {
    const [, s, r, f, neg, b, , e] = m
    if (perlTrue(b)) {
      const start = Number(b) - 1
      const count = e ? Number(e) - start : 1
      const lines = perlSplit(text, /\n/u)
      const removed = lines.splice(start, count)
      text = `${(neg ? lines : removed).join('\n')}\n`
    }
    else {
      text = perlSubst(text, s ?? '', r ?? '', f ?? '')
    }
  }
  return text
}

/** setupstring_parse_file() with conditions decided by `holds`. */
export function parseFileWith(text: string, fname: string, holds: (condition: string) => boolean): Sections {
  return parseLinesWith(readLines(text), fname, holds)
}

/** setupstring_parse_file() on the lines of a file (as do_read returns them). */
export function parseLinesWith(fileLines: readonly string[], fname: string, holds: (condition: string) => boolean): Sections {
  const raw = new Map<string, string[]>()
  let key = '__preamble'
  let use = true
  for (const original of fileLines) {
    let line = original
    const header = line.startsWith('[') ? SECTION_HEADER.exec(line) : null
    if (header) {
      const condition = header[3]
      if (!perlTrue(condition) || holds(condition!)) {
        use = true
        key = header[1]
        raw.set(key, [])
      }
      else use = false
      continue
    }
    if (!use) continue
    if (line.startsWith('@') && key !== '__preamble') {
      line = line.replace(INCLUSION, (_m, f?: string, k?: string, s?: string) =>
        `@${perlTrue(f) ? f : fname}:${perlTrue(k) ? k : key}${perlTrue(s) ? `:${s}` : ''}`)
    }
    if (!raw.has(key)) raw.set(key, [])
    raw.get(key)!.push(line)
  }
  const sections: Sections = {}
  for (const [k, lines] of raw) {
    const out = processConditionalLines(lines, holds)
    sections[k] = out.length ? `${out.join('\n')}\n` : ''
  }
  return sections
}

/**
 * The lines of a data file grouped by section key, exactly as setupstring_parse_file() delimits
 * them: each group keeps its header lines, so parseFileWith(group) gives that section alone.
 * "__preamble" holds the lines before the first header.
 */
export function splitByKey(text: string): Map<string, string[]> {
  const groups = new Map<string, string[]>()
  let key = '__preamble'
  for (const line of readLines(text)) {
    const header = line.startsWith('[') ? SECTION_HEADER.exec(line) : null
    if (header) key = header[1]
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(line)
  }
  return groups
}
/** Conditions (section headers and directives) that appear in a data file, in order. */
export function fileConditions(text: string | readonly string[]): string[] {
  const out: string[] = []
  for (const line of typeof text === 'string' ? readLines(text) : text) {
    const header = line.startsWith('[') ? SECTION_HEADER.exec(line) : null
    const c = header ? header[3] : matchDirective(line)?.parsed.condition
    if (c !== undefined && perlTrue(c) && !out.includes(c)) out.push(c)
    else if (!header && c !== undefined && !out.includes(c)) out.push(c)
  }
  return out
}

export class Loader {
  private cache = new Map<string, Sections | null>()
  private latinName = new Map<string, string>()
  error = ''

  private data: DataSource
  private context: () => LoadContext
  private parse: (path: string, fname: string) => Sections | undefined

  /**
   * `parse` replaces reading + setupstring_parse_file() (e.g. to select from flattened data);
   * it returns undefined for a missing file.
   */
  constructor(data: DataSource, context: () => LoadContext, parse?: (path: string, fname: string) => Sections | undefined) {
    this.data = data
    this.context = context
    this.parse = parse ?? ((path, fname) => {
      const text = this.data.read(path)
      return text === undefined ? undefined : this.parseFile(text, fname)
    })
  }

  private exists(path: string): boolean {
    return this.data.read(path) !== undefined
  }

  /** checklatinfile(): OCist falls back to OSB ("M"), OSB/OP fall back to Roman. */
  checkLatinFile(fname: string): string {
    const txt = fname.endsWith('.txt') ? '.txt' : ''
    let file = txt ? fname.slice(0, -4) : fname
    if (this.exists(`Latin/${file}.txt`)) return fname
    const cist = file.replace(/(Sancti|Tempora|Commune)(?:Cist)(.*)/u, '$1M$2')
    if (cist !== file) {
      file = cist
      if (this.exists(`Latin/${file}.txt`)) return `${file}${txt}`
    }
    const roman = file.replace(/(Sancti|Tempora|Commune)(?:M|OP)(.*)/u, '$1$2')
    if (roman !== file) {
      file = roman
      if (this.exists(`Latin/${file}.txt`)) return `${file}${txt}`
    }
    return fname
  }

  /** setupstring_parse_file(): sections with conditionals processed, inclusions not yet resolved. */
  parseFile(text: string, fname: string): Sections {
    return parseFileWith(text, fname, (c: string) => vero(c, this.context().values))
  }
  /** get_loadtime_inclusion() */
  private loadtimeInclusion(sections: Sections, lang: string, ftitle: string | undefined, section: string, subs: string | undefined, callerFname: string): string {
    const { dayname0 } = this.context()
    if (dayname0.includes('Pasc') && !/C[123]/u.test(callerFname) && !/Hymnus|Oratio|Lectio|Secreta|Postcommunio|Versum/iu.test(section) && ftitle !== undefined)
      ftitle = ftitle.replace(/(C[123][abcd]*)(?![p\d])/gu, '$1p')
    const file = perlTrue(ftitle) ? this.setupstring(lang, `${ftitle}.txt`, RESOLVE_WHOLEFILE) : sections
    let text: string | undefined
    if (file && section in file) text = file[section].replace(/\n+$/u, '\n')
    if (perlTrue(text)) return doInclusionSubstitutions(text!, subs)
    return `${ftitle ?? ''}:${section} is missing!`
  }

  /** setupstring($lang, $fname, resolve@ => ...); null where upstream returns ''. */
  setupstring(lang: string, ofname: string, resolve = RESOLVE_ALL): Sections | null {
    if (lang !== 'Latin') throw new Error(`only Latin is ported (asked for ${lang})`)
    let fname = this.latinName.get(ofname)
    if (fname === undefined) {
      fname = this.checkLatinFile(ofname)
      this.latinName.set(ofname, fname)
    }
    const fullpath = `Latin/${fname}`

    if (!this.cache.has(fullpath)) {
      let sections: Sections | null = this.parse(fullpath, fname.replace(/\.txt$/u, '')) ?? {}
      if (sections && Object.keys(sections).length) {
        // base layer is empty for Latin
        if ('__preamble' in sections && sections.__preamble !== '') sections.__preamble += '\n'
        if ('Officium' in sections) {
          const rank = perlSplit(sections.Rank ?? '', /;;/u)
          rank[0] = sections.Officium.replace(/\s+$/u, '')
          sections.Rank = rank.join(';;')
        }
      }
      else sections = null
      this.cache.set(fullpath, sections)
    }
    const cached = this.cache.get(fullpath)
    if (!cached) return null
    const sections: Sections = { ...cached }

    if (resolve !== RESOLVE_NONE) {
      const preamble = sections.__preamble
      if (preamble !== undefined && preamble.includes('@')) {
        for (const m of preamble.matchAll(INCLUSION)) {
          const inclFname = `${m[1] ?? ''}.txt`
          if (fullpath.includes(inclFname)) break // cyclic whole-file inclusion
          const included = this.setupstring(lang, inclFname, RESOLVE_WHOLEFILE)
          for (const k of Object.keys(included ?? {})) {
            if (!perlTrue(sections[k])) sections[k] = included![k]
          }
        }
      }
      delete sections.__preamble
    }

    if (resolve === RESOLVE_ALL) {
      const keys = ['Rule' in sections ? ['Rule'] : [], Object.keys(sections)].flat()
      for (const key of keys) {
        const resolveHere = !key.includes('Commemoratio')
          && ((!key.includes('LectioE') && !key.includes('Evangelium')) || sections[key].includes('Commune'))
        if (!resolveHere) continue
        const before = sections[key]
        let passes = 0
        while (sections[key].includes('@')) {
          let replaced = 0
          sections[key] = sections[key].replace(INCLUSION, (_m, f?: string, k?: string, s?: string) => {
            replaced++
            return this.loadtimeInclusion(sections, lang, f, perlTrue(k) ? k! : key, s, fname)
          })
          if (!replaced) break
          if (passes++ > 6) {
            this.error += `Error in resolving ${fname} : ${key} :: ${lang} ::: ${before}<br>`
            sections[key] = 'Cannot resolve too deeply nested Hashes'
            break
          }
        }
      }
    }

    if ('Officium' in sections) {
      sections.Officium = sections.Officium.replace(/\s+$/u, '')
      if (sections.Rank !== undefined) {
        const officium = sections.Officium
        sections.Rank = sections.Rank.replace(/^.*?;;/u, () => `${officium};;`)
      }
    }
    return sections
  }
}
