// 用仓库里提交的 public/data/siddur/（祷文全文与每日计划）检查几类日子；fetch 换成读本地文件。
// 另测构建脚本里的清理、脚注与 tal umatar 函数（只在构建时用，不进前端）。
import fs from 'node:fs'
import path from 'node:path'
import { HDate } from '@hebcal/core'
import { beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-expect-error 构建脚本是 .mjs，没有类型
import { extractFootnotes, sanitize, talUmatar } from '../../scripts/siddur/build-prayers.mjs'
import type { Plan, PlanLeaf, ServiceKey } from './prayers'
import { isSkip, leafBlocks, leafBody, leafEmpty, loadPrayerDay, loadServiceText, SERVICE_KEYS } from './prayers'

beforeAll(() => {
  vi.stubGlobal('fetch', async (url: string) => {
    const file = path.resolve('public', url.replace(/^\//, ''))
    return new Response(fs.readFileSync(file), { headers: { 'content-type': 'application/json' } })
  })
})

async function planOf(date: string, service: ServiceKey): Promise<Plan> {
  const { day, month } = await loadPrayerDay(date)
  const s = day![service]
  if (!('plan' in s))
    throw new Error(`${date} ${service}: ${s.unsupported}`)
  return month!.plans[s.plan]
}
const leaf = (p: Plan, id: string) => p.items.find(i => !isSkip(i) && i.id === id) as PlanLeaf | undefined
const skipped = (p: Plan, id: string) => p.items.some(i => isSkip(i) && i.skip.includes(id))

describe('siddur 完整祷文数据', () => {
  it('星期四：念 Tachanun 与托拉诵读，当日诗篇只放星期四那几段', async () => {
    const p = await planOf('2026-12-17', 'shacharit')
    expect(leaf(p, 'wsh.072')).toBeDefined()
    expect(leaf(p, 'wsh.083')?.reading).toBe(true)
    expect(leaf(p, 'wsh.097')?.segs).toEqual([0, 13, 14, 15])
  })

  it('星期二：长 Tachanun 省略，两处规则未定的叶给占位，托拉诵读整段省略', async () => {
    const p = await planOf('2026-12-15', 'shacharit')
    expect(skipped(p, 'wsh.072')).toBe(true)
    expect(leaf(p, 'wsh.073')?.ph?.rule).toBe('S1-17')
    expect(skipped(p, 'wsh.078')).toBe(true)
  })

  it('星期五晚上是安息日：晚祷本站暂不提供', async () => {
    const { day } = await loadPrayerDay('2026-12-18')
    expect(day!.maariv).toEqual({ unsupported: expect.stringContaining('安息日') })
    expect('plan' in day!.minchah).toBe(true)
  })

  it('Pesach Sheini 照书不念 Tachanun，并注明与 hebcal 不同', async () => {
    const p = await planOf('2027-05-21', 'shacharit')
    expect(skipped(p, 'wsh.070')).toBe(true)
    expect(p.notes?.[0].zh).toContain('Pesach Sheini')
  })

  it('数俄梅珥：晚祷只放当晚那一天', async () => {
    const p = await planOf('2027-05-20', 'maariv')
    expect(leaf(p, 'wma.033')?.segs).toContain(4 + 29)
  })

  it('hebcal 记为“有些会众不念 Tachanun”的日子给占位 S1-18', async () => {
    const p = await planOf('2027-06-14', 'shacharit')
    expect(leaf(p, 'wsh.070')?.ph).toMatchObject({ at: null, rule: 'S1-18' })
    expect(leafBody({ segs: [{ en: 'x', he: 'y' }] } as never, leaf(p, 'wsh.070')!)).toEqual([{ kind: 'ph', ph: leaf(p, 'wsh.070')!.ph }])
  })

  it('12 月 4 日晚：两种读法不一致的年份给占位 S1-16', async () => {
    const p = await planOf('2027-12-04', 'maariv')
    expect(leaf(p, 'wma.018')?.ph?.rule).toBe('S1-16')
  })

  it('每个计划里的段号都在叶节点范围内，三份全文都是 CC-BY', async () => {
    const { month } = await loadPrayerDay('2027-03-10')
    for (const service of SERVICE_KEYS) {
      const text = await loadServiceText(service)
      expect(text.meta.he.license).toBe('CC-BY')
      expect(text.meta.en.license).toBe('CC-BY')
      for (const plan of Object.values(month!.plans)) {
        for (const item of plan.items) {
          if (isSkip(item) || !(item.id in text.leaves))
            continue
          const n = text.leaves[item.id].segs.length
          for (const i of item.segs ?? [])
            expect(i).toBeLessThan(n)
        }
      }
    }
  })

  it('保留 881 条英文脚注；空叶节点照实标出', async () => {
    let fn = 0
    const empty: string[] = []
    for (const service of SERVICE_KEYS) {
      const text = await loadServiceText(service)
      for (const [id, l] of Object.entries(text.leaves)) {
        fn += l.segs.reduce((n, s) => n + (s.fn?.length ?? 0), 0)
        if (leafEmpty(l))
          empty.push(id)
      }
    }
    expect(fn).toBe(881)
    expect(empty.sort()).toEqual(['wma.032', 'wmi.024', 'wsh.105'])
  })

  it('连续的十人会众段合成一组，占位行放在原段的位置', () => {
    const segs = ['a', 'b', 'c', 'd'].map(t => ({ en: t, he: t }))
    const blocks = leafBlocks({ segs } as never, { id: 'x', minyan: [1, 2], ph: { at: 3, rule: 'T', zh: '' } })
    expect(blocks.map(b => b.kind)).toEqual(['seg', 'minyan', 'ph', 'seg'])
    expect(blocks[1].kind === 'minyan' && blocks[1].blocks.length).toBe(2)
  })
})

describe('siddur 祷文构建函数', () => {
  it('只留 b、i、small、big、br、sup，属性去掉；标签不配对时整段去标签', () => {
    expect(sanitize('<b class="x">A</b><span>B</span><br/>C & D')).toBe('<b>A</b>B<br>C &amp; D')
    expect(sanitize('<i>A</b>')).toBe('A')
  })

  it('脚注按 <i> 层数取到结束标签', () => {
    const r = extractFootnotes('Blessed<sup class="footnote-marker">3</sup><i class="footnote">See <i>Berachot</i> 31a.</i> are You')
    expect(r.html).toBe('Blessed<sup>3</sup> are You')
    expect(r.fn).toEqual([['3', 'See <i>Berachot</i> 31a.']])
  })

  it('v\'ten tal umatar：2026 年从 12 月 4 日晚起；2027 年两种读法不同时为 pending', () => {
    const t = (iso: string, evening: boolean) => {
      const d = new Date(`${iso}T12:00:00`)
      return talUmatar(d, evening, new HDate(evening ? new Date(d.getTime() + 86400000) : d))
    }
    expect(t('2026-12-04', false)).toBe('bracha')
    expect(t('2026-12-04', true)).toBe('tal')
    expect(t('2027-03-10', false)).toBe('tal')
    expect(t('2027-05-10', false)).toBe('bracha')
    expect(t('2027-12-04', true)).toBe('pending')
    expect(t('2027-12-06', false)).toBe('tal')
  })
})
