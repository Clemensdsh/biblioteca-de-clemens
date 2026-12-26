import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadHispanicDay, loadTitlesZh } from './hispanic'
import { cellFromHispanic, cellFromNewRite, cellFromOldRite, datesOfMonth, MONTH_RITES } from './month'
import { describeCelebration } from './newRite'

const dataDir = join(__dirname, '../../public/data/breviarium-gothicum-pl')
const load = async <T>(url: string): Promise<T> => JSON.parse(readFileSync(join(dataDir, url.replace('/data/breviarium-gothicum-pl/', '')), 'utf8')) as T

describe('瞻礼单月历：三种礼仪同一格式', () => {
  it('三种礼仪可选', () => {
    expect(MONTH_RITES.map(item => item.label)).toEqual(['罗马礼', '罗马礼 1962', '西哥特礼'])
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
    const christmas = cellFromHispanic(await loadHispanicDay('2026-12-25', load), zh)!
    expect(christmas).toMatchObject({ zh: '耶稣圣诞', rank: '六圆堂衣级', level: 'high' })
    const optional = await loadHispanicDay('2026-01-19', load)
    const cell = cellFromHispanic(optional, zh)!
    expect(cell.rank).toContain('可选')
    expect(cell.title.split('\n')).toHaveLength(optional.options.length + 1)
    // 同为六圆堂衣级时取圣人节日，不取借用的 Temporale
    expect(cellFromHispanic(await loadHispanicDay('2026-12-30', load), zh)!.zh).toContain('雅各伯')
  })

  it('某月的全部日期（闰年二月 29 天）', () => {
    expect(datesOfMonth(2028, 2)).toHaveLength(29)
    expect(datesOfMonth(2026, 12)[0]).toBe('2026-12-01')
  })
})
