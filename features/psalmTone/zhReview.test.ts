import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { allZhPsalms } from './zhData'
import { pointBody } from './zhPsalm'
import { REVIEW_KINDS, reviewText } from './zhReview'
import type { ReviewItem, ReviewKind } from './zhReview'
import { ZH_TONES } from './zhTones'

// The whole site, every distinct text of both versions, in every tone: what the rules point and what goes on the
// review list (docs/psalm-tones-review/*.tsv, written by this test with PSALM_REVIEW_WRITE=1). A verse on the list is
// shown as it is, with no tone, until it is reviewed (by hand data, overrides.json) or the rule is changed.
type Version = 'hkdlc' | 'wanyou'
const COUNTS: Record<Version, { texts: number, verses: number, pointed: Record<string, number>, kinds: Partial<Record<ReviewKind, number>> }> = {
  // pointed: verses pointed per tone (tone IV has a few more parts too short); kinds: the structural kinds (every tone) and 'weak' (tone VIII)
  // 2026-12-23: counted over the days the engine assembles (2021–2036), which include the alternative psalmodies of
  // zh/fixes.json the old test did not read (+20 / +24 texts; before: hkdlc 309 texts 3241 verses, wanyou 311 / 3277)
  hkdlc: { texts: 329, verses: 3505, pointed: { I: 3473, IV: 3467, VIII: 3473 }, kinds: { 'unsure-end': 3, 'no-mediant': 27, 'multi-mediant': 2, 'weak': 109 } },
  wanyou: { texts: 335, verses: 3567, pointed: { I: 3522, IV: 3515, VIII: 3522 }, kinds: { 'unsure-end': 3, 'no-mediant': 41, 'multi-mediant': 1, 'weak': 113 } },
}

function scan(version: Version) {
  const texts = allZhPsalms(version)
  const perTone = ZH_TONES.map((tone) => {
    const items: ReviewItem[] = []
    let verses = 0
    let pointed = 0
    for (const p of texts) {
      const r = reviewText(p, tone)
      items.push(...r.items)
      verses += r.verses
      pointed += r.pointed
    }
    return { name: tone.name, items, verses, pointed }
  })
  return { texts, perTone }
}

const count = (items: ReviewItem[]) => {
  const out: Partial<Record<ReviewKind, number>> = {}
  for (const i of items)
    out[i.kind] = (out[i.kind] ?? 0) + 1
  return out
}

describe.each(['hkdlc', 'wanyou'] as const)('review list, %s', (version) => {
  const { texts, perTone } = scan(version)
  const want = COUNTS[version]

  it('counts', () => {
    expect(texts.length).toBe(want.texts)
    expect(new Set(perTone.map(t => t.verses))).toEqual(new Set([want.verses]))
    for (const name of Object.keys(want.pointed))
      expect(perTone.find(t => t.name === name)!.pointed, `tone ${name}`).toBe(want.pointed[name])
    const t8 = perTone.find(t => t.name === 'VIII')!
    expect(count(t8.items)).toEqual(want.kinds)
  })

  it('the structural kinds do not depend on the tone, and every note has a known kind', () => {
    const structural = (t: typeof perTone[number]) => count(t.items.filter(i => i.kind !== 'short' && i.kind !== 'weak'))
    for (const t of perTone)
      expect(structural(t)).toEqual(structural(perTone[0]))
    for (const t of perTone)
      for (const i of t.items)
        expect(Object.keys(REVIEW_KINDS)).toContain(i.kind)
  })

  it('a verse on the list is not pointed, a warning is', () => {
    // pointed + unpointed = all verses
    for (const t of perTone) {
      const unpointed = new Set(t.items.filter(i => i.kind !== 'weak').map(i => `${i.key}|${i.title}|${i.verse}`)).size
      expect(t.pointed + t.items.filter(i => i.kind !== 'weak').length).toBe(t.verses)
      expect(unpointed).toBeLessThanOrEqual(t.items.length)
    }
  })

  it('pointing never changes a character of the text, in any tone', () => {
    const strip = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    let pointedLines = 0
    for (const p of texts) {
      for (const tone of ZH_TONES) {
        const r = pointBody(p.body, tone, { startEveryVerse: false })
        expect(r.html).toHaveLength(p.body.length)
        r.html.forEach((html, i) => {
          if (html === null)
            return
          pointedLines++
          if (strip(html) !== p.body[i].trim() && strip(html) !== p.body[i])
            throw new Error(`changed text in ${version} ${p.key} line ${i + 1} tone ${tone.name}: ${strip(html)} | ${p.body[i]}`)
        })
      }
    }
    expect(pointedLines).toBeGreaterThan(0)
  })

  it.skipIf(!process.env.PSALM_REVIEW_WRITE)('writes the review list', () => {
    const rows = new Map<string, { item: ReviewItem, tones: string[] }>()
    for (const t of perTone) {
      for (const i of t.items) {
        const k = `${i.kind}|${i.key}|${i.title}|${i.verse}`
        const e = rows.get(k) ?? { item: i, tones: [] }
        e.tones.push(t.name)
        rows.set(k, e)
      }
    }
    const order = Object.keys(REVIEW_KINDS)
    const list = [...rows.values()].sort((a, b) => order.indexOf(a.item.kind) - order.indexOf(b.item.kind) || a.item.key.localeCompare(b.item.key) || a.item.verse - b.item.verse)
    const head = ['类别', '圣咏键', '标题', '第几节', '调', '说明', '该节原文（行以 / 分隔）'].join('\t')
    const body = list.map(({ item, tones }) => [
      REVIEW_KINDS[item.kind], item.key, item.title, item.verse, tones.length === ZH_TONES.length ? '各调' : tones.join('、'), item.text, item.lines.join(' / '),
    ].join('\t'))
    fs.mkdirSync('docs/psalm-tones-review', { recursive: true })
    fs.writeFileSync(`docs/psalm-tones-review/${version}.tsv`, `${head}\n${body.join('\n')}\n`, 'utf8')
    expect(list.length).toBeGreaterThan(0)
  })
})
