// 瞻礼单页“西哥特礼（哥特日课）”一行的数据：哥特日课第二版项目（Q:\文库\西班牙日课-v2）导出的每日摘要
// public/data/breviarium-gothicum-pl/summary/<year>.json（1900–2199）：按 1775 年版书里的瞻礼单与 REGULA 优先级，
// 当天的候选日课（标题、角色、等级）、裁决状态、Temporale 的依据类型。只取标题，不取正文。
// 全文页（/breviarium-gothicum/）目前只有 manifest.years 里的年份。
import { loadJson } from '../../utils/loadJson'

export interface HispanicOption {
  role: string
  title: string
  rank: string | null
  /** 书里没有这一天的日课、沿用这一台（项目 D-059）：rank 为空，页面写“沿用” */
  borrowed?: boolean
}
export interface HispanicDay {
  /** single 只有一台；determined 书里明文（REGULA）定了；optional 书里没写，列候选 */
  status: 'single' | 'determined' | 'optional'
  season: string
  options: HispanicOption[]
  /** 定下来所依据的 REGULA 页码（determined 时） */
  rule: string | null
  /** Temporale 一项的依据：book-office 书里印了这一天的日课；book-rule 书里规定用这一台；book-silent 书里没有这一天，沿用 */
  basis: 'book-office' | 'book-rule' | 'book-silent' | null
}
type Summary = Record<string, HispanicDay>
const ROOT = '/data/breviarium-gothicum-pl/'
const years = new Map<string, Promise<Summary>>()
let fullYears: Promise<number[]> | undefined

/** 当天的摘要；1900–2199 之外或文件缺失时抛错，由页面显示“暂无”。 */
export async function loadHispanicDay(date: string, load: <T>(url: string) => Promise<T> = loadJson): Promise<HispanicDay> {
  const year = date.slice(0, 4)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number(year) < 1900 || Number(year) > 2199)
    throw new Error(`${date}: unsupported date`)
  if (!years.has(year) || load !== loadJson)
    years.set(year, load<Summary>(`${ROOT}summary/${year}.json`))
  const day = (await years.get(year)!)[date]
  if (!day)
    throw new Error(`${date}: not in summary`)
  return day
}

/** 有全文的年份（manifest.years）。 */
export async function loadFullYears(load: <T>(url: string) => Promise<T> = loadJson): Promise<number[]> {
  if (!fullYears || load !== loadJson)
    fullYears = load<{ years: number[] }>(`${ROOT}manifest.json`).then(m => m.years)
  return fullYears
}

/** 日课标题中译（项目 office_titles_zh_build.py 导出的 titles-zh.json）：titles 以去掉末尾标点的拉丁标题为键；ranks 是等级的中文。 */
export interface TitlesZh {
  titles: Record<string, string>
  ranks: Record<string, string>
}
let titlesZh: Promise<TitlesZh> | undefined

export async function loadTitlesZh(load: <T>(url: string) => Promise<T> = loadJson): Promise<TitlesZh> {
  if (!titlesZh || load !== loadJson)
    titlesZh = load<TitlesZh>(`${ROOT}titles-zh.json`)
  return titlesZh
}

/** 拉丁标题的中译；详细数据里的标题末尾带句号、逗号、冒号，查表前去掉。没有中译时返回 undefined。 */
export function titleZhOf(map: TitlesZh | undefined, title: string | undefined | null): string | undefined {
  return title ? map?.titles[title.replace(/[\s.,:;]+$/u, '')] : undefined
}

export const STATUS_ZH: Record<HispanicDay['status'], string> = { single: '', determined: '书里明文', optional: '可选：书里没写取哪一台' }
/** 节期名照 GCatholic 旧礼中文日历（项目 D-057）；cotidianum（书里平常日子的日课）GCatholic 没有对应，暂作“常年时期”。 */
export const SEASON_ZH: Record<string, string> = { adventus: '将临时期', nativitas_et_apparitio: '圣诞主显时期', post_epiphaniam: '主显后时期', quadragesima: '封斋时期', hebdomada_sancta: '圣周', pascha: '复活时期', pentecostes: '圣神降临', post_pentecosten: '圣神降临后时期', cotidianum: '常年时期', kalendae_jejunium: '朔日斋期' }

const WEEKDAY_DAY_ZH = ['主日', '瞻礼二', '瞻礼三', '瞻礼四', '瞻礼五', '瞻礼六', '瞻礼七']

/**
 * 瞻礼单与月历上的礼仪日名（项目 D-059）：首要反映这一天在西哥特礼里是什么日子，日课借不借用别台是日课的事。
 * - Temporale 沿用别台（书里没有这一天的日课）：节期 + 瞻礼几 / 主日，例“圣诞主显时期瞻礼五”；
 * - 书里只印“瞻礼几”“第几周瞻礼几”“第二日”这类标题的 Temporale：前面补节期名；
 * - 朔日斋期各天：“某月朔日斋期第几日”；1/13：主显八日庆期（日课照主显节念）；
 * - 其余（节日、圣人、有专名的主日）：日课标题的中译。
 */
export function dayNameZh(date: string, day: HispanicDay, option: HispanicOption, zh: TitlesZh | undefined): string | undefined {
  const season = SEASON_ZH[day.season] ?? ''
  const [, month, dom] = date.split('-').map(Number)
  const office = titleZhOf(zh, option.title) ?? ''
  // 三次朔日斋期（节前三天，项目 D-053）：书里斋期各天的日课标题是“因主耶稣基督之名”“第二日”之类，礼仪日名作“某月朔日斋期第几日”
  const fastStart: Record<number, number> = { 1: 3, 9: 11, 11: 8 }
  if (option.role === 'Temporale' && day.season === 'kalendae_jejunium' && fastStart[month] && dom >= fastStart[month] && dom < fastStart[month] + 3 && /斋期|第二日|第三日|之名/u.test(office))
    return `${({ 1: '一', 9: '九', 11: '十一' } as Record<number, string>)[month]}月朔日斋期第${'一二三'[dom - fastStart[month]]}日${month === 1 && dom === 5 ? '，即主显望日' : ''}`
  // 1/13 主显八日庆期：书里 p142 写明照主显节当天念，所以日课标题是主显节的；礼仪日是八日庆期（项目 D-053 B10）
  if (month === 1 && dom === 13 && option.role === 'Temporale' && option.title.startsWith('IN FESTO APPARITIONIS'))
    return '主显八日庆期'
  if (option.role === 'Temporale' && option.borrowed)
    return `${season}${WEEKDAY_DAY_ZH[new Date(`${date}T12:00:00`).getDay()]}`
  if (office && option.role === 'Temporale' && /^(?:瞻礼|第|接着)/u.test(office))
    return `${season}${office}`
  return office || undefined
}
