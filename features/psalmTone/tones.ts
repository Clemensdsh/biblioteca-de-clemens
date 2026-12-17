// The tones the reader can choose, named after jgabc's own tone table (vendor/jgabc/psalmtone.js, g_tones):
// the eight tones with every termination jgabc has for them, and the tonus peregrinus.
// A choice is stored as "<jgabc tone name>|<termination>" ("8.|G"); the label is what the reader sees.

export interface ToneChoice { value: string, label: string, tone: string, ending: string }

/** jgabc's tone name for each number, and its terminations (read from jgabc at run time, see toneChoices) */
const TONE_NAMES: Array<[label: string, tone: string]> = [
  ['1', '1.'],
  ['2', '2.'],
  ['3', '3.'],
  ['4', '4.'],
  ['5', '5.'],
  ['6', '6.'],
  ['7', '7.'],
  ['8', '8.'],
  ['peregrinus', 'per.'],
]

export const NO_TONE = ''

/**
 * The choices, from jgabc's tone list (ToneInfo[], as __jgabcTones returns it). A tone with one
 * termination (2, 5, 6, peregrinus) has a single choice; one with several has one per termination: 8G, 1f, 7a.
 */
export function toneChoices(tones: Array<{ name: string, endings: string[] }>): ToneChoice[] {
  const out: ToneChoice[] = []
  for (const [label, name] of TONE_NAMES) {
    const info = tones.find(t => t.name === name)
    if (!info)
      continue
    if (!info.endings.length) {
      out.push({ value: `${name}|`, label: label === 'peregrinus' ? 'tonus peregrinus' : label, tone: name, ending: '' })
      continue
    }
    for (const ending of info.endings)
      out.push({ value: `${name}|${ending}`, label: `${label}${ending}`, tone: name, ending })
  }
  return out
}
