// Test helpers: every distinct Latin psalm element in the site's data, and jgabc in its own realm (as in the browser worker).
import fs from 'node:fs'
import vm from 'node:vm'
import { JGABC_SOURCE } from './jgabcSandbox'
import { splitPsalms } from './psalmHtml'

const ROOT = 'public/data/liturgia-horarum'

export interface PsalmText { html: string, name: string }

/** Every distinct psalm / canticle element found in the common and title blocks. */
export function allPsalms(): PsalmText[] {
  const seen = new Map<string, string>()
  for (const dir of ['common', 'titles']) {
    for (const file of fs.readdirSync(`${ROOT}/${dir}`)) {
      const json = JSON.parse(fs.readFileSync(`${ROOT}/${dir}/${file}`, 'utf8'))
      const blocks: Record<string, unknown> = json.blocks ?? json
      for (const html of Object.values(blocks)) {
        if (typeof html !== 'string' || !html.includes('<div class="psalm">'))
          continue
        for (const segment of splitPsalms(html)) {
          if (segment.kind === 'psalm')
            seen.set(segment.html, segment.name)
        }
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
