// The Latin psalm in the parallel view: one tone number (1-8) chosen for the pair, the Latin pointed and scored by jgabc's
// rules in that tone, as the Latin-only view does (components/liturgiaHorarum/PsalmTone.vue). The browser-only parts
// (the jgabc worker, exsurge) are loaded when a tone is chosen.
import { applyOverrides } from './overrides'
import { pointPsalm } from './point'
import { parseVerses, psalmName } from './psalmHtml'
import { toneChoices } from './tones'

export interface LatinPointed {
  /** the psalm's HTML with the words marked, or null if nothing could be pointed */
  html: string | null
  /** the score (SVG) of the first verse jgabc's rules cover, or '' */
  svg: string
  /** what is to be told to the reader (verses not pointed ...), or '' */
  problem: string
}

/** the Latin terminations jgabc has for tone `num` (several for 1, 3, 4, 7, 8; none or one for the others) */
export async function latinEndings(num: number): Promise<string[]> {
  const { listTones } = await import('./toneClient')
  return (await listTones()).find(t => t.name === `${num}.`)?.endings ?? []
}

export async function pointLatinPsalm(html: string, num: number, ending: string, width?: number): Promise<LatinPointed> {
  const { listTones, pointVerses, scoreGabc } = await import('./toneClient')
  const choices = toneChoices(await listTones())
  const picked = choices.find(c => c.tone === `${num}.` && c.ending === ending) ?? choices.find(c => c.tone === `${num}.`)
  if (!picked)
    return { html: null, svg: '', problem: '没有这个调式' }
  const { allOverrides } = await import('./overridesClient')
  const entries = (await allOverrides()).latin
  const result = await pointPsalm(html, picked.tone, picked.ending, pointVerses, entries)
  let problem = ''
  if (!result.ok)
    problem = '没有可点词的节'
  else if (result.skipped.length)
    problem = `第 ${result.skipped.map(s => s.verse).join('、')} 节未点词`
  const first = applyOverrides(psalmName(html), parseVerses(html), entries).verses.find(v => !v.problem)
  let svg = ''
  if (first) {
    const { renderGabc } = await import('./renderScore')
    svg = await renderGabc(await scoreGabc(first.jtext, picked.tone, picked.ending), { color: 'currentColor', width })
  }
  return { html: result.ok ? result.html : null, svg, problem }
}

/** the top-level elements of a psalm's HTML (inside <div class="psalm"> if it is there), or null on markup that is not elements */
export function topElements(html: string): string[] | null {
  const inner = /^\s*<div class="psalm">([\s\S]*)<\/div>\s*$/.exec(html)?.[1] ?? html
  const out: string[] = []
  const re = /<(p|div)\b[^>]*>[\s\S]*?<\/\1>|(\S)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(inner))) {
    if (m[2])
      return null
    out.push(m[0])
  }
  return out
}

/**
 * The pointed psalm cut where the unpointed one was cut: `groups` are the Latin fragments of the verse-by-verse pairing
 * (concatenated, they are the psalm's elements in order). Null if the pointed text does not have the same elements.
 */
export function pointedGroups(pointed: string, groups: string[]): string[] | null {
  const all = topElements(pointed)
  const counts = groups.map(g => topElements(g)?.length)
  if (!all || counts.some(c => c === undefined) || counts.reduce<number>((n, c) => n + (c ?? 0), 0) !== all.length)
    return null
  let at = 0
  return counts.map((c) => {
    const part = all.slice(at, at + c!).join('')
    at += c!
    return part
  })
}
