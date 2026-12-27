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
  /** 《要经汇集》另一印本玫瑰经前的两段说明（“谨按”与“如何诵念玫瑰经？”） */
  rosaryNotes: string[]
  /** 玫瑰经起经与结尾所用经文（取本书早课、晚课，标 sup） */
  rosaryPrayers: Record<'圣号经' | '信经' | '天主经' | '圣母经' | '又圣母经' | '圣母德叙祷文' | '圣三光荣颂', Item[]>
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

const rubric = (text: string, sup = true): Item => ({ k: 'rubric', runs: [['r', text]], ...(sup ? { sup: 1 } : {}) })
const heading = (text: string, k: 'h1' | 'h2' = 'h2'): Item => ({ k, runs: [['h', text]] })
const plain = (it: Item) => it.runs.map(r => r[1]).join('').trim()

/**
 * 玫瑰经全篇，按《要经汇集》另一印本“如何诵念玫瑰经？”的念法与《15圣教日课》各端末注：
 * 起经（圣号经、信经、天主经、圣母经三遍、圣三光荣颂）→ 每端：奥迹、献、求，再念天主经一遍、圣母经十遍、圣三光荣颂一遍，
 * 圣三光荣颂后加念短诵 → 结束：又圣母经或圣母德叙祷文、圣号经 → 附诵（书中玫瑰经后所印诸篇）。
 */
export function buildRosary(y: Yaojing, set: Group, ending: 'salve' | 'litany', saturday: boolean): Item[] {
  const p = y.rosaryPrayers
  const { after } = splitRosary(y.rosary)
  // 书中“念玫瑰经时、圣三光荣颂后加念”一篇：移到每端之末
  const addIndex = after.findIndex(it => it.k === 'h2' && plain(it).startsWith('念玫瑰经时'))
  const addText = addIndex >= 0 ? after[addIndex + 1] : undefined
  let rest = addIndex >= 0 ? [...after.slice(0, addIndex), ...after.slice(addIndex + 2)] : after
  if (!saturday)
    rest = dropBlock(rest, '呼吁法蒂玛圣母诵')

  const out: Item[] = []
  out.push(...y.rosaryNotes.map(n => rubric(n, false)))
  out.push(heading('起经', 'h1'), rubric('划十字圣号'))
  out.push(heading('圣号经'), ...p['圣号经'], heading('信经'), ...p['信经'], heading('天主经'), ...p['天主经'])
  out.push(heading('圣母经'), rubric('三遍'), ...p['圣母经'], heading('圣三光荣颂'), ...p['圣三光荣颂'])

  out.push(heading(set.title.replace(/[【】]/g, ''), 'h1'))
  const decade = (): Item[] => [
    rubric('天主经一遍、圣母经十遍、圣三光荣颂一遍'),
    ...(addText ? [rubric('圣三光荣颂后加念'), { ...addText, sup: 1 }] : []),
  ]
  // 书中第一端题下的“诵天主经一遍……后十四端仿此”改为每端之末的一行
  const items = set.items.filter(it => !(it.k === 'rubric' && plain(it).startsWith('诵天主经一遍')))
  let seen = false
  for (const it of items) {
    if (it.k === 'h2') {
      if (seen)
        out.push(...decade())
      seen = true
    }
    out.push(it)
  }
  if (seen)
    out.push(...decade())

  out.push(heading('结束', 'h1'))
  out.push(...(ending === 'salve' ? [heading('又圣母经'), ...p['又圣母经']] : [heading('圣母德叙祷文'), ...p['圣母德叙祷文']]))
  out.push(rubric('划十字圣号结束'), heading('圣号经'), ...p['圣号经'])
  if (rest.length)
    out.push(heading('附诵', 'h1'), ...rest)
  return out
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
