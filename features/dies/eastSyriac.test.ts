import { describe, expect, it } from 'vitest'
import { eastSyriacDay, julianEaster, lessonZh } from './eastSyriac'

const ids = (date: string) => eastSyriacDay(date).items.map(item => item.id)

/** 儒略历日期 → 公历 “YYYY-MM-DD”（1900-03-01 至 2100-02-28 相差 13 天，之后 14 天） */
function gregorianOf(jy: number, jm: number, jd: number): string {
  const t = new Date(Date.UTC(jy, jm - 1, jd))
  const offset = jy > 2100 || (jy === 2100 && jm >= 3) ? 14 : 13
  t.setUTCDate(t.getUTCDate() + offset)
  return t.toISOString().slice(0, 10)
}

describe('瞻礼单 · 东叙利亚礼（传统，儒略历）', () => {
  it('儒略历换算：公历 2026-01-07 是儒略历圣诞，2026-01-19 是主显节，2026-09-26 是十字圣架', () => {
    expect(eastSyriacDay('2026-01-07').julian).toBe('12月25日')
    expect(ids('2026-01-07')).toContain('nativity')
    expect(ids('2026-01-19')).toContain('epiphany')
    expect(ids('2026-09-26')).toContain('cross')
    expect(ids('2026-05-07')).toContain('george')
  })

  it('复活节按儒略历（与东正教同日）：2026 年是公历 4 月 12 日', () => {
    expect(ids('2026-04-12')).toContain('easter')
    expect(ids('2026-04-05')).toContain('hosanna')
    expect(ids('2026-04-09')).toContain('passover')
    expect(ids('2026-04-10')).toContain('passion')
    expect(ids('2026-04-17')).toContain('confessors')
    expect(ids('2026-05-21')).toContain('ascension')
    expect(ids('2026-05-31')).toContain('pentecost')
  })

  it('入大斋主日是复活节前 50 天；尼尼微祈求在复活节前 70 天起', () => {
    expect(ids('2026-02-22')).toContain('sawma1')
    expect(eastSyriacDay('2026-02-22').dayZh).toBe('大斋期第一主日')
    expect(ids('2026-02-02')).toContain('nineveh-1')
    expect(ids('2026-02-05')).toContain('nineveh-4')
  })

  it('2026 年主显期只有 4 个主日：星期五纪念照书合并，大斋前的星期五追思已亡', () => {
    expect(ids('2026-01-23')).toEqual(['fri-john'])
    expect(ids('2026-01-30')).toEqual(['fri-peterpaul', 'fri-evangelists'])
    expect(ids('2026-02-06')).toEqual(['fri-stephen', 'fri-awa'])
    expect(ids('2026-02-13')).toEqual(['fri-greek', 'fri-syrian'])
    expect(ids('2026-02-20')).toEqual(['fri-departed'])
    expect(eastSyriacDay('2026-02-01').dayZh).toBe('主显期第二、三主日')
    expect(eastSyriacDay('2026-02-01').readings.map(r => r.zh)).toEqual(['主显期第二主日', '主显期第三主日'])
  })

  it('每年十字圣架（儒略历 9/13）后的第一个主日用厄里亚期第四主日；十字圣架在第一主日前一周内时第一主日不动、下一主日用第四（1900–2199）', () => {
    let exceptions = 0
    for (let y = 1900; y <= 2199; y++) {
      const g = gregorianOf(y, 9, 13)
      const sunday = new Date(`${g}T12:00:00Z`)
      sunday.setUTCDate(sunday.getUTCDate() + (7 - sunday.getUTCDay()))
      const day = eastSyriacDay(sunday.toISOString().slice(0, 10))
      if (day.dayZh.startsWith('厄里亚期第一主日')) {
        exceptions++
        sunday.setUTCDate(sunday.getUTCDate() + 7)
        expect(eastSyriacDay(sunday.toISOString().slice(0, 10)).dayZh.startsWith('厄里亚期第四主日'), `${y}`).toBe(true)
      }
      else {
        expect(day.dayZh.startsWith('厄里亚期第四主日'), `${y}: ${day.dayZh}`).toBe(true)
      }
    }
    expect(exceptions).toBeGreaterThan(0)
  })

  it('每年主显期星期五都以追思已亡结束（复活节前 51 天，1900–2199）', () => {
    for (let y = 1900; y <= 2199; y++) {
      const e = julianEaster(y)
      expect(e).toBeGreaterThan(0)
      // 复活节前 51 天的星期五
      const easter = eastSyriacDayOfEaster(y)
      const t = new Date(`${easter}T12:00:00Z`)
      t.setUTCDate(t.getUTCDate() - 51)
      expect(ids(t.toISOString().slice(0, 10)), `${y}`).toContain('fri-departed')
    }
  })

  it('Kashkul 固定日期表的地方纪念：固定日期与“第几个星期几”，排在最后，没有读经', () => {
    // 儒略历 9/8 = 公历 2026-09-21
    const day = eastSyriacDay('2026-09-21')
    expect(day.items.at(-1)).toMatchObject({ id: 'local-mary-nativity', local: true, kashkul: true, rank: '' })
    expect(day.readings.some(r => r.zh.includes('圣母诞辰'))).toBe(false)
    // 三月第一个星期三、十月第一个星期一（儒略历）
    for (const [id, from, wd] of [['local-giwargis-mar', '2026-03-14', 3], ['local-giwargis-oct', '2026-10-14', 1]] as [string, string, number][]) {
      const hits: string[] = []
      for (let i = 0; i < 7; i++) {
        const t = new Date(`${from}T12:00:00Z`)
        t.setUTCDate(t.getUTCDate() + i)
        const g = t.toISOString().slice(0, 10)
        if (ids(g).includes(id))
          hits.push(g)
      }
      expect(hits.length, id).toBe(1)
      expect(new Date(`${hits[0]}T12:00:00Z`).getUTCDay()).toBe(wd)
    }
    // 标星号已废的（如儒略历 9/1 拉班·霍尔米兹）不收
    expect(eastSyriacDay('2026-09-14').items.map(i => i.id)).toEqual([])
  })

  it('读经换成中文书名', () => {
    expect(lessonZh('Isa 7:10-16; 9:1-4, 6-8; Mic 4:1-5:6')).toBe('依 7:10–16；9:1–4, 6–8；米 4:1–5:6')
    expect(lessonZh('Gen 24:50-end; 25:12-29')).toBe('创 24:50至章末；25:12–29')
    expect(lessonZh('Eph 2:19-3:end')).toBe('弗 2:19至3章末')
    expect(eastSyriacDay('2026-01-07').readings[0].lessons).toEqual(['', '依 7:10–16；9:1–4, 6–8；米 4:1–5:6；5:7–10', '', '迦 3:15–4:7', '路 2:1–21'])
  })

  it('照别台的读经（“As on …’s day”）', () => {
    const hurmizd = eastSyriacDay('2026-04-27')
    expect(hurmizd.items.map(i => i.id)).toContain('hurmizd')
    expect(hurmizd.readings.find(r => r.zh.includes('霍尔米兹'))!.lessons[1]).toBe('依 41:8–17')
  })

  it('圣诞落在主日时只有一个圣诞期主日，圣母纪念在圣诞后的星期五', () => {
    // 儒略历 2022-12-25 是主日（公历 2023-01-07 星期六？按儒略历星期算）
    for (let y = 1990; y <= 2060; y++) {
      const g = gregorianOf(y, 12, 25)
      if (new Date(`${g}T12:00:00Z`).getUTCDay() !== 0)
        continue
      const fri = new Date(`${g}T12:00:00Z`)
      fri.setUTCDate(fri.getUTCDate() + 5)
      expect(ids(fri.toISOString().slice(0, 10)), `${y}`).toContain('fri-mary')
      const next = new Date(`${g}T12:00:00Z`)
      next.setUTCDate(next.getUTCDate() + 7)
      expect(eastSyriacDay(next.toISOString().slice(0, 10)).dayZh).toBe('圣诞期第一主日')
      const after = new Date(`${g}T12:00:00Z`)
      after.setUTCDate(after.getUTCDate() + 14)
      expect(eastSyriacDay(after.toISOString().slice(0, 10)).dayZh).toBe('主显期第一主日')
    }
  })
})

/** 儒略历复活节换成公历日期 */
function eastSyriacDayOfEaster(y: number): string {
  for (let m = 3; m <= 4; m++) {
    for (let d = 1; d <= 31; d++) {
      if (m === 3 && d < 22)
        continue
      if (m === 4 && d > 25)
        break
      const g = gregorianOf(y, m, d)
      if (eastSyriacDay(g).items.some(i => i.id === 'easter'))
        return g
    }
  }
  throw new Error(`no easter ${y}`)
}
