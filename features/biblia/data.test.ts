import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { chapterRows, glossSegments, nameOfBook, VERSIONS, type BookInfo, type LatinBook, type VBook, type ZhBook } from './data'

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
    expect([...new Set(idx.books.map((b) => b.group))]).toEqual(['福音', '宗徒大事录', '保禄书信', '公函', '默示录'])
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

describe('思高分片', () => {
  it('27 卷齐全，章数与拉丁一致，节号连续', () => {
    for (const b of idx.books) {
      const z = JSON.parse(readFileSync(`public/data/biblia/sigao/${b.id}.json`, 'utf8')) as ZhBook
      expect(z.chapters.length).toBe(b.chapters)
      for (const c of z.chapters) {
        expect(c.verses.length).toBeGreaterThan(0)
        expect(c.verses.every((v) => v.text.length > 0)).toBe(true)
      }
    }
  })
})

describe('版本菜单', () => {
  it('三个版本，默认左拉丁右萧译所需的版本都在', () => {
    expect(VERSIONS.map((v) => v.id)).toEqual(['vulg', 'sblgnt', 'xiao', 'sigao', 'cuv'])
  })
})

describe('chapterRows', () => {
  const mk = (id: string, nums: number[]): VBook => ({ id, name: id, chapters: [{ n: 1, verses: nums.map((v) => ({ v, text: `t${v}` })), notes: [] }] })
  it('单栏：只列有的节', () => {
    expect(chapterRows(mk('a', [1, 2, 3]), null, 1).map((r) => [r.v, r.cells[0]?.text, r.cells[1]])).toEqual([[1, 't1', undefined], [2, 't2', undefined], [3, 't3', undefined]])
  })
  it('两栏：按节号合并，缺的节留空', () => {
    const rows = chapterRows(mk('a', [1, 2, 3]), mk('b', [1, 3, 4]), 1)
    expect(rows.map((r) => r.v)).toEqual([1, 2, 3, 4])
    expect(rows[1].cells[1]).toBeUndefined()
    expect(rows[3].cells[0]).toBeUndefined()
  })
  it('左右选同一版本也可以', () => {
    const a = mk('a', [1, 2])
    expect(chapterRows(a, a, 1).every((r) => r.cells[0] && r.cells[1])).toBe(true)
  })
})

describe('和合本与希腊文新约', () => {
  it('和合本 27 卷齐全，章数与拉丁一致，节号连续，新约无旧约卷名混入', () => {
    for (const b of idx.books) {
      const z = JSON.parse(readFileSync(`public/data/biblia/cuv/${b.id}.json`, 'utf8')) as ZhBook
      expect(z.chapters.length).toBe(b.chapters)
      for (const c of z.chapters) {
        expect(c.verses.map((v) => v.v)).toEqual(c.verses.map((_, i) => i + 1))
        expect(c.verses.every((v) => /[一-鿿]/.test(v.text))).toBe(true)
      }
    }
  })

  it('SBLGNT 27 卷齐全，是希腊文，没有校勘记号', () => {
    for (const b of idx.books) {
      const z = JSON.parse(readFileSync(`public/data/biblia/sblgnt/${b.id}.json`, 'utf8')) as ZhBook
      expect(z.chapters.length).toBe(b.chapters)
      for (const c of z.chapters) {
        for (const v of c.verses) {
          expect(v.text).toMatch(/[Ͱ-Ͽἀ-῿]/)
          expect(v.text).not.toMatch(/[⸀-⸏]/)
        }
      }
    }
  })

  it('卷名用语：思高与和合本两套，简称各自唯一，分组按序', () => {
    const books = idx.books as unknown as BookInfo[]
    for (const n of ['sigao', 'cuv'] as const) {
      expect(new Set(books.map((b) => nameOfBook(b, n).abbr)).size).toBe(27)
    }
    expect([...new Set(books.map((b) => nameOfBook(b, 'cuv').group))]).toEqual(['福音书', '使徒行传', '保罗书信', '普通书信', '启示录'])
    expect(nameOfBook(books[0], 'cuv').zh).toBe('马太福音')
    expect(nameOfBook(books[0], 'sigao').zh).toBe('玛窦福音')
  })
})
