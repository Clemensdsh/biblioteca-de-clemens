// Synced from lh-engine/src/schema.ts via tools/bundle/sync-to-site.ts.
// Shared TypeScript schema for lh-engine:
// 1. Frontend-compatible Day / Celebration / Hour / Part / Eve / ZhBlocks types (100% compatible with biblioteca-de-clemens)
// 2. Compositional Corpus & Recipe types (core tables, temporal & sanctoral recipes, shard payloads)

import type { CalendarCelebration, LiturgicalSeason, ResolvedCalendarDay } from './calendar/calendar'

export const LH_HOURS = [
  { code: 'mi', slug: 'invitatorium', la: 'Invitatorium', la_office: 'Invitatorium', zh: '序经' },
  { code: 'mpc', slug: 'officium-lectionis', la: 'Officium lectionis', la_office: 'Officium lectionis', zh: '诵读日课' },
  { code: 'mrch', slug: 'laudes', la: 'Laudes', la_office: 'Laudes matutinæ', zh: '晨祷' },
  { code: 'mpred', slug: 'tertia', la: 'Tertia', la_office: 'Tertia', zh: '午前祷' },
  { code: 'mna', slug: 'sexta', la: 'Sexta', la_office: 'Sexta', zh: '午时祷' },
  { code: 'mpo', slug: 'nona', la: 'Nona', la_office: 'Nona', zh: '午后祷' },
  { code: 'mv', slug: 'vesperae', la: 'Vesperae', la_office: 'Vesperæ', zh: '晚祷' },
  { code: 'mk', slug: 'completorium', la: 'Completorium', la_office: 'Completorium', zh: '夜祷' },
] as const

export type HourCode = typeof LH_HOURS[number]['code']
export type HourSlug = typeof LH_HOURS[number]['slug']

export type AtomicRow = [la: string, key: string | null]
export type RowId = number

export type Part =
  | { title: string | null, block: string }
  /** title: the section a choice stands for (ORATIO, LECTIO ALTERA …), when it replaces a titled part; absent for the Compline choices */
  /** src (option): the common an option comes from (commons.json id); the page carries a pick of it on to the choices below */
  | { choice: string, default: number, options: Array<{ label: string, block: string, src?: string }>, title?: string | null }

export interface HourVersion {
  label: string
  tag: string
  parts: Part[]
}

export interface HourOffice {
  code: HourCode
  name_la: string
  name_zh: string
  versions: HourVersion[]
}

export interface Celebration {
  title_la: string
  rank: string
  optional: boolean
  hours: HourOffice[]
}

export interface AssembledDay {
  date: string
  massYear: 'A' | 'B' | 'C'
  defaultCelebration: number
  celebrations: Celebration[]
  blocks: Record<string, string>
}

export interface AssembledDayWithRows {
  day: AssembledDay
  /** Maps deterministic 16-hex blockId -> exact RowId[] sequence for zero-overhead Chinese assembly. */
  blockRows: Record<string, RowId[]>
}

export interface EveInfo {
  date: string
  rank: string
  title_la: string
  collects: string[]
}

export type ZhVersion = 'hkdlc' | 'wanyou'
export type ZhText = [kind: 't' | 's' | 'o' | 'c' | 'm', text: string, borrowedFrom?: string]
export interface ManualGroup {
  la: [number, number] | null
  zh: string
}
export type CompiledZhRow = [zh: ZhText | null, manual?: ManualGroup[], alt?: ZhText]

export interface ZhRow {
  la: string
  key: string | null
  zh: ZhText | null
  manual?: ManualGroup[]
  alt?: ZhText
}

export type ZhBlocks = Record<string, ZhRow[]>

// ---------------------------------------------------------------------------
// First Vespers Precedence Rule (verified across all 5,843 day-pairs 2021-2036)
// ---------------------------------------------------------------------------

const HIGHEST_SOLEMNITIES = new Set([
  'movable:easter',
  'movable:pentecost',
  'movable:ascension',
  'movable:trinity',
  'movable:corpus-christi',
  'movable:sacred-heart',
  'movable:christ-the-king',
  'fixed:12-25:0',
  'fixed:01-06:0',
])

export const LORD_FEAST_KEYS = new Set([
  'movable:baptism',
  'movable:holy-family',
  'fixed:02-02:0',
  'fixed:08-06:0',
  'fixed:09-14:0',
  'fixed:11-09:0',
])

function vespersPrecedenceLevel(cal: ResolvedCalendarDay, cel: CalendarCelebration): number {
  if (cel.rank === 'solemnity') return HIGHEST_SOLEMNITIES.has(cel.key) ? 2 : 3
  if (cel.rank === 'commemoration_of_all_souls') return 3
  if (cel.rank === 'sunday') {
    if (cel.key === 'fixed:11-02:0') return 3
    if (
      cal.season === 'adventus'
      || cal.season === 'quadragesima'
      || cal.season === 'pascha'
      || cal.season === 'hebdomada-sancta'
    ) {
      return 2
    }
    return 6
  }
  if (cel.rank === 'feast') return LORD_FEAST_KEYS.has(cel.key) ? 5 : 7
  return 10
}

/**
 * Returns true if the evening of `today` (`mv` and `mk`) switches to First Vespers
 * of `tomorrow`'s default celebration.
 */
export function hasFirstVespers(today: ResolvedCalendarDay, tomorrow: ResolvedCalendarDay): boolean {
  if (today.season === 'triduum') return false
  const cToday = today.celebrations[today.defaultCelebration]
  const cTom = tomorrow.celebrations[tomorrow.defaultCelebration]
  if (cTom.key === 'fixed:11-02:0') return false

  const tomEligible = cTom.rank === 'solemnity'
    || cTom.rank === 'sunday'
    || (cTom.rank === 'feast' && LORD_FEAST_KEYS.has(cTom.key) && tomorrow.weekday === 0)
  if (!tomEligible) return false

  // Saturday Feasts of the Lord before an Ordinary Time Sunday:
  // Presentation (02-02), Transfiguration (08-06), and Exaltation (09-14) yield Saturday evening
  // to Sunday's First Vespers, whereas Dedication of the Lateran Basilica (11-09) keeps 2nd Vespers.
  if (
    today.weekday === 6
    && cToday.rank === 'feast'
    && LORD_FEAST_KEYS.has(cToday.key)
    && cTom.rank === 'sunday'
    && tomorrow.season === 'per-annum'
  ) {
    return cToday.key !== 'fixed:11-09:0'
  }

  const lToday = vespersPrecedenceLevel(today, cToday)
  const lTom = vespersPrecedenceLevel(tomorrow, cTom)
  if (lTom < lToday) return true
  if (lTom === lToday && cTom.rank === 'solemnity') return true
  return false
}

// ---------------------------------------------------------------------------
// Compositional Recipe Data Model
// ---------------------------------------------------------------------------

export type InvAntTuple = [open: RowId, mid: RowId, close: RowId]
export type AntPair = [open: RowId, close: RowId]

/** Compositional expression for a block's RowId[] given today's underlying Feria hour parts. */
export type BlockExpr =
  | RowId[]
  | 'F'
  | { k: 'bio', bio: RowId[] }
  | { k: 'w1', ant: AntPair }
  | { k: 'w3', ants: [RowId, RowId, RowId, RowId, RowId, RowId], tail?: RowId[] }

export type RecipePart =
  | { t: string | null, b: BlockExpr }
  /** cm: the choice was made from the celebration's declared commons (tools/latin/expand-commons.ts); a memorial's "taken from the weekday" version still replaces it */
  | { c: string, d: number, o: Array<{ l: string, b: RowId[], s?: string }>, t?: string | null, cm?: true }

export interface ExtraVersionRecipe {
  label: string
  tag: string
  /** Optional calendar condition ('p4-thu' for Breviar Gradual-psalm collision; 'ot-w34' for Week 34 hymn; 'sat' for Saturday All Souls). */
  when?: 'p4-thu' | 'ot-w34' | 'sat'
  /** Sparse replacement of default parts by index (or full parts list when `full` is set). */
  patch?: Record<number, RecipePart>
  full?: RecipePart[]
}

export interface InvitatoryRecipe {
  bio: RowId[]
  ant: InvAntTuple
  /** Antiphon tuple without dagger `†` when `alt:inv-psalm` (Ps 100/67/24) differs from Ps 95 `ant` (Psalter Week 1/3 Sundays). */
  altPsalmsAnt?: InvAntTuple
  altAnt?: InvAntTuple
  /** Optional override for header variant index (default 0). */
  hdr?: number
}

export interface HourRecipe {
  parts: RecipePart[]
  /** Celebration-specific extra versions (excluding universal pater/closing/short-litany/feria:*). */
  extras?: ExtraVersionRecipe[]
  /** If true (Pentecost & Sacred Heart 2nd Vespers), emit only alt:pater (2) instead of (2..10). */
  onlyPater2?: boolean
}

export interface FeriaOptionalMask {
  /** Whether memorial emits `feria:all` across mi/mpc/mrch/mv. */
  all: boolean
  /** Whether `mi` `feria:all` actually swaps the invitatory antiphon to the weekday's. */
  miAllSwapsAnt?: boolean
  invAnt?: boolean
  mpcHymn?: boolean
  mpcLectio2?: boolean
  mrchHymn?: boolean
  mrchReading?: boolean
  mrchGospelAnt?: boolean
  mrchPreces?: boolean
  mvHymn?: boolean
  mvReading?: boolean
  mvGospelAnt?: boolean
  mvPreces?: boolean
}

export interface CommemorationRecipe {
  bio: RowId[]
  /** Optional proper/common Invitatory antiphon kept in `mi` even in commemoration (e.g. 02-14 Ss. Cyril & Methodius). */
  invAnt?: InvAntTuple
  /** rows of the proper `<p class="section-title">LECTIO</p>` block in `mpc` (omitted when saint has no proper hagiographical reading) */
  mpcLectioBlock?: RowId[]
  /** rows of the proper `ORATIO` block in `mpc` */
  mpcOratioBlock: RowId[]
  mpcOratioBlock: RowId[]
  /** `[saintBenAnt, brRow, ...saintCollectRows]` appended between ferial collect and closing in `mrch` */
  mrchTail: RowId[]
  /** `[saintMagAnt, brRow, ...saintCollectRows]` appended between ferial collect and closing in `mv` */
  mvTail: RowId[]
  altInvAnt?: InvAntTuple
}

export interface FirstVespersRecipe {
  mv: HourRecipe
  mk?: HourRecipe
}

export interface OfficeHoursRecipe {
  mi: InvitatoryRecipe
  mpc: HourRecipe
  mrch: HourRecipe
  mpred: HourRecipe
  mna: HourRecipe
  mpo: HourRecipe
  /** Own Second Vespers (used whenever tomorrow does NOT override with First Vespers). */
  mv: HourRecipe
  /** Own Compline (used whenever tomorrow does NOT override with First Vespers, or weekday-derived if omitted). */
  mk?: HourRecipe
  /** First Vespers & Compline used on the preceding evening when `hasFirstVespers(yesterday, today)` is true. */
  v1?: FirstVespersRecipe
  /** Memorial weekday-substitution mask (`feria:*`). */
  feriaMask?: FeriaOptionalMask
}

export interface SaintCelebrationEntry {
  /** the person(s) the celebration is about; absent for the Lord, the angels, a dedication … (data/latin/saints.json, tools/latin/set-sex.ts) */
  sex?: 'm' | 'f' | 'mixed'
  /** commons the celebration may take texts from, as declared in the book ("De Communi …, vel …"); first = the recipe's own. Informational: the options are already in the recipe (data/latin/commons.json) */
  commons?: string[]
  /** Keyed by season bucket: 'pascha' | 'quadragesima' | 'adventus' | 'nativitas' | 'sun' | 'default' */
  variants: Record<string, OfficeHoursRecipe>
  /** GILH 239 commemoration components for Lent, Dec 17-24, Dec 29-31 */
  commem?: CommemorationRecipe
}

export interface InvitatoryPsalmVariant {
  hdr: RowId[]
  stanzas: RowId[]
  gloria: RowId
}

export interface InvitatoryPsalmTemplate {
  /** null for default Ps 94(95), else version label ('序经改用 Psalmus 99 (100)', etc.) */
  label: string | null
  /** Variants indexed by InvitatoryRecipe.hdr ?? 0 */
  variants: InvitatoryPsalmVariant[]
}

export interface ComplineTemplates {
  /** Indexed by weekday 0 (Sun II) .. 6 (Sat = Sun I), for 'ord' | 'quad' | 'pasc' | 'oct-pasc' */
  bySeasonWeekday: Record<string, HourRecipe[]>
  /** Christmas Octave (Dec 25..31) Compline templates: weekday (Sun I + alt Sun II) and Sunday (Sun II + alt Sun I/II) */
  christmasOctaveWeekday?: HourRecipe
  christmasOctaveSunday?: HourRecipe
  /** Sunday I & Sunday II Compline PSALMODIA..ORATIO templates by season ('ord' | 'pasc') for alt:sunday-compline */
  sunday1: Record<string, RecipePart[]>
  sunday2: Record<string, RecipePart[]>
}

export interface CoreCorpusTables {
  invPsalms: InvitatoryPsalmTemplate[]
  /** 10 Pater noster introductions: [0] is default, [1..9] are alt:pater (2)..(10) */
  paterIntros: RowId[]
  paterRow: RowId
  /** 9-row priest dismissal tails replacing the last 2 rows of mrch/mv ORATIO */
  priestClosingOrdinary: RowId[]
  priestClosingPaschal: RowId[]
  /** 7 short evening intercessions indexed by civil weekday 0 (Sun) .. 6 (Sat) */
  shortLitanies: RowId[]
  /** Title rows for standard sections */
  titles: Record<string, RowId>
  /** Magnificat canticle row + O-Antiphons keyed by '12-17'..'12-23' for Advent Sunday 1V */
  magnificatRow: RowId
  benedictusRow: RowId
  oAntiphons: Record<string, AntPair>
  /** Late Advent Sunday Year A/B/C Benedictus antiphons ('w3:A'..'w4:C') & Dec 16 1V Magnificat antiphons ('w3:A'..'w3:C') */
  advSundayBenAnts: Record<string, AntPair>
  advSunday1vMagAnts: Record<string, AntPair>
  /** Second Sunday after Christmas (01-02..01-05) Year A/B/C Gospel antiphons */
  natSun2GospelAnts: Record<string, { v1: AntPair, ben: AntPair, v2: AntPair }>
  /** Ps 94(95) collision replacement: maps collided psalm row sequence key -> replacement ZALM95 RowId[] */
  ps95Replacements: Record<string, RowId[]>
  /** Ash Wednesday mrch & Holy Thursday mpc Psalter Week 3 Friday PSALMODIA blocks */
  ashWedAltPsalmodia: RowId[]
  holyThuAltPsalmodia: RowId[]
  /** Maps ferial collect RowId (with concluding doxology) -> stripped collect RowId for GILH 239 commemorations */
  collectWithoutDoxology: Record<RowId, RowId>
  /** Seasonal Compline HYMNUS blocks for Advent/Christmas/Lent: k0 = Te lucis (k_HYMNUS_0), p1 = Christe qui splendor (p_HYMNUS_1) */
  mkSeasonalHymns: { k0: RowId[], p1: RowId[] }
  /** Weekday Compline templates */
  compline: ComplineTemplates
}

export interface LhCorpusData {
  /** Sparse or dense table of interned [laHtml, key] rows */
  rows: Record<RowId, AtomicRow> | AtomicRow[]
  core: CoreCorpusTables
  /** Keyed by canonical temporal slot key (e.g. 'ot:w1:wd1', 'ot-sun:w9:C', 'adv-late:12-17') */
  temporal: Record<string, OfficeHoursRecipe>
  /** Keyed by CalendarCelebration.key (e.g. 'fixed:01-21:0', 'movable:sacred-heart', 'bvm-saturday') */
  saints: Record<string, SaintCelebrationEntry>
}

export type LiturgicalSeasonBucket = 'pascha' | 'quadragesima' | 'adventus' | 'nativitas' | 'default'

export function seasonBucketOf(season: LiturgicalSeason): LiturgicalSeasonBucket {
  if (season === 'pascha') return 'pascha'
  if (season === 'quadragesima' || season === 'hebdomada-sancta' || season === 'triduum') return 'quadragesima'
  if (season === 'adventus') return 'adventus'
  if (season === 'nativitas') return 'nativitas'
  return 'default'
}

// ---------------------------------------------------------------------------
// Static Bundle & Shard Payloads (lh-bundle/1)
// ---------------------------------------------------------------------------

export interface LhBundleManifest {
  format: 'lh-bundle/1'
  version: string
  from: string
  to: string
  shards: string[]
  zhVersions: ZhVersion[]
}

export interface LhCoreBundle {
  rows: Record<RowId, AtomicRow>
  core: CoreCorpusTables
  temporal: Record<string, OfficeHoursRecipe>
  saints: Record<string, SaintCelebrationEntry>
}

export interface LhShardBundle {
  id: string
  rows: Record<RowId, AtomicRow>
  temporal?: Record<string, OfficeHoursRecipe>
  saints?: Record<string, SaintCelebrationEntry>
}

export type LhZhShardBundle = Record<RowId, CompiledZhRow>

