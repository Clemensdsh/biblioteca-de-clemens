import { describe, expect, it } from 'vitest'
import ordoJson from '../missale/ordoMissae.json'
import type { OrdoData, OrdoSection } from '../missale/ordo'
import { seasonDay } from '../missale/calendar'
import { massWithHours } from './massHours'
import { combinationNotes, defaultOpening, LAUDES_AFTER_OL, LAUDES_IN_MASS, leadFilter, olFilter, OL_BEFORE_ANOTHER, unavailableReason } from './rules'

const sections = (ordoJson as unknown as OrdoData).sections
const ids = (list: OrdoSection[]) => list.flatMap(s => s.parts.map(p => p.id))
const slotIds = (list: OrdoSection[]) => list.flatMap(s => s.parts.flatMap(p => p.items.flatMap(i => i.type === 'slot' ? [i.id] : [])))

describe('诵读日课、晨祷与弥撒的连接', () => {
  it('诵读日课之后：省略结束祷词；晨祷省略引言', () => {
    expect(OL_BEFORE_ANOTHER.omit).toEqual(['ORATIO'])
    expect(LAUDES_AFTER_OL.omit).toEqual(['@lead'])
  })

  it('晨祷接弥撒：开始方式甲有引言与赞美诗，前面有诵读日课时不重念引言', () => {
    expect(LAUDES_IN_MASS.hymn(false).only).toEqual(['@lead', 'HYMNUS'])
    expect(LAUDES_IN_MASS.hymn(true).only).toEqual(['HYMNUS'])
  })

  it('弥撒结构：甲式用晨祷开头，省略悔罪礼，赞歌在领圣体后经之前', () => {
    const out = massWithHours(sections, { ol: false, opening: 'hymn', preces: false })
    const parts = ids(out)
    expect(parts).toContain('hours-opening')
    expect(parts).toContain('hours-psalmodia')
    expect(parts).not.toContain('actus-paenitentialis')
    expect(parts).not.toContain('ritus-initiales')
    expect(parts).toContain('collecta')
    const slots = slotIds(out)
    expect(slots.indexOf('hours-benedictus')).toBeGreaterThan(slots.indexOf('communio'))
    expect(slots.indexOf('hours-benedictus')).toBeLessThan(slots.indexOf('post-communionem'))
  })

  it('弥撒结构：乙式保留进堂咏与问候；诵读日课放在最前；祷词代替信友祷词', () => {
    const out = massWithHours(sections, { ol: true, opening: 'introitus', preces: true })
    expect(out[0].id).toBe('hours-ol')
    expect(ids(out)).toContain('ritus-initiales')
    expect(ids(out).indexOf('ritus-initiales')).toBeLessThan(ids(out).indexOf('hours-psalmodia'))
    expect(slotIds(out)).toContain('hours-preces')
    expect(slotIds(out)).not.toContain('oratio-universalis')
  })

  it('默认开始方式与不可合并的日子', () => {
    expect(defaultOpening(seasonDay('2026-03-10'), 'ferial')).toBe('hymn')
    expect(defaultOpening(seasonDay('2026-03-15'), 'sunday')).toBe('introitus')
    expect(unavailableReason(seasonDay('2026-04-03'))).toBeTruthy()
    expect(unavailableReason(seasonDay('2026-03-10'))).toBeUndefined()
  })

  it('三合一说明写明是串接', () => {
    expect(combinationNotes({ ol: true, laudes: true, missa: true }).join('')).toContain('串接')
  })

  it('序经：有序经时第一个祈祷省略引言；序经放在最前', () => {
    expect(olFilter({ inv: true, followed: true }).omit).toEqual(['@lead', 'ORATIO'])
    expect(olFilter({ inv: false, followed: true }).omit).toEqual(['ORATIO'])
    expect(leadFilter(true).omit).toEqual(['@lead'])
    expect(leadFilter(false).omit).toBeUndefined()
    const a = massWithHours(sections, { ol: true, opening: 'introitus', preces: false, inv: true })
    expect(a[0].id).toBe('hours-inv')
    expect(a[1].id).toBe('hours-ol')
    const b = massWithHours(sections, { ol: false, opening: 'hymn', preces: false, inv: true })
    expect(b[0].id).toBe('hours-inv')
    // 开头是进堂咏与问候、又没有诵读日课：序经没有位置
    const c = massWithHours(sections, { ol: false, opening: 'introitus', preces: false, inv: true })
    expect(c.some(s => s.id === 'hours-inv')).toBe(false)
  })
  it('诵读日课、晨祷与圣人录相连：说明引 99 号与程序第 1、5、6 条；与弥撒连接时不出圣人录说明', () => {
    expect(combinationNotes({ ol: true, laudes: true, missa: false, ms: true }).join('')).toContain('圣人录')
    expect(combinationNotes({ ol: false, laudes: true, missa: false, ms: true }).join('')).toContain('程序第 1、5、6 条')
    expect(combinationNotes({ ol: true, laudes: true, missa: true, ms: true }).join('')).not.toContain('晨祷之后接圣人录')
  })
})