import { describe, expect, it } from 'vitest'
import { defaultReadingNumbers, movableIdOf, riteForReadingDate } from './rite'

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)
const SAVED: Record<string, number> = { '12-26': 4, '12-27': 5, '12-28': 6, '01-25': 23, '03-19': 25, '06-24': 27 }

describe('riteForReadingDate: the day the reading takes place decides what is read', () => {
  // 2026 年复活节是 4 月 5 日（星期日）
  it('omits the reading on Holy Thursday, Good Friday and Holy Saturday (Ordo n. 8: lectio omnino excludatur)', () => {
    for (const day of [2, 3, 4]) {
      const rite = riteForReadingDate(d(2026, 4, day))
      expect(rite.mode, `April ${day}`).toBe('excluded')
      expect(rite.movable).toBeNull()
    }
  })

  it('on Holy Wednesday announces Thursday, then movable item 7 "the reading is omitted"', () => {
    const rite = riteForReadingDate(d(2026, 4, 1))
    expect(rite.mode).toBe('announce-omitted')
    expect(rite.movable).toBe(7)
    expect(rite.targetKey).toBe('04-02')
    expect(movableIdOf(rite.movable)).toBe('holy-triduum')
  })

  it('on Easter Sunday itself puts the memorial of Easter first, then announces the next day (Ordo n. 7)', () => {
    const rite = riteForReadingDate(d(2026, 4, 5))
    expect(rite.mode).toBe('normal')
    expect(rite.movable).toBe(8)
    expect(rite.targetKey).toBe('04-06')
    expect(movableIdOf(rite.movable)).toBe('easter-sunday')
  })

  it('does not announce Easter on Holy Saturday and has nothing special on Easter Monday', () => {
    expect(riteForReadingDate(d(2026, 4, 4)).movable).toBeNull()
    expect(riteForReadingDate(d(2026, 4, 6))).toMatchObject({ mode: 'normal', movable: null, targetKey: '04-07' })
  })

  it('announces other movable celebrations on the eve (the celebration of the announced day)', () => {
    const cases: Array<[string, Date, number]> = [
      ['Ash Wednesday (Feb 18 2026)', d(2026, 2, 17), 4],
      ['Lent I (Feb 22)', d(2026, 2, 21), 5],
      ['Palm Sunday (Mar 29)', d(2026, 3, 28), 6],
      ['Ascension (May 14)', d(2026, 5, 13), 9],
      ['Pentecost (May 24)', d(2026, 5, 23), 10],
      ['Trinity Sunday (May 31)', d(2026, 5, 30), 11],
      ['Corpus Christi (Jun 4)', d(2026, 6, 3), 12],
      ['Sacred Heart (Jun 12)', d(2026, 6, 11), 13],
      ['Immaculate Heart (Jun 13)', d(2026, 6, 12), 14],
      ['Christ the King (Nov 22)', d(2026, 11, 21), 15],
      ['Advent I (Nov 29)', d(2026, 11, 28), 1],
      ['Holy Family (Dec 27 2026)', d(2026, 12, 26), 2],
      ['Baptism of the Lord (Jan 10 2027)', d(2027, 1, 9), 3],
    ]
    for (const [name, date, n] of cases)
      expect(riteForReadingDate(date).movable, name).toBe(n)
  })

  // 书：圣家节是圣诞八日庆期内的主日；八日庆期内没有主日（圣诞节本身是主日）时在 12 月 30 日。
  // 圣人录提前一天宣报，所以这时在 12 月 29 日宣报（书里的“12 月 29 日”即宣报日，用户已确认）。
  it('puts the Holy Family on Dec 30 when Christmas is a Sunday (2022), announced on Dec 29', () => {
    expect(riteForReadingDate(d(2022, 12, 29)).movable).toBe(2)
    expect(riteForReadingDate(d(2022, 12, 28)).movable).toBeNull()
  })

  it('moves Ascension and Corpus Christi to Sunday only when the regional option is on (book notes 46, 47)', () => {
    // 2026: Easter Apr 5; Ascension Thu May 14 / Sun May 17; Corpus Christi Thu Jun 4 / Sun Jun 7
    expect(riteForReadingDate(d(2026, 5, 13)).movable).toBe(9)
    expect(riteForReadingDate(d(2026, 5, 16)).movable).toBeNull()
    expect(riteForReadingDate(d(2026, 5, 13), { ascensionOnSunday: true }).movable).toBeNull()
    expect(riteForReadingDate(d(2026, 5, 16), { ascensionOnSunday: true }).movable).toBe(9)
    expect(riteForReadingDate(d(2026, 6, 3)).movable).toBe(12)
    expect(riteForReadingDate(d(2026, 6, 6)).movable).toBeNull()
    expect(riteForReadingDate(d(2026, 6, 3), { corpusChristiOnSunday: true }).movable).toBeNull()
    expect(riteForReadingDate(d(2026, 6, 6), { corpusChristiOnSunday: true }).movable).toBe(12)
  })

  it('flags the Christmas proclamation on the eve of Christmas, and nothing on an ordinary day', () => {
    expect(riteForReadingDate(d(2026, 12, 24)).christmasProclamation).toBe(true)
    expect(riteForReadingDate(d(2026, 7, 16))).toMatchObject({ mode: 'normal', movable: null, christmasProclamation: false, targetKey: '07-17' })
  })

  it('reads the next day across a year boundary and in a leap year', () => {
    expect(riteForReadingDate(d(2026, 12, 31)).targetKey).toBe('01-01')
    expect(riteForReadingDate(d(2028, 2, 28)).targetKey).toBe('02-29')
    expect(riteForReadingDate(d(2027, 2, 28)).targetKey).toBe('03-01')
  })
})

describe('defaultReadingNumbers: the short reading belongs to the day of the reading', () => {
  it('uses the saint of the day when the date has one', () => {
    expect(defaultReadingNumbers(d(2026, 12, 26), SAVED)[0]).toBe(4)
    expect(defaultReadingNumbers(d(2026, 1, 25), SAVED)[0]).toBe(23)
  })

  it('follows the season for ordinary days', () => {
    expect(defaultReadingNumbers(d(2026, 7, 16), SAVED)).toEqual([21])
    expect(defaultReadingNumbers(d(2026, 12, 10), SAVED)[0]).toBe(1) // Advent
    expect(defaultReadingNumbers(d(2026, 2, 20), SAVED)[0]).toBe(10) // Lent
    expect(defaultReadingNumbers(d(2026, 4, 1), SAVED)[0]).toBe(11) // Holy Wednesday
    expect(defaultReadingNumbers(d(2026, 4, 5), SAVED)[0]).toBe(13) // Easter Sunday
    expect(defaultReadingNumbers(d(2026, 4, 20), SAVED)[0]).toBe(14) // Easter season
    expect(defaultReadingNumbers(d(2026, 5, 14), SAVED)[0]).toBe(15) // Ascension
    expect(defaultReadingNumbers(d(2026, 5, 24), SAVED)[0]).toBe(16) // Pentecost
    expect(defaultReadingNumbers(d(2026, 5, 31), SAVED)[0]).toBe(17) // Trinity
    expect(defaultReadingNumbers(d(2026, 11, 22), SAVED)[0]).toBe(20) // Christ the King
  })

  it('uses the Nativity reading on Dec 25 and the octave reading afterwards', () => {
    expect(defaultReadingNumbers(d(2026, 12, 25), SAVED).slice(0, 2)).toEqual([2, 3])
    expect(defaultReadingNumbers(d(2026, 12, 30), SAVED)[0]).toBe(3)
  })

  it('always ends with the ordinary-time reading as a fallback', () => {
    for (const date of [d(2026, 3, 3), d(2026, 9, 9), d(2026, 12, 25)])
      expect(defaultReadingNumbers(date, SAVED).at(-1)).toBe(21)
  })
})
