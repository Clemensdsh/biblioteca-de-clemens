import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { rubricKey, rubricsZh, rubricText } from './rubricsZh'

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
    expect(after?.after).toEqual(['此圣歌结尾不念《光荣经》。'])
  })

  it('leaves a row without a listed rubric alone', () => {
    expect(rubricsZh('<p>Dóminus vobíscum.</p>')).toBeNull()
    expect(rubricsZh('<p class="redsmall">Nescio quid.</p>')).toBeNull()
  })

  it('has a translation for every rubric that stands alone in a row of the data', () => {
    const root = 'public/data/liturgia-horarum/zh/rows'
    const re = /<(span|p|div)\b[^>]*class="[^"]*\b(?:redsmall|rubric|rubric-always-display)\b[^"]*"[^>]*>[\s\S]*?<\/\1>/g
    const missing = new Set<string>()
    for (const dir of ['titles', 'common']) {
      for (const f of readdirSync(join(root, dir))) {
        if (f === 'index.json')
          continue
        const data = JSON.parse(readFileSync(join(root, dir, f), 'utf8')) as Record<string, [string, string | null][]>
        for (const rows of Object.values(data)) {
          for (const [la] of rows) {
            const found = [...la.matchAll(re)]
            if (!found.length || rubricKey(la.replace(re, '')))
              continue
            for (const m of found) {
              const key = rubricKey(m[0])
              if (!rubricText(key))
                missing.add(key)
            }
          }
        }
      }
    }
    expect([...missing]).toEqual(['xxx'])      // a placeholder in the source
  })
})
