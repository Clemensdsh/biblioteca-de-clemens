// 瞻礼单页“东叙利亚礼（传统）”一行：按 Maclean 1894 年书中的历法（取自 Khudhra）在浏览器里推算，用儒略历。
// 页面日期栏是公历：先换成儒略历日期，所有固定日期（圣诞 12/25、主显 1/6、十字圣架 9/13 等）与复活节都按儒略历算。
// 规则出处（Maclean 附录页码）：
//   入大斋主日 = 复活节前 50 天（p.270）；主显期主日数 4–8，少于 8 个时星期五的纪念按书合并（p.270 注）；
//   尼尼微祈求 = 复活节前 70 天起（p.268 注）；十二宗徒主日 = 夏季期第一天（p.277 注）；
//   厄里亚期第四主日必须是十字圣架（9/13）后的第一个主日，其余主日随之调动；十字圣架若在厄里亚期第一主日前一周内，
//   第一主日不动，下一主日用第四主日的经文（p.278 注）；复活节晚时梅瑟期主日部分或全部省去（p.280 注）；
//   圣诞落在主日、星期一、星期二时只有一个圣诞期主日（p.281 附注）。
// p.282–283 “没有专用读经的日子”表（Kashkul 抄本）里 Maclean 时仍在守的也收，作“地方纪念”，排最后、不标等级；
// 标星号已废的不收。
// 书里没有明说、这里自定的：主显期只有 4 个或 3 个主日时的合并次序；圣诞落在星期五、六时星期五纪念放不下的省去。

import { CHALDEAN_SEASONS, type ChaldeanSeason, SLIBA } from './chaldean'
import { ES_PROPERS, type EsProper, type EsRank } from './eastSyriacData'

export interface EsItem {
  id: string
  zh: string
  syr: string
  en: string
  rank: EsRank
  kashkul?: boolean
  /** 地方纪念（p.282–283 表）：排在最后，月历格子不拿它当主标题 */
  local?: boolean
  note?: string
}

export interface EsReading {
  /** 这组读经属于哪一台（中文名） */
  zh: string
  /** 律法、先知、宗徒大事录、宗徒书信、福音；已换成中文书名，没有的为空 */
  lessons: string[]
}

export interface EsDay {
  season: ChaldeanSeason
  week: number
  sliba?: number
  isSunday: boolean
  /** 儒略历日期 “12月14日” */
  julian: string
  dayZh: string
  daySyr: string
  dayEn: string
  items: EsItem[]
  readings: EsReading[]
}

// —— 儒略日（JDN）与儒略历 ——

function gregorianToJdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12)
  const yy = y + 4800 - a
  const mm = m + 12 * a - 3
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
}
const J = (y: number, m: number, d: number): number => {
  const a = Math.floor((14 - m) / 12)
  const yy = y + 4800 - a
  const mm = m + 12 * a - 3
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083
}
export function jdnToJulian(n: number): [number, number, number] {
  const c = n + 32082
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor(1461 * d / 4)
  const m = Math.floor((5 * e + 2) / 153)
  return [d - 4800 + Math.floor(m / 10), m + 3 - 12 * Math.floor(m / 10), e - Math.floor((153 * m + 2) / 5) + 1]
}
/** 0 = 主日 */
const weekday = (n: number) => (n + 1) % 7
const sundayOnOrAfter = (n: number) => n + (7 - weekday(n)) % 7
const sundayAfter = (n: number) => n + 7 - weekday(n)

/** 儒略历复活节（Meeus），返回 JDN。书中说复活节“照希腊算法”。 */
export function julianEaster(y: number): number {
  const a = y % 4
  const b = y % 7
  const c = y % 19
  const d = (19 * c + 15) % 30
  const e = (2 * a + 4 * b - d + 34) % 7
  return J(y, Math.floor((d + e + 114) / 31), ((d + e + 114) % 31) + 1)
}

// —— 一年的主日经文表 ——

/** 主显期：按主日个数，各主日用哪几台（合并的写在一起）与星期五依次纪念谁（不含最后的追思已亡）。 */
const DENHA: Record<number, { sundays: string[][], fridays: string[][] }> = {
  8: { sundays: [['denha1'], ['denha2'], ['denha3'], ['denha4'], ['denha5'], ['denha6'], ['denha7'], ['denha8']], fridays: [['fri-john'], ['fri-peterpaul'], ['fri-evangelists'], ['fri-stephen'], ['fri-greek'], ['fri-syrian'], ['fri-awa'], ['fri-forty']] },
  7: { sundays: [['denha1'], ['denha2'], ['denha3'], ['denha4'], ['denha5'], ['denha6'], ['denha7']], fridays: [['fri-john'], ['fri-peterpaul'], ['fri-evangelists'], ['fri-stephen'], ['fri-greek'], ['fri-syrian'], ['fri-awa']] },
  6: { sundays: [['denha1'], ['denha2', 'denha3'], ['denha4'], ['denha5'], ['denha6'], ['denha7']], fridays: [['fri-john'], ['fri-peterpaul', 'fri-evangelists'], ['fri-stephen'], ['fri-greek'], ['fri-syrian'], ['fri-awa']] },
  5: { sundays: [['denha1'], ['denha2', 'denha3'], ['denha4'], ['denha5', 'denha6'], ['denha7']], fridays: [['fri-john'], ['fri-peterpaul', 'fri-evangelists'], ['fri-stephen'], ['fri-greek', 'fri-syrian'], ['fri-awa']] },
  // 书里只说“也把斯德望与阿巴合并”，没说放在哪个位置；这里放在斯德望原来的位置
  4: { sundays: [['denha1'], ['denha2', 'denha3'], ['denha4', 'denha7'], ['denha5', 'denha6']], fridays: [['fri-john'], ['fri-peterpaul', 'fri-evangelists'], ['fri-stephen', 'fri-awa'], ['fri-greek', 'fri-syrian']] },
  // 书里没有 3 个主日的规定（复活节最早的年份才会有）：再把两组合并
  3: { sundays: [['denha1'], ['denha2', 'denha3'], ['denha4', 'denha7', 'denha5', 'denha6']], fridays: [['fri-john'], ['fri-peterpaul', 'fri-evangelists'], ['fri-stephen', 'fri-awa', 'fri-greek', 'fri-syrian']] },
}

interface Slot { day: number, ids: string[] }

interface YearTable {
  /** 主日经文：日期 → 用哪几台（主显期可能合并） */
  sundays: Map<number, string[]>
  /** 专用的平日（星期五纪念、大斋平日等）：日期 → 专用日 id */
  days: Map<number, string[]>
}

const cache = new Map<number, YearTable>()

/** 儒略历第 y 年 1 月 1 日到 12 月 31 日内的主日经文与专用日。 */
function yearTable(y: number): YearTable {
  const hit = cache.get(y)
  if (hit)
    return hit
  const sundays = new Map<number, string[]>()
  const days = new Map<number, string[]>()
  const addDay = (n: number, id: string) => days.set(n, [...(days.get(n) ?? []), id])
  const E = julianEaster(y)
  const S0 = E - 49

  // 圣诞期（属上一年的圣诞）
  const prevChristmas = J(y - 1, 12, 25)
  const epiphany = J(y, 1, 6)
  addYalda(prevChristmas, epiphany, sundays, addDay)

  // 主显期
  const denhaSundays: number[] = []
  for (let n = sundayAfter(epiphany); n < S0; n += 7) denhaSundays.push(n)
  const plan = DENHA[Math.max(3, Math.min(8, denhaSundays.length))]
  denhaSundays.forEach((n, i) => sundays.set(n, plan.sundays[i] ?? plan.sundays[plan.sundays.length - 1]))
  const departed = S0 - 2
  const fridays: number[] = []
  for (let n = epiphany + 1; n < departed; n++) {
    if (weekday(n) === 5)
      fridays.push(n)
  }
  // 圣诞落在主日、星期一时主显节在星期五、六，星期五比纪念少一个：照顺序排，放不下的省去
  fridays.forEach((n, i) => plan.fridays[i]?.forEach(id => addDay(n, id)))
  if (departed > epiphany)
    addDay(departed, 'fri-departed')
  if (denhaSundays.length) {
    for (let k = 1; k <= 3; k++) addDay(denhaSundays[0] + k, 'rog-virgins')
  }
  for (let k = 0; k < 4; k++) addDay(E - 69 + k, `nineveh-${k + 1}`)

  // 大斋期
  sundays.set(S0, ['sawma1'])
  for (let w = 2; w <= 6; w++) sundays.set(S0 + 7 * (w - 1), [`sawma${w}`])
  sundays.set(E - 7, ['hosanna'])
  for (const w of [1, 4]) {
    for (let d = 1; d <= 5; d++) addDay(S0 + 7 * (w - 1) + d, `fast-${w}-${d}`)
  }
  for (const w of [2, 3, 5, 6]) addDay(S0 + 7 * (w - 1) + 5, `fast-${w}-5`)
  for (let d = 1; d <= 3; d++) addDay(E - 7 + d, `fast-7-${d}`)
  addDay(E - 3, 'passover')
  addDay(E - 2, 'passion')
  addDay(E - 1, 'sabbath')

  // 复活期
  sundays.set(E, ['easter'])
  for (let d = 1; d <= 4; d++) addDay(E + d, `weeks-${d}`)
  addDay(E + 5, 'confessors')
  sundays.set(E + 7, ['newsunday'])
  addDay(E + 13, 'khananya')
  sundays.set(E + 14, ['qyamta3'])
  addDay(E + 15, 'hurmizd')
  addDay(E + 19, 'shmuni')
  sundays.set(E + 21, ['qyamta4'])
  sundays.set(E + 28, ['qyamta5'])
  sundays.set(E + 35, ['qyamta6'])
  addDay(E + 39, 'ascension')
  sundays.set(E + 42, ['qyamta7'])

  // 宗徒期、夏季期
  sundays.set(E + 49, ['pentecost'])
  addDay(E + 54, 'gold')
  for (let w = 2; w <= 7; w++) sundays.set(E + 49 + 7 * (w - 1), [`shlihe${w}`])
  addDay(E + 96, 'seventy')
  for (let w = 1; w <= 7; w++) sundays.set(E + 98 + 7 * (w - 1), [`qayta${w}`])
  addDay(E + 103, 'sargis')
  addDay(E + 110, 'mari')
  addDay(E + 138, 'shimun')

  // 厄里亚期、十架期、梅瑟期：厄里亚期第四主日落在十字圣架（9/13）后的第一个主日
  const subara1 = sundayOnOrAfter(J(y, 11, 27))
  const qudash1 = subara1 - 28
  const eliya1 = E + 147
  const crossPlus = sundayAfter(J(y, 9, 13))
  const k = (crossPlus - eliya1) / 7
  const before = [[], ['eliya1'], ['eliya1', 'eliya2'], ['eliya1', 'eliya2', 'eliya3'], ['eliya1', 'eliya2', 'eliya3', 'eliya5'], ['eliya1', 'eliya2', 'eliya3', 'eliya5', 'eliya6']][k] ?? []
  // k = 0：十字圣架在厄里亚期第一主日前一周内，第一主日不动，下一主日用第四主日
  const seq = k === 0
    ? ['eliya1', 'eliya4', 'eliya5', 'eliya6', 'eliya7']
    : [...before, 'eliya4', ...['eliya5', 'eliya6', 'eliya7'].filter(id => !before.includes(id))]
  seq.push('mushe1', 'mushe2', 'mushe3', 'mushe4')
  let n = eliya1
  for (const id of seq) {
    if (n >= qudash1)
      break
    sundays.set(n, [id])
    if (id === 'eliya3')
      addDay(n + 5, 'eliya-fri')
    n += 7
  }

  // 祝圣教会期、预报期、圣诞
  for (let w = 1; w <= 4; w++) sundays.set(qudash1 + 7 * (w - 1), [`qudash${w}`])
  addDay(qudash1 + 19, 'augin')
  for (let w = 1; w <= 4; w++) sundays.set(subara1 + 7 * (w - 1), [`subara${w}`])
  const christmas = J(y, 12, 25)
  addYalda(christmas, J(y + 1, 1, 6), sundays, addDay)

  // 固定日期
  for (const [m, d, id] of [[12, 25, 'nativity'], [1, 6, 'epiphany'], [4, 24, 'george'], [5, 15, 'mary-may'], [7, 3, 'tuma'], [8, 1, 'mary-fast'], [8, 6, 'transfig'], [8, 15, 'mary-aug'], [9, 13, 'cross']] as [number, number, string][])
    addDay(J(y, m, d), id)
  // p.282–283 的地方纪念（Kashkul）：固定日期，另有“三月第一个星期三”“十月第一个星期一”
  for (const [m, d, id] of [[4, 15, 'local-shimun'], [7, 15, 'local-quriaqus'], [9, 8, 'local-mary-nativity'], [9, 19, 'local-shalita'], [10, 25, 'local-pithiun'], [11, 1, 'local-cyprian'], [11, 15, 'local-audishu'], [12, 22, 'local-quriaqus-dec']] as [number, number, string][])
    addDay(J(y, m, d), id)
  const firstWeekday = (m: number, wd: number) => J(y, m, 1) + (wd - weekday(J(y, m, 1)) + 7) % 7
  addDay(firstWeekday(3, 3), 'local-giwargis-mar')
  addDay(firstWeekday(10, 1), 'local-giwargis-oct')

  const table = { sundays, days }
  cache.set(y, table)
  return table
}

/** 圣诞期：12/26–1/5 之间的主日是圣诞期第一、第二主日；圣母纪念在第一主日后的星期五（若已到主显节，改在圣诞后第一个星期五）。 */
function addYalda(christmas: number, epiphany: number, sundays: Map<number, string[]>, addDay: (n: number, id: string) => void) {
  const list: number[] = []
  for (let n = sundayAfter(christmas); n < epiphany; n += 7) list.push(n)
  list.forEach((n, i) => sundays.set(n, [`yalda${i + 1}`]))
  if (!list.length)
    return
  const afterFirst = list[0] + 5
  addDay(afterFirst < epiphany ? afterFirst : christmas + ((5 - weekday(christmas) + 7) % 7 || 7), 'fri-mary')
}

// —— 名称 ——

const NUM_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八']
const NUM_EN = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth']
const NUM_SYR = ['', 'ܩܕܡܝܐ', 'ܬܪܝܢܐ', 'ܬܠܝܬܝܐ', 'ܪܒܝܥܝܐ', 'ܚܡܝܫܝܐ', 'ܫܬܝܬܝܐ', 'ܫܒܝܥܝܐ', 'ܬܡܝܢܝܐ']
const WEEKDAY_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const WEEKDAY_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const WEEKDAY_SYR = ['ܚܕܒܫܒܐ', 'ܬܪܝܢܒܫܒܐ', 'ܬܠܬܒܫܒܐ', 'ܐܪܒܥܒܫܒܐ', 'ܚܡܫܒܫܒܐ', 'ܥܪܘܒܬܐ', 'ܫܒܬܐ']

const SEASON_OF: Record<string, ChaldeanSeason> = { subara: 'subara', yalda: 'yalda', denha: 'denha', sawma: 'sawma', hosanna: 'sawma', easter: 'qyamta', newsunday: 'qyamta', qyamta: 'qyamta', pentecost: 'shlihe', shlihe: 'shlihe', qayta: 'qayta', eliya: 'eliya', mushe: 'mushe', qudash: 'qudash' }

/** 主日经文 id → 季期与第几主日（“hosanna”= 大斋期第七、“easter”= 复活期第一、“newsunday”= 第二、“pentecost”= 宗徒期第一）。 */
function sundayPlace(id: string): { season: ChaldeanSeason, week: number } {
  const special: Record<string, [ChaldeanSeason, number]> = { hosanna: ['sawma', 7], easter: ['qyamta', 1], newsunday: ['qyamta', 2], pentecost: ['shlihe', 1] }
  if (special[id])
    return { season: special[id][0], week: special[id][1] }
  const m = /^([a-z]+)(\d)$/.exec(id)!
  return { season: SEASON_OF[m[1]], week: Number(m[2]) }
}

function names(season: ChaldeanSeason, weeks: number[], sliba: number | undefined, wd: number, sunday: boolean) {
  const s = CHALDEAN_SEASONS[season]
  const numZh = weeks.map(w => NUM_ZH[w]).join('、')
  const numEn = weeks.map(w => NUM_EN[w]).join(' and ')
  if (sunday) {
    const zh = `${s.zh}第${numZh}主日`
    const en = `${numEn} Sunday${weeks.length > 1 ? 's' : ''} of ${s.en}`
    const syr = weeks.map(w => `${WEEKDAY_SYR[0]} ${NUM_SYR[w]} ܕ${s.syr}`).join(' · ')
    if (sliba)
      return { zh: `${zh}（${SLIBA.zh}第${NUM_ZH[sliba]}主日）`, en: `${en} (${NUM_EN[sliba]} of the ${SLIBA.en})`, syr: `${syr} · ${WEEKDAY_SYR[0]} ${NUM_SYR[sliba]} ܕ${SLIBA.syr}` }
    return { zh, en, syr }
  }
  const syr = `${WEEKDAY_SYR[wd]} · ${s.syr}`
  if (!weeks[0])
    return { zh: `${s.zh} ${WEEKDAY_ZH[wd]}`, en: `${WEEKDAY_EN[wd]}, ${s.en}`, syr }
  return { zh: `${s.zh}第${numZh}周${sliba ? `（${SLIBA.zh}第${NUM_ZH[sliba]}周）` : ''} ${WEEKDAY_ZH[wd]}`, en: `${WEEKDAY_EN[wd]}, ${numEn} Week of ${s.en}`, syr }
}

// —— 读经：书名换成中文（思高本简称） ——

const BOOK_ZH: Record<string, string> = {
  'Gen': '创', 'Exod': '出', 'Lev': '肋', 'Num': '户', 'Deut': '申', 'Josh': '苏', 'Judg': '民', '1 Sam': '撒上', '1 Kgs': '列上', '2 Kgs': '列下',
  'Isa': '依', 'Jer': '耶', 'Lam': '哀', 'Ezek': '则', 'Dan': '达', 'Joel': '岳', 'Amos': '亚', 'Jonah': '纳', 'Mic': '米', 'Hab': '哈', 'Zech': '匝', 'Sir': '德',
  'Matt': '玛', 'Mark': '谷', 'Luke': '路', 'John': '若', 'Acts': '宗', 'Rom': '罗', '1 Cor': '格前', '2 Cor': '格后', 'Gal': '迦', 'Eph': '弗', 'Phil': '斐', 'Col': '哥',
  '1 Thess': '得前', '2 Thess': '得后', '1 Tim': '弟前', '2 Tim': '弟后', 'Titus': '铎', 'Heb': '希',
}

function refZh(ref: string): string {
  return ref
    .replace(/(\d+):end/g, '$1章末')
    .replace(/-end/g, '至章末')
    .replace(/(\d)-(\d+章末)/g, '$1至$2')
    .replace(/-/g, '–')
}

/** “Isa 7:10-16; 9:1-4, 6-8; Mic 4:1-5:6” → “依 7:10–16；9:1–4, 6–8；米 4:1–5:6” */
export function lessonZh(text: string): string {
  if (!text)
    return ''
  return text.split('; ').map((part) => {
    if (part.startsWith('Song of the Three Children'))
      return `三圣童歌 ${refZh(part.replace('Song of the Three Children ', ''))}节`
    const m = /^((?:[12] )?[A-Z][a-z]+) (.+)$/.exec(part)
    if (m && BOOK_ZH[m[1]])
      return `${BOOK_ZH[m[1]]} ${refZh(m[2])}`
    return refZh(part)
  }).join('；')
}

function lessonsOf(proper: EsProper): string[] | undefined {
  const source = typeof proper.lessons === 'string' ? ES_PROPERS[proper.lessons]?.lessons : proper.lessons
  return Array.isArray(source) ? source.map(lessonZh) : undefined
}

// —— 当日 ——

/** 当日的东叙利亚传统礼仪日。date 为公历 “YYYY-MM-DD”。 */
export function eastSyriacDay(date: string): EsDay {
  const [gy, gm, gd] = date.split('-').map(Number)
  const n = gregorianToJdn(gy, gm, gd)
  const [jy, jm, jd] = jdnToJulian(n)
  const wd = weekday(n)
  const table = yearTable(jy)
  const prev = yearTable(jy - 1)

  // 本周的主日（含当天）用哪台经文，决定季期与第几周
  const lastSunday = n - wd
  const sundayIds = table.sundays.get(lastSunday) ?? prev.sundays.get(lastSunday)
  let season: ChaldeanSeason
  let weeks: number[]
  let sliba: number | undefined
  if (sundayIds) {
    const places = sundayIds.map(sundayPlace)
    season = places[0].season
    weeks = places.map(p => p.week)
    if (season === 'eliya' && weeks[0] >= 4)
      sliba = weeks[0] - 3
  }
  else {
    // 主显节到主显期第一主日之间、圣诞到圣诞期第一主日之间：第 0 周
    season = jm === 1 && jd >= 6 ? 'denha' : 'yalda'
    weeks = [0]
  }
  // 圣诞当天到下一个主日之前、主显节当天到下一个主日之前，季期以节日为准
  const christmas = J(jy, 12, 25)
  if (n >= christmas && n < sundayAfter(christmas)) {
    season = 'yalda'
    weeks = [0]
    sliba = undefined
  }
  const epiphany = J(jy, 1, 6)
  if (n >= epiphany && n < sundayAfter(epiphany)) {
    season = 'denha'
    weeks = [0]
  }
  const isSunday = wd === 0 && weeks[0] > 0
  const dayName = names(season, weeks, sliba, wd, isSunday)

  // 当日的专用日：主日经文（圣枝、复活、新主日等有自己的名字）、平日专用日（星期五纪念、大斋平日等）、固定日期。
  // 读经的标题：专用日有名字用名字；没有名字的主日用“某期第几主日”（合并的主日各写各的），平日用当日名称
  const items: EsItem[] = []
  const readings: EsReading[] = []
  const take = (id: string, fallback: string) => {
    const p = ES_PROPERS[id]
    if (!p)
      return
    if (p.zh)
      items.push({ id, zh: p.zh, syr: p.syr, en: p.en, rank: p.rank, ...(p.kashkul ? { kashkul: true } : {}), ...(p.local ? { local: true } : {}), ...(p.note ? { note: p.note } : {}) })
    const lessons = lessonsOf(p)
    if (lessons)
      readings.push({ zh: p.zh || fallback, lessons })
  }
  if (isSunday) {
    for (const id of sundayIds ?? []) take(id, names(season, [sundayPlace(id).week], sliba, 0, true).zh)
  }
  for (const id of table.days.get(n) ?? []) take(id, dayName.zh)
  const ORDER: Record<EsRank, number> = { 主节: 0, '': 1, 纪念: 2 }
  const order = (x: EsItem) => x.local ? 3 : ORDER[x.rank]
  items.sort((a, b) => order(a) - order(b))
  return {
    season,
    week: weeks[0],
    ...(sliba ? { sliba } : {}),
    isSunday,
    julian: `${jm}月${jd}日`,
    dayZh: dayName.zh,
    daySyr: dayName.syr,
    dayEn: dayName.en,
    items,
    readings,
  }
}

export const ES_READING_LABELS = ['法律书', '先知书', '宗徒大事录', '宗徒书信', '福音']
