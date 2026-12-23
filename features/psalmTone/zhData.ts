// Test helper: every Chinese psalm text (PSALM_KEY rows) of one version in the days the engine assembles for 2021–2036, with its body lines.
import { PSALM_KEY } from '../liturgiaHorarum/align'
import { engineDays, engineRow, engineZh } from '../liturgiaHorarum/engineTestData'
import { formatZh } from '../liturgiaHorarum/zhFormat'

export interface ZhPsalmText { version: string, key: string, text: string, la: string, title: string, body: string[] }

export function allZhPsalms(version: 'hkdlc' | 'wanyou'): ZhPsalmText[] {
  const seen = new Map<string, ZhPsalmText>()
  const zh = engineZh(version)
  const done = new Set<number>()
  for (const { blockRows } of engineDays()) {
    for (const rids of Object.values(blockRows)) {
      for (const rid of rids) {
        if (done.has(rid))
          continue
        done.add(rid)
        const [la, key] = engineRow(rid)
        const z = zh[rid]?.[0]
        if (!key || !PSALM_KEY.test(key) || !z || z[0] !== 't' || typeof z[1] !== 'string' || seen.has(z[1]))
          continue
        const formatted = formatZh(key, z[1], la)
        const body = formatted.filter(l => l.cls === 'body').map(l => l.text)
        seen.set(z[1], { version, key, text: z[1], la, title: z[1].split('\n')[0].slice(0, 30), body })
      }
    }
  }
  return [...seen.values()]
}
