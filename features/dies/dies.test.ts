import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { diesRows, linksOf } from '../../config/dies'
import { halls } from '../../config/halls'
import { cyclesOf, liturgicalYear, SUNDAY_ZH, WEEKDAY_ZH } from './cycle'
import { addDays, dateZh, isDate, monthGrid, weekdayZh } from './date'
import { resolveCalendarDay } from '../liturgiaHorarum/engine/calendar/calendar'
import { describeCelebration } from './newRite'
import { describeOldRite } from './oldRite'

describe('读经周期', () => {
  it('礼仪年从将临期第一主日起算', () => {
    // 2026 年将临期第一主日是 11 月 29 日
    expect(liturgicalYear('2026-11-28')).toBe(2026)
    expect(liturgicalYear('2026-11-29')).toBe(2027)
    expect(liturgicalYear('2027-01-01')).toBe(2027)
  })

  it('主日年 A/B/C、平日年 I/II', () => {
    expect(cyclesOf('2026-06-01')).toEqual({ sunday: 'A', weekday: 'II' }) // 礼仪年 2026：2026 % 3 = 1 → A，偶数 → II
    expect(cyclesOf('2026-11-29')).toEqual({ sunday: 'B', weekday: 'I' }) // 将临期第一主日起进入礼仪年 2027
  })

  it('中文叫法：主日甲乙丙年，平日单数年、双数年', () => {
    const c = cyclesOf('2026-12-26')
    expect(`主日读经${SUNDAY_ZH[c.sunday]}年 · 平日读经${WEEKDAY_ZH[c.weekday]}`).toBe('主日读经乙年 · 平日读经单数年')
  })

  it('与时辰礼仪引擎礼历的读经年逐日一致（1900–2199）', () => {
    for (let date = '1900-01-01'; date <= '2199-12-31'; date = addDays(date, 1))
      expect(cyclesOf(date).sunday, date).toBe(resolveCalendarDay(date).massYear)
  })
})

describe('现行礼的名称与等级', () => {
  it('节日、庆日、必行纪念、自由纪念的等级都写出来', () => {
    expect(describeCelebration('S. Ioannis, apostoli et evangelistæ festum', '2027-12-27').rank).toBe('庆日')
    expect(describeCelebration('S. Ignatii Antiocheni, episcopi et martyris memoria', '2027-10-17').rank).toBe('必行纪念')
    expect(describeCelebration('S. Ioannis De Avila, presbyteri et Ecclesiæ doctoris memoria ad libitum', '2027-05-10').rank).toBe('自由纪念')
    expect(describeCelebration('IN CONCEPTIONE IMMACULATA BEATÆ MARIÆ VIRGINIS sollemnitas', '2027-12-08').rank).toBe('节日')
  })

  it('平日和主日写出礼仪日名称与圣咏集周次，不带等级词', () => {
    const sunday = describeCelebration('Dominica Quarta Adventus Hebdomada 4 Psalterii', '2027-12-19')
    expect(sunday).toMatchObject({ name: '将临期第四主日', rank: '', psalter: '圣咏集第四周' })

    const advent = describeCelebration('Feria secunda, Tempus Adventus, Hebdomada 1 Hebdomada 1 Psalterii', '2027-11-29')
    expect(advent).toMatchObject({ name: '将临期第一周星期一', rank: '', psalter: '圣咏集第一周' })

    const lent = describeCelebration('Feria quarta, Tempus Quadragesimæ, Hebdomada 3 Hebdomada 3 Psalterii', '2027-03-03')
    expect(lent.name).toBe('四旬期第三周星期三')
  })

  it('月历用的拉丁名：平日只留 Feria quarta，圣人名和主日不动', () => {
    expect(describeCelebration('Feria quarta, Tempus Quadragesimæ, Hebdomada 3 Hebdomada 3 Psalterii', '2027-03-03').latinName).toBe('Feria quarta')
    expect(describeCelebration('Sabbatum, Tempus per annum, Hebdomada 20 Hebdomada 4 Psalterii', '2027-05-15').latinName).toBe('Sabbatum')
    expect(describeCelebration('S. Ioannis De Avila, presbyteri et Ecclesiæ doctoris memoria ad libitum', '2027-05-10').latinName).toBe('S. Ioannis De Avila, presbyteri et Ecclesiæ doctoris')
    expect(describeCelebration('Dominica Quarta Adventus Hebdomada 4 Psalterii', '2027-12-19').latinName).toBe('Dominica Quarta Adventus')
  })

  it('一天有多项时各自带自己的等级（自由纪念写在平日之后）', () => {
    const memorial = describeCelebration('Ss. Septem Fundatorum Ordinis Servorum B. M. V. pro commemoratione', '2027-02-17')
    expect(memorial.rank).toBe('自由纪念')
  })

  it('没有中文名称时退回拉丁标题', () => {
    expect(describeCelebration('Nomen ignotum memoria', '2027-01-01').name).toBe('Nomen ignotum memoria')
  })
})

describe('1962 年礼的标题', () => {
  it('把等级尾巴换成中文', () => {
    expect(describeOldRite('Die Octavæ Nativitatis Domini ~ I. classis')).toEqual({ title: 'Die Octavæ Nativitatis Domini', classLabel: '一等' })
    expect(describeOldRite('Feria III infra Hebdomadam I Adventus ~ III. classis').classLabel).toBe('三等')
    expect(describeOldRite('Die Secunda Januarii ~ IV. classis').classLabel).toBe('四等')
  })

  it('无法识别等级时原样保留标题', () => {
    expect(describeOldRite('Something odd')).toEqual({ title: 'Something odd', classLabel: '' })
  })
})

describe('日期工具', () => {
  it('前后一天跨月跨年，闰日也对', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(isDate('2027-02-29')).toBe(false)
    expect(isDate('2028-02-29')).toBe(true)
    expect(isDate(null)).toBe(false)
  })

  it('中文日期与星期', () => {
    expect(dateZh('2026-12-18')).toBe('2026年12月18日')
    expect(weekdayZh('2026-12-18')).toBe('星期五')
  })
})

describe('瞻礼单页的版面配置', () => {
  it('每个按钮都能在 halls.ts 里找到，名称、网址、图标沿用，颜色统一成「每日圣人录」的颜色', () => {
    const all = halls.flatMap(hall => hall.links ?? [])
    const unified = all.find(item => item.url === '/martyrology/')!.color
    for (const row of diesRows) {
      for (const link of linksOf(row)) {
        const original = all.find(item => item.url === link.url)!
        expect(link).toEqual({ ...original, color: unified })
      }
    }
  })

  it('1962 行的圣人录只用拉丁文，其行标题旁只写 1962', () => {
    const row = diesRows.find(item => item.key === 'rite1962')!
    expect(row.martyrologyLatinOnly).toBe(true)
    expect(row.subtitle).toBe('1962')
  })

  it('找不到的网址会报错，不会悄悄丢按钮', () => {
    expect(() => linksOf({ ...diesRows[0], links: ['/nope/'] })).toThrow('/nope/')
  })
})

describe('圣人录首条数据', () => {
  const table = JSON.parse(readFileSync('public/data/dies/martyrology-first.json', 'utf8')) as Record<string, { zh?: string, la?: string }>

  it('全年 366 天都有内容（含 2 月 29 日），每天至少有拉丁文', () => {
    expect(Object.keys(table)).toHaveLength(366)
    expect(table['02-29']?.la).toBeTruthy()
    for (const [key, entry] of Object.entries(table))
      expect(entry.la || entry.zh, key).toBeTruthy()
  })
})

describe('月历格子', () => {
  it('星期日在前，月首前和月末后补空，天数齐全', () => {
    // 2026 年 12 月：1 日是星期二，31 日是星期四
    const weeks = monthGrid(2026, 12)
    expect(weeks.every(week => week.length === 7)).toBe(true)
    expect(weeks[0].slice(0, 3)).toEqual([null, null, '2026-12-01'])
    expect(weeks.at(-1)![4]).toBe('2026-12-31')
    expect(weeks.flat().filter(Boolean)).toHaveLength(31)
  })

  it('闰年二月有 29 天；星期日开头的月份第一格就是 1 日', () => {
    expect(monthGrid(2028, 2).flat().filter(Boolean)).toHaveLength(29)
    expect(monthGrid(2026, 11)[0][0]).toBe('2026-11-01') // 2026-11-01 是星期日
  })
})