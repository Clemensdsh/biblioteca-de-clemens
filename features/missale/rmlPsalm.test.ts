import { describe, expect, it } from 'vitest'
// @ts-expect-error 离线脚本（.mjs），无类型声明
import { structurePsalm } from '../../scripts/missale/rml-psalm.mjs'

describe('答唱咏叠句与诗节分行（OCR 乱码标记）', () => {
  it('首行为叠句，诗节末尾的乱码标记作分隔，诗节号取 v', () => {
    const s = structurePsalm([
      '�· In domum Domini lretantes ibimus.',
      'Lretatus sum in eo quod dixérunt mihi:',
      '«In domum Domini ibimus ».',
      '2 Stantes iam sunt pedes nostri in portis tuis, Ierusalem. �·',
      '4 Illuc enim ascendérunt tribus, tribus Domini, testimonium Israel, ad confiténdum nomini Domini.',
      '5 Quia illic sedérunt sedes ad iudicium, sedes domus David. �·',
    ])
    expect(s.refrain).toBe('In domum Domini lretantes ibimus.')
    expect(s.stanzas).toHaveLength(2)
    expect(s.stanzas[0].lines).toHaveLength(3)
    expect(s.stanzas[1]).toMatchObject({ v: 4 })
    expect(s.stanzas[1].lines[1]).toBe('Quia illic sedérunt sedes ad iudicium, sedes domus David.')
  })
  it('不同写法的标记：J!i. / 111· / R. / yti.，行内并入的诗节号被删', () => {
    const s = structurePsalm([
      '111· Florébit in diébus eius.',
      '1 Deus, iudicium tuum regi da,',
      'et iustitiam tuam filio regis, 1 iudicet p6pulum tuum in iustitia. J:!i.',
      '7 Florébit in diébus eius iustitia. yti.',
      'Sit nomen eius benedictum. R.',
    ])
    expect(s.refrain).toBe('Florébit in diébus eius.')
    expect(s.stanzas.map(x => x.lines.length)).toEqual([2, 1, 1])
    expect(s.stanzas[0].lines[1]).toBe('et iustitiam tuam filio regis, iudicet p6pulum tuum in iustitia.')
  })
  it('真实拉丁词不被当作标记', () => {
    const s = structurePsalm(['R. Laudáte Dóminum.', 'Quia bonus est Dóminus, cantáte nómini eius, quóniam suávis est. tui.', 'Alleluia, quia in ætérnum misericórdia eius. in'])
    expect(s.stanzas.flatMap(x => x.lines).join(' ')).toContain('tui.')
  })
  it('叠句落在 rref 字段、后半在下一行', () => {
    const s = structurePsalm(['et abundántia pacis in ætérnum.', '1 Deus, iudicium tuum regi da, �·'], 'cf. 7)♀. Florébit in diébus eius iustitia')
    expect(s.refrain).toBe('Florébit in diébus eius iustitia et abundántia pacis in ætérnum.')
    expect(s.stanzas).toEqual([{ v: 1, lines: ['Deus, iudicium tuum regi da,'] }])
  })
})
