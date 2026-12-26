// 瞻礼单页“西哥特礼（哥特日课）”一行的数据：哥特日课第二版项目（Q:\文库\西班牙日课-v2）导出的每日摘要
// public/data/breviarium-gothicum-pl/summary/<year>.json（1900–2199）：按 1775 年版书里的瞻礼单与 REGULA 优先级，
// 当天的候选日课（标题、角色、等级）、裁决状态、Temporale 的依据类型。只取标题，不取正文。
// 全文页（/breviarium-gothicum/）目前只有 manifest.years 里的年份。
import { loadJson } from '../../utils/loadJson'

export interface HispanicOption {
  role: string
  title: string
  rank: string | null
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
