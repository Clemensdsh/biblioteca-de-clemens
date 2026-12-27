// 瞻礼单页的月历：罗马礼、罗马礼 1962、西哥特礼、加色丁礼 / 东叙利亚礼四种可选，每种都按罗马礼月历的格式画格子：
// 拉丁名、中文名、等级；最高一级用深底色（high），次一级用浅底色（feast）。
// 这里只把各礼的当日数据转成同一种格子，取数据仍用 newRite.ts / oldRite.ts / hispanic.ts。
import type { ChaldeanDay } from './chaldean'
import type { DayCelebration } from './newRite'
import type { OldRiteDay } from './oldRite'
import { dayNameZh, type HispanicDay, titleZhOf, type TitlesZh } from './hispanic'

export type MonthRite = 'current' | 'rite1962' | 'hispanic' | 'syriac'

export const MONTH_RITES: { key: MonthRite, label: string }[] = [
  { key: 'current', label: '罗马礼' },
  { key: 'rite1962', label: '罗马礼 1962' },
  { key: 'hispanic', label: '西哥特礼' },
  // 加色丁礼与东叙利亚礼共用一个按钮，选中后再二选一（按钮上显示所选的那一个，见 DiesHall.vue）
  { key: 'syriac', label: '加色丁礼' },
]

export interface MonthCell {
  /** 格子上方的外文名（拉丁；加色丁礼是英文，见 lang） */
  la: string
  /** 外文名的语言，缺省为拉丁 */
  lang?: string
  zh: string
  /** 中文等级；没有等级时为空 */
  rank: string
  /** 底色：high 最高一级，feast 次一级 */
  level: 'high' | 'feast' | ''
  /** 鼠标悬停时显示的全部条目 */
  title: string
}

/** 现行礼：默认礼仪日；它是平日而另有纪念时，显示纪念更有信息量。节日深底、庆日浅底。 */
export function cellFromNewRite(items: DayCelebration[] | undefined): MonthCell | undefined {
  if (!items?.length)
    return undefined
  const main0 = items.find(item => item.isDefault) ?? items[0]
  const main = main0.rank ? main0 : (items.find(item => item.rank) ?? main0)
  return {
    la: main.latinName,
    zh: main.name,
    rank: main.rank,
    level: main.rank === '节日' ? 'high' : main.rank === '庆日' ? 'feast' : '',
    title: items.map(item => `${item.name}${item.rank ? `（${item.rank}）` : ''}`).join('\n'),
  }
}

/** 1962：一等深底、二等浅底。 */
export function cellFromOldRite(day: OldRiteDay | undefined): MonthCell | undefined {
  if (!day)
    return undefined
  return {
    la: day.title,
    zh: day.titleZh ?? '',
    rank: day.classLabel,
    level: day.classLabel === '一等' ? 'high' : day.classLabel === '二等' ? 'feast' : '',
    title: [day.titleZh || day.title, ...(day.commemorationsZh ?? []).map(item => `纪念：${item}`)].join('\n'),
  }
}

const HISPANIC_LEVEL: Record<string, MonthCell['level']> = { 'Sex capparum': 'high', 'Quatuor capparum': 'feast' }
const HISPANIC_ORDER: Record<string, number> = { 'Sex capparum': 3, 'Quatuor capparum': 2, 'Novem lectionum': 1 }

/**
 * 西哥特礼：格子写礼仪日名（dayNameZh：沿用别台日课的日子写“节期 + 瞻礼几”，D-059）。书里明文定下的（或只有一台的）取第一台；
 * 可选的日子照自由纪念的做法：取等级最高的一台，同级时取圣人节日，等级后注“可选”，悬停列出全部候选（沿用的注明日课沿用哪一台）。
 * 六圆堂衣级深底、四圆堂衣级浅底。
 */
export function cellFromHispanic(date: string, day: HispanicDay | undefined, zh: TitlesZh | undefined): MonthCell | undefined {
  if (!day?.options.length)
    return undefined
  const optional = day.status === 'optional' && day.options.length > 1
  const score = (item: HispanicDay['options'][number]) => (HISPANIC_ORDER[item.rank ?? ''] ?? 0) * 2 + (item.role === 'Temporale' ? 0 : 1)
  const main = optional ? day.options.reduce((best, item) => score(item) > score(best) ? item : best) : day.options[0]
  const rankZh = main.rank ? (zh?.ranks[main.rank] ?? main.rank) : ''
  return {
    la: main.title,
    zh: dayNameZh(date, day, main, zh) ?? '',
    rank: optional ? [rankZh, '可选'].filter(Boolean).join(' · ') : rankZh,
    level: (main.rank && HISPANIC_LEVEL[main.rank]) || '',
    title: [...(optional ? ['可选：书里没写取哪一台'] : []), ...day.options.map((item) => {
      const name = dayNameZh(date, day, item, zh) ?? item.title
      if (item.borrowed)
        return `${name}（书里没有这一天的日课，日课沿用：${titleZhOf(zh, item.title) ?? item.title}）`
      return `${name}${item.rank ? `（${zh?.ranks[item.rank] ?? item.rank}）` : ''}`
    })].join('\n'),
  }
}

/**
 * 加色丁礼：有节日、纪念或圣周等日子时写第一条（节日排前）；没有时主日写主日名，平日空着（悬停看季期第几周）。
 * 主节深底、庆节浅底、纪念无底色。格子里只放中文与英文（放不下三种文字），悬停显示中文、叙利亚语、英文。
 * 东叙利亚传统（eastSyriac.ts）的当日数据形状相同，也用这个。
 */
const trilingual = (zh: string, syr: string, en: string) => [zh, syr, en].filter(Boolean).join('\n')

export function cellFromChaldean(day: Pick<ChaldeanDay, 'items' | 'isSunday' | 'dayZh' | 'daySyr' | 'dayEn'>): MonthCell | undefined {
  // 东叙利亚传统的地方纪念（local）不当格子的主标题，只在悬停里列出
  const main = day.items.find(x => !(x as { local?: boolean }).local)
  if (!main && !day.isSunday)
    return { la: '', zh: '', rank: '', level: '', title: [trilingual(day.dayZh, day.daySyr, day.dayEn), ...day.items.map(x => trilingual(`${x.zh}（地方纪念）`, x.syr, x.en))].join('\n\n') }
  return {
    la: main ? main.en : day.dayEn,
    lang: 'en',
    zh: main ? main.zh : day.dayZh,
    rank: main?.rank ?? '',
    level: main?.rank === '主节' ? 'high' : main?.rank === '庆节' ? 'feast' : '',
    title: [trilingual(day.dayZh, day.daySyr, day.dayEn), ...day.items.map(x => trilingual(`${x.zh}${x.rank ? `（${x.rank}）` : ''}${(x as { local?: boolean }).local ? '（地方纪念）' : ''}`, x.syr, x.en))].join('\n\n'),
  }
}

/** 某月的全部日期 “YYYY-MM-DD”。 */
export function datesOfMonth(year: number, month: number): string[] {
  const last = new Date(year, month, 0).getDate()
  return Array.from({ length: last }, (_, i) => `${year}-${String(month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`)
}
