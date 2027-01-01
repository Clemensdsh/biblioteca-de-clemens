import { describe, expect, it } from 'vitest'
import { isWord, morphZh, parseMorph } from './latinMorph'

describe('latinMorph', () => {
  it('名词词形', () => {
    expect(morphZh('NOUN', 'Case=Nom|Gender=Masc|Number=Sing')).toBe('名词 · 主格 · 单数 · 阳性')
  })
  it('动词词形', () => {
    expect(morphZh('VERB', 'Mood=Ind|Number=Sing|Person=3|Tense=Fut|VerbForm=Fin|Voice=Act')).toBe('动词 · 限定形 · 将来时 · 主动 · 陈述式 · 第三人称 · 单数')
  })
  it('没有词形时只给词性', () => {
    expect(morphZh('CCONJ')).toBe('并列连词')
    expect(parseMorph(undefined)).toEqual({})
  })
  it('标点不算词', () => {
    expect(isWord({ t: ',', l: ',', p: 'PUNCT' })).toBe(false)
    expect(isWord({ t: 'Et', l: 'et', p: 'CCONJ' })).toBe(true)
  })
})

describe('逐词数据（四福音）', () => {
  it('把词串回去与克肋孟原文一致，且每个词元在词典里都有释义', async () => {
    const { readFileSync } = await import('node:fs')
    const idx = JSON.parse(readFileSync('public/data/biblia/vulgata/books.json', 'utf8')) as { books: Array<{ id: string, chapters: number }> }
    const dict = JSON.parse(readFileSync('public/data/biblia/interlinear/la/dict.json', 'utf8')) as Record<string, { g: string }>
    const missing = new Set<string>()
    for (const id of ['mt', 'mc', 'lc', 'jo']) {
      const la = JSON.parse(readFileSync(`public/data/biblia/vulgata/${id}.json`, 'utf8')) as { chapters: string[][] }
      const nCh = idx.books.find((b) => b.id === id)!.chapters
      for (let c = 1; c <= nCh; c++) {
        const ch = JSON.parse(readFileSync(`public/data/biblia/interlinear/la/${id}/${c}.json`, 'utf8')) as { verses: Array<{ v: number, lines: Array<Array<{ t: string, l: string, p: string, sp?: boolean }>> }> }
        expect(ch.verses.length).toBe(la.chapters[c - 1].length)
        for (const v of ch.verses) {
          const text = v.lines.map((ln) => ln.map((t) => t.t + (t.sp ? ' ' : '')).join('').trim()).join('\n')
          expect(text, `${id} ${c}:${v.v}`).toBe(la.chapters[c - 1][v.v - 1])
          for (const ln of v.lines) for (const t of ln) if (isWord(t) && !dict[t.l]?.g) missing.add(t.l)
        }
      }
    }
    expect([...missing]).toEqual([])
  })
})