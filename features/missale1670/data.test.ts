import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { byScript, leafImageUrl, type Missale1670Manifest, type Missale1670VolumeBundle, unitText } from './data'

const dataRoot = resolve(__dirname, '../../public/data/missale-1670')

describe('missale1670 5-volume schema and assets', () => {
  it('validates all 5 volumes, sections, leaf images, and script modes', () => {
    const mfPath = resolve(dataRoot, 'manifest.json')
    expect(existsSync(mfPath)).toBe(true)

    const mf = JSON.parse(readFileSync(mfPath, 'utf-8')) as Missale1670Manifest
    expect(mf.schemaVersion).toBe('missale-1670.v2')
    expect(mf.volumes.length).toBe(5)
    expect(mf.sections.length).toBeGreaterThan(20)

    let totalUnits = 0
    for (const vmeta of mf.volumes) {
      const vp = resolve(dataRoot, vmeta.dataFile)
      expect(existsSync(vp)).toBe(true)
      const bundle = JSON.parse(readFileSync(vp, 'utf-8')) as Missale1670VolumeBundle
      expect(bundle.volume).toBe(vmeta.volume)
      expect(bundle.sections.length).toBe(vmeta.sectionCount)

      for (const sec of bundle.sections) {
        expect(sec.groups.length).toBeGreaterThan(0)
        for (const g of sec.groups) {
          expect(g.units.length).toBeGreaterThan(0)
          for (const u of g.units) {
            totalUnits++
            expect(unitText(u, 'orig').length).toBeGreaterThan(0)
            expect(unitText(u, 'hant').length).toBeGreaterThan(0)
            expect(unitText(u, 'hans').length).toBeGreaterThan(0)
            for (const lid of u.leaves) {
              const lf = mf.leaves[lid]
              expect(lf).toBeDefined()
              expect(leafImageUrl(lf)).toBe(`/data/missale-1670/leaves/${lid}.webp`)
              expect(existsSync(resolve(dataRoot, lf.image))).toBe(true)
            }
          }
        }
      }
    }

    expect(totalUnits).toBeGreaterThan(200)
    expect(byScript('hant', '彌撒經典', '弥撒经典')).toBe('彌撒經典')
    expect(byScript('hans', '彌撒經典', '弥撒经典')).toBe('弥撒经典')
  })
})
