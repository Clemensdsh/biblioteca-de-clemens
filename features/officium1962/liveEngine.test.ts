import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadOldRiteDay } from '../dies/oldRite'
import { resolveOfficium1960BundleBaseUrl } from './engineConfig'
import { Officium1962Loader, UnavailableDateError } from './runtime'
import type { FetchLike } from './runtime/types'

const BUNDLES_DIR = join(process.cwd(), 'public/data/officium1962/bundles/1960')

function createBundleFetch(prefix = '/data/officium1962/bundles/1960', requested: string[] = []): FetchLike {
  return async (input: RequestInfo | URL) => {
    const url = String(input).replace(/\?.*$/, '')
    requested.push(url)
    if (!url.startsWith(`${prefix}/`))
      return new Response('not found', { status: 404 })
    const rel = url.slice(prefix.length + 1)
    const filePath = join(BUNDLES_DIR, rel)
    if (!existsSync(filePath))
      return new Response('not found', { status: 404 })
    return new Response(readFileSync(filePath, 'utf8'), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}

describe('Officium 1960 live browser engine integration', () => {
  it('resolves default and custom bundle base URLs cleanly', () => {
    expect(resolveOfficium1960BundleBaseUrl('/')).toBe('/data/officium1962/bundles/1960')
    expect(resolveOfficium1960BundleBaseUrl('/sub/')).toBe('/sub/data/officium1962/bundles/1960')
  })

  it('computes structured hours across 1900–2199 including leap years, First Vespers, and 2038+ martyrology', async () => {
    const requested: string[] = []
    const loader = new Officium1962Loader({
      bundleBaseUrl: 'https://static.example.test/officium-data/1960',
      fetch: createBundleFetch('https://static.example.test/officium-data/1960', requested),
    })

    // 1900 (century non-leap year) Easter Sunday
    const easter1900 = await loader.loadLiveHour('1900-04-15', 'laudes')
    expect(easter1900.day.liturgicalTitle).toBe('Dominica Resurrectionis ~ I. classis')
    expect(easter1900.headingZh).toEqual({ r: '一等', t: '耶稣复活主日' })
    expect(easter1900.hour.blocks.length).toBeGreaterThan(10)
    expect(requested[0]).toBe('https://static.example.test/officium-data/1960/manifest.json')

    // 1962-10-11 Maternity of the Blessed Virgin Mary
    const vaticanIIOpening = await loader.loadLiveHour('1962-10-11', 'laudes')
    expect(vaticanIIOpening.day.liturgicalTitle).toBe('Maternitatis Beatæ Mariæ Virginis ~ II. classis')
    expect(vaticanIIOpening.headingZh.r).toBe('二等')
    expect(vaticanIIOpening.headingZh.t).toContain('圣母')

    // 2026-12-29 Christmas octave + St. Thomas Becket commemoration
    const dec29 = await loader.loadLiveHour('2026-12-29', 'laudes')
    expect(dec29.day.commemorations).toEqual([])
    expect(dec29.headingZh.c).toContain('圣多默主教殉道')
    expect(dec29.hour.blocks.some(b => b.type === 'commemoration')).toBe(true)

    // 2026-10-31 Vesperae -> First Vespers of All Saints (cross-month shard loading)
    const allSaintsEve = await loader.loadLiveHour('2026-10-31', 'vesperae')
    expect(allSaintsEve.isFirstVespers).toBe(true)
    expect(allSaintsEve.eveDay?.date).toBe('2026-11-01')
    expect(allSaintsEve.eveHeadingZh?.t).toBe('诸圣瞻礼')
    expect(allSaintsEve.eveHeadingZh?.r).toBe('一等')

    // 2028-02-25 Leap-year St. Matthias shift (bisextile rule)
    const leapMatthias = await loader.loadLiveHour('2028-02-25', 'laudes')
    expect(leapMatthias.day.liturgicalTitle).toContain('Matthiæ')
    expect(leapMatthias.headingZh.r).toBe('二等')

    // 2038-04-25 Latest possible Easter, Prima with >=2038 martyrology boundary
    const prima2038 = await loader.loadLiveHour('2038-04-25', 'prima')
    expect(prima2038.headingZh).toEqual({ r: '一等', t: '耶稣复活主日' })
    expect(prima2038.hour.blocks.some(b => b.type === 'martyrology')).toBe(true)

    // 2199-12-25 Christmas Matutinum (9 lessons / 3 nocturns at upper year bound)
    const xmas2199 = await loader.loadLiveHour('2199-12-25', 'matutinum')
    expect(xmas2199.headingZh).toEqual({ r: '一等', t: '耶稣圣诞' })
    expect(xmas2199.hour.blocks.filter(b => b.type === 'reading').length).toBeGreaterThanOrEqual(9)
  })

  it('rejects dates outside 1900-01-01..2199-12-31', async () => {
    const loader = new Officium1962Loader({ fetch: createBundleFetch() })
    await expect(loader.loadLiveHour('1899-12-31', 'laudes')).rejects.toBeInstanceOf(UnavailableDateError)
    await expect(loader.loadLiveHour('2200-01-01', 'laudes')).rejects.toBeInstanceOf(UnavailableDateError)
  })

  it('loads lightweight bilingual day summaries for /dies/ without fetching psalms or martyrology shards', async () => {
    const requested: string[] = []
    const fetch = createBundleFetch('/data/officium1962/bundles/1960', requested)

    const ascFeria = await loadOldRiteDay('2025-06-02', { baseUrl: '/data/officium1962/bundles/1960', fetch })
    expect(ascFeria).toEqual({
      title: 'Feria II post Ascensionem',
      classLabel: '四等',
      titleZh: '平日：升天后主日',
      commemorationsZh: ['圣玛策林圣伯多禄及圣爱辣莫殉道'],
    })

    const thomasDay = await loadOldRiteDay('2026-12-29', { baseUrl: '/data/officium1962/bundles/1960', fetch })
    expect(thomasDay.classLabel).toBe('二等')
    expect(thomasDay.titleZh).toBe('耶稣圣诞后平日')
    expect(thomasDay.commemorationsZh).toContain('圣多默主教殉道')

    expect(requested.some(u => u.endsWith('/psalms.json'))).toBe(false)
    expect(requested.some(u => u.includes('martyrologium'))).toBe(false)
  })
})
