import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// 框架经文的拉中配对数据（scripts/martyrology/build-frame.mjs 生成）
type Variant = { cit: { la: string, zh: string }, la: string, zh: string }
type Frame = {
  luna: { la: string[], zh: string[] }
  ordo: { intra: { n: number, la: string[], zh: string[] }[], extra: { n: number, la: string[], zh: string[] }[] }
  movable: { n: number, title: { la: string, zh: string }, la: string[], zh: string[], note?: { la: string, zh: string } }[]
  readings: { n: number, group: string, date?: string, title: { la: string, zh: string }, variants: Variant[] }[]
  prayers: { head: { la: string[], zh: string[] }, items: { n: number, la: string[], zh: string[] }[] }
}

const frame = JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/martyrology/bilingual/frame.json'), 'utf8')) as Frame
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

describe('martyrology frame texts (Latin + Chinese)', () => {
  it('has the reading order: 1–12 inside the Liturgy of the Hours, 13–17 outside it, both languages present', () => {
    expect(frame.ordo.intra.map(item => item.n)).toEqual(range(1, 12))
    expect(frame.ordo.extra.map(item => item.n)).toEqual(range(13, 17))
    for (const item of [...frame.ordo.intra, ...frame.ordo.extra]) {
      expect(item.la.length, `ordo ${item.n} la`).toBeGreaterThan(0)
      expect(item.zh.length, `ordo ${item.n} zh`).toBeGreaterThan(0)
    }
    // 第 17 条不能混进后面的标题行
    expect(frame.ordo.extra[4].la.some(line => /ELOGIA|MOBILIBUS/.test(line))).toBe(false)
  })

  it('has the 15 movable-feast announcements, with the two footnotes in both languages', () => {
    expect(frame.movable.map(item => item.n)).toEqual(range(1, 15))
    for (const item of frame.movable) {
      expect(item.title.la && item.title.zh, `movable ${item.n} title`).toBeTruthy()
      expect(item.la.length, `movable ${item.n} la`).toBeGreaterThan(0)
      expect(item.la.length, `movable ${item.n} blocks match`).toBe(item.zh.length)
      expect(item.title.zh, 'no footnote digit left in the title').not.toMatch(/\d$/)
    }
    for (const n of [9, 12]) {
      const note = frame.movable[n - 1].note
      expect(note?.la.startsWith('Ubi sollemnitas'), `movable ${n} Latin note`).toBe(true)
      expect(note?.zh.startsWith('凡'), `movable ${n} Chinese note`).toBe(true)
    }
  })

  it('has the 58 short readings, every one with Latin and Chinese (the Triduum entry says the reading is omitted)', () => {
    expect(frame.readings.map(item => item.n)).toEqual(range(1, 58))
    expect(frame.readings.reduce((sum, item) => sum + item.variants.length, 0)).toBe(66)
    for (const reading of frame.readings) {
      expect(reading.title.la && reading.title.zh, `reading ${reading.n} title`).toBeTruthy()
      reading.variants.forEach((variant, k) => {
        expect(variant.la, `reading ${reading.n}.${k} la`).not.toBe('')
        expect(variant.zh, `reading ${reading.n}.${k} zh`).not.toBe('')
        if (reading.n !== 12)
          expect(variant.cit.la && variant.cit.zh, `reading ${reading.n}.${k} citation`).toBeTruthy()
        expect(variant.la, `reading ${reading.n}.${k} hyphen break`).not.toMatch(/\p{L}- \p{Ll}/u)
      })
    }
  })

  it('restores the readings the OCR had damaged (16 Pentecost, 21 second option, 56 citation)', () => {
    const r = (n: number) => frame.readings.find(item => item.n === n)!
    expect(r(16).title.la).toBe('Dominica Pentecostes')
    expect(r(16).variants[0].cit.la).toBe('Act 2, 2-4')
    expect(r(21).variants).toHaveLength(7)
    expect(r(21).variants[1].cit.la).toBe('Rom 11, 16-18')
    expect(r(21).variants[1].la.startsWith('Quod si primítiæ sanctæ sunt')).toBe(true)
    expect(r(27).variants[0].cit.la).toBe('Is 49, 7')
    expect(r(56).variants[0].cit.la).toBe('Sap 4, 1-2')
  })

  it('groups readings by season, saints and commons, with dates for the proper of saints', () => {
    const r = (n: number) => frame.readings.find(item => item.n === n)!
    expect(r(4).date).toBe('12-26')
    expect(r(22).group).toBe('sanctorum')
    expect(r(22).date).toBe('01-03')
    expect(r(37).group).toBe('communia')
  })

  it('has the 36 concluding prayers and the opening formula, without the chant text that follows in the book', () => {
    expect(frame.prayers.items.map(item => item.n)).toEqual(range(1, 36))
    for (const item of frame.prayers.items) {
      expect(item.la.length, `prayer ${item.n} la`).toBe(1)
      expect(item.zh.length, `prayer ${item.n} zh`).toBe(1)
    }
    expect(frame.prayers.items[35].la[0].endsWith('Per Christum.')).toBe(true)
    expect(frame.prayers.head.la.length).toBeGreaterThan(0)
    expect(frame.prayers.head.zh.length).toBeGreaterThan(0)
  })

  it('keeps the explanation of the moon announcement (paragraphs are not paired one to one)', () => {
    expect(frame.luna.la.length).toBeGreaterThan(5)
    expect(frame.luna.zh.length).toBeGreaterThan(5)
    expect(frame.luna.la.join(' ')).not.toContain('ORDO LECTIONIS MARTYROLOGII')
  })
})
