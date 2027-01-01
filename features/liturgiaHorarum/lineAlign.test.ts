import { describe, expect, it } from 'vitest'
import { alignLines, OMIT_ZH, splitPaterZh } from './lineAlign'
import { formatZh } from './zhFormat'

const PATER_ZH = '我们的天父，愿你的名受显扬；愿你的国来临；愿你的旨意奉行在人间，如同在天上。求你今天赏给我们日用的食粮；求你宽恕我们的罪过，如同我们宽恕别人一样；不要让我们陷于诱惑，但救我们免于凶恶。'
const PATER_LA = '<p>\n<span class="bold">Pater noster, qui es in cælis,\n<br/>sanctificétur nomen tuum;\n<br/>advéniat regnum tuum;\n<br/>fiat volúntas tua, sicut in cælo et in terra.\n<br/>Panem nostrum cotidiánum da nobis hódie;\n<br/>et dimítte nobis débita nostra,\n<br/>sicut et nos dimíttimus debitóribus nostris;\n<br/>et ne nos indúcas in tentatiónem;\n<br/>sed líbera nos a malo.</span></p>'

describe('lineAlign', () => {
  it('splits the Lord\'s Prayer into the nine lines of the Latin', () => {
    const lines = splitPaterZh(PATER_ZH)!
    expect(lines).toHaveLength(9)
    expect(lines[0]).toBe('我们的天父，')
    expect(lines[5]).toBe('求你宽恕我们的罪过，')
    expect(lines.join('')).toBe(PATER_ZH)
    const groups = alignLines('FIX:PATER', PATER_LA, PATER_ZH)!
    expect(groups).toHaveLength(9)
    expect(groups[1].la).toContain('sanctificétur nomen tuum;')
    expect(groups[1].zh).toEqual(['愿你的名受显扬；'])
  })

  it('leaves a Lord\'s Prayer that does not fit whole', () => {
    expect(splitPaterZh('我们的天父，愿你的名受显扬。')).toBeNull()
    expect(alignLines('FIX:PATER', PATER_LA, '别的文本')).toBeNull()
  })

  it('formats the printed omission direction of the Te Deum as a rubric', () => {
    expect(OMIT_ZH.test('（以下数节可以省略）')).toBe(true)
    expect(OMIT_ZH.test('（以下數節可以省略）')).toBe(true)
    const lines = formatZh('FIX:TE_DEUM', '赞主诗\n天主，我们赞美你；†\n（以下数节可以省略）\n上主，求你拯救你的子民，', '')
    expect(lines.map(l => l.cls)).toEqual(['body', 'rubric', 'body'])
  })

  it('formats the Lord\'s Prayer in nine lines', () => {
    expect(formatZh('FIX:PATER', PATER_ZH, PATER_LA)).toHaveLength(9)
  })
})
