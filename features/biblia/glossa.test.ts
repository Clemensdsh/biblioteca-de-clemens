import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { GlossaChapter } from './glossa'

describe('Glossa Ordinaria（玛窦福音）', () => {
  const chapters = Array.from({ length: 28 }, (_, i) => i + 1).map((c) => ({ c, d: JSON.parse(readFileSync(`public/data/biblia/glossa/mt/${c}.json`, 'utf8')) as GlossaChapter }))

  it('28 章齐全，每节的节号在玛窦该章范围内，条目有拉丁起首词', () => {
    const la = JSON.parse(readFileSync('public/data/biblia/vulgata/mt.json', 'utf8')) as { chapters: string[][] }
    for (const { c, d } of chapters) {
      expect(d.verses.length).toBeGreaterThan(0)
      for (const v of d.verses) {
        expect(v.v).toBeGreaterThanOrEqual(1)
        expect(v.v).toBeLessThanOrEqual(la.chapters[c - 1].length)
        expect(v.notes.length).toBeGreaterThan(0)
      }
    }
  })

  it('每条注释都有中文试译，没有新教写法', () => {
    const bad = ['上帝', '圣灵', '摩西', '耶和华', '撒但', '法利赛', '若尔当']
    for (const { c, d } of chapters) {
      for (const v of d.verses) {
        for (const n of v.notes) {
          // 只有起首词和 etc.（正文从略）的条目没有正文与译文；其余都要有译文
          const onlyLemma = !n.la && /etc\.$/.test(n.lemma) && !n.zh
          if (!onlyLemma) expect(n.zh, `${c}:${v.v} ${n.lemma}`).toBeTruthy()
          for (const b of bad) expect((n.zh ?? '').includes(b), `${c}:${v.v} 含“${b}”`).toBe(false)
          if (!n.la && n.zh) expect(n.zh).toBe('（底本此处无注释正文）')
          // etc. 只出现在起首词行：拉丁写“起首词 etc.”、中文写“……云云”，正文不再以 etc. 或“等等/云云”开头
          expect(/^\s*etc\b/i.test(n.la)).toBe(false)
          expect(/^(等等|云云)/.test(n.zh ?? '')).toBe(false)
          if (/ etc\.$/.test(n.lemma) || n.lemma === 'etc.') expect(n.lz ?? '').toMatch(/云云$/)
        }
      }
    }
  })
})

describe('功能覆盖清单 features.json', () => {
  it('列出的卷确实每章都有分片；没列出的卷不会被页面当作有数据', () => {
    const f = JSON.parse(readFileSync('public/data/biblia/features.json', 'utf8')) as { interlinearLa: string[], glossa: string[] }
    const books = (JSON.parse(readFileSync('public/data/biblia/vulgata/books.json', 'utf8')) as { books: Array<{ id: string, chapters: number }> }).books
    for (const b of books) {
      const has = (dir: string) => Array.from({ length: b.chapters }, (_, i) => i + 1).every((c) => existsSync(`public/data/biblia/${dir}/${b.id}/${c}.json`))
      expect(f.glossa.includes(b.id), `glossa ${b.id}`).toBe(has('glossa'))
      expect(f.interlinearLa.includes(b.id), `逐词 ${b.id}`).toBe(has('interlinear/la'))
    }
    expect(f.glossa).toContain('mt')
  })
})
