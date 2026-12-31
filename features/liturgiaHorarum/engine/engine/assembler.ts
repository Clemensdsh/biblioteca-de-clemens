// Synced from lh-engine/src/engine/assembler.ts via tools/bundle/sync-to-site.ts.
// Pure-TypeScript live 8-hour Liturgy of the Hours assembler (1900-2199).
// Zero Node dependencies: runs identically in browser and Node/Vitest.

import {
  addCivilDays,
  parseUtc,
  resolveCalendarDay,
  type CalendarCelebration,
  type ResolvedCalendarDay,
} from '../calendar/calendar'
import {
  hasFirstVespers,
  LH_HOURS,
  LORD_FEAST_KEYS,
  seasonBucketOf,
  type AssembledDay,
  type AssembledDayWithRows,
  type AntPair,
  type AtomicRow,
  type BlockExpr,
  type Celebration,
  type CommemorationRecipe,
  type EveInfo,
  type ExtraVersionRecipe,
  type FeriaOptionalMask,
  type HourCode,
  type HourOffice,
  type HourRecipe,
  type HourVersion,
  type InvAntTuple,
  type InvitatoryRecipe,
  type LhCorpusData,
  type OfficeHoursRecipe,
  type Part,
  type RecipePart,
  type RowId,
} from '../schema'

const DAY_MS = 86_400_000
const DOXOLOGY_STRIP_RE = /\s+(?:Per D(?:o|ó|&#243;)minum|Qui vivis|Qui tecum)[\s\S]*?<\/p>\s*<p class="respR">Amen\.<\/p>$/

/** Fast deterministic 64-bit hash (2x32-bit FNV-1a/Murmur mix) -> 16 lowercase hex chars. */
export function hashRowIds(rowIds: readonly RowId[]): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < rowIds.length; i++) {
    const v = rowIds[i] | 0
    h1 = Math.imul(h1 ^ v, 0x01000193)
    h2 = Math.imul(h2 ^ (v + i + 1), 0x85ebca6b)
  }
  h1 ^= h1 >>> 16
  h1 = Math.imul(h1, 0x85ebca6b)
  h1 ^= h1 >>> 13
  h2 ^= h2 >>> 16
  h2 = Math.imul(h2, 0xc2b2ae35)
  h2 ^= h2 >>> 16
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')
}

export function diffFromEaster(cal: ResolvedCalendarDay): number {
  return Math.round((parseUtc(cal.date) - parseUtc(cal.easter)) / DAY_MS)
}

/** Canonical lookup key in `data.temporal` for `cal`. */
export function temporalSlotKey(cal: ResolvedCalendarDay): string {
  const [, m, d] = cal.date.split('-').map(Number)
  const mmdd = cal.date.slice(5)
  const diffEaster = diffFromEaster(cal)

  if (diffEaster >= -46 && diffEaster <= -43) return `ash:${diffEaster}`
  if (diffEaster >= -7 && diffEaster <= 7) {
    return cal.weekday === 0 ? `pasch-sun:${diffEaster}:${cal.massYear}` : `pasch-oct:${diffEaster}`
  }
  if (cal.season === 'adventus') {
    if (m === 12 && d >= 17 && d <= 24) {
      return cal.weekday === 0
        ? `adv-sun-late:w${cal.seasonWeek}:${mmdd}`
        : `adv-late:${mmdd}:p${cal.psalterWeek}:wd${cal.weekday}`
    }
    return cal.weekday === 0
      ? `adv-sun:w${cal.seasonWeek}:${cal.massYear}`
      : `adv:w${cal.seasonWeek}:wd${cal.weekday}`
  }
  if (cal.season === 'nativitas') {
    if (m === 12) return `nat-dec:${mmdd}:p${cal.psalterWeek}:wd${cal.weekday}`
    if (cal.weekday === 0) return `nat-sun2:${mmdd}`
    return `nat-jan:${mmdd}:p${cal.psalterWeek}:wd${cal.weekday}`
  }
  if (cal.season === 'quadragesima') {
    return cal.weekday === 0
      ? `quad-sun:w${cal.seasonWeek}:${cal.massYear}`
      : `quad:w${cal.seasonWeek}:wd${cal.weekday}`
  }
  if (cal.season === 'pascha') {
    return cal.weekday === 0
      ? `pascha-sun:w${cal.seasonWeek}:${cal.massYear}`
      : `pascha:w${cal.seasonWeek}:wd${cal.weekday}`
  }
  return cal.weekday === 0
    ? `ot-sun:w${cal.seasonWeek}:${cal.massYear}`
    : `ot:w${cal.seasonWeek}:wd${cal.weekday}`
}

function getRow(data: LhCorpusData, id: RowId): AtomicRow {
  const r = (data.rows as Record<RowId, AtomicRow>)[id]
  if (!r) throw new Error(`Missing RowId ${id}`)
  return r
}

function isPsalmRowKey(key: string | null): boolean {
  return !!key && (key.startsWith('ZALM') || key.startsWith('CHVAL'))
}

/** Extract the 3 psalm/canticle row segments + trailing versicle/tail rows from a ferial PSALMODIA block. */
function splitFerialPsalmodia(data: LhCorpusData, feriaPsRows: readonly RowId[]): {
  titleRow: RowId
  psalms: RowId[][]
  tail: RowId[]
} {
  const titleRow = feriaPsRows[0]
  const psalms: RowId[][] = []
  let i = 1
  while (i < feriaPsRows.length) {
    const [, key] = getRow(data, feriaPsRows[i])
    if (isPsalmRowKey(key)) {
      const seg: RowId[] = [feriaPsRows[i]]
      i++
      // Note: every psalm/canticle division in LH has its own antiphon unless wrapped (w1),
      // except ZALM66_I + ZALM66_II? Wait: in Breviar each part I/II/III has its own antiphon!
      psalms.push(seg)
    }
    else {
      i++
    }
  }
  // Find trailing rows after the closing antiphon of the 3rd psalm
  let lastPsalmIdx = -1
  for (let j = feriaPsRows.length - 1; j >= 1; j--) {
    if (isPsalmRowKey(getRow(data, feriaPsRows[j])[1])) {
      lastPsalmIdx = j
      break
    }
  }
  // After lastPsalmIdx comes the closing antiphon (+1), then any tail (e.g. mpc versicle + <p></p>)
  const tail = lastPsalmIdx >= 0 && lastPsalmIdx + 2 <= feriaPsRows.length
    ? feriaPsRows.slice(lastPsalmIdx + 2)
    : []
  return { titleRow, psalms, tail }
}

/** Resolve today's underlying ferial OfficeHoursRecipe (with fallback to psalter base for permanently-feast dates). */
export function resolveFerialRecipe(data: LhCorpusData, cal: ResolvedCalendarDay): OfficeHoursRecipe {
  const tk = temporalSlotKey(cal)
  let base = data.temporal[tk]
  if (!base) {
    // Fallback to psalter base key 'psalter:p<1..4>:wd<0..6>:<seasonBucket>'
    const sb = seasonBucketOf(cal.season)
    base = data.temporal[`psalter:p${cal.psalterWeek}:wd${cal.weekday}:${sb}`]
      ?? data.temporal[`psalter:p${cal.psalterWeek}:wd${cal.weekday}:default`]
  }
  if (!base) {
    throw new Error(`Missing temporal recipe for ${cal.date} (${tk})`)
  }
  // Late Advent Sundays (Dec 17-23, or Dec 24 if year-dependent): substitute Year A/B/C Benedictus antiphon if configured
  if (tk.startsWith('adv-sun-late:')) {
    const benAnt = data.core.advSundayBenAnts[`w${cal.seasonWeek}:${cal.massYear}:${cal.date.slice(5)}`]
      ?? data.core.advSundayBenAnts[`w${cal.seasonWeek}:${cal.massYear}`]
    if (benAnt !== undefined) {
      const mrchParts = base.mrch.parts.map((p) => {
        if ('t' in p && p.t === 'CANTICUM EVANGELICUM') {
          return {
            t: 'CANTICUM EVANGELICUM',
            b: [data.core.titles['CANTICUM EVANGELICUM'], benAnt[0], data.core.benedictusRow, benAnt[1]],
          }
        }
        return p
      })
      return { ...base, mrch: { ...base.mrch, parts: mrchParts } }
    }
  }
  // Second Sunday after Christmas (01-02..01-05): substitute Year A/B/C Gospel antiphons into civil-date template!
  if (tk.startsWith('nat-sun2:')) {
    const ga = data.core.natSun2GospelAnts[cal.massYear]
    if (ga) {
      const swapC = (hr: HourRecipe, pair: AntPair, cantRow: RowId): HourRecipe => ({
        ...hr,
        parts: hr.parts.map(p => (
          't' in p && p.t === 'CANTICUM EVANGELICUM'
            ? { t: 'CANTICUM EVANGELICUM', b: [data.core.titles['CANTICUM EVANGELICUM'], pair[0], cantRow, pair[1]] }
            : p
        )),
      })
      return {
        ...base,
        mrch: swapC(base.mrch, ga.ben, data.core.benedictusRow),
        mv: swapC(base.mv, ga.v2, data.core.magnificatRow),
        ...(base.v1 ? { v1: { ...base.v1, mv: swapC(base.v1.mv, ga.v1, data.core.magnificatRow) } } : {}),
      }
    }
  }
  return base
}

/** Select the appropriate seasonal/Sunday variant of a saint or movable celebration. */
export function selectSaintVariant(
  data: LhCorpusData,
  cal: ResolvedCalendarDay,
  cel: CalendarCelebration,
): OfficeHoursRecipe {
  const entry = data.saints[cel.key]
  if (!entry) throw new Error(`Missing saint recipe for ${cel.key} on ${cal.date}`)
  if (cel.key === 'bvm-saturday') {
    return entry.variants[`default:p${cal.psalterWeek}`] ?? entry.variants.default ?? Object.values(entry.variants)[0]
  }
  if (cel.key === 'fixed:11-02:0' && cal.weekday === 6 && entry.variants.sat) {
    return entry.variants.sat
  }
  if (cel.key === 'movable:baptism') {
    const mmdd = cal.date.slice(5)
    return (
      entry.variants[`sun:${mmdd}:${cal.massYear}`]
      ?? entry.variants[`sun:${cal.massYear}`]
      ?? entry.variants.sun
      ?? Object.values(entry.variants)[0]
    )
  }
  const sb = seasonBucketOf(cal.season)
  if (cal.weekday === 0) {
    // Sunday variant (e.g. All Souls on Sunday, Holy Family on Sunday, Baptism, Lord Feasts on Sunday, etc.)
    const sunYear = entry.variants[`sun:${cal.massYear}`]
    if (sunYear) return sunYear
    const sun = entry.variants.sun
    if (sun) return sun
  }
  return (
    entry.variants[`${sb}:${cal.massYear}`]
    ?? entry.variants[sb]
    ?? entry.variants[`default:${cal.massYear}`]
    ?? entry.variants.default
    ?? Object.values(entry.variants)[0]
  )
}

interface EvaluatedPart {
  title: string | null
  rows?: RowId[]
  choice?: { name: string, defaultIdx: number, options: Array<{ label: string, rows: RowId[], src?: string }>, commons?: true }
}

function evalBlockExpr(
  data: LhCorpusData,
  expr: BlockExpr,
  partTitle: string | null,
  feriaHourParts: EvaluatedPart[] | null,
): RowId[] {
  if (Array.isArray(expr)) return expr
  if (!feriaHourParts) throw new Error(`Cannot evaluate relative BlockExpr without ferial hour parts`)

  const findFeriaRows = (t: string | null): RowId[] => {
    const found = feriaHourParts.find(p => !p.choice && p.title === t)
    if (!found?.rows) throw new Error(`Missing ferial part ${String(t)}`)
    return found.rows
  }

  if (expr === 'F') {
    return findFeriaRows(partTitle)
  }
  if (expr.k === 'bio') {
    return [...expr.bio, ...findFeriaRows(null)]
  }
  if (expr.k === 'w1') {
    const { titleRow, psalms } = splitFerialPsalmodia(data, findFeriaRows('PSALMODIA'))
    const flatPsalms = psalms.flat()
    return [titleRow, expr.ant[0], ...flatPsalms, expr.ant[1]]
  }
  // expr.k === 'w3'
  const { titleRow, psalms, tail } = splitFerialPsalmodia(data, findFeriaRows('PSALMODIA'))
  if (psalms.length !== 3) {
    throw new Error(`Expected 3 ferial psalms for w3, got ${psalms.length}`)
  }
  const [a1o, a1c, a2o, a2c, a3o, a3c] = expr.ants
  return [
    titleRow,
    a1o, ...psalms[0], a1c,
    a2o, ...psalms[1], a2c,
    a3o, ...psalms[2], a3c,
    ...(expr.tail ?? tail),
  ]
}

function evalRecipeParts(
  data: LhCorpusData,
  parts: readonly RecipePart[],
  feriaHourParts: EvaluatedPart[] | null,
): EvaluatedPart[] {
  return parts.map((p) => {
    if ('c' in p) {
      return {
        title: p.t ?? null,
        choice: {
          name: p.c,
          defaultIdx: p.d,
          options: p.o.map(opt => ({ label: opt.l, rows: opt.b, ...(opt.s ? { src: opt.s } : {}) })),
          ...(p.cm ? { commons: true as const } : {}),
        },
      }
    }
    return {
      title: p.t,
      rows: evalBlockExpr(data, p.b, p.t, feriaHourParts),
    }
  })
}

function applyExtraPatch(
  data: LhCorpusData,
  baseParts: EvaluatedPart[],
  extra: ExtraVersionRecipe,
  feriaHourParts: EvaluatedPart[] | null,
): EvaluatedPart[] {
  if (extra.full) {
    return evalRecipeParts(data, extra.full, feriaHourParts)
  }
  const next = baseParts.slice()
  if (extra.patch) {
    for (const [idxStr, rp] of Object.entries(extra.patch)) {
      const idx = Number(idxStr)
      next[idx] = evalRecipeParts(data, [rp], feriaHourParts)[0]
    }
  }
  return next
}

/** Check if PSALMODIA contains ZALM24, ZALM67, or ZALM100 and return Ps 94(95)-substituted parts if so. */
function buildPs95CollisionParts(data: LhCorpusData, baseParts: EvaluatedPart[]): EvaluatedPart[] | null {
  const psIdx = baseParts.findIndex(p => !p.choice && p.title === 'PSALMODIA')
  if (psIdx < 0 || !baseParts[psIdx].rows) return null
  const psRows = baseParts[psIdx].rows!
  let hit = -1
  let repl: RowId[] | undefined
  for (let i = 0; i < psRows.length; i++) {
    const [, k] = getRow(data, psRows[i])
    if (k && data.core.ps95Replacements[k]) {
      hit = i
      repl = data.core.ps95Replacements[k]
      break
    }
  }
  if (hit < 0 || !repl) return null
  const nextRows = [...psRows.slice(0, hit), ...repl, ...psRows.slice(hit + 1)]
  const out = baseParts.slice()
  out[psIdx] = { title: 'PSALMODIA', rows: nextRows }
  return out
}

function replacePartByTitle(
  base: EvaluatedPart[],
  feria: EvaluatedPart[],
  titles: readonly (string | null)[],
): EvaluatedPart[] {
  const set = new Set(titles)
  return base.map((p) => {
    if ((!p.choice || p.choice.commons) && set.has(p.title)) {
      const fp = feria.find(x => !x.choice && x.title === p.title)
      if (fp) return fp
    }
    return p
  })
}

function extraApplies(extra: ExtraVersionRecipe, today: ResolvedCalendarDay): boolean {
  if (!extra.when) return true
  if (extra.when === 'p4-thu') return today.psalterWeek === 4 && today.weekday === 4
  if (extra.when === 'ot-w34') return today.season === 'per-annum' && today.seasonWeek === 34
  if (extra.when === 'sat') return today.weekday === 6
  return true
}

function buildInvitatoryRows(
  data: LhCorpusData,
  bio: readonly RowId[],
  ant: InvAntTuple,
  psalmIdx: number,
  hdrIdx = 0,
): RowId[] {
  const tpl = data.core.invPsalms[psalmIdx]
  const v = tpl.variants[hdrIdx] ?? tpl.variants[0]
  const [antOpen, antMid, antClose] = ant
  const out: RowId[] = [...bio, ...v.hdr, antOpen]
  for (const st of v.stanzas) {
    out.push(st, antMid)
  }
  out.push(v.gloria, antClose)
  return out
}

function buildCommemorationHours(
  data: LhCorpusData,
  feriaRecipe: OfficeHoursRecipe,
  commem: CommemorationRecipe,
): {
  mi: InvitatoryRecipe
  mpcParts: EvaluatedPart[]
  mrchParts: (stripCollect: (id: RowId) => RowId) => EvaluatedPart[]
  mpredParts: EvaluatedPart[]
  mnaParts: EvaluatedPart[]
  mpoParts: EvaluatedPart[]
  mvParts: (stripCollect: (id: RowId) => RowId) => EvaluatedPart[]
} {
  const mi: InvitatoryRecipe = {
    bio: commem.bio.length ? [commem.bio[commem.bio.length - 1]] : [],
    ant: commem.invAnt ?? feriaRecipe.mi.ant,
    altAnt: commem.invAnt ? commem.altInvAnt : (commem.altInvAnt ?? feriaRecipe.mi.altAnt),
    hdr: feriaRecipe.mi.hdr,
  }
  const fMpc = evalRecipeParts(data, feriaRecipe.mpc.parts, null)
  const fMrch = evalRecipeParts(data, feriaRecipe.mrch.parts, null)
  const fMpred = evalRecipeParts(data, feriaRecipe.mpred.parts, null)
  const fMna = evalRecipeParts(data, feriaRecipe.mna.parts, null)
  const fMpo = evalRecipeParts(data, feriaRecipe.mpo.parts, null)
  const fMv = evalRecipeParts(data, feriaRecipe.mv.parts, null)

  const prependBio = (parts: EvaluatedPart[]): EvaluatedPart[] => {
    if (!commem.bio.length) return parts
    const out = parts.slice()
    out[0] = { title: null, rows: [...commem.bio, ...(out[0].rows ?? [])] }
    return out
  }

  // mpc: all ferial parts before ORATIO (dropping trailing `<p></p>` spacer on LECTIO ALTERA when saint's LECTIO follows on Dec 29-31!), then optional LECTIO (saint), then ORATIO (saint)
  const preOratio = prependBio(fMpc.slice(0, fMpc.length - 1)).map((p) => {
    if (commem.mpcLectioBlock && !p.choice && p.title === 'LECTIO ALTERA' && p.rows && p.rows.length > 3) {
      const lastLa = getRow(data, p.rows[p.rows.length - 1])[0]
      if (lastLa.replace(/\s+/g, '') === '<p></p>') {
        return { title: p.title, rows: p.rows.slice(0, p.rows.length - 1) }
      }
    }
    return p
  })
  const mpcParts: EvaluatedPart[] = [
    ...preOratio.slice(0, 5),
    ...(commem.mpcLectioBlock ? [{ title: 'LECTIO', rows: commem.mpcLectioBlock }] : []),
    ...preOratio.slice(5),
    { title: 'ORATIO', rows: commem.mpcOratioBlock },
  ]

  // mrch & mv: ferial @lead (+bio) .. PRECES, and ORATIO strips doxology from ferial collect + inserts commem.mrchTail / mvTail
  const spliceCommemOratio = (
    parts: EvaluatedPart[],
    tail: readonly RowId[],
    stripCollect: (id: RowId) => RowId,
  ): EvaluatedPart[] => {
    const out = prependBio(parts)
    const orIdx = out.findIndex(p => !p.choice && p.title?.startsWith('ORATIO'))
    if (orIdx >= 0 && out[orIdx].rows) {
      const r = out[orIdx].rows!
      const strippedFirst = r.length >= 4 ? [r[0], stripCollect(r[1]), ...r.slice(2, r.length - 2)] : r.slice(0, r.length - 2)
      out[orIdx] = {
        title: out[orIdx].title,
        rows: [...strippedFirst, ...tail, ...r.slice(r.length - 2)],
      }
    }
    return out
  }

  return {
    mi,
    mpcParts,
    mrchParts: (stripCollect: (id: RowId) => RowId) => spliceCommemOratio(fMrch, commem.mrchTail, stripCollect),
    mpredParts: fMpred,
    mnaParts: fMna,
    mpoParts: fMpo,
    mvParts: (stripCollect: (id: RowId) => RowId) => spliceCommemOratio(fMv, commem.mvTail, stripCollect),
  }
}

// Each row is self-contained html: a row cut out of a wrapper (a reading and its responsory, an
// invitatory psalm's stanzas and the antiphon repeated between them) carries its own copy of the
// wrapper. Joining rows back into a block, such a wrapper is opened again only where the book's block
// had one: never twice for a reading; for a psalm, not before a repeated antiphon or a stanza that
// continues the psalm (no psalm-name of its own). The rows themselves are unchanged (the Chinese
// view renders rows).
const CONTINUES = /<\/div>\s*$/
const READING_OPEN = /^\s*<div class="reading">/
const PSALM_OPEN = /^\s*<div class="psalm">/

export function joinRowsHtml(htmls: readonly string[]): string {
  let out = htmls[0] ?? ''
  for (let i = 1; i < htmls.length; i++) {
    const next = htmls[i]
    const prevReading = /<div class="reading">/.test(htmls[i - 1]) && CONTINUES.test(out)
    const prevPsalm = /<div class="psalm">/.test(htmls[i - 1]) && CONTINUES.test(out)
    if (prevReading && READING_OPEN.test(next))
      out = out.replace(CONTINUES, '') + next.replace(READING_OPEN, '')
    else if (prevPsalm && PSALM_OPEN.test(next) && !next.includes('class="psalm-name"'))
      out = out.replace(CONTINUES, '') + next.replace(PSALM_OPEN, '')
    else
      out += `\n${next}`
  }
  return out
}

class BlockRegistrar {
  blocks: Record<string, string> = {}
  blockRows: Record<string, RowId[]> = {}
  private data: LhCorpusData

  constructor(data: LhCorpusData) {
    this.data = data
  }

  register(rows: readonly RowId[]): string {
    const id = hashRowIds(rows)
    if (!(id in this.blocks)) {
      const copy = rows.slice()
      this.blockRows[id] = copy
      this.blocks[id] = joinRowsHtml(copy.map(rid => getRow(this.data, rid)[0]))
    }
    return id
  }

  toParts(evalParts: readonly EvaluatedPart[]): Part[] {
    return evalParts.map((ep) => {
      if (ep.choice) {
        return {
          ...(ep.title ? { title: ep.title } : {}),
          choice: ep.choice.name,
          default: ep.choice.defaultIdx,
          options: ep.choice.options.map(opt => ({
            label: opt.label,
            block: this.register(opt.rows),
            ...(opt.src ? { src: opt.src } : {}),
          })),
        }
      }
      return {
        title: ep.title,
        block: this.register(ep.rows!),
      }
    })
  }
}

function isPaschalDoubleAlleluiaClosing(
  today: ResolvedCalendarDay,
  tomorrow: ResolvedCalendarDay,
  hour: 'mrch' | 'mv',
  use1V: boolean,
): boolean {
  const diff = diffFromEaster(today)
  // Octave of Easter (Easter Sunday .. 2nd Sunday of Easter): both Lauds and Vespers
  if (diff >= 0 && diff <= 7) return true
  // Pentecost First Vespers (Saturday Easter+48 evening) and Second Vespers (Pentecost Easter+49 evening)
  if (hour === 'mv') {
    if (diff === 49 && !use1V) return true
    if (diff === 48 && use1V && tomorrow.celebrations[tomorrow.defaultCelebration].key === 'movable:pentecost') {
      return true
    }
  }
  return false
}

const FEASTS_WITH_SUNDAY_COMPLINE = new Set([
  'fixed:02-02:0',
  'fixed:08-06:0',
  'fixed:09-14:0',
  'fixed:12-26:0',
  'fixed:12-27:0',
  'fixed:12-28:0',
  'movable:holy-family',
  'movable:baptism',
])

function resolveDefaultCompline(
  data: LhCorpusData,
  today: ResolvedCalendarDay,
  ownMk: HourRecipe | undefined,
  feriaMk: HourRecipe | undefined,
  use1V: boolean,
  tomRecipe: OfficeHoursRecipe | null,
): HourRecipe {
  if (use1V && tomRecipe?.v1?.mk) {
    return tomRecipe.v1.mk
  }
  if (!use1V && ownMk) {
    return ownMk
  }
  const [, m, d] = today.date.split('-').map(Number)
  if (!use1V && m === 12 && d >= 25) {
    const xmasMk = today.weekday === 0
      ? data.core.compline.christmasOctaveSunday
      : data.core.compline.christmasOctaveWeekday
    if (xmasMk) return xmasMk
  }
  if (!use1V && feriaMk) {
    return feriaMk
  }
  const diff = diffFromEaster(today)
  let bucket = 'ord'
  if (diff >= 0 && diff <= 7) bucket = 'oct-pasc'
  else if (today.season === 'pascha') bucket = 'pasc'
  else if (today.season === 'quadragesima' || today.season === 'hebdomada-sancta') bucket = 'quad'

  const table = data.core.compline.bySeasonWeekday[bucket] ?? data.core.compline.bySeasonWeekday.ord
  return table[today.weekday]
}

export function assembleDayWithRows(data: LhCorpusData, date: string): AssembledDayWithRows {
  const today = resolveCalendarDay(date)
  const tomorrow = resolveCalendarDay(addCivilDays(date, 1))
  const use1V = hasFirstVespers(today, tomorrow)
  const diffEaster = diffFromEaster(today)

  // Runtime synthetic RowId support if a never-before-seen Lenten weekday collect needs doxology stripping
  let nextSyntheticRowId = -1
  const syntheticRows = new Map<RowId, AtomicRow>()
  const getRowAny = (id: RowId): AtomicRow => syntheticRows.get(id) ?? getRow(data, id)

  const stripCollectDoxology = (collectId: RowId): RowId => {
    const mapped = data.core.collectWithoutDoxology[collectId]
    if (mapped !== undefined) return mapped
    const [la, key] = getRowAny(collectId)
    const stripped = la.replace(DOXOLOGY_STRIP_RE, '</p>')
    if (stripped === la) return collectId
    const synId = nextSyntheticRowId--
    syntheticRows.set(synId, [stripped, key])
    return synId
  }
  class SynBlockRegistrar extends BlockRegistrar {
    override register(rows: readonly RowId[]): string {
      const id = hashRowIds(rows)
      if (!(id in this.blocks)) {
        const copy = rows.slice()
        this.blockRows[id] = copy
        this.blocks[id] = joinRowsHtml(copy.map(rid => getRowAny(rid)[0]))
      }
      return id
    }
  }
  const reg = new SynBlockRegistrar(data)
  const feriaRecipe = resolveFerialRecipe(data, today)

  // Pre-evaluate ferial hours once for 'F', 'bio', 'w1', 'w3', and 'feria:*' substitutions
  const feriaEval: Record<Exclude<HourCode, 'mi' | 'mk'>, EvaluatedPart[]> = {
    mpc: evalRecipeParts(data, feriaRecipe.mpc.parts, null),
    mrch: evalRecipeParts(data, feriaRecipe.mrch.parts, null),
    mpred: evalRecipeParts(data, feriaRecipe.mpred.parts, null),
    mna: evalRecipeParts(data, feriaRecipe.mna.parts, null),
    mpo: evalRecipeParts(data, feriaRecipe.mpo.parts, null),
    mv: evalRecipeParts(data, feriaRecipe.mv.parts, null),
  }

  // Resolve tomorrow's default celebration recipe if First Vespers applies
  let tomDefaultRecipe: OfficeHoursRecipe | null = null
  if (use1V) {
    const cTom = tomorrow.celebrations[tomorrow.defaultCelebration]
    tomDefaultRecipe = cTom.key === 'temporal'
      ? resolveFerialRecipe(data, tomorrow)
      : selectSaintVariant(data, tomorrow, cTom)
  }

  const celebrations: Celebration[] = today.celebrations.map((cel, celIdx) => {
    const isDefaultCel = celIdx === today.defaultCelebration
    const isCommem = cel.title_la.endsWith('pro commemoratione')

    let miRecipe: InvitatoryRecipe
    let mpcBase: EvaluatedPart[]
    let mpcExtras: ExtraVersionRecipe[] = []
    let mrchBase: EvaluatedPart[]
    let mrchExtras: ExtraVersionRecipe[] = []
    let mpredBase: EvaluatedPart[]
    let mpredExtras: ExtraVersionRecipe[] = []
    let mnaBase: EvaluatedPart[]
    let mnaExtras: ExtraVersionRecipe[] = []
    let mpoBase: EvaluatedPart[]
    let mpoExtras: ExtraVersionRecipe[] = []
    let mvBase: EvaluatedPart[]
    let mvExtras: ExtraVersionRecipe[] = []
    let mvOnlyPater2 = false
    let mkRecipe: HourRecipe
    let feriaMask: FeriaOptionalMask | undefined

    if (isCommem) {
      const saintEntry = data.saints[cel.key]
      if (!saintEntry?.commem) {
        throw new Error(`Missing commemoration recipe for ${cel.key} on ${date}`)
      }
      const built = buildCommemorationHours(data, feriaRecipe, saintEntry.commem)
      // Wait: check if mi on commemoration carries spacer row (handled by saintEntry.commem.bio)
      const miSpacer = saintEntry.commem.bio.filter(rid => getRowAny(rid)[0].trim() === '<div></div>')
      miRecipe = { ...built.mi, bio: miSpacer }
      mpcBase = built.mpcParts
      mpcExtras = []
      mrchBase = built.mrchParts(stripCollectDoxology)
      mrchExtras = []
      mpredBase = built.mpredParts
      mpredExtras = []
      mnaBase = built.mnaParts
      mnaExtras = []
      mpoBase = built.mpoParts
      mpoExtras = []
      mvBase = built.mvParts(stripCollectDoxology)
      mvExtras = []
      mkRecipe = resolveDefaultCompline(data, today, undefined, feriaRecipe.mk, use1V, tomDefaultRecipe)
      const commHasOwnInv = !!saintEntry.commem.invAnt
      feriaMask = {
        all: true,
        ...(commHasOwnInv ? { miAllSwapsAnt: true, invAnt: true } : {}),
      }
    }
    else {
      const recipe = cel.key === 'temporal'
        ? feriaRecipe
        : selectSaintVariant(data, today, cel)
      const fCtx = cel.key === 'temporal' ? null : feriaEval

      miRecipe = recipe.mi
      mpcBase = evalRecipeParts(data, recipe.mpc.parts, fCtx?.mpc ?? null)
      mpcExtras = recipe.mpc.extras ?? []
      mrchBase = evalRecipeParts(data, recipe.mrch.parts, fCtx?.mrch ?? null)
      mrchExtras = recipe.mrch.extras ?? []
      mpredBase = evalRecipeParts(data, recipe.mpred.parts, fCtx?.mpred ?? null)
      mpredExtras = recipe.mpred.extras ?? []
      mnaBase = evalRecipeParts(data, recipe.mna.parts, fCtx?.mna ?? null)
      mnaExtras = recipe.mna.extras ?? []
      mpoBase = evalRecipeParts(data, recipe.mpo.parts, fCtx?.mpo ?? null)
      mpoExtras = recipe.mpo.extras ?? []
      mvBase = evalRecipeParts(data, recipe.mv.parts, fCtx?.mv ?? null)
      mvExtras = recipe.mv.extras ?? []
      mvOnlyPater2 = !!recipe.mv.onlyPater2
      mkRecipe = resolveDefaultCompline(data, today, recipe.mk, feriaRecipe.mk, use1V, tomDefaultRecipe)
      feriaMask = recipe.feriaMask
    }

    // Override mv with tomorrow's First Vespers when hasFirstVespers(today, tomorrow) is true
    if (use1V && tomDefaultRecipe?.v1) {
      const tomFeria = resolveFerialRecipe(data, tomorrow)
      const tomFeriaMv = evalRecipeParts(data, tomFeria.mv.parts, null)
      mvBase = evalRecipeParts(data, tomDefaultRecipe.v1.mv.parts, tomFeriaMv)
      mvExtras = tomDefaultRecipe.v1.mv.extras ?? []
      mvOnlyPater2 = !!tomDefaultRecipe.v1.mv.onlyPater2

      // Advent Dec 17-23 Saturday evening -> O-Antiphon; Dec 16 Saturday evening -> Advent 3 Year A/B/C 1V Magnificat antiphon!
      const cTom = tomorrow.celebrations[tomorrow.defaultCelebration]
      const todayMmdd = date.slice(5)
      if (cTom.key === 'temporal' && tomorrow.season === 'adventus' && tomorrow.weekday === 0) {
        const oAnt = data.core.oAntiphons[todayMmdd]
          ?? data.core.advSunday1vMagAnts[`w${tomorrow.seasonWeek}:${tomorrow.massYear}`]
        if (oAnt !== undefined) {
          mvBase = mvBase.map(p => (
            !p.choice && p.title === 'CANTICUM EVANGELICUM'
              ? {
                  title: 'CANTICUM EVANGELICUM',
                  rows: [data.core.titles['CANTICUM EVANGELICUM'], oAnt[0], data.core.magnificatRow, oAnt[1]],
                }
              : p
          ))
        }
      }
    }

    // Helper keeping saint's @lead bio prefix when building feria:all on memorials
    const buildFeriaAllParts = (
      base: EvaluatedPart[],
      feria: EvaluatedPart[],
      optTitles: readonly string[],
    ): EvaluatedPart[] => {
      if (isCommem) return base
      return replacePartByTitle(base, feria, optTitles)
    }

    // 1. Assemble mi
    const miVersions: HourVersion[] = []
    miVersions.push({
      label: '默认',
      tag: 'default',
      parts: [{ title: null, block: reg.register(buildInvitatoryRows(data, miRecipe.bio, miRecipe.ant, 0, miRecipe.hdr)) }],
    })
    if (feriaMask?.all) {
      const fAnt = feriaMask.miAllSwapsAnt ? feriaRecipe.mi.ant : miRecipe.ant
      miVersions.push({
        label: '纪念日：全部可选部分取自平日，不取通用部分',
        tag: 'feria:all',
        parts: [{ title: null, block: reg.register(buildInvitatoryRows(data, miRecipe.bio, fAnt, 0, miRecipe.hdr)) }],
      })
    }
    if (miRecipe.altAnt !== undefined) {
      miVersions.push({
        label: '序经的另一条对经（2）',
        tag: 'alt:inv-ant',
        parts: [{ title: null, block: reg.register(buildInvitatoryRows(data, miRecipe.bio, miRecipe.altAnt, 0, miRecipe.hdr)) }],
      })
    }
    for (let pIdx = 1; pIdx < data.core.invPsalms.length; pIdx++) {
      miVersions.push({
        label: data.core.invPsalms[pIdx].label!,
        tag: 'alt:inv-psalm',
        parts: [{
          title: null,
          block: reg.register(buildInvitatoryRows(data, miRecipe.bio, miRecipe.altPsalmsAnt ?? miRecipe.ant, pIdx, miRecipe.hdr)),
        }],
      })
    }
    if (feriaMask?.invAnt) {
      miVersions.push({
        label: '纪念日：序经对经取自平日',
        tag: 'feria:inv-ant',
        parts: [{ title: null, block: reg.register(buildInvitatoryRows(data, miRecipe.bio, feriaRecipe.mi.ant, 0, miRecipe.hdr)) }],
      })
    }

    // 2. Assemble mpc
    const mpcVersions: HourVersion[] = []
    mpcVersions.push({ label: '默认', tag: 'default', parts: reg.toParts(mpcBase) })
    if (isDefaultCel && diffEaster === -3 && data.core.holyThuAltPsalmodia.length > 0) {
      const alt = mpcBase.map(p => (!p.choice && p.title === 'PSALMODIA' ? { title: 'PSALMODIA', rows: data.core.holyThuAltPsalmodia } : p))
      mpcVersions.push({ label: '圣咏及对经改用第三周星期五的', tag: 'alt:psalter', parts: reg.toParts(alt) })
    }
    if (feriaMask?.all) {
      const optTitles: string[] = []
      if (feriaMask.mpcHymn) optTitles.push('HYMNUS')
      if (feriaMask.mpcLectio2) optTitles.push('LECTIO ALTERA')
      mpcVersions.push({
        label: '纪念日：全部可选部分取自平日，不取通用部分',
        tag: 'feria:all',
        parts: reg.toParts(buildFeriaAllParts(mpcBase, feriaEval.mpc, optTitles)),
      })
    }
    for (const ex of mpcExtras.filter(e => extraApplies(e, today))) {
      mpcVersions.push({
        label: ex.label,
        tag: ex.tag,
        parts: reg.toParts(applyExtraPatch(data, mpcBase, ex, feriaEval.mpc)),
      })
    }
    const mpcPs95 = buildPs95CollisionParts(data, mpcBase)
    if (mpcPs95) {
      mpcVersions.push({
        label: '序经改用圣咏 94 (95)（所选圣咏已在当日日课中出现时）',
        tag: 'alt:inv-psalm',
        parts: reg.toParts(mpcPs95),
      })
    }
    if (!isCommem && feriaMask?.mpcHymn) {
      mpcVersions.push({
        label: '纪念日：赞美诗取自平日',
        tag: 'feria:hymn',
        parts: reg.toParts(replacePartByTitle(mpcBase, feriaEval.mpc, ['HYMNUS'])),
      })
    }

    // Helper for Pater & Closing versions on mrch / mv
    const pushPaterVersions = (out: HourVersion[], base: EvaluatedPart[], only2: boolean) => {
      // PRECES is plain rows, or a choice made from the declared commons (each option ends with the same Pater rows)
      const prIdx = base.findIndex(p => p.title === 'PRECES' && (p.rows || p.choice?.commons))
      if (prIdx < 0) return
      const pr = base[prIdx]
      const maxIdx = only2 ? 1 : data.core.paterIntros.length - 1
      for (let i = 1; i <= maxIdx; i++) {
        const swapPater = (rows: readonly RowId[]) => { const r = rows.slice(); r[r.length - 2] = data.core.paterIntros[i]; return r }
        const nextParts = base.slice()
        nextParts[prIdx] = pr.choice
          ? { title: 'PRECES', choice: { ...pr.choice, options: pr.choice.options.map(o => ({ ...o, rows: swapPater(o.rows) })) } }
          : { title: 'PRECES', rows: swapPater(pr.rows!) }
        out.push({
          label: `天主经的另一种引言（${i + 1}）`,
          tag: 'alt:pater',
          parts: reg.toParts(nextParts),
        })
      }
    }

    const pushClosingVersion = (out: HourVersion[], base: EvaluatedPart[], paschalDouble: boolean) => {
      // the ORATIO part, fixed or a titled choice (each option ends with the same closing rows)
      const orIdx = base.findIndex(p => p.title?.startsWith('ORATIO') && (p.choice || p.rows))
      if (orIdx < 0) return
      const tail = paschalDouble ? data.core.priestClosingPaschal : data.core.priestClosingOrdinary
      const swap = (rows: readonly RowId[]) => [...rows.slice(0, rows.length - 2), ...tail]
      const orPart = base[orIdx]
      const nextParts = base.slice()
      nextParts[orIdx] = orPart.choice
        ? { title: orPart.title, choice: { ...orPart.choice, options: orPart.choice.options.map(o => ({ ...o, rows: swap(o.rows) })) } }
        : { title: orPart.title, rows: swap(orPart.rows!) }
      out.push({
        label: '结束式：司铎或执事主礼时',
        tag: 'alt:closing',
        parts: reg.toParts(nextParts),
      })
    }

    // 3. Assemble mrch
    const mrchVersions: HourVersion[] = []
    mrchVersions.push({ label: '默认', tag: 'default', parts: reg.toParts(mrchBase) })
    if (isDefaultCel && diffEaster === -46 && data.core.ashWedAltPsalmodia.length > 0) {
      const alt = mrchBase.map(p => (!p.choice && p.title === 'PSALMODIA' ? { title: 'PSALMODIA', rows: data.core.ashWedAltPsalmodia } : p))
      mrchVersions.push({ label: '圣咏及对经改用第三周星期五的', tag: 'alt:psalter', parts: reg.toParts(alt) })
    }
    if (feriaMask?.all) {
      const optTitles: string[] = []
      if (feriaMask.mrchHymn) optTitles.push('HYMNUS')
      if (feriaMask.mrchReading) optTitles.push('LECTIO BREVIS', 'RESPONSORIUM BREVE')
      if (feriaMask.mrchGospelAnt) optTitles.push('CANTICUM EVANGELICUM')
      if (feriaMask.mrchPreces) optTitles.push('PRECES')
      mrchVersions.push({
        label: '纪念日：全部可选部分取自平日，不取通用部分',
        tag: 'feria:all',
        parts: reg.toParts(buildFeriaAllParts(mrchBase, feriaEval.mrch, optTitles)),
      })
    }
    for (const ex of mrchExtras.filter(e => e.tag === 'alt:hymn' && extraApplies(e, today))) {
      mrchVersions.push({ label: ex.label, tag: ex.tag, parts: reg.toParts(applyExtraPatch(data, mrchBase, ex, feriaEval.mrch)) })
    }
    const mrchPs95 = buildPs95CollisionParts(data, mrchBase)
    if (mrchPs95) {
      mrchVersions.push({
        label: '序经改用圣咏 94 (95)（所选圣咏已在当日日课中出现时）',
        tag: 'alt:inv-psalm',
        parts: reg.toParts(mrchPs95),
      })
    }
    for (const ex of mrchExtras.filter(e => e.tag !== 'alt:hymn' && extraApplies(e, today))) {
      mrchVersions.push({ label: ex.label, tag: ex.tag, parts: reg.toParts(applyExtraPatch(data, mrchBase, ex, feriaEval.mrch)) })
    }
    pushPaterVersions(mrchVersions, mrchBase, false)
    pushClosingVersion(mrchVersions, mrchBase, isPaschalDoubleAlleluiaClosing(today, tomorrow, 'mrch', use1V))
    if (!isCommem && feriaMask) {
      if (feriaMask.mrchHymn) {
        mrchVersions.push({ label: '纪念日：赞美诗取自平日', tag: 'feria:hymn', parts: reg.toParts(replacePartByTitle(mrchBase, feriaEval.mrch, ['HYMNUS'])) })
      }
      if (feriaMask.mrchReading) {
        mrchVersions.push({ label: '纪念日：短读经和答唱咏取自平日', tag: 'feria:reading', parts: reg.toParts(replacePartByTitle(mrchBase, feriaEval.mrch, ['LECTIO BREVIS', 'RESPONSORIUM BREVE'])) })
      }
      if (feriaMask.mrchGospelAnt) {
        mrchVersions.push({ label: '纪念日：福音颂对经取自平日', tag: 'feria:gospel-ant', parts: reg.toParts(replacePartByTitle(mrchBase, feriaEval.mrch, ['CANTICUM EVANGELICUM'])) })
      }
      if (feriaMask.mrchPreces) {
        mrchVersions.push({ label: '纪念日：祷文取自平日', tag: 'feria:preces', parts: reg.toParts(replacePartByTitle(mrchBase, feriaEval.mrch, ['PRECES'])) })
      }
    }

    // 4-6. Assemble mpred, mna, mpo
    const assembleDaytimeHour = (
      base: EvaluatedPart[],
      extras: readonly ExtraVersionRecipe[],
      fParts: EvaluatedPart[],
    ): HourVersion[] => {
      const vs: HourVersion[] = [{ label: '默认', tag: 'default', parts: reg.toParts(base) }]
      for (const ex of extras.filter(e => extraApplies(e, today))) {
        vs.push({ label: ex.label, tag: ex.tag, parts: reg.toParts(applyExtraPatch(data, base, ex, fParts)) })
      }
      return vs
    }
    const mpredVersions = assembleDaytimeHour(mpredBase, mpredExtras, feriaEval.mpred)
    const mnaVersions = assembleDaytimeHour(mnaBase, mnaExtras, feriaEval.mna)
    const mpoVersions = assembleDaytimeHour(mpoBase, mpoExtras, feriaEval.mpo)

    // 7. Assemble mv
    const mvVersions: HourVersion[] = []
    mvVersions.push({ label: '默认', tag: 'default', parts: reg.toParts(mvBase) })
    if (!use1V && feriaMask?.all) {
      const optTitles: string[] = []
      if (feriaMask.mvHymn) optTitles.push('HYMNUS')
      if (feriaMask.mvReading) optTitles.push('LECTIO BREVIS', 'RESPONSORIUM BREVE')
      if (feriaMask.mvGospelAnt) optTitles.push('CANTICUM EVANGELICUM')
      if (feriaMask.mvPreces) optTitles.push('PRECES')
      mvVersions.push({
        label: '纪念日：全部可选部分取自平日，不取通用部分',
        tag: 'feria:all',
        parts: reg.toParts(buildFeriaAllParts(mvBase, feriaEval.mv, optTitles)),
      })
    }
    const mvFeriaCtx = use1V ? null : feriaEval.mv
    for (const ex of mvExtras.filter(e => e.tag === 'alt:hymn' && extraApplies(e, today))) {
      mvVersions.push({ label: ex.label, tag: ex.tag, parts: reg.toParts(applyExtraPatch(data, mvBase, ex, mvFeriaCtx)) })
    }
    const mvPs95 = buildPs95CollisionParts(data, mvBase)
    if (mvPs95) {
      mvVersions.push({
        label: '序经改用圣咏 94 (95)（所选圣咏已在当日日课中出现时）',
        tag: 'alt:inv-psalm',
        parts: reg.toParts(mvPs95),
      })
    }
    for (const ex of mvExtras.filter(e => e.tag !== 'alt:hymn' && extraApplies(e, today))) {
      mvVersions.push({ label: ex.label, tag: ex.tag, parts: reg.toParts(applyExtraPatch(data, mvBase, ex, mvFeriaCtx)) })
    }
    // Universal alt:litany-short on mv
    const mvPrIdx = mvBase.findIndex(p => p.title === 'PRECES' && (p.rows || p.choice?.commons))
    if (mvPrIdx >= 0) {
      const mvPr = mvBase[mvPrIdx]
      const prRows = mvPr.rows ?? mvPr.choice!.options[mvPr.choice!.defaultIdx].rows   // the short litany replaces the whole part
      // Keep @title('PRECES') at [0], replace body up to [len-2] (or keep <p></p> spacer if shortLitany expects it — let's check!)
      const hasSpacer = prRows.length >= 4 && getRow(data, prRows[prRows.length - 3])[0].replace(/\s+/g, '') === '<p></p>'
      const nextPr: RowId[] = [
        prRows[0],
        data.core.shortLitanies[today.weekday],
        ...(hasSpacer ? [prRows[prRows.length - 3]] : []),
        prRows[prRows.length - 2],
        prRows[prRows.length - 1],
      ]
      const nextParts = mvBase.slice()
      nextParts[mvPrIdx] = { title: 'PRECES', rows: nextPr }
      mvVersions.push({
        label: '改用附录中的简短祷文',
        tag: 'alt:litany-short',
        parts: reg.toParts(nextParts),
      })
    }
    pushPaterVersions(mvVersions, mvBase, mvOnlyPater2)
    pushClosingVersion(mvVersions, mvBase, isPaschalDoubleAlleluiaClosing(today, tomorrow, 'mv', use1V))
    if (!use1V && !isCommem && feriaMask) {
      if (feriaMask.mvHymn) {
        mvVersions.push({ label: '纪念日：赞美诗取自平日', tag: 'feria:hymn', parts: reg.toParts(replacePartByTitle(mvBase, feriaEval.mv, ['HYMNUS'])) })
      }
      if (feriaMask.mvReading) {
        mvVersions.push({ label: '纪念日：短读经和答唱咏取自平日', tag: 'feria:reading', parts: reg.toParts(replacePartByTitle(mvBase, feriaEval.mv, ['LECTIO BREVIS', 'RESPONSORIUM BREVE'])) })
      }
      if (feriaMask.mvGospelAnt) {
        mvVersions.push({ label: '纪念日：福音颂对经取自平日', tag: 'feria:gospel-ant', parts: reg.toParts(replacePartByTitle(mvBase, feriaEval.mv, ['CANTICUM EVANGELICUM'])) })
      }
      if (feriaMask.mvPreces) {
        mvVersions.push({ label: '纪念日：祷文取自平日', tag: 'feria:preces', parts: reg.toParts(replacePartByTitle(mvBase, feriaEval.mv, ['PRECES'])) })
      }
    }

    // 8. Assemble mk (applying seasonal Compline hymn rule in Advent/Christmas/Lent & stripping Sunday-Compline options on Feasts)
    let mkBase = evalRecipeParts(data, mkRecipe.parts, null)
    const effCal = use1V ? tomorrow : today
    if (
      effCal.season === 'adventus'
      || effCal.season === 'nativitas'
      || effCal.season === 'quadragesima'
      || effCal.season === 'hebdomada-sancta'
      || effCal.season === 'triduum'
    ) {
      let useP1 = false
      const [, em, ed] = effCal.date.split('-').map(Number)
      if (effCal.season === 'adventus') {
        useP1 = em === 12 && ed >= 17
      }
      else if (effCal.season === 'nativitas') {
        useP1 = em === 1 && ed >= 6
      }
      else {
        useP1 = effCal.psalterWeek % 2 === 0
      }
      const targetHymn = useP1 ? data.core.mkSeasonalHymns.p1 : data.core.mkSeasonalHymns.k0
      if (targetHymn.length > 0) {
        mkBase = mkBase.map(p => (!p.choice && p.title === 'HYMNUS' ? { title: 'HYMNUS', rows: targetHymn } : p))
      }
    }
    const mkVersions: HourVersion[] = [{ label: '默认', tag: 'default', parts: reg.toParts(mkBase) }]
    for (const ex of mkRecipe.extras ?? []) {
      if (!use1V && cel.rank === 'feast' && !FEASTS_WITH_SUNDAY_COMPLINE.has(cel.key) && ex.tag === 'alt:sunday-compline') {
        continue
      }
      // Saturday Dedication of the Lateran Basilica (11-09) and Christmas season Compline do not offer Ordinary Time alt:hymn
      if (ex.tag === 'alt:hymn' && (effCal.season === 'nativitas' || (!use1V && cel.key === 'fixed:11-09:0' && today.weekday === 6))) {
        continue
      }
      mkVersions.push({ label: ex.label, tag: ex.tag, parts: reg.toParts(applyExtraPatch(data, mkBase, ex, null)) })
    }

    const versionByCode: Record<HourCode, HourVersion[]> = {
      mi: miVersions,
      mpc: mpcVersions,
      mrch: mrchVersions,
      mpred: mpredVersions,
      mna: mnaVersions,
      mpo: mpoVersions,
      mv: mvVersions,
      mk: mkVersions,
    }

    const hours: HourOffice[] = LH_HOURS.map(h => ({
      code: h.code,
      name_la: h.la_office,
      name_zh: h.zh,
      versions: versionByCode[h.code],
    }))

    return {
      title_la: cel.title_la,
      rank: cel.rank,
      optional: cel.optional,
      hours,
    }
  })

  return {
    day: {
      date,
      massYear: today.massYear,
      defaultCelebration: today.defaultCelebration,
      celebrations,
      blocks: reg.blocks,
    },
    blockRows: reg.blockRows,
  }
}

export function assembleDay(data: LhCorpusData, date: string): AssembledDay {
  return assembleDayWithRows(data, date).day
}

/** Collect ORATIO block IDs from `mv` and `mrch` of tomorrow's default celebration for `eve.ts` parity. */
export function assembleEve(data: LhCorpusData, date: string): EveInfo {
  const next = addCivilDays(date, 1)
  const nextDay = assembleDay(data, next)
  const cel = nextDay.celebrations[nextDay.defaultCelebration]
  const seen = new Set<string>()
  for (const code of ['mv', 'mrch'] as const) {
    const h = cel.hours.find(x => x.code === code)
    for (const v of h?.versions ?? []) {
      for (const p of v.parts) {
        if (p.title?.startsWith('ORATIO')) {
          for (const b of 'block' in p ? [p.block] : p.options.map(o => o.block)) seen.add(b)
        }
      }
    }
  }
  return {
    date: next,
    rank: cel.rank,
    title_la: cel.title_la,
    collects: [...seen],
  }
}
