// Synced from officium-engine/src/flatten/flatten.ts via tools/bundle/sync-to-site.ts.
// Resolve a Divinum Officium data file for one rubrical version.
//
// Every condition in the file is classified for the version (classifyForVersion): decided
// (true/false whatever the date) or date-dependent. The file is then parsed with the upstream
// algorithm (parseFileWith / processConditionalLines) once for every combination of the
// date-dependent conditions. A section that comes out the same in every combination is stored as
// plain text; otherwise as a table from the truth of the conditions it depends on to its text.
// Nothing is selected by hand: every stored text is an output of the upstream rules.
import { processConditionalLines } from '../do/conditionals'
import { readLines } from '../do/fileio'
import { fileConditions, parseLinesWith, type Sections, splitByKey } from '../do/setupstring'
import { classifyForVersion, type SubjectValues, vero } from '../do/vero'

/** A section: its text, or { vars: indexes into FlatFile.conds, table: "0101" -> text (null = absent) }. */
export type FlatValue = string | { vars: number[], table: Record<string, string | null> }

export interface FlatFile {
  /** date-dependent conditions of this file, decided at run time with vero() */
  conds: string[]
  /** setupstring files: section -> value; ordinarium files: the single key "" -> lines joined by \n, in JSON */
  sections: Record<string, FlatValue>
  /**
   * do_read() lines, for files the hour scripts read directly without conditional processing
   * (psalms, Invitatorium.txt, the martyrology): no condition is ever evaluated on them, so they
   * are stored verbatim (see RAW_FILES in tools/flatten/build.ts)
   */
  raw?: string[]
}

const MAX_CONDS = 14

export function flattenText(text: string, fname: string, version: string, mode: 'sections' | 'lines'): FlatFile {
  const conds: string[] = []
  const sections: Record<string, FlatValue> = {}
  // sections are independent of each other (see splitByKey), so each is enumerated on its own;
  // an ordinarium file is processed as one list of lines
  const units: [string, readonly string[], (holds: (c: string) => boolean) => string | null][] = mode === 'lines'
    ? [['', readLines(text), holds => JSON.stringify(processConditionalLines(readLines(text), holds))]]
    : [...splitByKey(text)].map(([key, lines]) => [key, lines, holds => parseLinesWith(lines, fname, holds)[key] ?? null])

  for (const [key, unitText, run] of units) {
    const fixed = new Map<string, boolean>()
    const local: string[] = []
    for (const c of fileConditions(unitText)) {
      const k = classifyForVersion(c, version)
      if (k === 'context') local.push(c)
      else fixed.set(c, k)
    }
    if (local.length > MAX_CONDS) throw new Error(`${fname} [${key}]: ${local.length} date-dependent conditions`)
    const values: (string | null)[] = []
    for (let bits = 0; bits < 2 ** local.length; bits++) {
      values.push(run((c) => {
        const f = fixed.get(c)
        if (f !== undefined) return f
        const i = local.indexOf(c)
        if (i < 0) throw new Error(`${fname} [${key}]: condition not classified: ${c}`)
        return ((bits >> i) & 1) === 1
      }))
    }
    const vars = local.map((_, i) => i).filter(i => values.some((v, bits) => v !== values[bits ^ (1 << i)]))
    if (!vars.length) {
      if (values[0] !== null) sections[key] = values[0]
      continue
    }
    const table: Record<string, string | null> = {}
    for (let combo = 0; combo < 2 ** vars.length; combo++) {
      let bits = 0
      vars.forEach((v, j) => { if ((combo >> j) & 1) bits |= 1 << v })
      table[vars.map((_, j) => ((combo >> j) & 1) ? '1' : '0').join('')] = values[bits]
    }
    const globalVars = vars.map((i) => {
      let g = conds.indexOf(local[i])
      if (g < 0) g = conds.push(local[i]) - 1
      return g
    })
    sections[key] = { vars: globalVars, table }
  }
  return { conds, sections }
}
/** The sections of a flattened file for these subject values (what setupstring_parse_file returns). */
export function selectSections(file: FlatFile, values: SubjectValues): Sections {
  const truth = file.conds.map(c => vero(c, values))
  const out: Sections = {}
  for (const [key, v] of Object.entries(file.sections)) {
    if (typeof v === 'string') { out[key] = v; continue }
    const t = v.table[v.vars.map(i => (truth[i] ? '1' : '0')).join('')]
    if (t !== null && t !== undefined) out[key] = t
  }
  return out
}
