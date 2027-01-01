// /officium-sinicum/ 的经文数据（public/data/officium-sinicum/）。
// yaojing.json：《要经汇集》横排简体本 PDF 文字层抽取（scripts/officium-sinicum/extract-yaojing.py）。
// annual/：站内《周年瞻礼经》录文分篇（scripts/officium-sinicum/build-annual.mjs）。

/** t = 正文，r = 小字礼规，b = 粗体（启、应），h = 标题字（标题里夹的小字礼规为 r），n = 待填姓名处“（某）”（只在显示时由 markNames 生成），x = 连祷各行补上的“应”（expandResponses 生成） */
export type Run = [style: 't' | 'r' | 'b' | 'h' | 'H' | 'n' | 'x', text: string]

/**
 * 待填姓名处的“某”（教宗某、主保某、我某……）统一写成“（某）”并单独成 n 段；已括注的（某）〔某〕也归一。
 * 书中校记里引号内的“某”（误排字）不是填名处，不动。
 */
export function markNames(runs: Run[]): Run[] {
  const out: Run[] = []
  for (const [style, text] of runs) {
    if (style === 'n' || !text.includes('某')) {
      out.push([style, text])
      continue
    }
    let last = 0
    for (const m of text.matchAll(/[（(〔[]?某[）)〕\]]?/g)) {
      const at = m.index!
      if (text[at - 1] === '“')
        continue
      if (at > last)
        out.push([style, text.slice(last, at)])
      out.push(['n', '（某）'])
      last = at + m[0].length
    }
    if (last < text.length)
      out.push([style, text.slice(last)])
  }
  return out
}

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
  /** 拉丁对照（attachLatin 补上）：标题行是拉丁标题，正文行是该段拉丁（可含换行） */
  la?: string
  /** 从本行起连续几行共用一块拉丁（整块对照；含本行） */
  laSpan?: number
  /** 拉丁栏下的小字说明（标题行） */
  laNote?: string
}

/** latin.json（scripts/officium-sinicum/build-latin.mjs 生成） */
export interface LatinEntry {
  title: string
  /** 与正文各段（p）逐段对应；mode 为 block 或段数对不上时整块对照；空串表示该段无拉丁；空数组只有标题 */
  la: string[]
  when?: string
  mode?: 'block'
  note?: string
  src?: string
}
export interface LatinData {
  source: string
  prayers: Record<string, LatinEntry[]>
  /** [中文句子里含有的字串, 拉丁]，用于没有标题的零散短句（苦路） */
  lines: [string, string][]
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
  private latinPromise?: Promise<LatinData>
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

  latin(): Promise<LatinData> {
    this.latinPromise ??= getJson<LatinData>(`${ROOT}/latin.json`, this.fetcher)
    this.latinPromise.catch(() => { this.latinPromise = undefined })
    return this.latinPromise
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

/**
 * 祷文（连祷）里“启：…应：…”之后缩进的各行只印呼名、没印“应”：按最近一次的“应”给每行补上（补入的字段标 x）。
 * 各行自带“应”的不补，并以它作为其后各行的“应”；遇到标题重置。《周年瞻礼经》每行的启、应本来就分写，不受影响。
 */
export function expandResponses(items: Item[]): Item[] {
  let resp: { colon: string, text: string } | undefined
  return items.map((item) => {
    if (item.k === 'h1' || item.k === 'h2') {
      resp = undefined
      return item
    }
    if (item.k !== 'p')
      return item
    const text = item.runs.map(r => r[1]).join('')
    const found = /(?:^|[\s。])应(：|\s)\s*(\S.*?)\s*$/.exec(text)
    if (found) {
      resp = { colon: found[1] === '：' ? '：' : ' ', text: found[2] }
      return item
    }
    if (item.ind && resp)
      return { ...item, runs: [...item.runs, ['x', `   应${resp.colon}${resp.text}`] as Run] }
    return item
  })
}

/** 标题的简体文字（不含标题里夹的小字礼规），用来查拉丁；周年瞻礼经取简体 */
export function titleKey(item: Item): string {
  return (item.hans ?? item.runs).filter(r => r[0] !== 'r').map(r => r[1]).join('').replace(/\s/g, '').replace(/敍/g, '叙')
}

const plainText = (item: Item): string => (item.hans ?? item.runs).map(r => r[1]).join('').replace(/\s+/g, ' ').trim()

/**
 * 给经文段落配上拉丁：按标题查 latin.json 的条目，正文各段（p）逐段对应，段数对不上或标了 block 就整块对照；
 * 没有标题的零散短句按 lines 里的字串匹配。对不上的不配（不硬配）。返回新数组，不改原数据。
 */
export function attachLatin(items: Item[], latin: LatinData, leadTitle?: string): Item[] {
  // 页面把篇名提到模块标题里、去掉了首个标题行时，用 leadTitle 补一个标题来查拉丁（算完去掉）
  if (leadTitle && !(items[0]?.k === 'h1' || items[0]?.k === 'h2')) {
    const lead: Item = { k: 'h2', runs: [['h', leadTitle]] }
    const done = attachLatin([lead, ...items], latin)
    return done.slice(1)
  }
  const out = items.map(it => ({ ...it }))
  const isHead = (it: Item) => it.k === 'h1' || it.k === 'h2'
  for (let i = 0; i < out.length; i++) {
    if (!isHead(out[i]))
      continue
    const variants = latin.prayers[titleKey(out[i])]
    if (!variants)
      continue
    let end = i + 1
    while (end < out.length && !isHead(out[end]))
      end++
    const body = out.slice(i + 1, end)
    const paragraphs = body.flatMap((it, n) => (it.k === 'p' ? [i + 1 + n] : []))
    const zh = body.map(plainText).join('')
    const entry = variants.find(v => !v.when || zh.includes(v.when))
    if (!entry)
      continue
    out[i].la = entry.title
    if (entry.note)
      out[i].laNote = entry.note
    if (!entry.la.length || !paragraphs.length)
      continue
    if (entry.mode !== 'block' && entry.la.length === paragraphs.length) {
      paragraphs.forEach((at, n) => {
        if (entry.la[n])
          out[at].la = entry.la[n]
      })
    }
    else {
      const first = paragraphs[0]
      out[first].la = entry.la.join('\n')
      out[first].laSpan = paragraphs.at(-1)! - first + 1
    }
  }
  for (const it of out) {
    if (it.k !== 'p' || it.la)
      continue
    const text = plainText(it)
    const hit = latin.lines.find(([zh]) => text.includes(zh))
    if (hit)
      it.la = hit[1]
  }
  return out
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
 * 玫瑰经全篇，按《要经汇集》另一印本“如何诵念玫瑰经？”的念法与《圣教日课》各端末注：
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
  // 每端的“天主经一遍、圣母经十遍、圣三光荣颂一遍”：留原句，下面展开经文（同七日祷文补入经名的做法）
  const decade = (): Item[] => [
    rubric('天主经一遍、圣母经十遍、圣三光荣颂一遍'),
    heading('天主经'), ...p['天主经'],
    heading('圣母经'), rubric('十遍'), ...p['圣母经'],
    heading('圣三光荣颂'), ...p['圣三光荣颂'],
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

/**
 * 苦路（圣路善工）：把书中省略或只印经名的地方补全——
 * 各处“首唱者念、众应”的天主经、圣母经“云云”、“尔因此圣架云云”，文末“念天主经、圣母经、圣三光荣颂、各五遍”“又念……各一遍”“作圣号”；
 * 并把正文里没按小字排的“【首唱者念】”拆成小字。补入的标 sup。
 */
export function buildVia(y: Yaojing): Item[] {
  const p = y.rosaryPrayers
  const lord = plain(p['天主经'][0])
  const hail = plain(p['圣母经'][0])
  const lordAt = lord.indexOf('我等望尔')
  const hailAt = hail.indexOf('天主圣母玛利亚')
  const full: Record<string, string> = {
    在天我等父者: lord.slice(0, lordAt),
    我等望尔: lord.slice(lordAt),
    万福玛利亚: hail.slice(0, hailAt),
    天主圣母玛利亚: hail.slice(hailAt),
    尔因此圣架: '尔因此圣架救赎普世。',
  }
  const prayers = (): Item[] => [
    heading('天主经'), ...p['天主经'],
    heading('圣母经'), ...p['圣母经'],
    heading('圣三光荣颂'), ...p['圣三光荣颂'],
  ]
  const out: Item[] = []
  for (const it of y.via) {
    const text = plain(it)
    const cloze = /^【(首唱者念|众应)】(.+?)云云[、。]?$/.exec(text)
    if (it.k === 'p' && cloze && full[cloze[2]]) {
      out.push({ ...it, runs: [['t', '【'], ['r', cloze[1]], ['t', `】${full[cloze[2]]}`]], sup: 1 })
      continue
    }
    const lead = /^【(首唱者念|众应)】/.exec(text)
    if (it.k === 'p' && lead && it.runs.length === 1) {
      out.push({ ...it, runs: [['t', '【'], ['r', lead[1]], ['t', text.slice(lead[0].length - 1)]] })
      continue
    }
    out.push(it)
    if (it.k !== 'rubric')
      continue
    if (text.startsWith('念天主经、圣母经、圣三光荣颂、各五遍') || text.startsWith('又念天主经、圣母经、圣三光荣颂、各一遍、求'))
      out.push(...prayers())
    else if (text.startsWith('作圣号'))
      out.push(heading('圣号经'), ...p['圣号经'])
  }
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
