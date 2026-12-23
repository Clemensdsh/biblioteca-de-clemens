// Synced from lh-engine/src/browser/client.ts via tools/bundle/sync-to-site.ts.
// Zero-dependency browser & Node live client for Liturgia Horarum (1900-2199).
// Fetches core.json + 1-2 seasonal/monthly shards on demand in a single parallel round-trip,
// caches shards across navigations, and assembles all 8 hours + Chinese rows live in <1 ms.

import { addCivilDays, resolveCalendarDay, type ResolvedCalendarDay } from '../calendar/calendar'
import { assembleDayWithRows, assembleEve, temporalSlotKey } from '../engine/assembler'
import {
  hasFirstVespers,
  type AssembledDay,
  type AssembledDayWithRows,
  type AtomicRow,
  type CompiledZhRow,
  type EveInfo,
  type LhBundleManifest,
  type LhCoreBundle,
  type LhCorpusData,
  type LhShardBundle,
  type LhZhShardBundle,
  type OfficeHoursRecipe,
  type RowId,
  type SaintCelebrationEntry,
  type ZhBlocks,
  type ZhRow,
  type ZhVersion,
} from '../schema'
import {
  describeCalendarDay,
  describeCalendarMonth,
  type DayCelebrationSummary,
} from '../zh/titleZh'

export function temporalShardForKey(tk: string): string {
  if (tk.startsWith('psalter:')) return 'core'
  if (tk.startsWith('adv') || tk.startsWith('nat')) return 'tempora-adv-nat'
  if (tk.startsWith('ash') || tk.startsWith('quad') || tk.startsWith('pasch')) return 'tempora-quad-pasc'
  const m = /w(\d+)/.exec(tk)
  const w = m ? Number(m[1]) : 1
  if (w <= 11) return 'tempora-ot-1'
  if (w <= 22) return 'tempora-ot-2'
  return 'tempora-ot-3'
}

export function saintShardForKey(celKey: string): string {
  if (celKey.startsWith('fixed:')) {
    return `sancti-${celKey.slice(6, 8)}`
  }
  return 'core'
}

function addShardsForResolvedDay(out: Set<string>, cal: ResolvedCalendarDay): void {
  const tk = temporalSlotKey(cal)
  const tShard = temporalShardForKey(tk)
  if (tShard !== 'core') out.add(tShard)
  for (const c of cal.celebrations) {
    if (c.key === 'temporal') continue
    const sShard = saintShardForKey(c.key)
    if (sShard !== 'core') out.add(sShard)
  }
}

/** Exact non-core shard IDs required to assemble `date` (including First Vespers of `date + 1`). */
export function requiredShardsForDate(date: string): string[] {
  const out = new Set<string>()
  const today = resolveCalendarDay(date)
  const tomorrow = resolveCalendarDay(addCivilDays(date, 1))
  addShardsForResolvedDay(out, today)
  if (hasFirstVespers(today, tomorrow)) {
    addShardsForResolvedDay(out, tomorrow)
  }
  return [...out]
}

export function isValidEngineDate(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return false
  const y = Number(m[1])
  if (y < 1900 || y > 2199) return false
  const mo = Number(m[2])
  const d = Number(m[3])
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
}

export interface BrowserLhClientOptions {
  /** Base URL ending with `/`, e.g. `/data/liturgia-horarum-bundles/` or CDN URL. */
  baseUrl?: string
  fetcher?: typeof fetch
}

export class BrowserLhClient {
  private baseUrl: string
  private fetcher: typeof fetch
  private jsonCache = new Map<string, Promise<any>>()
  private loadedLatinShards = new Set<string>()
  private loadedZhShards: Record<ZhVersion, Set<string>> = {
    hkdlc: new Set(),
    wanyou: new Set(),
  }

  private rows: Record<RowId, AtomicRow> = {}
  private temporal: Record<string, OfficeHoursRecipe> = {}
  private saints: Record<string, SaintCelebrationEntry> = {}
  private corpus: LhCorpusData | null = null
  private zhRows: Record<ZhVersion, Record<RowId, CompiledZhRow>> = {
    hkdlc: {},
    wanyou: {},
  }

  private dayCache = new Map<string, AssembledDayWithRows>()

  constructor(options: BrowserLhClientOptions = {}) {
    const rawBase = options.baseUrl ?? '/data/liturgia-horarum-bundles/'
    this.baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
    this.fetcher = options.fetcher ?? ((...args) => fetch(...args))
  }

  private fetchJson<T>(relPath: string): Promise<T> {
    if (!this.jsonCache.has(relPath)) {
      const req = (
        relPath === 'manifest.json'
          ? this.fetcher(`${this.baseUrl}manifest.json`, { cache: 'no-cache' })
          : this.manifest().then(m => this.fetcher(`${this.baseUrl}${relPath}?v=${m.version}`))
      ).then((res) => {
        if (!res.ok || !res.headers.get('content-type')?.includes('json')) {
          throw new Error(`${relPath}: HTTP ${res.status}`)
        }
        return res.json() as Promise<T>
      })
      req.catch(() => this.jsonCache.delete(relPath))
      this.jsonCache.set(relPath, req)
    }
    return this.jsonCache.get(relPath)!
  }

  manifest(): Promise<LhBundleManifest> {
    return this.fetchJson<LhBundleManifest>('manifest.json')
  }

  private async ensureCore(): Promise<LhCorpusData> {
    if (!this.loadedLatinShards.has('core')) {
      const coreBundle = await this.fetchJson<LhCoreBundle>('core.json')
      Object.assign(this.rows, coreBundle.rows)
      Object.assign(this.temporal, coreBundle.temporal)
      Object.assign(this.saints, coreBundle.saints)
      this.corpus = {
        rows: this.rows,
        core: coreBundle.core,
        temporal: this.temporal,
        saints: this.saints,
      }
      this.loadedLatinShards.add('core')
    }
    return this.corpus!
  }

  private async ensureLatinShards(shardIds: readonly string[]): Promise<LhCorpusData> {
    const missing = shardIds.filter(id => !this.loadedLatinShards.has(id))
    const [corpus, shards] = await Promise.all([
      this.ensureCore(),
      Promise.all(missing.map(id => this.fetchJson<LhShardBundle>(`shards/${id}.json`))),
    ])
    for (const shard of shards) {
      Object.assign(this.rows, shard.rows)
      if (shard.temporal) Object.assign(this.temporal, shard.temporal)
      if (shard.saints) Object.assign(this.saints, shard.saints)
      this.loadedLatinShards.add(shard.id)
    }
    return corpus
  }

  private async ensureZhShards(version: ZhVersion, shardIds: readonly string[]): Promise<void> {
    const allIds = ['core', ...shardIds]
    const loaded = this.loadedZhShards[version]
    const missing = allIds.filter(id => !loaded.has(id))
    if (!missing.length) return
    const payloads = await Promise.all(
      missing.map(id => this.fetchJson<LhZhShardBundle>(`zh/${version}/${id}.json`)),
    )
    const target = this.zhRows[version]
    missing.forEach((id, idx) => {
      Object.assign(target, payloads[idx])
      loaded.add(id)
    })
  }

  async loadDayWithRows(date: string): Promise<AssembledDayWithRows> {
    if (!isValidEngineDate(date)) {
      throw new Error(`${date}: outside supported range 1900-01-01..2199-12-31`)
    }
    const cached = this.dayCache.get(date)
    if (cached) return cached

    const shards = requiredShardsForDate(date)
    const corpus = await this.ensureLatinShards(shards)
    const assembled = assembleDayWithRows(corpus, date)
    this.dayCache.set(date, assembled)
    return assembled
  }

  async loadDay(date: string): Promise<AssembledDay> {
    return (await this.loadDayWithRows(date)).day
  }

  async loadEve(date: string): Promise<EveInfo | null> {
    const next = addCivilDays(date, 1)
    if (!isValidEngineDate(next)) return null
    try {
      const nextDay = await this.loadDay(next)
      const cel = nextDay.celebrations[nextDay.defaultCelebration]
      const seen = new Set<string>()
      for (const code of ['mv', 'mrch'] as const) {
        const h = cel.hours.find(x => x.code === code)
        for (const v of h?.versions ?? []) {
          for (const p of v.parts) {
            if (p.title?.startsWith('ORATIO')) for (const b of 'block' in p ? [p.block] : p.options.map(o => o.block)) seen.add(b)
          }
        }
      }
      return {
        date: next,
        rank: cel.rank,
        title_la: cel.title_la,
        collects: [...seen],
      }
    }
    catch {
      return null
    }
  }

  async loadChinese(date: string, version: ZhVersion): Promise<ZhBlocks> {
    if (!isValidEngineDate(date)) {
      throw new Error(`${date}: outside supported range 1900-01-01..2199-12-31`)
    }
    const shards = requiredShardsForDate(date)
    const [{ blockRows }] = await Promise.all([
      this.loadDayWithRows(date),
      this.ensureZhShards(version, shards),
    ])
    const dict = this.zhRows[version]
    const out: ZhBlocks = {}
    for (const [blockId, rids] of Object.entries(blockRows)) {
      out[blockId] = rids.map((rid): ZhRow => {
        const [la, key] = this.rows[rid]
        const compiled = dict[rid]
        if (!compiled) {
          return { la, key, zh: null }
        }
        const [zh, manual, alt] = compiled
        const row: ZhRow = { la, key, zh }
        if (manual) row.manual = manual
        if (alt) row.alt = alt
        return row
      })
    }
    return out
  }

  /** Zero-network synchronous calendar celebration summary for `date`. */
  describeDay(date: string): DayCelebrationSummary[] {
    if (!isValidEngineDate(date)) {
      throw new Error(`${date}: outside supported range 1900-01-01..2199-12-31`)
    }
    return describeCalendarDay(date)
  }

  /** Zero-network synchronous monthly calendar celebration summaries for `year` (1900-2199) and `month` (1..12). */
  describeMonth(year: number, month: number): Record<string, DayCelebrationSummary[]> {
    if (year < 1900 || year > 2199 || month < 1 || month > 12) {
      throw new Error(`${year}-${month}: outside supported range 1900..2199`)
    }
    return describeCalendarMonth(year, month)
  }
}

export { assembleEve }
