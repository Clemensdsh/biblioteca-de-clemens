import { describe, expect, it } from 'vitest'
import { passionFormOptions, passionRoleMark } from './passion'
import { resolveReadings } from './readings'
import type { PassionForm, ReadingEntry } from './readings'

const form = (id: 'long' | 'short', label: string): PassionForm => ({ id, label, lines: [{ t: 'x' }] })

describe('受难史', () => {
  it('可选的式取拉丁与各家中文的并集，长式在前', () => {
    const opts = passionFormOptions([form('short', '短式'), form('long', '长式')], [[form('long', '长式')], undefined])
    expect(opts.map(o => o.id)).toEqual(['long', 'short'])
  })

  it('圣周五只有一个式（全文），不需要选择', () => {
    const opts = passionFormOptions(undefined, [[form('long', '全文')]])
    expect(opts).toEqual([{ id: 'long', label: '全文' }])
  })

  it('某家缺短式时，短式仍可选（该家页面注明缺）', () => {
    const opts = passionFormOptions(undefined, [[form('long', '长式')], [form('long', '长式'), form('short', '短式')]])
    expect(opts.map(o => o.id)).toEqual(['long', 'short'])
  })

  it('角色标记', () => {
    expect(passionRoleMark('+')).toBe('†')
    expect(passionRoleMark('P')).toBe('O.')
  })

  it('日程里的 note（游行福音）随条目带到 resolveReadings', () => {
    const entries = new Map<string, ReadingEntry>([
      ['Pass|Mc', { passion: true, zh: {} }],
      ['Mc|11.1.10', { zh: {} }],
    ])
    const out = resolveReadings({ s: [{ slot: 'evangelium', key: 'Pass|Mc' }, { slot: 'evangelium', key: 'Mc|11.1.10', note: '游行福音' }] }, entries)
    expect(out.evangelium?.map(r => r.key)).toEqual(['Pass|Mc', 'Mc|11.1.10'])
    expect(out.evangelium?.[1].note).toBe('游行福音')
  })
})
