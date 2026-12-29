// 1962 弥撒常规双栏对照页的状态与过滤（纯函数，不依赖 vue，便于测试）：弥撒形式、视图、繁简、礼规、公经展开。
// 响应式封装与当日 1962 抬头见 composables/useMissale1962.ts。
import type { AnchorBlock, LatinEntry, MassForm, Ordo1962Data, Posture, WhenCond, WhenKey } from './schema'

export const ORDO_URL = '/data/missale1962/ordo.json'

export type ViewMode = 'both' | 'la' | 'zh'

export const FORM_LABEL: Record<MassForm, string> = {
  low: '低礼弥撒',
  high: '大礼 / 奉香弥撒',
  requiem: '炼狱（亡者）弥撒',
}

export const VIEW_LABEL: Record<ViewMode, string> = {
  both: '双栏对照',
  la: '纯拉丁',
  zh: '纯中文',
}

/** 条件旗标：由弥撒形式推出，另加当日念不念光荣颂、信经、洒圣水 */
export interface MassFlags {
  incense: boolean
  lowMass: boolean
  requiem: boolean
  gloria: boolean
  credo: boolean
  asperges: boolean
  paschal: boolean
}

export interface MissaleState {
  form: MassForm
  view: ViewMode
  /** true 显示简体；默认繁体原样 */
  hans: boolean
  showRubrics: boolean
  gloria: boolean
  credo: boolean
  asperges: boolean
  paschal: boolean
  /** 「只印经名」的公经是否统一展开 */
  expandAll: boolean
  /** 单个公经的独立开合（键 `${anchorId}#${blockIndex}`），覆盖 expandAll */
  expanded: Record<string, boolean>
}

export function defaultState(): MissaleState {
  return {
    form: 'low',
    view: 'both',
    hans: false,
    showRubrics: true,
    gloria: true,
    credo: true,
    asperges: true,
    paschal: false,
    expandAll: true,
    expanded: {},
  }
}

const FORM_FLAGS: Record<MassForm, Pick<MassFlags, 'incense' | 'lowMass' | 'requiem'>> = {
  low: { incense: false, lowMass: true, requiem: false },
  high: { incense: true, lowMass: false, requiem: false },
  requiem: { incense: false, lowMass: true, requiem: true },
}

export function flagsFor(state: Pick<MissaleState, 'form' | 'gloria' | 'credo' | 'asperges' | 'paschal'>): MassFlags {
  return {
    ...FORM_FLAGS[state.form],
    gloria: state.gloria,
    credo: state.credo,
    asperges: state.asperges,
    paschal: state.paschal,
  }
}

export function whenMatches(when: WhenCond | undefined, flags: MassFlags): boolean {
  if (!when)
    return true
  return (Object.keys(when) as WhenKey[]).every(key => when[key] === undefined || flags[key] === when[key])
}

export function visibleAnchors(data: Ordo1962Data, flags: MassFlags): AnchorBlock[] {
  return data.anchors.filter(anchor => whenMatches(anchor.when, flags))
}

/** 过滤拉丁条目：按 when 取舍，必要时去掉礼规，并清掉首尾与连续的分隔线 */
export function visibleLatin(entries: LatinEntry[], flags: MassFlags, showRubrics = true): LatinEntry[] {
  const out: LatinEntry[] = []
  for (const entry of entries) {
    if (!whenMatches(entry.when, flags))
      continue
    if (entry.kind === 'rubric' && !showRubrics)
      continue
    const next = entry.fallback ? { ...entry, fallback: visibleLatin(entry.fallback, flags, showRubrics) } : entry
    if (next.kind === 'sep' && (!out.length || out.at(-1)!.kind === 'sep'))
      continue
    out.push(next)
  }
  while (out.at(-1)?.kind === 'sep')
    out.pop()
  return out
}

/** 取繁体字段或其预生成的简体副本（`${key}S`） */
export function zhPick<T extends object>(obj: T, key: string, hans: boolean): string | undefined {
  const record = obj as Record<string, unknown>
  const hansValue = record[`${key}S`]
  if (hans && typeof hansValue === 'string')
    return hansValue
  const value = record[key]
  return typeof value === 'string' ? value : undefined
}

/** 中文正文里的行内标记：*斜体*、（礼规） */
export interface ZhSegment {
  kind: 'plain' | 'rubric' | 'em'
  text: string
}

export function zhSegments(text: string): ZhSegment[] {
  const out: ZhSegment[] = []
  let last = 0
  const re = /\*([^*]+)\*|（[^）]*）/g
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last)
      out.push({ kind: 'plain', text: text.slice(last, m.index) })
    out.push(m[1] !== undefined ? { kind: 'em', text: m[1] } : { kind: 'rubric', text: m[0] })
    last = m.index + m[0].length
  }
  if (last < text.length)
    out.push({ kind: 'plain', text: text.slice(last) })
  return out
}

export interface PostureBadge {
  label: string
  /** 小字说明，如“念畢”“至「我信其因聖神降孕」” */
  hint?: string
}

const POSTURE_BADGES: Record<Posture, PostureBadge> = {
  'cross': { label: '畫十字' },
  'stand': { label: '立起' },
  'kneel': { label: '跪下' },
  'kneel-incarnatus': { label: '跪下', hint: '至「我信其因聖神降孕」' },
  'kneel-after': { label: '跪下', hint: '念畢' },
  'strike-breast-3': { label: '三拊心' },
  'bow': { label: '俯首' },
  'stand-after': { label: '立起', hint: '念畢' },
}

const HANS_BADGE: Record<string, string> = { 畫十字: '画十字', 我信其因聖神降孕: '我信其因圣神降孕', 念畢: '念毕' }

export function postureBadges(postures: Posture[] | undefined, hans = false): PostureBadge[] {
  return (postures ?? []).map((p) => {
    const badge = POSTURE_BADGES[p]
    if (!hans)
      return badge
    const conv = (s: string) => Object.entries(HANS_BADGE).reduce((acc, [from, to]) => acc.replaceAll(from, to), s)
    return { label: conv(badge.label), ...(badge.hint ? { hint: conv(badge.hint) } : {}) }
  })
}

export function localDate(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export async function loadOrdo(fetcher: typeof fetch = (...args) => fetch(...args)): Promise<Ordo1962Data> {
  const response = await fetcher(ORDO_URL)
  if (!response.ok)
    throw new Error(`${ORDO_URL}: HTTP ${response.status}`)
  return response.json() as Promise<Ordo1962Data>
}

/** 单个“只印经名”公经的键 */
export const prayerKey = (anchorId: string, blockIndex: number) => `${anchorId}#${blockIndex}`

/** 单个公经是否展开：单个覆盖优先，否则跟随“全部展开” */
export function isPrayerExpanded(state: Pick<MissaleState, 'expandAll' | 'expanded'>, anchorId: string, blockIndex: number): boolean {
  return state.expanded[prayerKey(anchorId, blockIndex)] ?? state.expandAll
}

export function togglePrayer(state: Pick<MissaleState, 'expandAll' | 'expanded'>, anchorId: string, blockIndex: number): void {
  state.expanded[prayerKey(anchorId, blockIndex)] = !isPrayerExpanded(state, anchorId, blockIndex)
}

/** 一键展开 / 收起所有公经（清掉单个覆盖） */
export function setAllPrayers(state: Pick<MissaleState, 'expandAll' | 'expanded'>, open: boolean): void {
  state.expandAll = open
  state.expanded = {}
}

/** 当前形式下各段仍有节点的目录 */
export function visibleSections(data: Ordo1962Data, anchors: AnchorBlock[]) {
  const ids = new Set(anchors.map(a => a.id))
  return data.sections
    .map(section => ({ ...section, anchorIds: section.anchorIds.filter(id => ids.has(id)) }))
    .filter(section => section.anchorIds.length)
}