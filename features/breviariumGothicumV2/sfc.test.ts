import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// The page and its card component must at least compile (template + script setup).
// compiler-sfc is not a direct dependency here, so it is taken from the pnpm store.
const root = join(__dirname, '../..')
const store = join(root, 'node_modules/.pnpm')
const dir = readdirSync(store).find(name => name.startsWith('@vue+compiler-sfc@'))!
const sfc = createRequire(join(store, dir, 'node_modules/@vue/compiler-sfc/'))('@vue/compiler-sfc') as typeof import('@vue/compiler-sfc')

describe('Vue single-file components of the second export', () => {
  for (const f of ['pages/breviarium-gothicum/index.vue', 'components/breviariumGothicumV2/BgCard.vue']) {
    it(`${f} compiles`, () => {
      const { descriptor, errors } = sfc.parse(readFileSync(join(root, f), 'utf-8'), { filename: f })
      expect(errors).toEqual([])
      const script = sfc.compileScript(descriptor, { id: 'x' })
      const tpl = sfc.compileTemplate({ source: descriptor.template!.content, filename: f, id: 'x', compilerOptions: { bindingMetadata: script.bindings } })
      expect(tpl.errors).toEqual([])
    })
  }
})
