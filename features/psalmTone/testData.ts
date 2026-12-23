// Test helpers: every distinct Latin psalm element the engine assembles, and jgabc in its own realm (as in the browser worker).
import vm from 'node:vm'
import { engineDays } from '../liturgiaHorarum/engineTestData'
import { JGABC_SOURCE } from './jgabcSandbox'
import { splitPsalms } from './psalmHtml'

export interface PsalmText { html: string, name: string }

/** Every distinct psalm / canticle element in the blocks the engine assembles for 2021–2036. */
export function allPsalms(): PsalmText[] {
  const seen = new Map<string, string>()
  for (const { day } of engineDays()) {
    for (const html of Object.values(day.blocks)) {
      if (!html.includes('<div class="psalm">'))
        continue
      for (const segment of splitPsalms(html)) {
        if (segment.kind === 'psalm')
          seen.set(segment.html, segment.name)
      }
    }
  }
  return [...seen].map(([html, name]) => ({ html, name }))
}

export function jgabcRealm() {
  const ctx = vm.createContext({ URLSearchParams, location: { search: '' } }) as Record<string, unknown>
  vm.runInContext(JGABC_SOURCE, ctx)
  const call = <T>(code: string, vars: Record<string, unknown> = {}) => {
    Object.assign(ctx, vars)
    return vm.runInContext(code, ctx) as T
  }
  return {
    table: () => call<Record<string, { clef: string, mediant: string, termination?: string, terminations?: Record<string, string> }>>('__jgabcTable()'),
    tones: () => call<Array<{ name: string, clef: string, endings: string[] }>>('__jgabcTones()'),
    point: async (verses: string[], tone: string, ending: string) => call<string[]>('__jgabcPoint(__v, __t, __e)', { __v: verses, __t: tone, __e: ending }),
    score: (verse: string, tone: string, ending: string) => call<string>('__jgabcScore(__vs, __t, __e)', { __vs: verse, __t: tone, __e: ending }),
  }
}
