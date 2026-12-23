// 礼历（普世罗马礼历）的当日庆典，给弥撒的离线脚本用：由时辰礼仪引擎 lh-engine（与本仓库同级的 Q:\Web-biblioteca\lh-engine）
// 的礼历在本机算出（1900–2199），形状与以前时辰礼仪旧导出的年表一致（2026-12-23 旧导出已移出仓库）：
//   lhYear(y)  -> { 'YYYY-MM-DD': { m: 'A'|'B'|'C', d: 默认庆典序号, c: [[id, id], ...] } }
//   lhCel(id)  -> { title_la, rank, optional }
// 引擎礼历与旧年表在 2021–2036 年 5,844 天逐日一致（lh-engine tools/difftest/verify-calendar.ts）。
import { addCivilDays, resolveCalendarDay } from '../../../lh-engine/src/calendar/calendar.ts'

const days = new Map()
const resolve = (date) => {
  if (!days.has(date))
    days.set(date, resolveCalendarDay(date))
  return days.get(date)
}

export function lhYear(y) {
  const out = {}
  for (let date = `${y}-01-01`; date <= `${y}-12-31`; date = addCivilDays(date, 1)) {
    const r = resolve(date)
    out[date] = { m: r.massYear, d: r.defaultCelebration, c: r.celebrations.map((_, i) => [`${date}#${i}`, `${date}#${i}`]) }
  }
  return out
}

export function lhCel(id) {
  const [date, i] = id.split('#')
  const c = resolve(date).celebrations[Number(i)]
  return { title_la: c.title_la, rank: c.rank, optional: c.optional }
}
