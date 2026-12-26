// 瞻礼单页的读经周期：主日 A/B/C 年（中文甲、乙、丙年）、平日 I/II 年（中文单数年、双数年，照香港教区礼仪日历“主日读经采用甲年・平日读经采用双数年”；
// 1969 年《新订弥撒圣经选读程序》：单数年为第一年、双数年为第二年）。纯函数，不联网。
// 礼仪年从将临期第一主日起算：该日或之后属于下一个日历年的礼仪年。
// 主日年：礼仪年数除以 3，余 1 为 A、余 2 为 B、整除为 C；平日年：奇数为 I、偶数为 II。

export type SundayCycle = 'A' | 'B' | 'C'
export type WeekdayCycle = 'I' | 'II'

export const SUNDAY_ZH: Record<SundayCycle, string> = { A: '甲', B: '乙', C: '丙' }
export const WEEKDAY_ZH: Record<WeekdayCycle, string> = { I: '单数年', II: '双数年' }

function ymd(year: number, month: number, day: number) {
  return new Date(year, month - 1, day, 12)
}

/** 某日历年的将临期第一主日（圣诞前第四个主日）。 */
function adventFirst(year: number): Date {
  const christmas = ymd(year, 12, 25)
  const back = christmas.getDay() || 7 // 圣诞若是主日，第四主日在七天之前
  const fourth = ymd(year, 12, 25 - back)
  return ymd(year, fourth.getMonth() + 1, fourth.getDate() - 21)
}

/** 该日所在的礼仪年（以它结束时的日历年命名）。 */
export function liturgicalYear(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return ymd(year, month, day) >= adventFirst(year) ? year + 1 : year
}

export function cyclesOf(date: string): { sunday: SundayCycle, weekday: WeekdayCycle } {
  const year = liturgicalYear(date)
  return {
    sunday: (['C', 'A', 'B'] as const)[year % 3],
    weekday: year % 2 === 1 ? 'I' : 'II',
  }
}
