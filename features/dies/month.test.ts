import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { dayNameZh, loadHispanicDay, loadTitlesZh } from './hispanic'
import { chaldeanDay } from './chaldean'
import { cellFromChaldean, cellFromHispanic, cellFromNewRite, cellFromOldRite, datesOfMonth, MONTH_RITES } from './month'
import { describeCelebration } from './newRite'

const dataDir = join(__dirname, '../../public/data/breviarium-gothicum-pl')
const load = async <T>(url: string): Promise<T> => JSON.parse(readFileSync(join(dataDir, url.replace('/data/breviarium-gothicum-pl/', '')), 'utf8')) as T

describe('瞻礼单月历：各礼同一格式', () => {
  it('四种礼仪可选（加色丁礼与东叙利亚礼共用一个按钮）', () => {
    expect(MONTH_RITES.map(item => item.label)).toEqual(['罗马礼', '罗马礼 1962', '西哥特礼', '加色丁礼'])
  })

  it('罗马礼：默认礼仪日是平日而另有纪念时显示纪念；节日深底', () => {
    const cell = cellFromNewRite([
      describeCelebration('In Nativitate Domini, sollemnitas', '2026-12-25', true),
    ])!
    expect(cell.level).toBe('high')
    expect(cell.rank).toBe('节日')
  })

  it('1962：一等深底、二等浅底，中文名与拉丁都在', () => {
    expect(cellFromOldRite({ title: 'In Nativitate Domini', classLabel: '一等', titleZh: '耶稣圣诞' })).toMatchObject({ la: 'In Nativitate Domini', zh: '耶稣圣诞', rank: '一等', level: 'high' })
    expect(cellFromOldRite({ title: 'S. Stephani', classLabel: '二等', titleZh: '圣斯德望首先殉道' })!.level).toBe('feast')
    expect(cellFromOldRite({ title: 'Feria', classLabel: '四等' })!.level).toBe('')
  })

  it('西哥特礼：中文名 + 等级中文；六圆堂衣级深底；可选的日子标“可选”并在悬停里列出全部候选', async () => {
    const zh = await loadTitlesZh(load)
    const christmas = cellFromHispanic('2026-12-25', await loadHispanicDay('2026-12-25', load), zh)!
    expect(christmas).toMatchObject({ zh: '耶稣圣诞', rank: '六圆堂衣级', level: 'high' })
    const optional = await loadHispanicDay('2026-01-19', load)
    const cell = cellFromHispanic('2026-01-19', optional, zh)!
    expect(cell.rank).toContain('可选')
    expect(cell.title.split('\n')).toHaveLength(optional.options.length + 1)
    // 同为六圆堂衣级时取圣人节日，不取借用的 Temporale
    expect(cellFromHispanic('2026-12-30', await loadHispanicDay('2026-12-30', load), zh)!.zh).toContain('雅各伯')
    // 12/31 借用的圣诞日课不挂六圆堂衣级（D-059），格子写当天的圣高隆巴，悬停里注明沿用
    const dec31 = cellFromHispanic('2026-12-31', await loadHispanicDay('2026-12-31', load), zh)!
    expect(dec31.zh).toContain('高隆巴')
    expect(dec31.title).toContain('圣诞主显时期瞻礼五（书里没有这一天的日课，日课沿用：耶稣圣诞）')
  })

  it('礼仪日名：沿用别台的日子写“节期 + 瞻礼几”；书里只印“瞻礼几”的平日补节期名（D-059）', async () => {
    const zh = await loadTitlesZh(load)
    const dec31 = await loadHispanicDay('2026-12-31', load)
    expect(dayNameZh('2026-12-31', dec31, dec31.options[0], zh)).toBe('圣诞主显时期瞻礼五')
    const jan9 = await loadHispanicDay('2026-01-09', load)
    expect(cellFromHispanic('2026-01-09', jan9, zh)!.zh).toMatch(/^.+时期瞻礼六$/)
    const name = async (d: string) => { const x = await loadHispanicDay(d, load); return dayNameZh(d, x, x.options[0], zh) }
    expect(await name('2026-01-03')).toBe('一月朔日斋期第一日')
    expect(await name('2026-01-05')).toBe('一月朔日斋期第三日，即主显望日')
    expect(await name('2026-09-11')).toBe('九月朔日斋期第一日')
    expect(await name('2026-11-08')).toBe('十一月朔日斋期第一日')
    expect(await name('2026-01-13')).toBe('主显八日庆期')
  })

  it('加色丁礼：主节深底、庆节浅底、纪念无底色，外文是英文；主日写主日名；平日没有节日时格子空着，悬停三语', () => {
    const lord = cellFromChaldean(chaldeanDay('2026-12-25'))!
    expect([lord.zh, lord.rank, lord.level, lord.lang]).toEqual(['耶稣圣诞', '主节', 'high', 'en'])
    expect(lord.title).toContain('ܥܐܕܐ ܕܝܠܕܐ')
    const feast = cellFromChaldean(chaldeanDay('2026-12-06'))!
    expect([feast.zh, feast.rank, feast.level]).toEqual(['圣母领报', '庆节', 'feast'])
    expect(cellFromChaldean(chaldeanDay('2026-01-09'))!.level).toBe('')
    expect(cellFromChaldean(chaldeanDay('2026-11-08'))!.zh).toBe('祝圣教会期第二主日')
    const plain = cellFromChaldean(chaldeanDay('2026-11-10'))!
    expect([plain.zh, plain.la]).toEqual(['', ''])
    expect(plain.title.split('\n')).toEqual(['祝圣教会期第二周 星期二', 'ܬܠܬܒܫܒܐ · ܩܘܕܫ ܥܕܬܐ', 'Tuesday, Second Week of Dedication of the Church (Qudash Edta)'])
  })

  it('某月的全部日期（闰年二月 29 天）', () => {
    expect(datesOfMonth(2028, 2)).toHaveLength(29)
    expect(datesOfMonth(2026, 12)[0]).toBe('2026-12-01')
  })
})
