import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BreviariumGothicumV2Loader, cardsOf, ROOT_PL } from './data'

// PL 版（正式页 /breviarium-gothicum/）：读 public/data/breviarium-gothicum-pl/ 里的真实导出
const dataDir = join(__dirname, '../../public/data/breviarium-gothicum-pl')
const fetcher = (async (url: string) => {
  const path = String(url).replace(ROOT_PL, '').replace(/\?v=.*$/, '')
  try {
    return new Response(readFileSync(join(dataDir, path), 'utf-8'), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  catch {
    return new Response('<html>', { status: 404, headers: { 'content-type': 'text/html' } })
  }
}) as typeof fetch

describe('PL export', () => {
  const loader = new BreviariumGothicumV2Loader(fetcher, ROOT_PL)

  it('covers 2026–2027', async () => {
    const manifest = await loader.manifest()
    expect(manifest.years).toEqual([2026, 2027])
  })

  it('a day loads with its text blocks, and every card with text has its block', async () => {
    const { day, blocks } = await loader.day('2026-06-29')
    expect(day.options.length).toBeGreaterThan(0)
    const cards = day.options.flatMap(o => o.cells.flatMap(c => c.sections.flatMap(cardsOf)))
    expect(cards.length).toBeGreaterThan(30)
    expect(cards.filter(c => c.b).every(c => blocks[c.b!])).toBe(true)
  })

  const keysOf = (cards: ReturnType<typeof cardsOf>): string[] => cards.flatMap(c => [...(c.b ? [c.b] : []), ...keysOf((c.refs || []).flatMap(r => r.targets || []))])

  it('an Advent day has the Chinese of its texts, sentence by sentence (D-074)', async () => {
    const { day, blocks, zh } = await loader.day('2026-11-15')
    expect(day.options[0].title).toMatch(/ADVENTUS/)
    // 将临期本台的段落（单元 0–672，原书 p52–93）；小时辰（书后 Liber Horarum）与圣咏集尚未翻译
    const keys = [...new Set(keysOf(day.options[0].cells.flatMap(c => c.sections.flatMap(cardsOf))))].filter(k => Number(k) <= 672)
    const withZh = keys.filter(k => zh[k])
    expect(withZh.length / keys.length).toBeGreaterThan(0.85)      // 其余是指针段（显示目标段的中文）
    for (const k of withZh) {
      expect(k in blocks).toBe(true)
      expect(zh[k].s.length).toBeGreaterThan(0)
      for (const [la, z] of zh[k].s) {
        if (/[A-Za-z]{2,}/.test(la))
          expect(z).toMatch(/[\u4E00-\u9FFF]/)
      }
    }
    expect(JSON.stringify(withZh.map(k => zh[k]))).not.toMatch(/——|【？】/)
  })

  it('a day outside the translated season has little Chinese yet', async () => {
    const { day, zh } = await loader.day('2026-06-29')
    const keys = [...new Set(keysOf(day.options.flatMap(o => o.cells.flatMap(c => c.sections.flatMap(cardsOf)))))]
    expect(keys.filter(k => zh[k]).length / keys.length).toBeLessThan(0.3)
  })

  it('hours carry the REGULA frame check note', async () => {
    const { day } = await loader.day('2026-03-31')
    const notes = day.options[0].cells.flatMap(c => c.sections.flatMap(s => s.items.filter(i => i.t === 'note').map(i => (i as { text: string }).text)))
    expect(notes.some(t => t.startsWith('按 REGULA 礼规框架核对'))).toBe(true)
  })
})
