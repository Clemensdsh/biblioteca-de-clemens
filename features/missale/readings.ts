// 每日读经（读经一/二、答唱咏、福音前欢呼、福音）的读取与选取骨架。
// 数据尚未生成：计划由脚本（HANDOFF §6 第 4 步）写到 public/data/missale/proper/readings/。拉丁取 1977 年《Missale Romanum cum lectionibus》，
// 中文为台湾主教团与万有真原两家并列；读经正文按“出处键”存一份，多日共用；每日只存各节的出处键。
//
// 文件布局（约定）：
//   readings/days/<年>.json   日期 → DayReadings（每家中文各列当日各台弥撒的出处键；中文把移日、地区礼仪都已反映在各自的列表里）
//   readings/index.json       出处键 → 文件组（如书卷缩写）
//   readings/<组>.json        出处键 → ReadingEntry
import type { ZhLine } from './proper'

/** 复活前夕守夜礼的专用位置：七篇旧约读经各配一首答唱咏，书信，以及最后的咏 117（阿肋路亚）。日程由 build-passion.mjs 重排 */
export const VIGIL_SLOTS = [
  'vp-lectio-1', 'vp-psalmus-1', 'vp-lectio-2', 'vp-psalmus-2', 'vp-lectio-3', 'vp-psalmus-3', 'vp-lectio-4', 'vp-psalmus-4',
  'vp-lectio-5', 'vp-psalmus-5', 'vp-lectio-6', 'vp-psalmus-6', 'vp-lectio-7', 'vp-psalmus-7', 'vp-epistola', 'vp-alleluia',
] as const
export const READING_SLOTS = ['lectio-1', 'psalmus', 'lectio-2', 'alleluia', 'evangelium', ...VIGIL_SLOTS] as const
export type ReadingSlot = typeof READING_SLOTS[number]
export type ReadingKind = 'reading' | 'psalm' | 'alleluia' | 'gospel'

/** slot id（ordo-missae.txt）→ 读经条目种类 */
export const SLOT_KIND: Record<ReadingSlot, ReadingKind> = {
  ...Object.fromEntries(VIGIL_SLOTS.map(id => [id, /psalmus|alleluia/.test(id) ? (id === 'vp-alleluia' ? 'psalm' : 'psalm') : 'reading'])) as Record<typeof VIGIL_SLOTS[number], ReadingKind>,
  'lectio-1': 'reading',
  'psalmus': 'psalm',
  'lectio-2': 'reading',
  'alleluia': 'alleluia',
  'evangelium': 'gospel',
}

export type ZhVersion = 'taiwan' | 'wanyou'

export interface ReadingLatin {
  /** 标题行，如“Léctio libri Isaíæ prophétæ” */
  head: string
  ref?: string
  /** 内容提要（斜体短句） */
  incipit?: string
  /** 受难史各式（长式/短式）；此时没有 paras */
  forms?: PassionForm[]
  paras?: string[]
  /** 答唱咏：叠句（℟.）与诗节；rref 为叠句出处 */
  rref?: string
  refrain?: string | null
  stanzas?: Array<{ v?: number, lines: string[] }>
  /** 福音前欢呼：refrain（Allelúia.）与 verse（经文各行）；四旬期等只有经文的按 lines */
  verse?: string[]
  lines?: string[]
  /** 错字纠正记录 [OCR 原词, 纠正后]（rml-spell.mjs），原文可恢复 */
  fixes?: Array<[string, string]>
  /** 拉丁与中文出处的吻合程度：strict 全同 / loose 仅章首节 / approx 圣咏节号略异 / psalm-only 仅咏号 / nums 仅数字（欢呼） */
  match?: 'strict' | 'loose' | 'range' | 'manual' | 'vulg' | 'nova' | 'approx' | 'psalm-only' | 'nums'
  /** 拉丁文来源：缺省＝1977 年读经集（OCR）；'nova-vulgata'＝1977 年版缺这一篇，直接取自新拉丁通行本（梵蒂冈官网），url 为出处页面 */
  source?: 'nova-vulgata'
  /** 读经跨页，后半在另一个 OCR 块里没找到：只留前半（已截去混入的别页文字），页面注明待补 */
  truncated?: boolean
  url?: string
  /** 同一出处在 OCR 里出现的块数（取可疑符号最少者） */
  dup?: number
  /** 经人工复核前的 OCR 可疑词数；页面对非 0 的段落标注“底本为 OCR，待核” */
  suspect?: number
  /** 出处不是 OCR 直接读到、而是从标题/正文首句推回的 */
  refFrom?: 'head' | 'body'
}

/** 受难史的角色：'+' 基督、'C' 叙述、'S' 个人（司祭长、比拉多、伯多禄等）、'P' 群众；短式等没有角色标记的行不带 r */
export type PassionRole = '+' | 'C' | 'S' | 'P'
export interface PassionLine {
  r?: PassionRole
  t: string
  /** 仪式说明（如“跪下默思片刻”），页面用红色斜体 */
  rubric?: boolean
}
/** 受难史的一“式”：长式 / 短式（圣周五的若望受难史只有 long，标签为“全文”） */
export interface PassionForm {
  id: 'long' | 'short'
  label: string
  ref?: string
  title?: string
  /** 拉丁（1977 年版）以 paras 存，中文以 lines 存 */
  paras?: PassionLine[]
  lines?: PassionLine[]
}

export interface ReadingZh {
  /** 受难史：各式（见 PassionForm）与角色说明；此时 lines 为空 */
  forms?: PassionForm[]
  cast?: PassionLine[]
  ref?: string
  /** 拉丁无对应时的说明、或“恭读圣玛窦福音 18:21-35”这类引导句 */
  intro?: string
  /** 原文末尾附的礼仪提示（不属经文正文），显示在经文之后 */
  outro?: string
  lines: ZhLine[]
  /** 长短式信息（见 parseLongShort） */
  ls?: LongShort
}

export interface ReadingEntry {
  /** 受难史条目（键 Pass|Mt / Pass|Mc / Pass|Lc / Pass|Io）：la.forms / zh[*].forms 里各有长式、短式 */
  passion?: true
  la?: ReadingLatin
  zh: Partial<Record<ZhVersion, ReadingZh>>
}

export interface DaySlot {
  slot: ReadingSlot
  /** 出处键，用于在 readings/<组>.json 里取 ReadingEntry */
  key: string
  /** 同一位置的备选（如“或”后的另一读经） */
  alt?: string[]
  /** 本日对这一篇的说明（如圣枝主日的“游行福音”） */
  note?: string
}
export interface MassReadings {
  /** 弥撒名称（中文，如“早晨”“前夕”）；单台为空 */
  n?: string
  s: DaySlot[]
}
export type DayReadings = Partial<Record<ZhVersion, MassReadings[]>>

/** 长短式：中文福音首行形如“长式（短式：玛1:18-25)”“長式（短式：35-40 念【 】內經文）”“长式”；正文里用【】括出短式可略去的部分，或用“（短式由此开始/到此为止）”分隔 */
export interface LongShort {
  /** 当前条目是长式 */
  form: 'long'
  /** 短式另有独立出处（如“玛1:18-25”“廿一1-14”“35-40”） */
  shortRef?: string
  /** 短式＝只念全文中【】之外 / 之内的部分（短式说明里写“念【】里的内容”） */
  bracket?: 'inside'
  /** 原文说明 */
  note: string
}

export function parseLongShort(line: string): LongShort | undefined {
  const t = line.trim()
  const m = /^[长長]式(?:[（(]\s*短式\s*[:：]?\s*(.*?)\s*[）)])?\s*$/.exec(t)
  if (!m)
    return undefined
  const note = m[1] ?? ''
  const out: LongShort = { form: 'long', note: t }
  if (/念\s*【/.test(note))
    out.bracket = 'inside'
  else if (note)
    out.shortRef = note.replace(/\s+/g, '')
  return out
}

const ROOT = '/data/missale/proper/readings/'

export class ReadingLoader {
  private cache = new Map<string, Promise<any>>()
  constructor(private fetcher: typeof fetch = (...args) => fetch(...args)) {}

  private json<T>(path: string): Promise<T> {
    if (!this.cache.has(path)) {
      const request = this.fetcher(ROOT + path).then((response) => {
        if (!response.ok || !response.headers.get('content-type')?.includes('json'))
          throw new Error(`${path}: HTTP ${response.status}`)
        return response.json()
      })
      request.catch(() => this.cache.delete(path))
      this.cache.set(path, request)
    }
    return this.cache.get(path)!
  }

  /** 当日读经出处；没有数据（尚未生成或该年无）时返回 undefined，页面保持空位 */
  async day(date: string): Promise<DayReadings | undefined> {
    try {
      const year = await this.json<Record<string, DayReadings>>(`days/${date.slice(0, 4)}.json`)
      return year[date]
    }
    catch {
      return undefined
    }
  }

  async entries(keys: string[]): Promise<Map<string, ReadingEntry>> {
    const index = await this.json<Record<string, string>>('index.json')
    const groups = [...new Set(keys.map(k => index[k]).filter(Boolean))]
    const loaded = await Promise.all(groups.map(g => this.json<Record<string, ReadingEntry>>(`${g}.json`)))
    const out = new Map<string, ReadingEntry>()
    for (const file of loaded) for (const k of keys) if (file[k]) out.set(k, file[k])
    return out
  }
}

/** 取当日使用哪家中文的出处列表：用户选定的一家，缺则用另一家；“两家并列”以万有真原（覆盖全年）为主列表。 */
export function massesFor(day: DayReadings | undefined, version: ZhVersion | 'both'): { masses: MassReadings[], from: ZhVersion } | undefined {
  if (!day)
    return undefined
  const order: ZhVersion[] = version === 'taiwan' ? ['taiwan', 'wanyou'] : ['wanyou', 'taiwan']
  for (const v of order)
    if (day[v]?.length)
      return { masses: day[v]!, from: v }
  return undefined
}

export interface ResolvedReading {
  slot: ReadingSlot
  key: string
  entry: ReadingEntry
  alts: Array<{ key: string, entry: ReadingEntry }>
  note?: string
}

/**
 * 一台弥撒各位置 → 已取到的条目（取不到的位置不返回，页面显示原空位说明）。
 * 同一位置可有多篇（复活前夕有七篇读经、各配答唱咏），按数组顺序；各位置间的交错顺序（读经、答唱咏、读经…）不保留。
 */
export function resolveReadings(mass: MassReadings, entries: Map<string, ReadingEntry>): Partial<Record<ReadingSlot, ResolvedReading[]>> {
  const out: Partial<Record<ReadingSlot, ResolvedReading[]>> = {}
  for (const s of mass.s) {
    const entry = entries.get(s.key)
    if (!entry)
      continue
    const alts = (s.alt ?? []).flatMap(k => entries.get(k) ? [{ key: k, entry: entries.get(k)! }] : [])
    ;(out[s.slot] ||= []).push({ slot: s.slot, key: s.key, entry, alts, note: s.note })
  }
  return out
}

/** 福音所属福音书 → ordo-missae.txt 里 `evangelista` 组的选项 id（按所选日福音的键 “Mt|3.1.12” 的书卷缩写） */
export const EVANGELISTA_OPTION: Record<string, string> = { Mt: 'evangelista-1', Mc: 'evangelista-2', Lc: 'evangelista-3', Io: 'evangelista-4' }
export function evangelistaOf(key: string | undefined): string | undefined {
  if (!key)
    return undefined
  const [book, second] = key.split('|')
  // 受难史的键是 Pass|Mt / Pass|Mc / Pass|Lc / Pass|Io
  return EVANGELISTA_OPTION[book === 'Pass' ? (second ?? '') : book]
}

/** 某日需要加载的全部出处键 */
export function keysOf(masses: MassReadings[]): string[] {
  return [...new Set(masses.flatMap(m => m.s.flatMap(s => [s.key, ...(s.alt ?? [])])))]
}
