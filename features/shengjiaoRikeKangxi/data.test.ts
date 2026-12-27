import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { byScript, leafImageUrl, type SjrManifest, type SjrVolumeBundle, unitText } from './data'

const dataRoot = resolve(__dirname, '../../public/data/shengjiao-rike-kangxi')

describe('shengjiaoRikeKangxi schema and assets', () => {
  it('validates all 4 volume bundles, 96 sections, leaf images, and script modes', () => {
    const mfPath = resolve(dataRoot, 'manifest.json')
    expect(existsSync(mfPath)).toBe(true)

    const mf = JSON.parse(readFileSync(mfPath, 'utf-8')) as SjrManifest
    expect(mf.schemaVersion).toBe('shengjiao-rike-kangxi.v1')
    expect(mf.volumes.length).toBe(4)
    expect(mf.sections.length).toBe(96)

    let totalUnits = 0
    for (const vmeta of mf.volumes) {
      const vp = resolve(dataRoot, vmeta.dataFile)
      expect(existsSync(vp)).toBe(true)
      const bundle = JSON.parse(readFileSync(vp, 'utf-8')) as SjrVolumeBundle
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
              expect(leafImageUrl(lf)).toBe(`/data/shengjiao-rike-kangxi/leaves/${lid}.webp`)
              expect(existsSync(resolve(dataRoot, lf.image))).toBe(true)
            }
          }
        }
      }
    }

    expect(totalUnits).toBeGreaterThan(100)
    expect(byScript('hant', '聖教日課', '圣教日课')).toBe('聖教日課')
    expect(byScript('hans', '聖教日課', '圣教日课')).toBe('圣教日课')
  })
})
