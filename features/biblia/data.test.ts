import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { chapterRows, glossSegments, type LatinBook, type ZhBook } from './data'

const load = (id: string) => JSON.parse(readFileSync(`public/data/biblia/vulgata/${id}.json`, 'utf8')) as LatinBook

describe('拉丁分片', () => {
  it('四福音的章数与节数与书目一致', () => {
    const idx = JSON.parse(readFileSync('public/data/biblia/vulgata/books.json', 'utf8')) as { books: Array<{ id: string, chapters: number, verses: number[] }> }
    expect(idx.books.map((b) => b.id)).toEqual(['mt', 'mc', 'lc', 'jo'])
    for (const b of idx.books) {
      const d = load(b.id)
      expect(d.chapters.length).toBe(b.chapters)
      expect(d.chapters.map((c) => c.length)).toEqual(b.verses)
      expect(d.chapters.flat().every((t) => t.length > 0)).toBe(true)
    }
  })

  it('已知节数：玛 1070、谷 677、路 1151、若 879', () => {
    const n = (id: string) => load(id).chapters.flat().length
    expect([n('mt'), n('mc'), n('lc'), n('jo')]).toEqual([1070, 677, 1151, 879])
  })
})

describe('glossSegments', () => {
  it('无小字时整段返回', () => {
    expect(glossSegments('abc')).toEqual([{ t: 'abc', small: false }])
  })
  it('按区间切出小字', () => {
    expect(glossSegments('甲乙丙丁戊', [[1, 3]])).toEqual([
      { t: '甲', small: false },
      { t: '乙丙', small: true },
      { t: '丁戊', small: false },
    ])
  })
})

describe('chapterRows', () => {
  const la: LatinBook = { id: 'x', la: 'X', zh: '甲', chapters: [['a', 'b', 'c']] }
  it('没有中文时只给拉丁', () => {
    expect(chapterRows(la, null, 1).map((r) => [r.v, r.la, r.zh])).toEqual([[1, 'a', undefined], [2, 'b', undefined], [3, 'c', undefined]])
  })
  it('按节号合并中文（缺的节留空）', () => {
    const zh: ZhBook = { id: 'x', name: '甲', chapters: [{ n: 1, verses: [{ v: 1, text: '一' }, { v: 3, text: '三', h: '小标题' }], notes: [] }] }
    const rows = chapterRows(la, zh, 1)
    expect(rows[0].zh?.text).toBe('一')
    expect(rows[1].zh).toBeUndefined()
    expect(rows[2].zh?.h).toBe('小标题')
  })
})
