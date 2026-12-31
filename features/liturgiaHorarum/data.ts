// The Liturgy of the Hours (new rite, Latin with two Chinese versions), assembled in the browser
// by the pure-TS engine lh-engine (features/liturgiaHorarum/engine/, 1900–2199) from static shards.

import { BrowserLhClient } from './engine/browser/client'
import type { Eve } from './eve'
import type { ManualGroup } from './manualAlign'

export const HOURS = [
  { code: 'mi', slug: 'invitatorium', la: 'Invitatorium', zh: '序经' },
  { code: 'mpc', slug: 'officium-lectionis', la: 'Officium lectionis', zh: '诵读日课' },
  { code: 'mrch', slug: 'laudes', la: 'Laudes', zh: '晨祷' },
  { code: 'mpred', slug: 'tertia', la: 'Tertia', zh: '午前祷' },
  { code: 'mna', slug: 'sexta', la: 'Sexta', zh: '午时祷' },
  { code: 'mpo', slug: 'nona', la: 'Nona', zh: '午后祷' },
  { code: 'mv', slug: 'vesperae', la: 'Vesperae', zh: '晚祷' },
  { code: 'mk', slug: 'completorium', la: 'Completorium', zh: '夜祷' },
] as const

export type HourSlug = typeof HOURS[number]['slug']

export interface Manifest {
  format: string
  from: string
  to: string
  version: string
  zh?: string[]
}

export type ZhVersion = 'hkdlc' | 'wanyou'
// kind 'm': the Chinese chosen for this row is another psalm than the Latin (zh/mismatch.json)
export type ZhText = [kind: 't' | 's' | 'o' | 'c' | 'm', text: string, borrowedFrom?: string]

export type Part
  = | { title: string | null, block: string }
    // title: the section a choice stands for (ORATIO, LECTIO ALTERA …) when it replaces a titled part (the Compline choices have none)
    // src (option): the common an option comes from; a pick of it is carried on to the choices below it on the page (LhHour)
    | { choice: string, default: number, options: Array<{ label: string, block: string, src?: string }>, title?: string | null }

export interface Celebration {
  title_la: string
  rank: string
  optional: boolean
  hours: Array<{
    code: string
    name_la: string
    name_zh: string
    /** tag: what the version is, from its label (scripts/liturgia-horarum/version-tags.mjs): default, feria:all|hymn|reading|preces|gospel-ant|inv-ant (a memorial's parts from the weekday instead of the common), alt:<kind> (unrelated alternatives) */
    versions: Array<{ label: string, tag?: string, parts: Part[] }>
  }>
}

export interface Day {
  date: string
  massYear: string
  defaultCelebration: number
  celebrations: Celebration[]
  blocks: Record<string, string>
}

/** manual: a hand-made verse pairing for this exact text (zh/align-<version>.json), if any */
/**
 * alt: where this version has its own text for the row that does not correspond to the Latin ('o' or 's')
 * and the other version has a translation of it ('t'), that translation, marked as taken from the other
 * version. The page shows it by default and offers a button for the row to show the version's own text.
 */
export type ZhRow = { la: string, key: string | null, zh: ZhText | null, manual?: ManualGroup[], alt?: ZhText }
export type ZhBlocks = Record<string, ZhRow[]>

// Versions of an hour the engine (breviar.sk) offers that the Latin typical edition does not:
//   "psalmodiam secundum tres hebdomadas Psalterii (currentem, præcedentem, succedentem)" for
//   the Daytime Prayer. GILH 81 and the Ordinarium (2014 ed., Ad Horam mediam) give only the
//   current psalmody, and the complementary psalmody for the other daytime hours.
const NON_TYPICAL_VERSIONS = /可取本周、前周或后周/

function typicalOnly(cel: Celebration): Celebration {
  return {
    ...cel,
    hours: cel.hours.map(hour => ({ ...hour, versions: hour.versions.filter(v => !NON_TYPICAL_VERSIONS.test(v.label)) })),
  }
}

export function blockIds(cel: Celebration): string[] {
  return cel.hours.flatMap(hour => hour.versions.flatMap(version => version.parts.flatMap(part =>
    'block' in part ? [part.block] : part.options.map(option => option.block))))
}

// The engine's static shards (lh-engine, synced by its tools/bundle/sync-to-site.ts). The page
// assembles every day 1900–2199 in the browser from them; see features/liturgiaHorarum/engine/.
const ROOT = '/data/liturgia-horarum-bundles/'

export class LiturgiaHorarumLoader {
  private client: BrowserLhClient

  constructor(fetcher: typeof fetch = (...args) => fetch(...args), baseUrl = ROOT) {
    this.client = new BrowserLhClient({ baseUrl, fetcher })
  }

  async manifest(): Promise<Manifest> {
    const m = await this.client.manifest()
    return { format: m.format, from: m.from, to: m.to, version: m.version, zh: m.zhVersions }
  }

  /** The whole day: every celebration that may be kept, with all its text. */
  async day(date: string): Promise<Day> {
    const day = await this.client.loadDay(date)
    return { ...day, celebrations: day.celebrations.map(typicalOnly) }
  }

  /**
   * The celebration kept the day after `date` (its default), for the title over the Evening and
   * Night Prayer that are the next day's First Vespers (see eve.ts). Null outside the range.
   */
  eve(date: string): Promise<Eve | null> {
    return this.client.loadEve(date)
  }

  /**
   * Chinese for every block of the day, row by row. The shards carry each row already compiled:
   * corrections, manual psalm pairings, saints' notes, the scanned-book and 万有真原-page texts,
   * and (alt) the other version's translation where this version's own text does not correspond.
   */
  chinese(date: string, version: ZhVersion): Promise<ZhBlocks> {
    return this.client.loadChinese(date, version)
  }
}

// The biographical note on a saint (one or two <div class="small"> paragraphs, then an empty
// <div></div>) heads the first block of each hour the engine assembles for the celebration.
// The book prints it once, at the head of the celebration; the page shows it only in the
// first hour that has it — the Office of Readings on an ordinary memorial, or First Vespers
// on the eve of a feast whose office begins there.
const BIO = /^\s*(?:<div class="small">[\s\S]*?<\/div>\s*(?:<div><\/div>\s*)?)+/

export function hasBio(html: string | undefined): boolean {
  return !!html && BIO.test(html)
}

export function withoutBio(html: string): string {
  return html.replace(BIO, '')
}

/** The key of a Latin note in zh/bios.json: its letters, lower case, the first 80 (as build-bios.mjs). */
export function bioKey(latin: string): string {
  return latin.replace(/<[^>]+>/g, '').normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase().slice(0, 80)
}

/** A Chinese-row whose Latin is (part of) the note: the note itself or the empty div after it. */
export function isBioRow(la: string): boolean {
  return /^\s*<div class="small">/.test(la) || /^\s*<div><\/div>\s*$/.test(la)
}

function firstBlock(version: { parts: Part[] }): string | undefined {
  const part = version.parts[0]
  if (!part)
    return undefined
  return 'block' in part ? part.block : part.options[part.default].block
}

/**
 * Codes of the hours where a note is to be shown: each distinct note in the first hour (in the
 * order of HOURS) that carries it. A Saturday memorial keeps its own note at the Office of
 * Readings and still shows the next day's feast note at First Vespers.
 */
export function bioHourCodes(cel: Celebration, blocks: Record<string, string>): Set<string> {
  const seen = new Set<string>()
  const show = new Set<string>()
  for (const { code } of HOURS) {
    const hour = cel.hours.find(h => h.code === code)
    for (const v of hour?.versions ?? []) {
      const note = BIO.exec(blocks[firstBlock(v) ?? ''] ?? '')?.[0].replace(/\s+/g, ' ').trim()
      if (note && !seen.has(note)) {
        seen.add(note)
        show.add(code)
      }
    }
  }
  return show
}

// Posture of those taking part, General Instruction 263-265: standing for the
// opening, the hymn, the Gospel canticle, the intercessions, the Lord's Prayer and
// the concluding prayer; sitting for the readings except the Gospel; sitting or
// standing for the psalms, as is customary. The Invitatory opens the whole Office.
// Sections the Instruction does not name keep the posture before them.
export const POSTURES = {
  stand: 'Stantes · 立',
  sit: 'Sedentes · 坐',
  either: 'Sedentes vel stantes · 坐或立',
} as const

function postureOf(code: string, part: Part): keyof typeof POSTURES | undefined {
  const title = part.title
  if (!('block' in part) && !title)
    return undefined
  if (title === null || code === 'mi' || /^(HYMNUS|CANTICUM EVANGELICUM|PRECES|ORATIO|EVANGELIUM)/.test(title))
    return 'stand'
  if (title === 'PSALMODIA')
    return 'either'
  if (/^(LECTIO|EPISTOLA)/.test(title))
    return 'sit'
  return undefined
}

/** The posture to show before each part: only where it changes. */
export function postureMarks(code: string, parts: Part[]): Array<string | undefined> {
  let last: string | undefined
  return parts.map((part) => {
    const posture = postureOf(code, part)
    if (!posture || posture === last)
      return undefined
    last = posture
    return POSTURES[posture]
  })
}

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function addDays(value: string, amount: number): string {
  const [year, month, day] = value.split('-').map(Number)
  const result = new Date(year, month - 1, day, 12)
  result.setDate(result.getDate() + amount)
  return localDate(result)
}

export function isDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return !!match && localDate(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)) === value
}
