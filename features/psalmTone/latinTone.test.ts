import { describe, expect, it } from 'vitest'
import { alignPsalm, splitZhPsalm } from '../liturgiaHorarum/align'
import { formatZh } from '../liturgiaHorarum/zhFormat'
import { pointedGroups, topElements } from './latinTone'
import { allZhPsalms } from './zhData'

describe('the Latin psalm cut into the groups of the verse-by-verse pairing', () => {
  const html = '<div class="psalm">\n<div class="psalm-name">Psalmus 4</div>\n<p class="verse start">a *</p>\n<p class="verse cont last">b</p>\n<p class="verse start">c *</p>\n<p class="verse cont last">d</p>\n</div>'

  it('splits the elements, inside or outside the psalm div', () => {
    expect(topElements(html)).toHaveLength(5)
    expect(topElements('<p class="verse">x</p> <p class="verse">y</p>')).toHaveLength(2)
    expect(topElements('stray <p>x</p>')).toBeNull()
  })

  it('cuts the pointed psalm where the plain one was cut', () => {
    const pointed = html.replace(/>([a-d])( \*)?</g, '><b>$1</b>$2<')
    const groups = ['<div class="psalm-name">Psalmus 4</div>', '<p class="verse start">a *</p><p class="verse cont last">b</p>', '<p class="verse start">c *</p><p class="verse cont last">d</p>']
    const cut = pointedGroups(pointed, groups)!
    expect(cut).toHaveLength(3)
    expect(cut[1]).toBe('<p class="verse start"><b>a</b> *</p><p class="verse cont last"><b>b</b></p>')
    expect(pointedGroups(pointed, [groups[0], groups[1]])).toBeNull() // the groups do not make up the psalm
  })

  // the premise of the cut: the groups of every pairing that holds, put together, are the psalm's elements in order
  it.each(['hkdlc', 'wanyou'] as const)('every paired psalm of the site (%s): the groups are the Latin elements, in order', (version) => {
    let paired = 0
    for (const p of allZhPsalms(version)) {
      const formatted = formatZh(p.key, p.text, p.la)
      const { head, body } = splitZhPsalm(p.text, formatted.filter(l => l.cls === 'body').length)
      const r = alignPsalm(p.la, head, body)
      if (!r.ok)
        continue
      paired++
      const all = topElements(p.la)!
      expect(r.groups.flatMap(g => topElements(g.la) ?? ['?']), `${version} ${p.key}`).toEqual(all)
      // a pointed text with the same elements is cut the same way
      expect(pointedGroups(p.la, r.groups.map(g => g.la))?.join(''), `${version} ${p.key}`).toBe(all.join(''))
    }
    expect(paired).toBeGreaterThan(100)
  }, 60000) // assembles 2021–2036 in the first call
})
