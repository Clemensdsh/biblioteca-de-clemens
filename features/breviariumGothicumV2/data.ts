// Breviarium Gothicum (Lorenzana 1775), second export (bg-site/2), written by 西班牙日课-v2/src/l8_export.py
// into public/data/breviarium-gothicum-v2/. A day has one or several options (celebrations): where the book
// states which office is kept (or only one exists) there is one; where it does not, every candidate is listed
// and the reader chooses. There are no confidence labels. Scans are the ones of the first export.

export interface Manifest {
  format: string
  from: string
  to: string
  years: number[]
  blockChunk: number
  blockChunks: number[]
  /** 有中文对照的分块（zh/NN.json，键与 blocks 相同）；纸本 ver2 存档没有 */
  zhChunks?: number[]
  version: string
}

/** 一段的中文对照（项目 D-072 / D-074）：逐句“拉丁 / 中文”，⟦⟧ = 补出的省略，** = 依本书拉丁改动思高之处 */
export interface ZhEntry {
  /** 小标题中译 */
  l?: string
  /** [[拉丁句, 中文句], …] */
  s: Array<[string, string]>
  /** 译注 */
  n?: string[]
}

export interface ScanPage {
  /** image number: pages/pNNN.webp (= PDF page + 1) */
  n: number
  /** printed folio label, e.g. "B · fol. CLXIII" */
  f: string
}

export interface Flag {
  label: string
  /** id of a section in notes.json */
  note: string
  title?: string
}

export interface Ref {
  summary: string
  targets?: Card[]
  pages?: ScanPage[]
  /** the targets are the whole page the book points to: folded */
  collapsed?: boolean
}

export interface Card {
  label: string
  marks?: Flag[]
  /** key of the text in blocks/ */
  b?: string
  inline?: string
  trail?: string
  missing?: string
  pages?: ScanPage[]
  notes?: string[]
  frame?: boolean
  refs?: Ref[]
  explain?: Array<{ kind: string, summary: string, text: string }>
}

export type Item
  = | ({ t: 'slot' } & Card)
    | { t: 'rubric', text: string }
    | { t: 'note', text: string }

export interface Section {
  kind: 'hour' | 'minor'
  title: string
  label?: string | null
  office?: string | null
  /** a Liber Horarum hour kept once in lh.json: the items are filled in by the loader */
  lh?: string
  items: Item[]
}

export interface Option {
  id: string
  role: string
  roleText: string
  title: string
  rank?: string | null
  fromDate?: string | null
  /** 书里没有这一天的日课、沿用这一台（项目 D-059）：不挂原台的等级，页面写“沿用” */
  borrowed?: boolean | null
  office?: string | null
  cells: Array<{ slug: TabSlug, sections: Section[] }>
  note?: string | null
}

export interface Day {
  date: string
  heading: string
  meta: Record<string, string>
  basis: string[]
  uncertain: Array<{ tag: string, summary: string, evidence: string }>
  flags: Flag[]
  status: 'single' | 'determined' | 'optional'
  statusText: string
  determinedBy: { rule: string, page: string, text: string } | null
  options: Option[]
}

export interface Note {
  title: string
  text: string
}

/**
 * The hours of a day as the book prints them: Sundays and feasts begin with first Vespers on the evening before
 * ('vesperae-prior') and may have second Vespers; on ferias the Vespers printed after the day's Lauds is that day's evening Vespers.
 */
export const TABS = [
  { slug: 'vesperae-prior', la: 'Ad Vesperum', zh: '申正经（前一晚）' }, // 只有纸本 ver2 存档的数据还有这一格；PL 版每个自然日只有当晚一次申正经
  { slug: 'matutinum', la: 'Ad Matutinum', zh: '夜课经' },
  { slug: 'laudes', la: 'In Laudibus', zh: '赞美经' },
  { slug: 'aurora', la: 'Aurora', zh: '黎明经' },
  { slug: 'prima', la: 'Ad Primam', zh: '晨经' },
  { slug: 'tertia', la: 'Ad Tertiam', zh: '辰时经' },
  { slug: 'sexta', la: 'Ad Sextam', zh: '午时经' },
  { slug: 'nona', la: 'Ad Nonam', zh: '申初经' },
  { slug: 'vesperae', la: 'Ad Vesperum', zh: '申正经' },
  { slug: 'completorium', la: 'Completorium', zh: '晚经' },
  { slug: 'ordo', la: 'Sine hora', zh: '无时辰标签' },
] as const

export type TabSlug = typeof TABS[number]['slug']

export function tabsOf(option: Option): Map<TabSlug, Section[]> {
  const cells = new Map(option.cells.map(cell => [cell.slug, cell.sections]))
  return new Map(TABS.filter(tab => cells.has(tab.slug)).map(tab => [tab.slug, cells.get(tab.slug)!]))
}

export function cardsOf(section: Section): Card[] {
  return section.items.flatMap(item => item.t === 'slot' ? [item] : [])
}

function blockKeys(cards: Card[]): string[] {
  return cards.flatMap(card => [
    ...(card.b ? [card.b] : []),
    ...blockKeys((card.refs || []).flatMap(ref => ref.targets || [])),
  ])
}

// 纸本 ver2（OCR 底本，存档页 /breviarium-gothicum-v2/）与 PL 版（Migne PL 86 转录，正式页 /breviarium-gothicum/）同一导出格式 bg-site/2，只是目录不同。
export const ROOT_V2 = '/data/breviarium-gothicum-v2/'
export const ROOT_PL = '/data/breviarium-gothicum-pl/'
const SCANS = '/data/breviarium-gothicum/pages/'

export function scanUrl(page: ScanPage): string {
  return `${SCANS}p${String(page.n).padStart(3, '0')}.webp`
}

export class BreviariumGothicumV2Loader {
  private cache = new Map<string, Promise<any>>()

  constructor(private fetcher: typeof fetch = (...args) => fetch(...args), private root: string = ROOT_V2) {}

  private json<T>(path: string): Promise<T> {
    if (!this.cache.has(path)) {
      const request = (path === 'manifest.json'
        ? this.fetcher(this.root + path, { cache: 'no-cache' })
        : this.manifest().then(manifest => this.fetcher(`${this.root}${path}?v=${manifest.version}`))
      ).then((response) => {
        if (!response.ok || !response.headers.get('content-type')?.includes('json'))
          throw new Error(`${path}: HTTP ${response.status}`)
        return response.json()
      })
      request.catch(() => this.cache.delete(path))
      this.cache.set(path, request)
    }
    return this.cache.get(path)!
  }

  manifest() {
    return this.json<Manifest>('manifest.json')
  }

  notes() {
    return this.json<Record<string, Note>>('notes.json')
  }

  /** The day with the text of every block any of its options uses, and the Chinese of those blocks that have it. */
  async day(date: string): Promise<{ day: Day, blocks: Record<string, string>, zh: Record<string, ZhEntry> }> {
    const [manifest, year] = await Promise.all([this.manifest(), this.json<Record<string, Day>>(`years/${date.slice(0, 4)}.json`).catch(() => ({} as Record<string, Day>))])
    const day = year[date]
    if (!day)
      throw new Error(`${date}: not in the data`)
    const sections = day.options.flatMap(option => option.cells.flatMap(cell => cell.sections))
    if (sections.some(section => section.lh)) {
      const lh = await this.json<Record<string, Item[]>>('lh.json')
      for (const section of sections) {
        if (section.lh)
          section.items = lh[section.lh] || []
      }
    }
    const cards = sections.flatMap(cardsOf)
    const keys = blockKeys(cards)
    const chunks = [...new Set(keys.map(key => Math.floor(Number.parseInt(key, 10) / manifest.blockChunk)))]
    const blocks: Record<string, string> = Object.assign({}, ...await Promise.all(
      chunks.map(n => this.json<Record<string, string>>(`blocks/${String(n).padStart(2, '0')}.json`)),
    ))
    const missing = keys.find(key => !(key in blocks))
    if (missing)
      throw new Error(`${date}: text block ${missing} missing`)
    const zhChunks = chunks.filter(n => manifest.zhChunks?.includes(n))
    const zh: Record<string, ZhEntry> = Object.assign({}, ...await Promise.all(
      zhChunks.map(n => this.json<Record<string, ZhEntry>>(`zh/${String(n).padStart(2, '0')}.json`).catch(() => ({}))),
    ))
    return { day, blocks, zh }
  }
}

export { addDays, isDate, localDate } from '../liturgiaHorarum/data'
