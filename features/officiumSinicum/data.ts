// /officium-sinicum/ 的经文数据（public/data/officium-sinicum/）。
// yaojing.json：《要经汇集》横排简体本 PDF 文字层抽取（scripts/officium-sinicum/extract-yaojing.py）。
// annual/：站内《周年瞻礼经》录文分篇（scripts/officium-sinicum/build-annual.mjs）。

/** t = 正文，r = 小字礼规，b = 粗体（启、应），h = 标题字（标题里夹的小字礼规为 r） */
export type Run = [style: 't' | 'r' | 'b' | 'h' | 'H', text: string]

export interface Item {
  k: 'h1' | 'h2' | 'p' | 'rubric'
  runs: Run[]
  /** 简体（只有《周年瞻礼经》有：runs 是繁体原文） */
  hans?: Run[]
  /** 《要经汇集》PDF 页码 */
  pdf?: number
  /** 连祷中缩进的一行 */
  ind?: number
  /** 书在此处只印标题，经文据本书别处补入 */
  sup?: number
}

export interface Group {
  title: string
  items: Item[]
}

export interface Yaojing {
  source: string
  angelus: Item[]
  reginaCaeli: Item[]
  ashes: Item[]
  palms: Item[]
  morning: Item[]
  evening: Item[]
  /** 主日、瞻礼二 … 瞻礼七（瞻礼六有四旬期外、四旬期两篇），共 8 篇 */
  weekly: Group[]
  /** 欢喜、光明、痛苦、荣福；荣福组的末尾是各端之后的附诵（自“奉事圣母经”起） */
  rosary: Group[]
  via: Item[]
}

export interface AnnualIndex {
  source: string
  sections: { n: number, title: string, titleHans: string, items: number }[]
}

export interface AnnualSection {
  title: string
  titleHans: string
  items: Item[]
}

const ROOT = '/data/officium-sinicum'

async function getJson<T>(url: string, fetcher: typeof fetch): Promise<T> {
  const response = await fetcher(url)
  if (!response.ok)
    throw new Error(`${url}: HTTP ${response.status}`)
  return response.json() as Promise<T>
}

export class OfficiumSinicumLoader {
  private yaojingPromise?: Promise<Yaojing>
  private indexPromise?: Promise<AnnualIndex>
  private sections = new Map<number, Promise<AnnualSection>>()
  constructor(private fetcher: typeof fetch = (...args) => fetch(...args)) {}

  yaojing(): Promise<Yaojing> {
    this.yaojingPromise ??= getJson<Yaojing>(`${ROOT}/yaojing.json`, this.fetcher)
    return this.yaojingPromise
  }

  annualIndex(): Promise<AnnualIndex> {
    this.indexPromise ??= getJson<AnnualIndex>(`${ROOT}/annual/index.json`, this.fetcher)
    return this.indexPromise
  }

  annual(n: number): Promise<AnnualSection> {
    if (!this.sections.has(n)) {
      const request = getJson<AnnualSection>(`${ROOT}/annual/${n}.json`, this.fetcher)
      request.catch(() => this.sections.delete(n))
      this.sections.set(n, request)
    }
    return this.sections.get(n)!
  }
}

function headingOf(item: Item): string | undefined {
  return item.k === 'h2' ? item.runs.map(r => r[1]).join('').trim() : undefined
}

/** 标题 title 一段（标题及其后到下一个标题前的段落）在 items 里的范围 */
function blockRange(items: Item[], title: string): [number, number] | undefined {
  const start = items.findIndex(it => headingOf(it) === title)
  if (start < 0)
    return undefined
  let end = start + 1
  while (end < items.length && items[end].k !== 'h2' && items[end].k !== 'h1')
    end++
  return [start, end]
}

export interface AnnualRules {
  branch?: { group: string, until: string, keep: string }
  omit?: string[]
}

/** 按书中小字取舍《周年瞻礼经》一篇的经文：临期更易的一组只留当日一篇，当日不念的几篇删去 */
export function applyAnnualRules(items: Item[], rules: AnnualRules): Item[] {
  let out = [...items]
  for (const title of rules.omit ?? []) {
    const range = blockRange(out, title)
    if (range)
      out.splice(range[0], range[1] - range[0])
  }
  if (rules.branch) {
    const { group, until, keep } = rules.branch
    const from = out.findIndex(it => headingOf(it) === group)
    const to = out.findIndex((it, n) => n > from && headingOf(it) === until)
    const kept = blockRange(out, keep)
    if (from >= 0 && to > from && kept && kept[0] > from && kept[1] <= to)
      out = [...out.slice(0, from), ...out.slice(kept[0], kept[1]), ...out.slice(to)]
  }
  return out
}

/** 删去以 prefix 开头的标题那一段（标题文字含小字礼规，所以按开头比） */
export function dropBlock(items: Item[], prefix: string): Item[] {
  const start = items.findIndex(it => it.k === 'h2' && (headingOf(it) ?? '').startsWith(prefix))
  if (start < 0)
    return items
  let end = start + 1
  while (end < items.length && items[end].k !== 'h2' && items[end].k !== 'h1')
    end++
  return [...items.slice(0, start), ...items.slice(end)]
}

/** 把 extra（另一篇里的一段）插在标题 before 之前 */
export function insertBefore(items: Item[], before: string, extra: Item[]): Item[] {
  const at = items.findIndex(it => headingOf(it) === before)
  return at < 0 ? [...items, ...extra] : [...items.slice(0, at), ...extra, ...items.slice(at)]
}

/** 一篇里标题 title 那一段；不给 title 则取第一个标题起的全部（略去篇首的“宜行之德”等小字） */
export function blockOf(items: Item[], title?: string): Item[] {
  if (title === undefined) {
    const first = items.findIndex(it => it.k === 'h2')
    return first < 0 ? [] : items.slice(first)
  }
  const range = blockRange(items, title)
  return range ? items.slice(range[0], range[1]) : []
}

/** 玫瑰经：把荣福五端组末尾的附诵（自“奉事圣母经”起）分出来 */
export function splitRosary(groups: Group[]): { sets: Group[], after: Item[] } {
  const sets = groups.map(g => ({ ...g, items: [...g.items] }))
  const last = sets.at(-1)
  const after: Item[] = []
  if (last) {
    const i = last.items.findIndex(it => it.k === 'h2' && it.runs.map(r => r[1]).join('').startsWith('奉事圣母经'))
    if (i >= 0)
      after.push(...last.items.splice(i))
  }
  return { sets, after }
}

/** 早课里的三钟经、圣母喜乐经两篇：按时节只留一篇（书中注“复活时节当念”圣母喜乐经） */
export function dropOutOfSeason(items: Item[], paschal: boolean): Item[] {
  const titleOf = (it: Item) => it.runs.filter(r => r[0] !== 'r').map(r => r[1]).join('').trim()
  const drop = paschal ? '三钟经' : '圣母喜乐经'
  const out: Item[] = []
  let skipping = false
  for (const it of items) {
    if (it.k === 'h1' || it.k === 'h2') {
      skipping = titleOf(it) === drop
    }
    if (!skipping)
      out.push(it)
  }
  return out
}
