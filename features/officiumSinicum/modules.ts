// /officium-sinicum/ 的模块与公念式预设。页面除字号外不保存任何状态（排法不进 localStorage，不写网址）：
// 每次进入都按当时的钟点取“早 / 中 / 晚”公念式。
import { annualFor, isHolyDayOfObligation, mysteriesFor, type MysterySet, MYSTERY_SETS, type RiteDay, seasonOf, weekday, weeklyIndexFor } from './calendar'

export type ModuleId = 'office' | 'angelus' | 'rosary' | 'weekly' | 'annual' | 'via' | 'seasonal' | 'sixiang'
export type Watch = 'morning' | 'noon' | 'evening'

export const WATCH_ZH: Record<Watch, string> = { morning: '早', noon: '中', evening: '晚' }

/** 七日祷文 8 篇的短名（与 yaojing.json weekly 的顺序一致） */
export const WEEKLY_SHORT = ['主日', '瞻礼二', '瞻礼三', '瞻礼四', '瞻礼五', '瞻礼六', '瞻礼六·四旬期', '瞻礼七']

export const MODULE_NAME: Record<ModuleId, string> = {
  office: '早晚课',
  angelus: '三钟经',
  rosary: '玫瑰经',
  weekly: '七日祷文',
  annual: '周年瞻礼',
  via: '苦路',
  seasonal: '时令经',
  sixiang: '四样经',
}

export interface ModuleState {
  id: ModuleId
  /** 早晚课：早课 / 晚课 */
  office: 'morning' | 'evening'
  /** 玫瑰经：所念的一组五端 */
  mysteries: MysterySet
  /** 七日祷文：WEEKLY_SHORT 的序号 */
  weekly: number
  /** 周年瞻礼：当日可用篇名中的第几篇（-1 = 没点过，页面按默认取） */
  annual: number
}

export interface Layout {
  watch: Watch
  active: ModuleId[]
  reserve: ModuleId[]
}

/** 本机钟点 → 早（4–10 时）、中（11–14 时）、晚（15 时至次日 3 时） */
export function watchOf(hour: number): Watch {
  if (hour >= 4 && hour < 11)
    return 'morning'
  if (hour >= 11 && hour < 15)
    return 'noon'
  return 'evening'
}

const ALL: ModuleId[] = ['office', 'angelus', 'rosary', 'weekly', 'annual', 'via', 'seasonal', 'sixiang']

/** 当日存在的模块（时令经只在圣灰经、圣枝经的念期内出现） */
export function availableModules(date: string): ModuleId[] {
  const s = seasonOf(date)
  return ALL.filter(id => id !== 'seasonal' || s.ashes || s.palms)
}

/**
 * 公念式：
 * - 早：早课（早课本身含三钟经）；念期内接圣灰经/圣枝经；当日《周年瞻礼经》有篇（含每主日的主日经）时接本日瞻礼经。
 * - 中：正午三钟经、七日祷文、玫瑰经；四旬期瞻礼六与罢工瞻礼加苦路（《要经汇集》圣路善工小引）。
 * - 晚：日没三钟经、晚课。
 */
export function presetLayout(watch: Watch, date: string, rite?: RiteDay): Layout {
  const s = seasonOf(date)
  const hasAnnual = annualFor(date, rite).length > 0
  let active: ModuleId[]
  if (watch === 'morning') {
    active = ['office']
    // 圣灰经、圣枝经（念期内）接在早课后
    if (s.ashes || s.palms)
      active.push('seasonal')
    if (hasAnnual)
      active.push('annual')
  }
  else if (watch === 'noon') {
    active = ['angelus', 'weekly', 'rosary']
    // 苦路：“凡遇罢工瞻礼之日、并严斋内瞻礼六日……均当念苦路经”
    if ((s.lent && weekday(date) === 5) || isHolyDayOfObligation(rite))
      active.push('via')
  }
  else {
    active = ['angelus', 'office']
  }
  const available = availableModules(date)
  return { watch, active, reserve: available.filter(id => !active.includes(id)) }
}

export function defaultState(id: ModuleId, watch: Watch, date: string): ModuleState {
  return {
    id,
    office: watch === 'morning' ? 'morning' : 'evening',
    mysteries: mysteriesFor(date),
    weekly: weeklyIndexFor(date),
    annual: -1,
  }
}

/** 点一下模块按钮：在该模块的几种内容之间轮换 */
export function cycle(state: ModuleState, annualCount: number): ModuleState {
  switch (state.id) {
    case 'office':
      return { ...state, office: state.office === 'morning' ? 'evening' : 'morning' }
    case 'rosary':
      return { ...state, mysteries: MYSTERY_SETS[(MYSTERY_SETS.indexOf(state.mysteries) + 1) % MYSTERY_SETS.length] }
    case 'weekly':
      return { ...state, weekly: (state.weekly + 1) % WEEKLY_SHORT.length }
    case 'annual':
      return annualCount > 1 ? { ...state, annual: (state.annual + 1) % annualCount } : state
    default:
      return state
  }
}

/** 是否点了能换内容 */
export function cycles(id: ModuleId, annualCount: number): boolean {
  return id === 'office' || id === 'rosary' || id === 'weekly' || (id === 'annual' && annualCount > 1)
}

/** 把 id 从所在行移到 row 行的 index 位置 */
export function move(layout: Layout, id: ModuleId, row: 'active' | 'reserve', index: number): Layout {
  const active = layout.active.filter(x => x !== id)
  const reserve = layout.reserve.filter(x => x !== id)
  const target = row === 'active' ? active : reserve
  const at = Math.max(0, Math.min(index, target.length))
  target.splice(at, 0, id)
  return { ...layout, active, reserve }
}
