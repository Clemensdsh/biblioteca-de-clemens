// Loads all 5 volumes of Lodovico Buglio's 1670 Chinese Roman Missal (彌撒經典, Kangxi 9 woodblock edition)
// from public/data/missale-1670/ (schema missale-1670.v2, lazy-loaded per volume).

export type ScriptMode = 'hant' | 'orig' | 'hans'

export interface Missale1670BookMeta {
  id: string
  titleHant: string
  titleHans: string
  titleLa: string
  translatorHant: string
  translatorHans: string
  editionHant: string
  editionHans: string
}

export interface Missale1670VolumeMeta {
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

export interface Missale1670Leaf {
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

export interface Missale1670TermNote {
  termHant: string
  termHans: string
  glossHant: string
  glossHans: string
}

export interface Missale1670Unit {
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
  scriptureRef?: string
  yunyunNoteHant?: string
  yunyunNoteHans?: string
  notes?: Missale1670TermNote[]
}

export interface Missale1670Group {
  id: string
  kind: string
  titleHant: string
  titleHans: string
  titleLa?: string
  units: Missale1670Unit[]
}

export interface Missale1670SectionSummary {
  id: string
  volume: number
  part: string
  season?: string
  latinId?: string
  titleLa?: string
  titleHant: string
  titleHans: string
  subtitleHant?: string
  subtitleHans?: string
  folioRange?: string
  leafSpan: string[]
}

export interface Missale1670Section extends Missale1670SectionSummary {
  groups: Missale1670Group[]
}

export interface Missale1670VolumeBundle {
  volume: number
  sections: Missale1670Section[]
}

export interface Missale1670Manifest {
  schemaVersion: string
  book: Missale1670BookMeta
  coverageNoteHant: string
  coverageNoteHans: string
  volumes: Missale1670VolumeMeta[]
  leaves: Record<string, Missale1670Leaf>
  sections: Missale1670SectionSummary[]
}

export function leafImageUrl(leaf: Missale1670Leaf, base = '/data/missale-1670'): string {
  return `${base}/${leaf.image}`
}

export function unitText(unit: Missale1670Unit, mode: ScriptMode): string {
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

export class Missale1670Loader {
  private readonly base: string
  private manifestCache?: Promise<Missale1670Manifest>
  private readonly volumeCache = new Map<number, Promise<Missale1670VolumeBundle>>()

  constructor(base = '/data/missale-1670') {
    this.base = base
  }

  manifest(): Promise<Missale1670Manifest> {
    if (!this.manifestCache)
      this.manifestCache = this.getJson<Missale1670Manifest>(`${this.base}/manifest.json`)
    return this.manifestCache
  }

  async volume(vol: number): Promise<Missale1670VolumeBundle> {
    const mf = await this.manifest()
    const vmeta = mf.volumes.find(v => v.volume === vol)
    if (!vmeta)
      throw new Error(`未找到第 ${vol} 卷数据`)
    let cached = this.volumeCache.get(vol)
    if (!cached) {
      cached = this.getJson<Missale1670VolumeBundle>(`${this.base}/${vmeta.dataFile}`)
      this.volumeCache.set(vol, cached)
    }
    return cached
  }

  async section(id: string): Promise<Missale1670Section> {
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
