// 私人晨晚祷的日期规则（现行罗马礼历，礼历由 lh-engine 提供）。
// 晚祷按“当晚属于哪一天”E 判断：当晚是次日的第一晚祷时 E＝次日，否则 E＝今天。
import { addCivilDays, resolveCalendarDay, type ResolvedCalendarDay } from '../liturgiaHorarum/engine/calendar/calendar'
import { diffFromEaster } from '../liturgiaHorarum/engine/engine/assembler'
import { hasFirstVespers } from '../liturgiaHorarum/engine/schema'

export type MarianAntiphon = 'alma' | 'ave' | 'regina' | 'salve'

const monthDay = (date: string) => [Number(date.slice(5, 7)), Number(date.slice(8, 10))] as const

/** 当晚的晚祷属于哪一天（次日第一晚祷则为次日） */
export function eveningDay(date: string): ResolvedCalendarDay {
  const today = resolveCalendarDay(date)
  const tomorrow = resolveCalendarDay(addCivilDays(date, 1))
  return hasFirstVespers(today, tomorrow) ? tomorrow : today
}

/** 四旬期、圣周、圣三日：开端启应省略“阿肋路亚” */
export function penitentialSeason(cal: Pick<ResolvedCalendarDay, 'season'>): boolean {
  return cal.season === 'quadragesima' || cal.season === 'hebdomada-sancta' || cal.season === 'triduum'
}

export function openingHasAlleluia(cal: Pick<ResolvedCalendarDay, 'season'>): boolean {
  return !penitentialSeason(cal)
}

/**
 * 晨祷是否念 Te Deum：按当天早上默认庆典的等级——四旬期以外的主日、圣诞八日（12/25–1/1）、复活八日、节日、庆日念；
 * 平日、纪念日、四旬期主日不念。
 */
export function teDeumToday(date: string): boolean {
  const cal = resolveCalendarDay(date)
  const cel = cal.celebrations[cal.defaultCelebration]
  const [m, d] = monthDay(date)
  if (cel.rank === 'solemnity' || cel.rank === 'feast')
    return true
  if (cel.rank === 'sunday' && !penitentialSeason(cal))
    return true
  const sinceEaster = diffFromEaster(cal)
  if (sinceEaster >= 0 && sinceEaster <= 7)
    return true
  return (m === 12 && d >= 25) || (m === 1 && d === 1)
}

/**
 * 晚祷末的圣母对经（按 E）：
 * Alma Redemptoris 降临期至 2/1；Ave Regina caelorum 2/2 至圣周三；圣三日不放；
 * Regina caeli 复活节至圣神降临节；Salve Regina 自圣神降临节后周一至降临期前。
 */
export function marianAntiphon(date: string): MarianAntiphon | null {
  const e = eveningDay(date)
  const [m, d] = monthDay(e.date)
  if (e.season === 'adventus' || e.season === 'nativitas')
    return 'alma'
  if (e.season === 'per-annum' && (m === 1 || (m === 2 && d === 1)))
    return 'alma'
  const sinceEaster = diffFromEaster(e)
  if (sinceEaster >= -3 && sinceEaster <= -1)
    return null
  if (sinceEaster >= 0 && sinceEaster <= 49)
    return 'regina'
  if (sinceEaster < 0)
    return 'ave'
  return 'salve'
}
