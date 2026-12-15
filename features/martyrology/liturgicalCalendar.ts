import type { Reading } from './parser'

export type LiturgicalDataSource = 'cpbjr-api' | 'litcal-api' | 'calapi' | 'computus'
export type RemoteLiturgicalDataSource = Exclude<LiturgicalDataSource, 'computus'>
export type LiturgicalDataFailure = {
  source: RemoteLiturgicalDataSource
  message: string
}
export type LiturgicalDataResult = {
  data: LiturgicalData
  source: LiturgicalDataSource
  failures: LiturgicalDataFailure[]
}
export type LiturgicalData = {
  season?: string
  psalterWeek?: number
  celebration?: {
    name?: string
    type?: string
  }
}

type CalendarLoader = {
  source: RemoteLiturgicalDataSource
  load: () => Promise<{ data: LiturgicalData, source: LiturgicalDataSource }>
}

export async function loadLiturgicalData(date: Date): Promise<LiturgicalDataResult> {
  const loaders: CalendarLoader[] = [
    { source: 'cpbjr-api', load: () => loadCpbjrCalendar(date) },
    { source: 'litcal-api', load: () => loadLitCalCalendar(date) },
    { source: 'calapi', load: () => loadCalapiCalendar(date) },
  ]
  const failures: LiturgicalDataFailure[] = []

  for (const loader of loaders) {
    try {
      const result = await loader.load()
      return {
        ...result,
        data: withPsalterWeek(result.data, date),
        failures,
      }
    }
    catch (error) {
      failures.push({
        source: loader.source,
        message: errorMessage(error),
      })
    }
  }

  return {
    data: withPsalterWeek(localComputusData(date), date),
    source: 'computus',
    failures,
  }
}

async function loadCpbjrCalendar(date: Date): Promise<{ data: LiturgicalData, source: LiturgicalDataSource }> {
  const year = date.getFullYear()
  const response = await fetchWithTimeout(
    `https://cpbjr.github.io/catholic-readings-api/liturgical-calendar/${year}/${formatMonthDay(date)}.json`,
    1800,
  )
  if (!response.ok)
    throw new Error('cpbjr calendar API response is not ok')

  return {
    data: await response.json(),
    source: 'cpbjr-api',
  }
}

async function loadLitCalCalendar(date: Date): Promise<{ data: LiturgicalData, source: LiturgicalDataSource }> {
  const response = await fetchWithTimeout(
    `https://litcal.johnromanodorazio.com/api/v5/calendar/${date.getFullYear()}?return_type=JSON&year_type=CIVIL`,
    3200,
  )
  if (!response.ok)
    throw new Error('litcal calendar API response is not ok')

  return {
    data: normalizeLitCalData(await response.json(), date),
    source: 'litcal-api',
  }
}

async function loadCalapiCalendar(date: Date): Promise<{ data: LiturgicalData, source: LiturgicalDataSource }> {
  const response = await fetchWithTimeout(
    `https://calapi.inadiutorium.cz/calendar?date=${formatDateInput(date)}`,
    1800,
  )
  if (!response.ok)
    throw new Error('calapi calendar API response is not ok')

  return {
    data: normalizeCalapiData(await response.json()),
    source: 'calapi',
  }
}

function normalizeCalapiData(data: unknown): LiturgicalData {
  const calendar = isRecord(data) ? data : {}
  const celebration = Array.isArray(calendar.celebrations) && isRecord(calendar.celebrations[0])
    ? calendar.celebrations[0]
    : undefined
  return {
    season: typeof calendar.season === 'string' ? calendar.season : undefined,
    celebration: {
      name: stringValue(celebration?.title) || stringValue(celebration?.name),
      type: stringValue(celebration?.rank) || stringValue(celebration?.rank_name),
    },
  }
}

function normalizeLitCalData(data: unknown, date: Date): LiturgicalData {
  const calendar = isRecord(data) ? data : {}
  const events = Array.isArray(calendar.litcal) ? calendar.litcal.filter(isRecord) : []
  const datePrefix = formatDateInput(date)
  const dayEvents = events.filter(event => {
    const eventDate = stringValue(event.date)
    return eventDate.startsWith(datePrefix) && event.is_vigil_mass !== true
  })
  const event = dayEvents[0]

  return {
    season: stringValue(event?.liturgical_season),
    psalterWeek: numberValue(event?.psalter_week),
    celebration: {
      name: stringValue(event?.name),
      type: normalizeLitCalRank(event),
    },
  }
}

function normalizeLitCalRank(event?: Record<string, unknown>) {
  const grade = typeof event?.grade === 'number' ? event.grade : Number.NaN
  if (grade >= 6)
    return 'solemnity'
  if (grade >= 4)
    return 'feast'
  if (grade === 3)
    return 'memorial'
  if (grade === 2)
    return 'optional memorial'
  if (grade === 0)
    return 'feria'

  return stringValue(event?.grade_lcl)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function numberValue(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function errorMessage(error: unknown) {
  if (error instanceof Error)
    return error.message || error.name
  return String(error || 'unknown calendar API error')
}

function withPsalterWeek(data: LiturgicalData, date: Date): LiturgicalData {
  if (isPsalterWeek(data.psalterWeek))
    return data

  return {
    ...data,
    psalterWeek: computePsalterWeek(date),
  }
}

function isPsalterWeek(value: unknown): value is number {
  return typeof value === 'number' && value >= 1 && value <= 4
}

function localComputusData(date: Date): LiturgicalData {
  return {
    season: computeSeason(date),
    celebration: {
      name: '',
      type: '',
    },
  }
}

async function fetchWithTimeout(url: string, timeoutMs: number) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      signal: controller.signal,
      cache: 'force-cache',
    })
  }
  finally {
    clearTimeout(timeout)
  }
}

/** 移动庆节赞辞的 15 项（《殉道圣人录》第 35–37 页），顺序与 frame.json 的 movable[].n、movable-feasts.json 一致 */
export const MOVABLE_IDS = [
  'advent-1', 'holy-family', 'baptism-of-the-lord', 'ash-wednesday', 'lent-1', 'palm-sunday', 'holy-triduum',
  'easter-sunday', 'ascension', 'pentecost', 'trinity-sunday', 'corpus-christi', 'sacred-heart', 'immaculate-heart', 'christ-king',
] as const

/**
 * 这一天（作为“被宣报的那一天”）是移动庆节的哪一项（1–15），纯日期推算，不联网、不看名称。
 * 第 7 项（圣周四五六）与第 8 项（复活主日）不在此列：它们按“诵读当天”判断，见 rite.ts。
 * 升天节取复活后第 40 日，圣体圣血节取三主日后星期四（有的地区移到主日，书里的脚注 46、47 说明了这一点；
 * 本函数不区分地区，可用 options 指定）。
 */
export function movableNumberOnDate(date: Date, options: { ascensionOnSunday?: boolean, corpusChristiOnSunday?: boolean } = {}): number | null {
  const easter = getEaster(date.getFullYear())
  const diff = diffDays(date, easter)
  const fixed: Record<number, number> = {
    [-46]: 4,
    [-42]: 5,
    [-7]: 6,
    [options.ascensionOnSunday ? 42 : 39]: 9,
    49: 10,
    56: 11,
    [options.corpusChristiOnSunday ? 63 : 60]: 12,
    68: 13,
    69: 14,
  }
  if (fixed[diff])
    return fixed[diff]

  const month = date.getMonth() + 1
  const day = date.getDate()
  const sunday = date.getDay() === 0
  if (sunday && formatMonthDay(date) === adventFirstSunday(date))
    return 1
  if (sunday && formatMonthDay(addDays(date, 7)) === adventFirstSunday(addDays(date, 7)) && month === 11)
    return 15 // 常年期最末主日：降临期第一主日的前一个主日
  // 圣家节：圣诞八日庆期内的主日（12 月 26–31 日）；八日庆期内没有主日（圣诞节本身是主日）时在 12 月 30 日。
  // 这里的 date 是被宣报的日子；书里写的“12 月 29 日”是宣报日（诵读日），与此一致。
  if (month === 12 && day >= 26 && sunday)
    return 2
  if (month === 12 && day === 30 && new Date(date.getFullYear(), 11, 25).getDay() === 0)
    return 2
  if (month === 1 && day >= 7 && day <= 13 && sunday)
    return 3
  return null
}

export function detectMovableFeast(date: Date, liturgical: LiturgicalData) {
  const name = String(liturgical?.celebration?.name || '').toLowerCase()
  const easter = getEaster(date.getFullYear())
  const diff = diffDays(date, easter)
  const monthDay = formatMonthDay(date)

  if (diff === -46 || name.includes('ash'))
    return 'ash-wednesday'
  if (diff === -42)
    return 'lent-1'
  if (diff === -7 || name.includes('palm'))
    return 'palm-sunday'
  if (diff >= -3 && diff <= -1)
    return 'holy-triduum'
  if (diff === 0)
    return 'easter-sunday'
  if (diff === 39 || name.includes('ascension'))
    return 'ascension'
  if (diff === 49 || name.includes('pentecost'))
    return 'pentecost'
  if (diff === 56 || name.includes('trinity'))
    return 'trinity-sunday'
  if (diff === 60 || name.includes('corpus'))
    return 'corpus-christi'
  if (diff === 68 || name.includes('sacred heart'))
    return 'sacred-heart'
  if (diff === 69)
    return 'immaculate-heart'
  if (name.includes('christ the king'))
    return 'christ-king'
  if (name.includes('holy family'))
    return 'holy-family'
  if (name.includes('baptism'))
    return 'baptism-of-the-lord'
  if (monthDay === adventFirstSunday(date))
    return 'advent-1'
  if (monthDay === '12-26')
    return '12-26'
  if (monthDay === '12-27')
    return '12-27'
  if (monthDay === '12-28')
    return '12-28'

  // 没有联网得到的名称时（或名称对不上），按日期推算兜底：普世君王节、圣家节、主受洗节等
  const computed = movableNumberOnDate(date)
  return computed ? MOVABLE_IDS[computed - 1] : ''
}

export function selectReadings(all: Reading[], date: Date, season?: string) {
  if (!all.length)
    return []

  const feastId = detectMovableFeast(date, { season, celebration: {} })
  const monthDay = formatMonthDay(date)
  const normalizedSeason = String(season || computeSeason(date)).toLowerCase()
  const occasions = [feastId, monthDay]

  if (normalizedSeason.includes('advent'))
    occasions.push('advent')
  else if (normalizedSeason.includes('christmas'))
    occasions.push('christmas')
  else if (normalizedSeason.includes('lent'))
    occasions.push('lent')
  else if (normalizedSeason.includes('easter'))
    occasions.push('easter')
  else
    occasions.push('ordinary')

  const matched = all.filter(item => occasions.includes(item.occasion))
  return matched
}

export function addDays(date: Date, days: number) {
  const nextDate = new Date(date)
  nextDate.setDate(nextDate.getDate() + days)
  return nextDate
}

function clearTime(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function formatMonthDay(date: Date) {
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function formatDateInput(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export function parseDateInput(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day)
    return new Date()
  return new Date(year, month - 1, day)
}

export function diffDays(date: Date, base: Date) {
  return Math.round((clearTime(date).getTime() - clearTime(base).getTime()) / 86400000)
}

export function getEaster(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

export function computeSeason(date: Date) {
  const easter = getEaster(date.getFullYear())
  const diff = diffDays(date, easter)
  const monthDay = formatMonthDay(date)
  if (monthDay >= '12-25' || monthDay <= '01-12')
    return 'Christmas'
  if (diff >= -46 && diff < 0)
    return 'Lent'
  if (diff >= 0 && diff <= 49)
    return 'Easter'
  if (monthDay >= adventFirstSunday(date) && monthDay < '12-25')
    return 'Advent'
  return 'Ordinary Time'
}

export function computePsalterWeek(date: Date) {
  const season = computeSeason(date)
  const seasonStart = getPsalterSeasonStart(date, season)
  const weekNumber = Math.floor(diffDays(date, seasonStart) / 7) + 1
  return ((weekNumber - 1) % 4) + 1
}

function getPsalterSeasonStart(date: Date, season: string) {
  const year = date.getFullYear()
  const easter = getEaster(year)
  if (season === 'Lent')
    return addDays(easter, -42)
  if (season === 'Easter')
    return easter
  if (season === 'Advent')
    return parseMonthDay(year, adventFirstSunday(date))
  if (season === 'Christmas')
    return new Date(formatMonthDay(date) <= '01-12' ? year - 1 : year, 11, 25)

  return getOrdinaryTimePsalterStart(date)
}

function getOrdinaryTimePsalterStart(date: Date) {
  const easter = getEaster(date.getFullYear())
  if (date < addDays(easter, 50))
    return getFirstOrdinaryTimeStart(date.getFullYear())

  const week34Monday = addDays(parseMonthDay(date.getFullYear(), adventFirstSunday(date)), -6)
  const selectedMonday = addDays(clearTime(date), -(date.getDay() || 7) + 1)
  const ordinaryWeek = 34 - Math.floor(diffDays(week34Monday, selectedMonday) / 7)
  return addDays(selectedMonday, -((ordinaryWeek - 1) * 7))
}

function getFirstOrdinaryTimeStart(year: number) {
  const epiphany = new Date(year, 0, 6)
  const baptism = epiphany.getDay() === 0
    ? addDays(epiphany, 1)
    : addDays(epiphany, 7 - epiphany.getDay())
  return addDays(baptism, 1)
}

function parseMonthDay(year: number, monthDay: string) {
  const [month, day] = monthDay.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function adventFirstSunday(date: Date) {
  const christmas = new Date(date.getFullYear(), 11, 25)
  const fourthAdvent = addDays(christmas, -((christmas.getDay() || 7) - 1) - 1)
  const firstAdvent = addDays(fourthAdvent, -21)
  return formatMonthDay(firstAdvent)
}
