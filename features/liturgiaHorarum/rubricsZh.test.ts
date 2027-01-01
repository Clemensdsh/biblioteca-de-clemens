import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { rubricKey, rubricsZh, rubricText } from './rubricsZh'

const VIGIL_PENDING = /^(Evangelium|Vel Evangelium|Qui celebrationem Vigiliæ|Pro opportunitate, fieri potest homilia|Diaconus, vel, eo deficiente|\* Loco huius formulæ finalis|\(Benedictio aaronitica|Vel, tempore paschali|Tempore paschali:|Vel alia ex Missali|Oratio propria|Pro (pluribus|fratribus|papa|episcopo|fundatore|pastore|missionario|martyre|martyribus|sancta|sancto|sanctis|religios|educat|abbate))/

describe('rubricsZh', () => {
  it('translates a row that is only a rubric', () => {
    expect(rubricsZh('<p class="redsmall">Et, si fit dimissio, sequitur invitatio:</p>'))
      .toEqual({ alone: true, before: ['若有遣散礼，则接着邀请：'], after: [] })
  })

  it('puts a rubric before or after the text it sits beside, as the Latin does', () => {
    const before = rubricsZh('<div class="psalm"><p> <span class="redsmall"> Quando sequens psalmus adhibitus est ad Invitatorium, loco eius dicitur psalmus 94 (95).</span> <div class="psalm-name">Psalmus 23 (24)</div></div>')
    expect(before?.alone).toBe(false)
    expect(before?.before).toHaveLength(1)
    expect(before?.after).toEqual([])
    const after = rubricsZh('<div class="psalm"><p class="verse">Benedíctus&nbsp;*</p><p class="rubric">In fine huius cantici non dicitur <span class="normal">Glória</span> Patri.</p></div>')
    expect(after?.before).toEqual([])
    expect(after?.after).toEqual(['此圣歌结尾不念圣三光荣颂。'])
  })

  it('leaves a row without a listed rubric alone', () => {
    expect(rubricsZh('<p>Dóminus vobíscum.</p>')).toBeNull()
    expect(rubricsZh('<p class="redsmall">Nescio quid.</p>')).toBeNull()
  })

  it('has a translation for every rubric that stands alone in a row of the data', () => {
    // every Latin row of the engine's shards (lh-engine: core.json and shards/*.json, rows by id)
    const root = 'public/data/liturgia-horarum-bundles'
    const re = /<(span|p|div)\b[^>]*class="[^"]*\b(?:redsmall|rubric|rubric-always-display)\b[^"]*"[^>]*>[\s\S]*?<\/\1>/g
    const missing = new Set<string>()
    const files = [join(root, 'core.json'), ...readdirSync(join(root, 'shards')).map(f => join(root, 'shards', f))]
    for (const file of files) {
      const data = JSON.parse(readFileSync(file, 'utf8')) as { rows: Record<string, [string, string | null]> }
      for (const [la] of Object.values(data.rows)) {
        const found = [...la.matchAll(re)]
        if (!found.length || rubricKey(la.replace(re, '')))
          continue
        for (const m of found) {
          const key = rubricKey(m[0])
          // Appendix directions of the extended vigil ("Cantica et Evangelia") of the blessing formulae and of the commons' collects (library.json): their Chinese is in the Appendix of the Chinese volumes, not yet in the data
          if (!rubricText(key) && !VIGIL_PENDING.test(key))
            missing.add(key)
        }
      }
    }
    expect([...missing]).toEqual(['xxx'])      // a placeholder in the source
  })
})
