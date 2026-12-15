// 用仓库里提交的 public/data/siddur/ 检查几类日子的数据（fetch 换成读本地文件）。
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadDay } from './readings'

beforeAll(() => {
  vi.stubGlobal('fetch', async (url: string) => {
    const file = path.resolve('public', url.replace(/^\//, ''))
    return new Response(fs.readFileSync(file), { headers: { 'content-type': 'application/json' } })
  })
})

describe('siddur 每日读经数据', () => {
  it('光明节第 4 天（平日）读当天的民数记段落', async () => {
    const { day } = await loadDay('2026-12-08')
    expect(day?.kind).toBe('today')
    expect(day?.readings.map(r => r.torah)).toEqual([['Numbers 7:30-7:41']])
  })

  it('没有读经的平日显示本周安息日段落与哈夫塔拉', async () => {
    const { day, month } = await loadDay('2026-12-15')
    expect(day?.hebrewDate.en).toBe('5th of Tevet, 5787')
    expect(day?.kind).toBe('week')
    expect(day?.readings[0].date).toBe('2026-12-19')
    expect(day?.readings[0].haftara).toEqual(['Ezekiel 37:15-37:28'])
    expect(month?.texts['Genesis 44:18-47:27'].en.license).toBe('Public Domain')
  })

  it('没有读经的平日只放本周段落的第 1 段（leyning 分段），另给全段链接', async () => {
    const { day, month } = await loadDay('2026-12-15')
    const r = day!.readings[0]
    expect(r.torah).toEqual(['Genesis 44:18-44:30'])
    expect(r.full).toEqual([{ ref: 'Genesis 44:18-47:27', url: 'https://www.sefaria.org/Genesis_44%3A18-47%3A27' }])
    const t = month!.texts['Genesis 44:18-44:30']
    expect(t.excerptOf).toBe('Genesis 44:18-47:27')
    expect(t.he.verses.map(v => v[0])).toEqual(t.en.verses.map(v => v[0]))
    expect(t.en.verses.at(-1)?.[0]).toBe('44:30')
  })

  it('光明节：存第几天与当晚蜡烛数，不用 hebcal 的“N Candles”名', async () => {
    const day = async (d: string) => (await loadDay(d)).day!.holidays.find(h => h.chanukah)?.chanukah
    expect(await day('2026-12-04')).toEqual({ day: null, candles: 1 })
    expect(await day('2026-12-08')).toEqual({ day: 4, candles: 5 })
    expect(await day('2026-12-12')).toEqual({ day: 8, candles: null })
  })

  it('斋日读出埃及记两段', async () => {
    const { day } = await loadDay('2026-12-20')
    expect(day?.readings[0].torah).toEqual(['Exodus 32:11-32:14', 'Exodus 34:1-34:10'])
  })

  it('海外 2027-06-19 读 Nasso', async () => {
    const { day } = await loadDay('2027-06-19')
    expect(day?.readings[0].name.en).toBe('Nasso')
  })

  it('当日诗篇按星期取 siddur 链接的诗篇，文本带版本与许可证', async () => {
    const { day, month } = await loadDay('2026-12-19') // 安息日
    expect(day?.psalm.ref).toBe('Psalms 92:1-16')
    const t = month!.texts[day!.psalm.ref]
    expect(t.source).toBe('Sefaria')
    expect(t.he.version).toBe('Tanach with Ta\'amei Hamikra')
    expect(t.en.version).toBe('The Holy Scriptures: A New Translation (JPS 1917)')
    expect(t.he.verses.map(v => v[0])).toEqual(t.en.verses.map(v => v[0]))
  })

  it('范围外的日期没有条目', async () => {
    const { day } = await loadDay('2030-01-01')
    expect(day).toBeUndefined()
  })
})
