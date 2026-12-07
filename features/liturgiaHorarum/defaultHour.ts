// 打开时辰礼仪页时，按用户本机的时间选默认时辰（只在浏览器里算，不发往任何地方）。
// 窗口放宽：每个时辰至少两个半小时，覆盖全天；边界按“此刻最该念的”取，可在此调整。
import type { HourSlug } from './data'

/** [起（含）, 止（不含）)，单位：自零点起的分钟 */
export const DEFAULT_HOUR_WINDOWS: Array<{ from: number, slug: Exclude<HourSlug, 'invitatorium'> }> = [
  { from: 0, slug: 'officium-lectionis' }, // 0:00–5:00 夜间与凌晨：诵读日课
  { from: 5 * 60, slug: 'laudes' }, // 5:00–9:30 晨祷
  { from: 9 * 60 + 30, slug: 'tertia' }, // 9:30–11:30 午前祷
  { from: 11 * 60 + 30, slug: 'sexta' }, // 11:30–14:30 午时祷
  { from: 14 * 60 + 30, slug: 'nona' }, // 14:30–17:00 午后祷
  { from: 17 * 60, slug: 'vesperae' }, // 17:00–21:00 晚祷
  { from: 21 * 60, slug: 'completorium' }, // 21:00–24:00 夜祷
]

export function defaultHourSlug(now: Date = new Date()): Exclude<HourSlug, 'invitatorium'> {
  const minutes = now.getHours() * 60 + now.getMinutes()
  let pick = DEFAULT_HOUR_WINDOWS[0].slug
  for (const window of DEFAULT_HOUR_WINDOWS) {
    if (minutes >= window.from)
      pick = window.slug
  }
  return pick
}
