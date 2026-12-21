// 今日礼仪页“1962 年礼”一行的数据：由浏览器端 1960 日课引擎（officium-engine）按分片实时计算（1900–2199），
// 同时返回拉丁标题、中文礼仪日名称、等级（一至四等）与当日纪念（中文术语对齐 gCatholic 1962 特殊形式日历）。
import { getSharedOfficium1960Client } from '../officium1962/engineClient'
import { isSupportedOfficiumEngineDate } from '../officium1962/engineConfig'
import type { FetchLike } from '../officium1962/runtime/types'

export interface OldRiteDay {
  /** 拉丁标题，不含“~ I. classis”的等级尾巴 */
  title: string
  /** 一等、二等、三等、四等；无法识别时为空 */
  classLabel: string
  /** 中文礼仪日名称（gCatholic 1962 术语） */
  titleZh?: string
  /** 当日晨祷纪念（中文） */
  commemorationsZh?: string[]
}

const CLASS_ZH: Record<string, string> = { I: '一等', II: '二等', III: '三等', IV: '四等' }

export function describeOldRite(liturgicalTitle: string): OldRiteDay {
  const match = /^(.*?)\s*~\s*(?:.*?\b)?(I{1,3}|IV)\.\s*classis\s*$/u.exec(liturgicalTitle)
  return match
    ? { title: match[1].trim(), classLabel: CLASS_ZH[match[2]] ?? '' }
    : { title: liturgicalTitle.trim(), classLabel: '' }
}

const dayCache = new Map<string, Promise<OldRiteDay>>()

/** 当日的 1962 年礼标题（中拉双语、等级与纪念）；超出 1900–2199 或数据分片加载失败时抛错，由页面显示“暂无”。 */
export async function loadOldRiteDay(
  date: string,
  options?: { baseUrl?: string, fetch?: FetchLike },
): Promise<OldRiteDay> {
  if (!isSupportedOfficiumEngineDate(date))
    throw new Error(`${date}: unsupported date`)

  const useCache = !options?.fetch && !options?.baseUrl
  if (useCache && dayCache.has(date))
    return dayCache.get(date)!

  const request = getSharedOfficium1960Client(options)
    .loadDaySummary(date)
    .then((summary) => {
      const parsed = describeOldRite(summary.liturgicalTitle)
      const pureLatin = parsed.title.replace(/\s*~\s*.*$/u, '').trim()
      return {
        title: pureLatin,
        classLabel: summary.headingZh.r || parsed.classLabel,
        titleZh: summary.headingZh.t,
        ...(summary.headingZh.c?.length ? { commemorationsZh: summary.headingZh.c } : {}),
      } satisfies OldRiteDay
    })

  if (useCache) {
    request.catch(() => dayCache.delete(date))
    dayCache.set(date, request)
  }
  return request
}
