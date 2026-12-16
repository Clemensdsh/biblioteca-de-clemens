// 完整祷文页的数据（public/data/siddur/prayers/ 与 text/，由 scripts/siddur/build-prayers.mjs 生成）的类型与加载。
// 与每日读经一样按月分文件：prayers/YYYY/MM.json，月文件内以 "MM-DD" 为键；全文按祈祷分文件：text/weekday-*.json。
import { loadJson } from '../../utils/loadJson'

const ROOT = '/data/siddur/'

export type ServiceKey = 'shacharit' | 'minchah' | 'maariv'
export const SERVICE_KEYS: ServiceKey[] = ['shacharit', 'minchah', 'maariv']

export interface Segment {
  /** 已清理的 HTML（只含 b、i、small、big、br、sup） */
  en: string
  he: string
  /** 英文 / 希伯来文是礼规说明 */
  er?: 1
  hr?: 1
  /** 英文脚注：[编号, HTML] */
  fn?: Array<[string, string]>
}

export interface Leaf {
  no: number
  ref: string
  group: { en: string, he: string }
  title: { en: string, he: string }
  segs: Segment[]
}

export interface VersionInfo {
  title: string
  license: string
  source: string
  export: string
  sha256: string
}

export interface ServiceText {
  meta: { work: string, via: string, sefaria: string, service: string, he: VersionInfo, en: VersionInfo }
  order: string[]
  leaves: Record<string, Leaf>
}

export interface Placeholder { at: number | null, rule: string, zh: string }
export interface Note { zh: string, src: string }

export interface PlanLeaf {
  id: string
  /** 只显示这些段（从 0 数）；没有则全部显示 */
  segs?: number[]
  omit?: { n: number, why: string }
  ph?: Placeholder
  /** 通常需十人会众：整叶或这些段 */
  minyan?: true | number[]
  notes?: Note[]
  /** 托拉诵读处：链接到每日读经页 */
  reading?: true
}

export interface PlanSkip { skip: string[], why: string }
export type PlanItem = PlanLeaf | PlanSkip

export interface Plan {
  items: PlanItem[]
  notes?: Note[]
}

export type DayService =
  | { unsupported: string }
  | { plan: string, hebrewDate: { en: string, he: string }, torah?: true }

export interface PrayerMonth {
  calendar: string
  days: Record<string, Record<ServiceKey, DayService>>
  plans: Record<string, Plan>
}

export interface PrayerManifest {
  from: string
  to: string
  generated: string
  calendar: string
  phase: string
  texts: Record<ServiceKey, string>
  versions: { he: VersionInfo, en: VersionInfo }
  months: string[]
}

const cache = new Map<string, Promise<unknown>>()
function cached<T>(file: string): Promise<T> {
  if (!cache.has(file)) {
    const request = loadJson<T>(ROOT + file)
    request.catch(() => cache.delete(file)) // 失败不缓存，下次可重试
    cache.set(file, request)
  }
  return cache.get(file) as Promise<T>
}

export const loadPrayerManifest = () => cached<PrayerManifest>('prayers/manifest.json')

export const loadServiceText = async (service: ServiceKey) =>
  cached<ServiceText>((await loadPrayerManifest()).texts[service])

/** "2026-12-17" → 该日三次祈祷（不在数据范围内时 day 为 undefined） */
export async function loadPrayerDay(isoDate: string) {
  const [year, month, day] = isoDate.split('-')
  const manifest = await loadPrayerManifest()
  if (!manifest.months.includes(`${year}/${month}`))
    return { manifest, month: undefined, day: undefined }
  const file = await cached<PrayerMonth>(`prayers/${year}/${month}.json`)
  return { manifest, month: file, day: file.days[`${month}-${day}`] }
}

export const isSkip = (item: PlanItem): item is PlanSkip => 'skip' in item

export type Block =
  | { kind: 'seg', index: number, seg: Segment }
  | { kind: 'ph', ph: Placeholder }
  | { kind: 'minyan', blocks: Block[] }

/**
 * 一个叶节点在页面上依次显示的内容：段落、占位行（放在原来第 at 段的位置），
 * 以及“通常需十人会众”的连续段落合成一组（默认收起）。两种文字都空的段不显示。
 */
export function leafBlocks(leaf: Leaf, item: PlanLeaf): Block[] {
  const shown = new Set(item.segs ?? leaf.segs.map((_, i) => i))
  const minyan = item.minyan === true ? null : new Set(item.minyan ?? [])
  const out: Block[] = []
  leaf.segs.forEach((seg, index) => {
    if (item.ph && item.ph.at === index)
      out.push({ kind: 'ph', ph: item.ph })
    if (!shown.has(index) || (!seg.en && !seg.he))
      return
    const block: Block = { kind: 'seg', index, seg }
    if (minyan?.has(index)) {
      const last = out[out.length - 1]
      if (last?.kind === 'minyan')
        last.blocks.push(block)
      else
        out.push({ kind: 'minyan', blocks: [block] })
    }
    else {
      out.push(block)
    }
  })
  if (item.ph && (item.ph.at === null || item.ph.at >= leaf.segs.length))
    out.push({ kind: 'ph', ph: item.ph })
  return out
}

/** 整叶只有占位行（at 为 null）时不显示任何段落 */
export function leafBody(leaf: Leaf, item: PlanLeaf): Block[] {
  if (item.ph && item.ph.at === null)
    return [{ kind: 'ph', ph: item.ph }]
  return leafBlocks(leaf, item)
}

/** 叶节点完全没有文字（D22：显示“此版本没有这一段”） */
export const leafEmpty = (leaf: Leaf) => !leaf.segs.some(s => s.en || s.he)

const plainLength = (html: string) => html.replace(/<[^>]+>/g, '').trim().length
/** 较长的礼规说明默认收起 */
export const LONG_RUBRIC = 280
export const isLongRubric = (seg: Segment) =>
  (!seg.en || !!seg.er) && (!seg.he || !!seg.hr) && Math.max(plainLength(seg.en), plainLength(seg.he)) > LONG_RUBRIC
