import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { chapterRows, glossSegments, type LatinBook, type ZhBook } from './data'

const load = (id: string) => JSON.parse(readFileSync(`public/data/biblia/vulgata/${id}.json`, 'utf8')) as LatinBook
const loadZh = (id: string) => JSON.parse(readFileSync(`public/data/biblia/xiao/${id}.json`, 'utf8')) as ZhBook
type Idx = { books: Array<{ id: string, abbr: string, group: string, chapters: number, verses: number[] }> }
const idx = JSON.parse(readFileSync('public/data/biblia/vulgata/books.json', 'utf8')) as Idx

describe('拉丁分片', () => {
  it('新约 27 卷的章数与节数与书目一致', () => {
    expect(idx.books.length).toBe(27)
    for (const b of idx.books) {
      const d = load(b.id)
      expect(d.chapters.length).toBe(b.chapters)
      expect(d.chapters.map((c) => c.length)).toEqual(b.verses)
      expect(d.chapters.flat().every((t) => t.length > 0)).toBe(true)
    }
  })

  it('简称唯一，分组按序', () => {
    expect(new Set(idx.books.map((b) => b.abbr)).size).toBe(27)
    expect([...new Set(idx.books.map((b) => b.group))]).toEqual(['福音', '宗徒行实', '保禄书信', '公函', '默示录'])
  })

  it('已知节数：玛 1070、谷 677、路 1151、若 879', () => {
    const n = (id: string) => load(id).chapters.flat().length
    expect([n('mt'), n('mc'), n('lc'), n('jo')]).toEqual([1070, 677, 1151, 879])
  })

  it('诗体的“/”换成换行，源文本的标记不外露', () => {
    const t = load('mt').chapters.flat().join('\n')
    expect(t).not.toMatch(/[\\[\]/]/)
    expect(load('mt').chapters[1][5]).toContain('\nnequaquam minima es\n')
  })
})

describe('中文分片（萧译）', () => {
  it('每章节号连续；与拉丁节数不同的章只有萧译自己分节不同的四处', () => {
    const diff: string[] = []
    for (const b of idx.books) {
      const z = loadZh(b.id)
      expect(z.chapters.length).toBe(b.chapters)
      for (const c of z.chapters) {
        expect(c.verses.map((v) => v.v)).toEqual(c.verses.map((_, i) => i + 1))
        expect(c.verses.every((v) => v.text.length > 0 && !v.text.includes('\n'))).toBe(true)
        for (const v of c.verses) expect((v.g ?? []).every(([s, e]) => s >= 0 && e <= v.text.length && e > s)).toBe(true)
        if (c.verses.length !== b.verses[c.n - 1]) diff.push(`${b.id} ${c.n}`)
      }
    }
    expect(diff).toEqual(['act 7', 'rom 7', '1cor 5', '2cor 1'])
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
