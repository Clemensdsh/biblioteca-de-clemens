// 今日礼仪页“现行礼”一行的数据：由时辰礼仪引擎（features/liturgiaHorarum/engine/，lh-engine）的礼历在浏览器里
// 算出当日的礼仪日、纪念和等级（1900–2199），只取标题，不取经文、不发请求。
// 中文名称与等级沿用时辰礼仪页的规则（features/liturgiaHorarum/titleZh.ts）。

import { resolveCalendarDay } from '../liturgiaHorarum/engine/calendar/calendar'
import { isValidEngineDate } from '../liturgiaHorarum/engine/browser/client'
import { celebrationNameZh, psalterWeekZh, RANK_ZH, titleZh } from '../liturgiaHorarum/titleZh'

/** 与时辰礼仪页相同：拉丁标题末尾的等级词，或“圣咏集第 N 周”。 */
const RANK = /^(.*?),?\s+(sollemnitas|festum|memoria(?: ad libitum)?|pro commemoratione|Hebdomada \d+ Psalterii)$/

export interface DayCelebration {
  /** 中文名称；没有对应中文时为拉丁标题 */
  name: string
  /** 节日、庆日、必行纪念、自由纪念；平日和主日没有（拉丁 pro commemoratione 也写自由纪念，见 rankZh） */
  rank: string
  /** 圣咏集第几周（平日、主日才有） */
  psalter: string
  /** 拉丁标题，原样 */
  latin: string
  /** 拉丁名称，去掉末尾的等级词和圣咏集周次（月历用） */
  latinName: string
  /** 是否为当日默认采用的礼仪日 */
  isDefault: boolean
}

/** 平日的拉丁标题形如 "Feria quarta, Tempus Quadragesimæ, Hebdomada 3"；月历格子里只留逗号前的 "Feria quarta"（季节和周次在中文那行）。 */
function shortLatin(main: string): string {
  return /^(Feria \w+|Sabbatum),/.test(main) ? main.slice(0, main.indexOf(',')) : main
}

/**
 * 等级词。拉丁数据里的 pro commemoratione（出现在四旬期平日与 12 月 17–31 日这些优先日子）
 * 表示该日的纪念降为只作纪念，实际等同自由纪念；现行罗马礼没有“共纪念”，所以这里写自由纪念
 * （时辰礼仪页仍沿用它自己的“追念”）。
 */
function rankZh(tail: string): string {
  return tail === 'pro commemoratione' ? RANK_ZH['memoria ad libitum'] : (RANK_ZH[tail] ?? '')
}

export function describeCelebration(latin: string, date: string, isDefault = false): DayCelebration {
  const match = RANK.exec(latin)
  const main = match?.[1] ?? latin
  const tail = match?.[2] ?? ''
  return {
    name: celebrationNameZh(main) ?? titleZh(main, date) ?? latin,
    rank: rankZh(tail),
    psalter: psalterWeekZh(tail) ?? '',
    latin,
    latinName: shortLatin(main),
    isDefault,
  }
}

/** 当日全部礼仪日（默认采用的在 isDefault 上标出），由时辰礼仪引擎的礼历在本机算出，不发请求。超出 1900–2199 时抛错。 */
export async function loadNewRiteDay(date: string): Promise<DayCelebration[]> {
  if (!isValidEngineDate(date))
    throw new Error(`${date}: not in the data`)
  const day = resolveCalendarDay(date)
  return day.celebrations.map((cel, index) => describeCelebration(cel.title_la, date, index === day.defaultCelebration))
}

/**
 * 一个月每天的礼仪日（月历用）。某天超出 1900–2199 就没有那一项；整月都超出时抛错。
 */
export async function loadNewRiteMonth(year: number, month: number): Promise<Record<string, DayCelebration[]>> {
  const days = new Date(year, month, 0).getDate()
  const dates = Array.from({ length: days }, (_, index) => `${year}-${String(month).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`)
  const settled = await Promise.allSettled(dates.map(loadNewRiteDay))
  if (settled.every(item => item.status === 'rejected'))
    throw new Error(`${year}-${month}: not in the data`)
  const out: Record<string, DayCelebration[]> = {}
  settled.forEach((item, index) => {
    if (item.status === 'fulfilled')
      out[dates[index]] = item.value
  })
  return out
}
