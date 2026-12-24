import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BreviariumGothicumV2Loader, cardsOf, type Option, scanUrl, type Section, TABS, tabsOf } from './data'

const dataDir = join(__dirname, '../../public/data/breviarium-gothicum-v2')

// The loader reads the real exported files, so this checks the export end to end.
const fetcher = (async (url: string) => {
  const path = String(url).replace('/data/breviarium-gothicum-v2/', '').replace(/\?v=.*$/, '')
  try {
    return new Response(readFileSync(join(dataDir, path), 'utf-8'), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  catch {
    return new Response('<html>', { status: 404, headers: { 'content-type': 'text/html' } })
  }
}) as typeof fetch

function section(items: Section['items'] = []): Section {
  return { kind: 'hour', title: 't', items }
}

describe('tabsOf', () => {
  it('keeps the fixed order of the hours and only those the office has', () => {
    const option = { id: '0', role: 'temporale', roleText: '', title: '', cells: [{ slug: 'vesperae', sections: [section()] }, { slug: 'matutinum', sections: [section()] }, { slug: 'vesperae-prior', sections: [section()] }] } as Option
    expect([...tabsOf(option).keys()]).toEqual(['vesperae-prior', 'matutinum', 'vesperae'])
    expect(TABS.map(t => t.slug)).toContain('ordo')
  })
})

describe('cardsOf', () => {
  it('returns slots only', () => {
    expect(cardsOf(section([{ t: 'rubric', text: 'x' }, { t: 'slot', label: 'A', b: '1' }, { t: 'note', text: 'n' }])).map(c => c.b)).toEqual(['1'])
  })
})

describe('exported data', () => {
  const loader = new BreviariumGothicumV2Loader(fetcher)

  it('a single-office day loads with all its text blocks', async () => {
    const { day, blocks } = await loader.day('2026-01-14')
    expect(day.status).toBe('single')
    expect(day.options).toHaveLength(1)
    const cards = day.options[0].cells.flatMap(c => c.sections.flatMap(cardsOf))
    expect(cards.length).toBeGreaterThan(30)
    expect(cards.filter(c => c.b).every(c => blocks[c.b!])).toBe(true)
    expect(JSON.stringify(day)).not.toMatch(/confidence|置信/)
  })

  it('an optional day lists every candidate and picks none', async () => {
    const { day } = await loader.day('2026-01-20')
    expect(day.status).toBe('optional')
    expect(day.options.map(o => o.role)).toEqual(['temporale', 'sanctorale'])
    expect(day.statusText).toContain('没有明文')
  })

  it('a determined day cites the printed rule', async () => {
    const { day } = await loader.day('2026-02-22')
    expect(day.status).toBe('determined')
    expect(day.determinedBy?.page).toBe('p51')
    expect(day.options).toHaveLength(1)
  })

  it('psalm pointers expand to the text of the psalm', async () => {
    const { day, blocks } = await loader.day('2026-01-14')
    const pointer = day.options[0].cells.flatMap(c => c.sections.flatMap(cardsOf)).find(c => c.label.startsWith('Psalmus 50') && c.refs?.length)
    expect(pointer?.refs?.[0].targets?.[0].b).toBeTruthy()
    expect(blocks[pointer!.refs![0].targets![0].b!].length).toBeGreaterThan(200)
  })

  it('reports a date outside the data', async () => {
    await expect(loader.day('2030-01-01')).rejects.toThrow('not in the data')
  })
})

describe('scanUrl', () => {
  it('uses the scans of the first export, three digits', () => {
    expect(scanUrl({ n: 51, f: '' })).toBe('/data/breviarium-gothicum/pages/p051.webp')
  })
})
