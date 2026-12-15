// 月龄宣报（任选，《诵读程序》第 10 条：在宣报日期之后加入）。纯函数，不联网。
// 依据：《殉道圣人录》2004 年第二版总论“论自由选择举行的月龄宣报”：由年份得金数（numerus aureus）→ 闰余（epacta）
// → 殉道圣人录字母（littera Martyrologii），再在当天条目上方的字母-数字表里查到该字母对应的数字，即月龄。
// 每日的字母-数字表在 public/data/martyrology/bilingual/luna.json（scripts/martyrology/extract-luna.mjs 从原书 OCR 生成）。
import { formatMonthDay } from './liturgicalCalendar'

export interface LunaDay {
  /** a b c d e f g h i k l m n p q r s t u（闰余 I–XIX） */
  lower: number[]
  /** A B C D E F F G H M N P（闰余 XX–XXIV、XXV 黑/红、XXVI–XXIX、*） */
  upper: number[]
}
export interface LunaFile { days: Record<string, LunaDay> }

/** 书里的临时对照表适用的年份：从 2004 年到 2199 年（闰余周期在 2200 年变动） */
export const LUNA_FIRST_YEAR = 2004
export const LUNA_LAST_YEAR = 2199

const LOWER = 'abcdefghiklmnpqrstu'.split('')
const UPPER = ['A', 'B', 'C', 'D', 'E', 'F', 'F', 'G', 'H', 'M', 'N', 'P']

export const goldenNumber = (year: number) => year % 19 + 1

/** 闰余（0 即书里的 *）。2004–2199 年间：(11 × (金数 − 1) − 1) mod 30；与书中 2004–2033 年的对照表逐年吻合（见测试） */
export const epactOf = (year: number) => (((11 * (goldenNumber(year) - 1) - 1) % 30) + 30) % 30

export interface LunaLetter {
  letter: string
  row: 'lower' | 'upper'
  /** 在该行里的位置（F 已按金数选定黑/红） */
  index: number
}

/**
 * 该年的殉道圣人录字母。闰余 XXV 对应两个 F（黑、红）：金数 ≥ 12 取黑（前一个），金数 ≤ 11 取红（后一个）
 * （总论的例子：2011 年金数 17 取黑；2303 年金数 9 取红）。
 */
export function lunaLetterOf(year: number): LunaLetter {
  const e = epactOf(year)
  if (e >= 1 && e <= 19)
    return { letter: LOWER[e - 1], row: 'lower', index: e - 1 }
  const upperIndex = e === 0 ? 11 : e <= 24 ? e - 20 : e === 25 ? (goldenNumber(year) >= 12 ? 5 : 6) : e - 19
  return { letter: UPPER[upperIndex], row: 'upper', index: upperIndex }
}

export const lunaInRange = (year: number) => year >= LUNA_FIRST_YEAR && year <= LUNA_LAST_YEAR

/**
 * 某天应宣报的月龄（1–30）；年份超出 2004–2199 或表里没有这天则 null。
 * 金数为 1 的年份：从 1 月 1 日起到该朔望月结束（表中数字回到 1 之前），应宣报的月龄比表上少 1；字母 P 例外（总论）。
 */
export function lunaAge(date: Date, luna: LunaFile): number | null {
  const year = date.getFullYear()
  if (!lunaInRange(year))
    return null
  const { letter, row, index } = lunaLetterOf(year)
  const noted = (key: string) => luna.days[key]?.[row][index]
  const n = noted(formatMonthDay(date))
  if (!n)
    return null
  if (goldenNumber(year) === 1 && letter !== 'P' && date.getMonth() === 0) {
    for (let day = 1; day <= date.getDate(); day++) {
      if (noted(`01-${String(day).padStart(2, '0')}`) === 1)
        return n // 表中已回到 1：这个朔望月起照表
    }
    return n - 1
  }
  return n
}

// ---- 宣报用语：拉丁“Luna + 序数（阴性）”，中文“月龄 + 数字”。
// 序数写法按书里日期行的习惯（“Décimo octávo”，十位在前）；书中是否有固定措辞没有核对，见交接文档。
const LA_UNITS = ['', 'prima', 'secúnda', 'tértia', 'quarta', 'quinta', 'sexta', 'séptima', 'octáva', 'nona']
const LA_SPECIAL: Record<number, string> = { 10: 'décima', 11: 'undécima', 12: 'duodécima', 18: 'duodevicésima', 19: 'undevicésima', 20: 'vicésima', 30: 'tricésima' }
export function lunaLatin(n: number): string {
  const ordinal = LA_SPECIAL[n]
    ?? (n < 10 ? LA_UNITS[n] : n < 20 ? `décima ${LA_UNITS[n - 10]}` : `vicésima ${LA_UNITS[n - 20]}`)
  return `Luna ${ordinal}.`
}

const ZH_DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']
export function lunaChinese(n: number): string {
  const tens = Math.floor(n / 10)
  const ones = n % 10
  const text = tens === 0 ? ZH_DIGITS[ones] : `${tens === 1 ? '' : ZH_DIGITS[tens]}十${ZH_DIGITS[ones]}`
  return `月龄${text}。`
}
