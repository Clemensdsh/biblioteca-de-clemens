import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { epactOf, goldenNumber, lunaAge, lunaChinese, lunaInRange, lunaLatin, lunaLetterOf, type LunaFile } from './luna'

const luna = JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/martyrology/bilingual/luna.json'), 'utf8')) as LunaFile
const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)

describe('martyrology moon age (Ordo n. 10)', () => {
  it('has the table for all 366 days, 19 + 12 numbers each, every number 1–30', () => {
    const days = Object.entries(luna.days)
    expect(days).toHaveLength(366)
    for (const [key, day] of days) {
      expect(day.lower, key).toHaveLength(19)
      expect(day.upper, key).toHaveLength(12)
      for (const n of [...day.lower, ...day.upper])
        expect(n >= 1 && n <= 30, `${key}: ${n}`).toBe(true)
    }
  })

  it('keeps the translated days\' luna tables (zh.luna) identical to the book\'s numbers in luna.json', () => {
    // 译本里手录的月龄行曾从 7 月 31 日起大量出错；现由 scripts/martyrology/fix-zh-luna.mjs 按 luna.json 改正。
    // 以后继续译 1–6 月，若又抄错，这里会失败：用 fix-zh-luna.mjs 改，再重新生成每月 JSON。
    let checked = 0
    for (let month = 1; month <= 12; month++) {
      const file = resolve(process.cwd(), `public/data/martyrology/bilingual/${String(month).padStart(2, '0')}.json`)
      const data = JSON.parse(readFileSync(file, 'utf8')) as { days: Record<string, { zh?: { luna?: string[] } }> }
      for (const [key, day] of Object.entries(data.days)) {
        const lines = day.zh?.luna
        if (!lines)
          continue
        checked++
        expect(lines[1], key).toBe(luna.days[key].lower.join(' '))
        expect(lines[3], key).toBe(luna.days[key].upper.join(' '))
      }
    }
    expect(checked).toBeGreaterThanOrEqual(184)
  })

  it('reproduces the book\'s temporary table of golden number / epact / letter for 2004–2033', () => {
    // 书中“Tabella temporaria epactarum et litterarum Martyrologii（2004–2033）”（PDF 第 28 页）。原书有两处闰余印刷笔误
    // （译本照抄，并有译者注）：2015 年印作 IX（字母 k 应为 X），2033 年印作 X（字母 N 应为 XXIX）；这里按字母表更正。
    const table: Array<[number, number, number, string]> = [
      [2004, 10, 8, 'h'], [2005, 11, 19, 'u'], [2006, 12, 0, 'P'], [2007, 13, 11, 'l'], [2008, 14, 22, 'C'],
      [2009, 15, 3, 'c'], [2010, 16, 14, 'p'], [2011, 17, 25, 'F'], [2012, 18, 6, 'f'], [2013, 19, 17, 's'],
      [2014, 1, 29, 'N'], [2015, 2, 10, 'k'], [2016, 3, 21, 'B'], [2017, 4, 2, 'b'], [2018, 5, 13, 'n'],
      [2019, 6, 24, 'E'], [2020, 7, 5, 'e'], [2021, 8, 16, 'r'], [2022, 9, 27, 'H'], [2023, 10, 8, 'h'],
      [2024, 11, 19, 'u'], [2025, 12, 0, 'P'], [2026, 13, 11, 'l'], [2027, 14, 22, 'C'], [2028, 15, 3, 'c'],
      [2029, 16, 14, 'p'], [2030, 17, 25, 'F'], [2031, 18, 6, 'f'], [2032, 19, 17, 's'], [2033, 1, 29, 'N'],
    ]
    for (const [year, golden, epact, letter] of table) {
      expect(goldenNumber(year), String(year)).toBe(golden)
      expect(epactOf(year), String(year)).toBe(epact)
      expect(lunaLetterOf(year).letter, String(year)).toBe(letter)
    }
  })

  it('gives the book\'s worked examples (2005: Jan 1 → 20, Aug 2 → 26; 2011 F on Apr 13 → 10)', () => {
    expect(lunaAge(d(2005, 1, 1), luna)).toBe(20)
    expect(lunaAge(d(2005, 8, 2), luna)).toBe(26)
    expect(lunaAge(d(2011, 4, 13), luna)).toBe(10) // 金数 17 ≥ 12：取黑 F
  })

  it('puts the ecclesiastical paschal full moon (age 14) on the day Gauss\'s formula gives, 2004–2099 (leap years included)', () => {
    // 独立于书里的表：高斯公式的教会满月（3 月 21 日之后第 d 天），d = (19a + 24) mod 30，29→28，28 且 a ≥ 11 →27
    for (let year = 2004; year <= 2099; year++) {
      const a = year % 19
      let offset = (19 * a + 24) % 30
      if (offset === 29)
        offset = 28
      else if (offset === 28 && a >= 11)
        offset = 27
      const full = d(year, 3, 21 + offset)
      expect(lunaAge(full, luna), `${year}: ${full.toDateString()}`).toBe(14)
    }
  })

  it('follows the moon through every year: consecutive days differ by 1 (or wrap to 1 after 29/30), 2004–2060', () => {
    for (let year = 2004; year <= 2060; year++) {
      let previous: number | null = null
      for (let date = d(year, 1, 1); date.getFullYear() === year; date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) {
        const age = lunaAge(date, luna)
        expect(age, date.toDateString()).not.toBeNull()
        if (previous !== null) {
          const step = age! - previous
          // 书里的表在个别日子会跳一天（如 2 月 24 日），闰日与前一天同龄
          expect([0, 1, 2, -28, -29].includes(step) || age === 1 || age === 2, `${date.toDateString()}: ${previous} → ${age}`).toBe(true)
        }
        previous = age
      }
    }
  })

  it('golden number 1 years: one less than noted from Jan 1 until the lunation ends (2033, letter N)', () => {
    const noted = (day: number) => luna.days[`01-${String(day).padStart(2, '0')}`].upper[10] // N
    const firstOne = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].find(day => noted(day) === 1)!
    for (let day = 1; day < firstOne; day++)
      expect(lunaAge(d(2033, 1, day), luna), `Jan ${day}`).toBe(noted(day) - 1)
    expect(lunaAge(d(2033, 1, firstOne), luna)).toBe(1)
    expect(lunaAge(d(2033, 3, 1), luna)).toBe(luna.days['03-01'].upper[10]) // 其后照表
  })

  it('is only offered for 2004–2199', () => {
    expect(lunaInRange(2003)).toBe(false)
    expect(lunaInRange(2200)).toBe(false)
    expect(lunaAge(d(2200, 5, 1), luna)).toBeNull()
  })

  it('words the announcement in Latin and Chinese', () => {
    expect(lunaLatin(1)).toBe('Luna prima.')
    expect(lunaLatin(13)).toBe('Luna décima tértia.')
    expect(lunaLatin(18)).toBe('Luna duodevicésima.')
    expect(lunaLatin(23)).toBe('Luna vicésima tértia.')
    expect(lunaLatin(30)).toBe('Luna tricésima.')
    expect(lunaChinese(1)).toBe('月龄一。')
    expect(lunaChinese(10)).toBe('月龄十。')
    expect(lunaChinese(14)).toBe('月龄十四。')
    expect(lunaChinese(20)).toBe('月龄二十。')
    expect(lunaChinese(29)).toBe('月龄二十九。')
  })
})
