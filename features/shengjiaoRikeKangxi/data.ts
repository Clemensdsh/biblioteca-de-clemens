// Loads all 3 volumes + appendix of the Kangxi-era Jesuit woodblock edition of
// 《聖教日課》 (Shengjiao Rike) from public/data/shengjiao-rike-kangxi/ (lazy-loaded per volume).

export type ScriptMode = 'hant' | 'orig' | 'hans'

export interface SjrBookMeta {
  id: string
  titleHant: string
  titleHans: string
  titleLa: string
  translatorHant: string
  translatorHans: string
  editionHant: string
  editionHans: string
}

export interface SjrVolumeMeta {
  volume: number
  labelHant: string
  labelHans: string
  slipSubtitleHant: string
  slipSubtitleHans: string
  titleLa: string
  dataFile: string
  leafCount: number
  sectionCount: number
}

export interface SjrLeaf {
  id: string
  volume: number
  pdfPage: number
  side: 'r' | 'l' | 'single'
  folioHant: string
  folioHans: string
  folioShort: string
  image: string
  width: number
  height: number
  isBlank?: boolean
}

export interface SjrTermNote {
  termHant: string
  termHans: string
  glossHant: string
  glossHans: string
}

export interface SjrUnit {
  id: string
  kind: string
  slot: string
  leaves: string[]
  zhOrig: string
  zhHant: string
  zhHans: string
  labelHant?: string
  labelHans?: string
  labelLa?: string
  notes?: SjrTermNote[]
}

export interface SjrGroup {
  id: string
  kind: string
  titleHant: string
  titleHans: string
  titleLa?: string
  units: SjrUnit[]
}

export interface SjrSectionSummary {
  id: string
  volume: number
  part: string
  titleLa?: string
  titleHant: string
  titleHans: string
  subtitleHant?: string
  subtitleHans?: string
  folioRange?: string
  leafSpan: string[]
}

export interface SjrSection extends SjrSectionSummary {
  groups: SjrGroup[]
}

export interface SjrVolumeBundle {
  volume: number
  sections: SjrSection[]
}

export interface SjrManifest {
  schemaVersion: string
  book: SjrBookMeta
  coverageNoteHant: string
  coverageNoteHans: string
  volumes: SjrVolumeMeta[]
  leaves: Record<string, SjrLeaf>
  sections: SjrSectionSummary[]
}

export function leafImageUrl(leaf: SjrLeaf, base = '/data/shengjiao-rike-kangxi'): string {
  return `${base}/${leaf.image}`
}

export function unitText(unit: SjrUnit, mode: ScriptMode): string {
  if (mode === 'orig')
    return unit.zhOrig
  if (mode === 'hans')
    return unit.zhHans
  return unit.zhHant
}

export function byScript(mode: ScriptMode, hant: string | undefined, hans: string | undefined): string {
  if (mode === 'hans')
    return hans || hant || ''
  return hant || hans || ''
}

export class ShengjiaoRikeKangxiLoader {
  private readonly base: string
  private manifestCache?: Promise<SjrManifest>
  private readonly volumeCache = new Map<number, Promise<SjrVolumeBundle>>()

  constructor(base = '/data/shengjiao-rike-kangxi') {
    this.base = base
  }

  manifest(): Promise<SjrManifest> {
    if (!this.manifestCache)
      this.manifestCache = this.getJson<SjrManifest>(`${this.base}/manifest.json`)
    return this.manifestCache
  }

  async volume(vol: number): Promise<SjrVolumeBundle> {
    const mf = await this.manifest()
    const vmeta = mf.volumes.find(v => v.volume === vol)
    if (!vmeta)
      throw new Error(`未找到第 ${vol} 卷数据`)
    let cached = this.volumeCache.get(vol)
    if (!cached) {
      cached = this.getJson<SjrVolumeBundle>(`${this.base}/${vmeta.dataFile}`)
      this.volumeCache.set(vol, cached)
    }
    return cached
  }

  async section(id: string): Promise<SjrSection> {
    const mf = await this.manifest()
    const summary = mf.sections.find(s => s.id === id)
    if (!summary)
      throw new Error(`未找到篇目：${id}`)
    const bundle = await this.volume(summary.volume)
    const found = bundle.sections.find(s => s.id === id)
    if (!found)
      throw new Error(`卷 ${summary.volume} 中未找到篇目：${id}`)
    return found
  }

  private async getJson<T>(url: string): Promise<T> {
    const res = await fetch(url)
    if (!res.ok)
      throw new Error(`${url} (${res.status})`)
    return res.json() as Promise<T>
  }
}
