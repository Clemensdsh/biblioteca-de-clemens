// 瞻礼单（/dies/）聚合页的版面：一行一个礼。按钮不另写一份，按网址从 config/halls.ts 的现有按钮里取，
// 名称、图标、颜色原样沿用；以后要改按钮，只改 halls.ts。
// 新增一个礼，只在 diesRows 里加一行。

import { halls, type HallLink } from './halls'

export interface DiesRow {
  key: 'current' | 'rite1962' | 'hispanic' | 'chaldean' | 'eastSyriac'
  /** 行标题 */
  title: string
  /** 行标题旁的小字，可为空 */
  subtitle: string
  /** 按钮的网址，按此顺序排列，必须是 halls.ts 里已有的按钮 */
  links: string[]
  /** 这一行是否显示当日圣人录第一条的介绍 */
  martyrology: boolean
  /** 圣人录只用拉丁原文（不显示中译）。1962 行用这个：站内没有 1962 版圣人录的译文，暂取当日第一条拉丁文 */
  martyrologyLatinOnly?: boolean
}

export const diesRows: DiesRow[] = [
  {
    key: 'current',
    title: '罗马礼',
    subtitle: '',
    links: ['/liturgia-horarum/', '/missale-romanum/', '/posts/saturday-memorial-of-our-lady-office/', '/martyrology/'],
    martyrology: true,
  },
  {
    key: 'rite1962',
    title: '罗马礼',
    subtitle: '1962',
    links: ['/officium-1962/', '/missale-1670/', '/annual-feasts/', '/martyrology/'],
    martyrology: true,
    martyrologyLatinOnly: true,
  },
  {
    key: 'hispanic',
    title: '西哥特礼',
    subtitle: '哥特日课',
    links: ['/breviarium-gothicum/'],
    martyrology: false,
  },
  {
    // 站内还没有加色丁礼的阅读页，没有按钮；当日礼仪日由 features/dies/chaldean.ts 推算
    key: 'chaldean',
    title: '加色丁礼',
    subtitle: '',
    links: [],
    martyrology: false,
  },
  {
    // 东叙利亚传统礼仪年（儒略历，依 Maclean 1894）；当日礼仪日由 features/dies/eastSyriac.ts 推算
    key: 'eastSyriac',
    title: '东叙利亚礼',
    subtitle: '传统 · 儒略历',
    links: [],
    martyrology: false,
  },
]

const allLinks: HallLink[] = halls.flatMap(hall => hall.links ?? [])

// 按钮统一用「每日圣人录」的颜色：halls.ts 里礼仪馆的暗红在深色背景上太难看清
const buttonColor = allLinks.find(item => item.url === '/martyrology/')?.color

/** 一行的按钮；halls.ts 里找不到的网址抛错，免得按钮悄悄丢失。 */
export function linksOf(row: DiesRow): HallLink[] {
  return row.links.map((url) => {
    const link = allLinks.find(item => item.url === url)
    if (!link)
      throw new Error(`config/dies.ts: ${url} is not a button in config/halls.ts`)
    return buttonColor ? { ...link, color: buttonColor } : link
  })
}
