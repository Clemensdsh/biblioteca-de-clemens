import { describe, expect, it } from 'vitest'
import { groupVerses } from './zhPoint'
import { allZhPsalms } from './zhData'

// (counts over the days the engine assembles for 2021–2036, alternative psalmodies included)
// The data marks no verse boundary (no blank lines, no numbers): a verse's second half is read to the line that ends a
// sentence, so it can be more than one line. How many verses that is, in the whole data:
describe('verses whose second half is more than one line', () => {
  const count = (version: 'hkdlc' | 'wanyou') => {
    let verses = 0
    const multi: string[][] = []
    for (const p of allZhPsalms(version)) {
      for (const v of groupVerses(p.body)) {
        verses++
        if (v.second.length > 1)
          multi.push([`${p.title}`, ...[...v.first, ...v.second].map(l => l.raw), String(v.second.length)])
      }
    }
    return { psalms: allZhPsalms(version).length, verses, multi }
  }

  it('香港本: 36 of 3505 verses, all with two lines', () => {
    const r = count('hkdlc')
    expect({ psalms: r.psalms, verses: r.verses, multi: r.multi.length }).toEqual({ psalms: 329, verses: 3505, multi: 36 })
    expect(new Set(r.multi.map(m => m.at(-1)))).toEqual(new Set(['2']))
    expect(r.multi.map(m => m[1])).toContain('我的仇敵辱罵我，使我心碎，※')
  }, 60000) // assembles 2021–2036

  it('万有真原: 21 of 3567 verses, twenty with two lines and one with three', () => {
    const r = count('wanyou')
    expect({ psalms: r.psalms, verses: r.verses, multi: r.multi.length }).toEqual({ psalms: 335, verses: 3567, multi: 21 })
    expect(r.multi.filter(m => m.at(-1) === '3')).toHaveLength(1)
    console.log('three-line example:', JSON.stringify(r.multi.find(m => m.at(-1) === '3')))
  }, 60000)
})
