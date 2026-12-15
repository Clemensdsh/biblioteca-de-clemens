import { describe, expect, it } from 'vitest'
import { entryLine, entryNoteLines, NOTE_LINE_CLOSE, NOTE_LINE_OPEN, NOTE_MARK_CLOSE, NOTE_MARK_OPEN } from './bilingual'

describe('martyrology entry display lines', () => {
  const entry = {
    n: 3,
    text: 'Romæ, sancti Pauli et sociórum, mártyrum, qui in Urbe passi sunt, et sancti Petri, apóstoli.',
    notes: [
      { n: 1, at: 'Romæ, sancti Pauli et sociórum,'.length, la: 'Quorum nomina: sancti A, B, C.' },
      { n: 2, at: 'Romæ, sancti Pauli et sociórum, mártyrum, qui in Urbe passi sunt, et sancti Petri,'.length, la: 'Quorum nomina: D.' },
    ],
  }

  it('puts the footnote numbers into the text at their positions, after the entry number', () => {
    const line = entryLine(entry)
    expect(line.startsWith('3. Romæ, sancti Pauli et sociórum,')).toBe(true)
    expect(line).toContain(`sociórum,${NOTE_MARK_OPEN}1${NOTE_MARK_CLOSE} mártyrum`)
    expect(line).toContain(`sancti Petri,${NOTE_MARK_OPEN}2${NOTE_MARK_CLOSE} apóstoli.`)
    // 去掉标记就是原文
    expect(line.replace(new RegExp(`${NOTE_MARK_OPEN}\\d+${NOTE_MARK_CLOSE}`, 'g'), '')).toBe(`3. ${entry.text}`)
  })

  it('gives each footnote its own line, in the book\'s order', () => {
    expect(entryNoteLines(entry)).toEqual([
      `${NOTE_LINE_OPEN}1${NOTE_LINE_CLOSE}Quorum nomina: sancti A, B, C.`,
      `${NOTE_LINE_OPEN}2${NOTE_LINE_CLOSE}Quorum nomina: D.`,
    ])
    expect(entryNoteLines({ n: 1, text: 'x' })).toEqual([])
  })
})
