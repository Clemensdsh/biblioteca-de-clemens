// 圣经页的数据层：各版本按“卷 id + 章 + 节号”对齐，左右两栏可任选版本。
// 拉丁：public/data/biblia/vulgata/<id>.json，由 scripts/bible/build-vulgata.mjs 生成。
// 中文：public/data/biblia/{xiao,sigao}/<id>.json（文件缺失就当作该版本没有这一卷）；格式见 docs/status/bible-xiao.md。

export interface BookInfo {
  id: string
  la: string
  zh: string
  /** 卷名简称（按钮用），如 玛、格前 */
  abbr: string
  /** 分组（福音/宗徒大事录/保禄书信/公函/默示录） */
  group: string
  /** 和合本（新教）的卷名、简称与分组；选了和合本时卷目用这套 */
  cuv: { zh: string, abbr: string, group: string }
  chapters: number
  /** 各章节数（拉丁本） */
  verses: number[]
}

export interface LatinBook {
  id: string
  la: string
  zh: string
  /** chapters[c-1][v-1]；诗体行以 \n 分开 */
  chapters: string[][]
}

export interface ZhVerse {
  v: number
  text: string
  /** 小标题（印在该节之前） */
  h?: string
  /** 段首（该节另起一段） */
  pb?: boolean
  /** 夹排小字（原书小号字的释义），[起, 止) 区间，相对 text */
  g?: Array<[number, number]>
}

export interface ZhNote {
  /** 注释针对的节号范围；a 为空＝全章总注 */
  a: number | null
  b: number | null
  text: string
}

export interface ZhChapter {
  n: number
  title?: string
  /** 章首说明（原书小字，如“此章大意……”） */
  intro?: string
  verses: ZhVerse[]
  notes: ZhNote[]
}

export interface ZhBook {
  id: string
  name: string
  chapters: ZhChapter[]
}

/** 版本的统一形态：拉丁本也转成同样的“章→节”结构，name 是该版本自己的卷名 */
export type VBook = ZhBook

export type VersionId = 'vulg' | 'sblgnt' | 'xiao' | 'sigao' | 'cuv'
export type Side = VersionId | 'none'

export interface VersionInfo {
  id: VersionId
  /** 下拉菜单里的全名 */
  label: string
  lang: 'la' | 'grc' | 'zh-CN'
}

export const VERSIONS: VersionInfo[] = [
  { id: 'vulg', label: 'Vulgata Clementina（拉丁）', lang: 'la' },
  { id: 'sblgnt', label: 'SBLGNT（希腊文）', lang: 'grc' },
  { id: 'xiao', label: '新经全集（萧静山译）', lang: 'zh-CN' },
  { id: 'sigao', label: '思高圣经（天主教）', lang: 'zh-CN' },
  { id: 'cuv', label: '和合本（1919，新教）', lang: 'zh-CN' },
]

/** 卷目用语：思高（天主教）或和合本（新教） */
export type Naming = 'sigao' | 'cuv'
export const nameOfBook = (b: BookInfo, n: Naming) => (n === 'cuv' ? b.cuv : { zh: b.zh, abbr: b.abbr, group: b.group })
/** 某一栏不选版本时的菜单文字（该栏空着，页面变成单栏） */
export const NONE_LABEL = '— 空（单栏）—'
export const DEFAULT_LEFT: VersionId = 'vulg'
export const DEFAULT_RIGHT: VersionId = 'xiao'

const BASE = '/data/biblia'
const cache = new Map<string, Promise<unknown>>()

async function getJson<T>(url: string, optional = false): Promise<T | null> {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => {
      if (r.ok)
        return r.json()
      if (optional && r.status === 404)
        return null
      throw new Error(`${url} → ${r.status}`)
    }))
  }
  return (await cache.get(url)) as T | null
}

export async function loadBooks(): Promise<BookInfo[]> {
  const d = await getJson<{ books: BookInfo[] }>(`${BASE}/vulgata/books.json`)
  return d?.books ?? []
}

/** 各功能覆盖到哪些卷（scripts/bible/build-features.mjs 生成）；没有这份文件就当全都没有 */
export interface Features {
  interlinearLa: string[]
  glossa: string[]
}

export async function loadFeatures(): Promise<Features> {
  const f = await getJson<Features>(`${BASE}/features.json`, true).catch(() => null)
  return { interlinearLa: f?.interlinearLa ?? [], glossa: f?.glossa ?? [] }
}

export async function loadLatin(id: string): Promise<LatinBook> {
  return (await getJson<LatinBook>(`${BASE}/vulgata/${id}.json`))!
}

/** 中文分片可能还没有，返回 null */
export async function loadZh(id: string): Promise<ZhBook | null> {
  return getJson<ZhBook>(`${BASE}/xiao/${id}.json`, true)
}

/** 读某个版本的一卷；没有这一卷（或文件缺失）返回 null */
export async function loadVersion(version: VersionId, id: string): Promise<VBook | null> {
  if (version === 'vulg') {
    const la = await loadLatin(id)
    return {
      id,
      name: la.la,
      chapters: la.chapters.map((vs, i) => ({ n: i + 1, verses: vs.map((text, k) => ({ v: k + 1, text })), notes: [] })),
    }
  }
  return getJson<VBook>(`${BASE}/${version}/${id}.json`, true)
}

/** 文本按夹排小字区间切段：[{t, small}] */
export function glossSegments(text: string, g?: Array<[number, number]>): Array<{ t: string, small: boolean }> {
  if (!g?.length)
    return [{ t: text, small: false }]
  const out: Array<{ t: string, small: boolean }> = []
  let at = 0
  for (const [s, e] of [...g].sort((x, y) => x[0] - y[0])) {
    if (s > at)
      out.push({ t: text.slice(at, s), small: false })
    out.push({ t: text.slice(Math.max(s, at), e), small: true })
    at = Math.max(at, e)
  }
  if (at < text.length)
    out.push({ t: text.slice(at), small: false })
  return out
}

/** 一章的对照行：两栏按节号合并，某栏没有该节就留空；只选一栏时另一栏恒为 undefined */
export interface Row {
  v: number
  cells: [ZhVerse | undefined, ZhVerse | undefined]
}

export function chapterOf(book: VBook | null | undefined, c: number): ZhChapter | undefined {
  return book?.chapters.find((x) => x.n === c)
}

export function chapterRows(left: VBook | null, right: VBook | null, c: number): Row[] {
  const maps = [left, right].map((b) => new Map<number, ZhVerse>((chapterOf(b, c)?.verses ?? []).map((v) => [v.v, v])))
  const nums = new Set<number>([...maps[0].keys(), ...maps[1].keys()])
  return [...nums].sort((a, b) => a - b).map((v) => ({ v, cells: [maps[0].get(v), maps[1].get(v)] as Row['cells'] }))
}
