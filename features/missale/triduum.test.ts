import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { seasonDay } from './calendar'
import ordoJson from './ordoMissae.json'
import triduumJson from './ordoTriduum.json'
import type { OrdoData, OrdoItem } from './ordo'
import { VIGIL_SLOTS } from './readings'
import praefJson from './praefationes.json'
import { cenaSections, chrismSections, isCenaDomini, triduumKind, triduumSections, triduumTitle } from './triduum'

const ordo = ordoJson as unknown as OrdoData
const triduum = triduumJson as unknown as OrdoData

function slots(items: OrdoItem[]): string[] {
  return items.flatMap((item) => {
    if (item.type === 'slot')
      return [item.id]
    if (item.type === 'choice')
      return item.options.flatMap(o => slots(o.items))
    if (item.type === 'cond')
      return [...slots(item.items), ...slots(item.else ?? [])]
    return []
  })
}

describe('圣三日专门界面', () => {
  it('源文件与 JSON 一致', () => {
    expect(() => execFileSync(process.execPath, ['scripts/missale/build-missale.mjs', '--check'], { stdio: 'pipe' })).not.toThrow()
  })

  it('按日期判定：2026-04-03 圣周五、2026-04-04 圣周六，圣周四与其他日子不用', () => {
    expect(triduumKind(seasonDay('2026-04-02'))).toBeUndefined()
    expect(triduumKind(seasonDay('2026-04-03'))).toBe('feria-vi')
    expect(triduumKind(seasonDay('2026-04-04'))).toBe('sabbato')
    expect(triduumKind(seasonDay('2026-04-05'))).toBeUndefined()
    expect(triduumKind(seasonDay('2025-04-18'))).toBe('feria-vi')
    expect(triduumKind(seasonDay('2025-04-19'))).toBe('sabbato')
  })

  it('每一大段的 id 带前缀 gf-/ss-/vp-，且没有重复', () => {
    const ids = triduum.sections.map(s => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids)
      expect(id).toMatch(/^(gf|ss|vp|ct|cm)-/)
  })

  it('各日选取的大段', () => {
    expect(triduumSections('feria-vi', 'vigilia', triduum, ordo).map(s => s.id)).toEqual(triduum.sections.filter(s => s.id.startsWith('gf-')).map(s => s.id))
    expect(triduumSections('sabbato', 'dies', triduum, ordo).map(s => s.id)).toEqual(['ss-sabbato'])
    const vigil = triduumSections('sabbato', 'vigilia', triduum, ordo).map(s => s.id)
    expect(vigil.slice(0, 5)).toEqual(['vp-initium', 'vp-lucernarium', 'vp-liturgia-verbi', 'vp-baptismalis', 'vp-eucharistica'])
    expect(vigil.slice(5)).toEqual(['liturgia-eucharistica', 'prex-eucharistica', 'ritus-communionis', 'ritus-conclusionis'])
  })

  it('圣周四主的晚餐弥撒：按日期判定，普通弥撒结构中嵌入 ct- 段落', () => {
    expect(isCenaDomini(seasonDay('2026-04-02'))).toBe(true)
    expect(isCenaDomini(seasonDay('2026-04-01'))).toBe(false)
    expect(isCenaDomini(seasonDay('2026-04-03'))).toBe(false)
    expect(cenaSections(triduum, ordo).map(s => s.id)).toEqual(['ct-initium', 'ritus-initiales', 'liturgia-verbi', 'ct-lotio', 'ct-oblatio', 'liturgia-eucharistica', 'prex-eucharistica', 'ct-canon', 'ritus-communionis', 'ct-translatio'])
  })

  it('圣油弥撒：普通弥撒结构中嵌入 cm- 段落，专用颂谢词在 praefationes.json 里', () => {
    expect(chrismSections(triduum, ordo).map(s => s.id)).toEqual(['cm-initium', 'cm-propria', 'ritus-initiales', 'liturgia-verbi', 'cm-promissiones', 'cm-oblatio', 'liturgia-eucharistica', 'prex-eucharistica', 'cm-infirmorum', 'ritus-communionis', 'cm-post-communionem', 'ritus-conclusionis', 'cm-processio'])
    expect((praefJson as unknown as OrdoData).sections.map(s => s.id)).toContain('sacerd')
  })

  it('圣周五的读经位置与受难史、复活前夕的专用位置都在源文件里，且和读经位置表一致', () => {
    const gf = triduumSections('feria-vi', 'vigilia', triduum, ordo).flatMap(s => s.parts.flatMap(p => slots(p.items)))
    expect(gf).toEqual(['lectio-1', 'psalmus', 'lectio-2', 'alleluia', 'evangelium'])
    const vp = triduumSections('sabbato', 'vigilia', triduum, ordo).filter(s => s.id.startsWith('vp-')).flatMap(s => s.parts.flatMap(p => slots(p.items)))
    const reading = vp.filter(id => id !== 'ordo-gloria')
    expect(reading).toEqual([...VIGIL_SLOTS.slice(0, 14), 'vp-epistola', 'vp-alleluia', 'evangelium'])
    expect(vp).toContain('ordo-gloria')
  })

  it('九篇读经里每篇旧约读经后的祷词都有拉丁与中文', () => {
    const section = triduum.sections.find(s => s.id === 'vp-liturgia-verbi')!
    for (let i = 1; i <= 7; i++) {
      const part = section.parts.find(p => p.id === `vp-${i}`)!
      const text = JSON.stringify(part.items)
      expect(text, `读经 ${i} 的祷词`).toContain('Per Christum')
      expect(text, `读经 ${i} 的中文祷词`).toContain('请大家祈祷')
    }
  })

  it('标题', () => {
    expect(triduumTitle('sabbato', 'vigilia').zh).toBe('复活前夕守夜礼')
    expect(triduumTitle('feria-vi', 'vigilia').la).toBe('Feria VI in Passione Domini')
  })
})
