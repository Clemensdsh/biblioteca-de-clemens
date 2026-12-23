// Test helper (Node only): every day of a range assembled by the engine from the site's shards
// (public/data/liturgia-horarum-bundles/), with the Chinese rows of both versions.
// Replaces the tests' reading of the old pre-generated export.
import { readdirSync, readFileSync } from 'node:fs'
import { addCivilDays } from './engine/calendar/calendar'
import { assembleDayWithRows } from './engine/engine/assembler'
import type { AssembledDayWithRows, AtomicRow, CompiledZhRow, LhCorpusData, ZhVersion } from './engine/schema'

const ROOT = 'public/data/liturgia-horarum-bundles'
const read = (path: string) => JSON.parse(readFileSync(`${ROOT}/${path}`, 'utf8'))

let corpus: LhCorpusData | undefined
const zh: Partial<Record<ZhVersion, Record<number, CompiledZhRow>>> = {}

export function engineCorpus(): LhCorpusData {
  if (!corpus) {
    const core = read('core.json')
    corpus = { rows: { ...core.rows }, core: core.core, temporal: { ...core.temporal }, saints: { ...core.saints } }
    for (const file of readdirSync(`${ROOT}/shards`)) {
      const shard = read(`shards/${file}`)
      Object.assign(corpus.rows, shard.rows)
      Object.assign(corpus.temporal, shard.temporal ?? {})
      Object.assign(corpus.saints, shard.saints ?? {})
    }
  }
  return corpus
}

export function engineZh(version: ZhVersion): Record<number, CompiledZhRow> {
  if (!zh[version]) {
    const dict: Record<number, CompiledZhRow> = {}
    for (const file of readdirSync(`${ROOT}/zh/${version}`))
      Object.assign(dict, read(`zh/${version}/${file}`))
    zh[version] = dict
  }
  return zh[version]!
}

export function engineRow(rid: number): AtomicRow {
  return (engineCorpus().rows as Record<number, AtomicRow>)[rid]
}

/** Every day from `from` to `to` (default 2021–2036, the range of the former export), one at a time (not kept: all days at once would not fit a test worker). */
export function* engineDays(from = '2021-01-01', to = '2036-12-31'): Generator<AssembledDayWithRows> {
  for (let date = from; date <= to; date = addCivilDays(date, 1))
    yield assembleDayWithRows(engineCorpus(), date)
}

const celCache = new Map<string, AssembledDayWithRows['day']['celebrations']>()

/** The distinct celebrations of those days (by title and content). */
export function engineCelebrations(from?: string, to?: string) {
  const ck = `${from}/${to}`
  if (celCache.has(ck))
    return celCache.get(ck)!
  const seen = new Map<string, AssembledDayWithRows['day']['celebrations'][number]>()
  for (const { day } of engineDays(from, to))
    for (const cel of day.celebrations)
      seen.set(JSON.stringify(cel), cel)
  celCache.set(ck, [...seen.values()])
  return celCache.get(ck)!
}
