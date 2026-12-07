import { describe, expect, it } from 'vitest'
import { defaultHourSlug } from './defaultHour'

const at = (h: number, m = 0) => new Date(2026, 2, 10, h, m)

describe('按时间选默认时辰', () => {
  it('覆盖全天，边界取后一个时辰', () => {
    expect(defaultHourSlug(at(0, 0))).toBe('officium-lectionis')
    expect(defaultHourSlug(at(4, 59))).toBe('officium-lectionis')
    expect(defaultHourSlug(at(5, 0))).toBe('laudes')
    expect(defaultHourSlug(at(9, 29))).toBe('laudes')
    expect(defaultHourSlug(at(9, 30))).toBe('tertia')
    expect(defaultHourSlug(at(11, 30))).toBe('sexta')
    expect(defaultHourSlug(at(14, 30))).toBe('nona')
    expect(defaultHourSlug(at(17, 0))).toBe('vesperae')
    expect(defaultHourSlug(at(20, 59))).toBe('vesperae')
    expect(defaultHourSlug(at(21, 0))).toBe('completorium')
    expect(defaultHourSlug(at(23, 59))).toBe('completorium')
  })
})
