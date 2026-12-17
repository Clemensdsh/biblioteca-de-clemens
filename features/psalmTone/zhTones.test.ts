import { describe, expect, it } from 'vitest'
import { jianpuOfLetter, jianpuOfPart, ZH_TONES, zhToneGabc } from './zhTones'

describe('Chinese psalm tones (天路妙音 127-134), GABC read back as the book\'s numbered notation', () => {
  it('has the eight tones, each with the book\'s key', () => {
    expect(ZH_TONES.map(t => `${t.name} ${t.key} ${t.clef}`)).toEqual([
      'I 1=F c4', 'II 1=A c4', 'III 1=A c4', 'IV 1=C c4', 'V 1=A c3', 'VI 1=C c4', 'VII 1=G c3', 'VIII 1=A c4',
    ])
  })

  it.each(ZH_TONES.map(t => [t.name, t] as const))('tone %s: start, flex, mediant and termination give the book\'s 简谱 note for note', (_name, t) => {
    expect(jianpuOfPart(t.start, t.tonic)).toBe(t.jianpu.start)
    expect(jianpuOfPart(t.flex, t.tonic)).toBe(t.jianpu.flex)
    expect(jianpuOfPart(t.mediant, t.tonic)).toBe(t.jianpu.mediant)
    expect(jianpuOfPart(t.termination, t.tonic)).toBe(t.jianpu.termination)
  })

  it('counts the characters of each part as the book does (一字位 = one group)', () => {
    const count = (s: string) => s.split(' ').length
    // 字位数: 起始 / 折转 / 中止 / 终止
    expect(ZH_TONES.map(t => [count(t.start), count(t.flex), count(t.mediant), count(t.termination)])).toEqual([
      [2, 1, 4, 4], // I
      [2, 1, 2, 4], // II
      [2, 1, 4, 3], // III: 终止 3 字
      [2, 1, 4, 5], // IV: 终止 5 字
      [2, 1, 2, 4], // V
      [2, 1, 3, 4], // VI
      [2, 1, 4, 4], // VII
      [2, 1, 2, 4], // VIII
    ])
  })

  it('reads single letters: tone I\'s h is 3, tone VII\'s g is 7 an octave below, tone II\'s k is 2 an octave above', () => {
    expect(jianpuOfLetter('h', 'f')).toBe('3')
    expect(jianpuOfLetter('g', 'h')).toBe('7,')
    expect(jianpuOfLetter('k', 'c')).toBe("2'")
  })

  it('writes the GABC of each tone with the clef first and a bar at the end', () => {
    for (const t of ZH_TONES) {
      const gabc = zhToneGabc(t)
      expect(gabc.startsWith(`(${t.clef}) `)).toBe(true)
      expect(gabc.endsWith('(::)')).toBe(true)
    }
    expect(zhToneGabc(ZH_TONES[0])).toContain('中*·4(ixi) 3(h) 2(g) 3(h)')
  })
})
