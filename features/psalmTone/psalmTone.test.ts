import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { JGABC_SOURCE } from './jgabcSandbox'
import { pointPsalm } from './point'
import { protectVerse, restorePieces } from './protect'
import { splitPointed, splitPsalms, verseGroups } from './psalmHtml'
import { toneChoices } from './tones'

// jgabc runs in its own realm, as in the browser (where it is a worker)
const ctx = vm.createContext({ URLSearchParams, location: { search: '' } })
vm.runInContext(JGABC_SOURCE, ctx)
const point = async (verses: string[], tone: string, ending: string) => {
  ctx.v = verses
  return vm.runInContext(`__jgabcPoint(v, ${JSON.stringify(tone)}, ${JSON.stringify(ending)})`, ctx) as string[]
}

const PSALM = `<div class="psalm">
<div class="psalm-name">Psalmus 62 (63), 2-9</div>
<div class="psalm-subtitle">Anima Dominum sitiens</div>
<p class="verse start first"><sup>2</sup>Deus, Deus meus es tu,&nbsp;*</p>
<p class="verse cont">ad te de luce vígilo.</p>
<p class="verse start">In terra desérta et árida et inaquósa,&nbsp;†</p>
<p class="verse cont"><sup>3</sup>sic in sancto appárui tibi,&nbsp;*</p>
<p class="verse cont">ut vidérem virtútem tuam et glóriam tuam.</p>
<p class="verse start">Multi dicunt: «&#8239;Quis osténdit nobis bona?&#8239;».&nbsp;*</p>
<p class="verse cont last">Leva in signum super nos lumen vultus tui, Dómine!</p>
</div>`

describe('psalm html', () => {
  it('splits a block into ordinary html and balanced psalm elements', () => {
    const segments = splitPsalms(`<p>Ant. 1 x</p>\n${PSALM}\n<p>Ant. x</p>`)
    expect(segments.map(s => s.kind)).toEqual(['html', 'psalm', 'html'])
    expect(segments[1]).toMatchObject({ kind: 'psalm', name: 'Psalmus 62 (63), 2-9' })
    expect((segments[1] as { html: string }).html.endsWith('</div>')).toBe(true)
  })

  it('groups lines into verses; a flex stays in the running text, the mediant is " * "', () => {
    const { verses, lineCount } = verseGroups(PSALM)
    expect(lineCount).toBe(7)
    expect(verses.map(v => v.lines.length)).toEqual([2, 3, 2])
    expect(verses[0].text).toBe('Deus, Deus meus es tu, * ad te de luce vígilo.')
    expect(verses[1].text).toBe('In terra desérta et árida et inaquósa, † sic in sancto appárui tibi, * ut vidérem virtútem tuam et glóriam tuam.')
  })
})

describe('guillemets', () => {
  it('are taken off the words before jgabc and put back on the same words', () => {
    const { clean, affixes } = protectVerse('Multi dicunt: « Quis osténdit nobis bona? ». * Leva in signum')
    expect(clean).toBe('Multi dicunt: Quis osténdit nobis bona? * Leva in signum')
    expect(affixes[2]).toEqual({ pre: '« ', suf: '' })
    expect(restorePieces(['Multi dicunt: Quis osténdit nobis bona?', 'Leva in signum'], affixes)).toEqual(['Multi dicunt: « Quis osténdit nobis bona? ».', 'Leva in signum'])
  })
})

describe('jgabc, tone 8 termination G', () => {
  it('points the verse of the task description', async () => {
    const [html] = await point(['Dixit Dóminus Dómino méo, * sede a dextris méis.'], '8.', 'G')
    expect(html).toContain('Dómino <b>mé</b>o,')
    expect(html).toContain('sede a <i>dex</i><i>tris</i> <b>mé</b>is.')
  })

  it('offers the tones with their terminations as jgabc has them', () => {
    const info = vm.runInContext('__jgabcTones()', ctx) as Array<{ name: string, endings: string[] }>
    const labels = toneChoices(info).map(c => c.label)
    for (const wanted of ['8G', '1f', '7a', '2', '5', '6', 'tonus peregrinus'])
      expect(labels).toContain(wanted)
  })

  it('points a whole psalm and puts every line back, guillemets and flex included', async () => {
    const result = await pointPsalm(PSALM, '8.', 'G', point)
    expect(result.ok).toBe(true)
    if (!result.ok)
      return
    const lines = (html: string) => [...html.matchAll(/<p class="verse[^"]*">([\s\S]*?)<\/p>/g)].map(m => m[1].replace(/<\/?[bi]>/g, '').replace(/&#8239;/g, '\u202F'))
    expect(lines(result.html)).toEqual(lines(PSALM))
    expect(result.html).toContain('<sup>3</sup>')
    expect(result.html).not.toBe(PSALM)
  })

  it('refuses, and returns the reason, rather than put a changed text back', async () => {
    const lossy = async (verses: string[]) => verses.map(v => v.replace('Leva', ''))
    const result = await pointPsalm(PSALM, '8.', 'G', lossy)
    expect(result.ok).toBe(false)
  })

  it('splits pointed html at its signs', () => {
    expect(splitPointed('a <b>b</b>,&nbsp;† c d,&nbsp;* e')).toEqual(['a <b>b</b>,', 'c d,', 'e'])
  })
})
