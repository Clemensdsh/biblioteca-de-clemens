// The eight psalm tones of 《天路妙音》"圣咏吟唱" nos. 127-134 (traditional Gregorian), transcribed from the book's
// numbered notation (简谱) into GABC. This is a separate table from jgabc's Latin tones: one termination per tone,
// no other differentiae, no peregrinus. The score does not show absolute pitch; `key` (原书调号) is metadata.
//
// A group of letters in `start` / `mediant` / `termination` is one Chinese character (字位); two letters written
// together ("gh") are two notes on one character (the book's slur). "ixi" is one note: i with a flat (the 4 of tone I).

export type ZhToneName = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII' | 'VIII'

export interface ZhTone {
  name: ZhToneName
  /** 原书调号, e.g. "1=F" */
  key: string
  clef: string
  /** 起始 △ */
  start: string
  /** 诵念音 */
  tenor: string
  /** 折转 † */
  flex: string
  /** 中止 * */
  mediant: string
  /** 终止 */
  termination: string
  /** the book's 简谱 of the same parts, as given with the transcription (after the recitation note) */
  jianpu: { start: string, flex: string, mediant: string, termination: string }
  /** the GABC letter that is the 1 of the 简谱 (so that letters can be read back as numbers) */
  tonic: string
}

export const ZH_TONES: ZhTone[] = [
  { name: 'I', key: '1=F', clef: 'c4', start: 'f gh', tenor: 'h', flex: 'g', mediant: 'ixi h g h', termination: 'g f gh g', tonic: 'f',
    jianpu: { start: '1 (23)', flex: '2', mediant: '4 3 2 3', termination: '2 1 (23) 2' } },
  { name: 'II', key: '1=A', clef: 'c4', start: 'g h', tenor: 'j', flex: 'h', mediant: 'k j', termination: 'j i g h', tonic: 'c',
    jianpu: { start: '5 6', flex: '6', mediant: "2' 1'", termination: "1' 7 5 6" } },
  { name: 'III', key: '1=A', clef: 'c4', start: 'g hj', tenor: 'j', flex: 'h', mediant: 'k j ih j', termination: 'h j ih', tonic: 'c',
    jianpu: { start: "5 (61')", flex: '6', mediant: "2' 1' (76) 1'", termination: "6 1' (76)" } },
  { name: 'IV', key: '1=C', clef: 'c4', start: 'h gh', tenor: 'h', flex: 'g', mediant: 'g h i h', termination: 'g h i g e', tonic: 'c',
    jianpu: { start: '6 (56)', flex: '5', mediant: '5 6 7 6', termination: '5 6 7 5 3' } },
  { name: 'V', key: '1=A', clef: 'c3', start: 'd f', tenor: 'h', flex: 'f', mediant: 'i h', termination: 'i g h f', tonic: 'a',
    jianpu: { start: '4 6', flex: '6', mediant: "2' 1'", termination: "2' 7 1' 6" } },
  { name: 'VI', key: '1=C', clef: 'c4', start: 'f gh', tenor: 'h', flex: 'g', mediant: 'g h f', termination: 'f gh g f', tonic: 'c',
    jianpu: { start: '4 (56)', flex: '5', mediant: '5 6 4', termination: '4 (56) 5 4' } },
  { name: 'VII', key: '1=G', clef: 'c3', start: 'hg hi', tenor: 'i', flex: 'h', mediant: 'k j i j', termination: 'j i h gh', tonic: 'h',
    jianpu: { start: '(17,) (12)', flex: '1', mediant: '4 3 2 3', termination: '3 2 1 (7,1)' } },
  { name: 'VIII', key: '1=A', clef: 'c4', start: 'g h', tenor: 'j', flex: 'h', mediant: 'k j', termination: 'i j h g', tonic: 'c',
    jianpu: { start: '5 6', flex: '6', mediant: "2' 1'", termination: '7 1\' 6 5' } },
]

const LETTERS = 'abcdefghijklm'

/** One note letter as the book's number: "h" in a tone whose 1 is "f" is 3; an octave above is 3', below 3,. */
export function jianpuOfLetter(letter: string, tonic: string): string {
  const steps = LETTERS.indexOf(letter) - LETTERS.indexOf(tonic)
  const degree = ((steps % 7) + 7) % 7 + 1
  const octave = Math.floor(steps / 7)
  return `${degree}${octave > 0 ? "'".repeat(octave) : ','.repeat(-octave)}`
}

/** A GABC part ("f gh" ...) as 简谱: a character with two notes in brackets, as the book writes it. */
export function jianpuOfPart(part: string, tonic: string): string {
  return part.split(' ').map((group) => {
    const notes = group === 'ixi' ? ['i'] : [...group]
    const numbers = notes.map(n => jianpuOfLetter(n, tonic))
    return numbers.length === 1 ? numbers[0] : `(${numbers.join('')})`
  }).join(' ')
}

/** One lyric for a group: the numbers it stands for, with the part's name before the first. */
function lyric(group: string, tonic: string, label = ''): string {
  const notes = group === 'ixi' ? ['i'] : [...group]
  return `${label}${notes.map(n => jianpuOfLetter(n, tonic)).join('')}`
}

const syllables = (part: string, tonic: string, label: string) =>
  part.split(' ').map((group, i) => `${lyric(group, tonic, i === 0 ? label : '')}(${group})`).join(' ')

/**
 * The tone as one score: 起始, 诵念音, 折转 †, 诵念音, 中止 *, 诵念音, 终止, each character with its 简谱 number under
 * the notes (a part's name in front of its first). The recitation note stands once for any number of characters.
 */
export function zhToneGabc(tone: ZhTone): string {
  const { tonic, tenor } = tone
  return [
    `(${tone.clef})`,
    syllables(tone.start, tonic, '起·'), '(,)',
    syllables(tenor, tonic, '念·'),
    syllables(tone.flex, tonic, '折†·'), '(;)',
    syllables(tenor, tonic, '念·'),
    syllables(tone.mediant, tonic, '中*·'), '(:)',
    syllables(tenor, tonic, '念·'),
    syllables(tone.termination, tonic, '终·'), '(::)',
  ].join(' ')
}
