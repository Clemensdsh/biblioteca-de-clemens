// Synced from officium-engine/src/browser/client.ts via tools/bundle/sync-to-site.ts.
// Pure browser/runtime client for officium-engine (zero Node dependencies).
// Loads static JSON bundles on demand over fetch(), caches them in memory, and runs the 1960
// Divine Office engine + structured block parser + year-independent Chinese headings live.
import { getweek, leapyear, ydaysToDate, dateToYdays } from '../do/date'
import type { FlatTabulae } from '../do/directorium'
import type { FlatFile } from '../flatten/flatten'
import { type HourResult, type OfficeData, runHour } from '../engine/office'
import { isFirstVespersOfNextDay } from '../structure/eve'
import { runStructuredHour } from '../structure/exportHour'
import type { ExportedOfficeHour, Office1962Day, OfficeHour, OfficeHourName } from '../structure/schema'
import { extractLaudesCommemorations, type HeadingZh, resolveHeadingZh } from '../zh/headings'

export interface BundleShardMeta {
  file: string
  sha256: string
  bytes: number
  gzipBytes: number
  fileCount: number
}

export interface BundleManifest {
  schemaVersion: 'officium-engine.manifest.v1'
  version: string
  upstreamCommit: string
  core: BundleShardMeta
  shards: Record<string, BundleShardMeta>
  fileToShard: Record<string, string>
}

export interface CoreBundle {
  schemaVersion: 'officium-engine.core.v1'
  version: string
  upstreamCommit: string
  tabulae: FlatTabulae
  dialog: string
  extraExists: string[]
  files: Record<string, FlatFile>
}

export interface ShardBundle {
  schemaVersion: 'officium-engine.shard.v1'
  shardId: string
  files: Record<string, FlatFile>
}

export type FetchFn = (url: string) => Promise<{ ok: boolean, status: number, json: () => Promise<any> }>

export interface BrowserOfficeClientOptions {
  /** Base URL of the static data repository (e.g. "https://.../1960" or "/data/officium1960") */
  baseUrl: string
  fetch?: FetchFn
}

export interface BrowserHourOutput {
  date: string
  hour: OfficeHourName
  raw: HourResult
  exported: ExportedOfficeHour
  day: Office1962Day
  officeHour: OfficeHour
  /** Today's Chinese heading & commemorations */
  headingZh: HeadingZh
  /** True when Vespers or Compline is First Vespers of tomorrow */
  isFirstVespers: boolean
  /** Tomorrow's date/title/Chinese heading when `isFirstVespers` is true */
  eve?: {
    date: string
    liturgicalTitle: string
    rank: string
    headingZh: HeadingZh
  }
}

export interface BrowserDaySummary {
  date: string
  liturgicalTitle: string
  rank: string
  winner: string
  headingZh: HeadingZh
}

class NeedShardError extends Error {
  shardId: string
  constructor(shardId: string) {
    super(`Need shard: ${shardId}`)
    this.shardId = shardId
  }
}

function nextCivilDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const doy = dateToYdays(d, m, y) + 1
  const maxDoy = leapyear(y) ? 366 : 365
  if (doy > maxDoy) return `${y + 1}-01-01`
  const [nd, nm] = ydaysToDate(doy, y)
  return `${y}-${String(nm).padStart(2, '0')}-${String(nd).padStart(2, '0')}`
}

function predictTemporalShards(date: string): string[] {
  const [y, m, d] = date.split('-').map(Number)
  const out = new Set<string>()
  for (const tom of [false, true]) {
    const w = getweek(d, m, y, tom)
    if (/^Adv/iu.test(w)) out.add('tempora-adv')
    else if (/^(?:Nat|Epi)/iu.test(w)) out.add('tempora-nat-epi')
    else if (/^Quadp/iu.test(w)) out.add('tempora-quadp')
    else if (/^Quad/iu.test(w)) out.add('tempora-quad')
    else if (/^Pasc/iu.test(w)) out.add('tempora-pasc')
    else out.add('tempora-pent')
  }
  if (m >= 7) out.add('tempora-months')
  return [...out]
}

function predictShardsForDate(date: string, hour: OfficeHourName | 'summary'): string[] {
  const mm = date.slice(5, 7)
  const nextMm = nextCivilDate(date).slice(5, 7)
  const shards = new Set<string>([
    `sancti-${mm}`,
    ...predictTemporalShards(date),
  ])
  if (nextMm !== mm) shards.add(`sancti-${nextMm}`)
  if (mm === '10' || mm === '11') shards.add('sancti-misc') // 10-DU Christ the King
  if (hour !== 'summary') shards.add('psalms')
  if (hour === 'prima') shards.add(`martyrologium-${nextMm}`)
  return [...shards]
}

export class BrowserOfficeClient {
  private baseUrl: string
  private fetchFn: FetchFn
  private manifestPromise?: Promise<BundleManifest>
  private corePromise?: Promise<CoreBundle>
  private manifest?: BundleManifest
  private core?: CoreBundle
  private directorium?: Directorium
  private loadedShards = new Set<string>()
  private shardPromises = new Map<string, Promise<void>>()
  private flat = new Map<string, FlatFile>()
  private existsSet = new Set<string>()

  constructor(options: BrowserOfficeClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/u, '')
    this.fetchFn = options.fetch ?? (globalThis.fetch.bind(globalThis) as unknown as FetchFn)
  }

  private async fetchJson<T>(relPath: string): Promise<T> {
    const url = `${this.baseUrl}/${relPath}`
    const res = await this.fetchFn(url)
    if (!res.ok) throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`)
    return await res.json() as T
  }

  async ensureInitialized(): Promise<void> {
    if (this.manifest && this.core) return
    this.manifestPromise ??= this.fetchJson<BundleManifest>('manifest.json')
    this.corePromise ??= this.fetchJson<CoreBundle>('core.json')
    const [manifest, core] = await Promise.all([this.manifestPromise, this.corePromise])
    this.manifest = manifest
    this.core = core
    this.directorium = new Directorium(core.tabulae)
    for (const [k, v] of Object.entries(core.files)) {
      this.flat.set(k, v)
      this.existsSet.add(k)
    }
    for (const k of Object.keys(manifest.fileToShard)) this.existsSet.add(k)
    for (const k of core.extraExists) this.existsSet.add(k)
  }

  async ensureShard(shardId: string): Promise<void> {
    await this.ensureInitialized()
    if (this.loadedShards.has(shardId) || !this.manifest!.shards[shardId]) return
    let p = this.shardPromises.get(shardId)
    if (!p) {
      const meta = this.manifest!.shards[shardId]
      p = this.fetchJson<ShardBundle>(meta.file).then((bundle) => {
        for (const [k, v] of Object.entries(bundle.files)) this.flat.set(k, v)
        this.loadedShards.add(shardId)
      }).catch((err) => {
        this.shardPromises.delete(shardId)
        throw err
      })
      this.shardPromises.set(shardId, p)
    }
    await p
  }

  async ensureShards(shardIds: readonly string[]): Promise<void> {
    await this.ensureInitialized()
    await Promise.all(shardIds.map(id => this.ensureShard(id)))
  }

  private officeData(): OfficeData {
    const manifest = this.manifest!
    const core = this.core!
    const self = this
    const proxyFlat = {
      has(path: string): boolean {
        if (self.flat.has(path)) return true
        const shard = manifest.fileToShard[path]
        if (shard && !self.loadedShards.has(shard)) throw new NeedShardError(shard)
        return false
      },
      get(path: string): FlatFile | undefined {
        const hit = self.flat.get(path)
        if (hit) return hit
        const shard = manifest.fileToShard[path]
        if (shard && !self.loadedShards.has(shard)) throw new NeedShardError(shard)
        return undefined
      },
    } as unknown as Map<string, FlatFile>

    return {
      flat: proxyFlat,
      tabulae: core.tabulae,
      directorium: this.directorium,
      dialog: core.dialog,
      exists: (path: string) => this.existsSet.has(path),
    }
  }

  private async runWithAutoShards<T>(initialShards: readonly string[], fn: (data: OfficeData) => T): Promise<T> {
    await this.ensureShards(initialShards)
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        return fn(this.officeData())
      }
      catch (err) {
        if (err instanceof NeedShardError) {
          await this.ensureShard(err.shardId)
          continue
        }
        throw err
      }
    }
    return fn(this.officeData())
  }

  /** Run one raw hour (`{ headline, rank, winner, error, script, units }`), fetching shards on demand. */
  async loadRawHour(date: string, hour: OfficeHourName): Promise<HourResult> {
    return await this.runWithAutoShards(predictShardsForDate(date, hour), data => runHour(data, date, hour))
  }

  /** Lightweight day summary (for calendar / `/dies/`): does NOT fetch `psalms.json` or `martyrologium`. */
  async loadDaySummary(date: string): Promise<BrowserDaySummary> {
    return await this.runWithAutoShards(predictShardsForDate(date, 'summary'), (data) => {
      // Run Laudes script only? Actually runHour without psalm expansion isn't needed if we only want headline,
      // or we can run Laudes if psalms loaded, or run precedence+specials directly!
      // Wait: if psalms isn't loaded, resolveRefs('&psalm(...)') in runHour would read Psalm*.txt and trigger NeedShardError('psalms')!
      // To avoid loading psalms.json for loadDaySummary, compute precedence + headline + Laudes script without getunit/resolveRefs!
      return computeSummaryOnly(data, date)
    })
  }

  /** Full structured hour ready for `Office1962Viewer.vue`, including First Vespers & Chinese headings. */
  async loadStructuredHour(date: string, hour: OfficeHourName): Promise<BrowserHourOutput> {
    const shards = new Set(predictShardsForDate(date, hour))
    const nextDate = nextCivilDate(date)
    if (hour === 'vesperae' || hour === 'completorium') {
      for (const s of predictShardsForDate(nextDate, 'laudes')) shards.add(s)
    }

    return await this.runWithAutoShards([...shards], (data) => {
      const cur = runStructuredHour(data, date, hour)
      const ownLaudes = hour === 'laudes' ? cur : runStructuredHour(data, date, 'laudes')
      const headingZh = resolveHeadingZh({
        date,
        headline: ownLaudes.raw.headline,
        winner: ownLaudes.raw.winner,
        commemorationLines: extractLaudesCommemorations(ownLaudes.raw.script),
      })

      let isFirstVespers = false
      let eve: BrowserHourOutput['eve']
      if (hour === 'vesperae' || hour === 'completorium') {
        const vesp = hour === 'vesperae' ? cur : runStructuredHour(data, date, 'vesperae')
        const nextLaudes = runStructuredHour(data, nextDate, 'laudes')
        isFirstVespers = isFirstVespersOfNextDay(
          vesp.officeHour.blocks,
          ownLaudes.officeHour.blocks,
          nextLaudes.officeHour.blocks,
          nextDate,
        )
        if (isFirstVespers) {
          eve = {
            date: nextDate,
            liturgicalTitle: nextLaudes.day.liturgicalTitle,
            rank: nextLaudes.raw.rank,
            headingZh: resolveHeadingZh({
              date: nextDate,
              headline: nextLaudes.raw.headline,
              winner: nextLaudes.raw.winner,
              commemorationLines: extractLaudesCommemorations(nextLaudes.raw.script),
            }),
          }
        }
      }

      return {
        date,
        hour,
        raw: cur.raw,
        exported: cur.exported,
        day: cur.day,
        officeHour: cur.officeHour,
        headingZh,
        isFirstVespers,
        ...(eve ? { eve } : {}),
      }
    })
  }

  loadedShardIds(): string[] {
    return [...this.loadedShards].sort()
  }
}

import { Directorium } from '../do/directorium'
import { Loader, type Sections } from '../do/setupstring'
import { selectSections } from '../flatten/flatten'
import { Office, VERSION } from '../engine/office'
import { newState } from '../engine/state'

function computeSummaryOnly(data: OfficeData, date: string): BrowserDaySummary {
  const [y, m, d] = date.split('-').map(Number)
  const st = newState(VERSION, 'Laudes')
  const loader = new Loader({ read: p => (data.flat.has(p) ? '' : undefined) }, () => ({ values: { rubrica: VERSION }, dayname0: '' }), () => undefined)
  const o = new Office(st, {
    loader,
    directorium: data.directorium ?? new Directorium(data.tabulae),
    exists: data.exists,
    dialog: data.dialog,
    flat: p => data.flat.get(p),
  })
  ;(loader as any).context = () => ({ values: o.veroValues(), dayname0: String(st.dayname[0] ?? '') })
  ;(loader as any).parse = (path: string): Sections | undefined => {
    const f = data.flat.get(path)
    return f ? selectSections(f, (loader as any).context().values) : undefined
  }
  o.loadLanguagesData()
  o.precedence(m, d, y)
  o.setsecondcol()
  const headline = o.setheadline()
  const rank = String(st.winnerH.Rank ?? '')
  const winner = String(st.winner ?? '')
  const script = o.specials(o.getordinarium('Laudes'))
  const headingZh = resolveHeadingZh({
    date,
    headline,
    winner,
    commemorationLines: extractLaudesCommemorations(script),
  })
  return {
    date,
    liturgicalTitle: headline.replace(/\r\n?/gu, '\n').replace(/[ \t]+$/gmu, '').replace(/\n{3,}/gu, '\n\n'),
    rank,
    winner,
    headingZh,
  }
}
