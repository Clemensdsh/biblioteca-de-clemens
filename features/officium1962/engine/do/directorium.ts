// Synced from officium-engine/src/do/directorium.ts via tools/bundle/sync-to-site.ts.
// Port of divinum-officium web/cgi-bin/DivinumOfficium/Directorium.pm (commit 515a213f) for one
// version, reading Tabulae already flattened for it (tools/flatten/build-tabulae.ts):
// the kalendar inheritance chain merged into one table, and the Transfer / Stransfer / Tempora
// lines kept only where their version tag applies.
import { geteaster, leapyear } from './date'
import { perlRegex, perlSplit, perlTrue } from './perl'

export interface FlatTabulae {
  version: string
  /** mm-dd -> office file, already resolved through the base chain (first truthy value) */
  kalendar: Record<string, string>
  /** Tabulae/Tempora/Generale.txt lines that apply */
  tempora: string[]
  /** Tabulae/Transfer/<name>.txt -> lines that apply (version filter applied, file order kept) */
  transfer: Record<string, string[]>
  stransfer: Record<string, string[]>
}

const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const FILTER_JAN_FEB = /^(?:Hy|seant)?(?:01|02-[01]|02-2[01239]|dirge1)/u
const FILTER_REST = /^(?:Hy|seant)?(?:01|02-[01]|02-2[01239]|.*=(01|02-[01]|02-2[0123])|dirge1)/u

/** Perl `%h = @list` where @list is the concatenation of split(/=/, $line, 2) of every line. */
function pairsToHash(lines: readonly string[], skipEmpty: boolean): Map<string, string> {
  const flat: string[] = []
  for (const l of lines) {
    const [line] = perlSplit(l, /\s*;;\s*/u)
    if (skipEmpty && !perlTrue(line)) continue
    if (line === undefined || line === '') continue // split of an empty string yields ()
    const i = line.indexOf('=')
    if (i < 0) flat.push(line)
    else {
      flat.push(line.slice(0, i))
      // split(/=/, $s, 2): trailing empty fields are kept with a limit
      flat.push(line.slice(i + 1))
    }
  }
  const h = new Map<string, string>()
  for (let i = 0; i < flat.length; i += 2) {
    h.delete(flat[i])
    h.set(flat[i], flat[i + 1] ?? '')
  }
  return h
}

export class Directorium {
  private t: FlatTabulae
  private transferCache = new Map<string, Map<string, string>>()
  private temporaHash: Map<string, string>

  constructor(tabulae: FlatTabulae) {
    this.t = tabulae
    this.temporaHash = pairsToHash(tabulae.tempora, false)
  }

  private transferFile(type: 'transfer' | 'stransfer', name: string, filter: number): string[] {
    const lines = this.t[type][name] ?? []
    if (filter === 1) return lines.filter(l => !FILTER_REST.test(l))
    if (filter === 2) return lines.filter(l => FILTER_JAN_FEB.test(l))
    return [...lines]
  }

  /** load_transfers(): the Transfer or Stransfer table in force for a year. */
  transfers(type: 'transfer' | 'stransfer', year: number): Map<string, string> {
    const key = `${type}:${year}`
    let h = this.transferCache.get(key)
    if (h) return h
    const isleap = leapyear(year) ? 1 : 0
    const e = geteaster(year)
    let easter = e[1] * 100 + e[0]
    const letter = ((easter - 319 + (e[1] === 4 ? 1 : 0)) % 7 + 7) % 7
    const lines = this.transferFile(type, LETTERS[letter], isleap)
    lines.push(...this.transferFile(type, String(easter), isleap))
    if (isleap) {
      lines.push(...this.transferFile(type, `${easter}bis`, 0))
      easter++
      if (easter === 332) easter = 401
      lines.push(...this.transferFile(type, LETTERS.at(letter - 6)!, 2))
      lines.push(...this.transferFile(type, String(easter), 2))
    }
    h = pairsToHash(lines, true)
    this.transferCache.set(key, h)
    return h
  }

  /** get_from_directorium($subject, $version, $key, $year) for the general calendar. */
  get(subject: 'kalendar' | 'tempora' | 'transfer' | 'stransfer', key: string, year?: number): string {
    if (subject === 'kalendar') return this.t.kalendar[key] ?? ''
    if (subject === 'tempora') {
      const v = this.temporaHash.get(key)
      return perlTrue(v) ? v! : ''
    }
    const v = this.transfers(subject, year ?? 0).get(key)
    return perlTrue(v) ? v! : ''
  }

  /**
   * transfered($str, $year): the date an office has been moved to, or ''. Upstream walks the
   * transfer hash with each(), so when several entries match the answer depends on Perl's hash
   * order; `matches` lists them all (in table order) and `result` is the first.
   */
  transfered(str: string, year: number): { result: string, matches: string[] } {
    // $1 after a failed m+(^.*?/)+ is the group of the preceding s+Sancti(M|Cist|OP)?/++ if that
    // matched (undef unless the folder was SanctiM/Cist/OP), as upstream
    const sancti = /Sancti(M|Cist|OP)?\//u.exec(str)
    str = str.replace(/Sancti(M|Cist|OP)?\//u, '')
    if (!perlTrue(str)) return { result: '', matches: [] }
    const folder = /^(.*?\/)/u.exec(str)?.[1] ?? (sancti?.[1] ?? '')
    const transfer = this.transfers('transfer', year)
    const matches: string[] = []
    for (const [key, val] of transfer) {
      if (!perlTrue(val)) continue
      if (/(dirge|Hy)/iu.test(key)) continue
      if (/Tempora/iu.test(val) && !/Epi1-0/iu.test(val)) continue
      if (!perlRegex(`^${key}`, '').test(val)
        && ((perlRegex(val).test(str) && perlRegex(`^${folder}`, '').test(val)) || perlRegex(str).test(val))
        && !/v\s*$/iu.test(transfer.get(key) ?? ''))
        matches.push(key)
    }
    // upstream then scans the Tempora table against `%transfer`, a different (empty, package)
    // hash outside the loop above, so that scan can never return: nothing to port
    return { result: matches[0] ?? '', matches }
  }
}
