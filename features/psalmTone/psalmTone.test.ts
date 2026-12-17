import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import { applyOverrides, exportFile, hash53, makeEntry, mergeEntries } from './overrides'
import type { OverrideEntry, OverrideFile } from './overrides'
import { pointPsalm } from './point'
import { applyPointed, decode, parseVerses, pointedWords, psalmName, splitPsalms } from './psalmHtml'
import { toneChoices } from './tones'
import { allPsalms, jgabcRealm } from './testData'

const realm = jgabcRealm()

const wrap = (lines: string) => `<div class="psalm">\n<div class="psalm-name">Psalmus T</div>\n${lines}\n</div>`
const visible = (html: string) => decode(html.replace(/<\/?[bi]>/g, '')).replace(/ /g, ' ')

const PSALM = wrap(`<p class="verse start first"><sup>2</sup>Deus, Deus meus es tu,&nbsp;*</p>
<p class="verse cont">ad te de luce vígilo.</p>
<p class="verse start">In terra desérta et árida et inaquósa,&nbsp;†</p>
<p class="verse cont"><sup>3</sup>sic in sancto appárui tibi,&nbsp;*</p>
<p class="verse cont">ut vidérem virtútem tuam et glóriam tuam.</p>
<p class="verse start">Multi dicunt: «&#8239;Quis osténdit nobis bona?&#8239;».&nbsp;*</p>
<p class="verse cont last">Leva in signum super nos lumen vultus tui, Dómine!</p>`)

describe('reading a psalm element', () => {
  it('splits a block into ordinary html and balanced psalm elements', () => {
    const segments = splitPsalms(`<p>Ant. 1 x</p>\n${PSALM}\n<p>Ant. x</p>`)
    expect(segments.map(s => s.kind)).toEqual(['html', 'psalm', 'html'])
    expect(segments[1]).toMatchObject({ kind: 'psalm', name: 'Psalmus T' })
  })

  it('groups lines into verses; "*" and a flex "†" are the cuts, the words are what jgabc takes', () => {
    const verses = parseVerses(PSALM)
    expect(verses.map(v => v.lines.length)).toEqual([2, 3, 2])
    expect(verses[0].jtext).toBe('Deus, Deus meus es tu, * ad te de luce vígilo.')
    expect(verses[1].jtext).toBe('In terra desérta et árida et inaquósa, † sic in sancto appárui tibi, * ut vidérem virtútem tuam et glóriam tuam.')
    expect(verses[1].marks).toEqual(['†', '*'])
    expect(verses.every(v => !v.problem)).toBe(true)
  })

  it('keeps verse numbers, quotation marks and their narrow spaces out of the words', () => {
    const verses = parseVerses(PSALM)
    const words = verses[2].words.map(w => w.text)
    expect(words.slice(2, 6)).toEqual(['Quis', 'osténdit', 'nobis', 'bona?'])
    expect(verses[1].words[7].pre).toBe('<sup>3</sup>')
  })

  it('treats a response ("R.", "(R. Allelúia.)", "Ant.") as no verse, even when its <p> is left unclosed', () => {
    const html = wrap(`<p class="verse solo"><span class="red">R.</span> Laudáte Dóminum, omnes gentes.</p>
<p class="verse start first">Qui manifestátus est in carne,&nbsp;*</p>
<p class="verse cont">iustificátus est in Spíritu.
<p class="verse start"><span class="red">(R.</span> Allelúia.<span class="red">)</span></p>
<p class="strong"><span class="red">Ant.</span> Veníte, exsultémus Dómino.</p>`)
    const verses = parseVerses(html)
    expect(verses).toHaveLength(1)
    expect(verses[0].lines).toHaveLength(2)
    expect(verses[0].jtext).toBe('Qui manifestátus est in carne, * iustificátus est in Spíritu.')
  })

  it('leaves a small-caps name, a red cross and a dash as they are on the line', () => {
    const html = wrap(`<p class="verse start"><sup>3</sup>Dóminus quasi vir pugnátor;&nbsp;*</p>
<p class="verse cont"><span class="smallcaps">Dóminus</span> nomen eius!</p>
<p class="verse start">Magníficat <span class="lh-cross">✠</span>&nbsp;*</p>
<p class="verse cont">ánima mea — Dóminum,</p>`)
    const verses = parseVerses(html)
    expect(verses.map(v => v.problem)).toEqual([undefined, undefined])
    expect(verses[0].jtext).toBe('Dóminus quasi vir pugnátor; * Dóminus nomen eius!')
    expect(verses[1].jtext).toBe('Magníficat * ánima mea Dóminum,')
  })

  it('a mark before the first word or after the last word cuts nothing; other mark patterns are reported, not guessed', () => {
    const html = wrap(`<p class="verse start"><span class="red">†</span>&nbsp;Dóminus protéctor vitæ meæ,&nbsp;*</p>
<p class="verse cont">a quo trepidábo?</p>
<p class="verse start">Laudáte Dóminum, omnes gentes,&nbsp;*</p>
<p class="verse cont"><span class="red">†</span>&nbsp;collaudáte eum, omnes pópuli.</p>
<p class="verse start">Sanctus,&nbsp;*</p>
<p class="verse cont">Sanctus,&nbsp;*</p>
<p class="verse cont">Sanctus.</p>`)
    const verses = parseVerses(html)
    expect(verses[0].leadingMarks).toEqual(['†'])
    expect(verses[0].problem).toBeUndefined()
    expect(verses[1].marks).toEqual(['*', '†'])
    expect(verses[1].problem).toMatch(/marks "\* †"/)
    expect(verses[2].problem).toMatch(/marks "\* \*"/)
  })
})

describe('jgabc, tone 8 termination G', () => {
  it('points the verse of the task description', async () => {
    const [html] = await realm.point(['Dixit Dóminus Dómino méo, * sede a dextris méis.'], '8.', 'G')
    expect(html).toContain('Dómino <b>mé</b>o,')
    expect(html).toContain('sede a <i>dex</i><i>tris</i> <b>mé</b>is.')
  })

  // the pointing of each kind of ending, read against tone 8 G ("jr i j 'h gr g.": two preparatory syllables, the accent, one more)
  it.each([
    ['accent on the last but one', 'ut vidérem virtútem tuam et glóriam tuam.', ' et gló<i>ri</i><i>am</i> <b>tu</b>am.'],
    ['accent on the last but two (more than one syllable after it)', 'et in sǽcula sæculórum Dóminus.', 'sæcu<i>ló</i><i>rum</i> <b>Dó</b>minus.'],
    ['a one-syllable word as the last', 'ad te de luce vígilo et semper tu.', ''],
    ['a Hebrew name, accent on the last syllable', 'Benedíctus Dóminus Deus Israel Sábaoth Sion.', 'Sá<i>ba</i><i>oth</i> <b>Si</b>on.'],
  ])('termination: %s', async (_name, text, expected) => {
    const [html] = await realm.point([`x * ${text}`], '8.', 'G')
    if (expected)
      expect(html).toContain(expected)
    expect(html.split('&nbsp;* ')[1].match(/<b>/g)).toHaveLength(1) // one accent in the termination
  })

  it('points a verse with a flex in three parts: flex before †, mediant before *, termination at the end', async () => {
    const [html] = await realm.point(['In terra desérta et árida et inaquósa, † sic in sancto appárui tibi, * ut vidérem virtútem tuam et glóriam tuam.'], '8.', 'G')
    expect(html).toBe('In terra desérta et árida et ina<b>quó</b>sa,&nbsp;† sic in sancto appárui <b>ti</b>bi,&nbsp;* ut vidérem virtútem tuam et gló<i>ri</i><i>am</i> <b>tu</b>am.')
  })

  it('points a verse with no mark with the mediant only, as jgabc does', async () => {
    const [html] = await realm.point(['Allelúia.'], '8.', 'G')
    expect(visible(html)).toBe('Allelúia.')
  })

  it('refuses a mark pattern it does not cover (null)', async () => {
    const [html] = await realm.point(['a * b † c'], '8.', 'G')
    expect(html).toBeNull()
  })

  it('splits pointed html into its words, marks left out', () => {
    expect(pointedWords('a <b>b</b>,&nbsp;† c d,&nbsp;* e')).toEqual(['a', '<b>b</b>,', 'c', 'd,', 'e'])
  })
})

describe('pointing a psalm element', () => {
  it('puts every word back in place: numbers, quotation marks, marks and line breaks stay', async () => {
    const result = await pointPsalm(PSALM, '8.', 'G', realm.point)
    expect(result.ok && result.skipped).toEqual([])
    if (!result.ok)
      return
    expect(visible(result.html)).toBe(visible(PSALM))
    expect(result.html).toContain('<sup>3</sup>sic in sancto appárui <b>ti</b>bi,&nbsp;*')
    expect(result.html).toContain('«&#8239;Quis osténdit nobis <b>bo</b>na?&#8239;».&nbsp;*')
    expect(result.html.replace(/<\/?[bi]>/g, '')).toBe(PSALM.replace(/&nbsp;/g, '&nbsp;'))
  })

  it('leaves a verse as it was, and says why, when its words do not come back as they went', async () => {
    const lossy = async (verses: string[]) => verses.map(v => v.replace('Leva', 'Leve'))
    const result = await pointPsalm(PSALM, '8.', 'G', lossy)
    expect(result.ok && result.skipped.map(s => s.verse)).toEqual([3])
    expect(result.ok && result.html).toContain('<p class="verse cont last">Leva in signum super nos lumen vultus tui, Dómine!</p>')
    const verses = parseVerses(PSALM)
    const direct = applyPointed(PSALM, verses, verses.map(() => null))
    expect(direct.html).toBe(PSALM)
  })

  it('a verse with an unsupported mark pattern stays as it was while the others are pointed', async () => {
    const html = wrap(`<p class="verse start">Laudáte Dóminum, omnes gentes,&nbsp;*</p>
<p class="verse cont"><span class="red">†</span>&nbsp;collaudáte eum, omnes pópuli.</p>
<p class="verse start">Sede a dextris meis,&nbsp;*</p>
<p class="verse cont">donec ponam inimícos tuos.</p>`)
    const result = await pointPsalm(html, '8.', 'G', realm.point)
    expect(result.ok).toBe(true)
    if (!result.ok)
      return
    expect(result.skipped).toHaveLength(1)
    expect(result.skipped[0].verse).toBe(1)
    expect(result.html).toContain('<p class="verse cont"><span class="red">†</span>&nbsp;collaudáte eum, omnes pópuli.</p>')
    expect(result.html).toContain('<b>')
  })
})

describe('all tones and terminations', () => {
  const info = realm.tones()
  const choices = toneChoices(info)
  const table = realm.table()

  it('offers 29 choices: the eight tones with every termination jgabc has, and the tonus peregrinus', () => {
    expect(choices).toHaveLength(29)
    const labels = choices.map(c => c.label)
    for (const wanted of ['1D', '1f', '2', '3b', '4E', '5', '6', '7a', '8G', '8c', 'tonus peregrinus'])
      expect(labels).toContain(wanted)
  })

  const pitches = (gabc: string) => {
    const letters = [...gabc.replace(/'/g, '').replace(/[^a-mA-M]/g, ' ').toLowerCase().replace(/[xvw]/g, '')].filter(c => c !== ' ')
    return letters.filter((c, i) => c !== letters[i - 1]).join('')
  }
  const accents = (s: string) => (s.match(/'/g) ?? []).length
  const LONG = 'Laudáte Dóminum omnes gentes sicut erat in princípio et nunc et semper'
  const LONG2 = 'quóniam confirmáta est super nos misericórdia eius et véritas Dómini manet in ætérnum'

  it.each(choices.map(c => [c.label, c] as const))('%s: pitches of the score are the tone table\'s, one accent bold per accent mark', async (_label, c) => {
    const t = table[c.tone]
    const termination = t.terminations ? t.terminations[c.ending] : t.termination!
    // the notes of the score, from the first verse (with its intonation), against the table's mediant + termination
    const gabc = realm.score(`${LONG} * ${LONG2}`, c.tone, c.ending).split('\n')[0]
    const groups = [...gabc.matchAll(/\(([^)]*)\)/g)].map(m => m[1]).filter(g => !/^[cf]b?\d$/.test(g) && !/^:+$/.test(g))
    expect(pitches(groups.join(' '))).toBe(pitches(`${t.mediant} ${termination}`))
    // bold syllables: as many as the accent marks of the half-verse's tone (the flex has one)
    const [html] = await realm.point([`${LONG} † ${LONG} * ${LONG2}`], c.tone, c.ending)
    const [flex, mediant, ter] = html!.split(/&nbsp;[*†] /)
    expect([flex, mediant, ter].map(s => (s.match(/<b>/g) ?? []).length)).toEqual([1, accents(t.mediant), accents(termination)])
  })

  // all 667 distinct psalm texts in all 29 choices is 19,343 pointings (about 50 s): PSALM_TONE_FULL=1; by default 8G over all of them and every choice over every 10th
  const FULL = process.env.PSALM_TONE_FULL === '1'
  it('every psalm of the site: no word is changed, and only verses with the few mark patterns jgabc does not cover are left out', async () => {
    const psalms = allPsalms()
    let skippedVerses = 0
    for (const c of choices) {
      const set = FULL || c.label === '8G' ? psalms : psalms.filter((_, i) => i % 10 === 0)
      for (const p of set) {
        const r = await pointPsalm(p.html, c.tone, c.ending, realm.point)
        expect(r.ok).toBe(true)
        if (!r.ok)
          continue
        for (const s of r.skipped)
          expect(s.reason).toMatch(/^marks /)
        if (c.label === '8G')
          skippedVerses += r.skipped.length
      }
    }
    expect(psalms.length).toBe(667)
    expect(skippedVerses).toBe(10)
  }, 300000)
})
describe('manual edit data (public/data/psalm-tones/latin-overrides.json)', () => {
  const file = JSON.parse(fs.readFileSync('public/data/psalm-tones/latin-overrides.json', 'utf8')) as OverrideFile
  const psalms = allPsalms()

  it('every entry fits the text of the data now: same psalm, same verses, same hash, found in at least one element', () => {
    expect(file.version).toBe(1)
    for (const entry of file.latin) {
      const hits = psalms.filter(p => psalmName(p.html) === entry.psalm).filter((p) => {
        const { applied } = applyOverrides(entry.psalm, parseVerses(p.html), [entry])
        return applied.length === 1
      })
      expect(hits.length, `no text fits: ${entry.psalm} verses ${entry.from}-${entry.to} "${entry.text.slice(0, 50)}"`).toBeGreaterThan(0)
    }
  })

  it('after the entries, no verse of the data is left out except by an entry that says skip', async () => {
    const left: string[] = []
    for (const p of psalms) {
      const r = await pointPsalm(p.html, '8.', 'G', realm.point, file.latin)
      expect(r.ok).toBe(true)
      if (r.ok)
        left.push(...r.skipped.map(s => `${p.name} v${s.verse}: ${s.reason}`))
    }
    expect(left).toHaveLength(file.latin.filter(e => e.skip).length)
    expect(left.every(l => /manual data/.test(l))).toBe(true)
  })

  it('cuts a verse where the entry says: "* †" read as a mediant, the dagger after it dropped', async () => {
    const html = wrap(`<p class="verse start">Laudáte Dóminum, omnes gentes,&nbsp;*</p>
<p class="verse cont"><span class="red">†</span>&nbsp;collaudáte eum, omnes pópuli.</p>`)
    const verses = parseVerses(html)
    expect(verses[0].problem).toMatch(/marks "\* †"/)
    const entry = makeEntry('Psalmus T', verses, 1, 1, [{ verse: 1, after: 3, mark: '*' }])
    const result = await pointPsalm(html, '8.', 'G', realm.point, [entry])
    expect(result.ok && result.skipped).toEqual([])
    expect(result.ok && result.applied).toHaveLength(1)
    if (result.ok) {
      expect(result.html).toContain('omnes <b>gen</b>tes,&nbsp;*</p>')
      expect(result.html).toContain('<span class="red">†</span>&nbsp;collaudáte eum, <i>om</i><i>nes</i> <b>pó</b>puli.')
    }
  })

  it('does not apply an entry whose text no longer fits, and reports it as stale when the text is only a little changed', async () => {
    const html = wrap(`<p class="verse start">Laudáte Dóminum, omnes gentes,&nbsp;*</p>
<p class="verse cont"><span class="red">†</span>&nbsp;collaudáte eum, omnes pópuli.</p>`)
    const before = makeEntry('Psalmus T', parseVerses(html), 1, 1, [{ verse: 1, after: 3, mark: '*' }])
    const changed = html.replace('collaudáte', 'collaudáte et')
    const result = await pointPsalm(changed, '8.', 'G', realm.point, [before])
    expect(result.ok && result.applied).toEqual([])
    expect(result.ok && result.stale).toHaveLength(1)
    expect(result.ok && result.skipped).toHaveLength(1) // still left unpointed, not pointed on a wrong cut
  })

  it('does not apply an entry to another psalm or to other verses with the same words elsewhere', () => {
    const html = wrap(`<p class="verse start">a b c,&nbsp;*</p>
<p class="verse cont">d e.</p>
<p class="verse start">a b c,&nbsp;*</p>
<p class="verse cont"><span class="red">†</span>&nbsp;d e.</p>`)
    const verses = parseVerses(html)
    const entry = makeEntry('Psalmus T', verses, 2, 2, [{ verse: 2, after: 2, mark: '*' }])
    expect(applyOverrides('Psalmus T', verses, [entry]).applied).toHaveLength(1)
    expect(applyOverrides('Psalmus U', verses, [entry]).applied).toHaveLength(0)
    expect(applyOverrides('Psalmus T', verses, [{ ...entry, from: 1, to: 1 }]).applied).toHaveLength(0) // verse 1 has another text: other hash
  })

  it('hashes: stable, and different for different texts', () => {
    expect(hash53('a b c')).toBe(hash53('a b c'))
    expect(hash53('a b c')).not.toBe(hash53('a b d'))
    expect(hash53('a b c')).toMatch(/^[0-9a-f]{14}$/)
  })

  it('merges local edits over the site data and exports the whole file', () => {
    const site: OverrideEntry[] = [makeEntry('P', parseVerses(wrap('<p class="verse start">a b *</p><p class="verse cont">c.</p>')), 1, 1, [])]
    const edited = { ...site[0], cuts: [{ verse: 1, after: 1, mark: '*' as const }] }
    const merged = mergeEntries(site, [edited])
    expect(merged).toHaveLength(1)
    expect(merged[0].cuts).toHaveLength(1)
    expect(JSON.parse(exportFile(merged))).toEqual({ version: 1, latin: merged })
  })
})