import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadHourBlocks } from '../../scripts/officium1962/li-leisi/do-data.mjs'
import { ALL_FIXED_ZH, fixedZh, QUICUMQUE_ZH } from './fixedPhrasesZh.mjs'
import { fixedLineKey } from './psalmKey.mjs'
import { splitZhSegments } from './psalmsZh'

const root = process.cwd()
const zhData = JSON.parse(readFileSync(join(root, 'public/data/officium1962/psalms-zh.json'), 'utf8')) as {
  fixed: Record<string, string>
  canticles: Record<string, { z: string }>
}
// every line of every hour of 2026–2027 (the years once published), computed by the 1960 engine
// (scripts/officium1962/li-leisi/do-data.mjs); blocks repeat, so lines are kept once per block text
let cached: { line: string, title: string }[] | undefined
function allLines() {
  if (cached)
    return cached
  const seen = new Set<string>()
  const lines: { line: string, title: string }[] = []
  const hours = ['matutinum', 'laudes', 'prima', 'tertia', 'sexta', 'nona', 'vesperae', 'completorium']
  for (let d = new Date(Date.UTC(2026, 0, 1)); d < new Date(Date.UTC(2028, 0, 1)); d.setUTCDate(d.getUTCDate() + 1)) {
    const date = d.toISOString().slice(0, 10)
    for (const hour of hours) {
      for (const block of loadHourBlocks(date, hour)) {
        const k = `${block.title}\n${block.text.join('\n')}`
        if (seen.has(k))
          continue
        seen.add(k)
        for (const line of block.text)
          lines.push({ line, title: block.title })
      }
    }
  }
  cached = lines
  return lines
}

const hasZh = (line: string) => !!(zhData.fixed[fixedLineKey(line)] || zhData.canticles[fixedLineKey(line)])

describe('固定小句与祝福词中文（共用）', () => {
  it('每个条目都有中文，且同一拉丁键不会给出两种中文', () => {
    const seen = new Map<string, string>()
    for (const [latin, zh] of ALL_FIXED_ZH) {
      expect(zh.trim(), latin).not.toBe('')
      const key = fixedLineKey(latin)
      if (seen.has(key))
        expect(seen.get(key), latin).toBe(zh)
      seen.set(key, zh)
    }
  })

  it('亚大纳削信经 40 行，且数据里 Quicumque 块的每一行都有中文', () => {
    expect(QUICUMQUE_ZH).toHaveLength(40)
    const lines = allLines().filter(item => /^Canticum Quicumque/.test(item.title))
    expect(lines.length).toBeGreaterThan(40)
    for (const { line } of lines)
      expect(hasZh(line), line).toBe(true)
  }, 180_000) // computes every hour of 2026–2027 once

  it('数据里所有 Absolutio / Benedictio / Jube / Divínum auxílium / Laus tibi 行都有中文', () => {
    const wanted = /^(Absolutio\.|Benedictio\.)|^℣\. Jube, Dómine, benedícere\.|^℣\. Divínum auxílium|^Laus tibi, Dómine, Rex ætérnæ glóriæ\./
    const lines = allLines().filter(item => wanted.test(item.line))
    expect(lines.length).toBeGreaterThan(30)
    for (const { line } of lines)
      expect(hasZh(line), line).toBe(true)
  }, 180_000) // computes every hour of 2026–2027 once

  it('旧式 Confíteor、Indulgéntiam 与四首圣母终祷对经的 ℣℟、集祷经有中文', () => {
    const lines = allLines().filter(item => /^(Confíteor Deo|Indulgéntiam, )/.test(item.line) || item.title === 'Antiphona finalis B.M.V.')
    expect(lines.length).toBeGreaterThan(20)
    for (const { line } of lines) {
      if (line === '_' || /^Orémus\.$/.test(line))
        continue
      expect(hasZh(line), line).toBe(true)
    }
  }, 180_000) // computes every hour of 2026–2027 once

  it('fixedZh 供第一时辰经组件按拉丁行取用', () => {
    expect(fixedZh('℣. Jube, Dómine, benedícere.')).toBe('上主，求你降福。')
    expect(fixedZh('Nonexistent line')).toBeUndefined()
  })


  it('中文里的 {礼仪提示} 切成 rubric 片段，供模板按红色斜体显示', () => {
    expect(splitZhSegments('犯了罪：{（捶胸）}我罪')).toEqual([
      { text: '犯了罪：', changed: false },
      { text: '（捶胸）', changed: false, rubric: true },
      { text: '我罪', changed: false },
    ])
    expect(fixedZh('Confíteor Deo omnipoténti, beátæ Maríæ semper Vírgini, beáto Michaéli Archángelo, beáto Joánni Baptístæ, sanctis Apóstolis Petro et Paulo, et ómnibus Sanctis, quia peccávi nimis, cogitatióne, verbo et ópere: (percutit sibi pectus) mea culpa, mea culpa, mea máxima culpa. Ídeo precor beátam Maríam semper Vírginem, beátum Michaélem Archángelum, beátum Joánnem Baptístam, sanctos Apóstolos Petrum et Paulum, et omnes Sanctos, oráre pro me ad Dóminum Deum nostrum.')).toContain('{（捶胸）}')
  })
})
