// 瞻礼单页“加色丁礼”一行：按加色丁宗主教公署年历的规则在浏览器里推算，不发请求。
// 规则来源与核对见 docs/status/dies.md「加色丁礼」：季期规则取自底特律加色丁教区的说明，
// 每个主日的名称已与 2026 年宗主教公署年历逐个核对；移动节日与 2021、2026 两年年历都对得上的才收。
// 现代圣人纪念由宗主教公署每年分派日期，没有规则，这里不收。
// 中文名称：罗马礼现行通用历里有同一节日的，用站内罗马礼一行的名称（GCatholic 中文通用历，
// features/liturgiaHorarum/celebrationNamesZh.json；台湾特有的译法不用，如圣义范、花地玛）；只有 1962 年礼有的，用站内 1962 一行的名称
// （features/officium1962/engine/zh/headings-dict.ts）；都没有的站内自译。均非加色丁礼的法定译名。
// 平日写“星期几”，与罗马礼一行一致。英文取自 2026 年历英文版（略作整理）。页面中文、叙利亚语、英文三语对照。

export type ChaldeanSeason = 'subara' | 'yalda' | 'denha' | 'sawma' | 'qyamta' | 'shlihe' | 'qayta' | 'eliya' | 'mushe' | 'qudash'

// 叙利亚语：只写有传统叙利亚语名称的（季期、主节、东叙利亚原有的星期五与纪念等），不为后来引入的拉丁节日造词；
// 没有的留空。全部待核对（docs/status/dies.md）。
export const CHALDEAN_SEASONS: Record<ChaldeanSeason, { zh: string, syr: string, en: string }> = {
  subara: { zh: '预报期', syr: 'ܣܘܒܪܐ', en: 'Annunciation (Subara)' },
  yalda: { zh: '圣诞期', syr: 'ܝܠܕܐ', en: 'Nativity (Yalda)' },
  denha: { zh: '主显期', syr: 'ܕܢܚܐ', en: 'Epiphany (Denha)' },
  sawma: { zh: '大斋期', syr: 'ܨܘܡܐ ܪܒܐ', en: 'Great Fast (Sawma Rabba)' },
  qyamta: { zh: '复活期', syr: 'ܩܝܡܬܐ', en: 'Resurrection (Qyamta)' },
  shlihe: { zh: '宗徒期', syr: 'ܫܠܝܚܐ', en: 'Apostles (Shlihe)' },
  qayta: { zh: '夏季期', syr: 'ܩܝܛܐ', en: 'Summer (Qayta)' },
  eliya: { zh: '厄里亚期', syr: 'ܐܠܝܐ', en: 'Elijah (Eliya)' },
  mushe: { zh: '梅瑟期', syr: 'ܡܘܫܐ', en: 'Moses (Mushe)' },
  qudash: { zh: '祝圣教会期', syr: 'ܩܘܕܫ ܥܕܬܐ', en: 'Dedication of the Church (Qudash Edta)' },
}

export const SLIBA = { zh: '十架期', syr: 'ܨܠܝܒܐ', en: 'Cross (Sliba)' }

/**
 * 加色丁礼自己的分级，按所纪念的对象分，不对应罗马礼的节日、庆日：
 * 主节（ܡܪܢܝܐ Māranāyā，“属于我们主的”）只收东叙利亚传统的十个；年历里其余写“Feast”（عيد）的是庆节（ܥܐܕܐ ʿĒdā，“节庆”）；
 * 写“Commemoration”（تذكار）的是纪念（ܕܘܟܪܢܐ Dukhrānā，“记念”）。圣周其余各日、斋期等不标。
 */
export type ChaldeanRank = '主节' | '庆节' | '纪念' | ''

export const CHALDEAN_RANKS: Record<Exclude<ChaldeanRank, ''>, { syr: string, en: string }> = {
  主节: { syr: 'ܡܪܢܝܐ', en: 'Feast of our Lord (Māranāyā)' },
  庆节: { syr: 'ܥܐܕܐ', en: 'Feast (ʿĒdā)' },
  纪念: { syr: 'ܕܘܟܪܢܐ', en: 'Commemoration (Dukhrānā)' },
}

export interface ChaldeanItem {
  zh: string
  /** 叙利亚语名称；没有传统名称的留空 */
  syr: string
  en: string
  rank: ChaldeanRank
}

export interface ChaldeanDay {
  season: ChaldeanSeason
  /** 本季期第几周（每周从主日起算）；0 = 季期第一个主日之前的几天（圣诞期、主显期） */
  week: number
  /** 十架期第几周；与厄里亚期并行计数，只在厄里亚期里有 */
  sliba?: number
  isSunday: boolean
  /** “主显期第二主日”“主显期第二周 星期五”“十架期第一主日（厄里亚期第四主日）” */
  dayZh: string
  /** 叙利亚语：主日写“ܚܕܒܫܒܐ ＋序数＋ ܕ＋季期”；平日只并列星期名与季期名，不造完整短语 */
  daySyr: string
  dayEn: string
  /** 当日的节日、纪念、圣周各日、斋期；没有时为空 */
  items: ChaldeanItem[]
}

// —— 日期运算：一律用“自 1970-01-01 起的天数”，不经过时区 ——

const dayNumber = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m - 1, d) / 86400000)
/** 0 = 星期日 */
const weekday = (n: number) => (((n + 4) % 7) + 7) % 7
const sundayOnOrAfter = (n: number) => n + (7 - weekday(n)) % 7

/** 公历复活节（Meeus/Jones/Butcher）。加色丁天主教会用公历。 */
export function easterDay(y: number): number {
  const a = y % 19
  const b = Math.floor(y / 100)
  const c = y % 100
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
  return dayNumber(y, month, day)
}

/** 预报期第一主日：11 月 27 日至 12 月 3 日之间的主日（礼仪年之始）。 */
const subaraStart = (y: number) => sundayOnOrAfter(dayNumber(y, 11, 27))
/** 祝圣教会期第一主日：预报期前四周（即 10 月 30 日至 11 月 5 日之间的主日）。 */
const qudashStart = (y: number) => subaraStart(y) - 28

interface Placement { season: ChaldeanSeason, week: number, sliba?: number }

function place(n: number, y: number): Placement {
  const weekFrom = (start: number) => Math.floor((n - start) / 7) + 1
  // 圣诞期、主显期从节日当天开始，第一个主日之前的几天算第 0 周
  const weekAfterFeast = (feast: number) => {
    const first = sundayOnOrAfter(feast)
    return n < first ? 0 : weekFrom(first)
  }
  const christmas = dayNumber(y, 12, 25)
  if (n >= christmas)
    return { season: 'yalda', week: weekAfterFeast(christmas) }
  const subara = subaraStart(y)
  if (n >= subara)
    return { season: 'subara', week: weekFrom(subara) }
  const qudash = qudashStart(y)
  if (n >= qudash)
    return { season: 'qudash', week: weekFrom(qudash) }
  const easter = easterDay(y)
  const pentecost = easter + 49
  // 厄里亚期：夏季期七周之后，共七周（厄里亚斋七周）；碰到祝圣教会期就截止。其后到祝圣教会期之前是梅瑟期（可能没有）。
  const eliya = pentecost + 98
  const mushe = eliya + 49
  if (n >= mushe)
    return { season: 'mushe', week: weekFrom(mushe) }
  if (n >= eliya) {
    // 十架期：9 月 14 日当天或之后的第一个主日起，与厄里亚期并行计数（2026：十架期第一主日 = 厄里亚期第四主日）
    const sliba = sundayOnOrAfter(dayNumber(y, 9, 14))
    return { season: 'eliya', week: weekFrom(eliya), ...(n >= sliba ? { sliba: weekFrom(sliba) } : {}) }
  }
  if (n >= pentecost + 49)
    return { season: 'qayta', week: weekFrom(pentecost + 49) }
  if (n >= pentecost)
    return { season: 'shlihe', week: weekFrom(pentecost) }
  if (n >= easter)
    return { season: 'qyamta', week: weekFrom(easter) }
  // 大斋期：复活节前第七个主日起（大斋从次日星期一开始），圣枝主日是第七主日
  if (n >= easter - 49)
    return { season: 'sawma', week: weekFrom(easter - 49) }
  // 主显期：1 月 6 日起；第一主日是 1 月 6 日当天或之后的第一个主日（2026：1 月 4 日仍是圣诞期第二主日）
  const epiphany = dayNumber(y, 1, 6)
  if (n >= epiphany)
    return { season: 'denha', week: weekAfterFeast(epiphany) }
  return { season: 'yalda', week: weekAfterFeast(dayNumber(y - 1, 12, 25)) }
}

const NUM_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二']
const NUM_EN = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth']
const WEEKDAY_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const WEEKDAY_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const NUM_SYR = ['', 'ܩܕܡܝܐ', 'ܬܪܝܢܐ', 'ܬܠܝܬܝܐ', 'ܪܒܝܥܝܐ', 'ܚܡܝܫܝܐ', 'ܫܬܝܬܝܐ', 'ܫܒܝܥܝܐ', 'ܬܡܝܢܝܐ', 'ܬܫܝܥܝܐ']
const WEEKDAY_SYR = ['ܚܕܒܫܒܐ', 'ܬܪܝܢܒܫܒܐ', 'ܬܠܬܒܫܒܐ', 'ܐܪܒܥܒܫܒܐ', 'ܚܡܫܒܫܒܐ', 'ܥܪܘܒܬܐ', 'ܫܒܬܐ']

function dayNames(p: Placement, wd: number): { zh: string, syr: string, en: string } {
  const season = CHALDEAN_SEASONS[p.season]
  const sundaySyr = (n: number, of: string) => NUM_SYR[n] ? `${WEEKDAY_SYR[0]} ${NUM_SYR[n]} ܕ${of}` : ''
  if (wd === 0 && p.week > 0) {
    if (p.sliba)
      return { zh: `${SLIBA.zh}第${NUM_ZH[p.sliba]}主日（${season.zh}第${NUM_ZH[p.week]}主日）`, syr: `${sundaySyr(p.sliba, SLIBA.syr)} · ${sundaySyr(p.week, season.syr)}`, en: `${NUM_EN[p.sliba]} Sunday of the ${SLIBA.en} (${NUM_EN[p.week]} of ${season.en})` }
    return { zh: `${season.zh}第${NUM_ZH[p.week]}主日`, syr: sundaySyr(p.week, season.syr), en: `${NUM_EN[p.week]} Sunday of ${season.en}` }
  }
  const weekdaySyr = `${WEEKDAY_SYR[wd]} · ${p.sliba ? `${SLIBA.syr} · ` : ''}${season.syr}`
  if (p.week === 0)
    return { zh: `${season.zh} ${WEEKDAY_ZH[wd]}`, syr: weekdaySyr, en: `${WEEKDAY_EN[wd]}, ${season.en}` }
  if (p.sliba)
    return { zh: `${SLIBA.zh}第${NUM_ZH[p.sliba]}周（${season.zh}第${NUM_ZH[p.week]}周） ${WEEKDAY_ZH[wd]}`, syr: weekdaySyr, en: `${WEEKDAY_EN[wd]}, ${NUM_EN[p.sliba]} Week of the ${SLIBA.en} (${NUM_EN[p.week]} of ${season.en})` }
  return { zh: `${season.zh}第${NUM_ZH[p.week]}周 ${WEEKDAY_ZH[wd]}`, syr: weekdaySyr, en: `${WEEKDAY_EN[wd]}, ${NUM_EN[p.week]} Week of ${season.en}` }
}

// —— 节日与纪念 ——

const item = (zh: string, en: string, rank: ChaldeanRank = '', syr = ''): ChaldeanItem => ({ zh, syr, en, rank })

/** 固定日期：2021、2026 两年年历同一天都有的（地方主保、澳洲国庆等地方条目不收）。 */
export const CHALDEAN_FIXED: Record<string, ChaldeanItem> = {
  '01-01': item('主受割损（世界和平日）', 'Circumcision of our Lord; World Day of Peace', '庆节'),
  '01-06': item('主显（耶稣受洗）', 'Epiphany (Baptism of the Lord)', '主节', 'ܥܐܕܐ ܕܕܢܚܐ'),
  '01-17': item('圣安当（院长、隐修士之父）', 'St. Anthony the Great, Father of Monks', '纪念'),
  '02-11': item('露德圣母（世界病人日）', 'Our Lady of Lourdes (World Day of the Sick)', '庆节'),
  '03-19': item('圣若瑟（圣母净配）', 'St. Joseph the Chaste', '庆节'),
  '05-01': item('劳工主保圣若瑟', 'St. Joseph, Patron of Workers', '纪念'),
  '05-13': item('法蒂玛圣母', 'Our Lady of Fatima', '纪念'),
  '05-15': item('护佑庄稼之圣母', 'Our Lady Guardian of Plants', '纪念'),
  // 罗马礼现行通用历的圣母元后在 8 月 22 日；5 月 31 日“天地元后”是 1962 年礼的节日，用 1962 一行的名称
  '05-31': item('圣母天地元后', 'Mary, Queen of the Universe', '庆节'),
  '06-18': item('圣厄弗冷圣师', 'St. Ephrem, Doctor of the Church', '纪念', 'ܕܘܟܪܢܐ ܕܡܪܝ ܐܦܪܝܡ'),
  '06-27': item('永援圣母', 'Our Lady of Perpetual Help', '纪念'),
  '07-03': item('圣多默（宗徒、加色丁宗主教公署主保）', 'St. Thomas the Apostle, Patron of the Chaldean Patriarchate', '纪念', 'ܕܘܟܪܢܐ ܕܡܪܝ ܬܐܘܡܐ ܫܠܝܚܐ'),
  '08-06': item('耶稣显圣容', 'Transfiguration of the Lord', '主节', 'ܥܐܕܐ ܕܓܠܝܢܐ'),
  '08-15': item('圣母蒙召升天', 'Assumption of the Virgin Mary', '庆节', 'ܫܘܢܝܐ ܕܡܪܝܡ'),
  '09-08': item('圣母诞辰', 'Nativity of the Virgin Mary', '纪念'),
  '09-14': item('光荣十字圣架', 'Feast of the Holy Cross', '主节', 'ܥܐܕܐ ܕܨܠܝܒܐ'),
  '10-01': item('圣女小德兰圣师', 'St. Thérèse of the Child Jesus, Doctor of the Church', '纪念'),
  '12-08': item('圣母无染原罪', 'Immaculate Conception of the Virgin Mary', '庆节'),
  '12-25': item('耶稣圣诞', 'Nativity of our Lord (Christmas)', '主节', 'ܥܐܕܐ ܕܝܠܕܐ'),
  '12-26': item('恭贺圣母', 'Congratulation of the Virgin Mary', '庆节'),
}

/** 以复活节为准的日子（相差天数）。 */
export const CHALDEAN_EASTER: Record<number, ChaldeanItem> = {
  [-69]: item('尼尼微祈求第一日（守斋）', 'Rogation of the Ninevites (Baʿutha), Monday', '', 'ܒܥܘܬܐ ܕܢܝܢܘܝܐ'),
  [-68]: item('尼尼微祈求第二日（守斋）', 'Rogation of the Ninevites (Baʿutha), Tuesday', '', 'ܒܥܘܬܐ ܕܢܝܢܘܝܐ'),
  [-67]: item('尼尼微祈求第三日（守斋）', 'Rogation of the Ninevites (Baʿutha), Wednesday', '', 'ܒܥܘܬܐ ܕܢܝܢܘܝܐ'),
  [-48]: item('大斋首日', 'Beginning of the Great Fast'),
  [-9]: item('拉匝禄星期五', 'Friday of Lazarus', '', 'ܥܪܘܒܬܐ ܕܠܥܙܪ'),
  [-7]: item('圣枝主日', 'Palm Sunday', '主节', 'ܚܕܒܫܒܐ ܕܐܘܫܥܢܐ'),
  [-3]: item('逾越节星期四（司铎节）', 'Passover Thursday (Feast of Priests)', '主节', 'ܚܡܫܒܫܒܐ ܕܦܨܚܐ'),
  [-2]: item('受难星期五', 'Good Friday (Friday of the Passion)', '主节', 'ܥܪܘܒܬܐ ܕܚܫܐ'),
  [-1]: item('光明星期六', 'Saturday of Light', '', 'ܫܒܬܐ ܕܢܘܗܪܐ'),
  0: item('耶稣复活主日', 'Sunday of the Resurrection (Easter)', '主节', 'ܥܐܕܐ ܕܩܝܡܬܐ'),
  1: item('复活节星期一', 'Monday of Easter'),
  5: item('殉道者与宣信者星期五', 'Friday of the Martyrs and Confessors', '', 'ܥܪܘܒܬܐ ܕܡܘܕܝܢܐ'),
  7: item('新主日（慈悲主日）', 'New Sunday (Divine Mercy Sunday)', '', 'ܚܕܒܫܒܐ ܚܕܬܐ'),
  39: item('耶稣升天', 'Ascension of the Lord', '主节', 'ܥܐܕܐ ܕܣܘܠܩܐ'),
  49: item('圣神降临', 'Pentecost', '主节', 'ܥܐܕܐ ܕܦܢܛܩܘܣܛܐ'),
  50: item('教会之母', 'Mary, Mother of the Church', '庆节'),
  54: item('金星期五（宗徒首次行奇迹）', 'Golden Friday (First Miracle of the Apostles)', '', 'ܥܪܘܒܬܐ ܕܕܗܒܐ'),
  56: item('天主圣三', 'Holy Trinity', '庆节'),
  60: item('基督圣体圣血', 'Corpus Christi', '庆节'),
  68: item('耶稣圣心', 'Sacred Heart of Jesus', '纪念'),
  98: item('努萨尔德尔主日（十二宗徒纪念）', 'Sunday of Nusardel (Commemoration of the Twelve Apostles)'),
}

/** 主显期的星期五，依次纪念；最后一个星期五（大斋前）是追思已亡。各堂主保（第六个）是地方的，不收。 */
export const CHALDEAN_DENHA_FRIDAYS: ChaldeanItem[] = [
  item('圣若翰洗者', 'St. John the Baptist', '纪念', 'ܕܘܟܪܢܐ ܕܡܪܝ ܝܘܚܢܢ ܡܥܡܕܢܐ'),
  item('圣伯多禄及圣保禄（宗徒）', 'Sts. Peter and Paul', '纪念', 'ܕܘܟܪܢܐ ܕܡܪܝ ܦܛܪܘܣ ܘܡܪܝ ܦܘܠܘܣ'),
  item('四圣史', 'The Four Evangelists', '纪念', 'ܕܘܟܪܢܐ ܕܐܘܢܓܠܣܛܐ'),
  item('圣斯德望（首位殉道、执事主保）', 'St. Stephen, Protomartyr and Patron of Deacons', '纪念', 'ܕܘܟܪܢܐ ܕܡܪܝ ܐܣܛܦܢܘܣ'),
  // 传统叙利亚语是“希腊圣师”（ܡܠܦܢܐ ܝܘܢܝܐ），2026 年历写“东西方圣师”，对不上，叙利亚语留空
  item('东西方圣师', 'The Eastern and Western Doctors', '纪念'),
]
export const CHALDEAN_DEPARTED = item('追思已亡诸信者', 'Commemoration of the Faithful Departed', '纪念', 'ܥܪܘܒܬܐ ܕܥܢܝܕܐ')

/** 以礼仪年为准的日子：预报期、十架期、十月等。 */
function yearItems(n: number, y: number): ChaldeanItem[] {
  const out: ChaldeanItem[] = []
  const subara = subaraStart(y)
  if (n === subara - 7)
    out.push(item('基督君王', 'Christ the King', '庆节'))
  if (n === subara + 7)
    out.push(item('圣母领报', 'Annunciation', '庆节'))
  if (n === subara + 12)
    out.push(item('圣母访亲', 'Visitation of the Virgin Mary to Elizabeth', '纪念'))
  if (n === subara + 21)
    out.push(item('圣若瑟（圣母净配）', 'Feast of St. Joseph', '庆节'))
  if (n === sundayOnOrAfter(dayNumber(y, 9, 14)))
    out.push(item('痛苦圣母', 'Our Lady of Sorrows', '纪念'))
  if (n === sundayOnOrAfter(dayNumber(y, 10, 1)))
    out.push(item('玫瑰圣母', 'Our Lady of the Holy Rosary', '庆节'))
  // 圣家：12 月 27–31 日之间的主日；没有（圣诞是星期六或主日）就在 12 月 30 日
  const dec27 = dayNumber(y, 12, 27)
  const holyFamily = sundayOnOrAfter(dec27) <= dec27 + 4 ? sundayOnOrAfter(dec27) : dayNumber(y, 12, 30)
  if (n === holyFamily)
    out.push(item('圣家', 'Holy Family', '庆节'))
  // 主显期的星期五
  const epiphany = dayNumber(y, 1, 6)
  const lastFriday = easterDay(y) - 51
  if (weekday(n) === 5 && n > epiphany && n <= lastFriday) {
    if (n === lastFriday)
      out.push(CHALDEAN_DEPARTED)
    else {
      const index = Math.floor((n - epiphany - 1) / 7)
      if (index < CHALDEAN_DENHA_FRIDAYS.length)
        out.push(CHALDEAN_DENHA_FRIDAYS[index])
    }
  }
  return out
}

/** 当日的加色丁礼仪日。date 为 “YYYY-MM-DD”。 */
export function chaldeanDay(date: string): ChaldeanDay {
  const [y, m, d] = date.split('-').map(Number)
  const n = dayNumber(y, m, d)
  const wd = weekday(n)
  const p = place(n, y)
  const names = dayNames(p, wd)
  const fixed = CHALDEAN_FIXED[date.slice(5)]
  const movable = CHALDEAN_EASTER[n - easterDay(y)]
  const items = [movable, fixed, ...yearItems(n, y)].filter((x): x is ChaldeanItem => !!x)
  // 主节、庆节排前，不标等级的（圣周各日、斋期等）居中，纪念最后
  const ORDER: Record<ChaldeanRank, number> = { 主节: 0, 庆节: 1, '': 2, 纪念: 3 }
  items.sort((a, b) => ORDER[a.rank] - ORDER[b.rank])
  return { ...p, isSunday: wd === 0, dayZh: names.zh, daySyr: names.syr, dayEn: names.en, items }
}
