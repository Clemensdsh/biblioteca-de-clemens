// 殉道圣人录诵读的“日期规则”：诵读当天要不要念、先宣报哪项移动庆节、被宣报的是哪一天、默认选哪篇短读经。
// 纯函数，不联网。依据：《殉道圣人录》2004 年第二版《诵读程序》第 1、5–9 条与总论第 35 号
// （public/data/martyrology/bilingual/frame.json 的 ordo 条目）。
import { adventFirstSunday, addDays, diffDays, formatMonthDay, getEaster, MOVABLE_IDS, movableNumberOnDate } from './liturgicalCalendar'

/**
 * normal：照常诵读次日赞辞。
 * announce-omitted：圣周星期三的诵读：宣报次日（圣周星期四）的日期之后，念移动庆节第 7 项“诵读从略”，不念圣人赞辞。
 * excluded：圣周星期四、五、六：当天不诵读（程序第 8 条：lectio Martyrologii omnino excludatur）。
 */
export type RiteMode = 'normal' | 'announce-omitted' | 'excluded'

export interface RiteDay {
  /** 诵读的日期（今天） */
  readingDate: Date
  /** 被宣报的日期：诵读日的次日（总论 35：圣人赞辞常于前一日诵读） */
  targetDate: Date
  /** 被宣报日的月-日，对应 bilingual/MM.json 的键 */
  targetKey: string
  mode: RiteMode
  /** 先于赞辞宣报的移动庆节（frame.movable 的 n，1–15），没有则 null */
  movable: number | null
  /** 圣诞前夕：宣报十二月二十五日之后，应以特别方式隆重咏唱圣诞宣报词（程序第 9 条） */
  christmasProclamation: boolean
}

/**
 * 诵读日 → 当天的规则。
 * - 复活主日当天：先置入复活纪念（移动庆节第 8 项），再宣报次日（复活主日之后的星期一）的赞辞（程序第 7 条）。
 * - 圣周星期四、五、六：不诵读；圣周星期三的诵读宣报星期四的日期后念第 7 项“从略”（移动庆节第 7 项的标题就是这三天）。
 * - 其余移动庆节，按被宣报的那一天判断（赞辞集的说明：置于“该日”赞辞之前）。
 */
export function riteForReadingDate(readingDate: Date, options: { ascensionOnSunday?: boolean, corpusChristiOnSunday?: boolean } = {}): RiteDay {
  const targetDate = addDays(readingDate, 1)
  const diff = diffDays(readingDate, getEaster(readingDate.getFullYear()))
  const base = {
    readingDate,
    targetDate,
    targetKey: formatMonthDay(targetDate),
    christmasProclamation: formatMonthDay(targetDate) === '12-25',
  }
  if (diff >= -3 && diff <= -1)
    return { ...base, mode: 'excluded', movable: null, christmasProclamation: false }
  if (diff === -4)
    return { ...base, mode: 'announce-omitted', movable: 7 }
  if (diff === 0)
    return { ...base, mode: 'normal', movable: 8 }
  return { ...base, mode: 'normal', movable: movableNumberOnDate(targetDate, options) }
}

export const movableIdOf = (n: number | null) => (n ? MOVABLE_IDS[n - 1] : '')

/**
 * 短读经（frame.readings 的 n）：按“诵读当天”的礼仪日给出默认候选，第一个是默认。
 * 短读经属于诵读那天的礼仪（不是被宣报的次日）。书里的编号：1–21 时间性，22–36 圣人（带日期），37–58 通用。
 * 只是默认建议：页面应让用户可从全部 58 篇里改选。
 */
export function defaultReadingNumbers(readingDate: Date, savedDates: Record<string, number>): number[] {
  const out: number[] = []
  const add = (n: number | undefined) => {
    if (n && !out.includes(n))
      out.push(n)
  }
  const md = formatMonthDay(readingDate)
  // 带日期的圣人庆日与 12 月 26–28 日
  add(savedDates[md])

  const year = readingDate.getFullYear()
  const easter = getEaster(year)
  const diff = diffDays(readingDate, easter)
  const sunday = readingDate.getDay() === 0
  const christmas = new Date(year, 11, 25)
  const advent = adventFirstSunday(readingDate)

  if (md === '12-25')
    add(2)
  if (md >= '12-25' || md <= '01-01')
    add(3)
  if (md >= '12-26' && md <= '12-31' && sunday)
    add(7)
  if (md === '12-30' && christmas.getDay() === 0)
    add(7)
  if (md === '01-05')
    add(8)
  if (md === '01-06')
    add(9)
  if (diff >= -46 && diff <= -8)
    add(10)
  if (diff >= -7 && diff <= -5)
    add(11) // 圣枝主日及圣周星期一、二、三（-7..-5）
  if (diff === -4)
    add(11)
  if (diff >= 0 && diff <= 7)
    add(13)
  if (diff > 7 && diff <= 38)
    add(14)
  if (diff >= 39 && diff <= 48)
    add(15)
  if (diff === 49)
    add(16)
  if (diff === 56)
    add(17)
  if (diff === 60 || diff === 63)
    add(18)
  if (diff === 68)
    add(19)
  if (sunday && formatMonthDay(addDays(readingDate, 7)) === advent && readingDate.getMonth() === 10)
    add(20)
  if (md >= advent && md <= '12-24')
    add(1)
  // 其余：常年期主日和平日
  add(21)
  return out
}
