import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addDays, blockIds, HOURS, isDate, LiturgiaHorarumLoader, type Manifest, postureMarks } from './data'

const ROOT = 'public/data/liturgia-horarum-bundles/'
const localFetch = (async (url: string) => {
  const path = String(url).replace('/data/liturgia-horarum-bundles/', ROOT)
  try {
    return new Response(readFileSync(path.replace(/\?.*/, '')), { headers: { 'content-type': 'application/json' } })
  }
  catch {
    return new Response(null, { status: 404 })
  }
}) as typeof fetch

const manifest: Manifest = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'))
const sample = [manifest.from, '2026-04-02', '2026-04-04', '2026-11-02', '2026-12-25', manifest.to]
  .filter(date => date >= manifest.from && date <= manifest.to)

describe('Liturgia Horarum data', () => {
  it.each(sample)('loads every text of %s', async (date) => {
    const day = await new LiturgiaHorarumLoader(localFetch).day(date)
    expect(day.celebrations[day.defaultCelebration]).toBeDefined()
    for (const cel of day.celebrations) {
      expect(cel.hours.map(hour => hour.code)).toEqual(HOURS.map(hour => hour.code))
      for (const id of blockIds(cel))
        expect(typeof day.blocks[id], id).toBe('string')
    }
  })

  it.each(sample)('loads both Chinese versions of %s', async (date) => {
    const loader = new LiturgiaHorarumLoader(localFetch)
    for (const version of ['hkdlc', 'wanyou'] as const) {
      const blocks = await loader.chinese(date, version)
      expect(Object.keys(blocks).length, `${version} ${date}`).toBeGreaterThan(0)
      const day = await loader.day(date)
      const textOf = (html: string) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, '')
      for (const [id, rows] of Object.entries(blocks)) {
        expect(textOf(rows.map(row => row.la).join('')), id).toBe(textOf(day.blocks[id]))
        for (const { zh } of rows) {
          if (zh) {
            expect(['t', 's', 'o', 'c', 'm']).toContain(zh[0])
            expect(zh[1]).toEqual(expect.any(String))
          }
        }
      }
    }
  })

  it('gives the Saturday memorial of Our Lady her Lauds intercessions in Chinese, from the scanned book', async () => {
    // 2026-11-21: the Presentation of the Blessed Virgin Mary; its Preces (SPMVSr_PROSBY_0) are in no online source
    const loader = new LiturgiaHorarumLoader(localFetch)
    const blocks = await loader.chinese('2026-11-21', 'hkdlc')
    const row = Object.values(blocks).flat().find(r => r.key === 'SPMVSr_PROSBY_0')!
    expect(row.zh?.[0]).toBe('t')
    expect(row.zh?.[1]).toContain('義德的太陽')
    expect(row.zh?.[1].split('\n').length).toBe(10)
    const simplified = Object.values(await loader.chinese('2026-11-21', 'wanyou')).flat().find(r => r.key === 'SPMVSr_PROSBY_0')!
    expect(simplified.zh).toEqual(['t', expect.stringContaining('义德的太阳')])
  })

  it('gives Saint Clement (11-23) the book\'s martyr hymns, the whole responsory and the collect\'s closing formula', async () => {
    const loader = new LiturgiaHorarumLoader(localFetch)
    for (const version of ['hkdlc', 'wanyou'] as const) {
      const blocks = await loader.chinese('2026-11-23', version)
      const zhOf = (_id: string, key: string) => Object.values(blocks).flat().find(r => r.key === key)?.zh
      // hymns: the martyr hymn of the book (聖○○ is named by the page), not a bishop's or Saint Josaphat's
      for (const [id, key] of [['8f7091f38f648033', 'SCMM_cHYMNUS'], ['87af426b2d6ce779', 'SCMM_rHYMNUS']]) {
        const zh = zhOf(id, key)
        expect(zh?.[0], `${version} ${key}`).toBe('t')
        expect(zh?.[1]).toMatch(/[圣聖]○○/)
        expect(zh?.[1]).not.toMatch(/依勒内|若撒法|牧者|主教/)
      }
      // the responsory's second response is written out, the collect closes like the Latin
      expect(zhOf('5d200d475534ffdd', '23NOV_cCIT2#R')?.[1]).toMatch(/(?:答：.*\n领：.*\n)?答：因[为為]天主[拣揀][选選]了他，作[为為]自己的祭司。$/)
      expect(zhOf('4a8f0763da5dc491', '23NOV_MODLITBA')?.[1]).toMatch(/永生永王。[亚亞阿][孟们們]。$/)
    }
  })

  it('has the readings of the Apostles\' feasts that the two sources lack, from the 万有真原 day pages', async () => {
    // 2026-07-25: the alternative first reading (1 Cor 4, 1-16) and the second reading of Saint James
    const loader = new LiturgiaHorarumLoader(localFetch)
    const day = await loader.day('2026-07-25')
    const zh = await loader.chinese('2026-07-25', 'wanyou')
    const cel = day.celebrations[day.defaultCelebration]
    const first = cel.hours.find(h => h.code === 'mpc')!.versions[0].parts.find(p => 'block' in p && p.title === 'LECTIO PRIOR') as { block: string }
    const second = cel.hours.find(h => h.code === 'mpc')!.versions[0].parts.find(p => 'block' in p && p.title === 'LECTIO ALTERA') as { block: string }
    expect(zh[first.block].find(r => r.key === 'SCAP_OCR_cCIT1')?.zh?.[1]).toContain('我们要师法使徒们')
    expect(zh[second.block].find(r => r.key === '25JUL_cCIT2')?.zh?.[1]).toContain('金口')
    const hk = await loader.chinese('2026-07-25', 'hkdlc')
    expect(hk[first.block].find(r => r.key === 'SCAP_OCR_cCIT1')?.zh?.[2]).toBe('wanyou')
  })

  it('2026-12-13: readings are 万有真原’s own; the year-B Benedictus antiphon is shown as not corresponding', async () => {
    const loader = new LiturgiaHorarumLoader(localFetch)
    const day = await loader.day('2026-12-13')
    const cel = day.celebrations[day.defaultCelebration]
    const part = (hour: string, title: string) =>
      cel.hours.find(h => h.code === hour)!.versions[0].parts.find(p => 'block' in p && p.title === title) as { block: string }
    const wy = await loader.chinese('2026-12-13', 'wanyou')
    const first = wy[part('mpc', 'LECTIO PRIOR').block].find(r => r.key === 'ADV13NEc_CIT1')?.zh
    expect(first?.[1]).toContain('依撒意亚先知书29:12-24')
    expect(first?.[2]).toBeUndefined()
    const ben = wy[part('mrch', 'CANTICUM EVANGELICUM').block].find(r => r.key === 'ADV13NE_rBENEDIKTUSB')?.zh
    expect(ben?.[0]).toBe('o')
    expect(ben?.[1]).toContain('若翰在狱中')
    // Vespers: the Magnificat antiphon of year B, likewise
    const mag = wy[part('mv', 'CANTICUM EVANGELICUM').block].find(r => r.key === 'ADV13NE_vMAGNIFIKATB')?.zh
    expect(mag?.[0]).toBe('o')
    expect(mag?.[1]).toContain('你就是要来的那一位吗')
    const hk = await loader.chinese('2026-12-13', 'hkdlc')
    const hkBen = hk[part('mrch', 'CANTICUM EVANGELICUM').block].find(r => r.key === 'ADV13NE_rBENEDIKTUSB')?.zh
    expect(hkBen?.[0]).toBe('o')
    expect(hkBen?.[2]).toBe('wanyou')
  })

  it.each(['2023-12-17', '2028-12-17', '2034-12-17'])('%s: Sunday III of Advent on 17 December takes the short readings and intercessions of 17 December (LH I p. 220)', async (date) => {
    const loader = new LiturgiaHorarumLoader(localFetch)
    const day = await loader.day(date)
    const cel = day.celebrations[day.defaultCelebration]
    const block = (hour: string, title: string) =>
      (cel.hours.find(h => h.code === hour)!.versions[0].parts.find(p => 'block' in p && p.title === title) as { block: string }).block
    expect(day.blocks[block('mrch', 'LECTIO BREVIS')]).toContain('Is 11, 1-3a')
    expect(day.blocks[block('mrch', 'PRECES')]).toContain('Custódi plebem tuam')
    expect(day.blocks[block('mv', 'LECTIO BREVIS')]).toContain('1 Th 5, 23-24')
    expect(day.blocks[block('mpred', 'LECTIO BREVIS')]).toContain('Is 4, 2')
    const wy = await loader.chinese(date, 'wanyou')
    expect(wy[block('mrch', 'LECTIO BREVIS')].some(r => r.zh?.[1].includes('依11:1'))).toBe(true)
    expect(wy[block('mrch', 'PRECES')].some(r => r.zh?.[1].includes('天主父从永远就已决定拯救自己的子民'))).toBe(true)
  })

  it('shows 万有真原’s own text, marked as not corresponding, where the Latin has a unit it does not translate', async () => {
    // Lent I, year A: the Latin has its own Benedictus antiphon, the Chinese book prints one for every year
    const loader = new LiturgiaHorarumLoader(localFetch)
    const day = await loader.day('2023-02-26')
    const cel = day.celebrations[day.defaultCelebration]
    const lauds = cel.hours.find(h => h.code === 'mrch')!.versions[0].parts.find(p => 'block' in p && p.title === 'CANTICUM EVANGELICUM') as { block: string }
    const row = (await loader.chinese('2023-02-26', 'wanyou'))[lauds.block].find(r => r.key === 'POST1_rBENEDIKTUS1NEA')
    expect(row?.zh?.[0]).toBe('o')
    expect(row?.zh?.[1]).toContain('耶稣被圣神领往旷野')
    expect(row?.zh?.[2]).toBeUndefined()
  })

  it('offers the other version’s translation (alt) where the version’s own text does not correspond', async () => {
    const loader = new LiturgiaHorarumLoader(localFetch)
    const found: Array<{ date: string, key: string | null, own: string, alt: string }> = []
    for (const date of ['2022-02-28', '2023-01-14', '2023-04-30', '2025-12-17']) {
      const rows = Object.values(await loader.chinese(date, 'wanyou')).flat()
      for (const row of rows) {
        if (row.alt)
          found.push({ date, key: row.key, own: row.zh![0], alt: `${row.alt[0]}:${row.alt[2]}` })
      }
    }
    expect(found.length).toBeGreaterThan(0)
    for (const row of found) {
      expect(['o', 's']).toContain(row.own)
      expect(row.alt).toBe('t:hkdlc')
    }
    // the other way round: a row has alt only where the version's own text is not a translation
    const hk = Object.values(await loader.chinese('2025-12-17', 'hkdlc')).flat()
    for (const row of hk.filter(r => r.alt))
      expect(['o', 's']).toContain(row.zh![0])
  })

  it('has a Chinese antiphon at the Gospel canticles of year B/A/C Sundays from the page of the proper office', async () => {
    // [date, key, kind]: the 万有真原 page holds several offices (Corpus Christi, saints); the Sunday's own is taken
    const cases: Array<[string, string, string]> = [
      ['2027-06-26', '_13NE_1MAGNIFIKATB', 'o'], // I Vespers of Sunday 13, year B: another antiphon
      ['2030-03-03', '_8NE_vMAGNIFIKATB', 'o'],
      ['2027-06-20', '_12NE_vMAGNIFIKATB', 'o'],
      ['2027-04-11', 'VN1_rBENEDIKTUS3NEB', 'o'],
      ['2030-01-12', 'VIAN2_rBENEDIKTUS12', 't'], // the same antiphon: a translation
    ]
    const loader = new LiturgiaHorarumLoader(localFetch)
    for (const [date, key, kind] of cases) {
      const rows = Object.values(await loader.chinese(date, 'wanyou')).flat().filter(r => r.key === key && r.zh)
      expect(rows.length, `${date} ${key}`).toBeGreaterThan(0)
      expect(rows[0].zh![0], `${date} ${key}`).toBe(kind)
    }
  })

  it('has the Chinese readings, responsories and prayers that the automatic pairing could not place (万有真原 day pages, proper office chosen)', async () => {
    const cases: Array<[string, string, string]> = [
      ['2022-03-31', 'POST1_cCIT1_4STV', 't'], // Num 13:1-3,17-33 for 12,16–13,17-33
      ['2022-02-17', 'OCR6STVc_CIT2', 't'],
      ['2026-12-16', 'ADV13STRc_CIT2', 't'],
      ['2026-08-08', 'OCR18SOc_CIT1', 't'], // Hos 6:1-7:2 for 5,14–7,2: cut two verses shorter, the same reading
      ['2026-09-23', '23SEP_cCIT2', 'o'], // St Pius of Pietrelcina: the Chinese book prints another reading
      ['2026-03-07', '07MAR_rBENEDIKTUS', 't'],
    ]
    const loader = new LiturgiaHorarumLoader(localFetch)
    for (const [date, key, kind] of cases) {
      const day = await loader.day(date)
      const zh = Object.values(await loader.chinese(date, 'wanyou')).flat().filter(r => r.key === key && r.zh)
      expect(zh.length, `${date} ${key}`).toBeGreaterThan(0)
      expect(zh[0].zh![0], `${date} ${key}`).toBe(kind)
      expect(day.date).toBe(date)
    }
  })

  it('reports a date outside the data', async () => {
    await expect(new LiturgiaHorarumLoader(localFetch).day(addDays(manifest.to, 1))).rejects.toThrow()
  })

  it('marks posture only where it changes', () => {
    const part = (title: string | null) => ({ title, block: 'x' })
    expect(postureMarks('mrch', [part(null), part('HYMNUS'), part('PSALMODIA'), part('LECTIO BREVIS'), part('RESPONSORIUM BREVE'), part('CANTICUM EVANGELICUM'), part('PRECES'), part('ORATIO')]))
      .toEqual(['Stantes · 立', undefined, 'Sedentes vel stantes · 坐或立', 'Sedentes · 坐', undefined, 'Stantes · 立', undefined, undefined])
    expect(postureMarks('mi', [part(null)])).toEqual(['Stantes · 立'])
  })

  it('validates and steps civil dates', () => {
    expect(isDate('2027-02-29')).toBe(false)
    expect(isDate('2028-02-29')).toBe(true)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})
