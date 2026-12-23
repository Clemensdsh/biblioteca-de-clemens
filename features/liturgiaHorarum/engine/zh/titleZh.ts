// Synced from lh-engine/src/zh/titleZh.ts via tools/bundle/sync-to-site.ts.
// Year-independent Chinese title, rank, Psalter week, saint name, and /dies/ celebration descriptor
// for the General Roman Calendar (1900-2199).

import { addCivilDays, resolveCalendarDay } from '../calendar/calendar'
import { CELEBRATION_NAMES_HANT, CELEBRATION_NAMES_ZH } from './celebrationNames'

export function saintNameZh(main: string, hant = false, blessed = false): string | null {
  const dict = hant ? CELEBRATION_NAMES_HANT : CELEBRATION_NAMES_ZH
  const full = dict[main]
  const name = full?.replace(/[（(].*$/, '').trim()
  return name && (/^[圣聖]/.test(name) || (blessed && /^真福/.test(name))) ? name : null
}

export function celebrationNameZh(main: string, hant = false): string | null {
  const dict = hant ? CELEBRATION_NAMES_HANT : CELEBRATION_NAMES_ZH
  return dict[main] ?? null
}

const DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']
export function zhNumber(n: number): string {
  if (n < 10) return DIGITS[n]
  const tens = Math.floor(n / 10)
  const ones = n % 10
  return `${tens === 1 ? '' : DIGITS[tens]}十${DIGITS[ones]}`
}

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50 }
function fromRoman(s: string): number {
  let total = 0
  for (let i = 0; i < s.length; i++) {
    const v = ROMAN[s[i]]
    const next = ROMAN[s[i + 1]] ?? 0
    total += v < next ? -v : v
  }
  return total
}

const ORDINAL: Record<string, number> = {
  prima: 1,
  secunda: 2,
  tertia: 3,
  quarta: 4,
  quinta: 5,
  sexta: 6,
  septima: 7,
}
const WEEKDAY: Record<string, string> = {
  secunda: '星期一',
  tertia: '星期二',
  quarta: '星期三',
  quinta: '星期四',
  sexta: '星期五',
}
const FERIA_ROMAN: Record<string, string> = {
  II: '星期一',
  III: '星期二',
  IV: '星期三',
  V: '星期四',
  VI: '星期五',
}
const SEASON: Record<string, string> = {
  'per annum': '常年期',
  'adventus': '将临期',
  'quadragesimæ': '四旬期',
  'paschale': '复活期',
  'paschæ': '复活期',
  'nativitatis': '圣诞期',
}

export const RANK_ZH: Record<string, string> = {
  'sollemnitas': '节日',
  'festum': '庆日',
  'memoria': '必行纪念',
  'memoria ad libitum': '自由纪念',
  'pro commemoratione': '追念',
}

export function psalterWeekZh(latin: string): string | null {
  const m = /^Hebdomada (\d) Psalterii$/.exec(latin)
  return m ? `圣咏集第${zhNumber(Number(m[1]))}周` : null
}

export function titleZh(main: string, date?: string): string | null {
  const t = main.trim()
  const lower = t.toLowerCase()
  let m: RegExpExecArray | null

  const FIXED: Array<[RegExp, string]> = [
    [/^dominica paschæ in resurrectione domini$/, '耶稣复活主日'],
    [/^dominica pentecostes$/, '五旬节主日'],
    [/^dominica in palmis de passione domini$/, '基督苦难主日'],
    [/^dominica in octava paschæ/, '复活期第二主日'],
    [/^feria iv cinerum$/, '圣灰礼仪星期三'],
    [/^feria vi in passione domini$/, '圣周五：救主受难纪念'],
    [/^sabbato sancto$/, '圣周六'],
  ]
  for (const [re, zh] of FIXED) {
    if (re.test(lower)) return zh
  }
  if (/in commemoratione omnium fidelium defunctorum/.test(lower)) {
    return '追思已亡诸信者'
  }

  const month = date ? Number(date.slice(5, 7)) : 0
  const dayOfMonth = date ? Number(date.slice(8, 10)) : 0

  if ((m = /^dominica ([ivxl]+) per annum$/i.exec(t))) {
    return `常年期第${zhNumber(fromRoman(m[1].toUpperCase()))}主日`
  }
  if ((m = /^dominica (\w+) (adventus|quadragesimæ|paschæ)$/i.exec(t)) && ORDINAL[m[1].toLowerCase()]) {
    return `${SEASON[m[2].toLowerCase()]}第${zhNumber(ORDINAL[m[1].toLowerCase()])}主日`
  }
  if ((m = /^dominica ([ivxl]+) post nativitatem$/i.exec(t))) {
    return `圣诞后第${zhNumber(fromRoman(m[1].toUpperCase()))}主日`
  }

  if ((m = /^(feria (\w+)|sabbatum) infra octavam (paschæ|nativitatis)$/i.exec(t))) {
    const weekday = m[2] ? WEEKDAY[m[2].toLowerCase()] : '星期六'
    if (m[3].toLowerCase() !== 'paschæ' && month === 12 && dayOfMonth >= 26) {
      return `圣诞庆期第${zhNumber(dayOfMonth - 24)}日`
    }
    return weekday ? `${m[3].toLowerCase() === 'paschæ' ? '复活' : '圣诞'}八日庆期${weekday}` : null
  }
  if ((m = /^feria (\w+)(?: in hebdomada sancta|, hebdomada sancta, hebdomada \d+)$/i.exec(t)) && WEEKDAY[m[1].toLowerCase()]) {
    return m[1].toLowerCase() === 'quinta' ? '圣周四：主的晚餐' : `圣周${WEEKDAY[m[1].toLowerCase()].slice(2)}`
  }

  if ((m = /^(feria (\w+)|sabbatum) post cineres, tempus quadragesimæ$/i.exec(t))) {
    const day = m[2] ? WEEKDAY[m[2].toLowerCase()] : '星期六'
    return day ? `圣灰礼仪后${day}` : null
  }

  if ((m = /^(feria (\w+)|sabbatum), tempus (per annum|adventus|quadragesimæ|paschale|nativitatis), hebdomada (\d+)$/i.exec(t))) {
    const day = m[2] ? (WEEKDAY[m[2].toLowerCase()] ?? FERIA_ROMAN[m[2].toUpperCase()]) : '星期六'
    const season = SEASON[m[3].toLowerCase()]
    if (!day || !season) return null
    if (season === '将临期' && month === 12 && dayOfMonth >= 17) {
      return `将临期十二月${zhNumber(dayOfMonth)}日`
    }
    if (season === '圣诞期' && month === 1) {
      return dayOfMonth < 6 ? `圣诞期平日${day}` : `主显节后${day}`
    }
    return `${season}第${zhNumber(Number(m[4]))}周${day}`
  }
  return null
}

const RANK_TAIL_RE = /^(.*?),?\s+(sollemnitas|festum|memoria(?: ad libitum)?|pro commemoratione|Hebdomada \d+ Psalterii)$/

export interface DayCelebrationSummary {
  name: string
  rank: string
  psalter: string
  latin: string
  latinName: string
  isDefault: boolean
}

function shortLatin(main: string): string {
  return /^(Feria \w+|Sabbatum),/.test(main) ? main.slice(0, main.indexOf(',')) : main
}

function diesRankZh(tail: string): string {
  return tail === 'pro commemoratione' ? RANK_ZH['memoria ad libitum'] : (RANK_ZH[tail] ?? '')
}

export function describeCelebration(latin: string, date: string, isDefault = false): DayCelebrationSummary {
  const match = RANK_TAIL_RE.exec(latin)
  const main = match?.[1] ?? latin
  const tail = match?.[2] ?? ''
  return {
    name: celebrationNameZh(main) ?? titleZh(main, date) ?? latin,
    rank: diesRankZh(tail),
    psalter: psalterWeekZh(tail) ?? '',
    latin,
    latinName: shortLatin(main),
    isDefault,
  }
}

/** Zero-network synchronous calendar celebration list for `date` (1900-2199). */
export function describeCalendarDay(date: string): DayCelebrationSummary[] {
  const cal = resolveCalendarDay(date)
  return cal.celebrations.map((c, idx) => describeCelebration(c.title_la, date, idx === cal.defaultCelebration))
}

/** Zero-network synchronous monthly calendar celebration map for `year` and `month` (1..12). */
export function describeCalendarMonth(year: number, month: number): Record<string, DayCelebrationSummary[]> {
  const days = new Date(year, month, 0).getDate()
  const out: Record<string, DayCelebrationSummary[]> = {}
  let dt = `${year}-${String(month).padStart(2, '0')}-01`
  for (let i = 0; i < days; i++) {
    out[dt] = describeCalendarDay(dt)
    dt = addCivilDays(dt, 1)
  }
  return out
}
