// 今日礼仪页的日期小工具。日期一律是本地日历日 “YYYY-MM-DD”，不经过时区换算。

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function parse(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export function isDate(value: string | null | undefined): value is string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '')
  return !!match && localDate(parse(value!)) === value
}

export function addDays(value: string, amount: number): string {
  const result = parse(value)
  result.setDate(result.getDate() + amount)
  return localDate(result)
}

/** 某月的日历格：每周七天，星期日在前；月首之前、月末之后用 null 补齐。month 为 1–12。 */
export function monthGrid(year: number, month: number): Array<Array<string | null>> {
  const days = new Date(year, month, 0).getDate()
  const cells: Array<string | null> = Array.from({ length: new Date(year, month - 1, 1).getDay() }, () => null)
  for (let day = 1; day <= days; day++)
    cells.push(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  while (cells.length % 7)
    cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

/** “2026年12月18日” */
export function dateZh(value: string): string {
  const [year, month, day] = value.split('-').map(Number)
  return `${year}年${month}月${day}日`
}

export function weekdayZh(value: string): string {
  return WEEKDAYS[parse(value).getDay()]
}
