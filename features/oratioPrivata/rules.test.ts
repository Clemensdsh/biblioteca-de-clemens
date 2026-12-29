import { describe, expect, it } from 'vitest'
import { engineDays } from '../liturgiaHorarum/engineTestData'
import { addCivilDays, resolveCalendarDay } from '../liturgiaHorarum/engine/calendar/calendar'
import { eveningDay, marianAntiphon, openingHasAlleluia, teDeumToday } from './rules'

/** 一段日期里对经变化的日子：[日期, 对经] */
function transitions(from: string, to: string) {
  const out: Array<[string, string | null]> = []
  let prev: string | null | undefined
  for (let d = from; d <= to; d = addCivilDays(d, 1)) {
    const a = marianAntiphon(d)
    if (a !== prev) {
      out.push([d, a])
      prev = a
    }
  }
  return out
}

describe('晚祷圣母对经', () => {
  it('2026 年：降临期第一晚祷换 Alma；2/2 换 Ave；圣周三之后三日不放；复活节 Regina caeli；降临节后周一 Salve；降临期前一晚换回 Alma', () => {
    expect(transitions('2026-01-01', '2026-12-31')).toEqual([
      ['2026-01-01', 'alma'],
      ['2026-02-02', 'ave'], // 2/1 晚仍是 Alma
      ['2026-04-02', null], // 圣周四（4/1 圣周三晚仍是 Ave）
      ['2026-04-05', 'regina'], // 复活节
      ['2026-05-25', 'salve'], // 降临节后周一（5/24 降临节晚仍是 Regina caeli）
      ['2026-11-28', 'alma'], // 11/28 周六晚＝降临期第一主日的第一晚祷
    ])
  })

  it('每年：复活节前后与降临节前后的边界', () => {
    for (let y = 2021; y <= 2036; y++) {
      const easter = resolveCalendarDay(`${y}-06-01`).easter
      expect(marianAntiphon(addCivilDays(easter, -4))).toBe('ave') // 圣周三
      expect(marianAntiphon(addCivilDays(easter, -3))).toBeNull()
      expect(marianAntiphon(addCivilDays(easter, -2))).toBeNull()
      expect(marianAntiphon(addCivilDays(easter, -1))).toBeNull()
      expect(marianAntiphon(easter)).toBe('regina')
      expect(marianAntiphon(addCivilDays(easter, 48))).toBe('regina') // 降临节前夕＝降临节第一晚祷
      expect(marianAntiphon(addCivilDays(easter, 49))).toBe('regina')
      expect(marianAntiphon(addCivilDays(easter, 50))).toBe('salve')
      expect(marianAntiphon(`${y}-02-01`) === 'alma' || eveningDay(`${y}-02-01`).date === `${y}-02-02`).toBe(true)
      expect(marianAntiphon(`${y}-12-31`)).toBe('alma')
      expect(marianAntiphon(`${y}-01-15`)).toBe('alma')
      expect(marianAntiphon(`${y}-02-10`)).toBe('ave')
      expect(marianAntiphon(`${y}-10-10`)).toBe('salve')
    }
  })

  it('12/31 晚是 1/1 的第一晚祷', () => {
    expect(eveningDay('2026-12-31').date).toBe('2027-01-01')
  })
})

describe('Te Deum', () => {
  const cases: Array<[string, boolean, string]> = [
    ['2026-07-15', false, '常年期平日（纪念日）'],
    ['2026-07-12', true, '常年期主日'],
    ['2026-03-08', false, '四旬期主日'],
    ['2026-03-29', false, '圣枝主日'],
    ['2026-04-05', true, '复活节'],
    ['2026-04-08', true, '复活八日平日'],
    ['2026-04-11', true, '复活八日周六'],
    ['2026-04-12', true, '复活节第二主日'],
    ['2026-04-13', false, '八日之后'],
    ['2026-12-25', true, '圣诞'],
    ['2026-12-30', true, '圣诞八日平日'],
    ['2026-12-31', true, '圣诞八日平日'],
    ['2027-01-01', true, '天主之母节'],
    ['2027-01-02', false, '圣诞八日之后'],
    ['2026-08-15', true, '庆日'],
    ['2026-02-02', true, '主的节日（周一）'],
    ['2026-06-29', true, '庆日'],
    ['2026-12-27', true, '圣家节（主日）'],
    ['2026-11-02', false, '追思已亡'],
  ]
  for (const [date, expected, label] of cases) {
    it(`${date} ${label}：${expected ? '念' : '不念'}`, () => {
      expect(teDeumToday(date)).toBe(expected)
    })
  }
})

describe('与引擎逐日比对（2021–2036）', () => {
  it('开端启应有无阿肋路亚：晨祷按当天、晚祷按 E，与引擎晨祷、晚祷所用的行一致', () => {
    const bad: string[] = []
    for (const { day, blockRows } of engineDays()) {
      const cel = day.celebrations[day.defaultCelebration]
      const kinds: Record<string, string> = {}
      for (const code of ['mrch', 'mv'] as const) {
        const v = cel.hours.find(h => h.code === code)!.versions[0]
        const rows = v.parts.flatMap(p => ('block' in p ? blockRows[p.block] ?? [] : []))
        kinds[code] = rows.includes(566) ? 'A' : rows.includes(648) ? 'N' : '?'
      }
      const morning = openingHasAlleluia(resolveCalendarDay(day.date)) ? 'A' : 'N'
      const evening = openingHasAlleluia(eveningDay(day.date)) ? 'A' : 'N'
      if (kinds.mrch !== morning)
        bad.push(`${day.date} 晨 引擎${kinds.mrch} 规则${morning}`)
      if (kinds.mv !== evening)
        bad.push(`${day.date} 晚 引擎${kinds.mv} 规则${evening}`)
    }
    expect(bad).toEqual([])
  }, 120_000)

  it('Te Deum：与引擎诵读日课逐日一致，仅有已知例外（引擎在这几个主的节日的诵读日课里没有 Te Deum）', () => {
    const mism: string[] = []
    for (const { day, blockRows } of engineDays()) {
      const cel = day.celebrations[day.defaultCelebration]
      const v = cel.hours.find(h => h.code === 'mpc')!.versions[0]
      const engine = v.parts.some(p => 'block' in p && (blockRows[p.block] ?? []).includes(338))
      if (engine !== teDeumToday(day.date))
        mism.push(`${day.date} ${cel.title_la} 引擎${engine ? '有' : '无'}`)
    }
    const known = /Præsentatione Domini|Transfiguratione Domini|Exaltatione Sanctæ Crucis/
    const unexpected = mism.filter(m => !known.test(m))
    expect(unexpected).toEqual([])
  }, 120_000)
})
