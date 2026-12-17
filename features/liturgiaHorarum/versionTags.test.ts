import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { versionTag } from '../../scripts/liturgia-horarum/version-tags.mjs'

const DIR = 'public/data/liturgia-horarum/cels/'
const cels = readdirSync(DIR).map(file => JSON.parse(readFileSync(DIR + file, 'utf8')) as {
  title_la: string
  rank: string
  hours: Array<{ code: string, versions: Array<{ label: string, tag?: string }> }>
})

describe('version tags (cels/*.json, written by scripts/liturgia-horarum/version-tags.mjs)', () => {
  it('tags every version, as its label says', () => {
    for (const cel of cels)
      for (const hour of cel.hours)
        for (const version of hour.versions) {
          expect(versionTag(version.label), version.label).not.toBeNull()
          expect(version.tag, `${cel.title_la} ${hour.code} ${version.label}`).toBe(versionTag(version.label))
        }
    // ~111,000 versions, 2 expect() calls each: 4.2-5.4 s here, so the default 5 s limit timed out under load (seen when other work ran alongside)
  }, 30000)

  it('has one default per hour', () => {
    for (const cel of cels)
      for (const hour of cel.hours)
        expect(hour.versions.filter(v => v.tag === 'default').length, `${cel.title_la} ${hour.code}`).toBe(1)
  })

  // The memorials whose texts are all proper (nothing to take from the common or the weekday) are the only ones
  // without "all optional parts from the weekday" in the Office of Readings, Lauds and Evening Prayer's first slot.
  // (Evening Prayer is also without it on a Saturday and the day before a solemnity: that hour is the next day's
  // first Vespers, so there is no memorial Evening Prayer to choose parts for.)
  it('offers "all from the weekday" for every memorial of the saints, in the readings hour and Lauds', () => {
    const allProper = /^(Memoria S\. Mariæ in sabbato|Sanctissimi Nominis Iesu|Ss\. Angelorum custodum)/
    for (const cel of cels) {
      if (!/memorial/.test(cel.rank) || allProper.test(cel.title_la))
        continue
      for (const hour of cel.hours.filter(h => ['mi', 'mpc', 'mrch'].includes(h.code)))
        expect(hour.versions.some(v => v.tag === 'feria:all'), `${cel.title_la} ${hour.code}`).toBe(true)
    }
  })

  it('offers the single-part weekday choices only along with the "all" one', () => {
    for (const cel of cels)
      for (const hour of cel.hours)
        if (hour.versions.some(v => v.tag?.startsWith('feria:') && v.tag !== 'feria:all'))
          expect(hour.versions.some(v => v.tag === 'feria:all'), `${cel.title_la} ${hour.code}`).toBe(true)
  })
})