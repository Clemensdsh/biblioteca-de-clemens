import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadFullYears, loadHispanicDay, loadTitlesZh, titleZhOf } from './hispanic'

// 读真实导出（public/data/breviarium-gothicum-v2/summary/<year>.json，由 西班牙日课-v2/src/l8_summary.py 生成）
const dataDir = join(__dirname, '../../public/data/breviarium-gothicum-pl')
const load = async <T>(url: string): Promise<T> => JSON.parse(readFileSync(join(dataDir, url.replace('/data/breviarium-gothicum-pl/', '')), 'utf8')) as T

describe('瞻礼单 · 西哥特礼（哥特日课摘要）', () => {
  it('若翰洗者诞辰前的主日用书里那一台（Kalendarium p43、日课 p746），常年主日遇它按 REGULA p51 定下', async () => {
    const day = await loadHispanicDay('2026-06-21', load)
    expect(day.status).toBe('determined')
    expect(day.rule).toBe('p51')
    expect(day.options[0].title).toContain('PRO ADVENTU SANCTI JOANNIS')
  })
  it('圣诞前夕用书里 p93 那一台', async () => {
    const day = await loadHispanicDay('2026-12-24', load)
    expect(day.options[0].title).toContain('VIGILIA NATIVITATIS')
    expect(day.basis).toBe('book-office')
  })
  it('书里没写取哪一台的日子列出全部候选', async () => {
    const day = await loadHispanicDay('2026-01-19', load)
    expect(day.status).toBe('optional')
    expect(day.options.length).toBe(3)
  })
  it('覆盖 1900–2199，之外抛错', async () => {
    await expect(loadHispanicDay('1900-01-01', load)).resolves.toBeTruthy()
    await expect(loadHispanicDay('2199-12-31', load)).resolves.toBeTruthy()
    await expect(loadHispanicDay('2200-01-01', load)).rejects.toThrow()
  })
  it('日课标题都有中译（titles-zh.json，项目 D-056）；详细数据里带末尾标点的标题也查得到；等级有中文', async () => {
    const zh = await loadTitlesZh(load)
    expect(titleZhOf(zh, (await loadHispanicDay('2026-12-25', load)).options[0].title)).toBe('耶稣圣诞')
    expect(titleZhOf(zh, 'IN NATIVITATE DOMINI NOSTRI JESU CHRISTI.')).toBe('耶稣圣诞')
    expect(titleZhOf(zh, 'SABBATO SANCTAE MARIAE.')).toBe('特敬圣母')
    expect(zh.ranks['Sex capparum']).toBe('六圆堂衣级')
    for (const year of [1900, 2026, 2027, 2199]) {
      const summary = await load<Record<string, { options: { title: string }[] }>>(`summary/${year}.json`)
      for (const [date, day] of Object.entries(summary)) {
        for (const option of day.options)
          expect(titleZhOf(zh, option.title), `${date} ${option.title}`).toBeTruthy()
      }
    }
  })
  it('全文年份来自 manifest', async () => {
    expect(await loadFullYears(load)).toEqual([2026, 2027])
  })
})
