// 今日礼仪页“1962 年礼”一行的数据：取罗马大日课的月索引（public/data/officium1962/years/YYYY/months/MM.json）。
// 站内目前只有拉丁标题，没有中文名称，所以名称原样显示拉丁，等级（一至四等）换成中文。

export interface OldRiteDay {
  /** 拉丁标题，不含“~ I. classis”的等级尾巴 */
  title: string
  /** 一等、二等、三等、四等（一二三等瞻礼）；无法识别时为空 */
  classLabel: string
}

const CLASS_ZH: Record<string, string> = { 'I': '一等', 'II': '二等', 'III': '三等', 'IV': '四等' }

export function describeOldRite(liturgicalTitle: string): OldRiteDay {
  const match = /^(.*?)\s*~\s*(I{1,3}|IV)\.\s*classis\s*$/.exec(liturgicalTitle)
  return match
    ? { title: match[1].trim(), classLabel: CLASS_ZH[match[2]] ?? '' }
    : { title: liturgicalTitle.trim(), classLabel: '' }
}

type MonthFile = { days: Array<{ date: string, liturgicalTitle: string }> }

const cache = new Map<string, Promise<MonthFile>>()

/** 当日的 1962 年礼标题；该年或该月没有数据时抛错，由页面显示“暂无”。 */
export async function loadOldRiteDay(date: string): Promise<OldRiteDay> {
  const [year, month] = date.split('-')
  const path = `/data/officium1962/years/${year}/months/${month}.json`
  if (!cache.has(path)) {
    const request = fetch(path).then((response) => {
      if (!response.ok || !response.headers.get('content-type')?.includes('json'))
        throw new Error(`${path}: HTTP ${response.status}`)
      return response.json() as Promise<MonthFile>
    })
    request.catch(() => cache.delete(path))
    cache.set(path, request)
  }
  const found = (await cache.get(path)!).days.find(day => day.date === date)
  if (!found)
    throw new Error(`${date}: not in the data`)
  return describeOldRite(found.liturgicalTitle)
}
