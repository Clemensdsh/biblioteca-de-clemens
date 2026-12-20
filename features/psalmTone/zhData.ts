// Test helper: every Chinese psalm text of the site (PSALM_KEY rows) of one version, with its body lines.
import fs from 'node:fs'
import { PSALM_KEY } from '../liturgiaHorarum/align'
import { formatZh } from '../liturgiaHorarum/zhFormat'

const ROOT = 'public/data/liturgia-horarum/zh'

export interface ZhPsalmText { version: string, key: string, text: string, la: string, title: string, body: string[] }

export function allZhPsalms(version: 'hkdlc' | 'wanyou'): ZhPsalmText[] {
  const seen = new Map<string, ZhPsalmText>()
  for (const dir of ['common', 'titles']) {
    for (const file of fs.readdirSync(`${ROOT}/rows/${dir}`)) {
      const rows = JSON.parse(fs.readFileSync(`${ROOT}/rows/${dir}/${file}`, 'utf8')) as Record<string, Array<[string, string | null]>>
      const zh = JSON.parse(fs.readFileSync(`${ROOT}/${version}/${dir}/${file}`, 'utf8')) as Record<string, Array<[string, string, string?] | null>>
      for (const [block, list] of Object.entries(rows)) {
        const zrows = zh[block]
        if (!zrows)
          continue
        list.forEach(([la, key], i) => {
          const z = zrows[i]
          if (!key || !PSALM_KEY.test(key) || !z || z[0] !== 't' || typeof z[1] !== 'string' || seen.has(z[1]))
            return
          const formatted = formatZh(key, z[1], la)
          const body = formatted.filter(l => l.cls === 'body').map(l => l.text)
          seen.set(z[1], { version, key, text: z[1], la, title: z[1].split('\n')[0].slice(0, 30), body })
        })
      }
    }
  }
  return [...seen.values()]
}
