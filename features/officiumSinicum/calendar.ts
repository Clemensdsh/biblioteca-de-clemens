// /officium-sinicum/（圣教日课）的日期规则。
// 礼仪季节按 1962 年礼规（复活节推算）；《周年瞻礼经》各篇的日期取自该书卷首目录（pages/annual-feasts/index.md
// “週年瞻禮經目錄”）。当日的 1962 年礼标题另由 features/dies/oldRite.ts 取（officium-engine），只作页首显示。

/** YYYY-MM-DD → UTC date (so day arithmetic has no DST issues) */
export function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function formatDate(day: Date): string {
  return day.toISOString().slice(0, 10)
}

export function addDays(date: string, n: number): string {
  const day = parseDate(date)
  day.setUTCDate(day.getUTCDate() + n)
  return formatDate(day)
}

/** Gregorian Easter Sunday (anonymous algorithm) */
export function easter(year: number): string {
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
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function daysBetween(from: string, to: string): number {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86400000)
}

/** 0 = 主日, 1 = 瞻礼二 … 6 = 瞻礼七 */
export function weekday(date: string): number {
  return parseDate(date).getUTCDay()
}

export const WEEKDAY_ZH = ['主日', '瞻礼二', '瞻礼三', '瞻礼四', '瞻礼五', '瞻礼六', '瞻礼七']

export interface Season {
  /** days from Easter Sunday of the same year (negative before Easter) */
  fromEaster: number
  /** 四旬期：圣灰瞻礼四至圣周六 */
  lent: boolean
  /** 复活时节（念《圣母喜乐经》）：复活主日至圣神降临后瞻礼七（1962 年礼规） */
  paschal: boolean
  /** 将临期：将临第一主日至圣诞前夕 */
  advent: boolean
  /** 《圣灰经》：圣灰瞻礼念起，至圣枝瞻礼前夕止（《要经汇集》） */
  ashes: boolean
  /** 《圣枝经》：圣枝瞻礼念起，至受难前夕止 */
  palms: boolean
}

export function firstAdventSunday(year: number): string {
  // the Sunday on or before 12-03 … i.e. the fourth Sunday before Christmas
  const christmas = `${year}-12-25`
  const back = weekday(christmas) === 0 ? 28 : 21 + weekday(christmas)
  return addDays(christmas, -back)
}

export function seasonOf(date: string): Season {
  const year = parseDate(date).getUTCFullYear()
  const fromEaster = daysBetween(easter(year), date)
  return {
    fromEaster,
    lent: fromEaster >= -46 && fromEaster <= -1,
    paschal: fromEaster >= 0 && fromEaster <= 55,
    advent: date >= firstAdventSunday(year) && date <= `${year}-12-24`,
    ashes: fromEaster >= -46 && fromEaster <= -8,
    palms: fromEaster >= -7 && fromEaster <= -3,
  }
}

// ---- 玫瑰经：传统十五端的星期分配（1962 年前后通行）；主日随时节 ----
export type MysterySet = '欢喜' | '光明' | '痛苦' | '荣福'
export const MYSTERY_SETS: MysterySet[] = ['欢喜', '光明', '痛苦', '荣福']

export function mysteriesFor(date: string): MysterySet {
  const wd = weekday(date)
  if (wd === 1 || wd === 4)
    return '欢喜'
  if (wd === 2 || wd === 5)
    return '痛苦'
  if (wd === 3 || wd === 6)
    return '荣福'
  // 主日：将临期至四旬期前念欢喜，四旬期念痛苦，复活至将临前念荣福
  const s = seasonOf(date)
  if (s.lent)
    return '痛苦'
  if (s.advent || date.slice(5) >= '12-25' || s.fromEaster < -46)
    return '欢喜'
  return '荣福'
}

// ---- 七日祷文（《要经汇集》“主日经瞻礼祷文”）：书中 8 篇的序号 ----
/** 0 主日 1 瞻礼二 2 瞻礼三 3 瞻礼四 4 瞻礼五 5 瞻礼六（四旬期外） 6 瞻礼六（四旬期） 7 瞻礼七 */
export function weeklyIndexFor(date: string): number {
  const wd = weekday(date)
  if (wd === 5)
    return seasonOf(date).lent ? 6 : 5
  return wd === 6 ? 7 : wd
}

// ---- 《周年瞻礼经》：按该书目录的日期 ----
export interface AnnualMatch {
  /** 篇名（与站内录文 ## 标题一致，繁体） */
  title: string
  /** 说明：书中未注日期而按某规则配的、1962 年历已无此瞻礼的、地方瞻礼等 */
  note?: string
  /** 书中“临期更易”的一组经文：从标题 group 起、到标题 until 前，只留标题 keep 一篇（如诸圣宗徒各自的祝文） */
  branch?: { group: string, until: string, keep: string }
  /** 按书中小字当日不念的几篇（标题） */
  omit?: string[]
  /** 书中小字要求从另一篇移来加念的经文：section 篇的标题 heading 一段（不写 heading 则取该篇第一个标题起的全部），插在本篇标题 before 之前 */
  insert?: { section: string, heading?: string, before: string }
}

/** 宗徒瞻礼（1962 年历）→ 《周年瞻礼经》“諸聖宗徒”篇末各宗徒祝文的标题 */
const APOSTLE_PRAYER: Record<string, string> = {
  '02-24': '聖瑪弟亞宗徒祝文',
  '05-11': '聖斐理伯雅各伯二位宗徒祝文',
  '06-29': '聖伯多祿保祿二位宗徒祝文',
  '07-25': '聖雅各伯宗徒祝文',
  '08-24': '聖巴爾多祿茂宗徒祝文',
  '09-21': '聖史瑪竇宗徒祝文',
  '10-28': '聖西滿達陡二位宗徒祝文',
  '11-30': '聖安德肋宗徒祝文',
  '12-21': '聖多默宗徒祝文',
  '12-27': '聖史若望宗徒祝文',
}

const LOCAL = '中国地方瞻礼（不在 1962 年普世礼历中）'

const FIXED: Record<string, AnnualMatch[]> = {
  '01-01': [{ title: '立耶穌聖名' }],
  '01-06': [{ title: '三王來朝' }],
  '02-02': [{ title: '聖母獻耶穌於主堂' }],
  '02-11': [{ title: '無玷聖母降現露德' }],
  '02-18': [{ title: '眞福文主教伯多祿與若瑟張大鵬等致命', note: LOCAL }],
  '03-19': [{ title: '大聖若瑟' }],
  '03-25': [{ title: '聖母領報' }],
  // 聖史瑪爾谷篇首小字：“係與大祈禱瞻禮同日、念大祈禱瞻禮經、在七祈求前加念”
  '04-25': [{ title: '大祈禱', note: '聖史瑪爾谷同日：书中注“念大祈禱瞻禮經、在七祈求前加念”聖史瑪爾谷诸经', insert: { section: '聖史瑪爾谷', before: '七祈求' } }, { title: '聖史瑪爾谷' }],
  '05-03': [{ title: '尋獲十字聖架', note: '1960 年礼规已取消此瞻礼' }],
  '05-16': [{ title: '聖若望臬玻莫', note: '不在 1962 年普世礼历中' }],
  '05-24': [{ title: '聖母進教之佑', note: '不在 1962 年普世礼历中' }],
  '05-31': [{ title: '諸寵中保中華聖母', note: '中国地方瞻礼：1941 年教宗庇护十二世准定每年五月三十一日（1973 年后改在五月第二主日前的瞻礼七）；书中未注日期' }],
  '06-21': [{ title: '聖類思公撒格' }],
  '06-24': [{ title: '聖若翰保弟斯大誕日' }],
  '07-01': [{ title: '耶穌寶血' }],
  '07-02': [{ title: '聖母往見聖婦依撒伯爾' }],
  '07-16': [{ title: '聖衣會本瞻禮' }],
  '07-19': [{ title: '聖味增爵' }],
  '07-26': [{ title: '聖婦亞納' }],
  '07-31': [{ title: '聖依納爵' }],
  '08-05': [{ title: '建聖母雪地殿' }],
  '08-06': [{ title: '耶穌顯聖容' }],
  '08-10': [{ title: '聖老楞佐致命' }],
  '08-15': [{ title: '聖母升天' }],
  '08-16': [{ title: '聖若亞敬' }],
  '08-22': [{ title: '聖母聖心' }],
  '09-08': [{ title: '聖母聖誕' }],
  '09-12': [{ title: '讚頌聖母聖名' }],
  '09-14': [{ title: '光榮十字聖架' }],
  '09-15': [{ title: '聖母七苦' }],
  '09-29': [{ title: '建聖彌額爾大天神殿' }],
  '10-02': [{ title: '護守天神' }],
  '10-03': [{ title: '聖女嬰孩耶穌德肋撒' }],
  '10-04': [{ title: '聖五傷方濟各' }],
  '10-07': [{ title: '聖母玫瑰' }],
  '10-11': [{ title: '聖母爲天主之母' }], // 不在主日时不念“向聖母瑪利亞誦”：见 annualFor
  '10-18': [{ title: '聖史路加' }],
  '11-01': [{ title: '諸聖瞻禮' }],
  '11-13': [{ title: '聖達尼老各斯加' }],
  '11-21': [{ title: '獻聖母於主堂' }],
  '11-24': [{ title: '眞福嘉俾阨爾杜弗來斯徐主教與趙奧斯定等致命', note: LOCAL }],
  '12-03': [{ title: '聖方濟各沙勿畧' }],
  '12-08': [{ title: '聖母無原罪始胎' }],
  '12-25': [{ title: '耶穌聖誕子時瞻禮' }, { title: '耶穌聖誕昧爽瞻禮' }, { title: '耶穌聖誕瞻天明禮' }],
  '12-26': [{ title: '聖斯德望首先致命' }],
  '12-28': [{ title: '諸聖嬰孩致命' }],
  '12-31': [{ title: '聖西爾物斯德肋' }],
}

/** 1962 年历的宗徒瞻礼。《周年瞻礼经》的“諸聖宗徒”书中未注日期，配在这些日子 */
const APOSTLES = ['02-24', '05-11', '06-29', '07-25', '08-24', '09-21', '10-28', '11-30', '12-21', '12-27']

/** 从 2 月 24 日起，闰年宗徒瑪弟亞瞻礼在 2 月 25 日（1962 年礼规） */
function apostleDays(year: number): string[] {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  return APOSTLES.map(md => (md === '02-24' && leap ? '02-25' : md))
}

function nthSunday(year: number, month: number, n: number): string {
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  return addDays(first, ((7 - weekday(first)) % 7) + 7 * (n - 1))
}

function lastSunday(year: number, month: number): string {
  const lastDay = addDays(`${year}-${String(month + 1).padStart(2, '0')}-01`, -1)
  return addDays(lastDay, -weekday(lastDay))
}

/** 按书中目录的日期配篇（1962 年礼历取不到时的退路；地方瞻礼与已取消的瞻礼也用它） */
export function bookAnnual(date: string): AnnualMatch[] {
  const year = parseDate(date).getUTCFullYear()
  const md = date.slice(5)
  const e = (n: number) => addDays(easter(year), n)
  const out: AnnualMatch[] = []

  // 復活節前後
  const movable: [string, AnnualMatch][] = [
    [e(-46), { title: '聖灰禮儀' }],
    [e(-9), { title: '聖母痛苦' }],
    [e(-7), { title: '聖枝禮儀' }],
    [e(-3), { title: '建定聖體大禮' }],
    [e(-2), { title: '耶穌受難' }],
    [e(-1), { title: '望復活' }],
    [e(0), { title: '耶穌復活' }],
    [e(1), { title: '耶穌復活第一副瞻禮' }],
    [e(2), { title: '耶穌復活第二副瞻禮' }],
    [e(17), { title: '若瑟主保', note: '按 1962 年以前的礼历：复活后第二主日之瞻礼四（书中目录）；1956 年改为五月一日大圣若瑟劳工' }],
    [e(36), { title: '三天祈禱' }],
    [e(37), { title: '三天祈禱' }],
    [e(38), { title: '三天祈禱' }],
    [e(39), { title: '耶穌升天' }],
    [e(49), { title: '聖神降臨' }],
    [e(50), { title: '聖神降臨第一副瞻禮' }],
    [e(51), { title: '聖神降臨第二副瞻禮' }],
    [e(56), { title: '天主聖三' }],
    [e(60), { title: '耶穌聖體' }],
    [e(68), { title: '耶穌聖心' }],
  ]
  for (const [day, match] of movable) {
    if (day === date)
      out.push(match)
  }
  // 封齋內瞻禮六（圣灰礼仪后至圣周前的瞻礼六；書中篇名“聖灰內瞻禮六誦”）
  const s = seasonOf(date)
  if (weekday(date) === 5 && s.fromEaster >= -44 && s.fromEaster <= -9)
    out.push({ title: '聖灰內瞻禮六誦' })

  // 恭敬耶穌聖名：一月二日至五日间的主日，无则一月二日（1962 年礼规）
  const nameSunday = [2, 3, 4, 5].map(d => `${year}-01-0${d}`).find(d => weekday(d) === 0)
  if (date === (nameSunday ?? `${year}-01-02`))
    out.push({ title: '恭敬耶穌聖名' })
  // 恭敬聖家：三王来朝后之主日
  if (date === addDays(`${year}-01-06`, 7 - weekday(`${year}-01-06`)))
    out.push({ title: '恭敬聖家' })
  // 耶穌君王：十月末主日
  if (date === lastSunday(year, 10))
    out.push({ title: '耶穌君王' })
  // 聖母主保：十一月第三主日（書中目录如此）
  if (date === nthSunday(year, 11, 3))
    out.push({ title: '聖母主保', note: '不在 1962 年普世礼历中' })
  // 追思已亡：十一月二日，逢主日移至三日（1962 年礼规）
  const souls = weekday(`${year}-11-02`) === 0 ? `${year}-11-03` : `${year}-11-02`
  if (date === souls)
    out.push({ title: '追思已亡諸信友' })

  const sunday = weekday(date) === 0
  for (const match of FIXED[md] ?? []) {
    // 聖母爲天主之母：“向聖母瑪利亞誦”下注“瞻禮不在主日不念”
    if (match.title === '聖母爲天主之母' && !sunday)
      out.push({ ...match, omit: ['向聖母瑪利亞誦'] })
    // 聖母七苦：“若在主日、仍念主日瞻禮經、惟在七祈求前、加念聖母刺心七苦經”
    else if (match.title === '聖母七苦' && sunday)
      out.push({ title: '主日經', note: '聖母七苦遇主日：书中注“仍念主日瞻禮經、惟在七祈求前、加念聖母刺心七苦經”', insert: { section: '聖母七苦', heading: '聖母刺心七苦經', before: '七祈求' } }, match)
    else
      out.push(match)
  }
  const apostleIndex = apostleDays(year).indexOf(md)
  if (apostleIndex >= 0) {
    const keep = APOSTLE_PRAYER[APOSTLES[apostleIndex]]
    out.push({
      title: '諸聖宗徒',
      note: `书中未注日期，按 1962 年历的宗徒瞻礼配；篇末诸祝文“臨期更易、不當全念”，只留${keep.replace(/祝文$/, '')}一篇${md === '12-27' ? '；聖若望宗徒日不念致命誦' : ''}`,
      branch: { group: '諸聖宗徒祝文', until: '七祈求', keep },
      ...(md === '12-27' ? { omit: ['向爲道致命聖人誦'] } : {}),
    })
  }
  if (sunday && !out.some(m => m.title === '主日經'))
    out.push({ title: '主日經' })
  return out
}

// ---- 按 1962 年礼历（officium-engine 的当日礼仪日）配篇：移期、主日压过瞻礼等都随礼历 ----

/** 当日的 1962 年礼：拉丁标题（不带等级）与中文纪念（features/dies/oldRite.ts 的 OldRiteDay） */
export interface RiteDay {
  title: string
  commemorationsZh?: string[]
}

/** 1962 年礼历中有的瞻礼：la 对当日拉丁标题，zh 对当日纪念（只作纪念时列为次选） */
const RITE: { title: string, la: RegExp, zh?: RegExp }[] = [
  { title: '立耶穌聖名', la: /^Die Octavæ Nativitatis Domini/ },
  { title: '恭敬耶穌聖名', la: /Nominis Jesu/ },
  { title: '三王來朝', la: /^In Epiphania Domini/ },
  { title: '恭敬聖家', la: /Familiæ Jesu/ },
  { title: '聖母獻耶穌於主堂', la: /Purificatione/ },
  { title: '無玷聖母降現露德', la: /Apparitione Beatæ/, zh: /显现于露德/ },
  { title: '聖灰禮儀', la: /IV Cinerum/ },
  { title: '大聖若瑟', la: /^S\. Joseph Sponsi/ },
  { title: '聖母領報', la: /Annuntiatione/ },
  { title: '聖枝禮儀', la: /in Palmis/ },
  { title: '建定聖體大禮', la: /in Cena Domini/ },
  { title: '耶穌受難', la: /in Passione et Morte/ },
  { title: '望復活', la: /^Sabbato Sancto/ },
  { title: '耶穌復活', la: /^Dominica Resurrectionis/ },
  { title: '耶穌復活第一副瞻禮', la: /^Die II infra octavam Paschæ/ },
  { title: '耶穌復活第二副瞻禮', la: /^Die III infra octavam Paschæ/ },
  { title: '聖史瑪爾谷', la: /S\. Marci Evangelistæ/, zh: /马尔谷圣史/ },
  { title: '耶穌升天', la: /^In Ascensione Domini/ },
  { title: '聖神降臨', la: /^Dominica Pentecostes/ },
  { title: '聖神降臨第一副瞻禮', la: /^Die II infra octavam Pentecostes/ },
  { title: '聖神降臨第二副瞻禮', la: /^Die III infra octavam Pentecostes/ },
  { title: '天主聖三', la: /Trinitatis/ },
  { title: '耶穌聖體', la: /Corporis Christi/ },
  { title: '耶穌聖心', la: /Cordis Domini/ },
  { title: '聖類思公撒格', la: /Aloisii/ },
  { title: '聖若翰保弟斯大誕日', la: /^In Nativitate S\. Joannis Baptistæ/ },
  { title: '耶穌寶血', la: /Sanguinis Domini/ },
  { title: '聖母往見聖婦依撒伯爾', la: /Visitatione/ },
  { title: '聖衣會本瞻禮', la: /Monte Carmelo/, zh: /圣衣/ },
  { title: '聖味增爵', la: /Vincentii a Paulo/ },
  { title: '聖婦亞納', la: /^S\. Annæ/, zh: /圣妇亚纳/ },
  { title: '聖依納爵', la: /^S\. Ignatii Confessoris/, zh: /依纳爵罗耀拉/ },
  { title: '建聖母雪地殿', la: /ad Nives/, zh: /雪地殿/ },
  { title: '耶穌顯聖容', la: /Transfiguratione/ },
  { title: '聖老楞佐致命', la: /^S\. Laurentii Martyris/ },
  { title: '聖母升天', la: /^In Assumptione/ },
  { title: '聖若亞敬', la: /Joachim/, zh: /若亚敬/ },
  { title: '聖母聖心', la: /Immaculati Cordis/, zh: /圣母无玷圣心/ },
  { title: '聖母聖誕', la: /^In Nativitate Beatæ Mariæ/ },
  { title: '讚頌聖母聖名', la: /Nominis Beatæ Mariæ/, zh: /圣母圣名/ },
  { title: '光榮十字聖架', la: /Exaltatione/ },
  { title: '聖母七苦', la: /Septem Dolorum/, zh: /圣母七苦/ },
  { title: '建聖彌額爾大天神殿', la: /Dedicatione S\. Michaëlis/ },
  { title: '護守天神', la: /Angelorum Custodum/, zh: /护守天神/ },
  { title: '聖女嬰孩耶穌德肋撒', la: /Jesu Infante/, zh: /婴孩耶稣/ },
  { title: '聖五傷方濟各', la: /^S\. Francisci Confessoris/ },
  { title: '聖母玫瑰', la: /a Rosario/, zh: /圣母玫瑰/ },
  { title: '聖母爲天主之母', la: /Maternitat/, zh: /圣母天主之母/ },
  { title: '聖史路加', la: /S\. Lucæ/, zh: /路加圣史/ },
  { title: '耶穌君王', la: /Christi Regis/ },
  { title: '諸聖瞻禮', la: /^Omnium Sanctorum/ },
  { title: '追思已亡諸信友', la: /Fidelium Defunctorum/ },
  { title: '獻聖母於主堂', la: /Præsentatione Beatæ/ },
  { title: '聖方濟各沙勿畧', la: /Xaverii/, zh: /沙勿略/ },
  { title: '聖母無原罪始胎', la: /Conceptione Immaculata/ },
  { title: '耶穌聖誕子時瞻禮', la: /^In Nativitate Domini/ },
  { title: '耶穌聖誕昧爽瞻禮', la: /^In Nativitate Domini/ },
  { title: '耶穌聖誕瞻天明禮', la: /^In Nativitate Domini/ },
  { title: '聖斯德望首先致命', la: /Stephani Protomartyris/, zh: /斯德望首先/ },
  { title: '諸聖嬰孩致命', la: /Innocentium/, zh: /诸圣婴孩/ },
  { title: '聖西爾物斯德肋', la: /Silvestri Papæ/, zh: /西物斯德教宗/ },
]

/** 宗徒瞻礼（用“諸聖宗徒”篇，只留各自祝文） */
const APOSTLE_RITE: { la: RegExp, zh: RegExp, keep: string }[] = [
  { la: /Matthiæ Apostoli/, zh: /玛弟亚宗徒/, keep: '聖瑪弟亞宗徒祝文' },
  { la: /Philippi et Jacobi/, zh: /斐理伯圣雅各伯/, keep: '聖斐理伯雅各伯二位宗徒祝文' },
  { la: /^SS?\. Apostolorum Petri et Pauli/, zh: /^圣伯多禄圣保禄二位宗徒/, keep: '聖伯多祿保祿二位宗徒祝文' },
  { la: /^S\. Jacobi Apostoli/, zh: /长雅各伯宗徒/, keep: '聖雅各伯宗徒祝文' },
  { la: /Bartholomæi/, zh: /巴尔多禄茂宗徒/, keep: '聖巴爾多祿茂宗徒祝文' },
  { la: /Matthæi Apostoli/, zh: /玛窦宗徒/, keep: '聖史瑪竇宗徒祝文' },
  { la: /Simonis et Judæ/, zh: /西满圣达陡/, keep: '聖西滿達陡二位宗徒祝文' },
  { la: /^S\. Andreæ Apostoli/, zh: /安德肋宗徒/, keep: '聖安德肋宗徒祝文' },
  { la: /^S\. Thomæ Apostoli/, zh: /^圣多默宗徒/, keep: '聖多默宗徒祝文' },
  { la: /^S\. Joannis Apostoli/, zh: /若望宗徒兼圣史/, keep: '聖史若望宗徒祝文' },
]

/** 不靠礼历标题、按书中规则配的篇（礼历标题里不出现）：照 bookAnnual 取 */
const BY_RULE = new Set(['聖灰內瞻禮六誦', '聖母痛苦', '三天祈禱', '大祈禱', '主日經'])
/** 1962 年普世礼历中没有的（地方瞻礼、已取消的）：照书中日期 */
const NOT_1962 = new Set(['眞福文主教伯多祿與若瑟張大鵬等致命', '若瑟主保', '尋獲十字聖架', '聖若望臬玻莫', '聖母進教之佑', '諸寵中保中華聖母', '聖達尼老各斯加', '聖母主保', '眞福嘉俾阨爾杜弗來斯徐主教與趙奧斯定等致命'])

const COMMEMORATED = '1962 年礼历本日只作纪念'

/**
 * 当日可念的《周年瞻礼经》篇目。给了 1962 年礼（rite），书中在 1962 年历里有的瞻礼就按礼历的当日瞻礼配（含移期；
 * 本日只作纪念的列为次选）；不给时（礼历取不到）退回按书中日期。顺序：当日瞻礼、纪念、按书中规则的、地方瞻礼、主日经。
 */
export function annualFor(date: string, rite?: RiteDay): AnnualMatch[] {
  if (!rite)
    return bookAnnual(date)
  const sunday = weekday(date) === 0
  const fromEaster = seasonOf(date).fromEaster
  const comms = rite.commemorationsZh ?? []
  const commemorated = (zh?: RegExp) => Boolean(zh && comms.some(c => zh.test(c)))
  const primary: AnnualMatch[] = []
  const secondary: AnnualMatch[] = []

  for (const r of RITE) {
    // 苦难周瞻礼六的纪念也叫“圣母七苦”，书中这天用“聖母痛苦”篇（由规则配）
    if (r.title === '聖母七苦' && fromEaster === -9)
      continue
    if (r.la.test(rite.title))
      primary.push({ title: r.title })
    else if (commemorated(r.zh))
      secondary.push({ title: r.title, note: COMMEMORATED })
  }
  for (const a of APOSTLE_RITE) {
    const isDay = a.la.test(rite.title)
    if (!isDay && !commemorated(a.zh))
      continue
    const john = a.keep === '聖史若望宗徒祝文'
    const match: AnnualMatch = {
      title: '諸聖宗徒',
      note: `${isDay ? '' : `${COMMEMORATED}；`}篇末诸祝文“臨期更易、不當全念”，只留${a.keep.replace(/祝文$/, '')}一篇${john ? '；聖若望宗徒日不念致命誦' : ''}`,
      branch: { group: '諸聖宗徒祝文', until: '七祈求', keep: a.keep },
      ...(john ? { omit: ['向爲道致命聖人誦'] } : {}),
    }
    ;(isDay ? primary : secondary).push(match)
  }

  const book = bookAnnual(date)
  const byRule = book.filter(m => BY_RULE.has(m.title) && m.title !== '主日經')
  const local = book.filter(m => NOT_1962.has(m.title))
  const out = [...primary, ...secondary, ...byRule, ...local]

  // 书中小字的取舍
  const result: AnnualMatch[] = []
  for (const m of out) {
    if (m.title === '聖母爲天主之母' && !sunday)
      result.push({ ...m, omit: ['向聖母瑪利亞誦'] })
    else if (m.title === '聖母七苦' && sunday)
      result.push({ title: '主日經', note: '聖母七苦遇主日：书中注“仍念主日瞻禮經、惟在七祈求前、加念聖母刺心七苦經”', insert: { section: '聖母七苦', heading: '聖母刺心七苦經', before: '七祈求' } }, m)
    else if (m.title === '大祈禱')
      result.push(out.some(x => x.title === '聖史瑪爾谷')
        ? { title: m.title, note: '聖史瑪爾谷同日：书中注“念大祈禱瞻禮經、在七祈求前加念”聖史瑪爾谷诸经', insert: { section: '聖史瑪爾谷', before: '七祈求' } }
        : { title: m.title })
    else
      result.push(m)
  }
  // 大祈禱若与聖史瑪爾谷同日，大祈禱居首
  const litany = result.findIndex(m => m.title === '大祈禱' && m.insert)
  if (litany > 0)
    result.unshift(...result.splice(litany, 1))
  if (sunday && !result.some(m => m.title === '主日經'))
    result.push({ title: '主日經' })
  // 主日压过瞻礼（当日没有书中对应的瞻礼）：主日经居首
  const sundayPrayers = result.findIndex(m => m.title === '主日經')
  if (sunday && primary.length === 0 && sundayPrayers > 0)
    result.unshift(...result.splice(sundayPrayers, 1))
  return result
}

// ---- 罢工瞻礼（须守的瞻礼日，主日之外）：苦路书中规定“凡遇罢工瞻礼之日……均当念苦路经” ----
/** 1924 年中国全国主教会议所定：圣诞、三王来朝、大圣若瑟、耶稣升天、圣母升天、诸圣、圣母无原罪始胎 */
const HOLY_DAYS_CHINA_1924 = [/^In Nativitate Domini/, /^In Epiphania Domini/, /^S\. Joseph Sponsi/, /^In Ascensione Domini/, /^In Assumptione/, /^Omnium Sanctorum/, /Conceptione Immaculata/]

export function isHolyDayOfObligation(rite?: RiteDay): boolean {
  return Boolean(rite && HOLY_DAYS_CHINA_1924.some(re => re.test(rite.title)))
}
