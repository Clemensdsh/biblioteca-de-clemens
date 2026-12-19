import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { choicesFor, ProperLoader, resolveSection } from './proper'

const root = join(__dirname, '..', '..', 'public')
const fetcher = (async (url: string) => {
  const body = readFileSync(join(root, url.split('?')[0]), 'utf8')
  return { ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => JSON.parse(body) }
}) as unknown as typeof fetch

describe('每日专有经文', () => {
  const loader = new ProperLoader(fetcher)

  it('四旬期第一周星期一：时期格式，拉丁与两家中文齐全', async () => {
    const day = await loader.day('2026-02-23')
    expect(day?.t.length).toBe(1)
    const choices = choicesFor(day!, 'Feria secunda') // 当日平日不在庆典列表里 → 时期格式
    const forms = await loader.forms(choices.map(c => c.id))
    const collect = resolveSection(choices[0], forms, 'collect')
    expect(collect?.la.lines.length).toBeGreaterThan(1)
    expect(collect?.la.conclFull).toContain('Per Dóminum nostrum')
    expect(collect?.taiwan?.lines.length).toBeGreaterThan(0)
    expect(collect?.wanyou?.lines.length).toBeGreaterThan(0)
  })

  it('圣人纪念日：专有集祷经 + 共同篇其余各节', async () => {
    const day = await loader.day('2025-02-05') // 圣亚加大
    const cel = day!.c.find(c => /Agathæ/.test(c.t))!
    const choices = choicesFor(day!, cel.t)
    expect(choices.length).toBeGreaterThan(1)
    const virgin = choices.find(c => c.id === 'commune:25')!
    const forms = await loader.forms(choices.flatMap(c => [c.id, c.base!].filter(Boolean)))
    const collect = resolveSection(virgin, forms, 'collect')
    const introit = resolveSection(virgin, forms, 'introit')
    expect(collect?.id).toBe(virgin.base) // 集祷经取圣人专有
    expect(introit?.id).toBe('commune:25') // 进堂咏取共同篇
  })

  it('待补拉丁的庆典不退回时期格式，而是整台回退共同篇（页面注明）', async () => {
    const year = JSON.parse(readFileSync(join(root, 'data/missale/proper/days/2025.json'), 'utf8')) as Record<string, any>
    const [date, entry] = Object.entries(year).find(([, e]) => e.c.some((c: any) => c.pending))!
    const cel = entry.c.find((c: any) => c.pending)
    const choices = choicesFor(await loader.day(date) as any, cel.t)
    expect(choices.length).toBeGreaterThan(0)
    expect(choices.every(c => c.id.startsWith('commune:'))).toBe(true)
  })

  it('瓜达卢佩圣母（12 月 12 日）不再错配到圣母访亲的格式', async () => {
    const day = await loader.day('2026-12-12')
    const cel = day!.c.find(c => /Guadalupe/.test(c.t))!
    expect(cel.pending).toBeTruthy()
    expect(cel.o.every(o => o.i.startsWith('commune:'))).toBe(true)
  })

  it('进堂咏不夹带“Non dicitur Glória”之类的礼规行', async () => {
    const day = await loader.day('2026-12-13')
    const forms = await loader.forms(day!.t)
    for (const form of forms.values())
      expect(form.la.introit?.lines.some(l => /^(Non )?[Dd]ic(itur|untur)\b/.test(l))).toBe(false)
  })

  it('每个选项的格式 id 都能找到', async () => {
    for (const date of ['2025-12-25', '2026-04-05', '2026-04-03', '2025-06-24', '2026-05-14']) {
      const day = await loader.day(date)
      const ids = day!.t.concat(day!.c.flatMap(c => c.o.flatMap(o => [o.i, o.b].filter(Boolean) as string[])))
      const forms = await loader.forms(ids)
      for (const id of ids) expect(forms.has(id), `${date} ${id}`).toBe(true)
    }
  })
})
